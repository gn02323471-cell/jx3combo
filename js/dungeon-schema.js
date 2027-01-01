/* =========================================================================
 * 資料模組：關卡格式、驗證與序列化（主遊戲與 tools/ 關卡設計器共用）
 * 依賴：無。以傳統 script 載入，掛載 window.DungeonSchema。
 * ========================================================================= */
(function (root) {
  'use strict';

  const SCHEMA_VERSION = 1;
  const ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/;
  const FILE_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}\.js$/;
  const TAG_PATTERN = /^[a-z0-9][a-z0-9_-]{0,29}$/;
  const EFFECT_KINDS = [
    'extraHits', 'selfBuff', 'shield', 'playerStatus',
    'damagePlayerPctMaxHp', 'respawnMissing', 'aliveCountAtkPct',
    'lastAliveAtkBuff'
  ];
  const CLEAR_WHEN_VALUES = ['all', 'boss'];

  const BG_THEMES = [
    { id: 'courtyard', name: '庭院水墨' },
    { id: 'bamboo', name: '竹林雪影' },
    { id: 'forge', name: '古坊機關' }
  ];

  const ENEMY_ELEMENTS = [
    { id: 'metal', name: '金' },
    { id: 'wood', name: '木' },
    { id: 'water', name: '水' },
    { id: 'fire', name: '火' },
    { id: 'earth', name: '土' }
  ];

  const ENEMY_SPRITES = [
    { id: 'enemy_guard', name: '護衛／巡邏' },
    { id: 'enemy_blade', name: '刀客／刺客' },
    { id: 'enemy_boss_sc', name: '首領・神策統領' },
    { id: 'enemy_boss_kw', name: '首領・空霧峰主' },
    { id: 'enemy_boss_tg', name: '首領・司徒一一' },
    { id: 'enemy_mech', name: '機關人偶' }
  ];

  const LIMITS = {
    idLength: 40,
    nameLength: 40,
    subtitleLength: 120,
    waveTitleLength: 40,
    enemyNameLength: 40,
    maxWaves: 20,
    maxEnemiesPerWave: 10,
    maxHp: 9999999,
    maxAtk: 999999,
    maxCd: 99,
    maxInitCd: 99,
    maxHitCount: 20,
    maxTags: 5,
    maxSkills: 8,
    maxSkillEffects: 4,
    maxWaveEffects: 2,
    maxNarrativeLength: 240,
    maxShoutLength: 120
  };

  const SHOUT_KEYS = ['intro', 'beforeAttack', 'onDefeat'];

  const BG_THEME_IDS = BG_THEMES.map(x => x.id);
  const ELEMENT_IDS = ENEMY_ELEMENTS.map(x => x.id);
  const SPRITE_IDS = ENEMY_SPRITES.map(x => x.id);

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function isIntegerInRange(v, min, max) {
    return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
  }

  function isPositiveNumber(v) {
    return typeof v === 'number' && Number.isFinite(v) && v > 0;
  }

  function isRatioInclusive1(v) {
    return isPositiveNumber(v) && v <= 1;
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function getFileStem(file) {
    return String(file || '').replace(/\.js$/i, '');
  }

  function fileForId(id) {
    return `${id}.js`;
  }

  function normalizeText(v) {
    return typeof v === 'string' ? v.trim() : v;
  }

  function validateTagValue(path, value, add) {
    if (typeof value !== 'string' || !TAG_PATTERN.test(value)) {
      add(path, '標籤必須是小寫英數字、底線或連字號，長度 1～30');
      return false;
    }
    return true;
  }

  function validateEffect(ep, ef, add, skillPassive) {
    if (!isPlainObject(ef)) {
      add(ep, '效果必須是一個物件');
      return null;
    }
    const out = {};
    if (ef.kind !== undefined) out.kind = ef.kind;
    if (typeof ef.kind !== 'string' || !EFFECT_KINDS.includes(ef.kind)) {
      add(`${ep}.kind`, `效果類型必須是 ${EFFECT_KINDS.join('、')} 之一`);
      return out;
    }
    switch (ef.kind) {
      case 'extraHits': {
        if (!isIntegerInRange(ef.count, 1, 10)) add(`${ep}.count`, '追加段數必須是 1～10 的整數');
        if (ef.count !== undefined) out.count = ef.count;
        break;
      }
      case 'selfBuff': {
        if (!isPositiveNumber(ef.atkPct)) add(`${ep}.atkPct`, '攻擊加成必須是大於 0 的數值');
        if (!isIntegerInRange(ef.durationTurns, 1, 10)) add(`${ep}.durationTurns`, '持續回合必須是 1～10 的整數');
        if (ef.atkPct !== undefined) out.atkPct = ef.atkPct;
        if (ef.durationTurns !== undefined) out.durationTurns = ef.durationTurns;
        break;
      }
      case 'shield': {
        if (!isRatioInclusive1(ef.pctMaxHp)) add(`${ep}.pctMaxHp`, '護盾比例必須是 0～1 的數值（不含 0）');
        if (ef.pctMaxHp !== undefined) out.pctMaxHp = ef.pctMaxHp;
        if (ef.onExpire === undefined) {
          add(`${ep}.onExpire`, '請擇一填寫 onExpire（atkBuff 或 healFromRemainingShield）');
        } else if (!isPlainObject(ef.onExpire)) {
          add(`${ep}.onExpire`, '到期結算必須是一個物件');
        } else {
          const oe = ef.onExpire;
          const oep = `${ep}.onExpire`;
          const outOe = {};
          if (oe.kind !== undefined) outOe.kind = oe.kind;
          if (oe.kind === 'atkBuff') {
            if (!isPositiveNumber(oe.atkPct)) add(`${oep}.atkPct`, '攻擊加成必須是大於 0 的數值');
            if (!isIntegerInRange(oe.durationTurns, 1, 10)) add(`${oep}.durationTurns`, '持續回合必須是 1～10 的整數');
            if (oe.atkPct !== undefined) outOe.atkPct = oe.atkPct;
            if (oe.durationTurns !== undefined) outOe.durationTurns = oe.durationTurns;
          } else if (oe.kind === 'healFromRemainingShield') {
            if (!(typeof oe.multiplier === 'number' && Number.isFinite(oe.multiplier) && oe.multiplier >= 0)) {
              add(`${oep}.multiplier`, '回復倍率必須是大於等於 0 的數值');
            }
            if (oe.multiplier !== undefined) outOe.multiplier = oe.multiplier;
          } else {
            add(`${oep}.kind`, '到期結算類型必須是 atkBuff 或 healFromRemainingShield');
          }
          out.onExpire = outOe;
        }
        break;
      }
      case 'playerStatus': {
        if (typeof ef.statusId !== 'string' || !ID_PATTERN.test(ef.statusId)) {
          add(`${ep}.statusId`, '狀態 ID 必須是小寫英數字、底線或連字號，長度 1～40');
        }
        if (ef.statusId !== undefined) out.statusId = ef.statusId;
        if (ef.durationTurns !== undefined && !(Number.isInteger(ef.durationTurns) && ef.durationTurns >= 1)) {
          add(`${ep}.durationTurns`, '持續回合必須是 1 以上的整數');
        }
        if (ef.durationTurns !== undefined) out.durationTurns = ef.durationTurns;
        if (ef.atkMultiplier !== undefined && !isPositiveNumber(ef.atkMultiplier)) {
          add(`${ep}.atkMultiplier`, '攻擊倍率必須是大於 0 的數值');
        }
        if (ef.atkMultiplier !== undefined) out.atkMultiplier = ef.atkMultiplier;
        if (ef.endTurnSelfDamagePct !== undefined && !(isPositiveNumber(ef.endTurnSelfDamagePct) && ef.endTurnSelfDamagePct < 1)) {
          add(`${ep}.endTurnSelfDamagePct`, '回合結束自傷比例必須是介於 0 與 1 之間的數值（不含兩端）');
        }
        if (ef.endTurnSelfDamagePct !== undefined) out.endTurnSelfDamagePct = ef.endTurnSelfDamagePct;
        if (ef.cleanseOnHealPct !== undefined && !(isPositiveNumber(ef.cleanseOnHealPct) && ef.cleanseOnHealPct < 1)) {
          add(`${ep}.cleanseOnHealPct`, '受到治療清除比例必須是介於 0 與 1 之間的數值（不含兩端）');
        }
        if (ef.cleanseOnHealPct !== undefined) out.cleanseOnHealPct = ef.cleanseOnHealPct;
        break;
      }
      case 'damagePlayerPctMaxHp': {
        if (!isRatioInclusive1(ef.pctPerAliveTag)) add(`${ep}.pctPerAliveTag`, '每存活單位比例必須是 0～1 的數值（不含 0）');
        if (ef.pctPerAliveTag !== undefined) out.pctPerAliveTag = ef.pctPerAliveTag;
        validateTagValue(`${ep}.tag`, ef.tag, add);
        if (ef.tag !== undefined) out.tag = ef.tag;
        break;
      }
      case 'respawnMissing': {
        validateTagValue(`${ep}.tag`, ef.tag, add);
        if (ef.tag !== undefined) out.tag = ef.tag;
        break;
      }
      case 'aliveCountAtkPct': {
        validateTagValue(`${ep}.tag`, ef.tag, add);
        if (!isRatioInclusive1(ef.pctPerUnit)) add(`${ep}.pctPerUnit`, '每存活單位比例必須是 0～1 的數值（不含 0）');
        if (ef.tag !== undefined) out.tag = ef.tag;
        if (ef.pctPerUnit !== undefined) out.pctPerUnit = ef.pctPerUnit;
        if (!skillPassive) add(`${ep}.kind`, 'aliveCountAtkPct 只能用在 passive 為 true 的技能');
        break;
      }
      case 'lastAliveAtkBuff': {
        validateTagValue(`${ep}.tag`, ef.tag, add);
        if (!isPositiveNumber(ef.atkPct)) add(`${ep}.atkPct`, '攻擊加成必須是大於 0 的數值');
        if (!isIntegerInRange(ef.durationTurns, 1, 10)) add(`${ep}.durationTurns`, '持續回合必須是 1～10 的整數');
        if (ef.maxAlive !== undefined && !isIntegerInRange(ef.maxAlive, 0, 10)) add(`${ep}.maxAlive`, '存活上限必須是 0～10 的整數');
        if (ef.tag !== undefined) out.tag = ef.tag;
        if (ef.atkPct !== undefined) out.atkPct = ef.atkPct;
        if (ef.durationTurns !== undefined) out.durationTurns = ef.durationTurns;
        if (ef.maxAlive !== undefined) out.maxAlive = ef.maxAlive;
        if (!skillPassive) add(`${ep}.kind`, 'lastAliveAtkBuff 只能用在 passive 為 true 的技能');
        break;
      }
    }
    return out;
  }

  function validateSkills(ep, skills, add) {
    const outSkills = [];
    if (!Array.isArray(skills)) {
      add(`${ep}.skills`, 'skills 必須是陣列');
      return outSkills;
    }
    if (skills.length > LIMITS.maxSkills) add(`${ep}.skills`, `技能不可超過 ${LIMITS.maxSkills} 招`);
    const seenSkillIds = new Set();
    skills.forEach((sk, si) => {
      const sp = `${ep}.skills[${si}]`;
      if (!isPlainObject(sk)) {
        add(sp, '技能必須是一個物件');
        return;
      }
      const sId = normalizeText(sk.id);
      if (typeof sId !== 'string' || !ID_PATTERN.test(sId)) {
        add(`${sp}.id`, '技能 ID 必須是小寫英數字、底線或連字號，長度 1～40');
      } else if (seenSkillIds.has(sId)) {
        add(`${sp}.id`, `技能 ID 重複：${sId}`);
      } else {
        seenSkillIds.add(sId);
      }
      const sName = normalizeText(sk.name);
      if (typeof sName !== 'string' || sName.length < 1) add(`${sp}.name`, '請填寫技能名稱');
      else if (sName.length > LIMITS.nameLength) add(`${sp}.name`, `技能名稱不可超過 ${LIMITS.nameLength} 字`);
      if (sk.cd !== undefined && !isIntegerInRange(sk.cd, 0, LIMITS.maxCd)) add(`${sp}.cd`, `技能冷卻必須是 0～${LIMITS.maxCd} 的整數`);
      if (sk.initCd !== undefined && !isIntegerInRange(sk.initCd, 0, LIMITS.maxInitCd)) add(`${sp}.initCd`, `初始冷卻必須是 0～${LIMITS.maxInitCd} 的整數`);
      if (sk.weight !== undefined && !isIntegerInRange(sk.weight, 1, 100)) add(`${sp}.weight`, '抽招權重必須是 1～100 的整數');
      if (sk.hpBelow !== undefined && !isRatioInclusive1(sk.hpBelow)) add(`${sp}.hpBelow`, '血量門檻必須是 0～1 的數值（不含 0）');
      if (sk.hpAbove !== undefined && !isRatioInclusive1(sk.hpAbove)) add(`${sp}.hpAbove`, '血量門檻必須是 0～1 的數值（不含 0）');
      if (sk.passive !== undefined && typeof sk.passive !== 'boolean') add(`${sp}.passive`, '被動標記必須是 true 或 false');
      let outEffects = null;
      if (!Array.isArray(sk.effects)) {
        add(`${sp}.effects`, 'effects 必須是陣列');
      } else {
        if (sk.effects.length < 1) add(`${sp}.effects`, '每個技能至少需要 1 個效果');
        else if (sk.effects.length > LIMITS.maxSkillEffects) add(`${sp}.effects`, `每個技能最多 ${LIMITS.maxSkillEffects} 個效果`);
        outEffects = sk.effects.map((ef, ei) => validateEffect(`${sp}.effects[${ei}]`, ef, add, sk.passive === true));
      }
      const sShout = normalizeText(sk.shout);
      if (sk.shout !== undefined) {
        if (typeof sShout !== 'string') add(`${sp}.shout`, '喊話必須是文字');
        else if (sShout.length > LIMITS.maxShoutLength) add(`${sp}.shout`, `喊話不可超過 ${LIMITS.maxShoutLength} 字`);
      }
      const outSk = {};
      if (sk.id !== undefined) outSk.id = sId;
      if (sk.name !== undefined) outSk.name = sName;
      if (sk.cd !== undefined) outSk.cd = sk.cd;
      if (sk.initCd !== undefined) outSk.initCd = sk.initCd;
      if (sk.weight !== undefined) outSk.weight = sk.weight;
      if (sk.hpBelow !== undefined) outSk.hpBelow = sk.hpBelow;
      if (sk.hpAbove !== undefined) outSk.hpAbove = sk.hpAbove;
      if (sk.passive !== undefined) outSk.passive = sk.passive;
      if (outEffects !== null) outSk.effects = outEffects;
      if (typeof sShout === 'string' && sShout.length) outSk.shout = sShout;
      outSkills.push(outSk);
    });
    return outSkills;
  }

  function validateWaveEffects(wp, wfEffects, add) {
    const outEffects = [];
    if (!Array.isArray(wfEffects)) {
      add(`${wp}.effects`, 'effects 必須是陣列');
      return outEffects;
    }
    if (wfEffects.length > LIMITS.maxWaveEffects) add(`${wp}.effects`, `波次效果不可超過 ${LIMITS.maxWaveEffects} 個`);
    wfEffects.forEach((we, wi) => {
      const xp = `${wp}.effects[${wi}]`;
      if (!isPlainObject(we)) {
        add(xp, '波次效果必須是一個物件');
        return;
      }
      const outWe = {};
      const xId = normalizeText(we.id);
      if (typeof xId !== 'string' || !ID_PATTERN.test(xId)) add(`${xp}.id`, '波次效果 ID 必須是小寫英數字、底線或連字號，長度 1～40');
      if (we.kind !== 'rotateAffix') add(`${xp}.kind`, '波次效果類型目前只支援 rotateAffix');
      if (we.id !== undefined) outWe.id = xId;
      if (we.kind !== undefined) outWe.kind = we.kind;
      if (!isIntegerInRange(we.intervalTurns, 1, 20)) add(`${xp}.intervalTurns`, '輪替間隔必須是 1～20 的整數');
      if (!isIntegerInRange(we.durationTurns, 1, 20)) add(`${xp}.durationTurns`, '持續回合必須是 1～20 的整數');
      if (we.intervalTurns !== undefined) outWe.intervalTurns = we.intervalTurns;
      if (we.durationTurns !== undefined) outWe.durationTurns = we.durationTurns;
      if (Array.isArray(we.options)) {
        if (we.options.length < 2) add(`${xp}.options`, '輪替選項至少需要 2 項');
        else if (we.options.length > 4) add(`${xp}.options`, '輪替選項最多 4 項');
        const seenStateIds = new Set();
        outWe.options = we.options.map((op, oi) => {
          const opp = `${xp}.options[${oi}]`;
          if (!isPlainObject(op)) {
            add(opp, '輪替選項必須是一個物件');
            return {};
          }
          const outOp = {};
          const st = normalizeText(op.stateId);
          if (typeof st !== 'string' || st.length < 1) add(`${opp}.stateId`, '請填寫狀態 ID');
          else if (seenStateIds.has(st)) add(`${opp}.stateId`, `狀態 ID 重複：${st}`);
          else seenStateIds.add(st);
          if (op.stateId !== undefined) outOp.stateId = st;
          if (typeof op.correctTag !== 'string' || !TAG_PATTERN.test(op.correctTag)) {
            add(`${opp}.correctTag`, '正確標籤必須是小寫英數字、底線或連字號，長度 1～30');
          }
          if (op.correctTag !== undefined) outOp.correctTag = op.correctTag;
          return outOp;
        });
      } else {
        add(`${xp}.options`, 'options 必須是陣列');
      }
      outEffects.push(outWe);
    });
    return outEffects;
  }

  function validateDungeon(raw, options = {}) {
    const errors = [];
    const add = (path, message) => errors.push({ path, message });
    const expectedId = options.expectedId || null;

    if (!isPlainObject(raw)) {
      add('', '關卡資料必須是一個物件');
      return { ok: false, errors, value: null };
    }

    if (raw.schemaVersion !== SCHEMA_VERSION) {
      add('schemaVersion', `格式版本必須是 ${SCHEMA_VERSION}`);
    }

    const id = normalizeText(raw.id);
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
      add('id', 'ID 必須是小寫英數字、底線或連字號，長度 1～40，且不能有路徑或空白');
    } else if (expectedId && id !== expectedId) {
      add('id', `ID 必須與檔名一致（應為 ${expectedId}）`);
    }

    const name = normalizeText(raw.name);
    if (typeof name !== 'string' || name.length < 1) add('name', '請填寫關卡名稱');
    else if (name.length > LIMITS.nameLength) add('name', `關卡名稱不可超過 ${LIMITS.nameLength} 字`);

    let subtitle = raw.subtitle === undefined ? '' : raw.subtitle;
    subtitle = typeof subtitle === 'string' ? subtitle.trim() : subtitle;
    if (typeof subtitle !== 'string') add('subtitle', '副標必須是文字');
    else if (subtitle.length > LIMITS.subtitleLength) add('subtitle', `副標不可超過 ${LIMITS.subtitleLength} 字`);

    let openingText = raw.openingText === undefined ? '' : raw.openingText;
    openingText = typeof openingText === 'string' ? openingText.trim() : openingText;
    if (typeof openingText !== 'string') add('openingText', '開場旁白必須是文字');
    else if (openingText.length > LIMITS.maxNarrativeLength) add('openingText', `開場旁白不可超過 ${LIMITS.maxNarrativeLength} 字`);

    let endingText = raw.endingText === undefined ? '' : raw.endingText;
    endingText = typeof endingText === 'string' ? endingText.trim() : endingText;
    if (typeof endingText !== 'string') add('endingText', '結算旁白必須是文字');
    else if (endingText.length > LIMITS.maxNarrativeLength) add('endingText', `結算旁白不可超過 ${LIMITS.maxNarrativeLength} 字`);

    if (typeof raw.bgTheme !== 'string' || !BG_THEME_IDS.includes(raw.bgTheme)) {
      add('bgTheme', `背景主題必須是 ${BG_THEME_IDS.join('、')} 之一`);
    }

    const waves = [];
    const seenEnemyIds = new Set();
    if (!Array.isArray(raw.waves)) {
      add('waves', 'waves 必須是陣列');
    } else if (raw.waves.length < 1) {
      add('waves', '至少需要 1 個波次');
    } else if (raw.waves.length > LIMITS.maxWaves) {
      add('waves', `波次不可超過 ${LIMITS.maxWaves} 個`);
    } else {
      raw.waves.forEach((w, wi) => {
        const wp = `waves[${wi}]`;
        if (!isPlainObject(w)) {
          add(wp, '波次必須是一個物件');
          return;
        }
        const title = normalizeText(w.title);
        if (typeof title !== 'string' || title.length < 1) add(`${wp}.title`, '請填寫波次名稱');
        else if (title.length > LIMITS.waveTitleLength) add(`${wp}.title`, `波次名稱不可超過 ${LIMITS.waveTitleLength} 字`);

        let introText = w.introText === undefined ? '' : w.introText;
        introText = typeof introText === 'string' ? introText.trim() : introText;
        if (typeof introText !== 'string') add(`${wp}.introText`, '波次開場旁白必須是文字');
        else if (introText.length > LIMITS.maxNarrativeLength) add(`${wp}.introText`, `波次開場旁白不可超過 ${LIMITS.maxNarrativeLength} 字`);

        let clearText = w.clearText === undefined ? '' : w.clearText;
        clearText = typeof clearText === 'string' ? clearText.trim() : clearText;
        if (typeof clearText !== 'string') add(`${wp}.clearText`, '波次結算旁白必須是文字');
        else if (clearText.length > LIMITS.maxNarrativeLength) add(`${wp}.clearText`, `波次結算旁白不可超過 ${LIMITS.maxNarrativeLength} 字`);

        const outEnemies = [];
        if (!Array.isArray(w.enemies)) {
          add(`${wp}.enemies`, 'enemies 必須是陣列');
          return;
        }
        if (w.enemies.length < 1) add(`${wp}.enemies`, '每個波次至少需要 1 位敵人');
        else if (w.enemies.length > LIMITS.maxEnemiesPerWave) add(`${wp}.enemies`, `每個波次最多 ${LIMITS.maxEnemiesPerWave} 位敵人`);

        w.enemies.forEach((en, ei) => {
          const ep = `${wp}.enemies[${ei}]`;
          if (!isPlainObject(en)) {
            add(ep, '敵人必須是一個物件');
            return;
          }
          const eId = normalizeText(en.id);
          if (typeof eId !== 'string' || !ID_PATTERN.test(eId)) {
            add(`${ep}.id`, '敵人 ID 必須是小寫英數字、底線或連字號，長度 1～40');
          } else if (seenEnemyIds.has(eId)) {
            add(`${ep}.id`, `敵人 ID 重複：${eId}`);
          } else {
            seenEnemyIds.add(eId);
          }

          const enName = normalizeText(en.name);
          if (typeof enName !== 'string' || enName.length < 1) add(`${ep}.name`, '請填寫敵人名稱');
          else if (enName.length > LIMITS.enemyNameLength) add(`${ep}.name`, `敵人名稱不可超過 ${LIMITS.enemyNameLength} 字`);

          if (!ELEMENT_IDS.includes(en.element)) {
            add(`${ep}.element`, `五行必須是 ${ELEMENT_IDS.join('、')} 之一`);
          }
          if (!isIntegerInRange(en.hp, 1, LIMITS.maxHp)) {
            add(`${ep}.hp`, `血量必須是 1～${LIMITS.maxHp.toLocaleString()} 的整數`);
          }
          if (!isIntegerInRange(en.atk, 1, LIMITS.maxAtk)) {
            add(`${ep}.atk`, `攻擊必須是 1～${LIMITS.maxAtk.toLocaleString()} 的整數`);
          }
          if (!isIntegerInRange(en.cd, 1, LIMITS.maxCd)) {
            add(`${ep}.cd`, `冷卻必須是 1～${LIMITS.maxCd} 的整數`);
          }
          if (!isIntegerInRange(en.initCd, 1, LIMITS.maxInitCd)) {
            add(`${ep}.initCd`, `初始冷卻必須是 1～${LIMITS.maxInitCd} 的整數`);
          }
          if (!isIntegerInRange(en.hitCount, 1, LIMITS.maxHitCount)) {
            add(`${ep}.hitCount`, `連擊次數必須是 1～${LIMITS.maxHitCount} 的整數`);
          }
          if (typeof en.isBoss !== 'boolean') {
            add(`${ep}.isBoss`, 'Boss 標記必須是 true 或 false');
          }
          if (!SPRITE_IDS.includes(en.spriteId)) {
            add(`${ep}.spriteId`, `怪物圖片必須是支援的敵人圖集之一`);
          }

          const outEnemy = {
            id: eId,
            name: enName,
            element: en.element,
            hp: en.hp,
            atk: en.atk,
            cd: en.cd,
            initCd: en.initCd,
            hitCount: en.hitCount,
            isBoss: en.isBoss,
            spriteId: en.spriteId
          };
          if (en.tags !== undefined) {
            if (!Array.isArray(en.tags)) {
              add(`${ep}.tags`, 'tags 必須是陣列');
            } else {
              if (en.tags.length > LIMITS.maxTags) add(`${ep}.tags`, `標籤不可超過 ${LIMITS.maxTags} 個`);
              const seenTags = new Set();
              en.tags.forEach((t, ti) => {
                if (!validateTagValue(`${ep}.tags[${ti}]`, t, add)) return;
                if (seenTags.has(t)) add(`${ep}.tags[${ti}]`, `標籤重複：${t}`);
                else seenTags.add(t);
              });
              outEnemy.tags = clone(en.tags);
            }
          }
          if (en.skills !== undefined) {
            outEnemy.skills = validateSkills(ep, en.skills, add);
          }
          if (en.shouts !== undefined) {
            if (!isPlainObject(en.shouts)) {
              add(`${ep}.shouts`, 'shouts 必須是一個物件');
            } else {
              const outShouts = {};
              Object.keys(en.shouts).forEach(key => {
                if (!SHOUT_KEYS.includes(key)) {
                  add(`${ep}.shouts.${key}`, '不支援的喊話類型');
                  return;
                }
                const sv = normalizeText(en.shouts[key]);
                if (sv === undefined) return;
                if (typeof sv !== 'string') {
                  add(`${ep}.shouts.${key}`, '喊話必須是文字');
                  return;
                }
                if (sv.length > LIMITS.maxShoutLength) {
                  add(`${ep}.shouts.${key}`, `喊話不可超過 ${LIMITS.maxShoutLength} 字`);
                  return;
                }
                if (sv.length) outShouts[key] = sv;
              });
              if (Object.keys(outShouts).length) outEnemy.shouts = outShouts;
            }
          }
          outEnemies.push(outEnemy);
        });

        const outWave = { title, enemies: outEnemies };
        if (introText) outWave.introText = introText;
        if (clearText) outWave.clearText = clearText;
        if (w.clearWhen !== undefined) {
          if (!CLEAR_WHEN_VALUES.includes(w.clearWhen)) {
            add(`${wp}.clearWhen`, `通關條件必須是 ${CLEAR_WHEN_VALUES.join('、')} 之一`);
          }
          outWave.clearWhen = w.clearWhen;
        }
        if (w.effects !== undefined) {
          outWave.effects = validateWaveEffects(wp, w.effects, add);
        }
        waves.push(outWave);
      });
    }

    if (errors.length) return { ok: false, errors, value: null };

    return {
      ok: true,
      errors: [],
      value: {
        schemaVersion: SCHEMA_VERSION,
        id,
        name,
        subtitle,
        ...(openingText ? { openingText } : {}),
        ...(endingText ? { endingText } : {}),
        bgTheme: raw.bgTheme,
        waves
      }
    };
  }

  function validateManifestFiles(list) {
    const errors = [];
    const files = [];
    if (!Array.isArray(list)) {
      errors.push({ path: '', message: 'index.js 必須設定 window.JX3_DUNGEON_FILES 陣列' });
      return { ok: false, errors, files };
    }
    if (list.length > 200) errors.push({ path: '', message: '關卡檔數量不可超過 200' });
    const seen = new Set();
    list.forEach((file, i) => {
      if (typeof file !== 'string' || !FILE_PATTERN.test(file)) {
        errors.push({ path: `[${i}]`, message: `檔名「${String(file)}」不合法，只允許小寫英數字、底線、連字號與 .js` });
        return;
      }
      if (seen.has(file)) {
        errors.push({ path: `[${i}]`, message: `檔名重複：${file}` });
        return;
      }
      seen.add(file);
      files.push(file);
    });
    return { ok: errors.length === 0, errors, files };
  }

  function formatErrors(errors) {
    return (errors || []).map(e => `${e.path || '關卡'}：${e.message}`).join('\n');
  }

  function createEnemy(id = 'enemy_1') {
    return {
      id,
      name: '守關弟子',
      element: 'metal',
      hp: 12000,
      atk: 450,
      cd: 2,
      initCd: 2,
      hitCount: 1,
      isBoss: false,
      spriteId: 'enemy_guard',
      tags: [],
      skills: [],
      shouts: {}
    };
  }

  function createDungeon(id = 'new-level') {
    return {
      schemaVersion: SCHEMA_VERSION,
      id,
      name: '新關卡',
      subtitle: '',
      openingText: '',
      endingText: '',
      bgTheme: 'courtyard',
      waves: [
        {
          title: '第一波',
          introText: '',
          clearText: '',
          enemies: [createEnemy(`${id}_1a`)]
        }
      ]
    };
  }

  function serializeDungeonFile(raw) {
    const result = validateDungeon(raw);
    if (!result.ok) throw new Error(formatErrors(result.errors));
    return [
      '/* 劍網三・五行轉珠錄 — 關卡資料檔',
      ' * 由 tools/level-designer.html 產生；也可直接手動編輯。',
      ' * 放入 data/dungeons/ 後，請將檔名加入 data/dungeons/index.js。',
      ' */',
      `JX3Dungeons.register(${JSON.stringify(result.value, null, 2)});`,
      ''
    ].join('\n');
  }

  const api = {
    SCHEMA_VERSION,
    ID_PATTERN,
    FILE_PATTERN,
    BG_THEMES,
    ENEMY_ELEMENTS,
    ENEMY_SPRITES,
    LIMITS,
    isPlainObject,
    clone,
    getFileStem,
    fileForId,
    validateDungeon,
    validateManifestFiles,
    formatErrors,
    createEnemy,
    createDungeon,
    serializeDungeonFile
  };

  root.DungeonSchema = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
