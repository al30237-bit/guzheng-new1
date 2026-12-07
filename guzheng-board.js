/**
 * 弦上山水 — 多指雙手觸控 2D 古箏演奏盤 (Canvas)
 * 特色：
 *  - 支援手機/平板多指同時彈奏 (PointerEvents) 與滑指刮奏 (Glissando)
 *  - 支援「雙手彈奏模式」(左右手同時撥弦合奏) 與「左手按滑音/揉弦模式」(真實古箏按音)
 *  - 支援弦距縮放（全 21 弦 / 常用 12 弦 / 高音區 / 低音區），手機也很好按
 *  - 即時琴弦物理振動波、水墨金粉漣漪、歌曲引導發光靶點（含左右手區分與歌詞字標）
 */

export class GuzhengBoard {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onPluck = callbacks.onPluck || (() => {});
    this.onBend = callbacks.onBend || (() => {});

    // 狀態
    this.startIdx = 0; // 0-based (0 = 第1弦)
    this.endIdx = 20;  // 0-based (20 = 第21弦)
    this.leftHandMode = 'dual'; // 'dual' (雙手皆可彈奏) | 'bend' (左手按弦滑音/揉弦)
    this.labelMode = 'jianpu';  // 'jianpu' | 'note' | 'minimal'
    this.tremolo = false;       // 搖指連撥模式

    this.stringMeta = []; // [{ num, jianpu, octave, noteName, isGreen }]

    // 物理振動 & 粒子
    this.vibrations = Array.from({ length: 21 }, () => ({
      amp: 0,
      phase: 0,
      lastPluck: 0,
      pluckX: 0.72,
      hand: 'R'
    }));
    this.bendState = Array(21).fill(0); // 每根弦目前的按弦半音數
    this.ripples = [];
    this.particles = [];

    // 歌曲引導靶點：[{ stringIndex, hand: 'R'|'L', lyric, jianpu, hit: false }]
    this.targets = [];

    // 多指追蹤
    this.pointers = new Map(); // pointerId -> { stringIdx, zone, x, y, startX, startY, tremoloTimer }

    this.width = 800;
    this.height = 420;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    // 預先繪製木紋快取
    this.woodCanvas = null;

    this._bindEvents();
    this._startLoop();
  }

  setStringMeta(meta) {
    this.stringMeta = meta;
  }

  setRange(start1Based, end1Based) {
    this.startIdx = Math.max(0, start1Based - 1);
    this.endIdx = Math.min(20, end1Based - 1);
    this._rebuildWoodCache();
  }

  setLeftHandMode(mode) {
    this.leftHandMode = mode;
    this.bendState.fill(0);
  }

  setLabelMode(mode) {
    this.labelMode = mode;
  }

  setTremolo(enabled) {
    this.tremolo = enabled;
  }

  /**
   * 設定目前歌曲引導需要彈奏的目標弦
   * @param {Array<{stringIndex:number, hand:'R'|'L', lyric?:string}>} targets
   */
  setTargets(targets = []) {
    this.targets = targets.map(t => ({ ...t, hit: false }));
  }

  markTargetHit(stringIndex) {
    this.targets.forEach(t => {
      if (t.stringIndex === stringIndex) t.hit = true;
    });
  }

  /**
   * 外部觸發視覺振動（如自動示範、按鈕、3D點擊）
   */
  triggerVisual(stringIndex, hand = 'R', normX = null) {
    if (stringIndex < 0 || stringIndex > 20) return;
    const v = this.vibrations[stringIndex];
    const bx = this._bridgeX(stringIndex);
    const defaultX = hand === 'L' ? Math.max(0.14, bx - 0.14) : Math.min(0.86, bx + 0.24);
    v.amp = 1.0;
    v.phase = 0;
    v.lastPluck = performance.now();
    v.pluckX = normX !== null ? normX : defaultX;
    v.hand = hand;

    const y = this._stringY(stringIndex);
    if (y !== null) {
      const px = v.pluckX * this.width;
      const color = hand === 'L' ? '#38b288' : '#e4a84b';
      this.ripples.push({ x: px, y, r: 4, alpha: 0.9, color });
      for (let k = 0; k < 7; k++) {
        const ang = (Math.PI * 2 * k) / 7 + Math.random() * 0.5;
        const spd = 1.2 + Math.random() * 2.2;
        this.particles.push({
          x: px,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 1,
          size: 1.8 + Math.random() * 2,
          color
        });
      }
    }
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.width = rect.width;
    this.height = rect.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this._rebuildWoodCache();
  }

  _rebuildWoodCache() {
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.floor(this.width * this.dpr));
    off.height = Math.max(1, Math.floor(this.height * this.dpr));
    const c = off.getContext('2d');
    c.scale(this.dpr, this.dpr);

    const w = this.width;
    const h = this.height;

    // 1. 溫暖桐木漸層底色
    const bg = c.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#c89559');
    bg.addColorStop(0.28, '#d5a468');
    bg.addColorStop(0.55, '#c28c50');
    bg.addColorStop(0.82, '#cfa064');
    bg.addColorStop(1, '#b57e44');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    // 2. 細緻桐木水平年輪紋理
    c.save();
    for (let y = 0; y < h; y += 3.5) {
      const wave = Math.sin(y * 0.045) * 4;
      c.strokeStyle = y % 7 < 3.5 ? 'rgba(92, 50, 22, 0.065)' : 'rgba(255, 232, 192, 0.055)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(w * 0.33, y + wave, w * 0.66, y - wave, w, y);
      c.stroke();
    }
    c.restore();

    // 3. 中央微弱山水雲霧暗紋裝飾
    c.save();
    c.globalAlpha = 0.06;
    c.fillStyle = '#2d1a0d';
    c.beginPath();
    c.moveTo(w * 0.08, h);
    c.quadraticCurveTo(w * 0.22, h * 0.68, w * 0.36, h * 0.85);
    c.quadraticCurveTo(w * 0.52, h * 0.55, w * 0.68, h * 0.82);
    c.quadraticCurveTo(w * 0.82, h * 0.65, w * 0.94, h);
    c.closePath();
    c.fill();
    c.restore();

    // 4. 左右紫檀岳山 (頭尾琴碼與雕飾邊框)
    const sideW = Math.max(22, Math.min(46, w * 0.045));
    const drawSideBar = x => {
      const g = c.createLinearGradient(x, 0, x + sideW, 0);
      g.addColorStop(0, '#3a1f14');
      g.addColorStop(0.5, '#5b3422');
      g.addColorStop(1, '#2b150c');
      c.fillStyle = g;
      c.fillRect(x, 0, sideW, h);
      // 金絲鑲邊
      c.strokeStyle = 'rgba(229, 199, 132, 0.55)';
      c.lineWidth = 1.5;
      c.strokeRect(x + 2, 2, sideW - 4, h - 4);
    };
    drawSideBar(0);
    drawSideBar(w - sideW);

    // 5. 上下紫檀邊框
    c.fillStyle = '#3d2216';
    c.fillRect(0, 0, w, 6);
    c.fillRect(0, h - 6, w, 6);

    this.woodCanvas = off;
  }

  // 取得第 i 弦 (0-20) 的 Y 座標；若不在目前可視範圍內回傳 null
  _stringY(idx) {
    if (idx < this.startIdx || idx > this.endIdx) return null;
    const count = this.endIdx - this.startIdx + 1;
    const padY = Math.max(16, Math.min(26, this.height * 0.055));
    const usable = this.height - padY * 2;
    const rel = idx - this.startIdx;
    return count === 1 ? this.height / 2 : padY + (rel / (count - 1)) * usable;
  }

  // 根據 Y 座標反推最近的弦索引
  _yToString(y) {
    const count = this.endIdx - this.startIdx + 1;
    const padY = Math.max(16, Math.min(26, this.height * 0.055));
    const usable = this.height - padY * 2;
    const ratio = (y - padY) / Math.max(1, usable);
    const rel = Math.round(ratio * (count - 1));
    return Math.max(this.startIdx, Math.min(this.endIdx, this.startIdx + rel));
  }

  // 取得第 i 弦的雁柱 X 比例 (0~1)，呈現古箏經典 S 形斜列
  _bridgeX(idx) {
    const t = idx / 20; // 0 (1弦高音) -> 1 (21弦低音)
    // 雙手彈奏模式下雁柱略居中偏左(0.28~0.48)，讓左手區與右手區都寬敞好彈
    return 0.28 + t * 0.20 + Math.sin(t * Math.PI) * 0.025;
  }

  _bindEvents() {
    const el = this.canvas;
    const getPos = e => {
      const rect = el.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    };

    const handlePluck = (idx, zone, x, velocity = 0.85) => {
      const hand = zone === 'left' ? 'L' : 'R';
      const normX = Math.max(0.06, Math.min(0.94, x / Math.max(1, this.width)));
      this.triggerVisual(idx, hand, normX);
      this.onPluck(idx, {
        hand,
        velocity,
        bendSemitones: this.bendState[idx] || 0
      });
    };

    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      try {
        el.setPointerCapture(e.pointerId);
      } catch (_) {}

      const { x, y } = getPos(e);
      const idx = this._yToString(y);
      const bx = this._bridgeX(idx) * this.width;
      const zone = x < bx - 6 ? 'left' : 'right';

      const info = {
        stringIdx: idx,
        zone,
        x,
        y,
        startX: x,
        startY: y,
        lastTime: performance.now(),
        tremoloTimer: null
      };
      this.pointers.set(e.pointerId, info);

      if (zone === 'left' && this.leftHandMode === 'bend') {
        // 左手按弦模式：按住即施加按音（初始約 +1 半音，下拉可達 +2.5 半音）
        this.bendState[idx] = 1.0;
        this.onBend(idx, 1.0);
      } else {
        handlePluck(idx, zone, x, 0.88);
        // 若開啟搖指模式，長按會持續快速連撥
        if (this.tremolo && zone === 'right') {
          info.tremoloTimer = setInterval(() => {
            if (this.pointers.has(e.pointerId)) {
              const cur = this.pointers.get(e.pointerId);
              handlePluck(cur.stringIdx, 'right', cur.x, 0.72);
            }
          }, 95);
        }
      }
    });

    el.addEventListener('pointermove', e => {
      const info = this.pointers.get(e.pointerId);
      if (!info) return;
      e.preventDefault();

      const { x, y } = getPos(e);
      const now = performance.now();
      const dt = Math.max(8, now - info.lastTime);
      const dist = Math.hypot(x - info.x, y - info.y);
      const speed = dist / dt; // px/ms

      if (info.zone === 'left' && this.leftHandMode === 'bend') {
        // 根據手指垂直位移或壓力模擬按弦深度與揉弦
        const deltaY = Math.abs(y - info.startY);
        const deltaX = Math.max(0, info.startX - x);
        const semi = Math.max(0.25, Math.min(2.6, 1.0 + (deltaY * 0.035) + (deltaX * 0.015)));
        this.bendState[info.stringIdx] = semi;
        this.onBend(info.stringIdx, semi);
        info.x = x;
        info.y = y;
        info.lastTime = now;
        return;
      }

      // 刮奏 (Glissando)：手指滑過其他琴弦時立即順暢發聲
      const newIdx = this._yToString(y);
      if (newIdx !== info.stringIdx) {
        const step = newIdx > info.stringIdx ? 1 : -1;
        const vel = Math.max(0.55, Math.min(0.95, 0.62 + speed * 0.25));
        for (let s = info.stringIdx + step; s !== newIdx + step; s += step) {
          const bx = this._bridgeX(s) * this.width;
          const z = x < bx - 6 ? 'left' : 'right';
          handlePluck(s, z, x, vel);
        }
        info.stringIdx = newIdx;
      }
      info.x = x;
      info.y = y;
      info.lastTime = now;
    });

    const releasePointer = e => {
      const info = this.pointers.get(e.pointerId);
      if (!info) return;
      if (info.tremoloTimer) clearInterval(info.tremoloTimer);
      if (info.zone === 'left' && this.leftHandMode === 'bend') {
        this.bendState[info.stringIdx] = 0;
        this.onBend(info.stringIdx, 0);
      }
      this.pointers.delete(e.pointerId);
    };

    el.addEventListener('pointerup', releasePointer);
    el.addEventListener('pointercancel', releasePointer);
    el.addEventListener('pointerleave', e => {
      if (e.pointerType === 'mouse') releasePointer(e);
    });

    new ResizeObserver(() => this.resize()).observe(el.parentElement);
  }

  _startLoop() {
    const render = now => {
      this._draw(now);
      requestAnimationFrame(render);
    };
    requestAnimationFrame(render);
  }

  _draw(now) {
    const c = this.ctx;
    const w = this.width;
    const h = this.height;
    if (!w || !h) return;

    c.save();
    c.scale(this.dpr, this.dpr);

    // 1. 桐木背景快取
    if (this.woodCanvas) {
      c.drawImage(this.woodCanvas, 0, 0, w, h);
    }

    const sideW = Math.max(22, Math.min(46, w * 0.045));
    const count = this.endIdx - this.startIdx + 1;
    const rowGap = (h - 36) / Math.max(1, count - 1);

    // 2. 左右分區淡雅提示水印
    c.save();
    c.font = `600 ${Math.max(11, Math.min(13, w * 0.015))}px "Noto Serif TC", serif`;
    c.fillStyle = 'rgba(42, 24, 14, 0.34)';
    c.textAlign = 'left';
    c.fillText(
      this.leftHandMode === 'bend' ? '左手按滑音 / 揉弦區' : '左手伴奏區 (L)',
      sideW + 12,
      20
    );
    c.textAlign = 'right';
    c.fillText(
      this.tremolo ? '右手搖指連撥區 (R · 搖指中)' : '右手主奏 / 滑指刮奏區 (R)',
      w - sideW - 12,
      20
    );
    c.restore();

    // 3. 繪製每一條琴弦與雁柱
    for (let i = this.startIdx; i <= this.endIdx; i++) {
      const y = this._stringY(i);
      const bx = this._bridgeX(i) * w;
      const meta = this.stringMeta[i] || { num: i + 1, jianpu: '', noteName: '', isGreen: i % 5 === 2 };
      const vib = this.vibrations[i];
      const bend = this.bendState[i] || 0;

      // 更新振動衰減
      if (vib.amp > 0.005) {
        vib.amp *= 0.945;
        vib.phase += 0.55 + (20 - i) * 0.035;
      } else {
        vib.amp = 0;
      }

      // 檢查是否為引導目標弦
      const targetR = this.targets.find(t => t.stringIndex === i && t.hand === 'R' && !t.hit);
      const targetL = this.targets.find(t => t.stringIndex === i && t.hand === 'L' && !t.hit);

      // 若是目標弦，先在弦下方鋪一層柔和發光帶
      if (targetR || targetL) {
        const pulse = 0.55 + 0.45 * Math.sin(now * 0.009);
        const bandH = Math.min(rowGap * 0.72, 22);
        c.save();
        if (targetR) {
          const g = c.createLinearGradient(bx, 0, w - sideW, 0);
          g.addColorStop(0, `rgba(218, 128, 38, ${0.12 + pulse * 0.14})`);
          g.addColorStop(0.5, `rgba(235, 168, 52, ${0.22 + pulse * 0.16})`);
          g.addColorStop(1, `rgba(218, 128, 38, ${0.08 + pulse * 0.08})`);
          c.fillStyle = g;
          c.fillRect(bx, y - bandH / 2, w - sideW - bx, bandH);
        }
        if (targetL) {
          const g = c.createLinearGradient(sideW, 0, bx, 0);
          g.addColorStop(0, `rgba(38, 152, 114, ${0.12 + pulse * 0.14})`);
          g.addColorStop(0.6, `rgba(56, 188, 142, ${0.24 + pulse * 0.16})`);
          g.addColorStop(1, `rgba(38, 152, 114, ${0.1 + pulse * 0.1})`);
          c.fillStyle = g;
          c.fillRect(sideW, y - bandH / 2, bx - sideW, bandH);
        }
        c.restore();
      }

      // 繪製琴弦陰影
      const thickness = 1.15 + (i / 20) * 1.65;
      c.save();
      c.strokeStyle = 'rgba(35, 18, 8, 0.28)';
      c.lineWidth = thickness + 0.6;
      c.beginPath();
      c.moveTo(sideW, y + 2.5);
      c.lineTo(w - sideW, y + 2.5);
      c.stroke();

      // 繪製琴弦本體（含真實波動曲線）
      const isLit = vib.amp > 0.08 || targetR || targetL;
      const baseColor = meta.isGreen
        ? isLit ? '#49d89c' : '#268a5e'
        : isLit ? '#fff4d2' : '#f4ecd8';

      c.strokeStyle = baseColor;
      c.lineWidth = thickness;
      if (vib.amp > 0.08) {
        c.shadowColor = meta.isGreen ? '#49d89c' : '#ffcf70';
        c.shadowBlur = 8 * vib.amp;
      }

      c.beginPath();
      // 左段 (sideW -> bx)
      const leftBendOffset = bend > 0 ? Math.sin(now * 0.025) * 1.5 + bend * 2.2 : 0;
      c.moveTo(sideW, y);
      c.quadraticCurveTo((sideW + bx) / 2, y + leftBendOffset, bx, y);

      // 右段 (bx -> w - sideW) 帶有撥弦振動波
      const maxDisp = (2.5 + (i / 20) * 3.8) * vib.amp * Math.sin(vib.phase);
      const midX = (bx + (w - sideW)) / 2;
      c.quadraticCurveTo(midX, y + maxDisp, w - sideW, y);
      c.stroke();
      c.restore();

      // 繪製雁柱 (立體木質梯形碼子)
      const bridgeH = Math.max(8, Math.min(13, rowGap * 0.56));
      c.save();
      c.fillStyle = 'rgba(30, 14, 6, 0.35)';
      c.beginPath();
      c.ellipse(bx + 2, y + 3, 5.5, bridgeH * 0.55, 0, 0, Math.PI * 2);
      c.fill();

      const bgGrad = c.createLinearGradient(bx - 5, y - bridgeH / 2, bx + 5, y + bridgeH / 2);
      bgGrad.addColorStop(0, '#8f5932');
      bgGrad.addColorStop(0.5, '#593018');
      bgGrad.addColorStop(1, '#3b1c0c');
      c.fillStyle = bgGrad;
      c.beginPath();
      c.roundRect(bx - 5, y - bridgeH / 2, 10, bridgeH, 3);
      c.fill();
      // 雁柱頂端象牙白小槽
      c.fillStyle = '#f2e8cf';
      c.fillRect(bx - 1.2, y - bridgeH * 0.36, 2.4, bridgeH * 0.72);
      c.restore();

      // 弦號與簡譜標籤（繪於右側紫檀岳山旁，清晰不遮擋彈奏）
      if (this.labelMode !== 'minimal' || meta.isGreen || targetR || targetL) {
        const fontSize = Math.max(10, Math.min(12.5, rowGap * 0.62));
        c.save();
        c.font = `600 ${fontSize}px "Noto Sans TC", system-ui, sans-serif`;
        c.textBaseline = 'middle';

        // 左側弦號小圓徽
        c.textAlign = 'center';
        c.fillStyle = meta.isGreen ? '#4ad49a' : 'rgba(246, 238, 220, 0.85)';
        c.fillText(String(meta.num), sideW * 0.5, y);

        // 右側簡譜或音名
        const rightLabel =
          this.labelMode === 'note' ? meta.noteName : meta.jianpu || meta.noteName;
        c.fillStyle = meta.isGreen ? '#63e6af' : '#f7eed7';
        c.fillText(rightLabel, w - sideW * 0.5, y);
        c.restore();
      }

      // 左手按滑音即時提示徽章
      if (bend > 0.05) {
        const tx = Math.max(sideW + 34, bx - 46);
        c.save();
        c.fillStyle = 'rgba(24, 60, 54, 0.92)';
        c.beginPath();
        c.roundRect(tx - 24, y - 11, 48, 22, 11);
        c.fill();
        c.fillStyle = '#f2d08a';
        c.font = '700 11px "Noto Sans TC", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`+${bend.toFixed(1)}半`, tx, y);
        c.restore();
      }

      // 繪製歌曲引導目標發光圓靶
      const drawTargetOrb = (target, cx, primary, border) => {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.01);
        const r = Math.max(11, Math.min(17, rowGap * 0.52));
        c.save();
        // 外擴呼吸光環
        c.beginPath();
        c.arc(cx, y, r + 4 + pulse * 6, 0, Math.PI * 2);
        c.strokeStyle = primary;
        c.globalAlpha = 0.45 - pulse * 0.25;
        c.lineWidth = 2.2;
        c.stroke();

        // 靶心圓徽
        c.globalAlpha = 0.96;
        c.beginPath();
        c.arc(cx, y, r, 0, Math.PI * 2);
        c.fillStyle = primary;
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = border;
        c.stroke();

        // 顯示歌詞字或手別+簡譜
        c.fillStyle = '#fffdf7';
        c.font = `700 ${Math.max(10, Math.min(13, r * 0.92))}px "Noto Serif TC", sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const txt = target.lyric && target.lyric !== '～' ? target.lyric : meta.jianpu || meta.num;
        c.fillText(txt, cx, y + 0.5);
        c.restore();
      };

      if (targetR) {
        const cx = Math.min(w - sideW - 36, bx + (w - sideW - bx) * 0.45);
        drawTargetOrb(targetR, cx, '#c0442e', '#ffe0a3');
      }
      if (targetL) {
        const cx = Math.max(sideW + 32, sideW + (bx - sideW) * 0.55);
        drawTargetOrb(targetL, cx, '#1e7e62', '#a8f0d4');
      }
    }

    // 4. 繪製撥弦水墨金粉漣漪
    for (let k = this.ripples.length - 1; k >= 0; k--) {
      const rp = this.ripples[k];
      rp.r += 2.2;
      rp.alpha *= 0.91;
      if (rp.alpha < 0.03) {
        this.ripples.splice(k, 1);
        continue;
      }
      c.save();
      c.beginPath();
      c.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      c.strokeStyle = rp.color;
      c.globalAlpha = rp.alpha;
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }

    // 5. 繪製金粉粒子
    for (let k = this.particles.length - 1; k >= 0; k--) {
      const pt = this.particles[k];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life *= 0.9;
      if (pt.life < 0.05) {
        this.particles.splice(k, 1);
        continue;
      }
      c.save();
      c.globalAlpha = pt.life;
      c.fillStyle = pt.color;
      c.beginPath();
      c.arc(pt.x, pt.y, pt.size * pt.life, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    c.restore();
  }
}
