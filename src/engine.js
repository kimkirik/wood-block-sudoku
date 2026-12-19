// 9x9 우드 블럭 스도쿠 핵심 게임 엔진 (Block Crush! 스타일)

export const BOARD_SIZE = 9;
export const MAX_CHANCES = 2;

// 3D 원목 톤 변형 (1~5)
export const WOOD_TONES = [1, 2, 3, 4, 5];

// 클래식 우드 블럭 스도쿠 도형 정의 ([행, 열] 상대 좌표)
export const SHAPES = [
  // 기본 1~5칸 직선
  { id: 'dot', cells: [[0, 0]], weight: 6 },
  { id: 'h2', cells: [[0, 0], [0, 1]], weight: 9 },
  { id: 'v2', cells: [[0, 0], [1, 0]], weight: 9 },
  { id: 'h3', cells: [[0, 0], [0, 1], [0, 2]], weight: 10 },
  { id: 'v3', cells: [[0, 0], [1, 0], [2, 0]], weight: 10 },
  { id: 'h4', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], weight: 7 },
  { id: 'v4', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], weight: 7 },
  { id: 'h5', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], weight: 4 },
  { id: 'v5', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], weight: 4 },

  // 정사각형 / 직사각형
  { id: 'sq2', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], weight: 10 },
  { id: 'sq3', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], weight: 3 },
  { id: 'r23', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], weight: 3 },
  { id: 'r32', cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]], weight: 3 },

  // 작은 L자 (3칸, 4방향)
  { id: 'sl1', cells: [[0, 0], [1, 0], [1, 1]], weight: 7 },
  { id: 'sl2', cells: [[0, 1], [1, 0], [1, 1]], weight: 7 },
  { id: 'sl3', cells: [[0, 0], [0, 1], [1, 0]], weight: 7 },
  { id: 'sl4', cells: [[0, 0], [0, 1], [1, 1]], weight: 7 },

  // 큰 L자 (5칸, 4방향)
  { id: 'bl1', cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], weight: 4 },
  { id: 'bl2', cells: [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]], weight: 4 },
  { id: 'bl3', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]], weight: 4 },
  { id: 'bl4', cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], weight: 4 },

  // 중간 L/J자 (4칸, 4방향)
  { id: 'ml1', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], weight: 5 },
  { id: 'ml2', cells: [[0, 1], [1, 1], [2, 0], [2, 1]], weight: 5 },
  { id: 'ml3', cells: [[0, 0], [0, 1], [0, 2], [1, 0]], weight: 5 },
  { id: 'ml4', cells: [[0, 0], [0, 1], [0, 2], [1, 2]], weight: 5 },

  // T자 (4칸, 4방향)
  { id: 't1', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], weight: 6 },
  { id: 't2', cells: [[1, 0], [1, 1], [1, 2], [0, 1]], weight: 6 },
  { id: 't3', cells: [[0, 0], [1, 0], [2, 0], [1, 1]], weight: 6 },
  { id: 't4', cells: [[0, 1], [1, 1], [2, 1], [1, 0]], weight: 6 },

  // S/Z자 (4칸)
  { id: 's1', cells: [[0, 1], [0, 2], [1, 0], [1, 1]], weight: 4 },
  { id: 'z1', cells: [[0, 0], [0, 1], [1, 1], [1, 2]], weight: 4 },
  { id: 's2', cells: [[0, 0], [1, 0], [1, 1], [2, 1]], weight: 4 },
  { id: 'z2', cells: [[0, 1], [1, 0], [1, 1], [2, 0]], weight: 4 },

  // 대각선 (2칸)
  { id: 'd2a', cells: [[0, 0], [1, 1]], weight: 3 },
  { id: 'd2b', cells: [[0, 1], [1, 0]], weight: 3 },
];

const BEST_SCORE_KEY = 'wood-sudoku-best-score-v1';

export function createEmptyBoard() {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0));
}

export function shapeBounds(cells) {
  let maxR = 0;
  let maxC = 0;
  for (const [r, c] of cells) {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  return { rows: maxR + 1, cols: maxC + 1 };
}

export function canPlaceShape(board, cells, baseR, baseC) {
  for (const [dr, dc] of cells) {
    const r = baseR + dr;
    const c = baseC + dc;
    if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return false;
    if (board[r][c] !== 0) return false;
  }
  return true;
}

export function canPlaceAnywhere(board, cells) {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (canPlaceShape(board, cells, r, c)) return true;
    }
  }
  return false;
}

function pickWeighted(list) {
  const total = list.reduce((acc, item) => acc + item.weight, 0);
  let rnd = Math.random() * total;
  for (const item of list) {
    rnd -= item.weight;
    if (rnd <= 0) return item;
  }
  return list[list.length - 1];
}

let pieceUid = 1;
function makePiece(shape) {
  const tone = WOOD_TONES[Math.floor(Math.random() * WOOD_TONES.length)];
  const bounds = shapeBounds(shape.cells);
  return {
    uid: pieceUid++,
    id: shape.id,
    cells: shape.cells.map(([r, c]) => [r, c]),
    rows: bounds.rows,
    cols: bounds.cols,
    tone,
  };
}

// 억지 게임오버 방지: 현재 보드에 최소 1개 이상 놓을 수 있는 블럭을 보장
export function generateSmartTray(board, count = 3) {
  const placeable = SHAPES.filter((s) => canPlaceAnywhere(board, s.cells));
  if (placeable.length === 0) {
    // 보드가 완전히 막힌 특수 상황이면 1칸 블럭이라도 반환
    return Array.from({ length: count }, () => makePiece(SHAPES[0]));
  }

  const tray = [];
  // 최소 2개(가능하면) 또는 1개는 반드시 놓을 수 있는 풀에서 선택
  const guaranteedCount = Math.min(count, Math.max(1, count - 1));
  for (let i = 0; i < count; i++) {
    if (i < guaranteedCount) {
      tray.push(makePiece(pickWeighted(placeable)));
    } else {
      // 마지막 1개는 전체 풀에서 뽑되, 이미 중복된 큰 도형 방지
      const candidate = pickWeighted(SHAPES);
      tray.push(makePiece(candidate));
    }
  }

  // 혹시라도 셔플해서 순서가 자연스럽게 보이도록
  for (let i = tray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tray[i], tray[j]] = [tray[j], tray[i]];
  }
  return tray;
}

// 놓았을 때 클리어될 가로줄/세로줄/3x3 구역 미리 계산
export function previewClears(board, cells, baseR, baseC) {
  if (!canPlaceShape(board, cells, baseR, baseC)) return null;

  const temp = board.map((row) => row.slice());
  for (const [dr, dc] of cells) {
    temp[baseR + dr][baseC + dc] = 1;
  }

  const fullRows = [];
  const fullCols = [];
  const fullBoxes = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    if (temp[r].every((v) => v !== 0)) fullRows.push(r);
  }
  for (let c = 0; c < BOARD_SIZE; c++) {
    let ok = true;
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (temp[r][c] === 0) {
        ok = false;
        break;
      }
    }
    if (ok) fullCols.push(c);
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      let ok = true;
      for (let r = br * 3; r < br * 3 + 3; r++) {
        for (let c = bc * 3; c < bc * 3 + 3; c++) {
          if (temp[r][c] === 0) {
            ok = false;
            break;
          }
        }
        if (!ok) break;
      }
      if (ok) fullBoxes.push({ br, bc });
    }
  }

  const clearSet = new Set();
  for (const r of fullRows) {
    for (let c = 0; c < BOARD_SIZE; c++) clearSet.add(`${r},${c}`);
  }
  for (const c of fullCols) {
    for (let r = 0; r < BOARD_SIZE; r++) clearSet.add(`${r},${c}`);
  }
  for (const { br, bc } of fullBoxes) {
    for (let r = br * 3; r < br * 3 + 3; r++) {
      for (let c = bc * 3; c < bc * 3 + 3; c++) clearSet.add(`${r},${c}`);
    }
  }

  return {
    fullRows,
    fullCols,
    fullBoxes,
    clearSet,
    units: fullRows.length + fullCols.length + fullBoxes.length,
  };
}

export class WoodSudokuGame {
  constructor() {
    this.bestScore = this.loadBestScore();
    this.reset();
  }

  loadBestScore() {
    try {
      const val = Number(localStorage.getItem(BEST_SCORE_KEY) || '0');
      return Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
    } catch {
      return 0;
    }
  }

  saveBestScore(score) {
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(Math.floor(score)));
    } catch {
      // ignore
    }
  }

  reset() {
    this.board = createEmptyBoard();
    this.tray = generateSmartTray(this.board, 3);
    this.score = 0;
    this.linesCleared = 0;
    this.streak = 0;
    this.maxCombo = 0;
    this.chancesLeft = MAX_CHANCES;
    this.gameOver = false;
    this.newRecordTriggered = false;
    this.startedAt = Date.now();
  }

  hasAnyMove() {
    return this.tray.some((piece) => piece && canPlaceAnywhere(this.board, piece.cells));
  }

  canUseChance() {
    return !this.gameOver && this.chancesLeft > 0 && this.tray.some((p) => p !== null);
  }

  useChance() {
    if (!this.canUseChance()) return null;
    this.chancesLeft -= 1;

    // 남아있는 슬롯 개수만큼 새로 생성 (보드에 놓을 수 있는 블럭 우선 보장)
    const remainingIndices = [];
    this.tray.forEach((p, idx) => {
      if (p) remainingIndices.push(idx);
    });
    const fresh = generateSmartTray(this.board, remainingIndices.length);
    remainingIndices.forEach((slotIdx, i) => {
      this.tray[slotIdx] = fresh[i];
    });

    // 교체 후에도 정말로 놓을 곳이 없고 찬스도 0이면 게임 오버
    if (!this.hasAnyMove() && this.chancesLeft === 0) {
      this.gameOver = true;
    }
    return {
      chancesLeft: this.chancesLeft,
      gameOver: this.gameOver,
    };
  }

  placePiece(trayIndex, baseR, baseC) {
    if (this.gameOver) return null;
    const piece = this.tray[trayIndex];
    if (!piece) return null;
    if (!canPlaceShape(this.board, piece.cells, baseR, baseC)) return null;

    const placedCells = [];
    for (const [dr, dc] of piece.cells) {
      const r = baseR + dr;
      const c = baseC + dc;
      this.board[r][c] = piece.tone;
      placedCells.push({ r, c, tone: piece.tone });
    }
    this.tray[trayIndex] = null;

    // 클리어 검사
    const fullRows = [];
    const fullCols = [];
    const fullBoxes = [];

    for (let r = 0; r < BOARD_SIZE; r++) {
      if (this.board[r].every((v) => v !== 0)) fullRows.push(r);
    }
    for (let c = 0; c < BOARD_SIZE; c++) {
      let ok = true;
      for (let r = 0; r < BOARD_SIZE; r++) {
        if (this.board[r][c] === 0) {
          ok = false;
          break;
        }
      }
      if (ok) fullCols.push(c);
    }
    for (let br = 0; br < 3; br++) {
      for (let bc = 0; bc < 3; bc++) {
        let ok = true;
        for (let r = br * 3; r < br * 3 + 3; r++) {
          for (let c = bc * 3; c < bc * 3 + 3; c++) {
            if (this.board[r][c] === 0) {
              ok = false;
              break;
            }
          }
          if (!ok) break;
        }
        if (ok) fullBoxes.push({ br, bc });
      }
    }

    const units = fullRows.length + fullCols.length + fullBoxes.length;
    const clearedCells = [];
    const clearedKeySet = new Set();

    const addCleared = (r, c) => {
      const key = `${r},${c}`;
      if (!clearedKeySet.has(key)) {
        clearedKeySet.add(key);
        clearedCells.push({ r, c, tone: this.board[r][c] });
      }
    };

    for (const r of fullRows) {
      for (let c = 0; c < BOARD_SIZE; c++) addCleared(r, c);
    }
    for (const c of fullCols) {
      for (let r = 0; r < BOARD_SIZE; r++) addCleared(r, c);
    }
    for (const { br, bc } of fullBoxes) {
      for (let r = br * 3; r < br * 3 + 3; r++) {
        for (let c = bc * 3; c < bc * 3 + 3; c++) addCleared(r, c);
      }
    }

    for (const { r, c } of clearedCells) {
      this.board[r][c] = 0;
    }

    // 점수 계산
    let pointsGained = piece.cells.length * 10;
    let comboBonus = 0;
    let allClearBonus = 0;

    if (units > 0) {
      this.streak += 1;
      this.linesCleared += units;
      if (this.streak > this.maxCombo) this.maxCombo = this.streak;

      const unitScore =
        units === 1 ? 100 : units === 2 ? 260 : units === 3 ? 480 : 700 + (units - 4) * 260;
      pointsGained += unitScore;

      if (this.streak >= 2) {
        comboBonus = units * 60 * this.streak;
        pointsGained += comboBonus;
      }

      // 올클리어 보너스
      const isAllClear = this.board.every((row) => row.every((v) => v === 0));
      if (isAllClear) {
        allClearBonus = 1000;
        pointsGained += allClearBonus;
      }
    } else {
      this.streak = 0;
    }

    this.score += pointsGained;

    let isNewRecordNow = false;
    if (this.score > this.bestScore) {
      if (!this.newRecordTriggered && this.bestScore > 0) {
        isNewRecordNow = true;
        this.newRecordTriggered = true;
      }
      this.bestScore = this.score;
      this.saveBestScore(this.bestScore);
    }

    // 3개 모두 놓았으면 새 트레이 지급 (억지 게임오버 방지)
    let refilled = false;
    if (this.tray.every((p) => p === null)) {
      this.tray = generateSmartTray(this.board, 3);
      refilled = true;
    }

    // 게임오버 체크 (놓을 곳이 없는데 찬스도 0이면 종료, 찬스 있으면 안내 유도)
    const anyMove = this.hasAnyMove();
    let needsChanceHint = false;
    if (!anyMove) {
      if (this.chancesLeft > 0) {
        needsChanceHint = true;
      } else {
        this.gameOver = true;
      }
    }

    // 칭찬 메시지 생성
    let praise = '';
    if (allClearBonus > 0) {
      praise = '완벽해요! 보드 올클리어!';
    } else if (units >= 3 && this.streak >= 2) {
      praise = `대박! ${units}줄 동시 · ${this.streak}콤보!`;
    } else if (units >= 3) {
      praise = `대박! ${units}줄 동시 클리어!`;
    } else if (this.streak >= 3) {
      praise = `최고예요! ${this.streak}연속 콤보!`;
    } else if (this.streak === 2) {
      praise = units >= 2 ? `멋져요! ${units}줄 · 2콤보!` : '2콤보!';
    } else if (units === 2) {
      praise = '훌륭해요! 2줄 동시 클리어!';
    }

    return {
      placedCells,
      clearedCells,
      fullRows,
      fullCols,
      fullBoxes,
      units,
      streak: this.streak,
      pointsGained,
      comboBonus,
      allClearBonus,
      praise,
      isNewRecordNow,
      refilled,
      needsChanceHint,
      gameOver: this.gameOver,
    };
  }
}
