/* =========================================================================
 * 繪製模組：角色／特效預覽共用繪製（主遊戲戰鬥與 tools/ 精靈圖管理器共用）
 * 來源：js/stage-renderer.js 的 drawDebugLabel / drawAnchorCrosshair /
 *       resolveAnimSequence / drawCharacter，以及本檔的 renderSpritePreview
 *       （兩批來源皆為 index.html 內聯 script，已拆分完成）
 * 依賴：getRegistryEntry / getProcessedSpriteSource（js/sprite-engine.js）、
 *       ELEMENTS / SECTS（data/elements-sects.js；drawCharacter 只用 opt 傳入的顏色）、
 *       drawVfxAtlasFrame（js/vfx-renderer.js；僅 renderSpritePreview 的特效預覽分支使用）。
 *       renderSpritePreview 另讀取工具頁全域 spKey / spPreviewAnim / spPreviewRow /
 *       spPreviewStartTime（僅 tools/sprite-manager.js 會呼叫）。
 * 注意：本檔不取得任何戰鬥畫布，也不啟動主迴圈，工具頁可單獨載入。
 * ========================================================================= */

function drawDebugLabel(ctx, text, x, y) {
  ctx.save();
  ctx.font = 'bold 10px monospace';
  const tw = ctx.measureText(text).width + 6;
  ctx.fillStyle = 'rgba(0,0,0,0.78)';
  ctx.fillRect(x, y, tw, 13);
  ctx.fillStyle = '#fde047';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(text, x + 3, y + 1);
  ctx.restore();
}

function drawAnchorCrosshair(ctx) {
  ctx.save();
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-8, 0); ctx.lineTo(8, 0);
  ctx.moveTo(0, -8); ctx.lineTo(0, 8);
  ctx.stroke();
  ctx.restore();
}

function resolveAnimSequence(anim, rowLength) {
  if (rowLength <= 0) return [0];
  if (Array.isArray(anim.frames) && anim.frames.length) {
    const filtered = anim.frames.map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < rowLength);
    if (filtered.length) return filtered;
  }
  const start = Math.max(0, Math.min(rowLength - 1, anim.startCol || 0));
  const cnt = Math.max(1, Math.min(rowLength - start, anim.count || rowLength));
  const seq = [];
  for (let i = 0; i < cnt; i++) seq.push(start + i);
  return seq.length ? seq : [0];
}

function drawCharacter(ctx, x, y, scale, opt) {
  const entry = getRegistryEntry(opt.spriteKey), src = getProcessedSpriteSource(entry);
  ctx.save(); ctx.translate(x, y);
  if (src) {
    const animKey = opt.animState || 'idle';
    const anim = entry.animations?.[animKey] || entry.animations?.idle || { row: 0, startCol: 0, count: 1, fps: 6, loop: true };
    const fps = Math.max(0.5, anim.fps || 6);
    const elapsed = (opt.animElapsed !== undefined && opt.animElapsed !== null) ? opt.animElapsed : opt.time;
    const flipSign = (entry.flipX ^ opt.flipX) ? -1 : 1;
    const dh = 92 * scale * (entry.scale || 1);

    ctx.save();
    if (flipSign === -1) ctx.scale(-1, 1);
    if (opt.hurtFlash > 0) ctx.filter = `brightness(${(1 + 1.2 * Math.min(1, opt.hurtFlash)).toFixed(3)})`; // 白閃 2.2→1.0 隨衰減漸退，不硬切

    if (entry.customRows?.length) {
      const rowIdx = Math.max(0, Math.min(entry.customRows.length - 1, anim.row || 0));
      const rowFrames = entry.customRows[rowIdx] || [];
      if (rowFrames.length) {
        const seq = resolveAnimSequence(anim, rowFrames.length);
        const rawIdx = Math.floor(elapsed * fps);
        const seqIdx = (anim.loop === false) ? Math.min(seq.length - 1, Math.max(0, rawIdx)) : (rawIdx % seq.length);
        const colIdx = seq[seqIdx];
        const fr = rowFrames[colIdx];
        // 統一以 cellH 換算縮放比例，避免戰敗躺平（高度較矮）被異常拉大
        const cellH = entry.cellH || fr.h;
        const cellW = entry.cellW || fr.w;
        const unitScale = dh / cellH;
        const drawW = fr.w * unitScale;
        const drawH = fr.h * unitScale;
        // 錨點固定底部中心（anchorX=0.5, anchorY=1.0），貼齊地面基準線 y=0
        ctx.drawImage(src, fr.x, fr.y, fr.w, fr.h, -drawW / 2, -drawH, drawW, drawH);
        ctx.filter = 'none';
        if (entry.debugBox) {
          const uW = cellW * unitScale;
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = 'rgba(56,189,248,0.65)';
          ctx.lineWidth = 1;
          ctx.strokeRect(-uW / 2, -dh, uW, dh);
          ctx.restore();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-drawW / 2, -drawH, drawW, drawH);
        }
        ctx.restore();
        if (entry.debugBox) {
          drawDebugLabel(ctx, `R${rowIdx}:${colIdx}`, -drawW / 2, -drawH);
          drawAnchorCrosshair(ctx);
        }
        ctx.restore(); return;
      }
    }

    if (entry.customFrames?.length) {
      const frIdx = Math.floor(elapsed * fps) % entry.customFrames.length;
      const fr = entry.customFrames[frIdx];
      const dw = dh * (fr.w / fr.h);
      ctx.drawImage(src, fr.x, fr.y, fr.w, fr.h, -dw / 2, -dh, dw, dh);
      ctx.filter = 'none';
      if (entry.debugBox) { ctx.strokeStyle = '#ef4444'; ctx.strokeRect(-dw / 2, -dh, dw, dh); }
      ctx.restore();
      if (entry.debugBox) { drawDebugLabel(ctx, `F:${frIdx}`, -dw / 2, -dh); drawAnchorCrosshair(ctx); }
      ctx.restore(); return;
    }

    const cols = Math.max(1, entry.cols || 1), rows = Math.max(1, entry.rows || 1);
    const row = Math.min(rows - 1, anim.row || 0);
    const seq = resolveAnimSequence(anim, cols);
    const rawIdx = Math.floor(elapsed * fps);
    const seqIdx = (anim.loop === false) ? Math.min(seq.length - 1, Math.max(0, rawIdx)) : (rawIdx % seq.length);
    const col = seq[seqIdx];
    const fw = src.width / cols, fh = src.height / rows, dw = dh * (fw / fh);
    ctx.drawImage(src, col * fw, row * fh, fw, fh, -dw / 2, -dh, dw, dh);
    ctx.filter = 'none';
    if (entry.debugBox) { ctx.strokeStyle = '#ef4444'; ctx.strokeRect(-dw / 2, -dh, dw, dh); }
    ctx.restore();
    if (entry.debugBox) { drawDebugLabel(ctx, `R${row}:${col}`, -dw / 2, -dh); drawAnchorCrosshair(ctx); }
    ctx.restore(); return;
  }
  // 向量備援角色（圖片尚未載入或載入失敗時）
  ctx.scale(scale * (opt.flipX ? -1 : 1), scale);
  ctx.translate(0, Math.sin(opt.time * 3.1) * 3);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(0, 2, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = opt.hurtFlash > 0.1 ? '#fff' : opt.secondary;
  ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-13, -44); ctx.lineTo(13, -44); ctx.lineTo(22, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = opt.hurtFlash > 0.1 ? '#fff' : opt.primary;
  ctx.beginPath(); ctx.moveTo(-15, -22); ctx.lineTo(-11, -54); ctx.lineTo(11, -54); ctx.lineTo(16, -22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = opt.accent; ctx.fillRect(-14, -32, 28, 4.5);
  ctx.fillStyle = opt.hurtFlash > 0.1 ? '#fff' : '#f1d9c0'; ctx.beginPath(); ctx.arc(0, -64, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#181a22'; ctx.beginPath(); ctx.arc(0, -68, 11.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = opt.accent; ctx.lineWidth = opt.isBoss ? 4 : 2.8;
  ctx.beginPath(); ctx.moveTo(8, -26); ctx.lineTo(36, -68); ctx.stroke();
  ctx.restore();
}

/* 精靈圖管理器預覽（tools/sprite-manager.js 每幀呼叫；主遊戲不再呼叫）
 * 讀取工具頁全域：spKey（目前選取的 registry key）、spPreviewAnim（角色動畫）、
 * spPreviewRow（特效列）、spPreviewStartTime（秒）。 */
function renderSpritePreview(t) {
  const cv = document.getElementById('sp-preview-canvas'); if (!cv) return;
  const ctx = cv.getContext('2d'), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  ctx.clearRect(0, 0, w, h);
  const e = getRegistryEntry(spKey);
  const elapsed = Math.max(0, t - spPreviewStartTime);
  // VFX 圖集預覽：顯示選取列逐格播放與紅框編號
  if (e && e.sliceMode === 'vfx' && e.customRows?.length && getProcessedSpriteSource(e)) {
    const ri = Math.max(0, Math.min(e.customRows.length - 1, spPreviewRow));
    const rowLen = e.customRows[ri].length;
    const ci = Math.floor(elapsed * 4.5) % rowLen;
    if (((e === VFX_REGISTRY.wanhuaVfx || e === VFX_REGISTRY.tianceVfx) && ri === 2) || (e === VFX_REGISTRY.qixiuVfx && ri === 3) || (e === VFX_REGISTRY.shaolinVfx && (ri === 1 || ri === 2))) {
      ctx.strokeStyle = 'rgba(212,175,55,0.35)';
      ctx.beginPath(); ctx.moveTo(16, h * 0.85); ctx.lineTo(w - 16, h * 0.85); ctx.stroke();
      drawVfxAtlasFrame(ctx, e, ri, ci, w / 2, h * 0.85, Math.min(w, h) * 0.72, { anchorY: 1.0 });
    } else {
      drawVfxAtlasFrame(ctx, e, ri, ci, w / 2, h / 2, Math.min(w, h) * 0.72);
    }
    return;
  }
  // 角色預覽：畫出底部基準線方便確認腳底不飄移
  ctx.strokeStyle = 'rgba(212,175,55,0.35)';
  ctx.beginPath(); ctx.moveTo(16, h * 0.85); ctx.lineTo(w - 16, h * 0.85); ctx.stroke();
  const s = SECTS.find(x => x.spriteKey === spKey);
  drawCharacter(ctx, w / 2, h * 0.85, 1.15, {
    spriteKey: spKey, primary: s?.primaryColor || '#ef4444', secondary: s?.secondaryColor || '#1e222a', accent: s?.accentColor || '#f5d76e',
    animState: spPreviewAnim, animElapsed: elapsed, time: t
  });
}
