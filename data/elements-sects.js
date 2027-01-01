/* =========================================================================
 * 資料模組：五行與珠子定義、門派技能單一資料來源
 * 來源：index.html 內聯 script 行 422–672（已拆分）
 * 依賴：sect-stats.js（window.SECT_BASE_STATS）、js/game-state.js 提供的全域
 *       state / ruleOptions / getEffAtk / getEffectiveCombo（皆為執行期讀取，
 *       本檔可在 js/game-state.js 之前載入）
 * ========================================================================= */

/* -------------------------------------------------------------------------
 * 1. 五行與珠子定義
 * ------------------------------------------------------------------------- */
const ELEMENTS = {
  metal: { id: 'metal', name: '金', color: '#f5c542', light: '#fef08a', dark: '#78560a', bg: 'rgba(245,197,66,0.2)', counters: 'wood', counteredBy: 'fire' },
  wood:  { id: 'wood',  name: '木', color: '#22c55e', light: '#bbf7d0', dark: '#14532d', bg: 'rgba(34,197,94,0.2)',  counters: 'earth', counteredBy: 'metal' },
  water: { id: 'water', name: '水', color: '#38bdf8', light: '#bae6fd', dark: '#0c4a6e', bg: 'rgba(56,189,248,0.2)', counters: 'fire', counteredBy: 'earth' },
  fire:  { id: 'fire',  name: '火', color: '#ef4444', light: '#fecaca', dark: '#7f1d1d', bg: 'rgba(239,68,68,0.2)',  counters: 'metal', counteredBy: 'water' },
  earth: { id: 'earth', name: '土', color: '#b45309', light: '#fed7aa', dark: '#451a03', bg: 'rgba(180,83,9,0.22)', counters: 'water', counteredBy: 'wood' },
  heart: { id: 'heart', name: '心', color: '#f472b6', light: '#fce7f3', dark: '#831843', bg: 'rgba(244,114,182,0.2)', counters: null, counteredBy: null }
};
const ORB_TYPES = ['metal', 'wood', 'water', 'fire', 'earth', 'heart'];

function getElementMultiplier(atkElem, defElem) {
  if (!ruleOptions.elementCounter) return 1.0;
  if (ELEMENTS[atkElem]?.counters === defElem) return 1.5;
  if (ELEMENTS[atkElem]?.counteredBy === defElem) return 0.7;
  return 1.0;
}

/* -------------------------------------------------------------------------
 * 2. 單一資料來源 (Single Source of Truth)：五門派與技能定義
 * ------------------------------------------------------------------------- */
const MOVE_TIME_MIN = 1.0;  // 轉珠時間最低保底（避免敵方扣秒扣到無法操作）
const MOVE_TIME_MAX = 30.0; // 轉珠時間上限保護

// 內建通用預設值（當外部 sect-stats.js 無法讀取或缺漏欄位時使用）
const PLAYER_DEFAULTS = {
  baseAtk: 1000,
  baseDef: 0,
  maxHp: 3500,
  baseHeal: 280, // 基礎恢復力（心珠回血基準，每顆心珠 +10%）
  moveTimeLimit: 6.0
};

function toSafeNumber(val, fallback, minVal) {
  if (val === null || val === undefined || typeof val === 'boolean') return fallback;
  if (typeof val === 'string' && val.trim() === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) && n >= minVal ? n : fallback;
}

function getSectBaseStats(sectId) {
  const ext = (!window.__SECT_STATS_LOAD_FAILED && window.SECT_BASE_STATS && typeof window.SECT_BASE_STATS === 'object')
    ? window.SECT_BASE_STATS
    : null;
  const extDefaults = (ext && ext.defaults && typeof ext.defaults === 'object') ? ext.defaults : {};
  const extSect = (ext && ext.sects && ext.sects[sectId] && typeof ext.sects[sectId] === 'object')
    ? ext.sects[sectId]
    : null;

  // 合併優先順序：門派獨立值 > 外部 defaults > 內建 PLAYER_DEFAULTS
  const pick = (key, minVal) => {
    const baseFallback = PLAYER_DEFAULTS[key];
    const dVal = toSafeNumber(extDefaults[key], baseFallback, minVal);
    return extSect ? toSafeNumber(extSect[key], dVal, minVal) : dVal;
  };

  const source = !ext ? 'fallback' : (extSect ? 'external' : 'partial');
  return {
    maxHp: Math.round(pick('maxHp', 1)),
    baseDef: Math.max(0, Math.round(pick('baseDef', 0))),
    baseAtk: Math.round(pick('baseAtk', 1)),
    moveTimeLimit: Math.max(MOVE_TIME_MIN, Math.min(MOVE_TIME_MAX, pick('moveTimeLimit', 0.1))),
    baseHeal: Math.round(pick('baseHeal', 0)),
    source
  };
}

const SECTS = [
  {
    id: 'chunyang', name: '純陽', element: 'metal', spriteKey: 'sect_chunyang',
    tag: '生太極護盾',
    primaryColor: '#e0f2fe', secondaryColor: '#1e3a8a', accentColor: '#2dd4bf',
    resourceDesc: '氣（0~5格）；狀態：鎮山河無敵（2T）、生太極氣場（3T，跨波次保留，不可疊加）。',
    skills: [
      { name: '太極無極', type: '被動', cond: '2種以上屬性珠合計 ≥ 10顆', desc: '1.5倍傷害（吃Combo、依照屬性珠顆增傷），+1氣' },
      { name: '兩儀化形', type: '主動', cond: '氣 ≥ 3格', desc: ({ maxHp }) => `消耗全部氣N，直傷 (baseAtk×N)×(1+N×0.5)，並展開/刷新【生太極】(護盾 25% maxHp = ${Math.round(maxHp * 0.25).toLocaleString()}，3T，到期剩盾×4回血)` },
      { name: '鎮山河',   type: '被動', cond: '全版面 30/30 格消除', desc: '無敵 2 回合（護盾不受損）' }
    ],
    activeName: '兩儀化形'
  },
  {
    id: 'wanhua', name: '萬花', element: 'wood', spriteKey: 'sect_wanhua',
    tag: '單體五層點穴',
    primaryColor: '#a855f7', secondaryColor: '#581c87', accentColor: '#e9d5ff',
    resourceDesc: '點穴（上限5層、全場限1目標、2T）；春泥護花（0~5層，每層減傷15%、受擊逐段扣層回10%血）。',
    skills: [
      { name: '陽明指',   type: '被動', cond: '首消(不含天降)非心珠 ≥ 10顆', desc: '1.0倍傷害（吃Combo、依照屬性珠顆增傷），隨機 0~N 層點穴，N = min(3, floor(顆數/6))。轉火骰到0層保留原目標層數；同目標骰到0層刷新至2T' },
      { name: '春泥護花', type: '被動', cond: '消心珠 + 其他珠合計 ≥ 5 Combo', desc: ({ maxHp }) => `+1層春泥（上限5；每段受擊先減傷、扣1層、回10% maxHp = ${Math.round(maxHp * 0.10).toLocaleString()}）` },
      { name: '玉石俱焚', type: '主動', cond: '場上有敵人點穴 ≥ 3層（無CD）', desc: '對全場敵人造成 baseAtk + 主目標當前HP×(層數×20%) 固定範圍傷害並清空點穴（不吃Combo/五行/Buff）' }
    ],
    activeName: '玉石俱焚'
  },
  {
    id: 'tiance', name: '天策', element: 'fire', spriteKey: 'sect_tiance',
    tag: '三寶爆發',
    primaryColor: '#dc2626', secondaryColor: '#18181b', accentColor: '#facc15',
    resourceDesc: '天策三寶（2T可並存，重複抽中覆蓋重設為2T）：守如山(減傷20%)、撼如雷(攻+25%)、疾如風(最終Combo+5，攻與回血共用)；不死（2T鎖1血）。',
    skills: [
      { name: '戰八方', type: '被動', cond: '首消(不含天降)無心珠且總珠數 ≥ 11顆', desc: '對全場存活敵人各造成 0.8倍 火傷（吃Combo、依照屬性珠顆增傷，無溢出轉火），並回復自身等於本次所有敵人實際扣除 HP 總合的氣血（不超過 maxHp）' },
      { name: '龍牙',   type: '被動', cond: '首消(不含天降)含心珠、總珠數 ≥ 11顆且達 3種以上不同珠子', desc: '先隨機獲得1種天策三寶(2T，覆蓋重設)，立即依最新有效攻與Combo倍率對主目標造成 1.2倍 火傷（依照屬性珠顆增傷）' },
      { name: '嘯如虎', type: '主動', cond: 'CD 6 完成（無 HP 門檻限制）', desc: '立即獲得全部三種天策三寶(2T)；僅當施放當下 HP < 50% 時額外獲得不死(2T，HP ≥ 50% 不新增也不覆蓋既有殘留)' }
    ],
    activeName: '嘯如虎', maxCd: 6
  },
  {
    id: 'shaolin', name: '少林', element: 'earth', spriteKey: 'sect_shaolin',
    tag: '疊乘鐵壁',
    primaryColor: '#d97706', secondaryColor: '#78350f', accentColor: '#fef08a',
    resourceDesc: '禪那（0~3層，韋陀獻杵命中後50%機率+1（每施放最多一次）；每層於回合開始回復5%最大生命）；無相訣(防禦+300/2T)；降魔(50%觸發，攻擊-50%/2T，重複觸發重置)；基礎防禦200（每段傷害先扣防禦、保底1點）。',
    skills: [
      { name: '韋陀獻杵', type: '被動', cond: '首消(不含天降)非心珠 ≥ 8顆', desc: '1.0倍傷害（吃Combo、依照屬性珠顆增傷），命中後50%機率+1禪那（每施放最多一次，上限3層），目標存活時 50% 上降魔（攻擊-50%/2T，重複觸發重置）' },
      { name: '無相訣',   type: '被動', cond: '首消(不含天降)消心珠且首消 ≥ 3 Combo', desc: '獲得無相訣（防禦+300，2T）' },
      { name: '摩訶無量', type: '主動', cond: 'CD 5 回合（不限制禪那，0層亦可施放）', desc: '1.5倍直傷 + 擊暈主目標（回合數 = 當前禪那 0~3T），施放後清空禪那' }
    ],
    activeName: '摩訶無量', maxCd: 5
  },
  {
    id: 'qixiu', name: '七秀', element: 'water', spriteKey: 'sect_qixiu',
    tag: '劍舞迴避+回血',
    primaryColor: '#ec4899', secondaryColor: '#831843', accentColor: '#38bdf8',
    resourceDesc: '劍舞印記（永久保留，0~10層）；每層提供 5% 迴避率（上限50%），每段敵攻獨立檢定。',
    skills: [
      { name: '劍主天地', type: '被動', cond: '首消(不含天降)無心珠且總珠數 ≥ 7顆', desc: '1.1倍傷害（吃Combo、依照屬性珠顆增傷），+1層劍舞印記' },
      { name: '玳弦急曲', type: '被動', cond: '首消(不含天降)含心珠且總珠數 ≥ 11顆', desc: '0.8×2段（共1.6倍，吃Combo、依照屬性珠顆增傷），不疊劍舞' },
      { name: '江海凝光', type: '主動', cond: '劍舞 ≥ 5層', desc: '耗盡全部劍舞N層：立即回復 N×10% maxHp（50%~100%），並於接下來3T追加攻擊 N 次' }
    ],
    activeName: '江海凝光'
  }
];

function getSkillStatsCtx() {
  const inBattle = state.screen === 'battle' && !!state.player;
  const fallback = getSectBaseStats(state.selectedSectId);
  return {
    baseAtk: inBattle ? state.baseAtk : fallback.baseAtk,
    baseDef: inBattle ? state.baseDef : fallback.baseDef,
    maxHp: inBattle ? state.player.maxHp : fallback.maxHp,
    baseHeal: inBattle ? state.baseHeal : fallback.baseHeal,
    moveTimeLimit: inBattle ? state.baseMoveTimeLimit : fallback.moveTimeLimit
  };
}

function formatSkillDesc(sk) {
  return typeof sk.desc === 'function' ? sk.desc(getSkillStatsCtx()) : sk.desc;
}

/* 尋找當前場上唯一帶有點穴的敵人 */
function getAcupointEnemy() {
  const idx = state.enemies.findIndex(e => e.alive && e.acupoint > 0);
  return idx >= 0 ? { enemy: state.enemies[idx], index: idx } : null;
}

/* 單一資料來源：即時計算主動技狀態與動態按鈕文案 */
function getActiveSkillView() {
  const p = state.player;
  if (!p) return { ok: false, stateText: '等待中', sub1: '', sub2: '' };
  const id = p.sect.id;
  const busy = state.isAnimating || state.phase !== 'idle';
  const activeComboMult = ruleOptions.activeUsesCombo ? (1 + getEffectiveCombo(state.lastTurnCombo) * getComboStep()) : 1.0;
  const effAtk = getEffAtk();

  if (id === 'chunyang') {
    const shield = Math.round(p.maxHp * 0.25);
    if (p.qi >= 3) {
      const dmg = Math.round(effAtk * (p.qi * (1 + p.qi * 0.5)) * activeComboMult);
      return {
        ok: !busy,
        stateText: busy ? '結算中' : '可施放',
        sub1: `耗盡 ${p.qi} 氣｜直傷 ${dmg.toLocaleString()} + 生太極盾 ${shield}(3T)`,
        sub2: `公式：(${Math.round(effAtk)}×${p.qi})×(1+${p.qi}×0.5) · 到期剩盾×4回血`
      };
    }
    return {
      ok: false,
      stateText: `氣 ${p.qi}/3`,
      sub1: `需累積 ≥ 3 格氣（目前 ${p.qi}/5）`,
      sub2: `展開生太極護盾 ${shield} (3T)，到期回復剩盾×4 HP`
    };
  }

  if (id === 'wanhua') {
    const marked = getAcupointEnemy();
    const stacks = marked ? marked.enemy.acupoint : 0;
    if (marked && stacks >= 3) {
      const pct = stacks * 20;
      const dmg = Math.round(state.baseAtk + marked.enemy.hp * (stacks * 0.2));
      return {
        ok: !busy,
        stateText: busy ? '結算中' : '可引爆',
        sub1: `引爆 ${stacks} 層 (${pct}%)｜全體 ${dmg.toLocaleString()} 傷`,
        sub2: `公式：${state.baseAtk.toLocaleString()} + ${marked.enemy.name}當前HP(${Math.round(marked.enemy.hp).toLocaleString()})×${pct}%`
      };
    }
    return {
      ok: false,
      stateText: `點穴 ${stacks}/3`,
      sub1: `需點穴 ≥ 3 層（目前 ${stacks}/5${marked ? ` · ${marked.enemy.name}` : ''}）`,
      sub2: `全場限1目標；引爆公式：${state.baseAtk.toLocaleString()} + 主目標當前HP×(層數×20%)`
    };
  }

  if (id === 'tiance') {
    if (p.activeCd > 0) {
      return { ok: false, stateText: `CD ${p.activeCd}`, sub1: `冷卻中（剩 ${p.activeCd} 回合）`, sub2: '三寶全開 2T；HP < 50% 額外不死 2T' };
    }
    const lowHp = p.hp < p.maxHp * 0.5;
    return {
      ok: !busy,
      stateText: busy ? '結算中' : (lowHp ? '可施放(含不死)' : '可施放'),
      sub1: lowHp
        ? `啟動天策三寶全開 2T + 額外不死 2T（目前氣血 ${Math.round(p.hp/p.maxHp*100)}%）`
        : `啟動天策三寶全開 2T（目前 HP≥50% 無不死，氣血 ${Math.round(p.hp/p.maxHp*100)}%）`,
      sub2: '守如山(-20%傷)・撼如雷(+25%攻)・疾如風(最終Combo+5)'
    };
  }

  if (id === 'shaolin') {
    if (p.activeCd > 0) {
      return { ok: false, stateText: `CD ${p.activeCd}`, sub1: `冷卻中（剩 ${p.activeCd} 回合）`, sub2: `1.5倍直傷 + 擊暈(${p.channa}T)` };
    }
    const dmg = Math.round(effAtk * 1.5 * activeComboMult);
    return {
      ok: !busy,
      stateText: busy ? '結算中' : '可施放',
      sub1: `直傷 ${dmg.toLocaleString()}｜擊暈主目標 ${p.channa} 回合`,
      sub2: `消耗禪那數 = 擊暈回合（目前禪那 ${p.channa}/3）`
    };
  }

  if (id === 'qixiu') {
    if (p.jianwu >= 5) {
      const healPct = p.jianwu * 10;
      const heal = Math.round(p.maxHp * p.jianwu * 0.10);
      return {
        ok: !busy,
        stateText: busy ? '結算中' : '可施放',
        sub1: `消耗 ${p.jianwu} 層｜立即回 ${healPct}% (${heal.toLocaleString()}) + 3T 追擊 ${p.jianwu} 次`,
        sub2: `每層劍舞目前提供 ${p.jianwu*5}% 迴避（施放後清空重置）`
      };
    }
    return {
      ok: false,
      stateText: `劍舞 ${p.jianwu}/5`,
      sub1: `需劍舞 ≥ 5 層（目前 ${p.jianwu}/10 · 迴避 ${p.jianwu*5}%）`,
      sub2: '施放立即回 N×10% HP 並開啟 3T 追擊 N 次'
    };
  }
  return { ok: false, stateText: '', sub1: '', sub2: '' };
}
