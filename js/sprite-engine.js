/* =========================================================================
 * 繪製模組：精靈圖載入、去背、自動切圖與正規化快取
 * 來源：index.html 內聯 script 第 3 節（已拆分）
 * 依賴：全域 SPRITE_REGISTRY / VFX_REGISTRY（來自 data/sprites-atlas.js）、
 *       showToast（主遊戲與 tools/ 精靈圖管理器各自提供）；主遊戲戰鬥中另於執行期
 *       存取 state / updateHud（以 typeof 防護，工具頁不需載入戰鬥模組）。
 *       自動切圖完成後若存在全域 onSpriteSheetSliced(entry) 會呼叫（精靈圖管理器用）。
 * ========================================================================= */

function getRegistryEntry(k) { return SPRITE_REGISTRY[k] || VFX_REGISTRY[k] || null; }

function invalidateEntryCaches(entry) {
  if (!entry) return;
  entry._processedCanvas = null;
  entry._processedKey = '';
  entry._normCache = {};
}

function loadSpriteImage(entry, silent = false) {
  if (!entry || !entry.url) {
    if (entry) { entry._img = null; entry._loadFailed = false; invalidateEntryCaches(entry); }
    return;
  }
  const img = new Image();
  // 僅對跨網域 http(s) URL 啟用 crossOrigin，避免 file:// 或相對路徑載入被擋
  if (/^https?:\/\//i.test(entry.url)) {
    try {
      if (new URL(entry.url, window.location.href).origin !== window.location.origin) {
        img.crossOrigin = 'anonymous';
      }
    } catch (e) {}
  }
  entry._loadFailed = false;
  img.onload = () => {
    entry._img = img;
    entry._loadFailed = false;
    invalidateEntryCaches(entry);
    // 上傳不同尺寸圖片時清除舊 Atlas，避免錯位
    if (entry.expectedSize && (img.naturalWidth !== entry.expectedSize.w || img.naturalHeight !== entry.expectedSize.h)) {
      const sx = img.naturalWidth / entry.expectedSize.w;
      const sy = img.naturalHeight / entry.expectedSize.h;
      if (entry.customRows && Math.abs(sx - sy) < 0.005) {
        entry.customRows = entry.customRows.map(r => r.map(f => ({
          x: Math.round(f.x * sx), y: Math.round(f.y * sy),
          w: Math.max(1, Math.round(f.w * sx)), h: Math.max(1, Math.round(f.h * sy))
        })));
        if (entry.cellW) entry.cellW = Math.round(entry.cellW * sx);
        if (entry.cellH) entry.cellH = Math.round(entry.cellH * sy);
        entry._normScale = (entry._normScale || 1) * sx;
        entry.expectedSize = { w: img.naturalWidth, h: img.naturalHeight };
      } else if (entry.customRows && !entry._userUploadedSameSizeNotified) {
        entry.customRows = null;
        entry.customFrames = null;
        entry.cellW = null;
        entry.cellH = null;
        entry.expectedSize = null;
        if (!silent) showToast(`已載入 PNG（${img.naturalWidth}×${img.naturalHeight}），尺寸與預設圖集不同，請按「自動切圖」`);
      }
    }
    if (entry === VFX_REGISTRY.tianceVfx && typeof state !== 'undefined' && state.screen === 'battle' && typeof updateHud === 'function') updateHud();
  };
  img.onerror = () => {
    entry._img = null;
    entry._loadFailed = true;
    invalidateEntryCaches(entry);
    if (!silent) showToast('圖片載入失敗，維持向量圖');
  };
  img.src = entry.url;
}

// 四邊緣 BFS 洪水填充去背 + 邊緣輕微羽化降白邊（保護淺白藍道袍不被挖空）
function applyWhiteFloodFill(imgData, w, h, threshold = 240) {
  const d = imgData.data;
  const n = w * h;
  const visited = new Uint8Array(n);
  const removed = new Uint8Array(n);
  const stack = new Int32Array(n);
  let sp = 0;

  const isBgCandidate = (idx) => {
    const p = idx * 4;
    if (d[p + 3] <= 10) return true;
    return d[p] >= threshold && d[p + 1] >= threshold && d[p + 2] >= threshold;
  };
  const pushIf = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (visited[idx]) return;
    if (isBgCandidate(idx)) {
      visited[idx] = 1;
      stack[sp++] = idx;
    }
  };

  for (let x = 0; x < w; x++) { pushIf(x, 0); pushIf(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { pushIf(0, y); pushIf(w - 1, y); }

  while (sp > 0) {
    const idx = stack[--sp];
    const p = idx * 4;
    if (d[p + 3] > 0) { d[p + 3] = 0; removed[idx] = 1; }
    const x = idx % w, y = (idx - x) / w;
    pushIf(x + 1, y); pushIf(x - 1, y); pushIf(x, y + 1); pushIf(x, y - 1);
  }

  // 輕微邊緣羽化降白邊
  const featherLow = Math.max(150, threshold - 55);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (removed[idx]) continue;
      const p = idx * 4;
      if (d[p + 3] === 0) continue;
      if (removed[idx - 1] || removed[idx + 1] || removed[idx - w] || removed[idx + w]) {
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum >= featherLow && (mx - mn) < 38) {
          const t = Math.min(1, (lum - featherLow) / Math.max(1, threshold - featherLow));
          d[p + 3] = Math.round(d[p + 3] * (1 - 0.65 * t));
        }
      }
    }
  }
}

function getProcessedSpriteSource(entry) {
  if (!entry || !entry._img || !entry._img.complete || !entry._img.naturalWidth) return null;
  if (entry.chromaKey === 'none') return entry._img;
  const param = entry.chromaKey === 'white_flood' ? (entry.floodThreshold ?? 240) : (entry.tolerance ?? 35);
  const key = `${entry.url}|${entry.chromaKey}|${param}`;
  if (entry._processedCanvas && entry._processedKey === key) return entry._processedCanvas;
  const w = entry._img.naturalWidth, h = entry._img.naturalHeight; if (!w || !h) return entry._img;
  const off = document.createElement('canvas'); off.width = w; off.height = h;
  const octx = off.getContext('2d'); octx.drawImage(entry._img, 0, 0);
  try {
    const imgData = octx.getImageData(0, 0, w, h), d = imgData.data;
    if (entry.chromaKey === 'white_flood') {
      applyWhiteFloodFill(imgData, w, h, Math.max(180, Math.min(254, param)));
    } else {
      const tol = entry.tolerance ?? 35;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        let m = false;
        if (entry.chromaKey === 'white' && r > 255 - tol && g > 255 - tol && b > 255 - tol) m = true;
        if (entry.chromaKey === 'green' && g > 140 && g - r > tol * 0.8 && g - b > tol * 0.8) m = true;
        if (entry.chromaKey === 'magenta' && r > 140 && b > 140 && r - g > tol * 0.8 && b - g > tol * 0.8) m = true;
        if (m) d[i + 3] = 0;
      }
    }
    octx.putImageData(imgData, 0, 0);
  } catch (e) { return entry._img; }
  entry._processedCanvas = off; entry._processedKey = key;
  entry._normCache = {};
  return off;
}

// 單格去邊裁剪（給雙向投影切圖使用）
function trimFrame(d, iw, xStart, xEnd, yStart, yEnd, alphaThresh = 20) {
  let minX = iw, minY = yEnd + 1, maxX = -1, maxY = -1;
  for (let y = yStart; y <= yEnd; y++) {
    const rowOff = y * iw;
    for (let x = xStart; x <= xEnd; x++) {
      if (d[(rowOff + x) * 4 + 3] > alphaThresh) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return { x: xStart, y: yStart, w: 0, h: 0 };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

// 雙向投影自動切圖 + pushIfValid 雜訊過濾 + 二維按列儲存 + 同尺寸正規化規格
// VFX 模式額外啟用 merge_gap = 8（嚴禁 >= 11，避免純陽 R2:1 與 R2:2 沾黏）
function autoSliceSpriteSheet(entry) {
  const src = getProcessedSpriteSource(entry);
  if (!src) return showToast('請先上傳 PNG 精靈圖');
  const iw = src.width || src.naturalWidth, ih = src.height || src.naturalHeight;
  const off = document.createElement('canvas'); off.width = iw; off.height = ih;
  const octx = off.getContext('2d'); octx.drawImage(src, 0, 0);
  let d;
  try {
    d = octx.getImageData(0, 0, iw, ih).data;
  } catch (e) {
    return showToast('無法讀取像素（跨網域或 file:// 限制），已保留預設圖集');
  }

  const alphaThresh = 20, minSize = 12, startX = 0; // 無左側文字標籤，startX = 0
  const isVfx = entry.sliceMode === 'vfx';
  const mergeGap = Number.isFinite(entry.mergeGap) ? entry.mergeGap : (isVfx ? 8 : 0); // 純陽維持 8，萬花設 12

  // 1. 水平投影分列
  const bands = [];
  let inB = false, y0 = 0;
  for (let y = 0; y < ih; y++) {
    let hit = false;
    const rowOff = y * iw;
    for (let x = startX; x < iw; x++) {
      if (d[(rowOff + x) * 4 + 3] > alphaThresh) { hit = true; break; }
    }
    if (hit && !inB) { inB = true; y0 = y; }
    else if (!hit && inB) { inB = false; if (y - y0 >= minSize) bands.push({ y0, y1: y - 1 }); }
  }
  if (inB && ih - y0 >= minSize) bands.push({ y0, y1: ih - 1 });

  // 2. 逐列垂直投影切格 + pushIfValid
  const customRows = [];
  let maxW = 0, maxH = 0, total = 0;
  bands.forEach(r => {
    const colAlpha = new Int32Array(iw);
    for (let y = r.y0; y <= r.y1; y++) {
      const rowOff = y * iw;
      for (let x = startX; x < iw; x++) {
        if (d[(rowOff + x) * 4 + 3] > alphaThresh) colAlpha[x]++;
      }
    }
    const segs = [];
    let inCol = false, x0 = startX;
    const colGate = isVfx ? 0 : 1; // 角色 colAlpha[x] > 1 降沾黏
    for (let x = startX; x < iw; x++) {
      if (colAlpha[x] > colGate && !inCol) { inCol = true; x0 = x; }
      else if (colAlpha[x] <= colGate && inCol) { inCol = false; segs.push([x0, x - 1]); }
    }
    if (inCol) segs.push([x0, iw - 1]);

    // VFX 模式水平片段合併（僅合併間距 <= mergeGap 之碎塊）
    const merged = [];
    if (isVfx && mergeGap > 0) {
      segs.forEach(s => {
        if (merged.length && (s[0] - merged[merged.length - 1][1] - 1) <= mergeGap) {
          merged[merged.length - 1][1] = s[1];
        } else {
          merged.push([s[0], s[1]]);
        }
      });
    } else {
      segs.forEach(s => merged.push(s));
    }

    const frames = [];
    const pushIfValid = (start, end) => {
      const w = end - start + 1;
      if (w < minSize) return;
      const f = trimFrame(d, iw, start, end, r.y0, r.y1, alphaThresh);
      if (f.w >= minSize && f.h >= minSize) {
        frames.push(f);
        if (f.w > maxW) maxW = f.w;
        if (f.h > maxH) maxH = f.h;
      }
    };
    merged.forEach(([sx, ex]) => pushIfValid(sx, ex));
    if (frames.length) { customRows.push(frames); total += frames.length; }
  });

  if (customRows.length) {
    entry.customRows = customRows;
    entry.customFrames = null;
    entry.rows = customRows.length;
    entry.cols = Math.max(...customRows.map(r => r.length));
    entry.cellW = maxW + 4;
    entry.cellH = maxH + 4;
    entry._normCache = {};
    const summary = customRows.map((r, i) => `R${i}:${r.length}`).join(', ');
    showToast(`自動切圖完成：${customRows.length} 列共 ${total} 格（${summary}）`);
    if (typeof onSpriteSheetSliced === 'function') onSpriteSheetSliced(entry);
  } else {
    showToast('未偵測到有效影格，請調整去背模式與閾值');
  }
}

// 離屏單格快取（VFX R0~3 -> 200×200 置中；R1:3~5 透視陣面 -> 正方形還原；R4 -> 氣燈號條隨格尺寸自動適應（168×48 為下限）；R5 雲霧 -> 底部錨點）
function getNormalizedVfxFrame(entry, row, col) {
  const src = getProcessedSpriteSource(entry);
  if (!src || !entry?.customRows?.[row]?.[col]) return null;
  const fr = entry.customRows[row][col];
  const param = entry.chromaKey === 'white_flood' ? (entry.floodThreshold ?? 240) : (entry.tolerance ?? 35);
  const cacheKey = `${entry.url}|${entry.chromaKey}|${param}|${row}|${col}|${fr.x},${fr.y},${fr.w},${fr.h}`;
  if (!entry._normCache) entry._normCache = {};
  if (entry._normCache[cacheKey]) return entry._normCache[cacheKey];

  const off = document.createElement('canvas');
  let meta = null;
  if (entry === VFX_REGISTRY.chunyangVfx && row === 1 && col >= 3 && col <= 5) {
    // R1:3~5 皆為壓扁透視陣面（基線／中／峰值強度），先拉伸還原至正方形畫布，
    // 再由 drawChunyangZhenShanHeGround 的 scale(1,0.52) 統一壓回貼地橢圓；第 9 版三格 rect 已統一
    // 315×248 且橢圓中心同位、共用同一 size（CHUNYANG_ARRAY_ALIGN），壓扁程度與錨點一致、換格零跳位（CHANGELOG 第 9 版）
    const sq = Math.max(fr.w, fr.h);
    off.width = sq; off.height = sq;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, sq, sq);
    meta = { canvas: off, w: sq, h: sq, fr };
  } else if (entry === VFX_REGISTRY.chunyangVfx && row === 5) {
    // 鎮山河雲霧列（第 6 列）：原尺寸擷取、底部中心錨點，直繪不經透視壓扁
    off.width = fr.w; off.height = fr.h;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h);
    meta = { canvas: off, w: fr.w, h: fr.h, fr, anchorY: 1.0 };
  } else if (entry === VFX_REGISTRY.chunyangVfx && row === 4) {
    // Row 4 氣燈號條置中畫布：以舊 168×48 為下限、隨實際格尺寸放大
    // （2048×1920 新版六格為統一幾何 302×93、僅 x 平移 → dx/dy 恆 0 且 dh 恆定，換氣零跳位；
    //   畫布尺寸必須大於等於格尺寸否則源矩形外內容被硬裁——真正罩住內容由 atlas rect 負責）
    const cw = Math.max(168, fr.w), ch = Math.max(48, fr.h);
    off.width = cw; off.height = ch;
    const dx = (cw - fr.w) / 2, dy = (ch - fr.h) / 2;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: cw, h: ch, fr, dx, dy };
  } else if (entry === VFX_REGISTRY.wanhuaVfx && row === 2) {
    const sc = entry._normScale || 1;
    const cw = Math.max(Math.round(336 * sc), fr.w);
    const ch = Math.max(Math.round(280 * sc), fr.h);
    off.width = cw; off.height = ch;
    const dx = (cw - fr.w) / 2, dy = ch - fr.h; // 底部中心對齊地面
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: cw, h: ch, fr, dx, dy, anchorY: 1.0 };
  } else if (entry === VFX_REGISTRY.wanhuaVfx) {
    const sc = entry._normScale || 1;
    const size = Math.max(Math.round(340 * sc), fr.w, fr.h);
    off.width = size; off.height = size;
    const dx = (size - fr.w) / 2, dy = (size - fr.h) / 2;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: size, h: size, fr, dx, dy, anchorY: 0.5 };
  } else if (entry === VFX_REGISTRY.tianceVfx && row === 2) {
    // 嘯如虎：底部中心錨點貼齊腳底
    const sc = entry._normScale || 1;
    const cw = Math.max(Math.round(416 * sc), fr.w);
    const ch = Math.max(Math.round(376 * sc), fr.h);
    off.width = cw; off.height = ch;
    const dx = (cw - fr.w) / 2, dy = ch - fr.h;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: cw, h: ch, fr, dx, dy, anchorY: 1.0 };
  } else if (entry === VFX_REGISTRY.tianceVfx && row === 4) {
    // 天策三寶與不死徽記（約 254×254 圓徽）
    const sc = entry._normScale || 1;
    const size = Math.max(Math.round(260 * sc), fr.w, fr.h);
    off.width = size; off.height = size;
    const dx = (size - fr.w) / 2, dy = (size - fr.h) / 2;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: size, h: size, fr, dx, dy, anchorY: 0.5 };
  } else if (entry === VFX_REGISTRY.tianceVfx) {
    // Row 0 戰八方 / Row 1 龍牙 / Row 3 普攻火芒（中心錨點）
    const sc = entry._normScale || 1;
    const size = Math.max(Math.round(416 * sc), fr.w, fr.h);
    off.width = size; off.height = size;
    const dx = (size - fr.w) / 2, dy = (size - fr.h) / 2;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: size, h: size, fr, dx, dy, anchorY: 0.5 };
  } else if (entry === VFX_REGISTRY.qixiuVfx && row === 3) {
    // 七秀江海凝光（R3）：底部中心對齊地面（畫布常數已隨圖集改為 2048×1920 等比縮放）
    const sc = entry._normScale || 1;
    const cw = Math.max(Math.round(384 * sc), fr.w);
    const ch = Math.max(Math.round(290 * sc), fr.h);
    off.width = cw; off.height = ch;
    const dx = (cw - fr.w) / 2, dy = ch - fr.h;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: cw, h: ch, fr, dx, dy, anchorY: 1.0 };
  } else if (entry === VFX_REGISTRY.qixiuVfx) {
    // 七秀 R0 劍舞環 / R1 劍主天地 / R2 玳弦急曲 / R4 追擊斬擊（中心對齊；408 已隨 2048 圖寬縮為 363）
    const sc = entry._normScale || 1;
    const size = Math.max(Math.round(363 * sc), fr.w, fr.h);
    off.width = size; off.height = size;
    const dx = (size - fr.w) / 2, dy = (size - fr.h) / 2;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: size, h: size, fr, dx, dy, anchorY: 0.5 };
  } else if (entry === VFX_REGISTRY.shaolinVfx && (row === 1 || row === 2)) {
    // 少林 R1 摩訶光柱/金蓮、R2 無相金鐘：底部中心對齊地面（實測最大 397×333）
    const sc = entry._normScale || 1;
    const cw = Math.max(Math.round(404 * sc), fr.w);
    const ch = Math.max(Math.round(340 * sc), fr.h);
    off.width = cw; off.height = ch;
    const dx = (cw - fr.w) / 2, dy = ch - fr.h;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: cw, h: ch, fr, dx, dy, anchorY: 1.0 };
  } else if (entry === VFX_REGISTRY.shaolinVfx) {
    // 少林 R0 韋陀斬擊 / R3 降魔 / R4 暈星（中心對齊）
    const sc = entry._normScale || 1;
    const size = Math.max(Math.round(408 * sc), fr.w, fr.h);
    off.width = size; off.height = size;
    const dx = (size - fr.w) / 2, dy = (size - fr.h) / 2;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: size, h: size, fr, dx, dy, anchorY: 0.5 };
  } else if (entry === VFX_REGISTRY.elementVfx) {
    // 五行普攻特效（attack.png 各屬行）：中心對齊正方形畫布（實測最大 375×353）
    const sc = entry._normScale || 1;
    const size = Math.max(Math.round(400 * sc), fr.w, fr.h);
    off.width = size; off.height = size;
    const dx = (size - fr.w) / 2, dy = (size - fr.h) / 2;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: size, h: size, fr, dx, dy, anchorY: 0.5 };
  } else {
    // Row 0~3 特效統一放入 200×200 中心對齊畫布
    const size = Math.max(200, fr.w, fr.h);
    off.width = size; off.height = size;
    const dx = (size - fr.w) / 2, dy = (size - fr.h) / 2;
    off.getContext('2d').drawImage(src, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
    meta = { canvas: off, w: size, h: size, fr, dx, dy };
  }
  entry._normCache[cacheKey] = meta;
  return meta;
}

function hasChunyangVfx() {
  const e = VFX_REGISTRY.chunyangVfx;
  return (e && getProcessedSpriteSource(e) && e.customRows?.length >= 5) ? e : null;
}

function hasWanhuaVfx() {
  const e = VFX_REGISTRY.wanhuaVfx;
  return (e && getProcessedSpriteSource(e) && e.customRows?.length >= 5) ? e : null;
}

function hasTianceVfx() {
  const e = VFX_REGISTRY.tianceVfx;
  return (e && getProcessedSpriteSource(e) && e.customRows?.length >= 5) ? e : null;
}

function hasQixiuVfx() {
  const e = VFX_REGISTRY.qixiuVfx;
  return (e && getProcessedSpriteSource(e) && e.customRows?.length >= 4) ? e : null;
}

function hasShaolinVfx() {
  const e = VFX_REGISTRY.shaolinVfx;
  return (e && getProcessedSpriteSource(e) && e.customRows?.length >= 5) ? e : null;
}

function hasElementAttackVfx() {
  const e = VFX_REGISTRY.elementVfx;
  return (e && getProcessedSpriteSource(e) && e.customRows?.length >= 5) ? e : null;
}

/* 啟動時載入所有含 url 的 SPRITE_REGISTRY 與 VFX_REGISTRY */
function autoLoadDefaultSprites() {
  Object.values(SPRITE_REGISTRY).forEach(e => { if (e.url) loadSpriteImage(e, true); });
  Object.values(VFX_REGISTRY).forEach(e => { if (e.url) loadSpriteImage(e, true); });
}
