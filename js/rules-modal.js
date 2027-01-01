/* =========================================================================
 * 規則彈窗模組：技能詳情彈窗、規則與公式總表、戰鬥日誌渲染
 * 來源：index.html 內聯 script（第一階段拆分）
 *   原樣搬移（邏輯未改）：addLog / clearCombatLog / closeModal / openSectDetailModal /
 *   buildSectFormulaHtml / switchRulesTab / buildCombatLogHtml / renderCombatLog /
 *   toggleRuleOption
 *   本次唯一邏輯變更：openRulesModal 只渲染「當前門派」一張技能卡，並新增
 *   getCurrentSectForRules() 解析當前門派；rm-base-params 的疾如風片段改為僅天策顯示。
 * 載入期相依：無（本檔只有函式宣告）；位置在 js/app-flow.js 之後、
 *   index.html 內聯 script 之前。
 * 執行期相依的全域：state / ruleOptions / combatLog（js/game-state.js）、
 *   updateHud / showToast（js/hud.js）、SECTS / ELEMENTS / getSkillStatsCtx /
 *   formatSkillDesc / getActiveSkillView（data/elements-sects.js）、
 *   AppFlow（js/app-flow.js）、getMoveTimeBreakdown（index.html 內聯）
 * ========================================================================= */

    function addLog(html) {
      combatLog.unshift({ turn: state.turnCount, html });
      if (combatLog.length > 200) combatLog.pop();
      if (document.getElementById('rules-modal').classList.contains('open')) renderCombatLog();
    }
    function clearCombatLog() { combatLog = []; renderCombatLog(); }

    /* =========================================================================
     * 14. 彈窗控制：技能詳情、規則/紀錄、QA 測試抽屜
     * ========================================================================= */
    function closeModal(id) { document.getElementById(id).classList.remove('open'); }

    function openSectDetailModal() {
      if (!state.player) return;
      const s = state.player.sect, v = getActiveSkillView();
      document.getElementById('sdm-title').textContent = `${s.name}（${ELEMENTS[s.element].name}）— 技能詳情與即時試算`;
      document.getElementById('sdm-body').innerHTML = `
        <div class="rounded-xl bg-[#191e27] border border-[#f5d76e]/40 p-2.5">
          <div class="text-[11px] font-bold text-[#f5d76e] mb-0.5">目前主動技即時狀態：【${s.activeName}】— ${v.stateText}</div>
          <div class="text-xs font-bold text-[#f5ebd6]">${v.sub1}</div>
          <div class="text-[10px] text-[#cbbfa6] mt-0.5">${v.sub2}</div>
        </div>
        <div class="text-[11px] text-[#cbbfa6]">${s.resourceDesc}</div>
        ${s.skills.map(sk => `
          <div class="rounded-xl bg-[#191e27] border border-white/10 p-2.5">
            <div class="font-bold ${sk.type==='主動'?'text-[#f5d76e]':'text-[#86efac]'} mb-0.5">[${sk.type}] ${sk.name}</div>
            <div class="text-[10px] text-[#cbbfa6]/85">觸發條件：${sk.cond}</div>
            <div class="text-[11px] text-[#f5ebd6] mt-0.5">${formatSkillDesc(sk)}</div>
          </div>`).join('')}`;
      document.getElementById('sect-detail-modal').classList.add('open');
    }

    /* ===== R2：敵招詳情窗（鎖定敵人）=====
     * 執行期相依全域：state（js/game-state.js）、enemyTelegraphLine／enemySkillKindSummary
     * （js/enemy-telegraph.js）、getWaveRotateEffect（js/dungeon-engine.js）。
     * describeEnemySkillEffect(en, skill, ef)：逐 kind 推效果描述字串（數值依執行期 en/player 當下值）。 */
    function describeEnemySkillEffect(en, skill, ef) {
      const pctInt = v => Math.round((Number(v) || 0) * 100);
      const num = (v, d) => (typeof v === 'number' ? v : d);
      switch (ef && ef.kind) {
        case 'extraHits': {
          const n = num(ef.count, 0);
          const hc = num(en && en.hitCount, 0) + n;
          return `本回合普通攻擊段數 +${n}（施放當回合生效，含普攻共 ${hc} 段）`;
        }
        case 'selfBuff':
          return `自身攻擊 +${pctInt(ef.atkPct)}%（${num(ef.durationTurns, 1)}T，期間與其他攻擊加成加算）`;
        case 'shield': {
          const p = num(ef.pctMaxHp, 0);
          const val = Math.round((en && en.maxHp ? en.maxHp : 0) * p);
          let s = `展開護盾 ${val.toLocaleString()}（maxHp × ${pctInt(p)}%）`;
          const oe = ef.onExpire;
          if (oe && oe.kind === 'atkBuff') {
            s += `；到期時若盾未被打破：攻擊 +${pctInt(oe.atkPct)}%（${num(oe.durationTurns, 1)}T）`;
          } else if (oe && oe.kind === 'healFromRemainingShield') {
            s += `；到期時若盾未被打破：回復剩盾 × ${num(oe.multiplier, 1)}（不超過 maxHp）`;
          }
          if (oe) s += '；盾若被打破則無到期效果';
          return s;
        }
        case 'playerStatus': {
          const parts = [`施加「${ef.statusId}」${num(ef.durationTurns, 1)}T`];
          if (typeof ef.atkMultiplier === 'number' && ef.atkMultiplier !== 1) parts.push(`攻擊 ×${ef.atkMultiplier}`);
          if (typeof ef.endTurnSelfDamagePct === 'number') parts.push(`回合末自傷 maxHp × ${pctInt(ef.endTurnSelfDamagePct)}%`);
          if (typeof ef.cleanseOnHealPct === 'number') parts.push(`單回合累計回血達 maxHp × ${pctInt(ef.cleanseOnHealPct)}% 解除`);
          return parts.join('；');
        }
        case 'damagePlayerPctMaxHp': {
          const p = num(ef.pctPerAliveTag, 0);
          if (!state.player) {
            return `真傷 —（公式：玩家 maxHp × ${pctInt(p)}% × 存活【${ef.tag}】數，施放當下計算；無視無敵/迴避/護盾/不死）`;
          }
          const aliveN = state.enemies.filter(e2 => e2 && e2.alive && Array.isArray(e2.tags) && e2.tags.includes(ef.tag)).length;
          const dmg = Math.round(state.player.maxHp * p * aliveN);
          return `真傷 ${dmg.toLocaleString()} = 玩家 maxHp × ${pctInt(p)}% × 存活【${ef.tag}】${aliveN}（施放當下計算；無視無敵/迴避/護盾/不死）`;
        }
        case 'respawnMissing':
          return `召回已倒下【${ef.tag}】：HP 全滿、冷卻重置、本回合不行動`;
        case 'aliveCountAtkPct':
          return `被動：攻擊乘 (1 + ${pctInt(ef.pctPerUnit)}% × 存活【${ef.tag}】數)，逐段當下計算，本招不會被抽中施放`;
        case 'lastAliveAtkBuff': {
          const tagLabel = (typeof enemyNameByTag === 'function') ? enemyNameByTag(ef.tag) : null;
          const label = tagLabel || ef.tag;
          return `被動：每回合開始檢查，場上存活【${label}】數 ≤ ${num(ef.maxAlive, 1)} 時，持有者攻擊 +${pctInt(ef.atkPct)}%（持續 ${num(ef.durationTurns, 1)}T）；每隻僅授予一次（重生後重置），本招不會被抽中施放`;
        }
        default:
          return `效果 ${ef && ef.kind ? ef.kind : '未知'}（說明未定義）`;
      }
    }

    function openEnemySkillModal() {
      const target = (state.enemies && state.enemies.length > 0) ? state.enemies[state.targetEnemyIndex] : null;
      if (!target) return;
      document.getElementById('esm-title').textContent = `${target.name}・敵招一覽`;
      // 1. 狀態列：示警行（null→無敵招預告）；ref 已定案時加註
      const telLine = enemyTelegraphLine(target);
      const statusLine = (telLine === null ? '無敵招預告' : telLine)
        + (target.telegraph && target.telegraph.ref ? '（預告招式已定案）' : '');
      // 4. 應對列：機械推導（任一招含對應 kind 即出現，依序）
      const allEf = [];
      for (const sk of (Array.isArray(target.skills) ? target.skills : [])) {
        for (const ef of (Array.isArray(sk && sk.effects) ? sk.effects : [])) { if (ef) allEf.push(ef); }
      }
      const hasKind = k => allEf.some(ef => ef.kind === k);
      const answers = [];
      if (hasKind('damagePlayerPctMaxHp')) answers.push('應對：真傷無視防禦手段，只能靠血量與回血硬吃。');
      if (hasKind('shield')) answers.push('應對：在盾到期結算前打掉護盾可避免結算效果。');
      if (hasKind('playerStatus') && allEf.some(ef => ef.kind === 'playerStatus' && typeof ef.cleanseOnHealPct === 'number')) answers.push('應對：單回合湊足累計回血可解除異常。');
      if (hasKind('extraHits') || hasKind('selfBuff')) answers.push('應對：該回合攻擊段數/攻擊力上升，預留保命資源。');
      if (hasKind('lastAliveAtkBuff')) answers.push('應對：暈眩可順延持有者出手，但加成不會凍結、照常遞減；看準技能冷卻讓其出手落在加成到期後最有效。');
      // 5. 本波標記列（僅 rotateAffix 波次；waveAffixSuspended 為 R3 前向相容顯示）
      let waveLine = '';
      const rot = (state.currentDungeon && typeof getWaveRotateEffect === 'function')
        ? getWaveRotateEffect(state.currentDungeon.waves[state.waveIndex]) : null;
      if (rot) {
        const p = state.player;
        const affixSt = (p && Array.isArray(p.statuses))
          ? p.statuses.find(st => st && typeof st.id === 'string' && st.id.indexOf('affix_') === 0) : null;
        const affixName = affixSt ? (affixSt.name || affixSt.id) : '無';
        const correctTag = (affixSt && affixSt.targetAffix && typeof affixSt.targetAffix.correctTag === 'string')
          ? affixSt.targetAffix.correctTag : (state.waveAffixLastTag || '—');
        const nameByTag = t => ((typeof enemyNameByTag === 'function') ? enemyNameByTag(t) : null) || t;
        const aliveParts = rot.options.map(op => {
          const tag = op && op.correctTag;
          const n = state.enemies.filter(e2 => e2 && e2.alive && Array.isArray(e2.tags) && e2.tags.includes(tag)).length;
          return `【${nameByTag(tag)}】×${n}`;
        }).join('、');
        waveLine = `本波標記：目前持有「${affixName}」；攻擊【${nameByTag(correctTag)}】2 倍傷害，單體攻錯轉為補血、範圍攻錯無傷害；目前存活${aliveParts}`
          + (state.waveAffixSuspended === true ? '（輪換已因僅剩單一陣營停止）' : '');
      }
      // 2.＋3.＋6. 逐招列（全部技能含 passive；預告同物件才加 ★）
      const cards = (Array.isArray(target.skills) ? target.skills : []).map(sk => {
        const isPlanned = !!(target.telegraph && target.telegraph.ref === sk);
        const conds = [];
        if (sk.passive === true) conds.push('被動');
        if (typeof sk.cd === 'number') conds.push(`CD ${sk.cd}`);
        if (typeof sk.initCd === 'number') conds.push(`initCd ${sk.initCd}`);
        conds.push(`權重 ${typeof sk.weight === 'number' ? sk.weight : 1}`);
        if (typeof sk.hpBelow === 'number') conds.push(`HP ≤ ${Math.round(sk.hpBelow * 100)}%`);
        if (typeof sk.hpAbove === 'number') conds.push(`HP ≥ ${Math.round(sk.hpAbove * 100)}%`);
        if (typeof sk.skillCdNow === 'number') conds.push(`目前冷卻 ${sk.skillCdNow}`);
        const effLines = (Array.isArray(sk.effects) ? sk.effects : []).filter(ef => ef).map(ef => describeEnemySkillEffect(target, sk, ef));
        if (effLines.length === 0) effLines.push('無主動效果');
        return `
        <div class="rounded-xl bg-[#191e27] border border-white/10 p-2.5">
          <div class="font-bold ${sk.passive === true ? 'text-[#86efac]' : 'text-[#f5d76e]'} mb-0.5">${isPlanned ? '★預告 ' : ''}${sk.name || sk.id}</div>
          <div class="text-[10px] text-[#cbbfa6]/85">${conds.join('・')}</div>
          ${effLines.map(l => `<div class="text-[11px] text-[#f5ebd6] mt-0.5">• ${l}</div>`).join('')}
        </div>`;
      }).join('');
      document.getElementById('esm-body').innerHTML = `
        <div class="rounded-xl bg-[#191e27] border border-[#f5d76e]/40 p-2.5">
          <div class="text-[11px] font-bold text-[#f5d76e]">${statusLine}</div>
        </div>${cards}
        ${answers.length > 0 ? `
        <div class="rounded-xl bg-[#191e27] border border-white/10 p-2.5">
          ${answers.map(a => `<div class="text-[11px] text-[#86efac]">${a}</div>`).join('')}
        </div>` : ''}
        ${waveLine ? `
        <div class="rounded-xl bg-[#191e27] border border-white/10 p-2.5">
          <div class="text-[11px] text-[#cbbfa6]">${waveLine}</div>
        </div>` : ''}`;
      document.getElementById('enemy-skill-modal').classList.add('open');
    }

    function buildSectFormulaHtml(s, ctx) {
      const { baseAtk, maxHp } = ctx;
      const fmt = n => Math.round(n).toLocaleString();
      if (s.id === 'chunyang') {
        const shield = Math.round(maxHp * 0.25);
        return `
          <div class="grid grid-cols-3 gap-1 text-center font-mono text-[10px] mb-1">
            ${[3, 4, 5].map(n => `<div class="bg-[#0d1117] p-1 rounded">${n}氣:<b>${fmt(baseAtk * n * (1 + n * 0.5))}</b></div>`).join('')}
          </div>
          <div class="text-[10px] font-mono bg-[#0d1117] p-1.5 rounded text-[#cbbfa6]">生太極護盾（25% maxHp）：<b>${fmt(shield)}</b>（3T，跨波次保留，到期剩盾×4回血）</div>`;
      }
      if (s.id === 'wanhua') {
        const fallbackDungeon = (typeof DUNGEONS_DATA !== 'undefined' && DUNGEONS_DATA[0]) ? DUNGEONS_DATA[0] : { waves: [] };
        const poolEnemies = ((state.currentDungeon || fallbackDungeon).waves || []).flatMap(w => w.enemies || []);
        const sampleEnemy = poolEnemies.reduce((best, e) => (!best || (e.hp || 0) > (best.hp || 0)) ? e : best, null);
        const sampleHp = sampleEnemy?.hp || 30000;
        const sampleLabel = sampleEnemy ? `${sampleEnemy.name} ${fmt(sampleHp)} HP` : `${fmt(sampleHp)} HP`;
        return `
          <div class="text-[10px] font-mono bg-[#0d1117] p-1.5 rounded mb-1 space-y-0.5">
            <div>陽明指：10~11顆 N=1(0~1) ｜ 12~17顆 N=2(0~2) ｜ 18+顆 N=3(0~3)</div>
            <div>春泥護花每段回血（10% maxHp）：<b>${fmt(maxHp * 0.10)}</b></div>
          </div>
          <div class="text-[10px] font-mono bg-[#0d1117] p-1.5 rounded space-y-0.5">
            <div class="text-[#f5d76e]">玉石試算（參考目標：${sampleLabel}）：</div>
            ${[3, 4, 5].map(st => {
              const pct = st * 20;
              const bonus = Math.round(sampleHp * (st * 0.2));
              return `<div>${st}層(${pct}%)：${fmt(baseAtk)} + ${fmt(bonus)} = <b>${fmt(baseAtk + bonus)}</b></div>`;
            }).join('')}
          </div>`;
      }
      if (s.id === 'tiance') {
        return `
          <div class="grid grid-cols-3 gap-1 text-center font-mono text-[10px] mb-1">
            <div class="bg-[#0d1117] p-1 rounded">戰八方(全體):<b>${fmt(baseAtk * 0.8)}</b></div>
            <div class="bg-[#0d1117] p-1 rounded">龍牙:<b>${fmt(baseAtk * 1.2)}</b></div>
            <div class="bg-[#0d1117] p-1 rounded">撼如雷攻:<b>${fmt(baseAtk * 1.25)}</b></div>
          </div>
          <div class="text-[10px] font-mono bg-[#0d1117] p-1.5 rounded text-[#cbbfa6]">戰八方回復量＝實際扣血總合（無溢出轉火）｜疾如風：最終Combo +5（攻與回血共用）</div>`;
      }
      if (s.id === 'shaolin') {
        return `
          <div class="grid grid-cols-3 gap-1 text-center font-mono text-[10px]">
            <div class="bg-[#0d1117] p-1 rounded">韋陀:<b>${fmt(baseAtk)}</b></div>
            <div class="bg-[#0d1117] p-1 rounded">摩訶:<b>${fmt(baseAtk * 1.5)}</b></div>
            <div class="bg-[#0d1117] p-1 rounded">無相防禦:<b>+300</b></div>
          </div>
          <div class="text-[10px] font-mono bg-[#0d1117] p-1.5 rounded mt-1">禪那：每層回合開始回血 5% maxHp（${fmt(maxHp * 0.05)}/層，上限3層）｜韋陀命中 50% +1 禪那｜降魔：命中後 50% 觸發，敵人攻擊 -50%（2T，重複觸發重置 2T）｜無相訣防禦結算於降魔換算之後扣除</div>`;
      }
      if (s.id === 'qixiu') {
        return `
          <div class="text-[10px] font-mono bg-[#0d1117] p-1.5 rounded space-y-0.5">
            <div>迴避率：每層 5%（1~10層 = 5%~<b>50%</b>）｜劍主:<b>${fmt(baseAtk * 1.1)}</b>｜玳弦:<b>${fmt(baseAtk * 0.8)}×2</b></div>
            <div>江海回血：5~10層 = 50%~<b>100%</b>（${fmt(maxHp * 0.5)}~${fmt(maxHp)}）</div>
          </div>`;
      }
      return '';
    }

    /* 解析規則彈窗要顯示的「當前門派」，優先序固定為：
     *   1. state.player?.sect                        戰鬥中（由登入門派建立的玩家物件，最權威）
     *   2. AppFlow.getActiveProfile()?.sectId        大廳（含 localStorage 不可用時的記憶體角色）
     *   3. state.selectedSectId                      兜底
     * 與 data/elements-sects.js 的 getSkillStatsCtx()（讀 state.selectedSectId）保持一致，
     * 避免規則卡門派與試算數值錯配。解析不到時回傳 null。 */
    function getCurrentSectForRules() {
      let id = state.player?.sect?.id || '';
      if (!id && typeof AppFlow !== 'undefined' && typeof AppFlow.getActiveProfile === 'function') {
        id = AppFlow.getActiveProfile()?.sectId || '';
      }
      if (!id) id = state.selectedSectId || '';
      return SECTS.find(s => s.id === id) || null;
    }

    function openRulesModal(tab = 'general') {
      const ctx = getSkillStatsCtx();
      const sect = getCurrentSectForRules();
      document.getElementById('opt-elem-counter').checked = ruleOptions.elementCounter;
      document.getElementById('opt-active-combo').checked = ruleOptions.activeUsesCombo;
      const { delta, total } = getMoveTimeBreakdown();
      const showMod = state.screen === 'battle' && Math.abs(delta) > 0.001;
      const modStr = showMod ? `（目前修正 ${delta > 0 ? '+' : ''}${delta.toFixed(1)}s → ${total.toFixed(1)}s）` : '';
      // 疾如風是天策專屬 buff：只有當前門派為天策時才顯示「最終Combo +5」片段
      const jiNote = (sect && sect.id === 'tiance') ? '（疾如風：最終Combo +5）' : '';
      document.getElementById('rm-base-params').textContent = `baseAtk = ${ctx.baseAtk.toLocaleString()} ｜ baseDef = ${ctx.baseDef.toLocaleString()} ｜ maxHp = ${ctx.maxHp.toLocaleString()} ｜ baseHeal = ${ctx.baseHeal.toLocaleString()} ｜ 轉珠基礎 = ${ctx.moveTimeLimit.toFixed(1)}s${modStr} ｜ Combo倍率 = 1 + Combo×0.1${jiNote}｜ 自身珠增傷 = 1 + 本回合自身屬性珠顆數×0.05（依照屬性珠顆增傷，含連鎖/天降，僅計入傷害）｜ 心珠回血 = baseHeal × (1 + 心珠顆數×0.1) × Combo倍率`;
      document.getElementById('rules-modal').classList.add('open');
      // 只渲染當前門派一張卡；解析不到門派時輸出空字串且不報錯
      document.getElementById('rm-skills-table').innerHTML = sect ? `
        <div class="rounded-xl bg-[#191e27] border p-2.5 space-y-1.5" style="border-color:${sect.primaryColor}55;">
          <div class="font-serif-tc font-bold text-[#f5d76e]">${sect.name}（${ELEMENTS[sect.element].name}）— ${sect.resourceDesc}</div>
          ${buildSectFormulaHtml(sect, ctx)}
          <div>
            ${sect.skills.map(sk => `<div class="text-[11px] py-0.5">• <b class="${sk.type==='主動'?'text-[#f5d76e]':'text-[#86efac]'}">[${sk.type}] ${sk.name}</b>：${sk.cond} → ${formatSkillDesc(sk)}</div>`).join('')}
          </div>
        </div>` : '';
      switchRulesTab(tab); renderCombatLog();
    }
    function switchRulesTab(tab) {
      ['general','log'].forEach(k => {
        document.getElementById(`rm-panel-${k}`).classList.toggle('hidden', k !== tab);
        document.getElementById(`rm-tab-${k}`).className = k === tab
          ? 'px-3 py-1.5 text-xs font-bold rounded-t-lg bg-[#232936] text-[#f5d76e] border-t border-x border-[#d4af37]/40'
          : 'px-3 py-1.5 text-xs font-bold rounded-t-lg text-[#cbbfa6]';
      });
    }
    function buildCombatLogHtml() {
      let out = '', lastTurn = null;
      for (const e of combatLog) {
        if (e.turn !== lastTurn) {
          out += `<div class="mt-1.5 mb-0.5 px-1 text-[10px] font-bold tracking-wider text-[#f5d76e]/90 border-t border-[#d4af37]/40">◈ 第 ${e.turn} 回合</div>`;
          lastTurn = e.turn;
        }
        out += `<div class="border-b border-white/5 pb-1">${e.html}</div>`;
      }
      return out;
    }
    function renderCombatLog() {
      document.getElementById('combat-log-list').innerHTML = combatLog.length
        ? buildCombatLogHtml()
        : '<div class="text-[#cbbfa6]/60">尚無戰鬥紀錄</div>';
    }
    function toggleRuleOption(k, v) { ruleOptions[k] = v; updateHud(); showToast('已更新規則開關'); }
