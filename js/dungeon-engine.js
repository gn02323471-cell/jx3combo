/* =========================================================================
 * 控制模組：關卡波次執行引擎
 * 來源：index.html 內聯 script 函式 loadWave（已拆分）
 * 依賴：全域 state（js/game-state.js）、DUNGEONS_DATA（data/dungeons/index.js）、
 *       showStageBanner / updateHud（js/hud.js，執行期）、
 *       clearMoveTimeMods / syncMoveTimeLimit（index.html 內聯 script，執行期）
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
  state.enemies = (w.enemies || []).map(e => {
    const en = {
      ...e, maxHp: Math.max(1, Number(e.hp) || 5000), hp: Math.max(1, Number(e.hp) || 5000),
      atk: Math.max(1, Number(e.atk) || 400), cdMax: Math.max(1, Number(e.cd) || 2),
      cdNow: Math.max(1, Number(e.initCd || e.cd) || 2), hitCount: Math.max(1, Number(e.hitCount) || 1),
      acupoint: 0, acupointTurns: 0, refreshedThisTurn: false,
      atkDownStacks: 0, atkDownTurns: 0, stunTurns: 0, hurtFlash: 0, lunge: 0, knockback: 0, alive: true
    };
    /* S4 敵方行動解析器執行期欄位：tags/skills 以 JSON 深拷貝，避免與 schema 原物件共用陣列；
     * 技能執行物件＝def 全欄位（cd/weight/passive/effects...）＋ skillCdNow（與本體 cdNow 兩套計數）。 */
    en.tags = JSON.parse(JSON.stringify(Array.isArray(e.tags) ? e.tags : []));
    en.shouts = JSON.parse(JSON.stringify((e.shouts && typeof e.shouts === 'object' && !Array.isArray(e.shouts)) ? e.shouts : {}));
    en.shield = 0;
    en.maxShield = 0;
    en.shieldExpire = null; // 施放 shield 時存 onExpire 複本＋執行期 srcSkillId/srcSkillName
    en.skills = Array.isArray(e.skills) ? JSON.parse(JSON.stringify(e.skills)) : [];
    en.skills.forEach(sk => { sk.skillCdNow = Math.max(0, Number(sk.initCd) || 0); });
    en.buffs = []; // {id, atkPct, extraHits, turns}
    en._lastAliveGranted = false; // R6: lastAliveAtkBuff 每波仅授予一次的 latch（loadWave 每波重置；重生重置见 U4 respawnMissing）
    en.skipNextAct = false;
    en.telegraph = null; // R2 示警三態：{ref} 已定案招式／{ref:null} 已定案普攻／null 未預抽（由 planEnemyTelegraph 管理）
    return en;
  });
  syncMoveTimeLimit(true);
  state.targetEnemyIndex = 0;
  showStageBanner(`第 ${idx + 1}/${state.currentDungeon.waves.length} 波・${w.title || '迎敵'}`);
  updateHud();

  /* ===== S5：波次效果（rotateAffix）初始化（md：loadWave 末尾）=====
   * 順序固定：1) waveTurnCount 歸零 → 2) 跨波清理既有 affix_* 狀態 → 3) rotateAffix 開場掛狀態。
   * - 跨波清理對所有波次生效：上一波 rotateAffix 的 affix_* 不得殘留到本波（含無 rotateAffix 波次）。
   * - state.waveAffixTags：本波所有 options 的 correctTag 列表（S3 dealDamageToEnemy 判定②冗餘保險，
   *   正常路徑判定①狀態自帶 targetAffix.affixTags 已足）；無 rotateAffix 波次清為 undefined
   *   （S3 以 Array.isArray 檢查，undefined 安全落回判定③缺省 king/saint）。
   * - 安全守衛：loadWave 僅有 startBattleWith（開戰）與 handleWaveCleared（過波）兩條呼叫路徑，
   *   兩者 state.player 皆已建立；若仍無 player，僅 console.warn 跳過掛狀態，不拋錯炸開戰。 */
  state.waveTurnCount = 0;
  removeWaveAffixStatuses();
  const rot = getWaveRotateEffect(w);
  if (rot) {
    state.waveAffixTags = rot.options.map(op => op && op.correctTag).filter(t => typeof t === 'string');
    state.waveAffixLastTag = null;
    state.waveAffixSuspended = false; // R3：每波歸零輪換停止旗標
    if (!state.player) {
      console.warn('[S5] loadWave: state.player 不存在，跳過 rotateAffix 開場掛狀態（正常呼叫路徑不應發生）');
    } else {
      const op = pickWaveAffixOption(rot.options, []);
      state.waveAffixLastTag = op.correctTag;
      applyPlayerStatus(buildWaveAffixStatusDef(rot, op), 'wave');
    }
  } else {
    state.waveAffixTags = undefined;
    state.waveAffixLastTag = null;
    state.waveAffixSuspended = false; // R3：無 rotateAffix 波次亦歸零
  }
  planAllEnemyTelegraphs(); // R2：開波即預抽示警（cdNow>1 者維持 null，由 enemyTelegraphLine 顯示蓄力倒數）
}

/* ===== S5：rotateAffix 輪換輔助（波次層驅動；套用／輪換皆經此處，掛狀態唯一入口仍為 applyPlayerStatus） ===== */

/* 取目前波次的 rotateAffix 效果（無效／無 options 回 null） */
function getWaveRotateEffect(w) {
  if (!w || !Array.isArray(w.effects)) return null;
  const rot = w.effects.find(ef => ef && ef.kind === 'rotateAffix');
  if (!rot || !Array.isArray(rot.options) || rot.options.length === 0) return null;
  return rot;
}

/* R3：存活敵人身上出現的 tagList 內 tag「種數」（distinct，new Set 計）。tagList 非陣列回 0。
 * 語意釘死：單一隻敵人同時帶兩種 correctTag 時種數為 2（不觸發閘門）。 */
function countAliveTagged(tagList) {
  if (!Array.isArray(tagList)) return 0;
  const found = new Set();
  (state.enemies || []).forEach(en => {
    if (!en || !en.alive || !Array.isArray(en.tags)) return;
    for (const t of en.tags) {
      if (tagList.includes(t)) found.add(t);
    }
  });
  return found.size;
}

/* R6-D4：以 tag 查同波次敵人名（不分存活：死亡敵人的 name/tags 仍在 state.enemies 中）。
 * tag 非字串或 state.enemies 非陣列回 null；無 tag 相符且 name 為非空字串的敵人回 null。 */
function enemyNameByTag(tag) {
  if (typeof tag !== 'string' || !Array.isArray(state.enemies)) return null;
  for (const en of state.enemies) {
    if (!en || !Array.isArray(en.tags) || !en.tags.includes(tag)) continue;
    if (typeof en.name === 'string' && en.name) return en.name;
  }
  return null;
}

/* R6-D4：rotateAffix option 顯示名解析：enemyNameByTag(correctTag) → stateId（非空字串）→ correctTag；
 * op 為空或三段皆取不到回空字串（呼叫端自行處理退回）。 */
function waveAffixOptionLabel(op) {
  if (!op) return '';
  const byTag = enemyNameByTag(op.correctTag);
  if (byTag) return byTag;
  if (typeof op.stateId === 'string' && op.stateId) return op.stateId;
  if (typeof op.correctTag === 'string' && op.correctTag) return op.correctTag;
  return '';
}

/* R3（劍意合併閘門）：目前波次有 rotateAffix 且「正確陣營 tag 存活種數 < 2」時，
 * 立刻清除玩家全部 affix_* 狀態（直接複用 removeWaveAffixStatuses）並令本波停止輪換
 * （state.waveAffixSuspended=true，rotateWaveAffixIfNeeded 開頭讀取）。冪等：已停止時
 * 回 true 但不重複清狀態、不重複日誌。呼叫點：index.html resolveTurn 輪換檢查點前、
 * dealDamageToEnemy 擊殺分支、endOfTurnDecay 末（三處）。loadWave 每波歸零旗標。 */
function enforceWaveAffixAliveGate() {
  if (!state.currentDungeon) return false;
  const rot = getWaveRotateEffect(state.currentDungeon.waves[state.waveIndex]);
  if (!rot) return false;
  if (state.waveAffixSuspended === true) return true; // 已停止：冪等，不重複日誌
  const tags = rot.options.map(op => op && op.correctTag).filter(t => typeof t === 'string');
  const n = countAliveTagged(tags);
  if (n >= 2) return false;
  state.waveAffixSuspended = true;
  const removed = removeWaveAffixStatuses();
  const affixLabels = rot.options.map(op => waveAffixOptionLabel(op)).filter(Boolean).join('／');
  addLog(`<span class="text-amber-300">[劍意合併]</span>：正確陣營存活僅 ${n} 種${affixLabels ? ` → ${affixLabels}標記解除` : ''}${removed > 0 ? `（清除 ${removed} 個）` : ''}，本波停止輪換`);
  return true;
}

/* 移除玩家全部 affix_* 前綴狀態（涵蓋 affix_king／affix_saint 與自訂 affix_<stateId>，確保互斥不殘留雙狀態）。
 * 以直接 filter p.statuses 實作，不另於 enemy-mechanics.js 增设 removePlayerStatus 公開入口。
 * 刻意不寫「[解除]」日誌（healPlayer cleanse 專用語意）；輪換情境由呼叫端寫輪換日誌。回傳移除筆數。 */
function removeWaveAffixStatuses() {
  const p = state.player;
  if (!p || !Array.isArray(p.statuses) || p.statuses.length === 0) return 0;
  const before = p.statuses.length;
  p.statuses = p.statuses.filter(st => !(st && typeof st.id === 'string' && st.id.indexOf('affix_') === 0));
  return before - p.statuses.length;
}

/* 由 options 隨機抽一正確標籤；exclTags 一律優先排除，若全被排除則退為只排除 exclTags[0]（保證不同於目前值），再退為全集合 */
function pickWaveAffixOption(options, exclTags) {
  const valid = options.filter(op => op && typeof op.correctTag === 'string');
  let pool = valid.filter(op => !exclTags.includes(op.correctTag));
  if (pool.length === 0 && exclTags.length > 0) pool = valid.filter(op => op.correctTag !== exclTags[0]);
  if (pool.length === 0) pool = valid;
  return pool[Math.floor(Math.random() * pool.length)];
}

/* 輪換／開場共用的狀態 def（applyPlayerStatus 白名單拷貝形狀）：
 * affixTags 必須巢狀放進 targetAffix（頂層欄位會被 applyPlayerStatus 丟棄；S3 判定①讀 targetAffix.affixTags）。
 * 顯示名：waveAffixOptionLabel(op)（correctTag 查同波次敵人名 → stateId → correctTag），
 * 空值退回 'affix_' + stateId（HUD 顯示於 S6）。 */
function buildWaveAffixStatusDef(rot, op) {
  const stateId = (typeof op.stateId === 'string' && op.stateId) ? op.stateId : op.correctTag;
  return {
    id: 'affix_' + stateId,
    name: waveAffixOptionLabel(op) || ('affix_' + stateId),
    targetAffix: {
      correctTag: op.correctTag,
      affixTags: rot.options.map(o => o && o.correctTag).filter(t => typeof t === 'string')
    },
    atkMultiplier: 1,
    turns: (typeof rot.durationTurns === 'number' && rot.durationTurns > 0) ? rot.durationTurns : 1
  };
}

/* 輪換檢查點（由 resolveTurn 開頭固定呼叫：禪那回血之後、消除迴圈之前）。
 * 條件：目前波次有 rotateAffix 且 state.waveTurnCount > 0 && waveTurnCount % intervalTurns === 0。
 * 計數對接：waveTurnCount 於 resolveTurn 末段（endOfTurnDecay 之後、與 turnCount++ 同處）+1，
 *   故 duration=interval=3 時舊狀態在第 3 回合末到期 → count=3 → 第 4 回合首輪換掛新（完整作用第 4 回合）。
 * 排除「目前值＋上次值」（waveAffixLastTag 記最後掛上的 correctTag）：duration=interval 時舊狀態
 *   已在輪換前一刻到期、場上無 live affix，僅靠目前值排除會退化成連抽同值，故必須一併排除上次值；
 *   options>2 同理避免抽到剛換下的值。取代＝先移除全部 affix_* 再掛新（source='wave'，不設 skipDecayOnce）。 */
function rotateWaveAffixIfNeeded() {
  if (!state.currentDungeon) return;
  const rot = getWaveRotateEffect(state.currentDungeon.waves[state.waveIndex]);
  if (!rot) return;
  if (state.waveAffixSuspended === true) return; // R3：本波已被劍意合併閘門停止輪換
  const interval = (typeof rot.intervalTurns === 'number' && rot.intervalTurns > 0) ? rot.intervalTurns : 0;
  if (interval <= 0) return;
  if (!(state.waveTurnCount > 0) || state.waveTurnCount % interval !== 0) return;
  const p = state.player;
  if (!p) return; // 安全守衛：無 player 跳過（正常呼叫路徑不發生）
  if (!Array.isArray(p.statuses)) p.statuses = [];
  const curSt = p.statuses.find(st => st && typeof st.id === 'string' && st.id.indexOf('affix_') === 0
    && st.targetAffix && typeof st.targetAffix.correctTag === 'string');
  const oldName = curSt ? (curSt.name || curSt.id) : null;
  const excl = [];
  if (curSt) excl.push(curSt.targetAffix.correctTag);
  if (state.waveAffixLastTag && !excl.includes(state.waveAffixLastTag)) excl.push(state.waveAffixLastTag);
  const op = pickWaveAffixOption(rot.options, excl);
  const removed = removeWaveAffixStatuses();
  state.waveAffixLastTag = op.correctTag;
  applyPlayerStatus(buildWaveAffixStatusDef(rot, op), 'wave');
  const newName = waveAffixOptionLabel(op);
  addLog(`<span class="text-amber-300">[輪換 rotateAffix]</span>：${oldName || '無'} → <b>${newName}</b>（波次回合 ${state.waveTurnCount}／間隔 ${interval}，取代舊狀態 ${removed} 個）`);
}
