/* =========================================================================
 * HUD 同步模組：toast、目標鎖定、波次橫幅與 updateHud（單一資料來源驅動）
 * 來源：index.html 內聯 script（第一階段拆分，內容原樣搬移、邏輯未改）
 *   - toastTimer / showToast
 *   - selectEnemyTarget / ensureAliveTarget
 *   - bannerTimer / showStageBanner
 *   - updateHud（玩家血條與護盾、各門派資源徽章、天策圖示小畫布、主動技按鈕狀態、
 *     目標敵人血條與狀態、右上敵方頭像列）
 * 載入期相依：無（本檔只有變數與函式宣告）；位置在 js/app-flow.js 之後、
 *   index.html 內聯 script 之前。
 * 執行期相依的全域：state（js/game-state.js）、
 *   ELEMENTS / getActiveSkillView / getAcupointEnemy（data/elements-sects.js）、
 *   hasTianceVfx / getNormalizedVfxFrame（js/sprite-engine.js）、
 *   playSwapSound（js/audio.js）、
 *   updateTimerHud（仍在 index.html 內聯，屬第二階段）
 * ========================================================================= */

    let toastTimer = null;
    function showToast(msg) {
      const el = document.getElementById('toast'); el.textContent = msg; el.classList.add('show');
      clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
    }

    function selectEnemyTarget(idx) {
      if (state.isAnimating || !state.enemies[idx]?.alive) return;
      state.targetEnemyIndex = idx; playSwapSound(); showStageBanner(`鎖定：${state.enemies[idx].name}`); updateHud();
    }

    function ensureAliveTarget() {
      if (state.enemies[state.targetEnemyIndex]?.alive) return true;
      if (state.suspendTargetSwitch) return false; // during a synchronous AOE burst the seat must stay frozen so later hits keep their own seat/font
      const n = state.enemies.findIndex(e => e.alive);
      if (n >= 0) { state.targetEnemyIndex = n; return true; }
      return false;
    }

    let bannerTimer = null;
    function showStageBanner(text) {
      const el = document.getElementById('stage-banner'); el.textContent = text; el.classList.remove('hidden');
      clearTimeout(bannerTimer); bannerTimer = setTimeout(() => el.classList.add('hidden'), 1600);
    }

    /* =========================================================================
     * 9. HUD 更新（單一資料來源驅動）
     * ========================================================================= */
    function updateHud() {
      if (!state.currentDungeon || !state.player) return;
      const p = state.player;
      document.getElementById('hud-dungeon-wave').textContent = `${state.currentDungeon.name}・第 ${state.waveIndex+1}/${state.currentDungeon.waves.length} 波`;
      document.getElementById('hud-turn-info').textContent = `第 ${state.turnCount} 回合｜金→木→土→水→火→金`;

      document.getElementById('player-sect-badge').textContent = `${p.sect.name}（${ELEMENTS[p.sect.element].name}）`;
      document.getElementById('player-hp-text').textContent = `${Math.max(0, Math.round(p.hp))} / ${p.maxHp}`;
      document.getElementById('player-hp-bar').style.width = `${Math.max(0, Math.min(100, (p.hp/p.maxHp)*100))}%`;

      const sBar = document.getElementById('player-shield-bar');
      const sLbl = document.getElementById('player-shield-label');
      const hpWrap = document.getElementById('player-hp-wrap');
      hpWrap.className = 'relative h-3.5 bg-black/80 rounded-full overflow-hidden border border-[#d4af37]/40 transition-all';
      if (p.shengTaiJi && p.shengTaiJi.shield > 0) {
        const pct = Math.min(100, (p.shengTaiJi.shield / p.maxHp) * 100);
        sBar.style.width = `${pct}%`; sBar.classList.remove('hidden');
        sLbl.textContent = `生太極盾 ${Math.round(p.shengTaiJi.shield)} / ${p.shengTaiJi.maxShield} · ${p.shengTaiJi.turns}T`;
        sLbl.classList.remove('hidden');
        hpWrap.classList.add('hp-glow-shield');
      } else {
        sBar.classList.add('hidden'); sLbl.classList.add('hidden');
      }
      if (p.invincibleTurns > 0) hpWrap.classList.add('hp-glow-invincible');
      else if (p.undyingTurns > 0) hpWrap.classList.add('hp-glow-undying');

      // 資源徽章
      const res = [];
      // S6：pill() 最小擴展——第三參數可選 tip（title 提示），不傳時輸出與舊版逐字相同
      const pill = (t, c, tip) => `<span${tip ? ` title="${String(tip).replace(/"/g, '&quot;')}"` : ''} class="text-[9px] px-1.5 py-0.5 rounded font-bold border ${c}">${t}</span>`;
      if (p.sect.id === 'chunyang') {
        res.push(pill(`氣 ${p.qi}/5`, 'bg-sky-950/80 border-sky-400/60 text-sky-200'));
        if (p.shengTaiJi) res.push(pill(`生太極 盾${Math.round(p.shengTaiJi.shield)} · ${p.shengTaiJi.turns}T`, 'bg-teal-950/90 border-teal-300 text-teal-100'));
        if (p.invincibleTurns > 0) res.push(pill(`鎮山河無敵 ${p.invincibleTurns}T`, 'bg-amber-900/90 border-amber-300 text-amber-100'));
      } else if (p.sect.id === 'wanhua') {
        res.push(pill(`春泥 ${p.chunniStacks}/5 (減傷${Math.min(75,p.chunniStacks*15)}%)`, 'bg-purple-950/80 border-purple-400/60 text-purple-200'));
        const marked = getAcupointEnemy();
        res.push(pill(marked ? `點穴：${marked.enemy.name} ${marked.enemy.acupoint}/5 (${marked.enemy.acupointTurns}T)` : '點穴：無', 'bg-fuchsia-950/80 border-fuchsia-400/60 text-fuchsia-200'));
      } else if (p.sect.id === 'tiance') {
        const tcIcon = hasTianceVfx();
        const tcPill = (col, t, c) => tcIcon
          ? `<span class="inline-flex items-center gap-1 text-[9px] pl-0.5 pr-1.5 py-0.5 rounded font-bold border ${c}"><canvas class="tc-buff-cv w-4 h-4 rounded-full shrink-0" width="32" height="32" data-tc-buff="${col}"></canvas>${t}</span>`
          : pill(t, c);
        if (p.shouTurns > 0)    res.push(tcPill(0, `守如山 ${p.shouTurns}T`, 'bg-amber-950/80 border-amber-400/60 text-amber-200'));
        if (p.hanTurns > 0)     res.push(tcPill(1, `撼如雷 ${p.hanTurns}T`, 'bg-red-950/80 border-red-400/60 text-red-200'));
        if (p.jiTurns > 0)      res.push(tcPill(2, `疾如風 ${p.jiTurns}T (+5C)`, 'bg-emerald-950/80 border-emerald-400/60 text-emerald-200'));
        if (p.undyingTurns > 0) res.push(tcPill(3, `不死 ${p.undyingTurns}T`, 'bg-rose-900/90 border-rose-300 text-white'));
        if (!res.length) res.push(pill('天策三寶：無', 'bg-black/40 border-white/15 text-[#cbbfa6]'));
      } else if (p.sect.id === 'shaolin') {
        res.push(pill(`禪那 ${p.channa}/3（回合回血${Math.min(3, p.channa) * 5}%）`, 'bg-amber-950/80 border-amber-400/60 text-amber-200'));
        if (p.wuxiangTurns > 0) res.push(pill(`無相訣 ${p.wuxiangTurns}T（防禦+300）`, 'bg-yellow-900/80 border-yellow-300 text-yellow-100'));
      } else if (p.sect.id === 'qixiu') {
        res.push(pill(`劍舞 ${p.jianwu}/10 · 迴避${p.jianwu*5}%`, 'bg-pink-950/80 border-pink-400/60 text-pink-200'));
        if (p.jianghaiTurns > 0) res.push(pill(`江海追擊 ${p.jianghaiStacks}次·${p.jianghaiTurns}T`, 'bg-cyan-950/90 border-cyan-300 text-cyan-100'));
      }
      /* S6：玩家通用狀態徽章（p.statuses 不分門派，附加於資源徽章列末尾）。
       * 文字：`{name} {turns}T`（turns 非數值省略 T 段）＋細節段（· 連接）：
       *   數值且 ≠1 的 atkMultiplier →「攻×{mult}」（+ 去除無謂小數）；
       *   數值 endTurnSelfDamagePct →「回合末−{整數}%」。
       * 配色：雙針（id shuangzhen／name 含雙針）紅紫、王者金、聖者青，其餘中性。 */
      for (const st of (p.statuses || [])) {
        if (!st) continue;
        const stName = st.name || st.id || '';
        const isSZ = st.id === 'shuangzhen' || String(stName).indexOf('雙針') >= 0;
        const isKing = st.id === 'affix_king' || String(stName).indexOf('王者') >= 0;
        const isSaint = st.id === 'affix_saint' || String(stName).indexOf('聖者') >= 0;
        const stCls = isSZ ? 'bg-red-950/90 border-purple-400/70 text-purple-100'
          : isKing ? 'bg-amber-900/90 border-amber-300 text-amber-100'
          : isSaint ? 'bg-cyan-950/90 border-cyan-300 text-cyan-100'
          : 'bg-black/40 border-white/15 text-[#cbbfa6]';
        let stLabel = String(stName);
        if (typeof st.turns === 'number') stLabel += ` ${st.turns}T`;
        const stDetail = [];
        if (typeof st.atkMultiplier === 'number' && st.atkMultiplier !== 1) stDetail.push(`攻×${+st.atkMultiplier}`);
        if (typeof st.endTurnSelfDamagePct === 'number') stDetail.push(`回合末−${Math.round(st.endTurnSelfDamagePct * 100)}%`);
        if (stDetail.length) stLabel += ` ${stDetail.join('·')}`;
        const stTips = [];
        if (typeof st.cleanseOnHealPct === 'number') stTips.push(`當回合回血 ≥ ${Math.round(st.cleanseOnHealPct * 100)}% 解除`);
        if (st.targetAffix && typeof st.targetAffix.correctTag === 'string' && st.targetAffix.correctTag) {
          const tag = st.targetAffix.correctTag;
          const byTagName = (typeof enemyNameByTag === 'function') ? enemyNameByTag(tag) : null;
          const tagName = byTagName || stName || tag;
          stTips.push(`攻擊 ${tagName} 傷害+100%，攻錯目標轉補血`);
        }
        res.push(pill(stLabel, stCls, stTips.join('；') || undefined));
      }
      document.getElementById('player-resource-row').innerHTML = res.join('');
      const tcVfxHud = hasTianceVfx();
      if (tcVfxHud) {
        document.querySelectorAll('#player-resource-row .tc-buff-cv').forEach(cv => {
          const col = Number(cv.dataset.tcBuff);
          const meta = getNormalizedVfxFrame(tcVfxHud, 4, col);
          if (meta) cv.getContext('2d').drawImage(meta.canvas, 0, 0, cv.width, cv.height);
        });
      }

      // 顯眼的主動技按鈕列（單一資料來源）
      const view = getActiveSkillView();
      const btn = document.getElementById('skill-btn');
      document.getElementById('skill-btn-name').textContent = p.sect.activeName;
      document.getElementById('skill-btn-state').textContent = view.stateText;
      document.getElementById('skill-btn-sub1').textContent = view.sub1;
      document.getElementById('skill-btn-sub2').textContent = view.sub2;
      btn.classList.toggle('skill-ready', view.ok);
      btn.disabled = !view.ok;

      // 目標敵人
      ensureAliveTarget();
      const target = state.enemies[state.targetEnemyIndex];
      if (target) {
        document.getElementById('target-name').textContent = target.name + (target.isBoss ? ' ★' : '');
        document.getElementById('target-cd-hit').textContent = target.alive ? `CD ${target.cdNow}・${target.hitCount}連` : '已擊倒';
        document.getElementById('target-hp-bar').style.width = `${Math.max(0, Math.min(100, (target.hp/target.maxHp)*100))}%`;
        document.getElementById('target-hp-text').textContent = `${Math.max(0, Math.round(target.hp)).toLocaleString()} / ${target.maxHp.toLocaleString()}`;
        const st = [];
        if (target.acupoint > 0) st.push(`穴${target.acupoint}(${target.acupointTurns}T)`);
        if (target.atkDownStacks > 0) st.push(`降魔${target.atkDownTurns}T`);
        if (target.stunTurns > 0) st.push(`暈${target.stunTurns}`);
        /* S6：盾量文字與敵方 buff 摘要（併入既有狀態字串，空格連接；
         * 盾=maxShield>0 時帶（/max），buff 兩欄位皆有時為相鄰兩筆摘要）。 */
        if ((target.shield || 0) > 0) st.push(`盾${Math.round(target.shield)}${(target.maxShield || 0) > 0 ? `（/${Math.round(target.maxShield)}）` : ''}`);
        for (const bf of (target.buffs || [])) {
          if (!bf) continue;
          if (typeof bf.atkPct === 'number') st.push(`攻+${Math.round(bf.atkPct * 100)}%${typeof bf.turns === 'number' ? `·${bf.turns}T` : ''}`);
          if (typeof bf.extraHits === 'number') st.push(`追擊+${bf.extraHits}`);
        }
        /* R3：被動「存活數加攻」摘要（逐 effect 顯示 +pct×存活持 tag 數×100%，
         * aliveN 與執行期 panelMult 同源：filter 當下計算，中途死劍立刻降）。 */
        if (Array.isArray(target.skills)) {
          for (const sk of target.skills) {
            if (!sk || sk.passive !== true || !Array.isArray(sk.effects)) continue;
            for (const ef of sk.effects) {
              if (!ef || ef.kind !== 'aliveCountAtkPct') continue;
              const aliveN = state.enemies.filter(e2 => e2 && e2.alive && Array.isArray(e2.tags) && e2.tags.includes(ef.tag)).length;
              st.push(`${sk.name || sk.id} +${Math.round((typeof ef.pctPerUnit === 'number' ? ef.pctPerUnit : 0) * aliveN * 100)}%`);
            }
          }
        }
        document.getElementById('target-statuses').textContent = st.join(' ');
        /* R2：示警列（敵招詳情窗入口）。enemyTelegraphLine 回傳 null（無 skills）→ 隱藏整列。 */
        const tTelBtn = document.getElementById('target-telegraph');
        if (tTelBtn) {
          const tLine = enemyTelegraphLine(target);
          if (tLine === null) {
            tTelBtn.classList.add('hidden');
          } else {
            tTelBtn.classList.remove('hidden');
            tTelBtn.textContent = tLine;
          }
        }
        /* S6：盾條（血條上方細條，仿生太極盾寫法）。分母 shield/maxShield 夾 [0,1]；
         * maxShield<=0 但 shield>0 時回退 shield/maxHp 夾取；shield=0 整條隱藏。 */
        const tShieldWrap = document.getElementById('target-shield-wrap');
        const tShieldBar = document.getElementById('target-shield-bar');
        if (tShieldWrap && tShieldBar) {
          const tSh = target.shield || 0;
          if (tSh > 0) {
            const tDenom = (typeof target.maxShield === 'number' && target.maxShield > 0) ? target.maxShield : (target.maxHp || 1);
            tShieldBar.style.width = `${Math.max(0, Math.min(100, (tSh / Math.max(1, tDenom)) * 100))}%`;
            tShieldWrap.classList.remove('hidden');
          } else {
            tShieldWrap.classList.add('hidden');
          }
        }
      }

      // 右上敵方縮小頭像
      const avWrap = document.getElementById('wave-enemy-avatars'); avWrap.innerHTML = '';
      state.enemies.forEach((en, idx) => {
        const el = ELEMENTS[en.element] || ELEMENTS.fire, sel = idx === state.targetEnemyIndex && en.alive;
        const b = [];
        if (en.hitCount > 1) b.push(`${en.hitCount}連`);
        if (en.acupoint > 0) b.push(`穴${en.acupoint}/${en.acupointTurns}T`);
        if (en.atkDownStacks > 0) b.push(`降魔${en.atkDownTurns}T`);
        if (en.stunTurns > 0) b.push(`暈${en.stunTurns}`);
        /* S6：頭像徽章增盾量與 buff 摘要（同目標面板格式；shield=0 且無 buff 時不加任何徽章）。 */
        if ((en.shield || 0) > 0) b.push(`盾${Math.round(en.shield)}`);
        for (const bf of (en.buffs || [])) {
          if (!bf) continue;
          if (typeof bf.atkPct === 'number') b.push(`攻+${Math.round(bf.atkPct * 100)}%${typeof bf.turns === 'number' ? `·${bf.turns}T` : ''}`);
          if (typeof bf.extraHits === 'number') b.push(`追擊+${bf.extraHits}`);
        }
        const card = document.createElement('button');
        card.onclick = () => selectEnemyTarget(idx);
        card.className = `flex items-center gap-1.5 rounded-lg px-1.5 py-1 border text-left transition-all ${sel ? 'border-[#f5d76e] bg-[#2a2316]/95 ring-1 ring-[#f5d76e]' : 'border-white/20 bg-[#0e1117]/88'} ${en.alive ? '' : 'opacity-35 grayscale'}`;
        card.innerHTML = `
          <div class="w-5 h-5 rounded flex items-center justify-center text-[9px] font-black shrink-0 border" style="background:${el.bg};border-color:${el.color};color:${el.light}">${el.name}</div>
          <div class="min-w-0">
            <div class="text-[9px] font-bold text-[#f5ebd6] leading-tight truncate max-w-[70px]">${en.name}</div>
            <div class="h-1 w-14 bg-black/75 rounded-full overflow-hidden mt-0.5"><div class="h-full bg-red-500" style="width:${Math.max(0,(en.hp/en.maxHp)*100)}%"></div></div>
            <div class="text-[8px] text-[#f5d76e] leading-tight">${en.alive ? `CD${en.cdNow} ${b.join(' ')}` : '擊倒'}</div>
          </div>`;
        avWrap.appendChild(card);
      });

      updateTimerHud();
    }
