/* =========================================================================
 * 繪製模組：畫布、角色與主迴圈
 * 來源：index.html 內聯 script 第 13 節（已拆分）
 * 依賴：全域 state、ELEMENTS（來自 data/elements-sects.js）、
 *       getRegistryEntry / getProcessedSpriteSource / has*Vfx（來自 js/sprite-engine.js）、
 *       drawVfxAtlasFrame / drawChunyangZhenShanHeGround / drawChunyangShengTaiJiShield /
 *       drawWanhuaChunniShield / drawShaolinWuXiangShield / drawQixiuJianWuGround（來自 js/vfx-renderer.js）、
 *       MELEE_DASH / COLS / ROWS（來自 js/game-state.js）、
 *       selectEnemyTarget（來自 js/hud.js）、
 *       battleCanvas / vfxCanvas（本檔頂層）、boardCanvas /
 *       finishDrag / updateTimerHud / sleep（來自 index.html 內聯 script）、
 *       drawCharacter / drawDebugLabel / drawAnchorCrosshair / resolveAnimSequence（來自 js/sprite-preview.js）
 * ========================================================================= */

const battleCanvas = document.getElementById('battle-canvas'), battleCtx = battleCanvas.getContext('2d');
const vfxCanvas = document.getElementById('vfx-canvas'), vfxCtx = vfxCanvas.getContext('2d');

function resizeCanvasToParent(cv) {
  if (!cv?.parentElement) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.parentElement.clientWidth, h = cv.parentElement.clientHeight;
  if (w > 0 && h > 0) { cv.width = Math.floor(w * dpr); cv.height = Math.floor(h * dpr); cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); }
}
function resizeAllCanvases() { resizeCanvasToParent(battleCanvas); resizeCanvasToParent(vfxCanvas); resizeCanvasToParent(boardCanvas); }
window.addEventListener('resize', resizeAllCanvases);

battleCanvas.addEventListener('click', ev => {
  if (state.screen !== 'battle') return;
  const rect = battleCanvas.getBoundingClientRect(), x = ev.clientX - rect.left, y = ev.clientY - rect.top;
  for (const box of state.enemyHitBoxes) if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) { selectEnemyTarget(box.index); return; }
});

/* 玩家舞台座席（所有玩家相關繪製唯一取位入口）：home(0.25w) ＋ lunge 前傾 − evadeShift 後撤
 * ＋ 普攻跳近身相位（p.dash.t0 驅動 MELEE_DASH 時間軸：outMs 弧線躍至敵前 → holdMs 接戰停留 → backMs 弧線跳回）。
 * 腳下鎮山河／生太極／春泥／金鐘／劍舞陣與 trackPlayer 特效全走同一函式，跳走時不會脫節留原地。 */
function getPlayerStagePos(p, w, h) {
  let x = w * 0.25 + (p.lunge || 0) * 44 - (p.evadeShift || 0) * 26, y = h * 0.9;
  if (p.dash && typeof MELEE_DASH !== 'undefined') {
    const D = MELEE_DASH, el = performance.now() - p.dash.t0;
    const span = (w * 0.72 - D.standGap) - w * 0.25;
    if (el < D.outMs) {
      const k = el / D.outMs;
      x += span * (1 - (1 - k) * (1 - k));
      y -= D.arc * Math.sin(Math.PI * k);
    } else if (el < D.outMs + D.holdMs) {
      x += span;
    } else if (el < D.outMs + D.holdMs + D.backMs) {
      const k = (el - D.outMs - D.holdMs) / D.backMs;
      x += span * (1 - k * k);
      y -= D.arcBack * Math.sin(Math.PI * k);
    }
  }
  return { x, y };
}

/* 敵人舞台座席（主目標／後排繪製、點擊判定盒、傷害浮字與點穴燈號暈星唯一取位入口，仿 getPlayerStagePos）：
 * 主目標 home(0.73w) − lunge 前傾 ＋ knockback 後退；後排 home(0.56w ＋ 後排佇列序×58) ＋ knockback×後排縮放。
 * Boss 擊退另乘 bossKnockbackScale；y 為腳底錨點，x 含擊退位移故判定盒與浮字自動跟隨。 */
function getEnemyStagePos(idx, w, h) {
  const e = state.enemies[idx];
  if (!e) return { x: w * 0.73, y: h * 0.9 };
  const kb = (e.knockback || 0) * HIT_FEEDBACK.knockbackPx * (e.isBoss ? HIT_FEEDBACK.bossKnockbackScale : 1);
  if (idx === state.targetEnemyIndex) return { x: w * 0.73 - (e.lunge || 0) * 44 + kb, y: h * 0.9 };
  const slot = state.enemies.filter((x, j) => x.alive && j !== state.targetEnemyIndex && j < idx).length;
  return { x: w * 0.56 + slot * 58 + kb * HIT_FEEDBACK.standbyKnockbackScale, y: h * 0.74 };
}

function drawTaijiAura(ctx, x, y, t) {
  ctx.save(); ctx.translate(x, y - 4); ctx.scale(1, 0.34); ctx.rotate(t * 0.9);
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(245, 215, 110, 0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.save(); ctx.rotate((i * Math.PI) / 4);
    ctx.fillStyle = 'rgba(245, 215, 110, 0.78)'; ctx.fillRect(-5, -48, 10, 2.5);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(45,212,191,0.16)';
  ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBg(ctx, w, h, theme) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  if (theme === 'bamboo') { g.addColorStop(0, '#101d24'); g.addColorStop(0.6, '#1a2f36'); g.addColorStop(1, '#0c1418'); }
  else if (theme === 'forge') { g.addColorStop(0, '#211512'); g.addColorStop(0.6, '#331f17'); g.addColorStop(1, '#120c0a'); }
  else { g.addColorStop(0, '#141821'); g.addColorStop(0.6, '#212733'); g.addColorStop(1, '#0e1116'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(235,220,185,0.14)'; ctx.beginPath(); ctx.arc(w * 0.5, h * 0.3, Math.min(w, h) * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(8,10,14,0.6)'; ctx.fillRect(0, h * 0.78, w, h * 0.22);
  ctx.strokeStyle = 'rgba(212,175,55,0.35)'; ctx.beginPath(); ctx.moveTo(0, h * 0.78); ctx.lineTo(w, h * 0.78); ctx.stroke();
}

let lastTime = performance.now();
function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000); lastTime = now; const t = now / 1000;

  if (state.screen === 'battle' && state.phase === 'dragging' && state.moveTimerStarted) {
    const nowMs = performance.now();
    const remaining = (state.moveDeadlineMs - nowMs) / 1000;
    state.moveTimeLeft = Math.max(0, Math.min(state.moveTimeLimit, remaining));
    updateTimerHud();
    if (nowMs >= state.moveDeadlineMs) {
      state.moveTimeLeft = 0;
      updateTimerHud();
      finishDrag();
    }
  }

  if (state.screen === 'battle') {
    const w = battleCanvas.clientWidth, h = battleCanvas.clientHeight;
    if (w && h) {
      drawBg(battleCtx, w, h, state.currentDungeon?.bgTheme || 'courtyard');
      const p = state.player;
      p.hurtFlash = Math.max(0, p.hurtFlash - dt * 3.5);
      // 位移衰減由線性改指數＋門檻吸附：衝出速度快、落地速度趨近 0，不再硬停拖尾
      p.lunge = p.lunge > 0.05 ? p.lunge * Math.exp(-13 * dt) : 0;
      p.evadeShift = p.evadeShift > 0.05 ? p.evadeShift * Math.exp(-11 * dt) : 0;
      p.animElapsed = (p.animElapsed || 0) + dt;

      if (p.animState !== 'defeat' && p.animTimer > 0) {
        p.animTimer -= dt;
        if (p.animTimer <= 0) { p.animState = 'idle'; p.animElapsed = 0; }
      }

      // 短暫震屏偏移（兩儀化形終結技等）
      let shakeX = 0, shakeY = 0; // 唯一設定入口：applyEnemyHitFeedback 的大傷害閾值，技能端不再自行觸發
      if (state.screenShake > 0) {
        state.screenShake = Math.max(0, state.screenShake - dt);
        const mag = 6 * (state.screenShake / 0.22);
        shakeX = (Math.random() - 0.5) * mag * 2;
        shakeY = (Math.random() - 0.5) * mag * 2;
      }
      battleCtx.save();
      battleCtx.translate(shakeX, shakeY);

      state.enemyHitBoxes = [];
      state.enemies.forEach(e => { // 衰減統一涵蓋所有敵人：後排無論被哪條路徑打中，閃白都正常漸退不殘留；knockback 比照玩家 evadeShift 指數衰減
        e.hurtFlash = Math.max(0, (e.hurtFlash || 0) - dt * 3.5);
        e.lunge = e.lunge > 0.05 ? e.lunge * Math.exp(-13 * dt) : 0;
        e.knockback = (e.knockback || 0) > 0.05 ? e.knockback * Math.exp(-11 * dt) : 0;
      });
      const standby = state.enemies.map((e, i) => ({ e, i })).filter(x => x.e.alive && x.i !== state.targetEnemyIndex);
      standby.forEach((it, idx) => {
        const pos = getEnemyStagePos(it.i, w, h);
        const sx = pos.x, sy = pos.y; // 點擊判定盒共用 sx，擊退中選靶仍正確
        battleCtx.save(); battleCtx.globalAlpha = 0.5;
        drawCharacter(battleCtx, sx, sy, 0.56, { spriteKey: it.e.spriteId, primary: ELEMENTS[it.e.element]?.color || '#ef4444', secondary: '#1c2028', accent: '#f5d76e', time: t + idx, flipX: true, isBoss: it.e.isBoss, hurtFlash: it.e.hurtFlash });
        battleCtx.restore();
        state.enemyHitBoxes.push({ index: it.i, x: sx - 25, y: sy - 60, w: 50, h: 65 });
      });

      const pPos = getPlayerStagePos(p, w, h), px = pPos.x, py = pPos.y;
      const cyVfx = (p.sect.id === 'chunyang') ? hasChunyangVfx() : null;
      const playerEntry = getRegistryEntry(p.sect.spriteKey);
      const playerHasSprite = !!getProcessedSpriteSource(playerEntry);
      const playerDrawH = playerHasSprite ? (92 * 0.98 * (playerEntry.scale || 1)) : 80;

      // 【腳下圖層】鎮山河落劍＋透視正圓靜置太極陣；無圖集時維持原 drawTaijiAura fallback
      if (cyVfx && (p.invincibleTurns > 0 || state.cyZhenShanHe)) {
        drawChunyangZhenShanHeGround(battleCtx, cyVfx, px, py, t, dt, p.invincibleTurns > 0);
      } else if (!cyVfx && p.shengTaiJi && p.shengTaiJi.shield > 0) {
        drawTaijiAura(battleCtx, px, py, t);
      } else if (!cyVfx && p.invincibleTurns > 0) {
        drawTaijiAura(battleCtx, px, py, t);
      }

      drawCharacter(battleCtx, px, py, 0.98, {
        spriteKey: p.sect.spriteKey, primary: p.sect.primaryColor, secondary: p.sect.secondaryColor, accent: p.sect.accentColor,
        animState: p.animState, animElapsed: p.animElapsed, time: t, hurtFlash: p.hurtFlash
      });

      // 【人物上層】七秀劍舞迴避陣（R0 常駐 buff，fx.age 相位驅動；略透明 0.75 可透出人物）
      const qxVfxGround = (p.sect.id === 'qixiu') ? hasQixiuVfx() : null;
      if (qxVfxGround && (p.jianwu > 0 || state.qxJianwuFx)) {
        drawQixiuJianWuGround(battleCtx, qxVfxGround, px, py, playerDrawH, t, dt, p.jianwu > 0);
      }
      // 【人物上層】生太極球形護盾特效（R0:0~5，含展開 / 呼吸循環 / 破裂淡出）
      if (cyVfx && ((p.shengTaiJi && p.shengTaiJi.shield > 0) || state.cyShieldFx)) {
        drawChunyangShengTaiJiShield(battleCtx, cyVfx, px, py, playerDrawH, t, dt, !!(p.shengTaiJi && p.shengTaiJi.shield > 0));
      }
      // 【人物上層】萬花春泥護花護盾（R2:0~5，底部錨點貼地）
      const whVfx = (p.sect.id === 'wanhua') ? hasWanhuaVfx() : null;
      if (whVfx && (p.chunniStacks > 0 || state.whChunniFx)) {
        drawWanhuaChunniShield(battleCtx, whVfx, px, py, playerDrawH, t, dt, p.chunniStacks);
      }
      // 【人物上層】少林無相訣金鐘（R2:0~4，底部錨點貼地，仿春泥開罩/呼吸/消散）
      const slVfxBell = (p.sect.id === 'shaolin') ? hasShaolinVfx() : null;
      if (slVfxBell && (p.wuxiangTurns > 0 || state.slWuxiangFx)) {
        drawShaolinWuXiangShield(battleCtx, slVfxBell, px, py, playerDrawH, t, dt, p.wuxiangTurns > 0);
      }

      // 【純陽頭頂氣燈號】動態依角色繪製高度定位，避免壓到道髻
      if (p.sect.id === 'chunyang') {
        const qiIdx = Math.max(0, Math.min(5, p.qi));
        const qiY = py - playerDrawH - (playerHasSprite ? 10 : 8);
        if (cyVfx) {
          const pulse = qiIdx === 5 ? (0.9 + 0.1 * Math.sin(t * 7)) : 1.0;
          const filterStr = qiIdx === 5 ? `brightness(${(1.06 + 0.14 * Math.sin(t * 7)).toFixed(2)})` : null;
          drawVfxAtlasFrame(battleCtx, cyVfx, 4, qiIdx, px, qiY, 84, { alpha: pulse, filter: filterStr });
        } else {
          for (let i = 0; i < 5; i++) {
            const lx = px - 24 + i * 12;
            battleCtx.fillStyle = i < p.qi ? '#38bdf8' : 'rgba(255,255,255,0.2)';
            battleCtx.beginPath(); battleCtx.arc(lx, qiY, i < p.qi ? 4.2 : 3.2, 0, Math.PI * 2); battleCtx.fill();
          }
        }
      }
      if (p.sect.id === 'qixiu' && p.jianwu > 0) {
        const qxVfxRing = hasQixiuVfx();
        if (!qxVfxRing) {
          for (let i = 0; i < p.jianwu; i++) {
            const ang = t * 2.1 + (i * Math.PI * 2) / p.jianwu;
            battleCtx.fillStyle = 'rgba(45,212,191,0.85)';
            battleCtx.beginPath(); battleCtx.arc(px + Math.cos(ang) * 32, py - 46 + Math.sin(ang) * 22, 3, 0, Math.PI * 2); battleCtx.fill();
          }
        }
        battleCtx.fillStyle = '#2dd4bf'; battleCtx.font = 'bold 10px sans-serif'; battleCtx.textAlign = 'center';
        battleCtx.fillText(`迴避 ${p.jianwu * 5}%`, px, py - playerDrawH - (playerHasSprite ? 8 : 4));
      }

      const tg = state.enemies[state.targetEnemyIndex];
      if (tg && tg.alive) {
        const tPos = getEnemyStagePos(state.targetEnemyIndex, w, h), tx = tPos.x, ty = tPos.y;
        drawCharacter(battleCtx, tx, ty, tg.isBoss ? 1.12 : 0.96, {
          spriteKey: tg.spriteId, primary: ELEMENTS[tg.element]?.color || '#ef4444', secondary: '#1c2028',
          accent: ELEMENTS[tg.element]?.light || '#f5d76e', time: t + 0.4, flipX: true, hurtFlash: tg.hurtFlash, isBoss: tg.isBoss
        });

        // 【萬花專屬】最多 5 格點穴燈號與剩餘回合（2T/1T）
        if (tg.acupoint > 0) {
          const baseY = ty - (tg.isBoss ? 98 : 86);
          for (let i = 0; i < 5; i++) {
            const ax = tx - 26 + i * 13;
            const lit = i < tg.acupoint, hot = lit && tg.acupoint >= 3 && Math.sin(t * 9) > 0;
            battleCtx.fillStyle = lit ? (hot ? '#f5d76e' : '#f472b6') : 'rgba(255,255,255,0.2)';
            battleCtx.beginPath(); battleCtx.arc(ax, baseY, lit ? 4.4 : 3.2, 0, Math.PI * 2); battleCtx.fill();
          }
          battleCtx.fillStyle = '#f5d76e'; battleCtx.font = 'bold 9px sans-serif'; battleCtx.textAlign = 'center';
          battleCtx.fillText(`${tg.acupointTurns}T`, tx, baseY - 8);
        }
        // 【少林專屬】擊暈暈星常駐（R4:0 首次閃現 → R4:1↔R4:2 循環 → 解除 R4:3 消散），位於敵人頭頂
        const slVfxHead = (p.sect.id === 'shaolin') ? hasShaolinVfx() : null;
        if (slVfxHead) {
          const stunY = ty - (tg.isBoss ? 112 : 98);
          const stunSize = tg.isBoss ? 58 : 52;
          if (tg.stunTurns > 0) {
            tg._stunAge = (tg._stunAge || 0) + dt; tg._stunFadeAge = -1;
            const scol = tg._stunAge < 0.18 ? 0 : ((Math.floor(tg._stunAge / 0.19) % 2 === 0) ? 1 : 2);
            drawVfxAtlasFrame(battleCtx, slVfxHead, 4, scol, tx, stunY, stunSize, { alpha: 0.95 });
          } else if (tg._stunAge > 0) {
            tg._stunFadeAge = (tg._stunFadeAge || 0) + dt; tg._stunAge = 0;
            if (tg._stunFadeAge < 0.18) drawVfxAtlasFrame(battleCtx, slVfxHead, 4, 3, tx, stunY, stunSize, { alpha: 0.85 * (1 - tg._stunFadeAge / 0.18) });
            else tg._stunFadeAge = -1;
          }
        }
      }
      battleCtx.restore();
    }

    const vw = vfxCanvas.clientWidth, vh = vfxCanvas.clientHeight;
    if (vw && vh) {
      vfxCtx.clearRect(0, 0, vw, vh);
      for (let i = state.vfxList.length - 1; i >= 0; i--) {
        const v = state.vfxList[i]; v.age += dt; const pr = v.age / v.maxAge;
        if (pr >= 1) { state.vfxList.splice(i, 1); continue; }
        vfxCtx.save(); vfxCtx.translate(v.x, v.y); vfxCtx.globalAlpha = 1 - pr;
        vfxCtx.strokeStyle = v.light; vfxCtx.lineWidth = 4 * (1 - pr);
        vfxCtx.beginPath(); vfxCtx.arc(0, 0, (14 + pr * 50) * v.scale, 0, Math.PI * 2); vfxCtx.stroke();
        vfxCtx.strokeStyle = v.color; vfxCtx.lineWidth = 5 * (1 - pr);
        vfxCtx.beginPath(); vfxCtx.moveTo(-34 * v.scale, -26 * v.scale); vfxCtx.lineTo(34 * v.scale, 26 * v.scale); vfxCtx.stroke();
        vfxCtx.restore();
      }
      // 純陽序列 VFX（太極無極飛劍 & 兩儀化形連斬）
      const cyVfxTop = hasChunyangVfx();
      if (cyVfxTop && state.cyFxList.length) {
        for (let i = state.cyFxList.length - 1; i >= 0; i--) {
          const fx = state.cyFxList[i];
          fx.age += dt;
          const pr = Math.min(1, fx.age / fx.maxAge);
          if (pr >= 1) { state.cyFxList.splice(i, 1); continue; }
          if (fx.type === 'proj') {
            const x = fx.x0 + (fx.x1 - fx.x0) * pr;
            const y = fx.y0 + (fx.y1 - fx.y0) * pr;
            drawVfxAtlasFrame(vfxCtx, cyVfxTop, fx.row, fx.col, x, y, fx.size, { alpha: 0.98 });
          } else {
            const s = (fx.scaleFrom ?? 1) + ((fx.scaleTo ?? 1) - (fx.scaleFrom ?? 1)) * pr;
            const a = (fx.alpha ?? 1) * (fx.fadeOut ? (1 - pr) : 1);
            drawVfxAtlasFrame(vfxCtx, cyVfxTop, fx.row, fx.col, fx.x, fx.y, fx.size * s, { alpha: a });
          }
        }
      } else if (!cyVfxTop && state.cyFxList.length) {
        state.cyFxList = [];
      }
      // 萬花序列 VFX（陽明指、點穴、玉石俱焚、通用木系爆閃）
      const whVfxTop = hasWanhuaVfx();
      if (whVfxTop && state.whFxList.length) {
        for (let i = state.whFxList.length - 1; i >= 0; i--) {
          const fx = state.whFxList[i];
          fx.age += dt;
          if (fx.age < 0) continue; // 延遲排程格尚未開始播放
          const pr = Math.min(1, fx.age / fx.maxAge);
          if (pr >= 1) { state.whFxList.splice(i, 1); continue; }
          if (fx.type === 'proj') {
            const x = fx.x0 + (fx.x1 - fx.x0) * pr;
            const y = fx.y0 + (fx.y1 - fx.y0) * pr;
            drawVfxAtlasFrame(vfxCtx, whVfxTop, fx.row, fx.col, x, y, fx.size, { alpha: 0.98 });
          } else {
            const s = (fx.scaleFrom ?? 1) + ((fx.scaleTo ?? 1) - (fx.scaleFrom ?? 1)) * pr;
            const a = (fx.alpha ?? 1) * (fx.fadeOut ? (1 - pr) : 1);
            drawVfxAtlasFrame(vfxCtx, whVfxTop, fx.row, fx.col, fx.x, fx.y, fx.size * s, { alpha: a });
          }
        }
      } else if (!whVfxTop && state.whFxList.length) {
        state.whFxList = [];
      }
      // 天策序列 VFX（戰八方、龍牙、嘯如虎、普攻槍芒）
      const tcVfxTop = hasTianceVfx();
      if (tcVfxTop && state.tcFxList.length) {
        const tcPos = state.player ? getPlayerStagePos(state.player, vw, vh) : null;
        for (let i = state.tcFxList.length - 1; i >= 0; i--) {
          const fx = state.tcFxList[i];
          fx.age += dt;
          if (fx.age < 0) continue; // 延遲排程格尚未開始播放
          const pr = Math.min(1, fx.age / fx.maxAge);
          if (pr >= 1) { state.tcFxList.splice(i, 1); continue; }
          const drawX = (fx.trackPlayer && tcPos) ? tcPos.x : fx.x;
          const drawY = (fx.trackPlayer && tcPos) ? tcPos.y : fx.y;
          const a = (fx.alpha ?? 1) * (fx.fadeOut ? (1 - pr) : 1);
          drawVfxAtlasFrame(vfxCtx, tcVfxTop, fx.row, fx.col, drawX, drawY, fx.size, {
            alpha: a, anchorY: fx.anchorY, scaleX: fx.scaleX
          });
        }
      } else if (!tcVfxTop && state.tcFxList.length) {
        state.tcFxList = [];
      }
      // 七秀序列 VFX（劍主天地、玳弦急曲、江海凝光、江海追擊斬擊）
      const qxVfxTop = hasQixiuVfx();
      if (qxVfxTop && state.qxFxList.length) {
        const qxPos = state.player ? getPlayerStagePos(state.player, vw, vh) : null;
        for (let i = state.qxFxList.length - 1; i >= 0; i--) {
          const fx = state.qxFxList[i];
          fx.age += dt;
          if (fx.age < 0) continue;
          const pr = Math.min(1, fx.age / fx.maxAge);
          if (pr >= 1) { state.qxFxList.splice(i, 1); continue; }
          const drawX = (fx.trackPlayer && qxPos) ? qxPos.x : fx.x;
          const drawY = (fx.trackPlayer && qxPos) ? qxPos.y : fx.y;
          const a = (fx.alpha ?? 1) * (fx.fadeOut ? (1 - pr) : 1);
          const s = (fx.scaleFrom ?? 1) + ((fx.scaleTo ?? 1) - (fx.scaleFrom ?? 1)) * pr;
          drawVfxAtlasFrame(vfxCtx, qxVfxTop, fx.row, fx.col, drawX, drawY, fx.size * s, {
            alpha: a, anchorY: fx.anchorY, scaleX: fx.scaleX
          });
        }
      } else if (!qxVfxTop && state.qxFxList.length) {
        state.qxFxList = [];
      }
      // 少林序列 VFX（韋陀獻杵、摩訶無量佛掌飛行/光柱、降魔；全程 source-over 保留水墨黑煙）
              const slVfxTop = hasShaolinVfx(); // marker
       if (slVfxTop && state.slFxList.length) {
         const slPos = state.player ? getPlayerStagePos(state.player, vw, vh) : null;
         for (let i = state.slFxList.length - 1; i >= 0; i--) {
           const fx = state.slFxList[i];
           fx.age += dt;
           if (fx.age < 0) continue; // 延遲排程格尚未開始播放
           const pr = Math.min(1, fx.age / fx.maxAge);
           if (pr >= 1) { state.slFxList.splice(i, 1); continue; }
           if (fx.type === 'proj') {
             const x = fx.x0 + (fx.x1 - fx.x0) * pr;
             const y = fx.y0 + (fx.y1 - fx.y0) * pr - (fx.arc || 0) * Math.sin(Math.PI * pr);
             const s = (fx.scaleFrom ?? 1) + ((fx.scaleTo ?? 1) - (fx.scaleFrom ?? 1)) * pr;
             const sx = fx.flipSegs ? (Math.floor(pr * fx.flipSegs) % 2 ? -1 : 1) : (fx.scaleX ?? 1);
             drawVfxAtlasFrame(vfxCtx, slVfxTop, fx.row, fx.col, x, y, fx.size * s, { alpha: fx.alpha ?? 0.98, anchorY: fx.anchorY ?? 0.5, scaleX: sx });
           } else {
             const drawX = (fx.trackPlayer && slPos) ? slPos.x + (fx.trackXOffset || 0) : fx.x;
             const drawY = (fx.trackPlayer && slPos) ? slPos.y + (fx.trackYOffset || 0) : fx.y;
             const s = (fx.scaleFrom ?? 1) + ((fx.scaleTo ?? 1) - (fx.scaleFrom ?? 1)) * pr;
             const a = (fx.alpha ?? 1) * (fx.fadeOut ? (1 - pr) : 1);
             drawVfxAtlasFrame(vfxCtx, slVfxTop, fx.row, fx.col, drawX, drawY, fx.size * s, {
               alpha: a, anchorY: fx.anchorY, scaleX: fx.scaleX
             });
           }
         }
       } else if (!slVfxTop && state.slFxList.length) {
         state.slFxList = [];
       }
       // 五行普攻序列 VFX（attack.png：R0 金 R1 木 R2 水 R3 火 R4 土，影格原向右→左、scaleX:-1 鏡像命中）
       const elVfxTop = hasElementAttackVfx();
       if (elVfxTop && state.attackFxList.length) {
         for (let i = state.attackFxList.length - 1; i >= 0; i--) {
           const fx = state.attackFxList[i];
           fx.age += dt;
           if (fx.age < 0) continue; // 延遲排程格尚未開始播放
           const pr = Math.min(1, fx.age / fx.maxAge);
           if (pr >= 1) { state.attackFxList.splice(i, 1); continue; }
           const s = (fx.scaleFrom ?? 1) + ((fx.scaleTo ?? 1) - (fx.scaleFrom ?? 1)) * pr;
           const a = (fx.alpha ?? 1) * (fx.fadeOut ? (1 - pr) : 1);
           drawVfxAtlasFrame(vfxCtx, elVfxTop, fx.row, fx.col, fx.x, fx.y, fx.size * s, {
             alpha: a, anchorY: fx.anchorY, scaleX: fx.scaleX
           });
         }
       } else if (!elVfxTop && state.attackFxList.length) {
         state.attackFxList = [];
       }
     }

     const bw = boardCanvas.clientWidth, bh = boardCanvas.clientHeight;
     if (bw && bh) {
       const cw = bw / COLS, ch = bh / ROWS, rad = Math.min(cw, ch) * 0.43;
       boardCtx.clearRect(0, 0, bw, bh);
       for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
         boardCtx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.18)';
         boardCtx.fillRect(c * cw, r * ch, cw, ch);
       }
       for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
         const o = state.board[r][c]; if (!o || (state.dragging && state.dragging.r === r && state.dragging.c === c)) continue;
         o.x += (c - o.x) * Math.min(1, dt * 22); o.y += (r - o.y) * Math.min(1, dt * 22); o.scale += (1 - o.scale) * Math.min(1, dt * 14);
         drawOrb(boardCtx, (o.x + 0.5) * cw, (o.y + 0.5) * ch, rad * o.scale, o.type, o.alpha);
       }
       if (state.dragging) { const o = state.board[state.dragging.r]?.[state.dragging.c]; if (o) drawOrb(boardCtx, state.dragging.x, state.dragging.y, rad * 1.18, o.type, 0.96); }
     }
   }
   requestAnimationFrame(gameLoop);
}

function drawOrb(ctx, cx, cy, rad, type, alpha = 1) {
  const info = ELEMENTS[type]; if (!info) return;
  ctx.save(); ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.32, rad * 0.08, cx, cy, rad);
  g.addColorStop(0, info.light); g.addColorStop(0.55, info.color); g.addColorStop(1, info.dark);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = 'rgba(12,14,18,0.8)'; ctx.font = `900 ${Math.round(rad * 0.92)}px "Noto Serif TC", serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(info.name, cx, cy + 1);
  ctx.restore();
}