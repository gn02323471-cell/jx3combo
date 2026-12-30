/**
 * 《劍網三・五行轉珠錄》各門派基礎素質設定檔
 * - 適用於 GitHub Pages 與本機直接開啟（避免 fetch JSON 的 CORS 與非同步問題）
 * - 若此檔案遺失、載入失敗、少寫某門派或填錯數值，主程式會自動退回內建預設值 PLAYER_DEFAULTS
 *
 * 欄位說明：
 * - maxHp         : 基礎血量上限（預設 3500，需 >= 1）
 * - baseDef       : 基礎防禦力（預設 0，需 >= 0；目前為減傷疊乘後固定扣傷，保底 1 點）
 * - baseAtk       : 基礎攻擊力（預設 1000，需 >= 1）
 * - moveTimeLimit : 轉珠初始時間（秒，預設 6.0，最低會夾在 MOVE_TIME_MIN = 1.0s）
 * - baseHeal      : 基礎恢復力（心珠回血基準，每顆心珠 +10%；選填，未設定則沿用 defaults / 內建 280）
 */
window.SECT_BASE_STATS = {
  // 全門派通用預設值（可選；若未填欄位會退回 HTML 內的 PLAYER_DEFAULTS）
  defaults: {
    maxHp: 3500,
    baseDef: 0,
    baseAtk: 1000,
    moveTimeLimit: 6.0,
    baseHeal: 280
  },

  // 各門派獨立基礎素質（key 對應 SECTS 中的 id）
  sects: {
    chunyang: { maxHp: 3500, baseDef: 50, baseAtk: 1200, moveTimeLimit: 6.0, baseHeal: 350 }, // 純陽
    wanhua:   { maxHp: 3000, baseDef: 0, baseAtk: 1000, moveTimeLimit: 6.0, baseHeal: 600 }, // 萬花
    tiance:   { maxHp: 4000, baseDef: 0, baseAtk: 1500, moveTimeLimit: 6.0, baseHeal: 100 }, // 天策
    shaolin:  { maxHp: 4000, baseDef: 200, baseAtk: 900, moveTimeLimit: 6.0,baseHeal: 300 }, // 少林
    qixiu:    { maxHp: 2500, baseDef: 0, baseAtk: 1300, moveTimeLimit: 6.0,baseHeal: 600 }  // 七秀
  }
};
