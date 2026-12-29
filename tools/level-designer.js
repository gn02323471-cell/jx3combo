/* =========================================================================
 * tools/level-designer.js — 關卡設計器（開發工具，主遊戲不載入）
 * 依賴：../js/dungeon-schema.js（window.DungeonSchema）、
 *       ../data/dungeons/index.js（window.JX3_DUNGEON_FILES）、
 *       ../js/dungeon-catalog.js（window.JX3Dungeons）
 * 草稿儲存：localStorage key「jx3combo:level-designer:draft:v1」（僅本工具使用）
 * ========================================================================= */
(function () {
  'use strict';

  const Schema = window.DungeonSchema;
  if (!Schema) { alert('DungeonSchema 模組未載入，無法啟動關卡設計器'); return; }

  const DRAFT_KEY = 'jx3combo:level-designer:draft:v1';
  const EXISTING_BASE_PATH = '../data/dungeons/';

  const state = {
    draft: null,
    editingExistingId: null,
    existing: [],
    existingStatus: 'loading',
    existingError: '',
    existingErrors: [],
    savedAt: null,
    validation: { ok: false, errors: [], value: null }
  };

  const $ = id => document.getElementById(id);

  function toast(msg) {
    const el = $('toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function copyTextToClipboard(text, successMsg) {
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      toast(ok ? successMsg : '複製失敗，請手動選取輸出預覽複製');
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(() => toast(successMsg)).catch(fallback);
    } else fallback();
  }

  /* ---------------------------------------------------------------------
   * 草稿存取（只使用本工具自己的 key，主遊戲完全不讀）
   * --------------------------------------------------------------------- */
  function saveDraft() {
    state.savedAt = new Date();
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        v: 1,
        editingExistingId: state.editingExistingId,
        draft: state.draft,
        savedAt: state.savedAt.toISOString()
      }));
    } catch (e) {
      /* localStorage 不可用時仍可編輯與下載，只是不保存草稿 */
    }
    renderDraftState();
  }

  function restoreDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (!saved || saved.v !== 1 || !Schema.isPlainObject(saved.draft)) return false;
      const draft = saved.draft;
      if (!Array.isArray(draft.waves)) draft.waves = [];
      state.draft = draft;
      state.editingExistingId = typeof saved.editingExistingId === 'string' && saved.editingExistingId ? saved.editingExistingId : null;
      state.savedAt = saved.savedAt ? new Date(saved.savedAt) : null;
      return true;
    } catch (e) {
      return false;
    }
  }

  function renderDraftState() {
    const el = $('ld-draft-state'); if (!el) return;
    if (state.savedAt && !isNaN(state.savedAt.getTime())) {
      const t = state.savedAt;
      const pad = n => String(n).padStart(2, '0');
      el.textContent = `草稿已存本機（${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}）`;
    } else {
      el.textContent = '草稿尚未儲存';
    }
  }

  /* ---------------------------------------------------------------------
   * 建立／複製／載入
   * --------------------------------------------------------------------- */
  function existingIds() {
    return new Set(state.existing.map(e => e.data.id));
  }

  function uniqueId(base) {
    const taken = existingIds();
    if (state.draft && state.draft.id) taken.add(state.draft.id);
    let candidate = String(base || 'new-level').toLowerCase().replace(/[^a-z0-9_-]/g, '_').replace(/^[_-]+/, '') || 'new-level';
    if (candidate.length > 36) candidate = candidate.slice(0, 36);
    if (!taken.has(candidate)) return candidate;
    let n = 2;
    while (taken.has(`${candidate}_${n}`)) n++;
    return `${candidate}_${n}`;
  }

  function createNewDraft() {
    const d = Schema.createDungeon('new-level');
    d.id = uniqueId('new-level');
    d.waves[0].enemies[0].id = 'enemy_1';
    return d;
  }

  function collectEnemyIds() {
    const ids = new Set();
    (state.draft.waves || []).forEach(w => (w.enemies || []).forEach(en => { if (en && typeof en.id === 'string') ids.add(en.id); }));
    return ids;
  }

  function nextEnemyId() {
    const ids = collectEnemyIds();
    let n = ids.size + 1;
    while (ids.has(`enemy_${n}`)) n++;
    return `enemy_${n}`;
  }

  function newEnemy() {
    const e = Schema.createEnemy(nextEnemyId());
    return e;
  }

  function replaceDraft(next, editingExistingId, message) {
    state.draft = next;
    state.editingExistingId = editingExistingId || null;
    saveDraft();
    renderAll();
    if (message) toast(message);
  }

  function handleNewDungeon() {
    if (!window.confirm('新增關卡會清空目前編輯中的內容（草稿會被取代），確定嗎？')) return;
    replaceDraft(createNewDraft(), null, '已新增空白關卡');
  }

  function handleDuplicate() {
    const src = state.draft;
    const copy = Schema.clone(src);
    copy.id = uniqueId(`${src.id || 'dungeon'}_copy`);
    const baseName = String(copy.name || '新關卡');
    copy.name = (baseName.length > 34 ? baseName.slice(0, 34) : baseName) + '（複製）';
    const enemyIds = new Set();
    (copy.waves || []).forEach(w => (w.enemies || []).forEach(en => {
      let base = String(en.id || 'enemy').toLowerCase().replace(/[^a-z0-9_-]/g, '_').replace(/^[_-]+/, '') || 'enemy';
      if (base.length > 30) base = base.slice(0, 30);
      let id = base; let n = 2;
      while (enemyIds.has(id)) { id = `${base}_${n}`; n++; }
      enemyIds.add(id); en.id = id;
    }));
    replaceDraft(copy, null, `已複製為新關卡（ID：${copy.id}）`);
  }

  function handleLoadExisting(id) {
    const entry = state.existing.find(e => e.data.id === id);
    if (!entry) return toast('找不到這個關卡');
    if (!window.confirm(`載入既有關卡「${entry.data.name}」會取代目前編輯中的草稿，確定嗎？`)) return;
    const draft = Schema.clone(entry.data);
    replaceDraft(draft, entry.data.id, `已載入「${entry.data.name}」，ID 已鎖定`);
  }

  /* ---------------------------------------------------------------------
   * 既有關卡清單（data/dungeons/）
   * --------------------------------------------------------------------- */
  function loadExisting(force) {
    state.existingStatus = 'loading';
    state.existingError = '';
    renderExisting();
    if (!window.JX3Dungeons) {
      state.existingStatus = 'error';
      state.existingError = 'JX3Dungeons 目錄模組未載入';
      renderExisting();
      return;
    }
    window.JX3Dungeons.loadAll({ basePath: EXISTING_BASE_PATH, force: !!force })
      .then(snap => {
        state.existing = snap.entries;
        state.existingErrors = snap.errors || [];
        if (snap.status === 'ready') {
          state.existingStatus = 'ready';
          state.existingError = '';
        } else {
          state.existingStatus = 'error';
          state.existingError = snap.fatalError || '沒有載入到有效關卡';
        }
        renderExisting();
        updateOutput(); // 既有 ID 清單可能影響重複 ID 檢查
      })
      .catch(err => {
        state.existingStatus = 'error';
        state.existingError = '載入既有關卡時發生錯誤';
        console.error('[level-designer] 載入既有關卡失敗', err);
        renderExisting();
      });
  }

  function renderExisting() {
    const stateEl = $('ld-existing-state');
    const listEl = $('ld-existing-list');
    if (!stateEl || !listEl) return;

    if (state.existingStatus === 'loading') {
      stateEl.textContent = '載入中…';
      listEl.innerHTML = '<div class="ld-empty">正在讀取 data/dungeons/index.js 與關卡檔…</div>';
      return;
    }
    if (state.existingStatus === 'error') {
      stateEl.textContent = '載入失敗';
      listEl.innerHTML = `<div class="ld-empty"><div style="color:#fca5a5;font-weight:700;margin-bottom:8px;">${esc(state.existingError)}</div>` +
        `<button type="button" class="tool-btn tool-btn-sm" data-action="retry-existing">重新載入</button></div>`;
      return;
    }
    stateEl.textContent = state.existingErrors.length
      ? `已載入 ${state.existing.length} 個（另有 ${state.existingErrors.length} 項錯誤）`
      : `已載入 ${state.existing.length} 個關卡`;
    if (!state.existing.length) {
      listEl.innerHTML = '<div class="ld-empty">資料夾目前沒有有效關卡。</div>';
      return;
    }
    listEl.innerHTML = state.existing.map(entry => {
      const d = entry.data;
      const isCurrent = state.editingExistingId === d.id;
      return `<div class="ld-existing-item ${isCurrent ? 'is-current' : ''}">
        <div style="min-width:0;">
          <div class="ld-existing-name">${esc(d.name)} <code>${esc(entry.file)}</code></div>
          <div class="ld-existing-meta">ID：${esc(d.id)}・${d.waves.length} 波・主題 ${esc(d.bgTheme)}</div>
        </div>
        <button type="button" class="tool-btn tool-btn-sm" data-action="load-existing" data-id="${esc(d.id)}" ${isCurrent ? 'disabled' : ''}>${isCurrent ? '編輯中' : '載入'}</button>
      </div>`;
    }).join('');
  }

  /* ---------------------------------------------------------------------
   * 渲染編輯器
   * --------------------------------------------------------------------- */
  function renderMeta() {
    const d = state.draft;
    const locked = !!state.editingExistingId;
    const idEl = $('ld-id');
    idEl.value = d.id ?? '';
    idEl.disabled = locked;
    $('ld-name').value = d.name ?? '';
    $('ld-subtitle').value = d.subtitle ?? '';
    $('ld-bgTheme').value = d.bgTheme ?? 'courtyard';
    $('ld-dup-btn').disabled = false;
    renderIdHelp();
  }

  function renderIdHelp() {
    const el = $('ld-id-help'); if (!el) return;
    if (state.editingExistingId) {
      el.innerHTML = `正在編輯既有關卡 <code>${esc(state.editingExistingId)}</code>：ID 已鎖定，下載時會輸出 <code>${esc(Schema.fileForId(state.editingExistingId))}</code>（可用來更新資料夾中的同名檔案）。若要建立新 ID，請按「複製為新關卡」或「新增關卡」。`;
    } else {
      el.innerHTML = 'ID 只允許小寫英數字、底線、連字號（1～40 字元），必須與檔名一致；下載檔名為 <code>&lt;id&gt;.js</code>。';
    }
  }

  function enemySelect(field, options, current) {
    return `<select class="tool-select" data-field="${field}">` +
      options.map(o => `<option value="${esc(o.id)}" ${o.id === current ? 'selected' : ''}>${esc(o.name)}</option>`).join('') +
      '</select>';
  }

  function renderWaves() {
    const wrap = $('ld-waves'); if (!wrap) return;
    const waves = state.draft.waves || [];
    if (!waves.length) {
      wrap.innerHTML = '<div class="ld-empty">目前沒有波次，請按右上角「＋ 新增波次」。</div>';
      return;
    }
    wrap.innerHTML = waves.map((w, wi) => {
      const enemies = Array.isArray(w.enemies) ? w.enemies : [];
      const enemyRows = enemies.map((en, ei) => `
        <div class="ld-enemy-row" data-wave="${wi}" data-enemy="${ei}">
          <input class="tool-input" data-field="id" value="${esc(en.id ?? '')}" placeholder="enemy_id" spellcheck="false" autocomplete="off" />
          <input class="tool-input" data-field="name" value="${esc(en.name ?? '')}" placeholder="敵人名稱" autocomplete="off" />
          <select class="tool-select" data-field="element">${Schema.ENEMY_ELEMENTS.map(o => `<option value="${o.id}" ${o.id === en.element ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>
          <input class="tool-input" type="number" data-field="hp" min="1" max="${Schema.LIMITS.maxHp}" step="1" value="${esc(en.hp ?? '')}" />
          <input class="tool-input" type="number" data-field="atk" min="1" max="${Schema.LIMITS.maxAtk}" step="1" value="${esc(en.atk ?? '')}" />
          <input class="tool-input" type="number" data-field="cd" min="1" max="${Schema.LIMITS.maxCd}" step="1" value="${esc(en.cd ?? '')}" />
          <input class="tool-input" type="number" data-field="initCd" min="1" max="${Schema.LIMITS.maxInitCd}" step="1" value="${esc(en.initCd ?? '')}" />
          <input class="tool-input" type="number" data-field="hitCount" min="1" max="${Schema.LIMITS.maxHitCount}" step="1" value="${esc(en.hitCount ?? '')}" />
          <label class="ld-check"><input type="checkbox" data-field="isBoss" ${en.isBoss ? 'checked' : ''} />Boss</label>
          <select class="tool-select" data-field="spriteId">${Schema.ENEMY_SPRITES.map(o => `<option value="${o.id}" ${o.id === en.spriteId ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>
          <button type="button" class="ld-icon-btn" data-action="remove-enemy" data-wave="${wi}" data-enemy="${ei}" title="刪除敵人" ${enemies.length <= 1 ? 'disabled' : ''}>×</button>
        </div>`).join('');

      return `<div class="ld-wave" data-wave-index="${wi}">
        <div class="ld-wave-head">
          <div class="ld-wave-title-wrap">
            <span class="ld-wave-no">第 ${wi + 1} 波</span>
            <input class="tool-input" data-wave="${wi}" data-field="title" value="${esc(w.title ?? '')}" placeholder="波次名稱" autocomplete="off" />
          </div>
          <div class="tool-row">
            <button type="button" class="tool-btn tool-btn-sm" data-action="add-enemy" data-wave="${wi}">＋ 敵人</button>
            <button type="button" class="tool-btn tool-btn-sm tool-btn-danger" data-action="remove-wave" data-wave="${wi}" ${waves.length <= 1 ? 'disabled' : ''}>刪除波次</button>
          </div>
        </div>
        <div class="ld-enemy-grid-head">
          <span>敵人 ID</span><span>名稱</span><span>五行</span><span>血量</span><span>攻擊</span><span>冷卻</span><span>初始冷卻</span><span>連擊</span><span>Boss</span><span>怪物圖片</span><span></span>
        </div>
        ${enemyRows || '<div class="ld-empty">這個波次沒有敵人，請按「＋ 敵人」。</div>'}
      </div>`;
    }).join('');
  }

  /* ---------------------------------------------------------------------
   * 驗證與輸出
   * --------------------------------------------------------------------- */
  function validateAll() {
    const result = Schema.validateDungeon(state.draft);
    const errors = result.errors.slice();
    if (result.ok) {
      const duplicateExisting = state.existing.some(e => e.data.id === result.value.id && e.data.id !== state.editingExistingId);
      if (duplicateExisting) {
        errors.push({ path: 'id', message: `資料夾已有 ID 為「${result.value.id}」的關卡；若要修改它請直接從右側載入，或改用其他 ID（下載會覆蓋同名檔案）` });
      }
    }
    const ok = errors.length === 0 && result.ok;
    state.validation = { ok, errors, value: ok ? result.value : null };
    return state.validation;
  }

  function buildOutputText() {
    const v = validateAll();
    if (v.ok) return Schema.serializeDungeonFile(state.draft);
    return [
      '/* 尚未通過驗證，暫不產生可下載的關卡檔。',
      ' * 請先修正右側列出的錯誤；以下為目前編輯內容：',
      ' */',
      JSON.stringify(state.draft, null, 2),
      ''
    ].join('\n');
  }

  function updateOutput() {
    const v = validateAll();
    const errorsEl = $('ld-errors');
    const outEl = $('ld-output');
    const nameEl = $('ld-file-name');
    const dlBtn = $('ld-download-btn');
    const copyBtn = $('ld-copy-btn');

    if (errorsEl) {
      if (v.ok) {
        errorsEl.innerHTML = '<div class="tool-ok-box">✓ 驗證通過，可以下載或複製 .js 檔</div>';
      } else {
        errorsEl.innerHTML = `<ul class="tool-error-list">${v.errors.map(e => `<li><b>${esc(e.path || '關卡')}</b>：${esc(e.message)}</li>`).join('')}</ul>`;
      }
    }
    if (outEl) outEl.value = buildOutputText();
    if (nameEl) {
      const id = typeof state.draft.id === 'string' ? state.draft.id.trim() : '';
      nameEl.textContent = Schema.ID_PATTERN.test(id) ? `輸出檔名：${Schema.fileForId(id)}` : '輸出檔名：ID 尚未通過驗證';
    }
    if (dlBtn) { dlBtn.disabled = !v.ok; dlBtn.classList.toggle('is-disabled', !v.ok); }
    if (copyBtn) { copyBtn.disabled = !v.ok; copyBtn.classList.toggle('is-disabled', !v.ok); }
  }

  function markDirty() {
    saveDraft();
    updateOutput();
  }

  function handleDownload() {
    const v = validateAll();
    if (!v.ok) {
      updateOutput();
      return toast('尚有欄位未通過驗證，請先修正');
    }
    const text = Schema.serializeDungeonFile(state.draft);
    const blob = new Blob([text], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = Schema.fileForId(v.value.id);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast(`已下載 ${Schema.fileForId(v.value.id)}`);
  }

  function handleCopy() {
    const v = validateAll();
    if (!v.ok) {
      updateOutput();
      return toast('尚有欄位未通過驗證，請先修正');
    }
    copyTextToClipboard(Schema.serializeDungeonFile(state.draft), '已複製關卡 JS');
  }

  /* ---------------------------------------------------------------------
   * 事件
   * --------------------------------------------------------------------- */
  function bindEvents() {
    $('ld-new-btn').addEventListener('click', handleNewDungeon);
    $('ld-dup-btn').addEventListener('click', handleDuplicate);
    $('ld-add-wave-btn').addEventListener('click', () => {
      const waves = state.draft.waves || (state.draft.waves = []);
      waves.push({ title: `第 ${waves.length + 1} 波`, enemies: [newEnemy()] });
      saveDraft(); renderWaves(); markDirty();
    });
    $('ld-download-btn').addEventListener('click', handleDownload);
    $('ld-copy-btn').addEventListener('click', handleCopy);

    $('ld-id').addEventListener('input', e => {
      if (state.editingExistingId) return;
      state.draft.id = e.target.value;
      markDirty();
    });
    $('ld-name').addEventListener('input', e => { state.draft.name = e.target.value; markDirty(); });
    $('ld-subtitle').addEventListener('input', e => { state.draft.subtitle = e.target.value; markDirty(); });
    $('ld-bgTheme').addEventListener('change', e => { state.draft.bgTheme = e.target.value; markDirty(); });

    const wavesEl = $('ld-waves');
    wavesEl.addEventListener('input', handleWaveFieldChange);
    wavesEl.addEventListener('change', handleWaveFieldChange);
    wavesEl.addEventListener('click', handleWavesClick);

    $('ld-existing-list').addEventListener('click', e => {
      const btn = e.target.closest('[data-action]'); if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'load-existing') handleLoadExisting(btn.dataset.id);
      else if (action === 'retry-existing') loadExisting(true);
    });
  }

  function readFieldValue(el) {
    if (el.type === 'checkbox') return el.checked;
    const f = el.dataset.field;
    if (['hp', 'atk', 'cd', 'initCd', 'hitCount'].includes(f)) {
      return el.value === '' ? NaN : Number(el.value);
    }
    return el.value;
  }

  function handleWaveFieldChange(e) {
    const el = e.target.closest('[data-field]'); if (!el) return;
    const waveIdx = Number(el.dataset.wave);
    const wave = state.draft.waves?.[waveIdx];
    if (!wave) return;
    const field = el.dataset.field;
    const enemyIdx = el.dataset.enemy !== undefined ? Number(el.dataset.enemy) : -1;
    const value = readFieldValue(el);
    if (enemyIdx < 0) {
      wave[field] = value;
    } else {
      if (!Array.isArray(wave.enemies)) wave.enemies = [];
      const enemy = wave.enemies[enemyIdx]; if (!enemy) return;
      enemy[field] = value;
    }
    markDirty();
  }

  function handleWavesClick(e) {
    const btn = e.target.closest('[data-action]'); if (!btn) return;
    const action = btn.dataset.action;
    const waveIdx = Number(btn.dataset.wave);
    const waves = state.draft.waves || [];
    const wave = waves[waveIdx];
    if (!wave) return;

    if (action === 'add-enemy') {
      if (!Array.isArray(wave.enemies)) wave.enemies = [];
      wave.enemies.push(newEnemy());
      saveDraft(); renderWaves(); markDirty();
    } else if (action === 'remove-enemy') {
      const ei = Number(btn.dataset.enemy);
      if (Array.isArray(wave.enemies) && wave.enemies.length > 1) {
        wave.enemies.splice(ei, 1);
        saveDraft(); renderWaves(); markDirty();
      }
    } else if (action === 'remove-wave') {
      if (waves.length > 1) {
        waves.splice(waveIdx, 1);
        saveDraft(); renderWaves(); markDirty();
      }
    }
  }

  function renderAll() {
    renderDraftState();
    renderMeta();
    renderWaves();
    renderExisting();
    updateOutput();
  }

  function init() {
    // 背景主題選項
    const bg = $('ld-bgTheme');
    bg.innerHTML = Schema.BG_THEMES.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');

    if (!restoreDraft()) {
      state.draft = createNewDraft();
      state.editingExistingId = null;
      saveDraft();
    }
    bindEvents();
    renderAll();
    loadExisting(false);
  }

  window.LD = { retryExisting: () => loadExisting(true) };
  init();
})();
