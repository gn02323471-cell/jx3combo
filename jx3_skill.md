---
name: jx3combo-architecture
description: 《劍網三・五行轉珠錄》（jx3combo-main）專案架構與圖檔／資料拆分指引。在修改角色或特效精靈圖、調整 Atlas 座標與去背／切圖參數、擴充門派或關卡資料、排查 HUD 圖示或 Canvas 渲染層順序、以及將 index.html 進一步模組化拆分時優先載入。
---

# 《劍網三・五行轉珠錄》架構與拆分地圖（以 `index.html` 為入口）

## 1. 專案檔案現況總覽（共 24 個 zip 條目，解壓總計 30,631,002 bytes）

### 1.1 程式與樣式檔（第一批已完成拆分＋主入口）

| 檔案路徑 | 大小 / 行數 | 狀態 | 職責摘要 |
| --- | --- | --- | --- |
| `index.html` | 195,153 bytes / 3,377 行 | 主入口（仍含內聯 JS） | 畫面 DOM、5 個彈窗、載入順序控制，以及第 1–3（邏輯）、6–14 節內聯 `<script>`（行 420–3375） |
| `styles.css` | 4,528 bytes / 117 行 | 已拆分 | CSS 變數、舞台容器（`max-width: 500px`, `100dvh`）、按鈕／捲軸／浮動傷害／彈窗／Toast 樣式 |
| `sect-stats.js` | 1,570 bytes / 31 行 | 已拆分 | `window.SECT_BASE_STATS`（避開 GitHub Pages／本機 `fetch` JSON 的 CORS 問題） |
| `data/dungeons.js` | 4,278 bytes / 62 行 | 已拆分 | `DEFAULT_DUNGEONS`、`STORAGE_KEY`、`DUNGEONS_DATA`、`saveDungeons()` |
| `data/sprites-atlas.js` | 13,315 bytes / 192 行 | 已拆分 | 6 組實測 Atlas 座標、`cloneAtlasRows`、`createRegEntry`、`SPRITE_REGISTRY`、`VFX_REGISTRY` |
| `js/audio.js` | 2,800 bytes / 33 行 | 已拆分 | Web Audio API 五聲音階音效系統（11 個播放函式與開關） |

### 1.2 美術圖集與對應 `.txt` 檔（6 張 PNG 實測皆為真透明 RGBA）

| 門派 | 角色精靈圖（大小 / 尺寸 / mode） | 對應 `.txt` | 特效精靈圖（大小 / 尺寸 / mode） | 對應 `.txt` |
| --- | --- | --- | --- | --- |
| 純陽 | `sect_chunyang/sect_chunyang_01.png`（5,225,787 bytes / `2304×1728` RGBA） | `sect_chunyang_01.txt`（8,323 bytes） | `sect_chunyang/sect_chunyang_skill_01.png`（2,156,325 bytes / `1152×864` RGBA） | `sect_chunyang_skill_01.txt`（6,630 bytes） |
| 天策 | `sect_tiance/sect_tiance_01.png`（5,660,853 bytes / `2688×1512` RGBA） | `sect_tiance_01.txt`（7,905 bytes） | `sect_tiance/sect_tiance_skill_01.png`（5,687,310 bytes / `2240×1790` RGBA） | `sect_tiance_skill_01.txt`（9,480 bytes） |
| 萬花 | `sect_wanhua/sect_wanhua_01.png`（5,278,031 bytes / `2304×1728` RGBA） | `sect_wanhua_01.txt`（7,564 bytes） | `sect_wanhua/sect_wanhua_skill_01.png`（6,330,277 bytes / `2304×1728` RGBA） | `sect_wanhua_skill_01.txt`（30,873 bytes） |

---

## 2. `index.html` 載入順序與啟動生命週期

1. 行 7–10：Tailwind CSS CDN 與 Google Fonts（`Noto Sans TC`、`Noto Serif TC`）
2. 行 11：`./styles.css`
3. 行 413：`./sect-stats.js`（失敗時設 `window.__SECT_STATS_LOAD_FAILED = true`）
4. 行 416：`./data/dungeons.js`
5. 行 417：`./data/sprites-atlas.js`
6. 行 418：`./js/audio.js`
7. 行 420–3375：內聯 `<script>`
8. 行 3374：`window.onload` → `autoLoadDefaultSprites()` → `renderMenu()` → `resizeAllCanvases()` → `requestAnimationFrame(gameLoop)`

**硬性依賴順序（拆分後不可對調）：**
- `sect-stats.js` → 先於 `getSectBaseStats()`（否則誤判為 fallback）
- `data/dungeons.js` → 先於 `state.selectedDungeonId = DUNGEONS_DATA[0]?.id`
- `data/sprites-atlas.js` → 先於所有使用 `SPRITE_REGISTRY` / `VFX_REGISTRY` 物件參考比對的函式（`getNormalizedVfxFrame`、`loadSpriteImage`、`renderSpritePreview`）
- `js/audio.js` → 先於戰鬥與 UI 事件呼叫音效函式

---

## 3. 已拆分檔案的資料定義規格

### 3.1 `styles.css`（117 行）
- 色彩變數：`--ink-deep: #0d0f14`、`--gold: #d4af37`、`--gold-bright: #f5d76e`、`--gold-dim: rgba(212,175,55,0.36)`、`--parchment: #f5ebd6`
- 版面核心：`#app-stage`（置中 `max-width: 500px`）、`.parchment-panel`、`.wuxia-scroll`、`#orb-board-container`（`touch-action: none`）
- 狀態／動態效果：`.skill-ready`（`skillGlow`）、`.hp-glow-invincible`、`.hp-glow-undying`、`.hp-glow-shield`、`.dmg-float`（`floatUp`）、`.combo-badge`（`comboPop`）
- 彈窗與通知：`.modal-backdrop`（`.open` 顯示）、`.modal-box`、`#toast`（`.show` 顯示）

### 3.2 `sect-stats.js`（31 行）
- `window.SECT_BASE_STATS.defaults`：`maxHp: 3500`、`baseDef: 0`、`baseAtk: 1000`、`moveTimeLimit: 6.0`、`baseHeal: 280`
- `window.SECT_BASE_STATS.sects`（未填 `baseHeal` 者沿用 `defaults`／`PLAYER_DEFAULTS`）：
  - `chunyang`：`maxHp 3500`, `baseDef 50`, `baseAtk 1200`, `moveTimeLimit 6.0`
  - `wanhua`：`maxHp 3000`, `baseDef 0`, `baseAtk 1000`, `moveTimeLimit 6.0`
  - `tiance`：`maxHp 4000`, `baseDef 0`, `baseAtk 1500`, `moveTimeLimit 6.0`
  - `shaolin`：`maxHp 4000`, `baseDef 200`, `baseAtk 900`, `moveTimeLimit 6.0`
  - `qixiu`：`maxHp 2500`, `baseDef 0`, `baseAtk 1300`, `moveTimeLimit 6.0`

### 3.3 `data/dungeons.js`（62 行）
- `STORAGE_KEY = 'jx3_orb_rpg_dungeons'`（`localStorage` 持久化）
- 三個內建副本（皆為 3 波）：
  - `sancai`（三才陣，`bgTheme: 'courtyard'`）：使用 `enemy_guard`、`enemy_blade`、`enemy_boss_sc`
  - `kongwufeng`（空霧峰，`bgTheme: 'bamboo'`）：使用 `enemy_guard`、`enemy_blade`、`enemy_boss_kw`
  - `tiangongfang`（天工坊，`bgTheme: 'forge'`）：使用 `enemy_mech`、`enemy_blade`、`enemy_boss_tg`
- 敵人欄位結構：`{ id, name, element, hp, atk, cd, initCd, hitCount, isBoss, spriteId }`

### 3.4 `js/audio.js`（33 行）
- 狀態與底層：`audioCtx`、`soundEnabled`、`ensureAudio()`、`toggleSound()`（同步 `#menu-sound-btn`、`#battle-sound-btn`）、`playTone(freq, dur, type, vol, slideTo)`
- 音效清單：`playSwapSound`、`playComboSound(c)`、`playHealSound`、`playSkillSound`、`playJadeBlastSound`、`playShieldOpenSound`、`playShieldBreakSound`、`playEvadeSound`、`playHitSound(e)`、`playVictorySound`、`playDefeatSound`

### 3.5 `data/sprites-atlas.js`（192 行）

#### A. 通用登錄結構 `createRegEntry(label, cols = 4, rows = 4)`
- 欄位：`label`、`url`、`chromaKey`（預設 `'none'`）、`tolerance`（`35`）、`floodThreshold`（`240`）、`cols`、`rows`、`flipX`、`scale`（`1.0`）、`debugBox`、`sliceMode`（`'char'` 或 `'vfx'`）、`customFrames`、`customRows`、`cellW`、`cellH`、`expectedSize`、`animations`（`idle`/`attack`/`skill`/`hurt`/`defeat`）
- 執行期私有快取（複製 JSON 時排除 `_` 開頭欄位）：`_img`、`_processedCanvas`、`_processedKey`、`_normCache`、`_loadFailed`（尺寸重算時另有 `_normScale`、`_userUploadedSameSizeNotified`）

#### B. `SPRITE_REGISTRY`（角色）

| 鍵名 | 圖檔 / 尺寸 | Atlas 列數（總格數） | `cellW × cellH` | 關鍵動畫設定與備註 |
| --- | --- | --- | --- | --- |
| `sect_chunyang` | `./sect_chunyang/sect_chunyang_01.png`（`2304×1728`） | `CHUNYANG_CHAR_ATLAS`：R0:4 / R1:4 / R2:6 / R3:3 / R4:4（21 格） | `399×306`（max `395×302` + 4） | `idle` 預設 `frames:[0,2,3]`（**略過 R0:1 右手缺劍**），`fps:5.5`；`attack` R1:4 fps11；`skill` R2:6 fps10；`hurt` R3:3 fps10；`defeat` R4:4 fps6 `holdLast:true` |
| `sect_wanhua` | `./sect_wanhua/sect_wanhua_01.png`（`2304×1728`） | `WANHUA_CHAR_ATLAS`：R0:4 / R1:4 / R2:6 / R3:4 / R4:4（22 格） | `356×306`（max `352×302` + 4） | `idle` R0:4 fps6；`attack` R1:4 fps10；`skill` R2:6 fps10；`hurt` R3:4 fps8；`defeat` R4:4 fps6 `holdLast:true` |
| `sect_tiance` | `./sect_tiance/sect_tiance_01.png`（`2688×1512`） | `TIANCE_CHAR_ATLAS`：R0:4 / R1:4 / R2:6 / R3:4 / R4:4（22 格） | `438×288`（max `434×284` + 4） | `idle` R0:4 fps5.5；`attack` R1:4 fps13（~0.31s）；`skill` R2:6 fps11（~0.55s）；`hurt` R3:4 fps11（~0.36s）；`defeat` R4:4 fps7 `holdLast:true` |
| 未綁圖（向量 fallback） | `url: ''` | — | — | `sect_shaolin`、`sect_qixiu`、`enemy_guard`、`enemy_blade`、`enemy_boss_sc`、`enemy_boss_kw`、`enemy_boss_tg`、`enemy_mech` |

#### C. `VFX_REGISTRY`（技能特效）

| 鍵名 | 圖檔 / 尺寸 | Atlas 列數（總格數） | `chromaKey` / `mergeGap` | 列（Row）用途對照 |
| --- | --- | --- | --- | --- |
| `chunyangVfx` | `./sect_chunyang/sect_chunyang_skill_01.png`（`1152×864`） | `CHUNYANG_VFX_ATLAS`：R0:6 / R1:6 / R2:6 / R3:6 / R4:6（30 格） | `'none'` / 預設 `8`（**嚴禁 `>= 11`**，免 R2:1 與 R2:2 沾黏） | R0 生太極（`idle`）、R1 鎮山河（`hurt`）、R2 太極無極（`attack`）、R3 兩儀化形（`skill`）、R4 氣燈號（`defeat`） |
| `wanhuaVfx` | `./sect_wanhua/sect_wanhua_skill_01.png`（`2304×1728`） | `WANHUA_VFX_ATLAS`：R0:5 / R1:4 / R2:6 / R3:6 / R4:4（25 格） | `'none'` / 覆寫 `12`（保護 R0:4 10px 縫隙綠點；跨格最小間隔 `>= 62px`） | R0 陽明指（`attack`）、R1 點穴印記（`hurt`）、R2 春泥護花（`idle`）、R3 玉石俱焚（`skill`）、R4 通用木系命中／扣層爆閃（`defeat`） |
| `tianceVfx` | `./sect_tiance/sect_tiance_skill_01.png`（`2240×1790`） | `TIANCE_VFX_ATLAS`：R0:5 / R1:5 / R2:5 / R3:4 / R4:4（23 格） | `'none'` / 預設 `8`（R0:4 含併入 1px 外側火星；**嚴禁綠幕去背**以保護 R4:2 疾如風） | R0 戰八方（`skill`）、R1 龍牙（`hurt`）、R2 嘯如虎（`idle`）、R3 普攻槍鋒／火芒（`attack`）、R4 天策三寶與不死徽記（`defeat`, fps 0） |
| 兼容空鍵 | `url: ''`（`cols:4, rows:1, sliceMode:'vfx'`） | — | — | `shengTaiJi`、`liangYi`、`yuShi`、`yangMing`、`jiangHai`、`zhanBa`、`moHe` |

---

## 4. `index.html` 內聯 JS 的第二批建議拆分模組（圖檔邏輯＋資料定義）

### 模組 A：`data/elements-sects.js`（資料定義層，對應 `index.html` 行 421–671）
- 五行與珠子（Section 1，行 421–439）：`ELEMENTS`（`metal`/`wood`/`water`/`fire`/`earth`/`heart`）、`ORB_TYPES`、`getElementMultiplier(atkElem, defElem)`（受 `ruleOptions.elementCounter` 控制，剋制 `1.5` / 被剋 `0.7`）
- 基礎素質合併（行 444–488）：`MOVE_TIME_MIN = 1.0`、`MOVE_TIME_MAX = 30.0`、`PLAYER_DEFAULTS`、`toSafeNumber()`、`getSectBaseStats(sectId)`（優先序：門派獨立值 > 外部 `defaults` > 內建 `PLAYER_DEFAULTS`）
- 五門派單一資料來源（行 490–671）：`SECTS`、`getSkillStatsCtx()`、`formatSkillDesc(sk)`、`getAcupointEnemy()`、`getActiveSkillView()`

### 模組 B：`js/sprite-engine.js`（圖檔載入、去背、切圖與正規化快取，對應行 673–1028 ＋ 3369–3372）
- `getRegistryEntry(k)`、`invalidateEntryCaches(entry)`
- `loadSpriteImage(entry, silent)`：
  - 僅對跨網域 `http(s)` URL 設 `crossOrigin = 'anonymous'`，避免 `file://` 或相對路徑被擋
  - `onload` 尺寸與 `expectedSize` 不符時：若等比差異 `< 0.005` 自動縮放 `customRows`/`cellW`/`cellH`/`_normScale`/`expectedSize`；否則清空舊 Atlas 並提示「自動切圖」
  - 當 `entry === VFX_REGISTRY.tianceVfx` 且 `state.screen === 'battle'` 時主動呼叫 `updateHud()`
- `applyWhiteFloodFill(imgData, w, h, threshold = 240)`：四邊緣 BFS 洪水填充＋邊緣羽化降白邊（保護淺色道袍）
- `getProcessedSpriteSource(entry)`：快取鍵 `url|chromaKey|param`；支援 `'none'` / `'white_flood'` / `'white'` / `'green'` / `'magenta'`
- `trimFrame(d, iw, xStart, xEnd, yStart, yEnd, alphaThresh = 20)`
- `autoSliceSpriteSheet(entry)`：水平投影分列 → 垂直投影切格（角色 `colGate=1`、VFX `colGate=0`）→ VFX 模式 `mergeGap` 水平合併（預設 8）→ `pushIfValid`（`minSize=12`）→ 寫入 `customRows`、`cellW = maxW+4`、`cellH = maxH+4`、清 `_normCache`
- `getNormalizedVfxFrame(entry, row, col)`：快取鍵 `url|chromaKey|param|row|col|x,y,w,h`；特例尺寸與錨點如下：
  - `chunyangVfx` R1:3：原 `156×81` 透視圓還原為 `156×156` 正圓（才可平滑旋轉）
  - `chunyangVfx` R4：置中於 `168×48` 氣燈號條
  - `wanhuaVfx` R2：`max(336*sc, fr.w) × max(280*sc, fr.h)`，底部對齊 `anchorY: 1.0`
  - `wanhuaVfx` 其他列：`max(340*sc, fr.w, fr.h)` 正方形置中，`anchorY: 0.5`
  - `tianceVfx` R2（嘯如虎）：`max(416*sc, fr.w) × max(376*sc, fr.h)`，底部對齊 `anchorY: 1.0`
  - `tianceVfx` R4（徽記）：`max(260*sc, fr.w, fr.h)` 正方形置中，`anchorY: 0.5`
  - `tianceVfx` 其他列：`max(416*sc, fr.w, fr.h)` 正方形置中，`anchorY: 0.5`
  - 其餘 VFX：`max(200, fr.w, fr.h)` 正方形置中
- 可用性檢查：`hasChunyangVfx()`、`hasWanhuaVfx()`、`hasTianceVfx()`（皆要求 `getProcessedSpriteSource(e) && e.customRows?.length >= 5`）
- `autoLoadDefaultSprites()`（行 3369–3372）：啟動時載入所有含 `url` 的 `SPRITE_REGISTRY` 與 `VFX_REGISTRY`

### 模組 C：`js/vfx-renderer.js`（門派特效序列與狀態盾層，對應行 2166–2437）
- 通用：`spawnFloatText`、`spawnVfx`、`drawVfxAtlasFrame(ctx, entry, row, col, cx, cy, drawSize, opts)`（支援 `debugBox` 紅框、`R{row}:{col}` 標籤與十字錨點）
- 純陽：`playChunyangTaijiWujiVfx`（R2）、`playChunyangLiangYiVfx`（R3）、`drawChunyangZhenShanHeGround`（R1：落劍＋旋轉正圓陣＋氣霧）、`drawChunyangShengTaiJiShield`（R0）
- 萬花：`playWanhuaYangMingVfx`（R0 飛針＋R1 點穴）、`spawnWanhuaWoodBurst`（R4 通用木系爆閃／春泥扣層）、`drawWanhuaChunniShield`（R2，`anchorY: 1.0`）
- 天策：`spawnTianceSeqVfx(row, x, y, size, fps, opt)`（支援 `trackPlayer`、`anchorY`、`delay`、`alpha`；R0 戰八方／R1 龍牙／R2 嘯如虎／R3 普攻火芒）

### 模組 D：`js/stage-renderer.js`（畫布、角色與主迴圈，對應行 2493–2912）
- 畫布與輔助：`battleCanvas`、`vfxCanvas`、`boardCanvas`、`resizeCanvasToParent`、`resizeAllCanvases`、`drawTaijiAura`（無圖集 fallback）、`drawDebugLabel`、`drawAnchorCrosshair`、`drawBg`（`bamboo`/`forge`/預設 `courtyard`）、`drawOrb`
- 影格選擇：`resolveAnimSequence(anim, rowLength)`（優先使用 `anim.frames`，否則依 `startCol` + `count`）
- `drawCharacter(ctx, x, y, scale, opt)` 四級優先序：
  1. `customRows` 按列 Atlas：統一以 `cellH` 換算縮放避免戰敗躺平拉大，固定底部中心錨點（`anchorX=0.5, anchorY=1.0`）；開 `debugBox` 同步畫藍虛線 `cellW×cellH` 與紅框 `drawW×drawH`
  2. `customFrames` 平面影格陣列
  3. `cols × rows` 等分切格
  4. 內建向量人物 fallback
- `gameLoop(now)` 渲染順序：
  `drawBg` → 震屏偏移 → 後排小怪（`scale 0.56, flipX: true`）→ 腳下圖層（`drawChunyangZhenShanHeGround` 或 `drawTaijiAura`）→ 玩家（`scale 0.98`）→ 護盾圖層（`drawChunyangShengTaiJiShield` / `drawWanhuaChunniShield`）→ 純陽頭頂氣燈號（R4）→ 主目標敵人（`scale 1.12/0.96`）→ `vfxCanvas` 頂層（`cyFxList` → `whFxList` → `tcFxList`）→ `boardCanvas` `drawOrb` → 若 `#sprite-modal.open` 則呼叫 `renderSpritePreview(t)`

### 模組 E：`js/sprite-manager.js`（精靈圖管理彈窗，對應 JS 行 3213–3367／HTML 行 349–408）
- 狀態：`spKey`、`spPreviewAnim`、`spPreviewRow`、`spPreviewStartTime`、`SP_ANIM_KEYS`
- 介面與操作：`openSpriteManager`、`spSyncToleranceUi`、`spUpdateTolerance`、`spSetPreviewAnim`、`spSetPreviewRow`、`spRenderPreviewControls`、`spUpdateAnimProp`、`spSelectKey`、`spUpdateField`、`spAutoSlice`、`spUploadFile`、`spClearImage`、`spCopyJson`（過濾 `_` 開頭私有鍵）
- 預覽：`renderSpritePreview(t)`（`wanhuaVfx`、`tianceVfx` 的 R2 採底部基準線 `anchorY: 1.0` 預覽）

---

## 5. 其餘仍留在 `index.html` 的核心遊戲模組索引

| 區段 | 行號 | 核心內容（跨圖檔呼叫點已標出） |
| --- | --- | --- |
| 彈窗 0–3 DOM | 173–348 | 技能詳情試算、規則/紀錄、QA 測試抽屜、關卡設計器 |
| 彈窗 4 DOM | 349–408 | `#sprite-modal`（精靈圖與特效管理介面） |
| Section 6 狀態與計時 | 1030–1236 | `ruleOptions`、`COLS=6`/`ROWS=5`、`state`（含 `cyFxList`, `cyShieldFx`, `cyZhenShanHe`, `whFxList`, `whChunniFx`, `tcFxList`, `screenShake`, `enemyHitBoxes`）、轉珠計時器、`createInitialPlayer`、`setPlayerAnim`（引用 `getRegistryEntry`）、`addLog`/`showToast` |
| Section 7 開場選單 | 1237–1294 | `renderMenu` |
| Section 8 啟動與波次 | 1295–1381 | `startSelectedBattle`、`startBattleWith`、`loadWave`、`selectEnemyTarget`、`ensureAliveTarget`、`getEffAtk`/`getComboStep`/`getEffectiveCombo` |
| Section 9 HUD | 1382–1498 | `updateHud`（含 `#player-resource-row .tc-buff-cv` 透過 `getNormalizedVfxFrame(hasTianceVfx(), 4, col)` 繪製天策 R4 圓徽） |
| Section 10 主動技能 | 1499–1627 | `triggerActiveSkill`（串接 `playChunyangLiangYiVfx`、`hasWanhuaVfx`、`spawnTianceSeqVfx(2, ...)`） |
| Section 11 回合結算 | 1628–2165 | 盤面、BFS、`resolveTurn`、`executeTurnCombat`（串接 `playChunyangTaijiWujiVfx`、`playWanhuaYangMingVfx`、`spawnWanhuaWoodBurst`、`spawnTianceSeqVfx` 0/1/3）、敵人受擊/攻擊、`endOfTurnDecay`、`showResult` |
| Section 12 拖曳控制 | 2438–2492 | `boardCanvas` Pointer Events、`getBoardCell`、`finishDrag` |
| Section 14 前半彈窗 | 2913–3212 | `closeModal`、`openSectDetailModal`、`buildSectFormulaHtml`、`openRulesModal`、`renderCombatLog`、`qa*` 測試函式、`dd*` 關卡設計器函式 |

---

## 6. 修改與擴充時必守的踩坑清單（Gotchas）

1. **禁止對現有三門派 VFX 開啟白底／綠幕去背**：6 張 PNG 皆為 RGBA，必須保持 `chromaKey: 'none'`（尤其 `tianceVfx` 開綠幕會毀損 R4:2 疾如風徽記）。
2. **`mergeGap` 不可亂改**：`chunyangVfx` 維持預設 `8`（`>= 11` 會使 R2:1 與 R2:2 沾黏）；`wanhuaVfx` 需保持 `12`（保護 R0:4 內 10px 縫隙綠點）。
3. **純陽 `idle` 預設略過 R0:1**：目前 `frames: [0, 2, 3]` 是為了避開右手缺劍格；若補畫完成才改回 `[0, 1, 2, 3]`。
4. **切圖或調閾值後務必清快取**：透過 `invalidateEntryCaches(entry)` 同步清除 `_processedCanvas`、`_processedKey`、`_normCache`。
5. **物件參考強耦合**：`getNormalizedVfxFrame`、`loadSpriteImage`、`renderSpritePreview` 直接比對 `VFX_REGISTRY.*` 物件參考，修改登錄表時不可隨意整包重建替換參考。
6. **新增第 4、5 門派（少林／七秀）或敵人圖集 SOP**：
   - 圖檔輸出 RGBA 放入獨立資料夾
   - 在 `data/sprites-atlas.js` 補 `*_CHAR_ATLAS` 與 `SPRITE_REGISTRY` 欄位（`url`, `customRows`, `cellW`, `cellH`, `expectedSize`, `animations`）
   - 若含特效圖集：新增 `VFX_REGISTRY` 條目，同步補齊 `has*Vfx()`、`getNormalizedVfxFrame()` 正規化尺寸與錨點、`state.*FxList`、`gameLoop` 頂層繪製、`updateHud()` / `triggerActiveSkill()` / `executeTurnCombat()` 呼叫點

---

## 7. 本版 Skill 尚未逐行展開的區段（修改前需回讀原檔）

- `index.html`：行 101–348（戰鬥舞台與彈窗 0–3 HTML）、行 496–672（`SECTS` 完整技能公式與敘述）、行 1076–1384、行 1500–2169、行 2221–2539（各特效詳細影格時間軸與拖曳事件）、行 2913–3212（規則/QA/關卡設計器細節）
- 6 個 `.txt` 說明檔：`sect_chunyang_01.txt`、`sect_chunyang_skill_01.txt`、`sect_tiance_01.txt`、`sect_tiance_skill_01.txt`、`sect_wanhua_01.txt`、`sect_wanhua_skill_01.txt`