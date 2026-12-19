import './styles.css';
import {
  BOARD_SIZE,
  WoodSudokuGame,
  canPlaceAnywhere,
  canPlaceShape,
  previewClears,
} from './engine.js';
import { sound } from './audio.js';
import { EffectsManager } from './effects.js';
import {
  fetchScores,
  getSavedPlayerName,
  submitScore,
} from './ranking.js';

const TOUCH_LIFT_PX = 68; // 모바일 터치 시 손가락 위로 띄우는 높이 (+68px)
const DRAG_THRESHOLD_PX = 7;

export function initWoodSudoku(viewMode) {
  const isPc = viewMode === 'pc';
  const isApk = window.location.search.includes('apk=1') || window.location.hostname === 'wood-block-sudoku.local';
  const submitMode = isApk ? 'apk' : isPc ? 'pc' : 'mobile';

  const game = new WoodSudokuGame();

  // DOM 참조
  const boardFrame = document.getElementById('board-frame');
  const boardEl = document.getElementById('board-grid');
  const traySlots = [
    document.getElementById('tray-0'),
    document.getElementById('tray-1'),
    document.getElementById('tray-2'),
  ];
  const scoreEl = document.getElementById('score-val');
  const bestEl = document.getElementById('best-val');
  const chanceBtn = document.getElementById('btn-chance');
  const newGameBtn = document.getElementById('btn-new-game');
  const soundBtn = document.getElementById('btn-sound');
  const rankBtn = document.getElementById('btn-ranking');
  const dragGhost = document.getElementById('drag-ghost');
  const praiseEl = document.getElementById('praise-popup');
  const toastEl = document.getElementById('toast-banner');
  const fxCanvas = document.getElementById('fx-canvas');
  const guideEl = document.getElementById('pc-guide-strip');

  // 모달 DOM
  const gameoverModal = document.getElementById('modal-gameover');
  const goScoreEl = document.getElementById('go-score');
  const goLinesEl = document.getElementById('go-lines');
  const goComboEl = document.getElementById('go-combo');
  const rankForm = document.getElementById('rank-save-form');
  const rankInput = document.getElementById('rank-name-input');
  const rankSubmitBtn = document.getElementById('rank-submit-btn');
  const rankErrorEl = document.getElementById('rank-error-msg');
  const rankSavedEl = document.getElementById('rank-saved-msg');
  const goNewBtn = document.getElementById('go-new-btn');
  const goRankBtn = document.getElementById('go-rank-btn');
  const goCloseBtn = document.getElementById('go-close-btn');

  const rankingModal = document.getElementById('modal-ranking');
  const rankingBody = document.getElementById('ranking-body');
  const rankingCloseBtn = document.getElementById('ranking-close-btn');
  const rankingRefreshBtn = document.getElementById('ranking-refresh-btn');

  const effects = new EffectsManager(fxCanvas, boardEl);

  // 보드 81칸 DOM 미리 생성
  const cellEls = [];
  boardEl.innerHTML = '';
  for (let r = 0; r < BOARD_SIZE; r++) {
    const rowArr = [];
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = document.createElement('div');
      cell.className = 'board-cell';
      const boxIdx = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      if (boxIdx % 2 === 1) cell.classList.add('box-alt');
      if (c === 2 || c === 5) cell.classList.add('box-right');
      if (r === 2 || r === 5) cell.classList.add('box-bottom');
      if (c === 8) cell.classList.add('col-last');
      if (r === 8) cell.classList.add('row-last');
      cell.dataset.r = String(r);
      cell.dataset.c = String(c);
      boardEl.appendChild(cell);
      rowArr.push(cell);
    }
    cellEls.push(rowArr);
  }

  // 상태 변수
  let selectedTrayIndex = null;
  let hoverAnchor = null; // { r, c }
  let dragState = null; // { trayIndex, pointerId, startX, startY, isDragging, isTouch, cellSize }
  let toastTimer = null;
  let praiseTimer = null;
  let lastSavedRecordId = null;
  let hasSubmittedCurrentGame = false;

  // 유틸
  const fmt = (n) => new Intl.NumberFormat('ko-KR').format(Math.floor(n || 0));

  function showToast(msg, duration = 2600) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
  }

  function showPraise(text) {
    if (!text) return;
    praiseEl.textContent = text;
    praiseEl.classList.remove('show');
    void praiseEl.offsetWidth; // reflow
    praiseEl.classList.add('show');
    clearTimeout(praiseTimer);
    praiseTimer = setTimeout(() => praiseEl.classList.remove('show'), 1200);
  }

  function triggerBoardShake() {
    boardFrame.classList.remove('shake');
    void boardFrame.offsetWidth;
    boardFrame.classList.add('shake');
  }

  function updateSoundButton() {
    const on = sound.isEnabled();
    soundBtn.innerHTML = on ? '🔊 소리 켜짐' : '🔇 소리 꺼짐';
    soundBtn.setAttribute('aria-pressed', String(on));
  }

  function updateGuideText() {
    if (!guideEl) return;
    if (selectedTrayIndex !== null && game.tray[selectedTrayIndex]) {
      guideEl.textContent = '✨ 블럭이 선택되었습니다! 보드 위 놓을 칸에 마우스를 대고 클릭하세요 (ESC: 취소)';
    } else {
      guideEl.textContent = '💡 마우스로 블럭을 끌어다 놓거나, 블럭을 클릭한 뒤 보드 위 원하는 칸을 클릭해 놓으세요!';
    }
  }

  function buildPieceElement(piece, cellPx) {
    const grid = document.createElement('div');
    grid.className = 'piece-grid';
    grid.style.gridTemplateColumns = `repeat(${piece.cols}, ${cellPx}px)`;
    grid.style.gridTemplateRows = `repeat(${piece.rows}, ${cellPx}px)`;

    const cellSet = new Set(piece.cells.map(([r, c]) => `${r},${c}`));
    for (let r = 0; r < piece.rows; r++) {
      for (let c = 0; c < piece.cols; c++) {
        if (cellSet.has(`${r},${c}`)) {
          const cube = document.createElement('div');
          cube.className = `wood-cube tone-${piece.tone}`;
          grid.appendChild(cube);
        } else {
          const empty = document.createElement('div');
          empty.className = 'piece-cell-empty';
          grid.appendChild(empty);
        }
      }
    }
    return grid;
  }

  function renderBoard(justPlacedList = []) {
    const placedSet = new Set(justPlacedList.map(({ r, c }) => `${r},${c}`));
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const cell = cellEls[r][c];
        const tone = game.board[r][c];
        cell.classList.remove('preview-valid', 'preview-clear');
        if (tone > 0) {
          let cube = cell.firstElementChild;
          if (!cube) {
            cube = document.createElement('div');
            cell.appendChild(cube);
          }
          cube.className = `wood-cube tone-${tone}${placedSet.has(`${r},${c}`) ? ' just-placed' : ''}`;
        } else {
          cell.innerHTML = '';
        }
      }
    }
  }

  function clearPreview() {
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        cellEls[r][c].classList.remove('preview-valid', 'preview-clear');
      }
    }
  }

  function renderPreview(piece, baseR, baseC) {
    clearPreview();
    if (!piece) return false;
    if (!canPlaceShape(game.board, piece.cells, baseR, baseC)) return false;

    for (const [dr, dc] of piece.cells) {
      cellEls[baseR + dr][baseC + dc].classList.add('preview-valid');
    }

    const clr = previewClears(game.board, piece.cells, baseR, baseC);
    if (clr && clr.units > 0) {
      for (const key of clr.clearSet) {
        const [r, c] = key.split(',').map(Number);
        cellEls[r][c].classList.add('preview-clear');
      }
    }
    return true;
  }

  function renderTray() {
    const baseCell = isPc ? 26 : 19;
    traySlots.forEach((slot, idx) => {
      const piece = game.tray[idx];
      slot.innerHTML = '';
      slot.classList.remove('has-piece', 'empty', 'selected', 'dragging-source', 'unplaceable');

      if (!piece) {
        slot.classList.add('empty');
        return;
      }

      slot.classList.add('has-piece');
      const maxDim = Math.max(piece.rows, piece.cols);
      const cellPx = maxDim >= 5 ? Math.round(baseCell * 0.68) : maxDim === 4 ? Math.round(baseCell * 0.8) : baseCell;
      slot.appendChild(buildPieceElement(piece, cellPx));

      if (selectedTrayIndex === idx) {
        slot.classList.add('selected');
      }
      if (!canPlaceAnywhere(game.board, piece.cells)) {
        slot.classList.add('unplaceable');
      }
    });
    updateGuideText();
  }

  function renderHud() {
    scoreEl.textContent = fmt(game.score);
    bestEl.textContent = fmt(game.bestScore);
    chanceBtn.innerHTML = `🔄 새 블럭 바꾸기 <span>(${game.chancesLeft}/2)</span>`;
    chanceBtn.disabled = !game.canUseChance();
    if (game.chancesLeft > 0 && !game.hasAnyMove() && !game.gameOver) {
      chanceBtn.classList.add('pulse-attention');
    } else {
      chanceBtn.classList.remove('pulse-attention');
    }
  }

  function renderAll(justPlaced = []) {
    renderBoard(justPlaced);
    renderTray();
    renderHud();
  }

  // 좌표 -> 보드 위 블럭 기준점(baseR, baseC) 계산
  function clientPointToAnchor(clientX, clientY, piece, liftPx = 0) {
    const rect = boardEl.getBoundingClientRect();
    const cellW = rect.width / BOARD_SIZE;
    const cellH = rect.height / BOARD_SIZE;
    const targetX = clientX;
    const targetY = clientY - liftPx;

    // 블럭 중심이 targetX, targetY에 오도록 좌상단 기준점 계산
    const colFloat = (targetX - rect.left) / cellW - piece.cols / 2;
    const rowFloat = (targetY - rect.top) / cellH - piece.rows / 2;
    const baseC = Math.round(colFloat);
    const baseR = Math.round(rowFloat);

    // 보드 바깥으로 완전히 벗어났으면 null
    if (
      targetX < rect.left - cellW * 1.4 ||
      targetX > rect.right + cellW * 1.4 ||
      targetY < rect.top - cellH * 1.4 ||
      targetY > rect.bottom + cellH * 1.4
    ) {
      return null;
    }

    if (canPlaceShape(game.board, piece.cells, baseR, baseC)) {
      return { r: baseR, c: baseC };
    }

    // 손맛 보정: 인접 ±1칸 중 가장 가까운 유효 자리 탐색 (어르신 배려 스냅)
    let best = null;
    let bestDist = Infinity;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = baseR + dr;
        const nc = baseC + dc;
        if (canPlaceShape(game.board, piece.cells, nr, nc)) {
          const dist = Math.hypot(nr - rowFloat, nc - colFloat);
          if (dist < 0.85 && dist < bestDist) {
            bestDist = dist;
            best = { r: nr, c: nc };
          }
        }
      }
    }
    return best;
  }

  // 실제 블럭 배치 실행
  function commitPlacement(trayIndex, baseR, baseC) {
    const result = game.placePiece(trayIndex, baseR, baseC);
    if (!result) {
      sound.playInvalid();
      return false;
    }

    selectedTrayIndex = null;
    hoverAnchor = null;
    clearPreview();

    sound.playWoodTap();
    renderAll(result.placedCells);
    effects.spawnPlaceDust(result.placedCells);

    if (result.units > 0) {
      setTimeout(() => {
        sound.playClear(result.units, result.streak);
        effects.spawnClearBurst(result);
        if (result.praise) {
          showPraise(result.praise);
        }
        if (result.units >= 2 || result.streak >= 2) {
          triggerBoardShake();
        }
      }, 65);
    }

    if (result.isNewRecordNow) {
      setTimeout(() => {
        sound.playNewRecord();
        showToast('🎉 최고 신기록을 경신했어요!', 2600);
      }, 220);
    }

    if (result.needsChanceHint) {
      showToast('💡 놓을 자리가 없어요! "새 블럭 바꾸기" 찬스를 사용해 보세요!', 3600);
    }

    if (result.gameOver) {
      setTimeout(() => openGameOverModal(), 480);
    }
    return true;
  }

  // =========================================================
  // 드래그 + 클릭 배치 인터랙션 (PC & 모바일 공통)
  // =========================================================
  function startGhost(piece, clientX, clientY, liftPx) {
    const boardRect = boardEl.getBoundingClientRect();
    const boardCellPx = Math.floor(boardRect.width / BOARD_SIZE) - 2;
    dragGhost.innerHTML = '';
    dragGhost.appendChild(buildPieceElement(piece, boardCellPx));
    dragGhost.classList.add('active');
    moveGhost(clientX, clientY, liftPx);
  }

  function moveGhost(clientX, clientY, liftPx) {
    const w = dragGhost.offsetWidth;
    const h = dragGhost.offsetHeight;
    const tx = Math.round(clientX - w / 2);
    const ty = Math.round(clientY - liftPx - h / 2);
    dragGhost.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
  }

  function stopGhost() {
    dragGhost.classList.remove('active');
    dragGhost.innerHTML = '';
  }

  traySlots.forEach((slot, idx) => {
    slot.addEventListener('pointerdown', (e) => {
      if (game.gameOver) return;
      const piece = game.tray[idx];
      if (!piece) return;
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;

      e.preventDefault();
      sound.ensureContext();
      slot.setPointerCapture(e.pointerId);

      const isTouch = e.pointerType === 'touch';
      dragState = {
        trayIndex: idx,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        isDragging: false,
        isTouch,
        liftPx: isTouch ? TOUCH_LIFT_PX : 0,
      };
    });

    slot.addEventListener('pointermove', (e) => {
      if (!dragState || dragState.pointerId !== e.pointerId) return;
      const piece = game.tray[dragState.trayIndex];
      if (!piece) return;

      const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
      if (!dragState.isDragging && dist >= DRAG_THRESHOLD_PX) {
        dragState.isDragging = true;
        selectedTrayIndex = null;
        slot.classList.add('dragging-source');
        sound.playSelect();
        startGhost(piece, e.clientX, e.clientY, dragState.liftPx);
      }

      if (dragState.isDragging) {
        moveGhost(e.clientX, e.clientY, dragState.liftPx);
        const anchor = clientPointToAnchor(e.clientX, e.clientY, piece, dragState.liftPx);
        if (anchor) {
          hoverAnchor = anchor;
          renderPreview(piece, anchor.r, anchor.c);
        } else {
          hoverAnchor = null;
          clearPreview();
        }
      }
    });

    const finishPointer = (e) => {
      if (!dragState || dragState.pointerId !== e.pointerId) return;
      const st = dragState;
      dragState = null;

      try {
        slot.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      slot.classList.remove('dragging-source');

      const piece = game.tray[st.trayIndex];
      if (st.isDragging) {
        stopGhost();
        const anchor = piece ? clientPointToAnchor(e.clientX, e.clientY, piece, st.liftPx) : null;
        clearPreview();
        if (anchor) {
          commitPlacement(st.trayIndex, anchor.r, anchor.c);
        } else {
          sound.playInvalid();
          renderTray();
        }
      } else {
        // 드래그하지 않고 클릭/탭 -> 클릭 배치 모드 선택 토글!
        if (selectedTrayIndex === st.trayIndex) {
          selectedTrayIndex = null;
          clearPreview();
        } else {
          selectedTrayIndex = st.trayIndex;
          sound.playSelect();
        }
        renderTray();
      }
    };

    slot.addEventListener('pointerup', finishPointer);
    slot.addEventListener('pointercancel', () => {
      if (!dragState) return;
      dragState = null;
      slot.classList.remove('dragging-source');
      stopGhost();
      clearPreview();
    });
  });

  // 클릭 배치 모드: 보드 위 마우스 호버 미리보기 & 클릭 확정
  boardEl.addEventListener('pointermove', (e) => {
    if (dragState?.isDragging) return;
    if (selectedTrayIndex === null) return;
    const piece = game.tray[selectedTrayIndex];
    if (!piece) return;

    const anchor = clientPointToAnchor(e.clientX, e.clientY, piece, 0);
    if (anchor) {
      hoverAnchor = anchor;
      renderPreview(piece, anchor.r, anchor.c);
    } else {
      hoverAnchor = null;
      clearPreview();
    }
  });

  boardEl.addEventListener('pointerleave', () => {
    if (!dragState?.isDragging && selectedTrayIndex !== null) {
      hoverAnchor = null;
      clearPreview();
    }
  });

  boardEl.addEventListener('click', (e) => {
    if (selectedTrayIndex === null) return;
    const piece = game.tray[selectedTrayIndex];
    if (!piece) return;

    const anchor = clientPointToAnchor(e.clientX, e.clientY, piece, 0) || hoverAnchor;
    if (anchor) {
      commitPlacement(selectedTrayIndex, anchor.r, anchor.c);
    } else {
      sound.playInvalid();
      showToast('이 자리에는 블럭을 놓을 수 없어요!', 1600);
    }
  });

  // ESC 키로 선택 취소
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (rankingModal.classList.contains('open')) {
        closeRankingModal();
      } else if (selectedTrayIndex !== null) {
        selectedTrayIndex = null;
        clearPreview();
        renderTray();
      }
    }
  });

  // =========================================================
  // 컨트롤 버튼 (찬스, 새 게임, 소리, 랭킹)
  // =========================================================
  chanceBtn.addEventListener('click', () => {
    if (!game.canUseChance()) return;
    const res = game.useChance();
    if (!res) return;
    selectedTrayIndex = null;
    clearPreview();
    sound.playChance();
    renderAll();
    showToast(`✨ 새 블럭으로 바꿨어요! (남은 찬스 ${res.chancesLeft}회)`, 2200);
    if (res.gameOver) {
      setTimeout(() => openGameOverModal(), 450);
    }
  });

  function startNewGame() {
    sound.playSelect();
    gameoverModal.classList.remove('open');
    rankingModal.classList.remove('open');
    selectedTrayIndex = null;
    hoverAnchor = null;
    hasSubmittedCurrentGame = false;
    clearPreview();
    game.reset();
    renderAll();
    showToast('🪵 새 게임을 시작합니다!', 1500);
  }

  newGameBtn.addEventListener('click', () => {
    if (game.score > 0 && !game.gameOver) {
      if (!window.confirm('현재 게임을 마치고 새 게임을 시작할까요?')) return;
    }
    startNewGame();
  });

  soundBtn.addEventListener('click', () => {
    sound.toggle();
    updateSoundButton();
  });

  // =========================================================
  // 게임 종료 모달 & 온라인 랭킹 등록 (라스트 가든 방식)
  // =========================================================
  function openGameOverModal() {
    sound.playGameOver();
    goScoreEl.textContent = fmt(game.score);
    goLinesEl.textContent = `${fmt(game.linesCleared)}줄`;
    goComboEl.textContent = `${game.maxCombo}콤보`;

    rankErrorEl.textContent = '';
    rankInput.value = getSavedPlayerName();

    if (hasSubmittedCurrentGame) {
      rankForm.style.display = 'none';
      rankSavedEl.style.display = 'block';
    } else {
      rankForm.style.display = 'flex';
      rankSavedEl.style.display = 'none';
      rankSubmitBtn.disabled = false;
      rankSubmitBtn.textContent = '랭킹 등록';
    }

    gameoverModal.classList.add('open');
    if (!hasSubmittedCurrentGame) {
      setTimeout(() => rankInput.focus(), 100);
    }
  }

  rankForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (hasSubmittedCurrentGame) return;

    const nickname = rankInput.value.trim();
    if (!nickname) {
      rankErrorEl.textContent = '닉네임을 입력해 주세요.';
      rankInput.focus();
      return;
    }

    rankErrorEl.textContent = '';
    rankSubmitBtn.disabled = true;
    rankSubmitBtn.textContent = '저장 중…';

    const res = await submitScore({
      name: nickname,
      score: game.score,
      lines: game.linesCleared,
      maxCombo: game.maxCombo,
      mode: submitMode,
    });

    if (!res.ok) {
      rankErrorEl.textContent = res.error || '저장에 실패했습니다.';
      rankSubmitBtn.disabled = false;
      rankSubmitBtn.textContent = '랭킹 등록';
      return;
    }

    hasSubmittedCurrentGame = true;
    lastSavedRecordId = res.record?.id || null;
    rankForm.style.display = 'none';
    rankSavedEl.style.display = 'block';

    if (res.offline) {
      rankSavedEl.textContent = `✅ ${nickname}님 기기 기록 저장 완료! (오프라인)`;
    } else if (typeof res.rank === 'number') {
      rankSavedEl.textContent = `🏆 ${nickname}님 랭킹 저장 완료! (전체 ${res.rank}위${res.rank > 100 ? ' · 100위 밖' : ''})`;
    } else {
      rankSavedEl.textContent = `✅ ${nickname}님 랭킹 저장 완료!`;
    }
    sound.playNewRecord();
  });

  goNewBtn.addEventListener('click', startNewGame);
  goCloseBtn.addEventListener('click', () => gameoverModal.classList.remove('open'));
  goRankBtn.addEventListener('click', () => {
    gameoverModal.classList.remove('open');
    openRankingModal();
  });

  // =========================================================
  // 온라인 랭킹보드 모달
  // =========================================================
  async function loadRankingTable() {
    rankingBody.innerHTML = `<div class="ranking-empty">🏆 온라인 랭킹을 불러오는 중…</div>`;
    const res = await fetchScores();
    const list = res.scores || [];

    if (list.length === 0) {
      rankingBody.innerHTML = `<div class="ranking-empty">아직 등록된 기록이 없어요.<br>첫 번째 1위 주인공이 되어 보세요!</div>`;
      return;
    }

    const modeBadge = (m) => (m === 'pc' ? '💻 PC' : m === 'apk' ? '📱 앱' : '📱 웹');
    const rowsHtml = list
      .map((item, idx) => {
        const rankNum = idx + 1;
        const badge =
          rankNum <= 3
            ? `<span class="rank-badge r${rankNum}">${rankNum}</span>`
            : `${rankNum}`;
        const dateStr = item.created_at
          ? new Date(item.created_at).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })
          : '-';
        const ownClass = item.id && item.id === lastSavedRecordId ? 'own-row' : '';
        const safeName = String(item.name || '익명')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return `<tr class="${ownClass}">
          <td>${badge}</td>
          <td style="text-align:left;padding-left:12px;">${safeName}</td>
          <td style="color:#ffd866;font-weight:900;">${fmt(item.score)}</td>
          <td>${fmt(item.lines || 0)}줄</td>
          <td style="font-size:13px;color:#e8c796;">${modeBadge(item.mode)} · ${dateStr}</td>
        </tr>`;
      })
      .join('');

    rankingBody.innerHTML = `
      ${res.offline ? `<div style="padding:8px 12px;background:rgba(255,190,60,0.16);color:#ffe4a0;font-size:13px;text-align:center;">${res.error}</div>` : ''}
      <table class="ranking-table">
        <thead>
          <tr>
            <th style="width:56px;">순위</th>
            <th style="text-align:left;padding-left:12px;">닉네임</th>
            <th>점수</th>
            <th>클리어</th>
            <th>기기/날짜</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  function openRankingModal() {
    sound.playSelect();
    rankingModal.classList.add('open');
    loadRankingTable();
  }

  function closeRankingModal() {
    rankingModal.classList.remove('open');
  }

  rankBtn.addEventListener('click', openRankingModal);
  rankingCloseBtn.addEventListener('click', closeRankingModal);
  rankingRefreshBtn.addEventListener('click', loadRankingTable);
  rankingModal.addEventListener('click', (e) => {
    if (e.target === rankingModal) closeRankingModal();
  });

  // 테스트/디버그 편의용 전역 노출
  window.__WOOD_SUDOKU__ = {
    game,
    renderAll,
    openGameOverModal,
    openRankingModal,
    commitPlacement,
  };

  // 초기 렌더
  updateSoundButton();
  renderAll();
}
