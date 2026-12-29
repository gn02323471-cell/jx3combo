/* =========================================================================
 * tools/sprite-manager.js — 精靈圖與特效管理器（開發工具，主遊戲不載入）
 * 來源：index.html 內聯的精靈圖管理員（openSpriteManager / sp* / renderSpritePreview 呼叫端）
 * 依賴：../data/elements-sects.js（SECTS）、../data/sprites-atlas.js（SPRITE_REGISTRY / VFX_REGISTRY）、
 *       ../js/sprite-engine.js（getRegistryEntry / loadSpriteImage / autoLoadDefaultSprites / autoSliceSpriteSheet 等）、
 *       ../js/vfx-renderer.js（drawVfxAtlasFrame）、../js/sprite-preview.js（drawCharacter / renderSpritePreview）
 * 注意：renderSpritePreview 會讀取本檔的全域 spKey / spPreviewAnim / spPreviewRow / spPreviewStartTime。
 * ========================================================================= */

let spKey = 'sect_chunyang';
let spPreviewAnim = 'idle';
let spPreviewRow = 0;
let spPreviewStartTime = performance.now() / 1000;
const SP_ANIM_KEYS = ['idle', 'attack', 'skill', 'hurt', 'defeat'];

function showToast(msg) {
  const el = document.getElementById('toast'); if (!el) return;
  el.textContent = msg; el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2200);
}

function copyTextToClipboard(text, successMsg = '已複製 JSON') {
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    showToast(ok ? successMsg : '複製失敗，請手動選取複製');
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(fallback);
  } else fallback();
}

function spSyncToleranceUi(e) {
  const lbl = document.getElementById('sp-tol-label');
  const slider = document.getElementById('sp-tol');
  if (!lbl || !slider || !e) return;
  if (e.chromaKey === 'white_flood') {
    const val = e.floodThreshold ?? 240;
    slider.min = 200; slider.max = 252; slider.value = val;
    lbl.innerHTML = `白底閾值 (<span id="sp-tol-val">${val}</span>)`;
  } else {
    const val = e.tolerance ?? 35;
    slider.min = 0; slider.max = 120; slider.value = val;
    lbl.innerHTML = `容忍度 (<span id="sp-tol-val">${val}</span>)`;
  }
}

function spUpdateTolerance(val) {
  const e = getRegistryEntry(spKey); if (!e) return;
  if (e.chromaKey === 'white_flood') e.floodThreshold = val;
  else e.tolerance = val;
  const tv = document.getElementById('sp-tol-val'); if (tv) tv.textContent = val;
  invalidateEntryCaches(e);
}

function spSetPreviewAnim(a) { spPreviewAnim = a; spPreviewStartTime = performance.now() / 1000; spRenderPreviewControls(); }
function spSetPreviewRow(r) { spPreviewRow = r; spPreviewStartTime = performance.now() / 1000; spRenderPreviewControls(); }

function spRenderPreviewControls() {
  const wrap = document.getElementById('sp-preview-controls');
  const e = getRegistryEntry(spKey);
  if (!wrap || !e) return;
  if (e.sliceMode === 'vfx' && e.customRows?.length) {
    wrap.innerHTML = e.customRows.map((_, ri) =>
      `<button type="button" onclick="spSetPreviewRow(${ri})" class="px-2 py-0.5 rounded text-[10px] font-bold border ${spPreviewRow === ri ? 'border-[#f5d76e] bg-[#2c2519] text-[#f5d76e]' : 'border-white/15 bg-[#151a22] text-[#cbbfa6]'}">R${ri}</button>`
    ).join('');
  } else {
    wrap.innerHTML = SP_ANIM_KEYS.map(a =>
      `<button type="button" onclick="spSetPreviewAnim('${a}')" class="px-2 py-0.5 rounded text-[10px] font-bold border ${spPreviewAnim === a ? 'border-[#f5d76e] bg-[#2c2519] text-[#f5d76e]' : 'border-white/15 bg-[#151a22] text-[#cbbfa6]'}">${a}</button>`
    ).join('');
  }
}

function spUpdateAnimProp(a, prop, rawVal) {
  const e = getRegistryEntry(spKey); if (!e) return;
  if (!e.animations) e.animations = {};
  if (!e.animations[a]) e.animations[a] = { row: 0, startCol: 0, count: 1, fps: 6, loop: a === 'idle' };
  if (prop === 'frames') {
    const parsed = String(rawVal).split(',').map(s => s.trim()).filter(Boolean).map(Number).filter(n => Number.isInteger(n) && n >= 0);
    e.animations[a].frames = parsed.length ? parsed : null;
  } else if (prop === 'loop') {
    e.animations[a].loop = !!rawVal;
  } else {
    e.animations[a][prop] = Number(rawVal);
  }
  spPreviewStartTime = performance.now() / 1000;
}

function spSelectKey(k) {
  spKey = k; const e = getRegistryEntry(k); if (!e) return;
  spPreviewAnim = 'idle'; spPreviewRow = 0; spPreviewStartTime = performance.now() / 1000;
  document.getElementById('sp-url').value = e.url || '';
  document.getElementById('sp-chroma').value = e.chromaKey || 'none';
  spSyncToleranceUi(e);
  document.getElementById('sp-cols').value = e.cols || 4;
  document.getElementById('sp-rows').value = e.rows || 4;
  document.getElementById('sp-scale').value = e.scale || 1;
  document.getElementById('sp-flip').checked = !!e.flipX;
  document.getElementById('sp-debug').checked = !!e.debugBox;
  spRenderPreviewControls();

  document.getElementById('sp-anim-fields').innerHTML = SP_ANIM_KEYS.map(a => {
    const x = e.animations?.[a] || { row: 0, startCol: 0, count: 1, fps: 6, loop: a === 'idle' };
    const framesStr = Array.isArray(x.frames) ? x.frames.join(',') : '';
    return `<div class="sp-anim-card">
      <div class="sp-anim-card-head">
        <span class="sp-anim-name">${a}</span>
        <label class="text-[9px] text-[#cbbfa6] flex items-center gap-1 cursor-pointer"><input type="checkbox" ${x.loop !== false ? 'checked' : ''} onchange="spUpdateAnimProp('${a}','loop',this.checked)" class="accent-[#d4af37]"/>loop</label>
      </div>
      <div class="grid grid-cols-4 gap-1" title="row / startCol / count / fps">
        <input type="number" title="row" value="${x.row}" onchange="spUpdateAnimProp('${a}','row',this.value)" class="tool-input" />
        <input type="number" title="startCol" value="${x.startCol}" onchange="spUpdateAnimProp('${a}','startCol',this.value)" class="tool-input" />
        <input type="number" title="count" value="${x.count}" onchange="spUpdateAnimProp('${a}','count',this.value)" class="tool-input" />
        <input type="number" title="fps" value="${x.fps}" onchange="spUpdateAnimProp('${a}','fps',this.value)" class="tool-input" />
      </div>
      <input type="text" placeholder="frames 例: 0,2,3" value="${framesStr}" onchange="spUpdateAnimProp('${a}','frames',this.value)" class="tool-input sp-anim-frames" spellcheck="false" />
    </div>`;
  }).join('');
}

function spUpdateField(f, v) {
  const e = getRegistryEntry(spKey); if (!e) return;
  e[f] = v;
  if (f === 'url') loadSpriteImage(e, false);
  if (f === 'chromaKey') { invalidateEntryCaches(e); spSyncToleranceUi(e); }
}

function spAutoSlice() { autoSliceSpriteSheet(getRegistryEntry(spKey)); }

function spUploadFile(ev) {
  const f = ev.target.files?.[0]; if (!f) return;
  const u = URL.createObjectURL(f);
  document.getElementById('sp-url').value = u;
  spUpdateField('url', u);
  showToast('已載入 PNG');
  ev.target.value = '';
}

function spClearImage() {
  const e = getRegistryEntry(spKey); if (!e) return;
  document.getElementById('sp-url').value = '';
  spUpdateField('url', '');
  e.customFrames = null; e.customRows = null; e.cellW = null; e.cellH = null; e.expectedSize = null;
  invalidateEntryCaches(e);
  showToast('已還原預設圖集設定');
}

function spCopyJson() {
  // 工具頁位於 tools/，載入時把 './sect_*' 轉成 '../sect_*' 才能預覽；
  // 複製 JSON 時還原成 index.html 基準的 './sect_*' 路徑。
  const restoreUrl = (k, v) => {
    if (k.startsWith('_')) return undefined;
    if (k === 'url' && typeof v === 'string' && v.startsWith('../')) return './' + v.slice(3);
    return v;
  };
  copyTextToClipboard(JSON.stringify({ SPRITE_REGISTRY, VFX_REGISTRY }, restoreUrl, 2), '已複製 JSON（url 已還原為 index.html 基準路徑）');
}

/* data/sprites-atlas.js 的 url 以 index.html 為基準（'./sect_*'）；
 * 本頁在 tools/ 底下，載入前改寫為 '../sect_*'，僅影響此頁記憶體。 */
function adaptRegistryUrlsForTool() {
  const adapt = e => {
    if (e && typeof e.url === 'string' && e.url.startsWith('./')) e.url = '../' + e.url.slice(2);
  };
  Object.values(SPRITE_REGISTRY).forEach(adapt);
  Object.values(VFX_REGISTRY).forEach(adapt);
}

/* js/sprite-engine.js 自動切圖完成後的回呼（主遊戲不定義此函式） */
function onSpriteSheetSliced(entry) {
  if (entry === getRegistryEntry(spKey)) spSelectKey(spKey);
}

function resizePreviewCanvas() {
  const cv = document.getElementById('sp-preview-canvas'); if (!cv?.parentElement) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = cv.parentElement.clientWidth, h = cv.parentElement.clientHeight;
  if (!w || !h) return;
  const tw = Math.max(1, Math.floor(w * dpr)), th = Math.max(1, Math.floor(h * dpr));
  if (cv.width !== tw || cv.height !== th) {
    cv.width = tw; cv.height = th;
    cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

function previewLoop(nowMs) {
  resizePreviewCanvas();
  renderSpritePreview(nowMs / 1000);
  requestAnimationFrame(previewLoop);
}

function initSpriteManager() {
  const sel = document.getElementById('sp-key-select'); if (!sel) return;
  sel.innerHTML = '';
  Object.keys(SPRITE_REGISTRY).forEach(k => { sel.innerHTML += `<option value="${k}">[角色] ${SPRITE_REGISTRY[k].label}</option>`; });
  Object.keys(VFX_REGISTRY).forEach(k => { sel.innerHTML += `<option value="${k}">[特效] ${VFX_REGISTRY[k].label}</option>`; });
  sel.value = spKey;
  adaptRegistryUrlsForTool();
  autoLoadDefaultSprites();
  resizePreviewCanvas();
  spSelectKey(spKey);
  requestAnimationFrame(previewLoop);
}

window.addEventListener('resize', resizePreviewCanvas);
window.addEventListener('load', initSpriteManager);
