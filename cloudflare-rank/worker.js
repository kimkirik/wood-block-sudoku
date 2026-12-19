// 우드 블럭 스도쿠 온라인 랭킹 Cloudflare Worker (D1 연동)

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
    },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    if (url.pathname !== '/api/scores') {
      return json({ error: '없는 주소입니다.' }, 404);
    }

    if (request.method === 'GET') {
      try {
        const { results } = await env.DB.prepare(
          'SELECT id, name, score, lines, max_combo, mode, created_at FROM scores ORDER BY score DESC, created_at ASC LIMIT 100'
        ).all();
        return json({ scores: results || [] });
      } catch (err) {
        console.error('Score list failed', err);
        return json({ error: '랭킹을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' }, 503);
      }
    }

    if (request.method === 'POST') {
      try {
        const raw = await request.text();
        if (raw.length > 4096) return json({ error: '요청이 너무 큽니다.' }, 413);

        let body;
        try {
          body = JSON.parse(raw);
        } catch {
          return json({ error: '잘못된 요청 형식입니다.' }, 400);
        }

        const name = typeof body.name === 'string' ? body.name.trim() : '';
        if (!name || Array.from(name).length > 16 || /[\u0000-\u001f\u007f]/.test(name)) {
          return json({ error: '닉네임을 1~16자로 입력해 주세요.' }, 400);
        }

        const score = Number(body.score);
        if (!Number.isFinite(score) || score < 0 || score > 5000000) {
          return json({ error: '유효하지 않은 점수입니다.' }, 400);
        }
        const cleanScore = Math.floor(score);
        const lines = Number.isFinite(Number(body.lines)) ? Math.max(0, Math.min(9999, Math.floor(Number(body.lines)))) : 0;
        const maxCombo = Number.isFinite(Number(body.max_combo)) ? Math.max(0, Math.min(999, Math.floor(Number(body.max_combo)))) : 0;
        const mode = ['pc', 'mobile', 'apk'].includes(body.mode) ? body.mode : 'mobile';

        const id = crypto.randomUUID();
        const createdAt = Date.now();

        await env.DB.prepare(
          'INSERT INTO scores (id, name, score, lines, max_combo, mode, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(id, name, cleanScore, lines, maxCombo, mode, createdAt)
          .run();

        const rankRow = await env.DB.prepare(
          'SELECT COUNT(*) + 1 AS rank FROM scores WHERE score > ? OR (score = ? AND created_at < ?)'
        )
          .bind(cleanScore, cleanScore, createdAt)
          .first();

        return json(
          {
            record: {
              id,
              name,
              score: cleanScore,
              lines,
              max_combo: maxCombo,
              mode,
              created_at: createdAt,
            },
            rank: rankRow?.rank ?? 1,
          },
          201
        );
      } catch (err) {
        console.error('Score save failed', err);
        return json({ error: '점수를 저장하지 못했습니다. 다시 시도해 주세요.' }, 503);
      }
    }

    return json({ error: '허용되지 않은 요청입니다.' }, 405);
  },
};
