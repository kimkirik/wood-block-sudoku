// 화려한 나무 파편 / 빛 파티클 / 라인 섬광 / 점수 팝업 캔버스 이펙트

const WOOD_PARTICLE_COLORS = [
  '#f5d293',
  '#e3a857',
  '#c98237',
  '#9e5921',
  '#ffe7a8',
  '#fff7d6',
];

export class EffectsManager {
  constructor(canvas, boardEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.boardEl = boardEl;
    this.particles = [];
    this.beams = [];
    this.floaters = [];
    this.rafId = null;
    this.lastTime = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;
  }

  getCellCenter(r, c) {
    const boardRect = this.boardEl.getBoundingClientRect();
    const canvasRect = this.canvas.getBoundingClientRect();
    const cellW = boardRect.width / 9;
    const cellH = boardRect.height / 9;
    return {
      x: boardRect.left - canvasRect.left + (c + 0.5) * cellW,
      y: boardRect.top - canvasRect.top + (r + 0.5) * cellH,
      cellW,
      cellH,
    };
  }

  // 블럭 착지 시 은은한 먼지/빛 링
  spawnPlaceDust(placedCells) {
    this.resize();
    for (const { r, c } of placedCells) {
      const { x, y, cellW } = this.getCellCenter(r, c);
      for (let i = 0; i < 4; i++) {
        const angle = (Math.PI * 2 * i) / 4 + Math.random() * 0.6;
        const speed = 28 + Math.random() * 45;
        this.particles.push({
          kind: 'spark',
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.5 + Math.random() * 2.5,
          color: '#ffe9b8',
          alpha: 0.85,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.14,
          gravity: 40,
          rot: 0,
          vrot: 0,
        });
      }
      // 미세한 착지 링
      this.beams.push({
        kind: 'ring',
        x,
        y,
        r: cellW * 0.3,
        maxR: cellW * 0.72,
        life: 0,
        maxLife: 0.24,
        color: 'rgba(255, 232, 165, 0.55)',
      });
    }
    this.startLoop();
  }

  // 줄/3x3 클리어 시 나무 파편 + 빛 파티클 + 라인 섬광
  spawnClearBurst(result) {
    this.resize();
    const boardRect = this.boardEl.getBoundingClientRect();
    const canvasRect = this.canvas.getBoundingClientRect();
    const ox = boardRect.left - canvasRect.left;
    const oy = boardRect.top - canvasRect.top;
    const cellW = boardRect.width / 9;
    const cellH = boardRect.height / 9;

    // 1) 라인 섬광 (가로줄)
    for (const r of result.fullRows) {
      this.beams.push({
        kind: 'rect',
        x: ox,
        y: oy + r * cellH,
        w: boardRect.width,
        h: cellH,
        life: 0,
        maxLife: 0.42,
      });
    }
    // 2) 라인 섬광 (세로줄)
    for (const c of result.fullCols) {
      this.beams.push({
        kind: 'rect',
        x: ox + c * cellW,
        y: oy,
        w: cellW,
        h: boardRect.height,
        life: 0,
        maxLife: 0.42,
      });
    }
    // 3) 3x3 구역 섬광
    for (const { br, bc } of result.fullBoxes) {
      this.beams.push({
        kind: 'rect',
        x: ox + bc * 3 * cellW,
        y: oy + br * 3 * cellH,
        w: cellW * 3,
        h: cellH * 3,
        life: 0,
        maxLife: 0.48,
      });
    }

    // 4) 셀별 나무 파편 + 황금 빛 파티클 폭발
    const intensity = Math.min(result.units + (result.streak >= 2 ? 1 : 0), 4);
    for (const { r, c } of result.clearedCells) {
      const { x, y } = this.getCellCenter(r, c);
      const chipCount = 4 + intensity * 2;
      for (let i = 0; i < chipCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * (140 + intensity * 45);
        const isSpark = i % 3 === 0;
        this.particles.push({
          kind: isSpark ? 'spark' : 'chip',
          x: x + (Math.random() - 0.5) * cellW * 0.5,
          y: y + (Math.random() - 0.5) * cellH * 0.5,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 65,
          size: isSpark ? 3.5 + Math.random() * 4 : 5 + Math.random() * 6,
          color: WOOD_PARTICLE_COLORS[Math.floor(Math.random() * WOOD_PARTICLE_COLORS.length)],
          alpha: 1,
          life: 0,
          maxLife: 0.52 + Math.random() * 0.32,
          gravity: isSpark ? 140 : 420,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 14,
        });
      }
    }

    // 5) 중앙 점수 플로팅 텍스트
    if (result.clearedCells.length > 0) {
      let avgX = 0;
      let avgY = 0;
      for (const { r, c } of result.clearedCells) {
        const pt = this.getCellCenter(r, c);
        avgX += pt.x;
        avgY += pt.y;
      }
      avgX /= result.clearedCells.length;
      avgY /= result.clearedCells.length;

      this.floaters.push({
        text: `+${result.pointsGained}`,
        x: avgX,
        y: avgY,
        vy: -75,
        life: 0,
        maxLife: 0.95,
        big: result.units >= 2 || result.streak >= 2,
      });
    }

    this.startLoop();
  }

  startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      this.updateAndDraw(dt);
      if (this.particles.length || this.beams.length || this.floaters.length) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.ctx.clearRect(0, 0, this.width, this.height);
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  updateAndDraw(dt) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // 섬광 & 링
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.beams.splice(i, 1);
        continue;
      }
      const t = b.life / b.maxLife;
      const alpha = 1 - t;
      ctx.save();
      if (b.kind === 'rect') {
        const grad = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
        grad.addColorStop(0, `rgba(255, 240, 170, ${alpha * 0.78})`);
        grad.addColorStop(0.5, `rgba(255, 255, 240, ${alpha * 0.95})`);
        grad.addColorStop(1, `rgba(255, 200, 85, ${alpha * 0.78})`);
        ctx.fillStyle = grad;
        ctx.shadowColor = 'rgba(255, 210, 90, 0.9)';
        ctx.shadowBlur = 18;
        ctx.fillRect(b.x, b.y, b.w, b.h);
      } else if (b.kind === 'ring') {
        const curR = b.r + (b.maxR - b.r) * t;
        ctx.strokeStyle = `rgba(255, 232, 165, ${alpha * 0.65})`;
        ctx.lineWidth = 3 * alpha;
        ctx.beginPath();
        ctx.arc(b.x, b.y, curR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 파티클 (나무 파편 & 빛)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.kind === 'chip') {
        // 입체 나무 파편 사각형
        ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
        ctx.strokeStyle = 'rgba(92, 48, 12, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
      } else {
        // 빛 파티클
        ctx.shadowColor = '#ffd56a';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1 - t * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 플로팅 점수
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life += dt;
      if (f.life >= f.maxLife) {
        this.floaters.splice(i, 1);
        continue;
      }
      const t = f.life / f.maxLife;
      f.y += f.vy * dt;
      f.vy *= 0.96;

      ctx.save();
      ctx.globalAlpha = t < 0.7 ? 1 : (1 - t) / 0.3;
      ctx.font = `900 ${f.big ? 38 : 28}px "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#4a2508';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.big ? '#ffe066' : '#fff8dc';
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }
}
