/* =========================================================================
 * 繪製模組：門派特效序列與狀態盾層繪製
 * 來源：index.html 內聯 script（已拆分）
 * 依賴：全域 state、ELEMENTS（來自 data/elements-sects.js）、
 *       getNormalizedVfxFrame / hasTianceVfx / hasQixiuVfx / hasShaolinVfx（來自 js/sprite-engine.js）、
 *       sleep / playHitSound / drawAnchorCrosshair（來自 index.html 內聯 script）
 * ========================================================================= */

function spawnFloatText(x, y, text, color, size = 19) {
  const layer = document.getElementById('float-layer'), div = document.createElement('div');
  div.className = 'dmg-float'; div.style.left = `${x}px`; div.style.top = `${y}px`;
  div.style.color = color; div.style.fontSize = `${size}px`; div.textContent = text;
  layer.appendChild(div); setTimeout(() => div.remove(), 1080);
}

function spawnVfx(element, x, y, scale = 1) {
  const info = ELEMENTS[element] || ELEMENTS.metal;
  state.vfxList.push({ x, y, color: info.color, light: info.light, age: 0, maxAge: 0.42, scale });
}

/* 純陽專用特效繪製助手（支援 debugBox 紅框與 R{row}:{col} 標籤） */
function drawVfxAtlasFrame(ctx, entry, row, col, cx, cy, drawSize, opts = {}) {
  const meta = getNormalizedVfxFrame(entry, row, col);
  if (!meta) return false;
  const dw = opts.w || drawSize;
  const dh = opts.h || (drawSize * (meta.h / meta.w));
  const ay = (opts.anchorY !== undefined) ? opts.anchorY : (meta.anchorY ?? 0.5);
  const oy = -dh * ay;
  ctx.save();
  ctx.translate(cx, cy);
  if (opts.rotate) ctx.rotate(opts.rotate);
  if (opts.scaleX !== undefined || opts.scaleY !== undefined) {
    ctx.scale(opts.scaleX ?? 1, opts.scaleY ?? 1);
  }
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
  if (opts.filter) ctx.filter = opts.filter;
  ctx.drawImage(meta.canvas, -dw / 2, oy, dw, dh);
  if (entry.debugBox) {
    ctx.filter = 'none';
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-dw / 2, oy, dw, dh);
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    const lbl = `R${row}:${col}`;
    ctx.font = 'bold 9px monospace';
    const tw = ctx.measureText(lbl).width + 4;
    ctx.fillRect(-dw / 2, oy, tw, 11);
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(lbl, -dw / 2 + 2, oy + 1);
    drawAnchorCrosshair(ctx);
  }
  ctx.restore();
  return true;
}

// 太極無極（Row 2）：聚氣環 R2:0 → 起飛弧 R2:1 → 飛馳劍氣 R2:2 → 星芒 R2:3 → 刺爆 R2:4 → 碎光 R2:5
async function playChunyangTaijiWujiVfx(w, h, onImpact) {
  const px = w * 0.25 + 28, py = h * 0.9 - 44;
  const tx = w * 0.73, ty = h * 0.9 - 44;

  state.cyFxList.push({ type: 'frame', row: 2, col: 0, x: px, y: py, size: 84, age: 0, maxAge: 0.11, alpha: 0.95 });
  await sleep(80);
  state.cyFxList.push({ type: 'frame', row: 2, col: 1, x: px + 8, y: py, size: 92, age: 0, maxAge: 0.10, alpha: 0.95 });
  await sleep(70);

  // 發射 R2:2（橫向朝右，不翻轉），240ms 線性補間飛至目標敵人
  state.cyFxList.push({ type: 'proj', row: 2, col: 2, x0: px, y0: py, x1: tx, y1: ty, size: 118, age: 0, maxAge: 0.24 });
  await sleep(240);

  // 抵達敵人瞬間觸發傷害與命中三段爆光
  if (typeof onImpact === 'function') onImpact();
  state.cyFxList.push({ type: 'frame', row: 2, col: 3, x: tx, y: ty, size: 116, age: 0, maxAge: 0.09, alpha: 1 });
  await sleep(70);
  state.cyFxList.push({ type: 'frame', row: 2, col: 4, x: tx, y: ty, size: 126, age: 0, maxAge: 0.11, alpha: 1 });
  await sleep(80);
  state.cyFxList.push({ type: 'frame', row: 2, col: 5, x: tx, y: ty, size: 132, age: 0, maxAge: 0.14, alpha: 0.95, scaleFrom: 0.95, scaleTo: 1.18, fadeOut: true });
  await sleep(100);
}

// 兩儀化形（Row 3）：依消耗氣量 N（3~5）連斬 + 誇張終結 R3:4（配合震屏）+ 煙塵 R3:5
// 數值維持單次 dealDamageToEnemy 不變（於終結命中瞬間執行）
async function playChunyangLiangYiVfx(n, w, h, onFinisherHit) {
  const tx = w * 0.73, ty = h * 0.9 - 46;
  const clampedN = Math.max(1, Math.min(5, Number(n) || 3));
  const preCols = [];
  // 3氣: R3:0,1 -> 4 -> 5 | 4氣: R3:0,1,2 -> 4 -> 5 | 5氣: R3:0,1,2,3 -> 4 -> 5 | 1~2氣: R3:0..(n-2) -> 4 -> 5
  const preCount = Math.max(0, Math.min(4, clampedN - 1));
  for (let i = 0; i < preCount; i++) preCols.push(i);

  for (let i = 0; i < preCols.length; i++) {
    const ox = (Math.random() - 0.5) * 24;
    const oy = (Math.random() - 0.5) * 24;
    state.cyFxList.push({
      type: 'frame', row: 3, col: preCols[i],
      x: tx + ox, y: ty + oy, size: 118,
      age: 0, maxAge: 0.13, alpha: 1,
      scaleFrom: 0.92, scaleTo: 1.08, fadeOut: true
    });
    playHitSound(false);
    await sleep(100);
  }

  // 誇張終結技 R3:4 + 短暫震屏 + 實際單次結算傷害
  const finScale = clampedN >= 5 ? 1.35 : 1.28;
  state.screenShake = 0.22;
  if (typeof onFinisherHit === 'function') onFinisherHit();
  state.cyFxList.push({
    type: 'frame', row: 3, col: 4,
    x: tx, y: ty, size: 132 * finScale,
    age: 0, maxAge: 0.20, alpha: 1,
    scaleFrom: 0.85, scaleTo: 1.06, fadeOut: false
  });
  await sleep(190);

  // 煙塵消散 R3:5
  state.cyFxList.push({
    type: 'frame', row: 3, col: 5,
    x: tx, y: ty, size: 146,
    age: 0, maxAge: 0.18, alpha: 0.92,
    scaleFrom: 0.95, scaleTo: 1.22, fadeOut: true
  });
  await sleep(150);
}

// 繪製純陽【鎮山河】（腳下圖層：落劍 R1:0 -> 插地 R1:1 -> 漣漪 R1:2 -> 旋轉正圓太極 R1:3 + 呼吸雲氣 R1:4/5）
function drawChunyangZhenShanHeGround(ctx, vfxEntry, px, py, t, dt, invincibleActive) {
  let fx = state.cyZhenShanHe;
  if (!fx && invincibleActive) { fx = state.cyZhenShanHe = { age: 1.0, active: true }; }
  if (!fx) return;
  if (!invincibleActive && fx.age > 0.65) { state.cyZhenShanHe = null; return; }
  fx.age += dt;

  // 1. 落劍進場階段（0 ~ 0.44s）
  if (fx.age < 0.18) {
    const pr = fx.age / 0.18;
    const dropY = (py - 148) + pr * 102;
    drawVfxAtlasFrame(ctx, vfxEntry, 1, 0, px, dropY, 96, { alpha: 0.96 });
  } else if (fx.age < 0.30) {
    drawVfxAtlasFrame(ctx, vfxEntry, 1, 1, px, py - 42, 108, { alpha: 0.96 });
  } else if (fx.age < 0.44) {
    drawVfxAtlasFrame(ctx, vfxEntry, 1, 2, px, py - 38, 118, { alpha: 0.92 });
  }

  // 2. 腳下持續旋轉透視太極陣（R1:3 已還原至 156×156 正圓，必須先 scale 再 rotate！）
  if (invincibleActive || fx.age >= 0.26) {
    const fade = invincibleActive ? 1.0 : Math.max(0, 1 - (fx.age - 0.5) / 0.25);
    ctx.save();
    ctx.translate(px, py - 4);
    ctx.scale(1, 0.52);
    ctx.rotate(t * 0.6);
    drawVfxAtlasFrame(ctx, vfxEntry, 1, 3, 0, 0, 114, { alpha: 0.88 * fade });
    ctx.restore();

    // 低透明度不旋轉水墨雲氣呼吸（R1:4 / R1:5 交替微閃）
    const cloudCol = (Math.sin(t * 2.4) > 0) ? 4 : 5;
    const cloudAlpha = (0.28 + 0.14 * Math.sin(t * 3.8)) * fade;
    drawVfxAtlasFrame(ctx, vfxEntry, 1, cloudCol, px, py - 24, 126, { alpha: cloudAlpha });
  }
}

// 繪製純陽【生太極】（人物上層球形護盾：展開 R0:0->1->2；持續循環 R0:2~5；破裂/過期 R0:5->0 放大淡出）
function drawChunyangShengTaiJiShield(ctx, vfxEntry, px, py, playerDrawH, t, dt, hasShield) {
  const cy = py - playerDrawH * 0.48;
  const baseSize = Math.max(106, playerDrawH * 1.24);
  let fx = state.cyShieldFx;

  if (hasShield && (!fx || fx.mode === 'break')) {
    fx = state.cyShieldFx = { mode: 'sustain', age: 0 };
  }
  if (!fx) return;
  fx.age += dt;

  if (fx.mode === 'open') {
    const idx = Math.floor(fx.age / 0.08);
    if (idx <= 2) {
      drawVfxAtlasFrame(ctx, vfxEntry, 0, idx, px, cy, baseSize * (0.88 + idx * 0.06), { alpha: 0.82 });
      return;
    }
    fx.mode = 'sustain'; fx.age = 0;
  }

  if (fx.mode === 'sustain') {
    if (!hasShield) { state.cyShieldFx = null; return; }
    const seq = [2, 3, 4, 5];
    const col = seq[Math.floor(fx.age * 4.5) % seq.length];
    const breath = 1 + 0.03 * Math.sin(t * 3.2);
    drawVfxAtlasFrame(ctx, vfxEntry, 0, col, px, cy, baseSize * breath, { alpha: 0.76 });
  } else if (fx.mode === 'break') {
    const dur = 0.34;
    if (fx.age >= dur) { state.cyShieldFx = null; return; }
    const pr = fx.age / dur;
    const col = pr < 0.5 ? 5 : 0;
    drawVfxAtlasFrame(ctx, vfxEntry, 0, col, px, cy, baseSize * (1.0 + pr * 0.38), { alpha: 0.85 * (1 - pr) });
  }
}

// 萬花【陽明指】（Row 0）：筆尖聚針 R0:0 → 飛行 R0:1/2 → 爆閃 R0:3 → 墨圈消散 R0:4（＋可選點穴脈衝 Row 1）
async function playWanhuaYangMingVfx(w, h, showAcupoint, onImpact) {
  const px = w * 0.25 + 42, py = h * 0.9 - 48;
  const tx = w * 0.73, ty = h * 0.9 - 45;

  state.whFxList.push({ type: 'frame', row: 0, col: 0, x: px, y: py, size: 102, age: 0, maxAge: 0.11, alpha: 0.98 });
  await sleep(80);
  state.whFxList.push({ type: 'proj', row: 0, col: 1, x0: px, y0: py, x1: px + (tx - px) * 0.45, y1: py + (ty - py) * 0.45, size: 112, age: 0, maxAge: 0.10 });
  await sleep(90);
  state.whFxList.push({ type: 'proj', row: 0, col: 2, x0: px + (tx - px) * 0.45, y0: py + (ty - py) * 0.45, x1: tx, y1: ty, size: 118, age: 0, maxAge: 0.14 });
  await sleep(140);

  if (typeof onImpact === 'function') onImpact();
  state.whFxList.push({ type: 'frame', row: 0, col: 3, x: tx, y: ty, size: 122, age: 0, maxAge: 0.10, alpha: 1 });
  if (showAcupoint) {
    [0, 1, 2, 3].forEach((c, i) => {
      state.whFxList.push({ type: 'frame', row: 1, col: c, x: tx, y: ty, size: 110, age: -i * 0.09, maxAge: 0.10, alpha: c === 3 ? 0.85 : 0.96, fadeOut: c === 3 });
    });
  }
  await sleep(95);
  state.whFxList.push({ type: 'frame', row: 0, col: 4, x: tx, y: ty, size: 126, age: 0, maxAge: 0.14, alpha: 0.9, scaleFrom: 0.98, scaleTo: 1.12, fadeOut: true });
  await sleep(110);
}

// 萬花【通用木系命中 / 春泥扣層爆閃】（Row 4，12fps）
function spawnWanhuaWoodBurst(x, y, size = 104) {
  [0, 1, 2, 3].forEach((c, i) => {
    state.whFxList.push({ type: 'frame', row: 4, col: c, x, y, size, age: -i * 0.083, maxAge: 0.095, alpha: c === 3 ? 0.88 : 1, fadeOut: c === 3 });
  });
}

// 萬花【春泥護花】底部錨點護盾（open: R2:0~3 → sustain: R2:3 半透明常駐 → fade: R2:4~5 花瓣消散）
function drawWanhuaChunniShield(ctx, vfxEntry, px, py, playerDrawH, t, dt, stacks) {
  const hasShield = stacks > 0;
  const baseSize = Math.max(108, playerDrawH * 1.24);
  let fx = state.whChunniFx;
  if (hasShield && (!fx || fx.mode === 'fade')) fx = state.whChunniFx = { mode: 'sustain', age: 0 };
  if (!fx) return;
  fx.age += dt;

  if (fx.mode === 'open') {
    const idx = Math.floor(fx.age / 0.10);
    if (idx <= 3) {
      drawVfxAtlasFrame(ctx, vfxEntry, 2, idx, px, py, baseSize, { alpha: 0.85, anchorY: 1.0 });
      return;
    }
    fx.mode = 'sustain'; fx.age = 0;
  }
  if (fx.mode === 'sustain') {
    if (!hasShield) { state.whChunniFx = { mode: 'fade', age: 0 }; return; }
    const breath = 1 + 0.025 * Math.sin(t * 3.0);
    const alpha = Math.min(0.56, 0.34 + stacks * 0.045);
    drawVfxAtlasFrame(ctx, vfxEntry, 2, 3, px, py, baseSize * breath, { alpha, anchorY: 1.0 });
  } else if (fx.mode === 'fade') {
    const idx = Math.floor(fx.age / 0.11);
    if (idx === 0) drawVfxAtlasFrame(ctx, vfxEntry, 2, 4, px, py, baseSize * 1.04, { alpha: 0.9, anchorY: 1.0 });
    else if (idx === 1) drawVfxAtlasFrame(ctx, vfxEntry, 2, 5, px, py, baseSize * 1.08, { alpha: 0.78 * (1 - (fx.age - 0.11) / 0.11), anchorY: 1.0 });
    else state.whChunniFx = null;
  }
}

// 天策序列 VFX 排程器（支援 delay、anchorY、flipX、trackPlayer）
function spawnTianceSeqVfx(row, x, y, size, fps, opt = {}) {
  const e = hasTianceVfx();
  if (!e || !e.customRows?.[row]?.length) return;
  const count = e.customRows[row].length;
  const step = 1 / Math.max(1, fps);
  const delay = opt.delay || 0;
  for (let c = 0; c < count; c++) {
    state.tcFxList.push({
      row, col: c, x, y, size,
      age: -(delay + c * step),
      maxAge: step * 1.15,
      anchorY: opt.anchorY ?? (row === 2 ? 1.0 : 0.5),
      scaleX: opt.flipX ? -1 : 1,
      trackPlayer: !!opt.trackPlayer,
      alpha: c === count - 1 ? ((opt.alpha ?? 1) * 0.9) : (opt.alpha ?? 1),
      fadeOut: c === count - 1
    });
  }
}

// 七秀序列 VFX 排程器（支援 delay、anchorY、flipX、trackPlayer）
function spawnQixiuSeqVfx(row, x, y, size, fps, opt = {}) {
  const e = hasQixiuVfx();
  if (!e || !e.customRows?.[row]?.length) return;
  const count = e.customRows[row].length;
  const step = 1 / Math.max(1, fps);
  const delay = opt.delay || 0;
  for (let c = 0; c < count; c++) {
    state.qxFxList.push({
      row, col: c, x, y, size,
      age: -(delay + c * step),
      maxAge: step * 1.15,
      anchorY: opt.anchorY ?? (row === 3 ? 1.0 : 0.5),
      scaleX: opt.flipX ? -1 : 1,
      trackPlayer: !!opt.trackPlayer,
      alpha: c === count - 1 ? ((opt.alpha ?? 1) * 0.9) : (opt.alpha ?? 1),
      fadeOut: c === count - 1
    });
  }
}

// 少林序列 VFX 排程器（支援 delay、anchorY、flipX、trackPlayer、cols 指定影格）
function spawnShaolinSeqVfx(row, x, y, size, fps, opt = {}) {
  const e = hasShaolinVfx();
  if (!e || !e.customRows?.[row]?.length) return;
  const cols = Array.isArray(opt.cols) && opt.cols.length ? opt.cols : e.customRows[row].map((_, i) => i);
  const step = 1 / Math.max(1, fps);
  const delay = opt.delay || 0;
  cols.forEach((c, i) => {
    state.slFxList.push({
      row, col: c, x, y, size,
      age: -(delay + i * step),
      maxAge: step * 1.15,
      anchorY: opt.anchorY ?? ((row === 1 || row === 2) ? 1.0 : 0.5),
      scaleX: opt.flipX ? -1 : 1,
      trackPlayer: !!opt.trackPlayer,
      alpha: i === cols.length - 1 ? ((opt.alpha ?? 1) * 0.9) : (opt.alpha ?? 1),
      fadeOut: i === cols.length - 1
    });
  });
}

// 少林【韋陀獻杵】（Row 0）：金墨斜弧斬 → 大弧斬（衝擊幀結算傷害）→ 星爆 → 地面氣浪環 → 餘煙；命中後仍存活才播降攻（Row 3）
async function playShaolinWeiTuoVfx(w, h, onImpact) {
  const tx = w * 0.73, ty = h * 0.9 - 42;
  state.slFxList.push({ type: 'frame', row: 0, col: 0, x: tx, y: ty, size: 118, age: 0, maxAge: 0.10, alpha: 0.98, anchorY: 0.5 });
  await sleep(80);
  state.slFxList.push({ type: 'frame', row: 0, col: 1, x: tx, y: ty, size: 128, age: 0, maxAge: 0.11, alpha: 1, anchorY: 0.5 });
  await sleep(100); // 約 180ms：揮棍前刺（人物 R1:3）衝擊幀
  let appliedDown = false;
  if (typeof onImpact === 'function') appliedDown = !!onImpact();
  state.slFxList.push({ type: 'frame', row: 0, col: 2, x: tx, y: ty, size: 132, age: 0, maxAge: 0.10, alpha: 1, anchorY: 0.5 });
  await sleep(80);
  if (appliedDown) spawnShaolinSeqVfx(3, tx, ty - 28, 98, 10, { delay: 0.02 });
  state.slFxList.push({ type: 'frame', row: 0, col: 3, x: tx, y: ty + 18, size: 124, age: 0, maxAge: 0.11, alpha: 0.95, anchorY: 0.5 });
  await sleep(90);
  state.slFxList.push({ type: 'frame', row: 0, col: 4, x: tx, y: ty, size: 118, age: 0, maxAge: 0.13, alpha: 0.9, fadeOut: true, anchorY: 0.5 });
  await sleep(110);
}

// 少林【摩訶無量】（Row 1）：t=0 玩家法輪 R1:0 → 380~510ms 佛掌 R1:1 飛行（衝擊時結算）→ 目標腳底 R1:2→3→4→5 光柱/金蓮（底部錨點）
async function playShaolinMoHeVfx(w, h, onImpact) {
  const px = w * 0.25, py = h * 0.9;
  const tx = w * 0.73, ty = h * 0.9;
  state.slFxList.push({ type: 'frame', row: 1, col: 0, x: px, y: py - 45, size: 112, age: 0, maxAge: 0.40, alpha: 0.95, anchorY: 0.5 });
  await sleep(380);
  state.slFxList.push({ type: 'proj', row: 1, col: 1, x0: px + 25, y0: py - 48, x1: tx - 15, y1: ty - 48, size: 122, age: 0, maxAge: 0.13, anchorY: 0.5 });
  await sleep(130); // 約 510ms：人物重踏前刺（R2:4）落地爆發
  state.screenShake = 0.22;
  if (typeof onImpact === 'function') onImpact();
  state.slFxList.push({ type: 'frame', row: 1, col: 2, x: tx, y: ty, size: 152, age: 0, maxAge: 0.14, alpha: 1, anchorY: 1.0 });
  await sleep(110);
  state.slFxList.push({ type: 'frame', row: 1, col: 3, x: tx, y: ty, size: 148, age: 0, maxAge: 0.12, alpha: 1, anchorY: 1.0 });
  await sleep(110);
  state.slFxList.push({ type: 'frame', row: 1, col: 4, x: tx, y: ty, size: 138, age: 0, maxAge: 0.12, alpha: 0.96, anchorY: 1.0 });
  await sleep(110);
  state.slFxList.push({ type: 'frame', row: 1, col: 5, x: tx, y: ty, size: 132, age: 0, maxAge: 0.13, alpha: 0.9, fadeOut: true, anchorY: 1.0 });
  await sleep(110);
}

// 少林【無相訣】金鐘常駐盾（open: R2:0→1→2 → sustain: R2:2↔3 慢速呼吸 → fade: R2:4 消散），底部錨點貼地，仿萬花春泥
function drawShaolinWuXiangShield(ctx, vfxEntry, px, py, playerDrawH, t, dt, hasBell) {
  const baseSize = Math.max(164, playerDrawH * 1.85); // 放大至人物本體可完整覆蓋（R2:2 金鐘實體約 67% 畫布寬）
  let fx = state.slWuxiangFx;
  if (hasBell && (!fx || fx.mode === 'fade')) fx = state.slWuxiangFx = { mode: 'sustain', age: 0 };
  if (!fx) return;
  fx.age += dt;

  if (fx.mode === 'open') {
    const idx = Math.floor(fx.age / 0.12);
    if (idx <= 2) {
      drawVfxAtlasFrame(ctx, vfxEntry, 2, idx, px, py, baseSize, { alpha: 0.88, anchorY: 1.0 });
      return;
    }
    fx.mode = 'sustain'; fx.age = 0;
  }
  if (fx.mode === 'sustain') {
    if (!hasBell) { state.slWuxiangFx = { mode: 'fade', age: 0 }; return; }
    const col = (Math.floor(fx.age / 0.42) % 2 === 0) ? 2 : 3; // R2:2↔R2:3 約 420ms/格呼吸循環
    const breath = 1 + 0.025 * Math.sin(t * 3.0);
    drawVfxAtlasFrame(ctx, vfxEntry, 2, col, px, py, baseSize * breath, { alpha: 0.68, anchorY: 1.0 });
  } else if (fx.mode === 'fade') {
    if (fx.age >= 0.25) { state.slWuxiangFx = null; return; }
    drawVfxAtlasFrame(ctx, vfxEntry, 2, 4, px, py, baseSize * 1.04, { alpha: 0.8 * (1 - fx.age / 0.25), anchorY: 1.0 });
  }
}
