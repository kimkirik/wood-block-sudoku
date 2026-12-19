// 라스트 가든 스타일 온라인 랭킹 API 클라이언트 (Cloudflare Pages + Worker + D1 & APK 공용)

const REMOTE_RANK_ORIGIN = 'https://wood-block-sudoku-rank-api.kimkirik00.workers.dev';
const LOCAL_SCORES_KEY = 'wood-sudoku-local-scores-v1';
const LAST_NAME_KEY = 'wood-sudoku-player-name';

function getApiBase() {
  const host = window.location.hostname;
  const isApkOrLocalFile =
    window.location.protocol === 'file:' ||
    host === 'wood-block-sudoku.local' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    window.location.search.includes('apk=1');

  // 배포된 pages.dev 에서는 same-origin /api/scores 사용 (Pages _worker.js 프록시)
  // 로컬/APK에서는 직접 Cloudflare Worker API 호출
  if (host.endsWith('.pages.dev')) {
    return '';
  }
  return isApkOrLocalFile ? REMOTE_RANK_ORIGIN : '';
}

export function getSavedPlayerName() {
  try {
    return localStorage.getItem(LAST_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function savePlayerName(name) {
  try {
    localStorage.setItem(LAST_NAME_KEY, name);
  } catch {
    // ignore
  }
}

export function loadLocalScores() {
  try {
    const raw = localStorage.getItem(LOCAL_SCORES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveLocalScore(entry) {
  const list = loadLocalScores();
  list.push(entry);
  list.sort((a, b) => b.score - a.score || a.created_at - b.created_at);
  try {
    localStorage.setItem(LOCAL_SCORES_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // ignore
  }
}

export async function fetchScores() {
  const base = getApiBase();
  try {
    const res = await fetch(`${base}/api/scores`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data.scores)) {
      return { ok: true, scores: data.scores, offline: false };
    }
    throw new Error('잘못된 응답 형식');
  } catch {
    return {
      ok: false,
      scores: loadLocalScores(),
      offline: true,
      error: '온라인 랭킹 서버에 연결할 수 없어 기기 기록을 표시합니다.',
    };
  }
}

export async function submitScore({ name, score, lines, maxCombo, mode }) {
  const cleanName = String(name || '').trim();
  if (!cleanName || Array.from(cleanName).length > 16) {
    return { ok: false, error: '닉네임을 1~16자로 입력해 주세요.' };
  }
  savePlayerName(cleanName);

  const payload = {
    name: cleanName,
    score: Math.max(0, Math.floor(score)),
    lines: Math.max(0, Math.floor(lines || 0)),
    max_combo: Math.max(0, Math.floor(maxCombo || 0)),
    mode: mode === 'pc' ? 'pc' : mode === 'apk' ? 'apk' : 'mobile',
  };

  const base = getApiBase();
  try {
    const res = await fetch(`${base}/api/scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.error || '점수를 저장하지 못했습니다. 다시 시도해 주세요.' };
    }
    if (data.record) {
      saveLocalScore(data.record);
    }
    return {
      ok: true,
      record: data.record,
      rank: typeof data.rank === 'number' ? data.rank : null,
      offline: false,
    };
  } catch {
    const localRecord = {
      id: `local-${Date.now()}`,
      ...payload,
      created_at: Date.now(),
    };
    saveLocalScore(localRecord);
    return {
      ok: true,
      record: localRecord,
      rank: null,
      offline: true,
    };
  }
}
