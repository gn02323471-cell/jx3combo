/* =========================================================================
 * 繪製模組：門派特效序列與狀態盾層繪製
 * 來源：index.html 內聯 script（已拆分）
 * 依賴：全域 state、ELEMENTS（來自 data/elements-sects.js）、
 *       getNormalizedVfxFrame / hasTianceVfx / hasQixiuVfx / hasShaolinVfx（來自 js/sprite-engine.js）、
 *       drawAnchorCrosshair（來自 js/sprite-preview.js）、playHitSound（來自 js/audio.js）、
 *       sleep（來自 index.html 內聯 script）
 * ========================================================================= */

function spawnFloatText(x, y, text, color, size = 19, cls = null) {
  const layer = document.getElementById('float-layer'), div = document.createElement('div');
  div.className = cls ? `dmg-float ${cls}` : 'dmg-float'; div.style.left = `${x}px`; div.style.top = `${y}px`;
  div.style.color = color; div.style.fontSize = `${size}px`; div.textContent = text;
  layer.appendChild(div); setTimeout(() => div.remove(), cls === 'soft' ? 1180 : 1080);
}

function spawnVfx(element, x, y, scale = 1) {
  const info = ELEMENTS[element] || ELEMENTS.metal;
  state.vfxList.push({ x, y, color: info.color, light: info.light, age: 0, maxAge: 0.42, scale });
}

/* 五行普攻命中特效（sect/attack.png）：依玩家屬行取 R0 金 / R1 木 / R2 水 / R3 火 / R4 土，
 * 每列 4 格依序播放（每格 85ms、相鄰微重疊）；原影格動向為右→左，一律 scaleX:-1 鏡像成左→右命中。
 * 素材未載入時退回通用元素圓環。 */
function spawnElementAttackVfx(element, x, y, size = 112) {
  const entry = hasElementAttackVfx();
  if (!entry) { spawnVfx(element, x, y); return; }
  const row = (typeof ELEMENT_VFX_ROW !== 'undefined' ? ELEMENT_VFX_ROW[element] : null) ?? 0;
  const count = Math.max(1, entry.customRows[row]?.length || 4);
  const seq = [];
  for (let i = 0; i < count; i++) {
    seq.push({
      at: i * 85, dur: 95, row, col: i, x, y,
      size: size + i * 10, alpha: 1, scaleX: -1,
      scaleFrom: 0.92, scaleTo: 1.05, fadeOut: i === count - 1
    });
  }
  pushFxScript(state.attackFxList, seq);
}

/* 通用特效序列排程器（資料驅動）：script 為時間軸清單 [{ at, dur, row, col, ...影格選項 }]
 * at = 相對序列起點的延遲毫秒，dur = 該影格顯示毫秒。
 * 全部影格一次推入（age 為負值＝尚未開始，由各門派 FxList 主迴圈遞增觸發），
 * 播放節奏由 RAF 畫面時間驅動、不受 setTimeout 漂移影響；函式內只剩少量 await 等 impact／收尾。
 * ★ 之後為特效圖集增減影格或改速率，只需調整各 play*Vfx 頂部的 SEQ 表。 */
function pushFxScript(fxList, script) {
  for (const s of script) {
    fxList.push({
      type: s.type || 'frame', row: s.row, col: s.col,
      x: s.x, y: s.y, size: s.size,
      x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1, arc: s.arc, flipSegs: s.flipSegs,
      age: -(s.at || 0) / 1000, maxAge: s.dur / 1000,
      alpha: s.alpha, scaleFrom: s.scaleFrom, scaleTo: s.scaleTo,
      fadeOut: !!s.fadeOut, anchorY: s.anchorY, scaleX: s.scaleX
    });
  }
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
// 時間軸（毫秒）：impact（傷害落地）＝proj 抵達瞬間 390ms
async function playChunyangTaijiWujiVfx(w, h, onImpact) {
  const px = w * 0.25 + 28, py = h * 0.9 - 44;
  const tx = w * 0.73, ty = h * 0.9 - 44;

  pushFxScript(state.cyFxList, [
    { at: 0,   dur: 110, row: 2, col: 0, x: px, y: py, size: 84, alpha: 0.95 },
    { at: 80,  dur: 100, row: 2, col: 1, x: px + 8, y: py, size: 92, alpha: 0.95 },
    // 發射 R2:2（橫向朝右，不翻轉），240ms 線性補間飛至目標敵人
    { at: 150, dur: 240, type: 'proj', row: 2, col: 2, x0: px, y0: py, x1: tx, y1: ty, size: 118 }
  ]);

  // 抵達敵人瞬間觸發傷害與命中三段爆光
  await sleep(390);
  if (typeof onImpact === 'function') onImpact();
  pushFxScript(state.cyFxList, [
    { at: 0,   dur: 90,  row: 2, col: 3, x: tx, y: ty, size: 116, alpha: 1 },
    { at: 70,  dur: 110, row: 2, col: 4, x: tx, y: ty, size: 126, alpha: 1 },
    { at: 150, dur: 140, row: 2, col: 5, x: tx, y: ty, size: 132, alpha: 0.95, scaleFrom: 0.95, scaleTo: 1.18, fadeOut: true }
  ]);
  await sleep(250);
}

// 兩儀化形（Row 3）：依消耗氣量 N（3~5）連續斬擊 R3:0~3 + 誇張終結 R3:4（震屏＋傷害）+ 煙塵 R3:5
// 連續斬擊手感：每刀間隔 170ms、顯示 150ms（相鄰不重疊、一刀一刀交代清楚）；
// 固定四方位走位（左上→右中→左下→右上）取代隨機飄移，尺寸逐刀遞增營造越斬越重；
// 每刀同步打擊音效與目標敵人 hurtFlash，終結格落地才結算單次傷害（數值公式不變）。
const LIANGYI = {
  gap: 170, dur: 150,          // 連斬間隔／單刀顯示（ms）
  finDur: 200,                 // 終結 R3:4 顯示（ms）
  dustAt: 190, dustDur: 200,   // 煙塵 R3:5 起點／顯示（ms，相對終結）
  slots: [                     // 連斬固定走位（固定落點才看得出「連段」而不是噪點）
    { ox: -20, oy: -26, size: 106 },  // 第1刀 左上
    { ox:  22, oy:  -8, size: 118 },  // 第2刀 右中
    { ox: -14, oy:  16, size: 126 },  // 第3刀 左下
    { ox:  20, oy: -30, size: 134 }   // 第4刀 右上（蓄勢）
  ]
};
function liangYiPreCount(n) { return Math.max(0, Math.min(4, Math.max(1, Math.min(5, Number(n) || 3)) - 1)); }
// 整段連斬總長（ms）：供呼叫端把人物 skill 動畫凍結覆蓋連斬、終結落地才收式
function liangYiChainMs(n) { return liangYiPreCount(n) * LIANGYI.gap + Math.max(LIANGYI.finDur, LIANGYI.dustAt + LIANGYI.dustDur); }
function liangYiFlashTarget(power) {
  const e = state.enemies[state.targetEnemyIndex];
  if (e && e.alive) { e.hurtFlash = power; e.knockback = Math.max(e.knockback || 0, power * 0.4); } // 假命中小幅擊退脈衝：只位移，不跳數字不震屏；終結結算仍由 dealDamageToEnemy 設滿
}
async function playChunyangLiangYiVfx(n, w, h, onFinisherHit) {
  const tx = w * 0.73, ty = h * 0.9 - 46;
  const clampedN = Math.max(1, Math.min(5, Number(n) || 3));
  // 3氣: R3:0,1 -> 4 -> 5 | 4氣: R3:0,1,2 -> 4 -> 5 | 5氣: R3:0,1,2,3 -> 4 -> 5 | 1~2氣: R3:0..(n-2) -> 4 -> 5
  const preCount = liangYiPreCount(clampedN);

  // 連斬影格一次排程（時間軸驅動），音效＋敵人受擊閃跟隨各刀起點
  const preSeq = [];
  for (let i = 0; i < preCount; i++) {
    const slot = LIANGYI.slots[i];
    preSeq.push({
      at: i * LIANGYI.gap, dur: LIANGYI.dur, row: 3, col: i,
      x: tx + slot.ox, y: ty + slot.oy, size: slot.size, alpha: 1,
      scaleFrom: 0.9, scaleTo: 1.06, fadeOut: true
    });
    setTimeout(() => { playHitSound(false); liangYiFlashTarget(0.55); }, i * LIANGYI.gap);
  }
  pushFxScript(state.cyFxList, preSeq);

  // 誇張終結技 R3:4 + 短暫震屏 + 實際單次結算傷害
  const finAt = preCount * LIANGYI.gap;
  await sleep(finAt);
  const finScale = clampedN >= 5 ? 1.35 : 1.28; // 震屏改由 dealDamageToEnemy 結算時依 HIT_FEEDBACK 閾值判定
  liangYiFlashTarget(1.0);
  if (typeof onFinisherHit === 'function') onFinisherHit();
  pushFxScript(state.cyFxList, [
    { at: 0, dur: LIANGYI.finDur, row: 3, col: 4, x: tx, y: ty, size: 132 * finScale, alpha: 1, scaleFrom: 0.85, scaleTo: 1.06 },
    // 煙塵消散 R3:5
    { at: LIANGYI.dustAt, dur: LIANGYI.dustDur, row: 3, col: 5, x: tx, y: ty, size: 146, alpha: 0.92, scaleFrom: 0.95, scaleTo: 1.22, fadeOut: true }
  ]);
  await sleep(Math.max(LIANGYI.finDur, LIANGYI.dustAt + LIANGYI.dustDur));
}

// 繪製純陽【鎮山河】（腳下圖層：落劍 R1:0 -> 插地 R1:1 -> 漣漪 R1:2 -> 雲霧循環 R5:0~3 -> 三檔強度太極陣 R1:3/4/5）
// 對齊與播放規格（CHANGELOG 第 9 版）：全函式唯一地面錨點 (px, py-4)，除 R1:0 下落外零位移；
// 陣面三格 rect 已統一 315×248、共用 CHUNYANG_ARRAY_ALIGN 統一倍率（size 130.6 全同），零呼吸；
// 常駐以 fx.age 相位連續補間 R1:4->5->4->3->4（每段 SEG 秒全程交叉淡化，不再持格硬切、消除 PPT 感）；
// 交叉淡入以 'lighter' 疊加（source-over 會在重疊處造成亮度凹陷與脹縮感）。
function drawChunyangZhenShanHeGround(ctx, vfxEntry, px, py, t, dt, invincibleActive) {
  const A_IN = 0.82, SEG = 0.9, AF = 0.80;   // 陣面固定亮度（零呼吸）/ 常駐每段強度補間秒數（循環 4×SEG=3.6s）/ 觸發脈衝總長
  const sstep = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  let fx = state.cyZhenShanHe;
  if (!fx && invincibleActive) { fx = state.cyZhenShanHe = { age: AF, active: true }; }
  if (!fx) return;
  // 無敵結束後淡出 0.20s 再清除；淡出與清除對齊同一時間軸（fade 歸零當刻清除；age 遠大於此值時仍立即清除）
  if (!invincibleActive && fx.age > AF + 0.20) { state.cyZhenShanHe = null; return; }
  fx.age += dt;
  const a = fx.age;

  // 1. 落劍進場階段（0 ~ 0.44s）：統一 size 118、底緣錨定腳下；只有 R1:0 破例保留下落（ease-out，只動 Y、size 恆定）
  if (a < 0.18) {
    const g = CHUNYANG_BURST_ANCHOR[0];
    const pr = Math.min(1, a / 0.18), e = 1 - Math.pow(1 - pr, 3);
    drawVfxAtlasFrame(ctx, vfxEntry, 1, 0, px, py + g.dy - (1 - e) * g.fall, g.size, { alpha: 0.96 });
  } else if (a < 0.30) {
    const g = CHUNYANG_BURST_ANCHOR[1];
    drawVfxAtlasFrame(ctx, vfxEntry, 1, 1, px, py + g.dy, g.size, { alpha: 0.96 });
  } else if (a < 0.44) {
    const g = CHUNYANG_BURST_ANCHOR[2];
    drawVfxAtlasFrame(ctx, vfxEntry, 1, 2, px, py + g.dy, g.size, { alpha: 0.92 });
  }

  // 2. 腳下透視太極陣＋雲霧環繞
  if (invincibleActive || a >= 0.26) {
    const fade = invincibleActive ? 1 : Math.min(1, Math.max(0, 1 - (a - AF) / 0.20));
    // 存在第 6 列（雲霧）＝新版素材
    const newArt = (vfxEntry.customRows?.length || 0) >= 6;

    // 雲霧循環（R5:0~3 底部錨點貼腳底，~2.2fps 慢速上升；直繪不經透視壓扁，繪於陣面之下；α 固定、不呼吸）
    // 每格末 35% 與下一格 smoothstep 交叉淡化（四雲形狀互異、不宜全程雙曝，只在換格前後銜接）
    if (newArt) {
      const cf = t * 2.2, cmi = ((Math.floor(cf) % 4) + 4) % 4, cfr = cf - Math.floor(cf);
      const cp = cfr > 0.65 ? sstep((cfr - 0.65) / 0.35) : 0;
      drawVfxAtlasFrame(ctx, vfxEntry, 5, cmi, px, py + 6, 100, { alpha: 0.30 * fade * (1 - cp) });
      if (cp > 0.001) drawVfxAtlasFrame(ctx, vfxEntry, 5, (cmi + 1) % 4, px, py + 6, 100, { alpha: 0.30 * fade * cp });
    }

    ctx.save();
    ctx.translate(px, py - 4);
    ctx.scale(1, 0.52);
    ctx.globalCompositeOperation = 'lighter';
    const draw = (col, mul) => {
      const g = CHUNYANG_ARRAY_ALIGN[col];
      drawVfxAtlasFrame(ctx, vfxEntry, 1, col, g.dx, g.dy, g.size, { alpha: A_IN * fade * mul });
    };
    if (!newArt) {
      // 舊版素材：R1:4/5 內嵌直視八卦陣圓會造成跳動，僅 R1:3 單格靜置（固定亮度、不呼吸、不循環）
      draw(3, 1);
    } else if (a < AF) {
      // 觸發強度脈衝：R1:3 基線 -> 0.16s 起 smoothstep 淡入 R1:5 爆發 -> 0.60s 起收到 R1:4 -> 接入常駐循環
      if (a < 0.16) draw(3, 1);
      else if (a < 0.42) { const p = sstep((a - 0.16) / 0.26); draw(3, 1 - p); draw(5, p); }
      else if (a < 0.60) draw(5, 1);
      else { const p = sstep((a - 0.60) / 0.20); draw(5, 1 - p); draw(4, p); }
    } else {
      // 常駐循環：三格同一圖案的三檔強度，沿 4->5->4->3->4 乒乓序列全程連續補間（每段 SEG 秒 smoothstep 交叉淡化；
      // 不持格、不硬切，亮度起伏是使用者拍板接受的強度脈動，連續化後不再有階梯感）。相位由 fx.age 驅動：
      // 常駐起點（age=AF）恰純 R1:4，與進場收尾同格，無銜接跳位。
      const SEQ = [4, 5, 4, 3];
      const u = ((a - AF) / SEG) % 4;
      const idx = Math.floor(u) % 4;
      const p = sstep(u - Math.floor(u));
      draw(SEQ[idx], 1 - p);
      if (p > 0.001) draw(SEQ[(idx + 1) % 4], p);
    }
    ctx.restore();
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
// 時間軸（毫秒）：impact（傷害落地）＝第二段飛行抵達 310ms
// 點穴脈衝（Row 1）獨立排程：impact＋290ms＝全場 600ms 起播（＝人物 skill 動畫結束點），90ms/格、末格 970ms 收尾
async function playWanhuaYangMingVfx(w, h, showAcupoint, onImpact) {
  const px = w * 0.25 + 42, py = h * 0.9 - 48;
  const tx = w * 0.73, ty = h * 0.9 - 45;
  const mx = px + (tx - px) * 0.45, my = py + (ty - py) * 0.45;

  pushFxScript(state.whFxList, [
    { at: 0,   dur: 110, row: 0, col: 0, x: px, y: py, size: 102, alpha: 0.98 },
    { at: 80,  dur: 100, type: 'proj', row: 0, col: 1, x0: px, y0: py, x1: mx, y1: my, size: 112 },
    { at: 170, dur: 140, type: 'proj', row: 0, col: 2, x0: mx, y0: my, x1: tx, y1: ty, size: 118 }
  ]);

  await sleep(310);
  if (typeof onImpact === 'function') onImpact();
  const tail = [{ at: 0, dur: 100, row: 0, col: 3, x: tx, y: ty, size: 122, alpha: 1 }];
  tail.push({ at: 95, dur: 140, row: 0, col: 4, x: tx, y: ty, size: 126, alpha: 0.9, scaleFrom: 0.98, scaleTo: 1.12, fadeOut: true });
  pushFxScript(state.whFxList, tail);

  if (showAcupoint) {
    const pulse = [];
    for (let c = 0; c < 4; c++) {
      pulse.push({ at: 290 + c * 90, dur: 100, row: 1, col: c, x: tx, y: ty, size: 110, alpha: c === 3 ? 0.85 : 0.96, fadeOut: c === 3 });
    }
    pushFxScript(state.whFxList, pulse);
  }
  await sleep(680); // 665＝末格名義收尾（970ms）＋RAF 排程誤差，多留 15ms 確保返回時 whFxList 已清空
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

// 七秀【劍舞迴避陣】（Row 0 常駐）：比照純陽鎮山河的 buff 維持特效，以 state.qxJianwuFx.age 驅動相位——
// 展開（0~0.36s）R0:0->1->2 逐格放大；維持（age>=0.36s）自 R0:2 起依序循環，每格 0.5s、末 35% 與下一格 smoothstep 交叉淡化；
// 結束（jianwu 歸零）沿同一相位 0.25s 淡出後清除。繪於人物上層（人物之後），全域透明係數 QX_JWU_ALPHA=0.75 讓蝴蝶可透出人物；
// 位置不變，依每格正規化畫布內容底緣貼地（非畫布底緣）。
const QX_JWU_ALPHA = 0.75; // 七秀劍舞迴避陣（人物上層）全域透明係數：0.92 維持 ×0.75 ≈ 0.69
function drawQixiuJianWuGround(ctx, vfxEntry, px, py, playerDrawH, t, dt, active) {
  const count = vfxEntry.customRows?.[0]?.length || 0;
  if (!count) return;
  const size = Math.max(132, playerDrawH * 1.65);
  let fx = state.qxJianwuFx;
  if (active && !fx) fx = state.qxJianwuFx = { age: 0, fadeAge: null };
  if (!fx) return;
  fx.age += dt;
  let alphaMul = 1;
  if (active) {
    fx.fadeAge = null;
  } else {
    if (fx.fadeAge === null) fx.fadeAge = 0; else fx.fadeAge += dt;
    alphaMul = Math.max(0, 1 - fx.fadeAge / 0.25);
    if (alphaMul <= 0) { state.qxJianwuFx = null; return; }
  }
  const sstep = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const drawFrame = (col, alpha, scaleMul = 1) => {
    const meta = getNormalizedVfxFrame(vfxEntry, 0, col);
    if (!meta) return;
    const drawSize = size * scaleMul;
    const dh = drawSize * (meta.h / meta.w);
    // R0 內容在正方形畫布中垂直置中，直接以畫布底緣錨定會使可見陣法底緣懸空（留白達畫布高約 14~20%）；
    // 改以內容底緣 (dy + fr.h) 對齊腳底：錨點下移畫布底部留白高度。
    const bottomPad = dh * (1 - (meta.dy + meta.fr.h) / meta.h);
    drawVfxAtlasFrame(ctx, vfxEntry, 0, col, px, py + 3 + bottomPad, drawSize, { alpha: alpha * alphaMul * QX_JWU_ALPHA, anchorY: 1.0 });
  };
  const OPEN = 0.36;
  if (fx.age < OPEN) {
    const idx = Math.min(count - 1, Math.floor(fx.age / 0.12));
    drawFrame(idx, 0.55 + idx * 0.15, 0.94 + idx * 0.03);
    return;
  }
  const slotDur = 0.5;
  const u = ((fx.age - OPEN) / slotDur) % count;
  const base = Math.floor(u);
  const idx = (2 + base) % count;
  const fr = u - base;
  const cp = fr > 0.65 ? sstep((fr - 0.65) / 0.35) : 0;
  drawFrame(idx, 0.92 * (1 - cp));
  if (cp > 0.001) drawFrame((idx + 1) % count, 0.92 * cp);
}

// 七秀江海追擊斬擊（Row 4）：比照純陽兩儀化形的連斬呈現——固定四方位走位、尺寸逐刀遞增、
// 每刀五格播完才下一刀（相鄰不重疊）、傷害在峰值格（R4:2）落地。
// 時間軸：每格 49ms、每刀間隔 266ms（245ms 動畫 + 21ms 緩衝），峰值落在每刀起手後 98ms。
const JIANGHAI_SLASH = {
  frameDur: 49,
  gap: 266,
  peakAt: 98,
  slots: [
    { ox: -20, oy: -26, size: 112, flipX: false }, // 第1刀 左上（左→右）
    { ox:  22, oy:  -8, size: 122, flipX: true  }, // 第2刀 右中（右→左）
    { ox: -14, oy:  16, size: 132, flipX: false }, // 第3刀 左下（左→右）
    { ox:  20, oy: -30, size: 142, flipX: true  }  // 第4刀 右上（右→左）
  ],
  scales: [[0.92, 0.98], [0.98, 1.04], [1.04, 1.08], [1.08, 1.04], [1.04, 0.96]],
  alphas: [0.9, 0.98, 1.0, 0.96, 0.82]
};
function jiangHaiSlashMs(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  return n ? (n - 1) * JIANGHAI_SLASH.gap + JIANGHAI_SLASH.frameDur * 5 : 0;
}
async function playQixiuJiangHaiChaseVfx(count, w, h, onHit) {
  const tx = w * 0.73, ty = h * 0.9 - 46;
  const total = Math.max(0, Math.floor(Number(count) || 0));
  for (let k = 0; k < total; k++) {
    const slot = JIANGHAI_SLASH.slots[k % JIANGHAI_SLASH.slots.length];
    const script = [];
    for (let c = 0; c < 5; c++) {
      script.push({
        at: c * JIANGHAI_SLASH.frameDur, dur: JIANGHAI_SLASH.frameDur,
        row: 4, col: c, x: tx + slot.ox, y: ty + slot.oy, size: slot.size,
        alpha: JIANGHAI_SLASH.alphas[c], scaleX: slot.flipX ? -1 : 1,
        scaleFrom: JIANGHAI_SLASH.scales[c][0], scaleTo: JIANGHAI_SLASH.scales[c][1],
        fadeOut: c === 4
      });
    }
    pushFxScript(state.qxFxList, script);
    await sleep(JIANGHAI_SLASH.peakAt);
    if (typeof onHit === 'function' && onHit(k) === false) return;
    await sleep(JIANGHAI_SLASH.gap - JIANGHAI_SLASH.peakAt);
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

// 少林【韋陀獻杵】（Row 0）：R0:0 自人物前方擲出（飛行中左右翻面 3 段）→ 抵達全列統一點後 R0:1 大弧斬（衝擊幀結算傷害）→ 星爆 → 地面氣浪環 → 餘煙；命中後目標仍存活且 50% 擲骰成功才播降魔（Row 3）
// 時間軸（毫秒，隨 flight／d 自動推導）：R0:0 飛行 0~flight → R0:1 flight~flight+d → impact＝flight+d+20 → R0:2/3/4 impact~impact+3d → R3 起播＝impact+3d
async function playShaolinWeiTuoVfx(w, h, onImpact) {
  const S = 1.10, flight = 240, d = Math.round(120 * S); // 影格基準 120ms × 放慢 10%（d＝132ms）
  const tx = w * 0.73, ty = h * 0.9 - 42; // 全列統一點＝Row 0 標準落點（敵人腳下）
  const launchX = w * 0.25 + 56; // 擲出起點＝人物前方（含 lunge 前傾 44px 快照）
  pushFxScript(state.slFxList, [
    { at: 0, dur: flight, type: 'proj', row: 0, col: 0, x0: launchX, y0: ty, x1: tx, y1: ty, size: 118, alpha: 0.98, anchorY: 0.5, arc: 16, flipSegs: 3, scaleFrom: 0.94, scaleTo: 1 },
    { at: flight, dur: d, row: 0, col: 1, x: tx, y: ty, size: 128, alpha: 1, anchorY: 0.5 }
  ]);
  const impactAt = flight + d + 20; // 飛行 flight ＋ 衝擊幀 d ＋ 20ms 緩衝
  await sleep(impactAt);
  let appliedDown = false;
  if (typeof onImpact === 'function') appliedDown = !!onImpact();
  pushFxScript(state.slFxList, [
    { at: 0,   dur: d, row: 0, col: 2, x: tx, y: ty, size: 132, alpha: 1, anchorY: 0.5 },
    { at: d,   dur: d, row: 0, col: 3, x: tx, y: ty + 18, size: 124, alpha: 0.95, anchorY: 0.5 },
    { at: d*2, dur: d, row: 0, col: 4, x: tx, y: ty, size: 118, alpha: 0.9, fadeOut: true, anchorY: 0.5 }
  ]);
  // 降魔 Row 3：延後起播以避免蓋住 R0 爆發尾格（R0 收尾＝impactAt＋3d，起播點與收尾同點）
  if (appliedDown) spawnShaolinSeqVfx(3, tx, ty - 28, 98, 10, { delay: (d * 3) / 1000 });
  await sleep(d * 3);
}

// 少林【摩訶無量】（Row 1）：t=0 頭頂法輪 R1:0（py−130，300ms 後擴散淡出）→ 330~510ms 佛掌 R1:1 自頭頂斜線俯衝至目標身上（衝擊時結算）→ 目標腳底 R1:2→3→4→5 光柱/金蓮（底部錨點）
// 時間軸（毫秒）：impact（人物重踏前刺 R2:4 落地爆發）＝ 510ms
async function playShaolinMoHeVfx(w, h, onImpact) {
  const px = w * 0.25, py = h * 0.9;
  const tx = w * 0.73, ty = h * 0.9;
  pushFxScript(state.slFxList, [
    { at: 0,   dur: 300, row: 1, col: 0, x: px, y: py - 130, size: 112, alpha: 0.95, anchorY: 0.5 },
    { at: 300, dur: 90,  row: 1, col: 0, x: px, y: py - 130, size: 112, alpha: 0.9, anchorY: 0.5, scaleTo: 1.12, fadeOut: true },
    { at: 330, dur: 180, type: 'proj', row: 1, col: 1, x0: px + 8, y0: py - 128, x1: tx - 10, y1: ty - 50, size: 122, anchorY: 0.5, scaleFrom: 0.9, scaleTo: 1.15 }
  ]);
  await sleep(510);
  if (typeof onImpact === 'function') onImpact(); // 震屏改由 dealDamageToEnemy 結算時依 HIT_FEEDBACK 閾值判定
  pushFxScript(state.slFxList, [
    { at: 0,   dur: 140, row: 1, col: 2, x: tx, y: ty, size: 152, alpha: 1, anchorY: 1.0 },
    { at: 110, dur: 120, row: 1, col: 3, x: tx, y: ty, size: 148, alpha: 1, anchorY: 1.0 },
    { at: 220, dur: 120, row: 1, col: 4, x: tx, y: ty, size: 138, alpha: 0.96, anchorY: 1.0 },
    { at: 330, dur: 130, row: 1, col: 5, x: tx, y: ty, size: 132, alpha: 0.9, fadeOut: true, anchorY: 1.0 }
  ]);
  await sleep(440);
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
