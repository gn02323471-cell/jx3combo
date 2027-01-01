/* =========================================================================
 * 敵方喊話／旁白盤面覆蓋層與打字機模組
 * 來源：敵方喊話改版計畫・S2b（全新檔案）
 *   - showBoardText({kind,text,speaker,subLabel,element})：填入覆蓋層 DOM 並以
 *     textContent 逐字輸出（SHOUT_TYPE_MS），同時 addLog 一筆；回傳的 Promise
 *     在玩家點「繼續」（或 auto-confirm／cancel）時 resolve。
 *     kind='narrative'：旁白，隱藏名牌列；kind='dialogue'：對話，顯示名牌
 *     （chip 底色 ELEMENTS[element].bg、邊框 .color，找不到用中性灰）。
 *     text 非字串或 trim 後空 → 立即 resolve；state.shoutAutoConfirm===true
 *     → 只記日誌、不顯示、不打字、立即 resolve。
 *   - 打字機狀態機（shoutPhase：idle→typing→done，同一顆按鈕）：
 *     typing＝按鈕「跳過」（點擊補齊全文轉 done）；done＝按鈕「繼續」
 *     （點擊隱藏覆蓋層並 resolve）；按鈕顯示起 300ms 內 disabled（setTimeout 啟用）。
 *     不註冊任何其他點擊／鍵盤監聽。
 *   - cancelPendingEnemyShout()：清計時器、隱藏覆蓋層、按鈕回「繼續」且 disabled、
 *     state.shoutActive=false，未決 Promise 一律 resolve（不懸空）。
 *   - showNarrativeText(text)：narrative 快捷包裝。
 *   - showWaveIntroSequence(wave)：先播 wave.introText，再依 state.enemies 順序
 *     逐一 await 存活敵人的 shouts.intro。
 *   - drainDefeatShouts()：整批取出 state.pendingDefeatShouts，依序 await 每位
 *     敵人的 shouts.onDefeat（以敵人當下 name／element 為名牌）。
 * 載入期相依：無（頂層僅取 DOM 按鈕登記一次監聽，script 標籤在 body 末）；
 *   位置在 js/enemy-telegraph.js 之後。
 * 執行期相依的全域：state（js/game-state.js）、addLog（js/rules-modal.js）、
 *   ELEMENTS（data/elements-sects.js）
 * ========================================================================= */

/* 打字機每字間隔（毫秒），每次追加 1 字；間隔常數集中此處。 */
const SHOUT_TYPE_MS = 20;

/* 模組狀態：打字計時器／按鈕啟用計時器／未決 resolve／狀態機階段／當前全文。 */
let shoutTimer = null;
let shoutEnableTimer = null;
let shoutResolve = null;
let shoutPhase = 'idle';
let shoutFullText = '';

/* 日誌用基本 HTML 跳脫（& < >）。 */
function shoutEscapeHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* 完成（打字自然播畢或點「跳過」）：停計時器、補齊全文、按鈕轉「繼續」轉 done。
 * 不改 disabled（若仍在 300ms 禁用期內，等既有 timeout 啟用即可）。 */
function finishShoutTyping() {
  if (shoutTimer) { clearInterval(shoutTimer); shoutTimer = null; }
  const textEl = document.getElementById('narrative-text');
  const btn = document.getElementById('narrative-continue-btn');
  if (textEl) textEl.textContent = shoutFullText;
  if (btn) btn.textContent = '繼續';
  shoutPhase = 'done';
}

/* 覆蓋層顯示與打字機主流程；回傳 Promise 於 confirm（或 auto-confirm／cancel）resolve。 */
function showBoardText(opts) {
  return new Promise(resolve => {
    const o = opts || {};
    if (typeof o.text !== 'string') { resolve(); return; }
    const full = o.text.trim();
    if (!full) { resolve(); return; }

    const escaped = shoutEscapeHtml(full);
    if (o.kind === 'dialogue') {
      const who = shoutEscapeHtml(o.speaker || '');
      const sub = (typeof o.subLabel === 'string' && o.subLabel) ? '・' + shoutEscapeHtml(o.subLabel) : '';
      addLog(`<span class="text-amber-300">[喊話] ${who}${sub}</span>：${escaped}`);
    } else {
      addLog(`<span class="text-amber-200">[旁白]</span>：${escaped}`);
    }

    if (state.shoutAutoConfirm === true) { resolve(); return; }

    const overlay = document.getElementById('narrative-overlay');
    const textEl = document.getElementById('narrative-text');
    const btn = document.getElementById('narrative-continue-btn');
    if (!overlay || !textEl || !btn) { resolve(); return; }
    if (shoutResolve) { const prev = shoutResolve; shoutResolve = null; prev(); }

    const row = document.getElementById('narrative-speaker');
    if (o.kind === 'dialogue') {
      if (row) row.style.display = '';
      const el = ELEMENTS[o.element] || null;
      const chip = document.getElementById('narrative-speaker-chip');
      if (chip) {
        chip.style.background = el ? el.bg : 'rgba(148,163,184,0.25)';
        chip.style.borderColor = el ? el.color : '#94a3b8';
      }
      const nameEl = document.getElementById('narrative-speaker-name');
      if (nameEl) nameEl.textContent = o.speaker || '';
      const subEl = document.getElementById('narrative-speaker-sub');
      if (subEl) subEl.textContent = o.subLabel || '';
    } else {
      if (row) row.style.display = 'none';
    }

    textEl.textContent = '';
    overlay.classList.remove('hidden');
    state.shoutActive = true;
    shoutPhase = 'typing';
    shoutFullText = full;
    btn.disabled = true;
    btn.textContent = '跳過';
    clearTimeout(shoutEnableTimer);
    shoutEnableTimer = setTimeout(() => { btn.disabled = false; shoutEnableTimer = null; }, 300);
    shoutResolve = resolve;

    if (shoutTimer) clearInterval(shoutTimer);
    let n = 0;
    shoutTimer = setInterval(() => {
      n += 1;
      textEl.textContent = full.slice(0, n);
      if (n >= full.length) finishShoutTyping();
    }, SHOUT_TYPE_MS);
  });
}

/* 同一顆按鈕的雙態點擊：typing→補齊全文；done→隱藏覆蓋層並 resolve。 */
function shoutOnContinueClick() {
  if (shoutPhase === 'typing') {
    finishShoutTyping();
    return;
  }
  if (shoutPhase === 'done') {
    const overlay = document.getElementById('narrative-overlay');
    if (overlay) overlay.classList.add('hidden');
    state.shoutActive = false;
    shoutPhase = 'idle';
    clearTimeout(shoutEnableTimer); shoutEnableTimer = null;
    const r = shoutResolve;
    shoutResolve = null;
    if (r) r();
  }
}

/* 載入期（script 於 body 末，DOM 已存在）登記唯一按鈕監聽。 */
const shoutContinueBtn = document.getElementById('narrative-continue-btn');
if (shoutContinueBtn) shoutContinueBtn.addEventListener('click', shoutOnContinueClick);

/* 中止一切未決喊話：清計時器、隱藏覆蓋層、按鈕回「繼續」且 disabled、resolve 不懸空。 */
function cancelPendingEnemyShout() {
  if (shoutTimer) { clearInterval(shoutTimer); shoutTimer = null; }
  clearTimeout(shoutEnableTimer); shoutEnableTimer = null;
  const overlay = document.getElementById('narrative-overlay');
  if (overlay) overlay.classList.add('hidden');
  const btn = document.getElementById('narrative-continue-btn');
  if (btn) { btn.disabled = true; btn.textContent = '繼續'; }
  state.shoutActive = false;
  shoutPhase = 'idle';
  shoutFullText = '';
  const r = shoutResolve;
  shoutResolve = null;
  if (r) r();
}

/* 旁白快捷包裝。 */
function showNarrativeText(text) {
  return showBoardText({ kind: 'narrative', text });
}

/* 波次開場：先播本波旁白，再依 state.enemies 順序逐一播存活敵人的入場喊話。 */
async function showWaveIntroSequence(wave) {
  if (!wave) return;
  await showNarrativeText(wave.introText);
  for (const en of (state.enemies || [])) {
    if (en && en.alive && en.shouts && typeof en.shouts.intro === 'string' && en.shouts.intro.trim()) {
      await showBoardText({ kind: 'dialogue', speaker: en.name, element: en.element, text: en.shouts.intro });
    }
  }
}

/* 擊倒喊話佇列：整批取出後依序播出（ splice 即刻清空，避免重入重複播）。 */
async function drainDefeatShouts() {
  if (!Array.isArray(state.pendingDefeatShouts)) return;
  const list = state.pendingDefeatShouts.splice(0, state.pendingDefeatShouts.length);
  for (const en of list) {
    if (en && en.shouts && typeof en.shouts.onDefeat === 'string' && en.shouts.onDefeat.trim()) {
      await showBoardText({ kind: 'dialogue', speaker: en.name, element: en.element, text: en.shouts.onDefeat });
    }
  }
}
