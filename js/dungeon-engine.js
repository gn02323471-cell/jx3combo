/* =========================================================================
 * 控制模組：關卡波次執行引擎
 * 來源：index.html 內聯 script 函式 loadWave（已拆分）
 * 依賴：全域 state、DUNGEONS_DATA、clearMoveTimeMods、showStageBanner、updateHud、syncMoveTimeLimit
 * ========================================================================= */

/* 載入指定波次至運行期狀態 state.enemies
 * - 從 state.currentDungeon.waves[idx] 讀取波次 JSON
 * - 正規化敵人屬性（hp/atk/cd/hitCount 等），補齊執行期欄位（alive, acupoint 等）
 * - 過波清除綁定波次的時間修正（clearOnWaveOnly）
 * - 顯示波次旗幟、同步 HUD
 *
 * 未來擴充點：若關卡 JSON 設定 w.moveTimeDelta，可於此呼叫
 *   addMoveTimeMod({ id: `wave_${idx}`, label: '場地壓制', delta: w.moveTimeDelta, turns: Infinity, clearOnWave: true })
 */
function loadWave(idx) {
  state.waveIndex = idx;
  clearMoveTimeMods({ clearOnWaveOnly: true }); // 過波清除綁定波次／敵方的時間減益
  const w = state.currentDungeon.waves[idx];
  state.enemies = (w.enemies || []).map(e => ({
    ...e, maxHp: Math.max(1, Number(e.hp) || 5000), hp: Math.max(1, Number(e.hp) || 5000),
    atk: Math.max(1, Number(e.atk) || 400), cdMax: Math.max(1, Number(e.cd) || 2),
    cdNow: Math.max(1, Number(e.initCd || e.cd) || 2), hitCount: Math.max(1, Number(e.hitCount) || 1),
    acupoint: 0, acupointTurns: 0, refreshedThisTurn: false,
    atkDownStacks: 0, atkDownTurns: 0, stunTurns: 0, hurtFlash: 0, lunge: 0, alive: true
  }));
  syncMoveTimeLimit(true);
  state.targetEnemyIndex = 0;
  showStageBanner(`第 ${idx + 1}/${state.currentDungeon.waves.length} 波・${w.title || '迎敵'}`);
  updateHud();
}
