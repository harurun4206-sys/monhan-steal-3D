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

  // 外部BGMファイル再生（未指定時は無音停止）
  SOUND.playBGM = function (key, url) {
    if (SOUND.currentBgmKey === key && SOUND.currentBgm) return;
    SOUND.stopBGM();
    SOUND.currentBgmKey = key;
    if (!url) return;
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = SOUND.bgmVolume;
    SOUND.currentBgm = audio;
    if (SOUND.enabled) {
      audio.play().catch(() => {});
    }
  };

  SOUND.stopBGM = function () {
    if (SOUND.currentBgm) {
      SOUND.currentBgm.pause();
      SOUND.currentBgm = null;
    }
    SOUND.currentBgmKey = null;
  };
})();