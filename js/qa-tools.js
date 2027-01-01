/* =========================================================================
 * QA 測試工具模組：測試抽屜的入口函式與所有 qa* 測試指令
 * 來源：index.html 內聯 script（第一階段拆分，內容原樣搬移、邏輯未改）
 *   - ENABLE_QA_TOOLS 常數（上線時請改為 false）
 *   - openQaDrawer / qaFullHp / qaNextWave / qaClearEnemyStatuses / qaSetEnemies1Hp /
 *     qaSetAcupoint / qaSwitchToUnmarked / qaSetupNonHeartBoard / qaSetQi /
 *     qaSetupFullBoard / qaEnemyHeavyHit / qaSetJianwu / qaSetupQixiuBoard /
 *     qaTianceReady / qaTianceFullReady / qaSetupTianceBoard / qaShaolinReady /
 *     qaAddMoveTimeMod / qaClearMoveTimeMods
 *   - applyQaEntryVisibility（依 ENABLE_QA_TOOLS 切換 [data-qa-entry] 按鈕可見性）
 * 注意：QA 抽屜的 HTML markup（#qa-modal）與所有 data-qa-entry 按鈕仍留在 index.html。
 * 載入期相依：無（本檔只有常數與函式宣告）；位置在 js/app-flow.js 之後、
 *   index.html 內聯 script 之前。
 * 執行期相依的全域：ENABLE_QA_TOOLS、state（js/game-state.js）、
 *   updateHud（js/hud.js）、showToast（js/hud.js）、closeModal（js/rules-modal.js）、
 *   COLS / ROWS（js/game-state.js）、initBoardNoMatches / createOrb / addMoveTimeMod /
 *   clearMoveTimeMods / handleWaveCleared / executeEnemyHitSegment（index.html 內聯）
 * ========================================================================= */

    const ENABLE_QA_TOOLS = true; // 上線時請改為 false：停用所有 QA 入口與函式

    // QA 測試抽屜
    function openQaDrawer() { if (!ENABLE_QA_TOOLS) return; document.getElementById('qa-modal').classList.add('open'); }
    function qaFullHp() { if (!ENABLE_QA_TOOLS) return; if (!state.player) return; state.player.hp = state.player.maxHp; state.player.animLocked = false; state.player.animState = 'idle'; state.player.animElapsed = 0; updateHud(); showToast('已補滿血量'); }
    async function qaNextWave() { if (!ENABLE_QA_TOOLS) return; if (state.screen !== 'battle') return; cancelPendingEnemyShout(); closeModal('qa-modal'); state.enemies.forEach(e => { e.hp = 0; e.alive = false; }); await handleWaveCleared(); }
    function qaClearEnemyStatuses() { if (!ENABLE_QA_TOOLS) return; state.enemies.forEach(e => { e.acupoint = 0; e.acupointTurns = 0; e.atkDownStacks = 0; e.atkDownTurns = 0; e.stunTurns = 0; }); updateHud(); showToast('已清除敵人狀態'); }
    function qaSetEnemies1Hp() { if (!ENABLE_QA_TOOLS) return; state.enemies.forEach(e => { if (e.alive) e.hp = 1; }); updateHud(); showToast('已強制存活敵人剩 1 HP'); }

    function qaSetAcupoint(n) { if (!ENABLE_QA_TOOLS) return; if (state.screen !== 'battle') return;
      state.enemies.forEach(e => { e.acupoint = 0; e.acupointTurns = 0; e.refreshedThisTurn = false; });
      const t = state.enemies[state.targetEnemyIndex];
      if (t && t.alive) { t.acupoint = n; t.acupointTurns = 2; }
      updateHud(); showToast(`已設 ${t?.name} 點穴 ${n}/5 (2T)`);
    }
    function qaSwitchToUnmarked() { if (!ENABLE_QA_TOOLS) return; const idx = state.enemies.findIndex(e => e.alive && e.acupoint === 0);
      if (idx < 0) return showToast('無可切換的無點穴旁怪');
      state.targetEnemyIndex = idx; updateHud(); showToast(`已切換至無點穴：${state.enemies[idx].name}`);
    }
    function qaSetupNonHeartBoard(count) { if (!ENABLE_QA_TOOLS) return; if (state.screen !== 'battle') return showToast('請先進入戰鬥');
      initBoardNoMatches();
      // 穩定安排無互相干擾的橫排 3~6 連非心珠供首消驗證
      if (count === 10) {
        const pat = [
          ['metal','metal','metal','metal','wood','water'],
          ['fire','fire','fire','earth','earth','earth'],
          ['water','wood','heart','water','wood','heart'],
          ['earth','heart','metal','wood','heart','fire'],
          ['heart','water','earth','fire','metal','wood']
        ];
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) state.board[r][c] = createOrb(pat[r][c], r, c);
      } else if (count === 12) {
        const pat = [
          ['metal','metal','metal','wood','wood','wood'],
          ['fire','fire','fire','earth','earth','earth'],
          ['water','wood','heart','water','wood','heart'],
          ['earth','heart','metal','wood','heart','fire'],
          ['heart','water','earth','fire','metal','wood']
        ];
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) state.board[r][c] = createOrb(pat[r][c], r, c);
      } else {
        const pat = [
          ['metal','metal','metal','wood','wood','wood'],
          ['fire','fire','fire','earth','earth','earth'],
          ['water','water','water','metal','metal','metal'],
          ['earth','heart','wood','heart','fire','heart'],
          ['heart','water','earth','fire','metal','wood']
        ];
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) state.board[r][c] = createOrb(pat[r][c], r, c);
      }
      closeModal('qa-modal'); showToast(`已擺盤首消 ${count} 顆非心珠`);
    }

    function qaSetQi(v) { if (!ENABLE_QA_TOOLS) return; if (!state.player) return; state.player.qi = v; updateHud(); showToast(`純陽氣 = ${v}/5`); }
    function qaSetupFullBoard() { if (!ENABLE_QA_TOOLS) return; if (state.screen !== 'battle') return showToast('請先進入戰鬥');
      const pat = [['metal','metal','metal','fire','fire','fire'],['water','water','water','wood','wood','wood'],['earth','earth','earth','heart','heart','heart'],['fire','fire','fire','metal','metal','metal'],['wood','wood','wood','water','water','water']];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) state.board[r][c] = createOrb(pat[r][c], r, c);
      closeModal('qa-modal'); showToast('已擺全盤 30/30 可消除盤面');
    }
    async function qaEnemyHeavyHit(dmg, hits) { if (!ENABLE_QA_TOOLS) return; if (state.screen !== 'battle') return; closeModal('qa-modal');
      for (let i = 1; i <= hits; i++) { if (state.player.hp <= 0) break; await executeEnemyHitSegment('QA測試攻擊', dmg, 0, i, hits); }
      updateHud();
    }
    function qaSetJianwu(v) { if (!ENABLE_QA_TOOLS) return; if (!state.player) return; state.player.jianwu = v; updateHud(); showToast(`劍舞 ${v}/10 (迴避 ${v*5}%)`); }
    function qaSetupQixiuBoard(mode) { if (!ENABLE_QA_TOOLS) return; if (state.screen !== 'battle') return showToast('請先進入戰鬥');
      initBoardNoMatches();
      // 穩定安排七秀首消 7 顆無心珠測試盤面（底三排無互相干擾，水4+火3）
      const pat = mode === 'no_heart_7'
        ? [
            ['water','water','water','water','metal','wood'],
            ['fire','fire','fire','earth','heart','metal'],
            ['metal','wood','heart','water','wood','heart'],
            ['earth','heart','metal','wood','heart','fire'],
            ['heart','water','earth','fire','metal','wood']
          ]
        : null;
      if (!pat) return;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) state.board[r][c] = createOrb(pat[r][c], r, c);
      closeModal('qa-modal');
      showToast('已擺盤：首消 7 顆無心珠（測劍主天地）');
    }
    function qaTianceReady() { if (!ENABLE_QA_TOOLS) return; if (!state.player) return; state.player.hp = Math.floor(state.player.maxHp * 0.4); state.player.activeCd = 0; updateHud(); showToast('已降血40%且嘯如虎CD歸零'); }
    function qaTianceFullReady() { if (!ENABLE_QA_TOOLS) return; if (!state.player) return; state.player.hp = state.player.maxHp; state.player.activeCd = 0; updateHud(); showToast('已滿血且嘯如虎CD歸零（測無不死）'); }
    function qaSetupTianceBoard(mode) { if (!ENABLE_QA_TOOLS) return; if (state.screen !== 'battle') return showToast('請先進入戰鬥');
      initBoardNoMatches();
      // 穩定安排首消 11 顆測試盤面（底三排無互相干擾）
      const pat = mode === 'no_heart_11'
        ? [
            ['fire','fire','fire','fire','fire','metal'],
            ['water','water','water','earth','earth','earth'],
            ['water','wood','heart','water','wood','heart'],
            ['earth','heart','metal','wood','heart','fire'],
            ['heart','water','earth','fire','metal','wood']
          ]
        : [
            ['fire','fire','fire','fire','fire','metal'],
            ['water','water','water','heart','heart','heart'],
            ['water','wood','earth','water','wood','earth'],
            ['earth','heart','metal','wood','earth','fire'],
            ['heart','water','earth','fire','metal','wood']
          ];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) state.board[r][c] = createOrb(pat[r][c], r, c);
      closeModal('qa-modal');
      showToast(mode === 'no_heart_11' ? '已擺盤：首消 11 顆無心珠（測戰八方與吸血）' : '已擺盤：首消 11 顆 3 種含心（測龍牙）');
    }
    function qaShaolinReady() { if (!ENABLE_QA_TOOLS) return; if (!state.player) return; state.player.channa = 3; state.player.activeCd = 0; updateHud(); showToast('已設禪那3層且摩訶CD歸零'); }
    function qaAddMoveTimeMod(delta, turns, label) { if (!ENABLE_QA_TOOLS) return; if (state.screen !== 'battle') return showToast('請先進入戰鬥');
      addMoveTimeMod({
        id: delta < 0 ? 'qa_time_debuff' : 'qa_time_buff',
        label,
        delta,
        turns,
        clearOnWave: delta < 0
      });
      showToast(`${label}：${delta > 0 ? '+' : ''}${delta.toFixed(1)}s (${turns}T)`);
    }
    function qaClearMoveTimeMods() { if (!ENABLE_QA_TOOLS) return; clearMoveTimeMods();
      updateHud();
      showToast('已清除轉珠時間效果');
    }

    /* ---------------------------------------------------------------------
     * QA 入口依 ENABLE_QA_TOOLS 顯示；false 時按鈕隱藏，QA 函式本體亦直接返回
     * --------------------------------------------------------------------- */
    function applyQaEntryVisibility() {
      document.querySelectorAll('[data-qa-entry]').forEach(el => el.classList.toggle('hidden', !ENABLE_QA_TOOLS));
    }
