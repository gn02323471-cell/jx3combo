/* =========================================================================
 * 敵方下回合招式預抽與示警（telegraph 定案制）
 * 來源：梵空禪院改版計畫・回修 R2（全新檔案）
 *   - enemySkillEligible(en, sk)：抽招合規判定（passive／skillCdNow／hpBelow／hpAbove），
 *     與改版前 index.html enemyRollSkill 的篩選逐字等價（enemyRollSkill 已改為轉呼叫本檔）
 *   - enemyPickWeightedSkill(en)：以同一判定篩候選，依 weight（缺省 1）加權隨機抽 1；
 *     演算法與改版前 enemyRollSkill 逐字等價（累加總重 → roll → 逐項減 → 兜底最後項）
 *   - planEnemyTelegraph(en)：僅 alive、有 skills、未被暈眩／skipNextAct、cdNow<=1 時預抽
 *     en.telegraph={ref}；ref=null 表「已定案普攻」（與 telegraph=null「未預抽」總值區分）
 *   - planAllEnemyTelegraphs()：loadWave 末尾與 resolveTurn 回合末（endOfTurnDecay 之後）重排
 *   - enemySkillKindSummary(skill)／enemyTelegraphLine(en)：HUD 與敵招詳情窗共用摘要字串
 * 載入期相依：無（本檔只有函式宣告）；位置在 js/enemy-mechanics.js 之後。
 * 執行期相依的全域：state（js/game-state.js）
 * ========================================================================= */

/* 抽招合規判定：sk 存在、非被動、skillCdNow（非數值視 0）<=0、
 * hpBelow（非數值＝無門檻）ratio<=hpBelow、hpAbove（非數值＝無門檻）ratio>=hpAbove。
 * ratio = en.maxHp>0 ? en.hp/en.maxHp : 0。 */
function enemySkillEligible(en, sk) {
  if (!sk || sk.passive === true) return false;
  if ((typeof sk.skillCdNow === 'number' ? sk.skillCdNow : 0) > 0) return false;
  const ratio = (en && en.maxHp > 0) ? en.hp / en.maxHp : 0;
  if (typeof sk.hpBelow === 'number' && !(ratio <= sk.hpBelow)) return false;
  if (typeof sk.hpAbove === 'number' && !(ratio >= sk.hpAbove)) return false;
  return true;
}

/* 加權抽招（與改版前 enemyRollSkill 演算法逐字等價）：同 eligibility 篩候選，
 * 依 weight（缺省 1）累加總重、roll=Math.random()*total、逐項減 weight、roll<0 回傳、
 * 兜底回傳最後項；候選空回 null。 */
function enemyPickWeightedSkill(en) {
  const list = (en && Array.isArray(en.skills)) ? en.skills : [];
  const cands = list.filter(sk => enemySkillEligible(en, sk));
  if (cands.length === 0) return null;
  let total = 0;
  for (const c of cands) total += (typeof c.weight === 'number' ? c.weight : 1);
  let roll = Math.random() * total;
  for (const c of cands) {
    roll -= (typeof c.weight === 'number' ? c.weight : 1);
    if (roll < 0) return c;
  }
  return cands[cands.length - 1];
}

/* 預抽單敵示警：一律先清 telegraph；僅當下回合（cdNow<=1）會行動且未被暈／剛重生的存活敵人才預抽。
 * telegraph={ref}：ref 為抽中招式物件；ref=null：已定案普攻（施放端據此不重抽）。 */
function planEnemyTelegraph(en) {
  if (!en) return;
  en.telegraph = null;
  if (en.alive && Array.isArray(en.skills) && en.skills.length > 0
    && !(en.stunTurns > 0) && !en.skipNextAct && en.cdNow <= 1) {
    en.telegraph = { ref: enemyPickWeightedSkill(en) };
  }
}

/* 重排全部敵人示警（loadWave 末尾、resolveTurn 的 endOfTurnDecay 之後呼叫）。 */
function planAllEnemyTelegraphs() {
  if (!state.player || !Array.isArray(state.enemies)) return;
  for (const en of state.enemies) planEnemyTelegraph(en);
}

/* 依 effects[].kind 推招式摘要（去重保序、「/」連接）；無 effects 回「普攻」。 */
function enemySkillKindSummary(skill) {
  if (!skill || !Array.isArray(skill.effects) || skill.effects.length === 0) return '普攻';
  const labelMap = {
    extraHits: '追擊段', shield: '護盾', playerStatus: '異常',
    damagePlayerPctMaxHp: '真傷', respawnMissing: '召回',
    selfBuff: '攻擊↑', aliveCountAtkPct: '合併', lastAliveAtkBuff: '合併'
  };
  const parts = [];
  for (const ef of skill.effects) {
    if (!ef || typeof ef.kind !== 'string') continue;
    const label = (typeof labelMap[ef.kind] === 'string') ? labelMap[ef.kind] : '效果';
    if (!parts.includes(label)) parts.push(label);
  }
  return parts.length > 0 ? parts.join('/') : '普攻';
}

/* HUD／詳情窗共用的示警行；回傳 null＝敵人無 skills（呼叫端隱藏整列）。 */
function enemyTelegraphLine(en) {
  if (!en || !Array.isArray(en.skills) || en.skills.length === 0) return null;
  if (!en.alive) return '已擊倒';
  if (en.stunTurns > 0) return '暈眩中・示警壓制';
  if (en.skipNextAct) return '剛重生・本回合不行動';
  if (en.telegraph && en.telegraph.ref) {
    return `下回合：${en.telegraph.ref.name || en.telegraph.ref.id}（${enemySkillKindSummary(en.telegraph.ref)}）`;
  }
  if (en.telegraph) return `下回合：普攻 ${en.hitCount} 段`;
  return `蓄力中・普攻倒數 ${Math.max(0, (Number(en.cdNow) || 0) - 1)}`;
}
