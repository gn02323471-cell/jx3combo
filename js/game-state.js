/* =========================================================================
 * 狀態基礎模組：規則開關、棋盤尺寸、戰鬥日誌陣列、全域 state 與共用數值取用器
 * 來源：index.html 內聯 script（第一階段拆分，內容原樣搬移、邏輯未改）
 *   - ruleOptions、COLS / ROWS、combatLog、state
 *   - SKILL_IMPACT_FRAME 與 skillImpactMs()、MELEE_DASH
 *   - getEffAtk / getComboStep / getEffectiveCombo
 * 載入期相依：./data/elements-sects.js 的 SECTS[0].id 與 PLAYER_DEFAULTS
 *   （state 初始化會讀它們，因此本檔必須排在 elements-sects.js 之後、
 *    關卡目錄與 app-flow.js 之前）
 * 執行期相依的全域：getRegistryEntry（js/sprite-engine.js）
 * 本檔以傳統 <script> 頂層宣告提供全域名稱，供 index.html 內聯與其他模組直接使用。
 * ========================================================================= */

    /* =========================================================================
     * 6. 規則開關與遊戲狀態
     * ========================================================================= */
    const ruleOptions = { elementCounter: false, activeUsesCombo: false };
    const COLS = 6, ROWS = 5;
    let combatLog = [];

    const state = {
      screen: 'landing',
      selectedSectId: SECTS[0].id,
      selectedDungeonId: '',
      currentDungeon: null,
      waveIndex: 0,
      turnCount: 1,
      lastTurnCombo: 0,
      turnHealTheory: 0,  // S2a：本回合累計理論回血量（D5 含溢出）；重置點在 S2b 回合末 tick，本階段不重置
      waveTurnCount: 0,   // S2a：波次內玩家回合計數（S5 使用；loadWave 歸零由 S5 做，此處僅宣告）
      enemies: [],
      targetEnemyIndex: 0,
      shoutActive: false,
      shoutAutoConfirm: false,
      pendingDefeatShouts: [],
      suspendTargetSwitch: false, // AOE sync burst: keep target seat frozen until burst ends (see ensureAliveTarget)
      baseAtk: PLAYER_DEFAULTS.baseAtk,
      baseDef: PLAYER_DEFAULTS.baseDef,
      baseHeal: PLAYER_DEFAULTS.baseHeal,
      baseMoveTimeLimit: PLAYER_DEFAULTS.moveTimeLimit,
      moveTimeMods: [], // 轉珠秒數增減效果：{ id, label, delta, turns, clearOnWave, sourceEnemyIndex, skipDecayThisTurn }
      moveTimeLimit: PLAYER_DEFAULTS.moveTimeLimit,
      moveTimeLeft: PLAYER_DEFAULTS.moveTimeLimit,
      moveTimerStarted: false,
      moveDeadlineMs: 0, // 第一次跨珠當下寫入的 performance.now() 結束時間戳
      isAnimating: false,
      phase: 'idle',
      board: [],
      dragging: null,
      vfxList: [],
      attackFxList: [],    // 五行普攻命中特效序列（sect/attack.png，依玩家屬行選列）
      cyFxList: [],        // 純陽專用序列 VFX（太極無極飛劍、兩儀化形連斬等）
      cyShieldFx: null,    // 純陽生太極狀態 VFX：{ mode:'open'|'sustain'|'break', age:0 }
      cyZhenShanHe: null,  // 純陽鎮山河落劍動畫：{ age:0, active:true }
      whFxList: [],        // 萬花專用序列 VFX（陽明指、點穴、玉石俱焚、通用木系爆閃）
      whChunniFx: null,    // 萬花春泥護花護盾：{ mode:'open'|'sustain'|'fade', age:0 }
      tcFxList: [],        // 天策專用序列 VFX（戰八方、龍牙、嘯如虎、普攻槍芒）
      qxFxList: [],        // 七秀專用序列 VFX（劍主天地、玳弦急曲、江海凝光）
      qxJianwuFx: null,    // 七秀劍舞迴避陣常駐 VFX：{ age:0, fadeAge:null|秒 }（比照鎮山河相位）
      slFxList: [],        // 少林專用序列 VFX（韋陀獻杵、摩訶無量、降魔）
      slWuxiangFx: null,   // 少林無相訣金鐘：{ mode:'open'|'sustain'|'fade', age:0 }
      screenShake: 0,      // 短暫震屏計時
      enemyHitBoxes: [],
      player: null
    };

    /* ---------------------------------------------------------------
     * 技能釋放影格表（資料驅動時序）
     * frame = 人物動畫的「釋放幀」索引（可為小數＝影格中間釋放）；
     * 實際等待毫秒 = frame ÷ 該動畫 fps，由 skillImpactMs() 自動換算。
     * ★ 之後重繪影格圖增加格數或調整 fps 時，只需在此表改 frame，
     *   不必再重調戰鬥流程中任何 sleep() 秒數。
     * --------------------------------------------------------------- */
    const SKILL_IMPACT_FRAME = {
      chunyang: {
        active:  { anim: 'skill', frame: 3.4 }   // 兩儀化形：R2:4 大跨步平刺（原 340ms@10fps）
      },
      tiance: {
        zhanBa:  { anim: 'skill', frame: 2.86 }, // 戰八方：R2:3~R2:4 發力（原 260ms@11fps）
        longYa:  { anim: 'skill', frame: 2.86 }  // 龍牙：R2:3 釋放（原 260ms@11fps）
      },
      wanhua: {
        yuShi:   { anim: 'skill', frame: 3.2 }   // 玉石俱焚：R2:3~R2:4 釋放幀（原 320ms@10fps）
      },
      qixiu: {
        jianZhu: { anim: 'skill', frame: 2.64 }, // 劍主天地（原 240ms@11fps）
        daiXian: { anim: 'skill', frame: 2.64 }  // 玳弦急曲：R2:5 雙劍突刺前導（原 240ms@11fps）
      }
    };

    /* 普攻跳近身時間軸：弧線躍至敵前 outMs → 接戰停留 holdMs（補完 attack 殘餘幀）→ 弧線跳回 backMs。
     * 同一時間軸由 stage-renderer 的 getPlayerStagePos（繪製）與 executeTurnCombat 普攻段（await）共同消費：
     * 傷害與五行命中特效於抵達瞬間落地，跳回結束才繼續後續流程。 */
    /* 統一打擊回饋常數：閃白／擊退／大傷害震屏的唯一調校總開關。
     * 消費端：index.html 的 applyEnemyHitFeedback()（傷害結算入口）與 js/stage-renderer.js（位移繪製與衰減）。 */
    const HIT_FEEDBACK = {
      knockbackPx: 18,            // 主目標後退最大距離(px)
      standbyKnockbackScale: 0.6, // 後排敵人擊退縮放
      bossKnockbackScale: 0.35,   // Boss 擊退縮放（不被推飛但仍吃到反饋）
      bigHitRatio: 0.5,           // 震屏閾值：結算後傷害 > maxHp × 此值
      shakeTime: 0.22             // 震屏時長(秒)，振幅正規化與 stage-renderer 的 /0.22 一致
    };

    const MELEE_DASH = {
      outMs: 190,   // 起跳前进（ease-out）
      holdMs: 320,  // 敵前接戰停留（各門派 attack 動畫 0.31~0.45s，扣除前进後足夠補完）
      backMs: 230,  // 跳回原位
      arc: 56,      // 前进弧高（px）
      arcBack: 34,  // 返程弧高（px）
      standGap: 104 // 接觸點與敵人中心的水平距離（px）
    };

    function skillImpactMs(sectId, key) {
      const e = SKILL_IMPACT_FRAME[sectId]?.[key];
      if (!e || !state.player) return 0;
      const fps = getRegistryEntry(state.player.sect.spriteKey)?.animations?.[e.anim]?.fps || 10;
      return Math.round((e.frame / fps) * 1000);
    }

    /* S2b：撼如雷（hanTurns）乘數之後，再連乘所有 p.statuses 條目的 atkMultiplier（非 number 視為 1）。
     * 玉石俱焚走 state.baseAtk、不經本入口（原設計不吃 buff），維持不動。 */
    const getEffAtk = () => {
      let atk = state.baseAtk * (state.player.hanTurns > 0 ? 1.25 : 1.0);
      const statuses = Array.isArray(state.player.statuses) ? state.player.statuses : [];
      for (const st of statuses) {
        if (st && typeof st.atkMultiplier === 'number') atk *= st.atkMultiplier;
      }
      return atk;
    };
    const getComboStep = () => 0.1;
    const getEffectiveCombo = (rawCombo) => rawCombo + (state.player && state.player.jiTurns > 0 ? 5 : 0);
