// Web Audio API 기반 나무 블럭 사운드 엔진 (외부 mp3 불필요)

const STORAGE_KEY = 'wood-sudoku-sound-enabled';

// 경쾌한 124 BPM 우드 마림바 배경음악 음계 (Hz)
const NOTE = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0,
};

// 8분음표 32스텝 (4마디: C - Am - F - G) 신나는 멜로디 & 베이스 & 코드
const BGM_MELODY = [
  NOTE.E5, 0, NOTE.G5, NOTE.E5, NOTE.C5, 0, NOTE.D5, NOTE.E5,
  NOTE.A4, 0, NOTE.C5, NOTE.E5, NOTE.D5, 0, NOTE.C5, 0,
  NOTE.F5, 0, NOTE.A5, NOTE.F5, NOTE.E5, 0, NOTE.D5, NOTE.C5,
  NOTE.G5, 0, NOTE.E5, NOTE.D5, NOTE.C5, 0, NOTE.D5, NOTE.G4,
];

const BGM_BASS = [
  NOTE.C3, 0, 0, NOTE.G3, NOTE.C3, 0, NOTE.E3, NOTE.G3,
  NOTE.A3, 0, 0, NOTE.E3, NOTE.A3, 0, NOTE.C3, NOTE.E3,
  NOTE.F3, 0, 0, NOTE.C3, NOTE.F3, 0, NOTE.A3, NOTE.C3,
  NOTE.G3, 0, 0, NOTE.D3, NOTE.G3, 0, NOTE.B3, NOTE.D3,
];

const BGM_CHORDS = [
  [NOTE.E4, NOTE.G4, NOTE.C5],
  [NOTE.C4, NOTE.E4, NOTE.A4],
  [NOTE.C4, NOTE.F4, NOTE.A4],
  [NOTE.B3, NOTE.D4, NOTE.G4],
];

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.bgmGain = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmRunning = false;
    this.noiseBuffer = null;
    this.enabled = true;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'false') this.enabled = false;
    } catch {
      // ignore storage errors
    }

    // 첫 사용자 조작 시 자동으로 신나는 배경음악 시작
    const unlock = () => {
      if (this.enabled) {
        this.ensureContext();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pauseBgmLoop();
      } else if (this.enabled && this.ctx && this.ctx.state !== 'closed') {
        this.ctx.resume().catch(() => {});
        this.startBgmLoop();
      }
    });
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.setValueAtTime(0.42, this.ctx.currentTime);
      this.bgmGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.startBgmLoop();
    return this.ctx;
  }

  createNoiseBuffer() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.08);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  startBgmLoop() {
    if (!this.enabled || !this.ctx || this.bgmRunning || document.hidden) return;
    this.bgmRunning = true;
    const stepMs = (60 / 124 / 2) * 1000; // 124 BPM, 8분음표 간격
    if (this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.08);
    }
    this.playBgmStep();
    this.bgmTimer = window.setInterval(() => this.playBgmStep(), stepMs);
  }

  pauseBgmLoop() {
    this.bgmRunning = false;
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
  }

  playBgmStep() {
    if (!this.enabled || !this.ctx || !this.bgmGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const step = this.bgmStep;
    this.bgmStep = (this.bgmStep + 1) % 32;

    // 1) 통통 튀는 마림바 멜로디
    const mel = BGM_MELODY[step];
    if (mel) {
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const og = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(mel, now);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(mel * 2, now);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      og.gain.setValueAtTime(0.045, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(g);
      overtone.connect(og);
      og.connect(g);
      g.connect(this.bgmGain);
      osc.start(now);
      overtone.start(now);
      osc.stop(now + 0.24);
      overtone.stop(now + 0.11);
    }

    // 2) 경쾌한 바운시 베이스
    const bass = BGM_BASS[step];
    if (bass) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(bass, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g);
      g.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.28);
    }

    // 3) 오프비트 경쾌한 코드 촙 (스텝 2, 6, 10, ...)
    if (step % 4 === 2) {
      const chord = BGM_CHORDS[Math.floor(step / 8)];
      chord.forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.04, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.13);
      });
    }

    // 4) 부드러운 킥 드럼 (4박자 정박: 0, 4, 8, ...)
    if (step % 4 === 0) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(128, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    // 5) 쉐이커 / 경쾌한 우드 리듬
    if (this.noiseBuffer && (step % 2 === 1 || step % 8 === 4)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(step % 8 === 4 ? 1800 : 5200, now);
      const g = this.ctx.createGain();
      const vol = step % 8 === 4 ? 0.095 : 0.045;
      const dur = step % 8 === 4 ? 0.065 : 0.032;
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.bgmGain);
      src.start(now);
      src.stop(now + dur + 0.01);
    }
  }

  isEnabled() {
    return this.enabled;
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(STORAGE_KEY, String(this.enabled));
    } catch {
      // ignore
    }
    if (this.enabled) {
      this.ensureContext();
      this.playSelect();
    } else {
      this.pauseBgmLoop();
    }
    return this.enabled;
  }

  // 블럭 집기 / 버튼 클릭: 가벼운 나무 "톡"
  playSelect() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  // 나무 블럭 보드에 놓기: 묵직하고 맑은 우드블럭 "탁!"
  playWoodTap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1) 나무 공명 바디음
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(240, now);
    body.frequency.exponentialRampToValueAtTime(115, now + 0.07);
    bodyGain.gain.setValueAtTime(0.38, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    body.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.1);

    // 2) 단단한 나무 타격 어택음
    const knock = ctx.createOscillator();
    const knockGain = ctx.createGain();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(680, now);
    knock.frequency.exponentialRampToValueAtTime(260, now + 0.032);
    knockGain.gain.setValueAtTime(0.24, now);
    knockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    knock.connect(knockGain);
    knockGain.connect(ctx.destination);
    knock.start(now);
    knock.stop(now + 0.045);

    // 3) 짧은 노이즈 클릭 (나무 질감)
    const bufferSize = Math.floor(ctx.sampleRate * 0.025);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.Q.setValueAtTime(1.8, now);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.22, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
  }

  // 배치 불가 시 부드러운 둔탁음
  playInvalid() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.11);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  // 줄 / 3x3 클리어: 경쾌한 화음 + 콤보에 따른 상승음
  playClear(units = 1, streak = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 콤보와 동시 클리어 수에 따라 반음씩 상승
    const pitchBoost = Math.pow(2, Math.min(streak - 1 + (units - 1), 10) / 12);
    const baseNotes = units >= 3
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : units === 2
        ? [523.25, 659.25, 783.99, 1046.5]
        : [523.25, 659.25, 783.99];

    baseNotes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq * pitchBoost, start);
      osc2.frequency.setValueAtTime(freq * pitchBoost * 2, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);

      const gain2 = ctx.createGain();
      gain2.gain.setValueAtTime(0.07, start);
      gain2.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

      osc.connect(gain);
      osc2.connect(gain2);
      gain2.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc2.start(start);
      osc.stop(start + 0.36);
      osc2.stop(start + 0.2);
    });
  }

  // 새 블럭 바꾸기(찬스) 상쾌한 셔플음
  playChance() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, i) => {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  // 신기록 팡파레!
  playNewRecord() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq = [
      { f: 523.25, t: 0, d: 0.14 },
      { f: 659.25, t: 0.11, d: 0.14 },
      { f: 783.99, t: 0.22, d: 0.14 },
      { f: 1046.5, t: 0.34, d: 0.45 },
      { f: 783.99, t: 0.34, d: 0.45 },
      { f: 659.25, t: 0.34, d: 0.45 },
    ];
    seq.forEach(({ f, t, d }) => {
      const start = now + t;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + d + 0.03);
    });
  }

  // 게임 종료: 부드러운 마무리 화음
  playGameOver() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((f, i) => {
      const start = now + i * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.35);
    });
  }
}

export const sound = new SoundEngine();
