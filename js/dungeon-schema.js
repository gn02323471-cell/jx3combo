/* =========================================================================
 * 資料模組：關卡格式、驗證與序列化（主遊戲與 tools/ 關卡設計器共用）
 * 依賴：無。以傳統 script 載入，掛載 window.DungeonSchema。
 * ========================================================================= */
(function (root) {
  'use strict';

  const SCHEMA_VERSION = 1;
  const ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/;
  const FILE_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}\.js$/;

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
    maxHitCount: 20
  };

  const BG_THEME_IDS = BG_THEMES.map(x => x.id);
  const ELEMENT_IDS = ENEMY_ELEMENTS.map(x => x.id);
  const SPRITE_IDS = ENEMY_SPRITES.map(x => x.id);

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function isIntegerInRange(v, min, max) {
    return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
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

          outEnemies.push({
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
          });
        });

        waves.push({ title, enemies: outEnemies });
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
      spriteId: 'enemy_guard'
    };
  }

  function createDungeon(id = 'new-level') {
    return {
      schemaVersion: SCHEMA_VERSION,
      id,
      name: '新關卡',
      subtitle: '',
      bgTheme: 'courtyard',
      waves: [
        {
          title: '第一波',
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
