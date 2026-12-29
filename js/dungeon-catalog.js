/* =========================================================================
 * 資料模組：關卡目錄與動態載入
 * 依賴：js/dungeon-schema.js（window.DungeonSchema）
 * 載入方式：傳統 <script> 動態插入，不使用 fetch／ES module，可在 file:// 使用。
 * 對外：window.JX3Dungeons（register / loadAll / getAll / getById / getState）
 * ========================================================================= */
(function (root) {
  'use strict';

  const Schema = root.DungeonSchema;
  if (!Schema) throw new Error('DungeonSchema 尚未載入');

  const DEFAULT_BASE_PATH = './data/dungeons/';
  const LOAD_TIMEOUT_MS = 10000;

  let loadingCtx = null;
  const state = {
    status: 'idle', // idle | loading | ready | error
    entries: [],
    errors: [],
    fatalError: '',
    basePath: DEFAULT_BASE_PATH,
    promise: null
  };

  function setGameData() {
    root.DUNGEONS_DATA = state.entries.map(e => Schema.clone(e.data));
  }

  function register(raw) {
    if (!loadingCtx) {
      console.warn('[JX3Dungeons] register() 只能在載入關卡檔時呼叫，已忽略未註冊資料');
      return false;
    }
    const result = Schema.validateDungeon(raw, { expectedId: loadingCtx.stem });
    if (result.ok) {
      loadingCtx.registrations.push(result.value);
      return true;
    }
    loadingCtx.errors.push(...result.errors.map(e => ({
      file: loadingCtx.file,
      path: e.path,
      message: e.message
    })));
    return false;
  }

  function loadStageFile(file, basePath) {
    return new Promise(resolve => {
      const stem = Schema.getFileStem(file);
      const ctx = {
        file,
        stem,
        registrations: [],
        errors: [],
        done: false
      };

      const script = document.createElement('script');
      script.src = basePath + file;
      script.async = false;
      script.dataset.jx3Dungeon = stem;

      let timer = null;
      const finish = (kind, detail = '') => {
        if (ctx.done) return;
        ctx.done = true;
        clearTimeout(timer);
        script.onload = null;
        script.onerror = null;
        if (loadingCtx === ctx) loadingCtx = null;

        if (kind === 'error') {
          ctx.errors.push({ file, path: '', message: detail || '找不到檔案或無法載入' });
        } else if (kind === 'timeout') {
          ctx.errors.push({ file, path: '', message: `載入逾時（超過 ${LOAD_TIMEOUT_MS / 1000} 秒）` });
        } else if (ctx.registrations.length === 0) {
          ctx.errors.push({ file, path: '', message: '檔案載入後沒有呼叫 JX3Dungeons.register(...)，可能有語法或執行錯誤' });
        } else if (ctx.registrations.length > 1) {
          ctx.errors.push({ file, path: '', message: '每個關卡檔只能呼叫一次 JX3Dungeons.register(...)' });
        }
        resolve(ctx);
      };

      script.onload = () => finish('load');
      script.onerror = () => finish('error');
      timer = setTimeout(() => finish('timeout'), LOAD_TIMEOUT_MS);

      loadingCtx = ctx;
      document.head.appendChild(script);
    });
  }

  function logError(err, skipped) {
    const where = `${err.file || 'index.js'}${err.path ? ' → ' + err.path : ''}`;
    const prefix = skipped ? '[JX3Dungeons] 已跳過：' : '[JX3Dungeons] 錯誤：';
    console.warn(`${prefix}${where}：${err.message}`);
  }

  async function doLoad(basePath) {
    state.status = 'loading';
    state.entries = [];
    state.errors = [];
    state.fatalError = '';
    state.basePath = basePath;

    // 重新載入時先移除舊的關卡 script 標籤，避免殘留或重複執行
    document.querySelectorAll('script[data-jx3-dungeon]').forEach(el => el.remove());

    await new Promise(resolve => setTimeout(resolve, 0));

    const manifestRaw = root.JX3_DUNGEON_FILES;
    if (!Array.isArray(manifestRaw)) {
      state.fatalError = '找不到關卡註冊表：data/dungeons/index.js 必須設定 window.JX3_DUNGEON_FILES 陣列';
      console.error(`[JX3Dungeons] ${state.fatalError}`);
      state.status = 'error';
      setGameData();
      return snapshot();
    }

    const manifest = Schema.validateManifestFiles(manifestRaw);
    manifest.errors.forEach(e => {
      const err = { file: 'index.js', path: e.path, message: e.message };
      state.errors.push(err);
      logError(err, true);
    });

    for (const file of manifest.files) {
      const ctx = await loadStageFile(file, basePath);
      if (ctx.errors.length) {
        ctx.errors.forEach(err => logError(err, true));
        state.errors.push(...ctx.errors);
        continue;
      }
      const data = ctx.registrations[0];
      if (state.entries.some(e => e.data.id === data.id)) {
        const err = { file, path: 'id', message: `關卡 ID 重複：${data.id}，已略過此檔` };
        logError(err, true);
        state.errors.push(err);
        continue;
      }
      state.entries.push({ file, data });
    }

    if (state.entries.length === 0) {
      state.fatalError = manifest.files.length
        ? '沒有載入到任何有效關卡，請檢查 console 的錯誤說明'
        : '關卡清單是空的，請在 data/dungeons/index.js 加入關卡檔名';
      console.error(`[JX3Dungeons] ${state.fatalError}`);
      state.status = 'error';
    } else {
      if (state.errors.length) {
        console.warn(`[JX3Dungeons] 已載入 ${state.entries.length} 個有效關卡，略過 ${state.errors.length} 項錯誤（詳見上方訊息）`);
      }
      state.status = 'ready';
    }
    setGameData();
    return snapshot();
  }

  function snapshot() {
    return {
      status: state.status,
      entries: state.entries.map(e => ({ file: e.file, data: Schema.clone(e.data) })),
      errors: state.errors.map(e => ({ ...e })),
      fatalError: state.fatalError,
      basePath: state.basePath
    };
  }

  function loadAll(options = {}) {
    const basePath = options.basePath || state.basePath || DEFAULT_BASE_PATH;
    const force = !!options.force;

    if (state.promise) return state.promise;
    if (state.status === 'ready' && !force) return Promise.resolve(snapshot());

    state.promise = doLoad(basePath).finally(() => {
      state.promise = null;
    });
    return state.promise;
  }

  function getAll() {
    return state.entries.map(e => ({ file: e.file, data: Schema.clone(e.data) }));
  }

  function getById(id) {
    const found = state.entries.find(e => e.data.id === id);
    return found ? { file: found.file, data: Schema.clone(found.data) } : null;
  }

  function getState() {
    return snapshot();
  }

  const api = {
    register,
    loadAll,
    getAll,
    getById,
    getState
  };

  root.JX3Dungeons = api;
})(typeof window !== 'undefined' ? window : globalThis);
