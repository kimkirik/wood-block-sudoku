const UPSTREAM = 'https://wood-block-sudoku-rank-api.kimkirik00.workers.dev';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/scores') {
      return env.ASSETS.fetch(request);
    }

    if (!['GET', 'POST', 'OPTIONS'].includes(request.method)) {
      return new Response(JSON.stringify({ error: '허용되지 않은 요청입니다.' }), {
        status: 405,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    try {
      const body = request.method === 'POST' ? await request.arrayBuffer() : undefined;
      const upstreamRes = await fetch(`${UPSTREAM}/api/scores`, {
        method: request.method,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'WoodBlockSudoku-CFPages/1.0',
        },
        body,
      });
      const text = await upstreamRes.text();
      return new Response(text, {
        status: upstreamRes.status,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    } catch {
      return new Response(
        JSON.stringify({ error: '랭킹 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.' }),
        {
          status: 503,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        }
      );
    }
  },
};
