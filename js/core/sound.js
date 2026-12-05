/**
 * sound.js
 * Web Audio API 内蔵シンセ音源 + 外部音声ファイル対応のサウンド管理
 */
(function () {
  const SOUND = window.SOUND = {
    enabled: true,
    seVolume: 0.35,
    bgmVolume: 0.25,
    ctx: null,
    currentBgm: null,
    currentBgmKey: null
  };

  function ensureContext() {
    if (!SOUND.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) SOUND.ctx = new AudioCtx();
    }
    if (SOUND.ctx && SOUND.ctx.state === 'suspended') {
      SOUND.ctx.resume().catch(() => {});
    }
    return SOUND.ctx;
  }

  SOUND.toggle = function () {
    SOUND.enabled = !SOUND.enabled;
    if (!SOUND.enabled && SOUND.currentBgm) {
      SOUND.currentBgm.pause();
    } else if (SOUND.enabled && SOUND.currentBgm) {
      SOUND.currentBgm.play().catch(() => {});
    }
    return SOUND.enabled;
  };

  // 内蔵プロシージャルSE再生
  SOUND.playSE = function (type) {
    if (!SOUND.enabled) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const vol = SOUND.seVolume;

    switch (type) {
      case 'slash': // 軽い斬撃
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);
        gain.gain.setValueAtTime(vol * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.11);
        osc.start(now);
        osc.stop(now + 0.12);
        break;

      case 'slash_heavy': // 重斬撃・溜め斬り
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.24);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.25);
        break;

      case 'hit': // 通常ヒット
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.09);
        gain.gain.setValueAtTime(vol * 0.9, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.1);
        break;

      case 'crit': // 会心・弱点ヒット
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1100, now);
        osc.frequency.exponentialRampToValueAtTime(1850, now + 0.08);
        gain.gain.setValueAtTime(vol * 0.85, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.13);
        break;

      case 'dodge': // 回避
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
        gain.gain.setValueAtTime(vol * 0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.1);
        break;

      case 'hurt': // 被弾
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.22);
        gain.gain.setValueAtTime(vol * 0.8, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
        break;

      case 'roar': // モンスター咆哮
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(130, now);
        osc.frequency.linearRampToValueAtTime(85, now + 0.55);
        gain.gain.setValueAtTime(vol * 0.9, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.6);
        osc.start(now);
        osc.stop(now + 0.62);
        break;

      case 'ui': // メニュー決定音
        osc.type = 'sine';
        osc.frequency.setValueAtTime(740, now);
        osc.frequency.setValueAtTime(980, now + 0.04);
        gain.gain.setValueAtTime(vol * 0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.1);
        break;

      case 'clear': // クエストクリアファンファーレ
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.connect(g);
          g.connect(ctx.destination);
          const t = now + i * 0.12;
          o.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(vol * 0.7, t);
          g.gain.exponentialRampToValueAtTime(0.01, t + 0.35);
          o.start(t);
          o.stop(t + 0.36);
        });
        break;
    }
  };

  // 外部BGMファイル または 内蔵プロシージャルBGM再生（里BGM全3曲メドレー対応）
  SOUND.synthTimer = null;
  SOUND.synthStep = 0;
  SOUND.villageTrackIndex = 0;

  const VILLAGE_TRACKS = [
    {
      title: '桜舞う里の調べ',
      tempoMs: 360,
      leadWave: 'triangle',
      leadDecay: 0.65,
      melody: [
        587.33, 0,      659.25, 698.46, 880.00, 0,      698.46, 659.25,
        587.33, 0,      440.00, 0,      466.16, 440.00, 349.23, 0,
        329.63, 349.23, 440.00, 587.33, 659.25, 0,      587.33, 440.00,
        466.16, 0,      440.00, 349.23, 293.66, 0,      0,      0
      ],
      bass: [
        146.83, 0, 0, 0, 220.00, 0, 0, 0,
        146.83, 0, 0, 0, 116.54, 0, 110.00, 0,
        164.81, 0, 0, 0, 146.83, 0, 0, 0,
        116.54, 0, 110.00, 0, 146.83, 0, 0, 0
      ],
      sub: [
        0, 0, 440.00, 0, 0, 0, 587.33, 0,
        0, 0, 349.23, 0, 0, 0, 293.66, 0,
        0, 0, 329.63, 0, 0, 0, 440.00, 0,
        0, 0, 349.23, 0, 220.00, 0, 0, 0
      ]
    },
    {
      title: '夕凪と提灯の宵',
      tempoMs: 410,
      leadWave: 'sine', // 篠笛・尺八風のやわらかな音色
      leadDecay: 0.85,
      melody: [
        523.25, 0,      659.25, 783.99, 987.77, 0,      783.99, 659.25,
        698.46, 0,      659.25, 523.25, 493.88, 0,      0,      0,
        440.00, 523.25, 659.25, 783.99, 880.00, 0,      783.99, 659.25,
        587.33, 0,      493.88, 523.25, 523.25, 0,      0,      0
      ],
      bass: [
        130.81, 0, 0, 0, 196.00, 0, 0, 0,
        174.61, 0, 0, 0, 196.00, 0, 146.83, 0,
        110.00, 0, 0, 0, 174.61, 0, 0, 0,
        146.83, 0, 196.00, 0, 130.81, 0, 0, 0
      ],
      sub: [
        0, 392.00, 0, 523.25, 0, 493.88, 0, 392.00,
        0, 349.23, 0, 440.00, 0, 392.00, 293.66, 0,
        0, 329.63, 0, 440.00, 0, 523.25, 0, 440.00,
        0, 349.23, 0, 392.00, 261.63, 0, 0, 0
      ]
    },
    {
      title: '鍛冶場の槌音と祭り囃子',
      tempoMs: 310,
      leadWave: 'triangle', // 軽快な三味線撥弦風
      leadDecay: 0.45,
      melody: [
        659.25, 659.25, 783.99, 880.00, 987.77, 880.00, 783.99, 659.25,
        587.33, 659.25, 783.99, 0,      659.25, 587.33, 493.88, 0,
        493.88, 587.33, 659.25, 783.99, 880.00, 0,      987.77, 1174.66,
        987.77, 880.00, 783.99, 659.25, 659.25, 0,      0,      0
      ],
      bass: [
        164.81, 0, 246.94, 0, 164.81, 0, 246.94, 0,
        146.83, 0, 220.00, 0, 123.47, 0, 185.00, 0,
        123.47, 0, 185.00, 0, 146.83, 0, 220.00, 0,
        164.81, 0, 246.94, 0, 164.81, 0, 0,      0
      ],
      sub: [
        0, 493.88, 0, 0, 0, 493.88, 0, 0,
        0, 440.00, 0, 0, 0, 369.99, 0, 0,
        0, 369.99, 0, 0, 0, 440.00, 0, 0,
        0, 493.88, 0, 493.88, 329.63, 0, 0, 0
      ]
    }
  ];

  function startVillageTrack(trackIdx) {
    if (SOUND.synthTimer) {
      clearInterval(SOUND.synthTimer);
      SOUND.synthTimer = null;
    }
    SOUND.villageTrackIndex = ((trackIdx % VILLAGE_TRACKS.length) + VILLAGE_TRACKS.length) % VILLAGE_TRACKS.length;
    const track = VILLAGE_TRACKS[SOUND.villageTrackIndex];
    SOUND.synthStep = 0;

    SOUND.synthTimer = setInterval(() => {
      if (!SOUND.enabled || SOUND.currentBgmKey !== 'village') return;
      const ctx = ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      // 2ループ（64ステップ）演奏したら自動で次の和風曲へ切り替え！
      if (SOUND.synthStep >= track.melody.length * 2) {
        startVillageTrack(SOUND.villageTrackIndex + 1);
        return;
      }

      const idx = SOUND.synthStep % track.melody.length;
      SOUND.synthStep++;
      const now = ctx.currentTime;
      const vol = SOUND.bgmVolume * 0.42;

      // 主旋律（琴・笛・三味線）
      const mFreq = track.melody[idx];
      if (mFreq > 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = track.leadWave;
        osc.frequency.setValueAtTime(mFreq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + track.leadDecay);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + track.leadDecay + 0.04);
      }

      // 伴奏の琴アルペジオ・合いの手
      const sFreq = track.sub ? track.sub[idx] : 0;
      if (sFreq > 0) {
        const sOsc = ctx.createOscillator();
        const sGain = ctx.createGain();
        sOsc.type = 'triangle';
        sOsc.frequency.setValueAtTime(sFreq, now);
        sGain.gain.setValueAtTime(0.001, now);
        sGain.gain.linearRampToValueAtTime(vol * 0.45, now + 0.015);
        sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
        sOsc.connect(sGain);
        sGain.connect(ctx.destination);
        sOsc.start(now);
        sOsc.stop(now + 0.45);
      }

      // 低い和太鼓・三味線ベース
      const bFreq = track.bass[idx];
      if (bFreq > 0) {
        const bOsc = ctx.createOscillator();
        const bGain = ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bFreq, now);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(vol * 0.85, now + 0.03);
        bGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.9);
        bOsc.connect(bGain);
        bGain.connect(ctx.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.95);
      }
    }, track.tempoMs);
  }

  SOUND.nextVillageBGM = function () {
    if (SOUND.currentBgmKey !== 'village') return '';
    startVillageTrack(SOUND.villageTrackIndex + 1);
    return VILLAGE_TRACKS[SOUND.villageTrackIndex].title;
  };

  SOUND.getCurrentVillageTrackTitle = function () {
    return VILLAGE_TRACKS[SOUND.villageTrackIndex] ? VILLAGE_TRACKS[SOUND.villageTrackIndex].title : '';
  };

  SOUND.toggle = function () {
    SOUND.enabled = !SOUND.enabled;
    if (!SOUND.enabled) {
      if (SOUND.currentBgm) SOUND.currentBgm.pause();
      if (SOUND.synthTimer) {
        clearInterval(SOUND.synthTimer);
        SOUND.synthTimer = null;
      }
    } else {
      if (SOUND.currentBgm) {
        SOUND.currentBgm.play().catch(() => {});
      } else if (SOUND.currentBgmKey === 'village') {
        startVillageTrack(SOUND.villageTrackIndex);
      }
    }
    return SOUND.enabled;
  };

  SOUND.playBGM = function (key, url) {
    if (SOUND.currentBgmKey === key && (SOUND.currentBgm || SOUND.synthTimer)) return;
    SOUND.stopBGM();
    SOUND.currentBgmKey = key;

    if (url) {
      const audio = new Audio(url);
      audio.loop = true;
      audio.volume = SOUND.bgmVolume;
      SOUND.currentBgm = audio;
      if (SOUND.enabled) audio.play().catch(() => {});
      return;
    }

    if (key === 'village') {
      const randomStart = Math.floor(Math.random() * VILLAGE_TRACKS.length);
      startVillageTrack(randomStart);
    }
  };

  SOUND.stopBGM = function () {
    if (SOUND.currentBgm) {
      SOUND.currentBgm.pause();
      SOUND.currentBgm = null;
    }
    if (SOUND.synthTimer) {
      clearInterval(SOUND.synthTimer);
      SOUND.synthTimer = null;
    }
    SOUND.currentBgmKey = null;
  };
})();