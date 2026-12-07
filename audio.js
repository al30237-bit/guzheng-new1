/**
 * 弦上山水 — 升級版古箏物理模擬與合成音訊引擎
 * 支援：多指複音、撥弦瞬態、琴箱共鳴、山水殘響、左手按滑音(Pitch Bend)、揉弦(Vibrato)、導唱音色
 */
window.Sound = (() => {
  let ctx = null;
  let master = null;
  let dryGain = null;
  let wetGain = null;
  let convolver = null;
  let compressor = null;
  let noiseBuffer = null;

  let masterVol = 0.65;
  let reverbAmount = 0.35;

  // 追蹤每根弦目前正在發聲的節點，以支援左手按弦滑音與揉弦
  const activeVoices = new Map();

  function createImpulseResponse(audioCtx, duration = 2.1, decay = 2.8) {
    const rate = audioCtx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = audioCtx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.55;
      }
    }
    return impulse;
  }

  function createNoiseBuffer(audioCtx) {
    const length = Math.floor(audioCtx.sampleRate * 0.08);
    const buf = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.18));
    }
    return buf;
  }

  function init() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.15;

      master = ctx.createGain();
      master.gain.value = masterVol * 0.72;

      dryGain = ctx.createGain();
      dryGain.gain.value = 1 - reverbAmount * 0.35;

      wetGain = ctx.createGain();
      wetGain.gain.value = reverbAmount * 0.55;

      convolver = ctx.createConvolver();
      convolver.buffer = createImpulseResponse(ctx);

      noiseBuffer = createNoiseBuffer(ctx);

      dryGain.connect(compressor);
      convolver.connect(wetGain);
      wetGain.connect(compressor);
      compressor.connect(master);
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    return ctx;
  }

  /**
   * 撥動古箏琴弦
   * @param {number} freq 基頻 (Hz)
   * @param {string} type 音色: 'pluck' | 'soft' | 'bell' | 'bright' | 'guide'
   * @param {number} when 延遲秒數
   * @param {object} opts { stringIndex, velocity, bendSemitones }
   */
  function play(freq, type = 'pluck', when = 0, opts = {}) {
    const c = init();
    const t = c.currentTime + Math.max(0, when);
    const vel = Math.max(0.15, Math.min(1, opts.velocity ?? 0.82));
    const bendSemi = opts.bendSemitones || 0;
    const baseFreq = freq * Math.pow(2, bendSemi / 12);

    // 依音高調整自然延音長度（低音弦延音更長，高音弦較清脆）
    const pitchFactor = Math.max(0.55, Math.min(1.65, 320 / Math.max(120, baseFreq)));
    const duration =
      type === 'bell'
        ? 2.2 * pitchFactor
        : type === 'soft'
        ? 1.8 * pitchFactor
        : type === 'guide'
        ? 0.65
        : 1.55 * pitchFactor;

    // 導唱笛音/人聲提示音色
    if (type === 'guide') {
      const osc = c.createOscillator();
      const osc2 = c.createOscillator();
      const g = c.createGain();
      const filter = c.createBiquadFilter();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t);
      osc2.frequency.setValueAtTime(baseFreq * 2, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(2800, baseFreq * 3.5), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 * vel, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(filter);
      const g2 = c.createGain();
      g2.gain.value = 0.25;
      osc2.connect(g2).connect(filter);
      filter.connect(g);
      g.connect(dryGain);
      g.connect(convolver);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + duration + 0.03);
      osc2.stop(t + duration + 0.03);
      return;
    }

    // 主音包絡
    const voiceGain = c.createGain();
    voiceGain.gain.setValueAtTime(0.0001, t);
    voiceGain.gain.exponentialRampToValueAtTime(0.28 * vel, t + 0.006);
    voiceGain.gain.exponentialRampToValueAtTime(0.12 * vel, t + 0.14);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    // 桐木共鳴濾波器（高頻隨時間自然衰減，呈現真實古箏餘韻）
    const bodyFilter = c.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    const startCutoff =
      type === 'bright'
        ? Math.min(9500, baseFreq * 11)
        : type === 'soft'
        ? Math.min(3400, baseFreq * 4.5)
        : type === 'bell'
        ? Math.min(8000, baseFreq * 9)
        : Math.min(6800, baseFreq * 8);
    bodyFilter.frequency.setValueAtTime(startCutoff, t);
    bodyFilter.frequency.exponentialRampToValueAtTime(
      Math.max(420, baseFreq * 1.8),
      t + duration * 0.72
    );
    bodyFilter.Q.value = type === 'pluck' ? 1.4 : 0.9;

    bodyFilter.connect(voiceGain);
    voiceGain.connect(dryGain);
    voiceGain.connect(convolver);

    // 1. 義甲撥弦瞬態聲（微弱噪音短脈衝）
    if (type !== 'soft' && noiseBuffer) {
      const noise = c.createBufferSource();
      noise.buffer = noiseBuffer;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(5200, Math.max(900, baseFreq * 3.2)), t);
      bp.Q.value = 2.2;
      const ng = c.createGain();
      ng.gain.setValueAtTime((type === 'bright' ? 0.28 : 0.18) * vel, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      noise.connect(bp).connect(ng).connect(bodyFilter);
      noise.start(t);
      noise.stop(t + 0.035);
    }

    // 2. 泛音列（古箏特有溫暖偶次+奇次泛音與輕微失諧）
    const partials =
      type === 'bell'
        ? [
            { r: 1, a: 1.0, w: 'sine', d: 1.0 },
            { r: 2.0, a: 0.42, w: 'sine', d: 0.8 },
            { r: 2.76, a: 0.22, w: 'sine', d: 0.55 },
            { r: 5.4, a: 0.1, w: 'sine', d: 0.35 }
          ]
        : type === 'bright'
        ? [
            { r: 1, a: 1.0, w: 'triangle', d: 1.0 },
            { r: 2, a: 0.62, w: 'sawtooth', d: 0.68 },
            { r: 3, a: 0.36, w: 'sine', d: 0.5 },
            { r: 4, a: 0.22, w: 'sine', d: 0.36 },
            { r: 5, a: 0.14, w: 'sine', d: 0.25 }
          ]
        : type === 'soft'
        ? [
            { r: 1, a: 1.0, w: 'sine', d: 1.0 },
            { r: 2, a: 0.35, w: 'triangle', d: 0.62 },
            { r: 3, a: 0.12, w: 'sine', d: 0.4 }
          ]
        : [
            // 古箏雅韻預設：溫暖桐木與絲弦質感
            { r: 1, a: 1.0, w: 'triangle', d: 1.0 },
            { r: 2, a: 0.55, w: 'sine', d: 0.72 },
            { r: 3, a: 0.28, w: 'sine', d: 0.52 },
            { r: 4, a: 0.16, w: 'sine', d: 0.38 },
            { r: 6, a: 0.07, w: 'sine', d: 0.22 }
          ];

    const oscList = [];
    partials.forEach((p, idx) => {
      const osc = c.createOscillator();
      const pg = c.createGain();
      osc.type = p.w;
      const targetFreq = baseFreq * p.r;
      // 撥弦初期極輕微的張力拉高再回落（真實彈撥樂器特徵）
      osc.frequency.setValueAtTime(targetFreq * (1 + 0.004 * vel), t);
      osc.frequency.exponentialRampToValueAtTime(targetFreq, t + 0.045);
      // 輕微 detune 增加絲弦立體感
      if (idx === 1) osc.detune.setValueAtTime(2.5, t);

      pg.gain.setValueAtTime(p.a, t);
      pg.gain.exponentialRampToValueAtTime(0.0001, t + duration * p.d);

      osc.connect(pg).connect(bodyFilter);
      osc.start(t);
      osc.stop(t + duration + 0.05);
      oscList.push({ osc, ratio: p.r });
    });

    // 紀錄發聲中的弦，供左手按弦滑音/揉弦即時調製
    if (typeof opts.stringIndex === 'number') {
      const voiceInfo = {
        baseFreq: freq,
        oscList,
        endTime: t + duration
      };
      activeVoices.set(opts.stringIndex, voiceInfo);
    }
  }

  /**
   * 左手按弦滑音 / 揉弦：即時改變正在振動的弦音高
   * @param {number} stringIndex 弦索引 (0-20)
   * @param {number} semitones 彎音半音數 (0 ~ 3)
   */
  function bendString(stringIndex, semitones) {
    if (!ctx) return;
    const voice = activeVoices.get(stringIndex);
    if (!voice || ctx.currentTime > voice.endTime) return;
    const now = ctx.currentTime;
    const factor = Math.pow(2, semitones / 12);
    voice.oscList.forEach(({ osc, ratio }) => {
      try {
        osc.frequency.cancelScheduledValues(now);
        osc.frequency.setTargetAtTime(voice.baseFreq * ratio * factor, now, 0.018);
      } catch (_) {}
    });
  }

  /**
   * 柔和木魚節拍器聲
   */
  function click(accent = false) {
    const c = init();
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1080 : 760, t);
    osc.frequency.exponentialRampToValueAtTime(accent ? 640 : 480, t + 0.035);
    g.gain.setValueAtTime(accent ? 0.24 : 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(g).connect(dryGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  function volume(v) {
    masterVol = Math.max(0, Math.min(1, v));
    if (master) {
      master.gain.setTargetAtTime(masterVol * 0.72, ctx.currentTime, 0.02);
    }
  }

  function reverb(v) {
    reverbAmount = Math.max(0, Math.min(1, v));
    if (dryGain && wetGain) {
      dryGain.gain.setTargetAtTime(1 - reverbAmount * 0.32, ctx.currentTime, 0.03);
      wetGain.gain.setTargetAtTime(reverbAmount * 0.58, ctx.currentTime, 0.03);
    }
  }

  return { init, play, bendString, click, volume, reverb };
})();
