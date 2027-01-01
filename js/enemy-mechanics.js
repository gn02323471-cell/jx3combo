/* =========================================================================
 * 玩家戰鬥數值統一入口：healPlayer（回血唯一入口）與 damagePlayerTrueFlat（真傷唯一入口）
 * 來源：梵空禪院改版計畫 S2a（全新檔案，非搬移）；S2b 補齊：
 *   healPlayer 的 cleanseOnHealPct 解除實作、新增 applyPlayerStatus（玩家狀態掛上唯一入口）
 *   - healPlayer(amount, sourceLabel)：理論量累計 state.turnHealTheory（D5 含溢出）→
 *     夾上限後回傳 actual 供呼叫端維持既有浮字／日誌；statuses 中達 cleanseOnHealPct 門檻者
 *     於回血當下立即移除並寫「狀態解除」日誌（故當回合末不再跳其自傷）
 *   - applyPlayerStatus(statusDef, source)：同 id 整項覆蓋不疊乘（D10）；
 *     source==='enemy' 時設 skipDecayOnce（施放當回合末連自傷帶遞減一併跳過），
 *     source==='wave' 不設旗標（波次開場類由 S5 驅動）
 *   - damagePlayerTrueFlat(amount, label)：p.hp = max(0, p.hp - amount)，無視無敵／迴避／
 *     護盾／防禦／不死（D4），不觸發春泥扣層、不鎖血（D8）
 * 載入期相依：無（本檔只有函式宣告）；位置在 js/hud.js 之後、index.html 內聯 script 之前。
 * 執行期相依的全域：state（js/game-state.js）、addLog（js/rules-modal.js）、
 *   spawnFloatText（js/vfx-renderer.js）、playHitSound（js/audio.js）、updateHud（js/hud.js）
 * ========================================================================= */

    /* 玩家回血唯一入口。
     * amount：理論應回復量（呼叫端原公式算出、尚未夾 maxHp 上限的值）。
     * sourceLabel：來源名稱，供解除日誌辨識。
     * 步驟：1) 先累計 turnHealTheory（D5：即使滿血溢出也照計）；2) 再夾上限寫入 hp；
     * 3) 解除檢定：turnHealTheory ≥ cleanseOnHealPct×maxHp 的狀態即時移除＋日誌；
     * 4) 回傳 actual（實際回復量），既有浮字／日誌若要顯示實際量改用本回傳值。
     * turnHealTheory 由 endOfTurnDecay（S2b）於每個回合末重置。 */
    function healPlayer(amount, sourceLabel) {
      const p = state.player;
      if (!p || !(amount > 0)) return 0;
      state.turnHealTheory = (state.turnHealTheory || 0) + amount;
      const actual = Math.max(0, Math.min(amount, p.maxHp - p.hp));
      p.hp += actual;
      // 解除檢定（S2b 完成）：先收集達標項，再整批移出 p.statuses，避免邊迭代邊移除漏刪。
      if (Array.isArray(p.statuses) && p.statuses.length > 0) {
        const cleansed = p.statuses.filter(st => st && typeof st.cleanseOnHealPct === 'number' && state.turnHealTheory >= st.cleanseOnHealPct * p.maxHp);
        if (cleansed.length > 0) {
          p.statuses = p.statuses.filter(st => !cleansed.includes(st));
          for (const st of cleansed) {
            addLog(`<span class="text-emerald-300">[解除]</span>「${st.name || st.id}」因 ${sourceLabel || '回血'} 累計理論回血達 ${Math.round(st.cleanseOnHealPct * 100)}% maxHp 被清除`);
          }
        }
      }
      return actual;
    }

    /* 玩家狀態（Buff/Debuff）掛上唯一入口（S2b 新增）。
     * statusDef 定案形狀：{ id, name, atkMultiplier, endTurnSelfDamagePct, cleanseOnHealPct,
     *   targetAffix, turns, skipDecayOnce? }
     *   缺省：atkMultiplier 1；endTurnSelfDamagePct／cleanseOnHealPct undefined；
     *   targetAffix null；name 缺省以 id 代替（供 healPlayer／到期日誌顯示）。
     * 同 id 已存在 → 整項覆蓋（回合取新值、倍率取新值），不疊乘（D10）。
     * source==='enemy' → skipDecayOnce=true：施放當回合末跳過自傷與遞減（語意驗證點）；
     * source==='wave' 或其他 → 不設旗標，掛上後的回合末即開始結算。
     * targetAffix 僅存資料，其傷害修正生效點在 S3；輪換驅動在 S5。 */
    function applyPlayerStatus(statusDef, source) {
      const p = state.player;
      if (!p || !statusDef || !statusDef.id) return;
      if (!Array.isArray(p.statuses)) p.statuses = [];
      const st = {
        id: statusDef.id,
        name: statusDef.name || statusDef.id,
        atkMultiplier: typeof statusDef.atkMultiplier === 'number' ? statusDef.atkMultiplier : 1,
        endTurnSelfDamagePct: typeof statusDef.endTurnSelfDamagePct === 'number' ? statusDef.endTurnSelfDamagePct : undefined,
        cleanseOnHealPct: typeof statusDef.cleanseOnHealPct === 'number' ? statusDef.cleanseOnHealPct : undefined,
        targetAffix: statusDef.targetAffix || null,
        turns: statusDef.turns,
        skipDecayOnce: source === 'enemy'
      };
      const idx = p.statuses.findIndex(s => s && s.id === st.id);
      const refreshed = idx >= 0;
      if (refreshed) p.statuses[idx] = st; else p.statuses.push(st);
      const params = [`攻擊 x${st.atkMultiplier}`, `剩 ${st.turns} 回合`];
      if (typeof st.endTurnSelfDamagePct === 'number') params.push(`回合末自傷 ${Math.round(st.endTurnSelfDamagePct * 100)}% maxHp`);
      if (typeof st.cleanseOnHealPct === 'number') params.push(`累計回血達 ${Math.round(st.cleanseOnHealPct * 100)}% maxHp 可解除`);
      addLog(`<span class="text-red-300">[${refreshed ? '狀態刷新' : '狀態'}]</span>「${st.name}」${params.join('｜')}`);
    }

    /* 真傷直扣唯一入口（D4／D8）：無視無敵（鎮山河）／迴避（劍舞）／護盾（生太極）／防禦／不死，
     * 不觸發春泥扣層、不鎖血。hp<=0 的戰敗判定維持既有流程（resolveTurn 末段檢查）；
     * 若在敵方行動步驟③被呼叫，呼叫端須依 S4 規則中斷該敵後續行動。
     * 回饋比照敵襲受擊段：紅色浮字於玩家頭頂、playHitSound(true)、hurtFlash、HUD 同步。 */
    function damagePlayerTrueFlat(amount, label) {
      const p = state.player;
      if (!p || !(amount > 0)) return;
      p.hp = Math.max(0, p.hp - amount);
      const wrap = document.getElementById('battle-stage-wrap');
      const w = wrap.clientWidth || 420, h = wrap.clientHeight || 240;
      spawnFloatText(w * 0.25, h * 0.50, `-${amount}`, '#fca5a5', 19);
      playHitSound(true);
      p.hurtFlash = 1.0;
      addLog(`<span class="text-red-300">[${label}]</span> 真傷 -${amount}`);
      updateHud();
    }
