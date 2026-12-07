import { SONGS, parseCustomSong } from './songs.js';
import { GuzhengBoard } from './guzheng-board.js';

const $ = id => document.getElementById(id);

const ROOTS = { D: 50, G: 55, C: 48, A: 57, F: 53 };
const SCALE = [0, 2, 4, 7, 9];
const JIANPU_BASE = ['1', '2', '3', '5', '6'];
const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);
const midiName = midi => NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1);

// 狀態
let notes = [];
let stringMeta = [];
let currentSongId = 'jasmine';
let songsMap = { ...SONGS };
let practiceMode = 'free'; // 'free' | 'guide' | 'demo' | 'rhythm'
let handFilter = 'both';   // 'both' | 'right' | 'left'
let singGuideEnabled = true;
let stepIndex = 0;
let combo = 0;
let pendingTargets = new Set(); // 目前步驟尚未彈到的 stringIndex (0-based)
let playTimer = null;
let metroTimer = null;
let metroBeatCount = 0;

// 錄音狀態
let isRecording = false;
let recordStart = 0;
let recordedEvents = [];
let replayTimers = [];

// 和弦模式
let chordStyle = 'arp'; // 'arp' | 'block'

// 3D 狀態
let scene3D = null;
let loading3D = false;

// 調音器狀態
let micStream = null;
let micRaf = null;
let micAnalyser = null;

// ===== 初始化 2D 雙手演奏盤 =====
const board = new GuzhengBoard($('guzheng-canvas'), {
  onPluck: (idx, info) => {
    handleUserPluck(idx, info);
  },
  onBend: (idx, semitones) => {
    window.Sound.bendString(idx, semitones);
    if (semitones > 0.05) {
      const m = stringMeta[idx];
      setReadout(`左手按弦滑音 · 第 ${m.num} 弦 (${m.jianpu}) +${semitones.toFixed(1)} 半音`);
    }
  }
});

// ===== 調式與 21 弦資料建置 =====
function formatJianpu(degreeIdx, octaveGroup) {
  const num = JIANPU_BASE[degreeIdx];
  // octaveGroup: 0=低音(D3), 1=中低(D4), 2=中音(D5), 3=高音(D6), 4=倍高(D7)
  if (octaveGroup === 0) return `${num}̣̣`;
  if (octaveGroup === 1) return `${num}̣`;
  if (octaveGroup === 3) return `${num}̇`;
  if (octaveGroup === 4) return `${num}̈`;
  return num;
}

function tune() {
  const key = $('key').value;
  notes = [];
  stringMeta = [];

  for (let i = 0; i < 21; i++) {
    const n = 20 - i; // 0 (21弦低音) -> 20 (1弦高音)
    const octaveGroup = Math.floor(n / 5);
    const degreeIdx = n % 5;
    const midi = ROOTS[key] + 12 * octaveGroup + SCALE[degreeIdx];
    notes.push(midi);
    stringMeta.push({
      index: i,
      num: i + 1,
      midi,
      noteName: midiName(midi),
      jianpu: formatJianpu(degreeIdx, octaveGroup),
      jianpuPlain: JIANPU_BASE[degreeIdx],
      isGreen: degreeIdx === 3 // 5 (Sol) 音為傳統綠弦：3, 8, 13, 18 弦
    });
  }

  board.setStringMeta(stringMeta);

  // 更新 21 弦快捷鍵與調音器選單
  const strBox = $('strings');
  const targetSel = $('target');
  const prevTarget = targetSel.value;
  strBox.replaceChildren();
  targetSel.replaceChildren();

  stringMeta.forEach((m, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = m.isGreen ? 'green-str' : '';
    btn.textContent = `${m.num} · ${m.jianpu} (${m.noteName})`;
    btn.onclick = () => {
      board.triggerVisual(i, 'R');
      handleUserPluck(i, { hand: 'R', velocity: 0.85, bendSemitones: 0 });
    };
    strBox.append(btn);
    targetSel.add(new Option(`第 ${m.num} 弦 · ${m.noteName} (簡譜 ${m.jianpuPlain})`, i));
  });

  targetSel.value = prevTarget !== '' ? prevTarget : '12'; // 預設第13弦 A4
}

function setReadout(text) {
  const el = $('note-readout');
  if (!el) return;
  el.innerHTML = `<span class="dot-indicator"></span><span>${text}</span>`;
}

// ===== 核心發聲與互動回饋 =====
function playStringAudio(idx, opts = {}) {
  if (idx < 0 || idx > 20) return;
  const freq = hz(notes[idx]);
  window.Sound.play(freq, $('tone').value, 0, {
    stringIndex: idx,
    velocity: opts.velocity ?? 0.85,
    bendSemitones: opts.bendSemitones ?? 0
  });

  if (scene3D) scene3D.flash(idx);

  const btn = $('strings').children[idx];
  if (btn) {
    btn.classList.add('active');
    setTimeout(() => btn.classList.remove('active'), 220);
  }

  const m = stringMeta[idx];
  const handLabel = opts.hand === 'L' ? '左手' : '右手';
  setReadout(`第 ${m.num} 弦 · 簡譜 ${m.jianpu} · ${m.noteName} (${freq.toFixed(1)} Hz) · ${handLabel}`);
}

function handleUserPluck(idx, info = {}) {
  playStringAudio(idx, info);

  // 若正在錄音，記錄事件
  if (isRecording) {
    recordedEvents.push({
      time: performance.now() - recordStart,
      idx,
      hand: info.hand || 'R',
      velocity: info.velocity ?? 0.85,
      bendSemitones: info.bendSemitones ?? 0
    });
  }

  // 若處於「互動跟彈模式」，核對目標弦
  if (practiceMode === 'guide' && pendingTargets.size > 0) {
    if (pendingTargets.has(idx)) {
      pendingTargets.delete(idx);
      board.markTargetHit(idx);

      // 若是只練右手模式，且此拍有左手伴奏弦，系統自動輕柔補上左手伴奏
      const song = songsMap[currentSongId];
      const curStep = song.steps[stepIndex];
      if (handFilter === 'right' && curStep?.l) {
        const lIdx = curStep.l - 1;
        board.triggerVisual(lIdx, 'L');
        playStringAudio(lIdx, { hand: 'L', velocity: 0.52 });
      } else if (handFilter === 'left' && curStep?.r) {
        const rIdx = curStep.r - 1;
        board.triggerVisual(rIdx, 'R');
        playStringAudio(rIdx, { hand: 'R', velocity: 0.58 });
      }

      if (pendingTargets.size === 0) {
        combo++;
        updateComboBadge();
        stepIndex++;
        setTimeout(() => {
          if (practiceMode === 'guide') advanceGuideStep();
        }, 120);
      }
    }
  }
}

// ===== 刮奏 (一鍵裝飾音) =====
function playGlissando(direction = 'up') {
  const [s1, s2] = $('range-preset').value.split(',').map(Number);
  const start = direction === 'up' ? s2 - 1 : s1 - 1;
  const end = direction === 'up' ? s1 - 1 : s2 - 1;
  const step = start < end ? 1 : -1;
  let delay = 0;
  for (let i = start; i !== end + step; i += step) {
    const idx = i;
    setTimeout(() => {
      board.triggerVisual(idx, 'R', 0.68);
      playStringAudio(idx, { hand: 'R', velocity: 0.72 });
    }, delay);
    delay += 38;
  }
}

// ===== 歌曲庫與卡拉OK歌詞導唱引擎 =====
function renderSongCards() {
  const wrap = $('song-cards');
  wrap.replaceChildren();
  Object.values(songsMap).forEach(song => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `song-card ${song.id === currentSongId ? 'active' : ''}`;
    card.innerHTML = `
      <div class="song-card-top">
        <span class="song-card-title">${song.title}</span>
        <span class="song-card-level">${song.level}</span>
      </div>
      <span class="song-card-sub">${song.subtitle}</span>
    `;
    card.onclick = () => selectSong(song.id);
    wrap.append(card);
  });
}

function selectSong(id) {
  if (!songsMap[id]) return;
  stopPractice();
  currentSongId = id;
  const song = songsMap[id];

  $('k-song-title').textContent = song.title;
  $('bpm').value = song.bpm;
  $('bpm-val').textContent = song.bpm;

  // 若曲目所需弦超出目前可視範圍，自動切換至適合的弦距範圍
  ensureRangeCoversSong(song);

  renderSongCards();
  renderScore();
  renderKaraokeLine(0, -1);
  $('k-progress').textContent = `共 ${song.steps.length} 音 · 準備就緒`;
}

function ensureRangeCoversSong(song) {
  const allStrs = [];
  song.steps.forEach(st => {
    if (st.r) allStrs.push(st.r);
    if (st.l) allStrs.push(st.l);
  });
  if (!allStrs.length) return;
  const minS = Math.min(...allStrs);
  const maxS = Math.max(...allStrs);

  const [curMin, curMax] = $('range-preset').value.split(',').map(Number);
  if (minS < curMin || maxS > curMax) {
    if (minS >= 6 && maxS <= 17) {
      $('range-preset').value = '6,17';
      board.setRange(6, 17);
    } else if (minS >= 10 && maxS <= 21) {
      $('range-preset').value = '10,21';
      board.setRange(10, 21);
    } else {
      $('range-preset').value = '1,21';
      board.setRange(1, 21);
    }
  }
}

function renderScore() {
  const song = songsMap[currentSongId];
  const scoreEl = $('score');
  scoreEl.replaceChildren();

  song.steps.forEach((st, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'score-note';
    const rMeta = st.r ? stringMeta[st.r - 1] : null;
    const lMeta = st.l ? stringMeta[st.l - 1] : null;
    const rText = rMeta ? `右${st.r}(${rMeta.jianpuPlain})` : '';
    const lText = lMeta ? `左${st.l}` : '';
    btn.innerHTML = `
      <span class="sn-lyric">${st.lyric || (rMeta ? rMeta.jianpu : '♪')}</span>
      <span class="sn-strings">
        ${rText ? `<span class="sn-r">${rText}</span>` : ''}
        ${lText ? `<span class="sn-l">${lText}</span>` : ''}
      </span>
    `;
    btn.onclick = () => {
      if (st.r) {
        board.triggerVisual(st.r - 1, 'R');
        playStringAudio(st.r - 1, { hand: 'R', velocity: 0.88 });
      }
      if (st.l) {
        board.triggerVisual(st.l - 1, 'L');
        playStringAudio(st.l - 1, { hand: 'L', velocity: 0.72 });
      }
      highlightScoreStep(idx);
      renderKaraokeLine(st.line ?? 0, idx);
    };
    scoreEl.append(btn);
  });
}

function highlightScoreStep(idx) {
  const scoreEl = $('score');
  scoreEl.querySelectorAll('.active').forEach(el => el.classList.remove('active'));
  const activeBtn = scoreEl.children[idx];
  if (activeBtn) {
    activeBtn.classList.add('active');
    activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
}

/**
 * 渲染卡拉OK逐字導唱條（含簡譜標註與下一句預覽）
 */
function renderKaraokeLine(lineIdx, activeStepIdx) {
  const song = songsMap[currentSongId];
  const curEl = $('k-line-current');
  const nextEl = $('k-line-next');
  curEl.replaceChildren();

  const lineSteps = song.steps
    .map((st, idx) => ({ ...st, idx }))
    .filter(st => (st.line ?? 0) === lineIdx);

  if (!lineSteps.length) {
    curEl.innerHTML = `<span class="k-placeholder">${song.lyricsLines[0] || song.title}</span>`;
    nextEl.textContent = '';
    return;
  }

  lineSteps.forEach(st => {
    const span = document.createElement('span');
    const isDone = activeStepIdx > st.idx;
    const isActive = activeStepIdx === st.idx;
    span.className = `k-char ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}`;
    const jp = st.r && stringMeta[st.r - 1] ? stringMeta[st.r - 1].jianpu : '';
    span.innerHTML = `<span class="k-jp">${jp}</span><span>${st.lyric || '♪'}</span>`;
    curEl.append(span);
  });

  const nextLineText = song.lyricsLines?.[lineIdx + 1];
  nextEl.textContent = nextLineText ? `下一句：${nextLineText}` : '— 尾聲 —';
}

function updateComboBadge() {
  const badge = $('k-combo');
  if (combo > 0) {
    badge.classList.remove('hidden');
    badge.textContent = `連擊 ${combo}`;
  } else {
    badge.classList.add('hidden');
  }
}

function beatMs() {
  const bpm = Math.max(40, Math.min(160, Number($('bpm').value) || 80));
  return 60000 / bpm;
}

function stopPractice() {
  clearTimeout(playTimer);
  playTimer = null;
  practiceMode = 'free';
  pendingTargets.clear();
  board.setTargets([]);
  $('score').querySelectorAll('.active').forEach(el => el.classList.remove('active'));
  $('k-mode-badge').textContent = '自由彈奏';
  combo = 0;
  updateComboBadge();
}

// --- 模式 1：互動跟彈引導 (Wait-for-Note) ---
function startGuidePractice() {
  stopPractice();
  const song = songsMap[currentSongId];
  ensureRangeCoversSong(song);
  practiceMode = 'guide';
  stepIndex = 0;
  combo = 0;
  updateComboBadge();
  $('k-mode-badge').textContent = '✦ 互動跟彈中';
  advanceGuideStep();
}

function advanceGuideStep() {
  const song = songsMap[currentSongId];

  // 若只練左手，跳過沒有左手音的步驟（並自動輕輕帶過右手旋律）
  while (stepIndex < song.steps.length && handFilter === 'left' && !song.steps[stepIndex].l) {
    const skipSt = song.steps[stepIndex];
    if (skipSt.r) {
      board.triggerVisual(skipSt.r - 1, 'R');
      playStringAudio(skipSt.r - 1, { hand: 'R', velocity: 0.48 });
    }
    stepIndex++;
  }

  if (stepIndex >= song.steps.length) {
    finishSongCelebration();
    return;
  }

  const st = song.steps[stepIndex];
  const targets = [];
  pendingTargets.clear();

  if (st.r && (handFilter === 'both' || handFilter === 'right')) {
    targets.push({ stringIndex: st.r - 1, hand: 'R', lyric: st.lyric });
    pendingTargets.add(st.r - 1);
  }
  if (st.l && (handFilter === 'both' || handFilter === 'left')) {
    targets.push({ stringIndex: st.l - 1, hand: 'L', lyric: '左' });
    pendingTargets.add(st.l - 1);
  }

  board.setTargets(targets);
  highlightScoreStep(stepIndex);
  renderKaraokeLine(st.line ?? 0, stepIndex);
  $('k-progress').textContent = `第 ${stepIndex + 1} / ${song.steps.length} 音 · 請彈奏發光琴弦`;

  // 柔和導唱音提示旋律音高
  if (singGuideEnabled && st.r) {
    window.Sound.play(hz(notes[st.r - 1]), 'guide', 0.02, { velocity: 0.7 });
  }
}

// --- 模式 2：自動示範與歌詞導唱 (Demo) ---
function startDemoPlayback() {
  stopPractice();
  const song = songsMap[currentSongId];
  ensureRangeCoversSong(song);
  practiceMode = 'demo';
  stepIndex = 0;
  $('k-mode-badge').textContent = '▶ 示範導唱中';

  function nextDemo() {
    if (practiceMode !== 'demo') return;
    if (stepIndex >= song.steps.length) {
      $('k-mode-badge').textContent = '示範完成';
      $('k-progress').textContent = '點擊「✦ 跟彈引導」換你彈彈看！';
      board.setTargets([]);
      practiceMode = 'free';
      return;
    }

    const st = song.steps[stepIndex];
    const targets = [];
    if (st.r) {
      board.triggerVisual(st.r - 1, 'R');
      playStringAudio(st.r - 1, { hand: 'R', velocity: 0.88 });
      targets.push({ stringIndex: st.r - 1, hand: 'R', lyric: st.lyric });
      if (singGuideEnabled) {
        window.Sound.play(hz(notes[st.r - 1]), 'guide', 0, { velocity: 0.85 });
      }
    }
    if (st.l) {
      board.triggerVisual(st.l - 1, 'L');
      playStringAudio(st.l - 1, { hand: 'L', velocity: 0.65 });
      targets.push({ stringIndex: st.l - 1, hand: 'L', lyric: '左' });
    }

    board.setTargets(targets);
    highlightScoreStep(stepIndex);
    renderKaraokeLine(st.line ?? 0, stepIndex);
    $('k-progress').textContent = `第 ${stepIndex + 1} / ${song.steps.length} 音`;

    stepIndex++;
    playTimer = setTimeout(nextDemo, st.d * beatMs());
  }

  nextDemo();
}

// --- 模式 3：節奏跟彈 (Rhythm) ---
function startRhythmPractice() {
  stopPractice();
  const song = songsMap[currentSongId];
  ensureRangeCoversSong(song);
  practiceMode = 'rhythm';
  stepIndex = 0;
  $('k-mode-badge').textContent = '♫ 節奏跟彈中';

  function nextBeat() {
    if (practiceMode !== 'rhythm') return;
    if (stepIndex >= song.steps.length) {
      finishSongCelebration();
      return;
    }

    const st = song.steps[stepIndex];
    const targets = [];
    if (st.r && (handFilter === 'both' || handFilter === 'right')) {
      targets.push({ stringIndex: st.r - 1, hand: 'R', lyric: st.lyric });
    }
    if (st.l && (handFilter === 'both' || handFilter === 'left')) {
      targets.push({ stringIndex: st.l - 1, hand: 'L', lyric: '左' });
    }

    board.setTargets(targets);
    highlightScoreStep(stepIndex);
    renderKaraokeLine(st.line ?? 0, stepIndex);
    $('k-progress').textContent = `第 ${stepIndex + 1} / ${song.steps.length} 音 · 跟著節拍彈奏`;

    window.Sound.click(stepIndex % 4 === 0);
    if (singGuideEnabled && st.r) {
      window.Sound.play(hz(notes[st.r - 1]), 'guide', 0, { velocity: 0.72 });
    }

    stepIndex++;
    playTimer = setTimeout(nextBeat, st.d * beatMs());
  }

  nextBeat();
}

function finishSongCelebration() {
  const totalCombo = combo;
  stopPractice();
  $('k-mode-badge').textContent = '🎉 演奏完成';
  $('k-progress').textContent =
    totalCombo > 0 ? `太棒了！順利完成全曲（連擊 ${totalCombo}）` : '全曲完成！';
  playGlissando('up');
}

// ===== 節拍器 =====
function toggleMetronome() {
  if (metroTimer) {
    clearInterval(metroTimer);
    metroTimer = null;
    $('btn-metro').textContent = '節拍器';
    $('btn-metro').classList.remove('primary');
  } else {
    metroBeatCount = 0;
    window.Sound.click(true);
    metroTimer = setInterval(() => {
      metroBeatCount = (metroBeatCount + 1) % 4;
      window.Sound.click(metroBeatCount === 0);
    }, beatMs());
    $('btn-metro').textContent = '停止節拍器';
    $('btn-metro').classList.add('primary');
  }
}

// ===== 錄音與回放 =====
function toggleRecord() {
  const btn = $('btn-record');
  const replayBtn = $('btn-replay');
  if (!isRecording) {
    isRecording = true;
    recordedEvents = [];
    recordStart = performance.now();
    btn.classList.add('active');
    btn.textContent = '■ 停止錄音';
    replayBtn.disabled = true;
    setReadout('正在錄音中… 請自由彈奏古箏');
  } else {
    isRecording = false;
    btn.classList.remove('active');
    btn.textContent = '● 錄音';
    replayBtn.disabled = recordedEvents.length === 0;
    setReadout(`錄音完成，共收錄 ${recordedEvents.length} 個音符，可點擊「▶ 回放」聆聽`);
  }
}

function replayRecording() {
  if (!recordedEvents.length) return;
  replayTimers.forEach(clearTimeout);
  replayTimers = [];
  setReadout(`正在回放錄音（${recordedEvents.length} 個音符）…`);
  recordedEvents.forEach(ev => {
    const t = setTimeout(() => {
      board.triggerVisual(ev.idx, ev.hand);
      playStringAudio(ev.idx, ev);
    }, ev.time);
    replayTimers.push(t);
  });
}

// ===== 和弦與古箏琶音伴奏墊 =====
const CHORDS = [
  { label: '大三和弦', sub: '1 · 3 · 5', intervals: [0, 4, 7, 12] },
  { label: '小三和弦', sub: '6 · 1 · 3', intervals: [-3, 0, 4, 9] },
  { label: '宮調五聲', sub: '1 · 2 · 3 · 5 · 6', intervals: [0, 2, 4, 7, 9, 12] },
  { label: '掛二空靈', sub: '1 · 2 · 5', intervals: [0, 2, 7, 12] },
  { label: '掛四山水', sub: '1 · 4 · 5', intervals: [0, 5, 7, 12] },
  { label: '大六溫潤', sub: '1 · 3 · 5 · 6', intervals: [0, 4, 7, 9] },
  { label: '大七雅韻', sub: '1 · 3 · 5 · 7', intervals: [0, 4, 7, 11] },
  { label: '小七抒情', sub: '1 · ♭3 · 5 · ♭7', intervals: [0, 3, 7, 10] },
  { label: '清澈五度', sub: '1 · 5 · 1\'', intervals: [0, 7, 12, 19] },
  { label: '加九流水', sub: '1 · 3 · 5 · 9', intervals: [0, 4, 7, 14] }
];

function renderChords() {
  const wrap = $('chords');
  wrap.replaceChildren();
  CHORDS.forEach(ch => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chord-btn';
    btn.innerHTML = `<strong>${ch.label}</strong><small>${ch.sub}</small>`;
    btn.onclick = () => {
      const rootMidi = ROOTS[$('key').value] + 12;
      const spacing = chordStyle === 'arp' ? 0.065 : 0.012;
      ch.intervals.forEach((semi, idx) => {
        window.Sound.play(hz(rootMidi + semi), $('tone').value, idx * spacing, { velocity: 0.78 });
      });
      btn.classList.add('active');
      setTimeout(() => btn.classList.remove('active'), 260);
    };
    wrap.append(btn);
  });
}

// ===== 麥克風調音器 =====
function closeMic() {
  cancelAnimationFrame(micRaf);
  micStream?.getTracks().forEach(t => t.stop());
  micStream = null;
  $('mic').textContent = '開啟麥克風';
  $('pitch').textContent = '尚未啟動';
  $('cents').textContent = '等待開始偵測音高';
  $('tuner-needle').style.left = '50%';
  $('tuner-needle').classList.remove('in-tune');
}

async function toggleMic() {
  if (micStream) {
    closeMic();
    return;
  }
  try {
    const c = window.Sound.init();
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    micAnalyser = c.createAnalyser();
    micAnalyser.fftSize = 8192;
    c.createMediaStreamSource(micStream).connect(micAnalyser);
    $('mic').textContent = '關閉麥克風';

    const buf = new Float32Array(micAnalyser.fftSize);
    let last = 0;

    function tick(t) {
      micRaf = requestAnimationFrame(tick);
      if (t - last < 140) return;
      last = t;
      micAnalyser.getFloatTimeDomainData(buf);
      let sumSq = 0;
      for (let i = 0; i < buf.length; i++) sumSq += buf[i] * buf[i];
      const rms = Math.sqrt(sumSq / buf.length);
      if (rms < 0.008) {
        $('pitch').textContent = '等待琴音…';
        return;
      }
      const target = hz(notes[Number($('target').value)]);
      const lo = Math.max(2, Math.floor(c.sampleRate / (target * 1.45)));
      const hi = Math.min(buf.length / 2, Math.ceil(c.sampleRate / (target * 0.7)));
      let best = -1;
      let lag = 0;
      for (let k = lo; k <= hi; k++) {
        let s = 0, x = 0, y = 0;
        for (let j = 0; j < buf.length - hi; j += 2) {
          const v = buf[j], w = buf[j + k];
          s += v * w;
          x += v * v;
          y += w * w;
        }
        const r = s / Math.sqrt(x * y || 1);
        if (r > best) {
          best = r;
          lag = k;
        }
      }
      if (best < 0.65 || !lag) {
        $('pitch').textContent = '訊號不清楚';
        return;
      }
      const freq = c.sampleRate / lag;
      const cent = 1200 * Math.log2(freq / target);
      const clamped = Math.max(-50, Math.min(50, cent));
      const pct = ((clamped + 50) / 100) * 100;
      const inTune = Math.abs(cent) < 5;

      $('pitch').textContent = `${freq.toFixed(1)} Hz`;
      $('tuner-needle').style.left = `${pct}%`;
      $('tuner-needle').classList.toggle('in-tune', inTune);
      $('cents').textContent = `${cent > 0 ? '+' : ''}${cent.toFixed(1)} 音分 · ${
        inTune ? '✓ 音準極佳' : cent > 0 ? '偏高（請略鬆弦）' : '偏低（請略緊弦）'
      }`;
    }
    micRaf = requestAnimationFrame(tick);
  } catch (e) {
    closeMic();
    $('pitch').textContent = '無法存取麥克風';
    $('cents').textContent = '請確認瀏覽器麥克風權限與 HTTPS 環境';
  }
}

// ===== 視角切換 & 全螢幕雙手模式 =====
async function switchView(mode) {
  const is3D = mode === '3d';
  $('view-2d').classList.toggle('active', !is3D);
  $('view-3d').classList.toggle('active', is3D);
  $('board-wrap').classList.toggle('hidden', is3D);
  $('stage-3d').classList.toggle('hidden', !is3D);

  if (is3D) {
    if (!scene3D && !loading3D) {
      loading3D = true;
      const { init3DScene } = await import('./scene3d.js');
      scene3D = await init3DScene($('stage-3d'), $('status-3d'), idx => {
        board.triggerVisual(idx, 'R');
        handleUserPluck(idx, { hand: 'R', velocity: 0.88 });
      });
      loading3D = false;
    } else if (scene3D) {
      scene3D.resize();
    }
  } else {
    board.resize();
  }
}

function toggleFullscreen() {
  const studio = $('play-studio');
  const entering = !studio.classList.contains('is-fullscreen');
  studio.classList.toggle('is-fullscreen', entering);
  $('btn-fullscreen').textContent = entering ? '✕ 退出全螢幕' : '⛶ 全螢幕雙手';
  $('btn-fullscreen').classList.toggle('active', entering);

  // 嘗試同步啟動原生 Fullscreen API（支援 Android / 桌機；iOS Safari 則以 CSS 滿版呈現）
  try {
    if (entering && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (!entering && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  } catch (_) {}

  setTimeout(() => {
    board.resize();
    if (scene3D) scene3D.resize();
  }, 80);
}

// ===== 綁定 UI 事件 =====
$('view-2d').onclick = () => switchView('2d');
$('view-3d').onclick = () => switchView('3d');
$('reset-3d').onclick = () => scene3D?.reset();

$('mode-dual').onclick = () => {
  $('mode-dual').classList.add('active');
  $('mode-bend').classList.remove('active');
  board.setLeftHandMode('dual');
  setReadout('已切換為「雙手彈奏模式」：左手可彈低音伴奏，右手彈主旋律');
};

$('mode-bend').onclick = () => {
  $('mode-bend').classList.add('active');
  $('mode-dual').classList.remove('active');
  board.setLeftHandMode('bend');
  setReadout('已切換為「左手按滑音模式」：右手撥弦同時，左手按壓雁柱左側可滑音與揉弦');
};

$('range-preset').onchange = e => {
  const [s1, s2] = e.target.value.split(',').map(Number);
  board.setRange(s1, s2);
};

$('btn-tremolo').onclick = () => {
  const next = !board.tremolo;
  board.setTremolo(next);
  $('btn-tremolo').classList.toggle('active', next);
  setReadout(next ? '搖指已開啟：長按右側琴弦可自動快速連撥' : '搖指已關閉');
};

$('btn-gliss-up').onclick = () => playGlissando('up');
$('btn-gliss-down').onclick = () => playGlissando('down');
$('btn-record').onclick = toggleRecord;
$('btn-replay').onclick = replayRecording;
$('btn-fullscreen').onclick = toggleFullscreen;

// 歌詞導唱條 & 練習區按鈕
$('k-btn-guide').onclick = startGuidePractice;
$('btn-guide').onclick = startGuidePractice;
$('k-btn-demo').onclick = startDemoPlayback;
$('btn-demo').onclick = startDemoPlayback;
$('btn-rhythm').onclick = startRhythmPractice;
$('k-btn-stop').onclick = () => {
  stopPractice();
  if (metroTimer) toggleMetronome();
};
$('btn-stop').onclick = () => {
  stopPractice();
  if (metroTimer) toggleMetronome();
};

$('k-btn-sing').onclick = () => {
  singGuideEnabled = !singGuideEnabled;
  $('k-btn-sing').classList.toggle('active', singGuideEnabled);
};

$('btn-metro').onclick = toggleMetronome;

$('bpm').oninput = e => {
  $('bpm-val').textContent = e.target.value;
  if (metroTimer) {
    toggleMetronome();
    toggleMetronome();
  }
};

document.querySelectorAll('.hand-filter').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.hand-filter').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    handFilter = btn.dataset.hand;
    if (practiceMode === 'guide') startGuidePractice();
  };
});

// 音色與調式
$('key').onchange = tune;
$('label-mode').onchange = e => board.setLabelMode(e.target.value);
$('vol').oninput = e => window.Sound.volume(e.target.value / 100);
$('reverb').oninput = e => window.Sound.reverb(e.target.value / 100);

// 和弦風格切換
$('chord-arp').onclick = () => {
  chordStyle = 'arp';
  $('chord-arp').classList.add('active');
  $('chord-block').classList.remove('active');
};
$('chord-block').onclick = () => {
  chordStyle = 'block';
  $('chord-block').classList.add('active');
  $('chord-arp').classList.remove('active');
};

// 調音器
$('ref').onclick = () => {
  const idx = Number($('target').value);
  board.triggerVisual(idx, 'R');
  playStringAudio(idx, { hand: 'R', velocity: 0.9 });
};
$('mic').onclick = toggleMic;

// 自訂曲譜載入
$('load').onclick = () => {
  const parsed = parseCustomSong($('custom').value);
  if (!parsed) {
    $('feedback').textContent = '格式錯誤：請輸入「弦號,拍數」或「右手弦+左手弦,拍數,歌詞」';
    return;
  }
  songsMap.custom = parsed;
  selectSong('custom');
  $('feedback').textContent = `✓ 已載入自訂曲譜（${parsed.steps.length} 個音符）`;
};

// 電腦鍵盤快捷彈奏（對應中音常用 10 弦：A S D F G H J K L ; -> 16 弦到 7 弦）
const KEY_MAP = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'];
window.addEventListener('keydown', e => {
  if (e.repeat || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  const pos = KEY_MAP.indexOf(e.key.toLowerCase());
  if (pos !== -1) {
    const strIdx = 15 - pos; // 16弦(D4) 往上到 7弦(B5)
    board.triggerVisual(strIdx, 'R');
    handleUserPluck(strIdx, { hand: 'R', velocity: 0.85 });
  }
});

// ===== 啟動初始化 =====
tune();
board.setRange(6, 17); // 預設常用 12 弦，手機平板更好按
window.Sound.volume(0.7);
window.Sound.reverb(0.35);
renderChords();
selectSong('jasmine');
setTimeout(() => board.resize(), 60);
