# 《劍網三・五行轉珠錄》重構改版紀錄

本檔案記錄專案從 `index.html` 內聯 JS 向模組化拆分的歷程，供後續維護人員參考。

## 拆分目標（方案 B：中度拆分）

| 模組 | 檔案 | 職責 | 狀態 |
|------|------|------|------|
| 資料層 | `data/elements-sects.js` | 五行定義、珠子類型、門派技能單一資料來源 `SECTS` | ✅ 已完成 |
| 資料層 | `data/dungeons/index.js` | 關卡註冊表，設定 `window.JX3_DUNGEON_FILES`（檔名清單） | ✅ v0.6.0 新增 |
| 資料層 | `data/dungeons/sancai.js`、`kongwufeng.js`、`tiangongfang.js` | 單一關卡資料檔（檔名即關卡 ID），以 `JX3Dungeons.register(...)` 註冊 | ✅ v0.6.0 新增（取代已刪除的 `data/dungeons.js`） |
| 資料層 | `js/dungeon-schema.js` | 關卡格式常數與驗證、`createEnemy`／`createDungeon`／`serializeDungeonFile`（主遊戲與關卡設計器共用） | ✅ v0.6.0 新增 |
| 資料層 | `js/dungeon-catalog.js` | 以傳統 `<script>` 動態載入 `JX3_DUNGEON_FILES`、逐一驗證註冊、收集錯誤、同步 `window.DUNGEONS_DATA` | ✅ v0.6.0 新增 |
| 資料層 | `data/sprites-atlas.js` | 精靈圖 Atlas 登錄表（已獨立） | ✅ 已存在 |
| 狀態層 | `js/game-state.js` | `state`、`ruleOptions`、`combatLog` 等核心遊戲狀態 | ⏳ 保留在 index.html（可後續拆分） |
| 控制層 | `js/dungeon-engine.js` | 關卡波次執行：`loadWave`、`startBattleWith` 中的波次初始化 | ✅ 已完成（依賴改由 catalog 同步的 `DUNGEONS_DATA`） |
| 流程層 | `js/profile-store.js` | 本機單一角色紀錄（localStorage key `jx3combo:profile:v1`） | ✅ v0.7.0 新增 |
| 流程層 | `js/app-flow.js` | 登入首頁、選門派、大廳、覆蓋確認、關卡載入與重試、開戰與返回大廳 | ✅ v0.7.0 新增 |
| 繪製層 | `js/sprite-engine.js` | 精靈圖載入、去背、自動切圖、正規化快取（工具頁亦可載入） | ✅ 已完成（v0.9.0 加工具頁防護） |
| 繪製層 | `js/sprite-preview.js` | 共用繪製：`drawDebugLabel`、`drawAnchorCrosshair`、`resolveAnimSequence`、`drawCharacter`、`renderSpritePreview` | ✅ v0.9.0 新增 |
| 繪製層 | `js/vfx-renderer.js` | 各門派特效序列與狀態盾層繪製 | ✅ 已完成 |
| 繪製層 | `js/stage-renderer.js` | 畫布自適應、`drawBg`、`gameLoop` 主迴圈、`drawOrb`（角色繪製移至 `sprite-preview.js`） | ✅ 已完成 |
| 工具層 | `js/audio.js` | Web Audio API 音效系統（已獨立） | ✅ 已存在 |
| 樣式層 | `styles.css` | CSS 變數、主遊戲直式版面（含首頁／選門派／大廳／彈窗 max-width 500px） | ✅ 已存在 |
| 開發工具（不上線） | `tools/level-designer.html`、`tools/level-designer.js`、`tools/sprite-manager.html`、`tools/sprite-manager.js`、`tools/tools.css` | 關卡設計器與精靈圖管理器（寬版桌面、`noindex`、主遊戲完全不載入） | ✅ v0.9.0 新增 |

## 硬性依賴順序（拆分後不可對調）

主遊戲 `index.html` 的 `<script>` 載入順序：

```
 1. ./sect-stats.js             → window.SECT_BASE_STATS
 2. ./data/elements-sects.js    → ELEMENTS, SECTS, getSectBaseStats, formatSkillDesc 等
 3. ./data/dungeons/index.js    → window.JX3_DUNGEON_FILES（catalog 執行 loadAll 時讀取）
 4. ./js/dungeon-schema.js      → window.DungeonSchema（catalog 載入時即需要）
 5. ./js/dungeon-catalog.js     → window.JX3Dungeons（register/loadAll/getAll/getById/getState；載入完成後同步 window.DUNGEONS_DATA）
 6. ./js/dungeon-engine.js      → loadWave 等（執行期依賴 state、DUNGEONS_DATA）
 7. ./data/sprites-atlas.js     → SPRITE_REGISTRY, VFX_REGISTRY
 8. ./js/sprite-engine.js       → 精靈圖載入、切圖、正規化快取（依賴 SPRITE_REGISTRY / VFX_REGISTRY）
 9. ./js/sprite-preview.js      → drawDebugLabel / drawAnchorCrosshair / resolveAnimSequence / drawCharacter / renderSpritePreview（須在 vfx-renderer 與 stage-renderer 之前）
10. ./js/vfx-renderer.js        → 各門派特效與護盾（執行期依賴 drawAnchorCrosshair、state、sprite-engine）
11. ./js/stage-renderer.js      → 畫布自適應、drawBg、gameLoop 主迴圈（執行期依賴 drawCharacter、vfx-renderer、state、boardCanvas）
12. ./js/audio.js               → 音效函式（toggleSound 會同步 lobby-sound-btn 與 battle-sound-btn）
13. ./js/profile-store.js       → window.ProfileStore
14. ./js/app-flow.js            → window.AppFlow（執行期依賴 SECTS、getSectBaseStats、formatSkillDesc、ProfileStore、JX3Dungeons、DungeonSchema，以及內聯的 state / startBattleWith / resetBattleState / showToast / playSwapSound）
15. index.html 內聯 script      → ENABLE_QA_TOOLS、state/ruleOptions/combatLog、戰鬥邏輯、QA 抽屜、彈窗；window.onload 依序執行 applyQaEntryVisibility() → autoLoadDefaultSprites() → resizeAllCanvases() → requestAnimationFrame(gameLoop) → AppFlow.init()
```

> 註 1：`state`、`ruleOptions`、`combatLog` 仍定義在 `index.html` 內聯 script；外部模組僅在執行期（事件或 `window.onload` 之後）存取它們。`js/stage-renderer.js` 載入時即取得 `battleCanvas`/`battleCtx` 與 `vfxCanvas`/`vfxCtx`；`boardCanvas`/`boardCtx` 由內聯 script 定義，供 `resizeAllCanvases()` 與 `gameLoop()` 執行期使用。
> 註 2：`js/dungeon-catalog.js` 的 `loadAll()` 會把驗證通過的關卡複本同步到 `window.DUNGEONS_DATA`，`js/dungeon-engine.js` 與技能試算沿用這個全域；`DUNGEONS_DATA` 不再是靜態載入的資料。
> 註 3：Tailwind CDN 與 Google Fonts 仍需要網路；`styles.css` 已補上 `.hidden`、首頁封面、選門派、大廳、彈窗等關鍵樣式，即使 CDN 被擋（例如沙盒預覽或離線）流程仍可操作，但外觀會較樸素。

工具頁（`tools/`）依賴順序（刻意不載入戰鬥模組，主遊戲也不載入工具）：

```
tools/level-designer.html:
  ../js/dungeon-schema.js → ../data/dungeons/index.js → ../js/dungeon-catalog.js（basePath: '../data/dungeons/'）→ ./level-designer.js

tools/sprite-manager.html:
  ../data/elements-sects.js → ../data/sprites-atlas.js → ../js/sprite-engine.js → ../js/vfx-renderer.js → ../js/sprite-preview.js → ./sprite-manager.js
```

> 工具頁不可載入 `js/stage-renderer.js`（載入時即抓 `battle-canvas`）、`js/dungeon-engine.js`、`js/audio.js`、`js/app-flow.js` 或 `index.html` 的戰鬥內聯程式。

---

## 改版紀錄

### v0.1.0 - 2026-12-29（已完成）

- 模組：`data/elements-sects.js`
- 動作：從 `index.html` 內聯 script 抽出五行定義、`ELEMENTS`、`ORB_TYPES`、`getElementMultiplier`、`MOVE_TIME_MIN/MAX`、`PLAYER_DEFAULTS`、`toSafeNumber`、`getSectBaseStats`、`SECTS`、`getSkillStatsCtx`、`formatSkillDesc`、`getAcupointEnemy`、`getActiveSkillView`
- 新增檔案：`data/elements-sects.js`
- 依賴順序變更：`index.html` 新增 `<script src="./data/elements-sects.js">`，置於 `sect-stats.js` 之後、`data/dungeons.js` 之前
- 測試結果：待執行（需開啟 index.html 確認開場選單與技能詳情正常）
- 備註：`getActiveSkillView` 已隨同移出，它會在執行期存取全域 `state`、`ruleOptions`、`getEffAtk`、`getEffectiveCombo` 等（這些在 `index.html` 內聯 script 中定義，載入順序在 elements-sects.js 之後）

### v0.2.0 - 2026-12-29（已完成）

- 模組：`js/dungeon-engine.js`
- 動作：從 `index.html` 內聯 script 抽出 `loadWave(idx)` 波次載入函式（敵人正規化、過波清除時間修正、波次旗幟、HUD 同步）
- 新增檔案：`js/dungeon-engine.js`
- 依賴順序變更：`index.html` 新增 `<script src="./js/dungeon-engine.js">`，置於 `data/dungeons.js` 之後、`data/sprites-atlas.js` 之前
- 測試結果：待執行（需開啟 index.html 確認戰鬥啟動與波次切換正常）
- 備註：`loadWave` 會在執行期存取全域 `state`、`clearMoveTimeMods`、`showStageBanner`、`updateHud`、`syncMoveTimeLimit`（這些仍留在 `index.html` 內聯 script 中）

### v0.3.0 - 2026-12-29（已完成）

- 模組：`js/sprite-engine.js`
- 動作：從 `index.html` 內聯 script 抽出精靈圖載入、去背、自動切圖、正規化快取、`has*Vfx()` 檢查，以及 `autoLoadDefaultSprites()`
- 新增檔案：`js/sprite-engine.js`
- 依賴順序變更：`index.html` 新增 `<script src="./js/sprite-engine.js">`，置於 `data/sprites-atlas.js` 之後、`js/audio.js` 之前
- 測試結果：待執行（需開啟 index.html 確認精靈圖載入、切圖、特效正規化正常）
- 備註：這些函式在執行期存取全域 `state`、`SPRITE_REGISTRY`、`VFX_REGISTRY`、`showToast`、`spSelectKey`、`spKey`、`updateHud`（這些仍留在 `index.html` 內聯 script 中）

### v0.4.0 - 2026-12-29（已完成）

- 模組：`js/vfx-renderer.js`
- 動作：從 `index.html` 內聯 script 抽出各門派特效序列與狀態盾層繪製（`spawnFloatText`, `spawnVfx`, `drawVfxAtlasFrame`, 純陽/萬花/天策/七秀/少林特效函式）
- 新增檔案：`js/vfx-renderer.js`
- 依賴順序變更：`index.html` 新增 `<script src="./js/vfx-renderer.js">`，置於 `js/sprite-engine.js` 之後、`js/audio.js` 之前
- 測試結果：待執行（需開啟 index.html 確認特效繪製正常）
- 備註：`drawVfxAtlasFrame` 內部調用 `drawAnchorCrosshair`（仍留在 `index.html` 內聯 script 中），`sleep` 和 `playHitSound` 同樣來自全域

### v0.5.0 - 2026-12-29（已完成）

- 模組：`js/stage-renderer.js`
- 動作：從 `index.html` 內聯 script 抽出畫布自適應、`drawCharacter`、`drawBg`、`gameLoop` 主迴圈、`drawOrb`、`drawTaijiAura`、`drawDebugLabel`、`drawAnchorCrosshair`、`resolveAnimSequence` 等繪製函式
- 新增檔案：`js/stage-renderer.js`
- 依賴順序變更：`index.html` 新增 `<script src="./js/stage-renderer.js">`，置於 `js/vfx-renderer.js` 之後、`js/audio.js` 之前
- 備註：`js/stage-renderer.js` 載入時建立 `battleCanvas`/`battleCtx` 與 `vfxCanvas`/`vfxCtx`；`boardCanvas`/`boardCtx` 仍由 `index.html` 內聯 script 建立

### v0.5.1 - 2026-12-29（殘留清理與驗證，已完成）

- 修正 `index.html` 內聯 script 重複宣告的 `const ELEMENTS = {...}`（原本與 `data/elements-sects.js` 衝突，會造成 `Identifier 'ELEMENTS' has already been declared` SyntaxError）
- 移除 `index.html` 內殘留的 `resizeCanvasToParent`、`drawCharacter` 殘骸、`drawBg`、`let lastTime`、`gameLoop`、`drawOrb` 整段內聯代碼（共約 400 行）
- 在 `js/stage-renderer.js` 補回 `const battleCanvas = document.getElementById('battle-canvas'), battleCtx = battleCanvas.getContext('2d');`
- 修正 `js/stage-renderer.js` 內 `drawOrb` 盤面 y 軸插值係數：`dt * 14` → `dt * 22`，與原內聯版本一致
- 驗證結果（以瀏覽器開啟 `index.html`）：
  - 頁面載入無 JS 語法／執行期錯誤（僅預覽沙盒 CSP 擋下外部 Tailwind CDN 與 Google Fonts，與專案程式無關）
  - 開場選單可正常進入戰鬥（純陽／三才陣），畫布尺寸正確、角色與敵人精靈圖正常繪製
  - 轉珠拖曳可觸發 `resolveTurn`，回合正常推進、消珠可造成傷害
  - 波次 0 敵人全滅後成功切換至波次 1（`loadWave` 正常）
  - 主動技「兩儀化形」可正常施放，生太極護盾建立、敵人扣血，主迴圈無錯誤
- 備註：`index.html` 現已無任何重複頂層宣告；外部模組函式名稱經 grep 確認皆存在

### v0.6.0 - 2026-12-29（關卡資料改版：`data/dungeons/*.js` 與目錄模組，已完成）

- 模組：`js/dungeon-schema.js`、`js/dungeon-catalog.js`、`data/dungeons/index.js`、`data/dungeons/sancai.js`、`data/dungeons/kongwufeng.js`、`data/dungeons/tiangongfang.js`
- 動作：
  - 新增 `js/dungeon-schema.js`（掛 `window.DungeonSchema`）：`SCHEMA_VERSION = 1`、`ID_PATTERN`、`FILE_PATTERN`、`BG_THEMES`（`courtyard`、`bamboo`、`forge`）、`ENEMY_ELEMENTS`、`ENEMY_SPRITES`、`LIMITS`、`validateDungeon(raw, { expectedId })`、`validateManifestFiles(list)`、`createEnemy`、`createDungeon`、`serializeDungeonFile`、`formatErrors`、`clone`、`getFileStem`、`fileForId`。驗證只接受 `schemaVersion`、`id`、`name`、`subtitle`、`bgTheme`、`waves[{ title, enemies[...] }]`；敵人欄位固定為 `id`、`name`、`element`、`hp`、`atk`、`cd`、`initCd`、`hitCount`、`isBoss`、`spriteId`；`waveNo` 已移除；敵人 ID 在整份關卡內不可重複；關卡 `id` 必須與檔名（去 `.js`）一致。
  - 新增 `data/dungeons/index.js`：設定 `window.JX3_DUNGEON_FILES = ['sancai.js', 'kongwufeng.js', 'tiangongfang.js']`，新增關卡只需把檔案放入 `data/dungeons/` 並把檔名加入此陣列。
  - 原 `data/dungeons.js` 的三個內建關卡轉成 `data/dungeons/sancai.js`、`kongwufeng.js`、`tiangongfang.js`，內容改為 `JX3Dungeons.register({...})`。
  - 新增 `js/dungeon-catalog.js`（掛 `window.JX3Dungeons`）：對外 `register` / `loadAll` / `getAll` / `getById` / `getState`。以 `document.createElement('script')` 動態載入（`async = false`），不使用 `fetch`、ES module 或 localStorage；每個檔案獨立註冊 context，`register()` 以檔名作為 `expectedId` 驗證；單檔 10 秒逾時；失敗或格式錯誤的檔案略過並記錄錯誤；成功載入的關卡複本同步到 `window.DUNGEONS_DATA` 供既有引擎使用。
  - `data/dungeons.js` 已刪除（舊版停用註解一併移除；`data/` 下已無此檔）。
- 新增檔案：`js/dungeon-schema.js`、`js/dungeon-catalog.js`、`data/dungeons/index.js`、`data/dungeons/sancai.js`、`data/dungeons/kongwufeng.js`、`data/dungeons/tiangongfang.js`
- 移除檔案：`data/dungeons.js`
- 依賴順序變更：`index.html` 改為 `data/elements-sects.js` → `data/dungeons/index.js` → `js/dungeon-schema.js` → `js/dungeon-catalog.js` → `js/dungeon-engine.js` → `data/sprites-atlas.js` → …
- 測試結果：見 v0.9.1「關卡目錄與錯誤處理」與「整合流程」；三個關卡於 `file://`（Chromium 預覽、實際 Chrome headless）與本機 HTTP 皆成功載入為 `sancai`、`kongwufeng`、`tiangongfang`。
- 備註：主遊戲不再提供任何關卡匯入、還原或設計器入口；`data/dungeons.js` 的數值（神策統領 20000 HP／520 ATK、商仲永、王彥直、司徒一一等）依轉檔當時的原始資料寫入。

### v0.7.0 - 2026-12-29（角色紀錄、登入首頁、選門派與大廳，已完成）

- 模組：`js/profile-store.js`、`js/app-flow.js`、`index.html`、`styles.css`、`js/audio.js`
- 動作：
  - 新增 `js/profile-store.js`（掛 `window.ProfileStore`）：localStorage key `jx3combo:profile:v1`，只儲存單一角色，欄位 `schemaVersion`（1）、`sectId`、`createdAt`、`updatedAt`、`progression`（本次不實作奇穴，新角色為 `{}`）；`loadProfile` 回傳 `{ ok, status: 'ok'|'missing'|'invalid'|'unavailable', profile, error }`；無效紀錄只回報、不自動刪除；`createProfile` 建立新角色；`saveProfile` 寫入失敗時回傳 `reason: 'unavailable'` 並附上記憶體角色；`clearProfile` 僅供維護使用，流程不自動呼叫。全程不使用 cookie。
  - 新增 `js/app-flow.js`（掛 `window.AppFlow`）：`init`（一律顯示首頁並開始載入關卡目錄）、`startNewGame`、`continueGame`、`cancelOverwrite`、`confirmOverwrite`、`backToLanding`、`confirmSect`、`logout`、`retryDungeonLoad`、`startSelectedBattle`、`returnToLobby`、`showAppScreen`、`renderLobby`、`getActiveProfile`。
  - 流程規則：首頁「初入江湖」在無有效紀錄時直接進選門派；已有有效紀錄時先開覆蓋確認彈窗（取消不改動任何資料；確認後才進選門派並在確認門派時覆寫，`progression` 歸零、`createdAt` 重新產生）。「繼續闖蕩」有有效紀錄直接進大廳；無效、無紀錄或本機儲存不可用時進選門派並顯示對應提示（無效紀錄保留不刪）。localStorage 不可用時仍可用記憶體建立角色遊玩，並提示無法持久保存。
  - 大廳：門派固定不可切換，顯示目前門派與基礎數值、關卡清單（編號、名稱、主題、副標、波數）、重新載入錯誤提示、說明按鈕、音效、`data-qa-entry` 測試鈕、登出與開始對戰；`catalog` 載入中顯示讀取中；`index.js` 缺失、清單為空或無任何有效關卡時顯示錯誤框與「重新載入關卡」按鈕，並停用開始對戰，`startSelectedBattle()` 也會拒絕開戰。登出只在大廳提供，回首頁並保留角色紀錄；戰鬥中呼叫 `AppFlow.logout()` 會被拒絕。
  - `index.html`：移除 `#menu-screen`、`renderMenu`、內聯 `startSelectedBattle`、`backToMenu`、`dungeon-modal`、`sprite-modal`；新增 `#landing-screen`（`assets/logo.jpeg` 滿版封面＋標題「劍網三・五行轉珠錄」＋「初入江湖」「繼續闖蕩」）、`#sect-screen`（提示列、門派卡、基礎數值、技能詳情、確認鈕、返回首頁）、`#lobby-screen`、`#overwrite-modal`。戰鬥頁頂部按鈕改為「返回大廳」「規則/紀錄」「測試」「🔊」；結算按鈕改為「再戰一次」「檢視戰鬥日誌」「返回大廳」。`state.screen` 初始值改為 `'landing'`、`selectedDungeonId: ''`；`startBattleWith` 改呼叫 `AppFlow.showAppScreen('battle')`；新增 `resetBattleState()` 清空戰鬥中途狀態與結算畫面，不儲存任何續戰資料；`buildSectFormulaHtml` 與 `poolEnemies` 不再依賴 `DEFAULT_DUNGEONS`。
  - 封面圖：`assets/logo.jpeg` 實際 1512×2688（9:16、約 3.1 MB、無標題字樣），不裁切、不轉檔、不覆寫，僅以 `<img class="landing-cover">` 配合 CSS `object-fit: cover` 滿版呈現，上方與下方加暗色漸層，標題與按鈕由程式疊加；圖片載入失敗時加上 `.is-failed` 退回深色漸層 `.landing-fallback`。
  - `styles.css`：新增 `.hidden { display: none !important; }`（不依賴 Tailwind）、首頁封面／漸層／fallback／標題／按鈕、`.sect-notice`、`.sect-card`、`.lobby-load-note`、`.lobby-error-box`、`.lobby-empty`、`.dungeon-card`、`.dungeon-no`、`#lobby-start-btn` 停用樣式；`.modal-box` 的 `max-width` 由 `920px` 改為 `500px`，並移除 `#sect-detail-modal` 的 540px 與 `#qa-modal` 的 660px 內聯覆寫。
  - `js/audio.js`：`toggleSound` 同步更新 `lobby-sound-btn`（顯示「🔊 音效」／「🔇 音效」）與 `battle-sound-btn`。
- 新增檔案：`js/profile-store.js`、`js/app-flow.js`
- 依賴順序變更：`index.html` 在 `js/audio.js` 之後新增 `js/profile-store.js`、`js/app-flow.js`；`window.onload` 改為 `applyQaEntryVisibility(); autoLoadDefaultSprites(); resizeAllCanvases(); requestAnimationFrame(gameLoop); AppFlow.init();`（`applyQaEntryVisibility` 於 v0.8.0 加入）。
- 測試結果：見 v0.9.1（首頁、覆蓋／取消／登出、無效紀錄、localStorage 不可用、大廳錯誤與重試等均通過）。
- 備註：大廳的門派摘要會提示「目前門派已固定；如需更換門派，請登出後重新選擇『初入江湖』」；不另存登入狀態，首頁兩顆按鈕直接依紀錄決定流程。

### v0.8.0 - 2026-12-29（戰鬥進出整理、QA 開關與工具入口隱藏，已完成）

- 模組：`index.html`（HTML 與內聯 script）
- 動作：
  - 內聯 script 最上方新增 `const ENABLE_QA_TOOLS = true;`（註解標明上線時改 `false`：停用所有 QA 入口與函式）。
  - 所有 QA 函式（`openQaDrawer`、`qaFullHp`、`qaNextWave`、`qaClearEnemyStatuses`、`qaSetEnemies1Hp`、`qaSetAcupoint`、`qaSwitchToUnmarked`、`qaSetupNonHeartBoard`、`qaSetQi`、`qaSetupFullBoard`、`qaEnemyHeavyHit`、`qaSetJianwu`、`qaSetupQixiuBoard`、`qaTianceReady`、`qaTianceFullReady`、`qaSetupTianceBoard`、`qaShaolinReady`、`qaAddMoveTimeMod`、`qaClearMoveTimeMods`，共 19 個）開頭加上 `if (!ENABLE_QA_TOOLS) return;`。
  - 新增 `applyQaEntryVisibility()`：`window.onload` 時依 `ENABLE_QA_TOOLS` 切換所有 `[data-qa-entry]` 的 `hidden`；大廳與戰鬥頁頂部的「測試」按鈕皆帶 `data-qa-entry`；`false` 時抽屜無法開啟、所有 QA 函式直接返回。
  - 從 `index.html` 移除整段關卡設計器（`dd*`、`openDungeonDesigner` 等）與精靈圖管理員（`sp*`、`renderSpritePreview`、`openSpriteManager`）UI 與程式；玩家介面不再有任何 `tools/` 按鈕或文字連結。
  - 戰鬥進出：頂部「返回大廳」與結算「返回大廳」都呼叫 `AppFlow.returnToLobby()` → `resetBattleState()` 後回到大廳；「再戰一次」以目前角色與關卡重新開始；「檢視戰鬥日誌」呼叫 `openRulesModal('log')`；戰鬥中無登出或換門派入口；重新整理一律回首頁，繼續闖蕩只會進大廳。
- 依賴順序變更：無新增外部檔案。
- 測試結果：見 v0.9.1「QA 開關」與「整合流程」；`ENABLE_QA_TOOLS = false` 時 19 個 QA 函式與 `openQaDrawer` 直接呼叫皆不產生任何狀態變化（血量、氣、劍舞、禪那、波次、盤面、時間修正、敵人血量、目標、主動冷卻、抽屜狀態皆不變），兩個入口按鈕皆隱藏；測試後已改回 `true`。
- 備註：入口隱藏不是權限保護，正式部署時必須直接排除 `tools/` 目錄；本專案沒有 `tools/qa.html`。

### v0.9.0 - 2026-12-29（精靈預覽抽出與 `tools/` 開發工具頁，已完成）

- 模組：`js/sprite-preview.js`、`js/stage-renderer.js`、`js/sprite-engine.js`、`index.html`、`tools/tools.css`、`tools/level-designer.html`、`tools/level-designer.js`、`tools/sprite-manager.html`、`tools/sprite-manager.js`
- 動作：
  - 新增 `js/sprite-preview.js`：自 `js/stage-renderer.js` 搬出 `drawDebugLabel`、`drawAnchorCrosshair`、`resolveAnimSequence`、`drawCharacter`，並自 `index.html` 內聯搬出 `renderSpritePreview`（供 `tools/sprite-manager.html` 每幀呼叫）。此檔不取得戰鬥畫布、不啟動主迴圈，工具頁可單獨載入。
  - `js/stage-renderer.js`：移除上述已搬出的函式；`resizeAllCanvases()` 不再處理 `sp-preview-canvas`；`gameLoop` 不再呼叫 `renderSpritePreview` 或檢查 `sprite-modal`；檔頭依賴註解更新為 `js/sprite-preview.js`。
  - `js/sprite-engine.js`：檔頭依賴註解更新；`loadSpriteImage` 對 `state`／`updateHud` 加 `typeof` 防護（工具頁不需要戰鬥模組）；`autoSliceSpriteSheet` 完成後改為呼叫全域 hook `onSpriteSheetSliced(entry)`（若有定義），取代檢查 `sprite-modal`；工具頁的 `tools/sprite-manager.js` 定義此 hook 重新整理預覽與表單。
  - `index.html`：`<script>` 在 `js/sprite-engine.js` 之後、`js/vfx-renderer.js` 之前加入 `js/sprite-preview.js`（`vfx-renderer.js` 執行期使用 `drawAnchorCrosshair`，`stage-renderer.js` 執行期使用 `drawCharacter`）。
  - 新增 `tools/tools.css`：工具頁專用寬版桌面版面（`.tool-shell` 最大 1360px、`.ld-layout` 兩欄、`.sp-layout` 兩欄，1120px 以下自動收合）。
  - 新增 `tools/level-designer.html` + `tools/level-designer.js`：單一關卡編輯器，`<meta name="robots" content="noindex, nofollow">`。可「新增關卡」、從 `data/dungeons/index.js` 動態載入既有關卡（以 `JX3Dungeons.loadAll({ basePath: '../data/dungeons/', force })`）、編輯波次與敵人全部欄位、完整驗證、下載 `<id>.js`、複製 JS 或預覽輸出（`JX3Dungeons.register(...)` 格式，不含 `waveNo`）。編輯既有關卡時 ID 輸入框鎖定（`disabled`），下載與複製輸出為同名檔案（可用來更新既有檔）；按「複製為新關卡」才會產生不與既有 ID 衝突的新 ID（如 `sancai_copy`、`aaa_copy`）並解除鎖定。若輸入的 ID 與資料夾既有關卡相同，驗證會阻擋並提示先載入原關卡。草稿只存在本工具自己的 localStorage key `jx3combo:level-designer:draft:v1`（主遊戲不讀取），重新整理可還原；沒有立即開戰、不會自動寫回專案。
  - 新增 `tools/sprite-manager.html` + `tools/sprite-manager.js`：`<meta name="robots" content="noindex, nofollow">`。支援 PNG 上傳（blob URL）、去背模式（原生透明／白底洪水填充／白底全域／綠幕／洋紅底）、容忍度或白底閾值、雙向投影自動切圖、即時預覽（角色動畫與特效列切換、底部基準線與除錯框）、動畫設定（`row`／`startCol`／`count`／`fps`／`loop`／`frames`）、還原與「複製完整 JSON」。所有修改只存在該頁記憶體，不會自動寫回 `data/sprites-atlas.js`。
  - 精靈圖工具頁路徑處理：`data/sprites-atlas.js` 的 `url` 以 `index.html` 為基準（`./sect_*`、`./sect_*_skill_01.png`）；工具頁位於 `tools/`，載入時由 `adaptRegistryUrlsForTool()` 改寫為 `../sect_*` 僅供該頁預覽；`spCopyJson()` 複製時再還原成 `./sect_*`，且過濾 `_` 開頭的內部快取鍵。
  - 工具頁依賴：關卡設計器只載入 `../js/dungeon-schema.js`、`../data/dungeons/index.js`、`../js/dungeon-catalog.js`、`./level-designer.js`；精靈圖管理器只載入 `../data/elements-sects.js`、`../data/sprites-atlas.js`、`../js/sprite-engine.js`、`../js/vfx-renderer.js`、`../js/sprite-preview.js`、`./sprite-manager.js`。兩頁皆不載入 `stage-renderer.js`、`dungeon-engine.js`、`audio.js`、`app-flow.js`。
- 新增檔案：`js/sprite-preview.js`、`tools/tools.css`、`tools/level-designer.html`、`tools/level-designer.js`、`tools/sprite-manager.html`、`tools/sprite-manager.js`
- 依賴順序變更：`index.html` 新增 `js/sprite-preview.js`（`js/sprite-engine.js` 之後、`js/vfx-renderer.js` 之前）。
- 測試結果：見 v0.9.1「開發工具頁」與「精靈圖引擎相容性」。
- 備註：`tools/` 的網址與用途只記錄在本檔「開發工具」章節，主遊戲介面完全不出現。

### v0.9.1 - 2026-12-29（整合修正與完整驗收，已完成）

- 整合期間修正：
  - `js/dungeon-catalog.js`：新增 `logError(err, skipped)`，所有被略過的關卡錯誤（manifest 檔名不合法／重複、`register()` 驗證失敗、無呼叫 `register`、ID 與檔名不一致、檔案缺失、逾時）、重複 ID 皆以 `console.warn('[JX3Dungeons] 已跳過：…')` 說明；致命錯誤（找不到 `JX3_DUNGEON_FILES` 陣列、清單為空、無任何有效關卡）以 `console.error('[JX3Dungeons] …')` 說明；部分成功時額外輸出略過數量摘要。`loadAll` 重新載入前會移除舊的 `script[data-jx3-dungeon]` 標籤避免重複執行。
  - `js/app-flow.js`：覆蓋流程新增 `pendingOldSectId`，確保「初入江湖 → 確認覆蓋」後選門派提示列正確顯示舊門派名稱；`continueGame`／`startNewGame` 共用 `noticeKeyForMissing(status)`，本機儲存不可用時提示「本機儲存不可用，仍可選擇門派進行本次遊玩。」；無效紀錄提示「既有紀錄格式無效或門派不存在，請重新選擇門派（確認後將建立新紀錄並覆寫）。」。
  - `index.html`：清除 `openQaDrawer` 重複的守衛；確認 `data/dungeons.js` 已實際刪除。
  - `js/profile-store.js`：`saveProfile` 不可用時仍回傳正規化後的記憶體角色，`AppFlow.confirmSect` 以它進入大廳。
- 測試環境（不使用 Node／後端）：
  - 本機 HTTP：以暫存 PowerShell `HttpListener` 靜態伺服器（位於系統暫存資料夾，不屬於專案）提供 `http://localhost:8765/`，Tailwind CDN 與 Google Fonts 皆成功載入（`window.tailwind` 存在、兩份外部樣式表）。localStorage 完整流程以此環境驗收。
  - `file://`：以 Chromium 預覽開啟 `index.html`（沙盒 CSP 擋下 Tailwind CDN 與 Google Fonts，但自寫 CSS 與所有流程正常），另以實際安裝的 Chrome（`--headless=new`）透過 `<base href="file:///…/jx3combo-main/">` 的暫存測試頁驗證 `file://` 載入、目錄、首頁、建立角色、大廳、開戰、返回、登出、繼續闖蕩，`windowErrors` 為空。`assets/logo.jpeg` 載入為 1512×2688。
  - 工具頁以 HTTP 與實際 Chrome `file://` 直接開啟 `tools/level-designer.html`、`tools/sprite-manager.html` 驗證。
- 測試結果：
  - **首頁與版面**：無紀錄時 `AppFlow.init()` 顯示首頁（`state.screen === 'landing'`，`#landing-screen` 可見）；桌面視窗 1109px 下 `#app-stage`、`#landing-screen`、`#battle-screen` 寬度皆為 500px；封面圖完整載入 1512×2688、`object-fit: cover`、填滿 500×784；規則／紀錄彈窗與 QA 抽屜 `.modal-box` 寬度 500px，覆蓋確認彈窗 `.modal-box` 420px（未超過 500px）。
  - **初入江湖（無紀錄）**：首頁點「初入江湖」→ 選門派頁，提示「尚未建立江湖紀錄，請先選擇門派。」，確認鈕「以此門派踏入江湖」；選萬花並確認 → 大廳，`localStorage['jx3combo:profile:v1']` 寫入 `{ schemaVersion: 1, sectId: 'wanhua', createdAt, updatedAt, progression: {} }`；`document.cookie` 為空。
  - **登出／繼續闖蕩**：大廳登出 → 回首頁，紀錄內容完全不變；「繼續闖蕩」→ 直接進大廳，門派為萬花，`selectedDungeonId` 為 `sancai`。
  - **初入江湖（已有紀錄）／覆蓋**：按「初入江湖」→ 覆蓋確認彈窗開啟（未切換畫面，`desc` 顯示「目前已有『萬花』的角色紀錄…」）；取消 → 彈窗關閉、畫面留在首頁、紀錄不變；再次確認覆蓋 → 選門派頁提示「將以新角色取代目前的『萬花』紀錄，請選擇新門派。」、確認鈕「以此門派重新開始」；先手動在舊紀錄寫入 `progression: { test: 1 }`，選天策並確認後新紀錄 `sectId: 'tiance'`、`createdAt` 已更新、`progression: {}`、欄位只有 `schemaVersion`、`sectId`、`createdAt`、`updatedAt`、`progression`。無效紀錄（`{bad json`）與無效門派（`sectId: 'ghost'`）按「繼續闖蕩」或「初入江湖」皆進選門派並顯示無效提示，且原始無效內容未被自動刪除或改寫；之後確認少林才寫入有效新紀錄。localStorage 不可用（覆寫 `Storage.prototype.setItem` 使其拋錯）：仍可選門派、進大廳、開戰，提示「本機儲存不可用，本次仍可遊玩，但重新整理後可能無法繼續」，重新載入後無角色；記憶體角色存在時「繼續闖蕩」直接進大廳（提示「本機儲存不可用，本次以暫存角色繼續」），「初入江湖」會先跳覆蓋確認。
  - **大廳**：3 張關卡卡（sancai／kongwufeng／tiangongfang）、波數與主題標籤正確；點擊可切換選取（`kongwufeng` 高亮），開始對戰按鈕啟用；門派摘要顯示「目前門派已固定…」；音效鈕「🔊 音效」點擊後變「🔇 音效」，並與戰鬥頁「🔇」按鈕同步（再點可切回）。
  - **關卡目錄與錯誤處理**：暫時在 `data/dungeons/` 放入測試用壞檔（驗證後已刪除），並在記憶體改寫 `window.JX3_DUNGEON_FILES`。部分錯誤清單 `['sancai.js','zz_bad_schema.js','zz_bad_syntax.js','zz_mismatch.js','zz_no_register.js','zz_missing.js','BAD NAME.js','sancai.js']`：只載入 `sancai`，共收集 11 項錯誤（manifest 不合法檔名、manifest 重複檔名、schema 欄位錯誤、語法錯誤未呼叫 register、ID 與檔名不一致、未呼叫 register、檔案 404），console 逐項 `[JX3Dungeons] 已跳過：…` 與摘要，大廳顯示「已載入 1 個關卡（另有 11 個檔案未通過驗證）」；全部壞檔 `['zz_bad_schema.js','zz_missing.js']`：大廳顯示錯誤框「沒有載入到任何有效關卡，請檢查 console 的錯誤說明」與錯誤明細、重試按鈕出現、開始對戰停用，呼叫 `AppFlow.startSelectedBattle()` 被拒絕（提示「關卡尚未載入完成」，畫面仍在大廳、未開戰）；`JX3_DUNGEON_FILES = undefined`：錯誤框「找不到關卡註冊表：data/dungeons/index.js 必須設定 window.JX3_DUNGEON_FILES 陣列」、重試按鈕出現、開始停用、console.error；空清單 `[]`：錯誤框「關卡清單是空的，請在 data/dungeons/index.js 加入關卡檔名」；恢復清單後按「重新載入關卡」→ 3 張卡、開始按鈕啟用、重試按鈕隱藏、狀態「共 3 個關卡」。
  - **戰鬥進出**：大廳選空霧峰按「開始對戰」→ 戰鬥頁（`state.currentDungeon.id === 'kongwufeng'`，第 1/3 波）；頂部按鈕為「返回大廳」「規則/紀錄」「測試」「🔊」；以合成 PointerEvent 在盤面做一步有效交換 → 回合由 1 變 2、敵人血量 20000 → 18680（普通攻擊 1,320）、無錯誤；點頂部「返回大廳」→ 大廳、`player === null`、`currentDungeon === null`、結算畫面隱藏、仍選取 `kongwufeng`；`showResult(true)` 後結算按鈕為「再戰一次」「檢視戰鬥日誌」「返回大廳」；「檢視戰鬥日誌」開啟規則彈窗並切到紀錄分頁（`#rm-panel-log` 可見、`#rm-panel-general` 隱藏，日誌含「普通攻擊：1200×1.10 = 1,320」與開戰紀錄）；「再戰一次」重新開始同關卡第 1 波、玩家滿血、回合重置；結算「返回大廳」回大廳；戰鬥中直接呼叫 `AppFlow.logout()` 被拒絕（畫面與 `state.screen === 'battle'` 不變），戰鬥頁 DOM 無「登出」按鈕；戰鬥中重新整理頁面 → 回首頁、`state.player === null`，紀錄保留，按「繼續闖蕩」只進大廳（不續戰）。
  - **QA 開關**：`ENABLE_QA_TOOLS = true` 時大廳與戰鬥的「測試」按鈕皆顯示，`openQaDrawer()` 可開啟抽屜（寬 500px），`qaFullHp()` 補滿血量、`qaSetQi(4)` 設定氣、`qaNextWave()` 由第 0 波進到第 1 波（敵人 `sc_2a`、`sc_2b`）。暫時改為 `false` 重新載入：兩個 `[data-qa-entry]` 按鈕皆加 `hidden`；依序直接呼叫 `openQaDrawer`、`qaFullHp`、`qaSetQi`、`qaSetJianwu`、`qaShaolinReady`、`qaTianceReady`、`qaTianceFullReady`、`qaSetAcupoint`、`qaSetEnemies1Hp`、`qaClearEnemyStatuses`、`qaSwitchToUnmarked`、`qaAddMoveTimeMod`、`qaClearMoveTimeMods`、`qaSetupFullBoard`、`qaSetupNonHeartBoard`、`qaSetupQixiuBoard`、`qaSetupTianceBoard`、`qaNextWave` 後，血量、氣、劍舞、禪那、波次、盤面、時間修正數量、敵人血量、目標索引、抽屜狀態（`modalOpen`）完全未變；之後已改回 `true`（預設值）。
  - **開發工具頁 — 關卡設計器**（HTTP）：`<meta name="robots" content="noindex, nofollow">`；寬版兩欄版面；預設新草稿 `new-level` 通過驗證、可下載；輸入 `Bad ID!` → 顯示「id：ID 必須是小寫英數字、底線或連字號，長度 1～40…」、下載停用、檔名顯示「ID 尚未通過驗證」；改 `aaa` → 通過、下載檔名 `aaa.js`；新增波次與敵人 → 敵人 ID 自動遞增不重複（`enemy_1`、`enemy_2`、`enemy_3`）；按「複製為新關卡」→ `aaa_copy`、ID 解鎖、名稱加「（複製）」、敵人 ID 重新去重；載入既有 `sancai` → ID 輸入框 `disabled`、3 波、輸出檔名 `sancai.js`、驗證通過；從既有複製 → `sancai_copy` 解鎖；手動把 ID 改成 `kongwufeng` → 驗證阻擋「資料夾已有 ID 為『kongwufeng』的關卡…」、下載停用；`aaa` 下載（攔截 anchor click 與 Blob 內容）→ `download === 'aaa.js'`、內容為 `JX3Dungeons.register({...})`、不含 `waveNo`；重新整理後草稿由 `jx3combo:level-designer:draft:v1` 還原（ID `aaa`、3 波）；該來源在建立角色前 localStorage 只有這個草稿 key；頁面沒有開戰功能。
  - **開發工具頁 — 精靈圖管理器**（HTTP）：`noindex`；寬版版面；下拉選單 26 個 key（11 個角色／敵人圖集 + 15 個特效圖集：`sect_chunyang`…`enemy_mech`、`chunyangVfx`…`moHe`）；預覽畫布 1006×298 正常繪製純陽角色；5 張動畫設定卡；切到 `chunyangVfx` → 圖片以 `../sect_chunyang/sect_chunyang_skill_01.png` 載入成功、預覽控制列顯示 `R0R1R2R3R4`、5 列皆載入；複製完整 JSON（攔截 `navigator.clipboard.writeText`）→ 長度 58,117、含 `SPRITE_REGISTRY` 與 `VFX_REGISTRY`、`sect_chunyang.url` 還原為 `./sect_chunyang/sect_chunyang_01.png`、`chunyangVfx.url` 為 `./sect_chunyang/sect_chunyang_skill_01.png`、沒有 `_` 開頭鍵與 `../sect_` 殘留；修改 `sect_wanhua` 動畫 `fps = 9`、`frames = '0,1, 2 ,x'` → 正規化為 `[0,1,2]`；上傳以 canvas 產生的 256×128 白底四色橢圓 PNG（blob URL）→ 載入完成；設 `white_flood` 後「自動切圖」→ 2 列各 2 格共 4 格、`cellW 64`、`cellH 44`、toast「自動切圖完成：2 列共 4 格（R0:2, R1:2）」；處理後像素角落 alpha = 0、橢圓中心維持原色 `(192,57,43,255)`；「還原」清空自訂切圖與圖片；頁面無戰鬥引擎全域（`state`／`startBattleWith`／`BattleEngine` 皆未定義）。
  - **工具頁 `file://`**：實際 Chrome headless 直接開啟兩個工具頁，關卡設計器載入 3 個既有關卡（`ld-existing-item` × 3）、精靈圖管理器渲染 5 張動畫卡與 26 個選項，兩頁皆含 `noindex`。
  - **靜態檢查**：全專案無 `fetch(`、`XMLHttpRequest`、`type="module"`、`import … from`、`export`；`localStorage` 僅出現於 `js/profile-store.js`（角色紀錄）與 `tools/level-designer.js`（工具草稿）；`index.html`、`js/` 無 `menu-screen`、`renderMenu`、`backToMenu`、`DEFAULT_DUNGEONS`、`saveDungeons`、`dungeon-modal`、`sprite-modal`、`openDungeonDesigner`、`openSpriteManager` 等殘留；玩家介面 DOM 無 `tools/` 連結或文字；`data/` 下只有 `elements-sects.js`、`sprites-atlas.js`、`dungeons/index.js`、`dungeons/sancai.js`、`dungeons/kongwufeng.js`、`dungeons/tiangongfang.js`（`data/dungeons.js` 不存在）；`tools/` 只有 `level-designer.html`、`level-designer.js`、`sprite-manager.html`、`sprite-manager.js`、`tools.css`（無 `qa.html`）。
- 未涵蓋／備註：
  - 未在無網路環境實測 Tailwind CDN／Google Fonts 失敗時的全站外觀（僅在沙盒預覽 CSP 擋下時確認首頁與流程可操作）；`styles.css` 已補上 `.hidden` 與新畫面樣式。
  - 音效只驗證按鈕文字與狀態同步，未以聽覺驗證實際播放；下載功能以攔截 anchor click 與 Blob 內容驗證，未經作業系統另存新檔對話框。
  - 戰鬥只驗證一回合有效拖曳交換與 QA 換波，未從頭打完三波通關（結算畫面以 `showResult()` 觸發驗證按鈕與返回流程）。

---

## 開發工具（`tools/`，僅本機開發使用，不上線）

> 主遊戲 `index.html` 與任何玩家可見介面都不會出現以下網址、按鈕或文字連結；下列資訊只記錄在本檔。兩頁皆有 `<meta name="robots" content="noindex, nofollow">` 且為寬版桌面版面。**入口隱藏不是權限保護，正式部署時請直接排除整個 `tools/` 目錄。**

| 網址（相對於專案根目錄） | 用途 | 使用方式 |
|------|------|------|
| `tools/level-designer.html` | 關卡設計器（單一關卡編輯器） | 直接以瀏覽器開啟（HTTP 或 `file://` 皆可）。「新增關卡」建立空白草稿；右側「資料夾既有關卡」從 `../data/dungeons/index.js` 動態載入，按「載入」後 ID 鎖定；「複製為新關卡」才會產生新 ID；修正驗證錯誤後按「下載 .js 檔」或「複製 JS」。完成後把 `<id>.js` 放進 `data/dungeons/`，把檔名加入 `data/dungeons/index.js` 的 `JX3_DUNGEON_FILES`，重新整理主遊戲在大廳確認。草稿只存在 `localStorage['jx3combo:level-designer:draft:v1']`（主遊戲不讀取），沒有立即開戰、不會自動寫回專案。 |
| `tools/sprite-manager.html` | 精靈圖與特效管理器 | 直接以瀏覽器開啟（HTTP 或 `file://` 皆可）。左側選圖集、即時預覽（`js/sprite-preview.js` 共用繪製）、上傳 PNG、去背、自動切圖、還原；右側編輯圖片網址、去背模式、cols/rows/scale/flip/debug 與五種角色動畫（`idle`／`attack`／`skill`／`hurt`／`defeat`）；完成後按「複製完整 JSON」自行更新 `data/sprites-atlas.js`。修改只存在該頁記憶體，不會自動寫回，也不會覆寫原始 PNG。工具頁載入時把 `./sect_*` 改寫為 `../sect_*` 僅供預覽，複製 JSON 時還原為 `./sect_*`。 |

- 工具頁**不可**載入 `js/stage-renderer.js`（載入即存取 `battle-canvas`）、`js/dungeon-engine.js`、`js/audio.js`、`js/app-flow.js` 或 `index.html` 的戰鬥內聯程式；若未來要讓工具頁重用更多戰鬥繪製，請先把共用函式移到 `js/sprite-preview.js` 這類無頂層 DOM 依賴的模組。
- 工具頁共用樣式在 `tools/tools.css`，不要把它連進 `index.html`；主遊戲所有畫面（含彈窗）維持直式 `max-width: 500px`。
- `tools/sprite-manager.js` 會定義全域 `onSpriteSheetSliced(entry)` 供 `js/sprite-engine.js` 的自動切圖完成後呼叫；主遊戲不定義此函式，因此主遊戲的行為不受影響。

---

## 修改前必讀

- 8 張 PNG 皆為真透明 RGBA，`chromaKey` 必須保持 `'none'`，嚴禁開啟白底／綠幕去背。
- `mergeGap` 不可亂改：純陽 `8`、萬花 `12`、七秀 `18`、少林 `8`。
- `state`、`ruleOptions`、`combatLog` 等全域變數在拆分期間仍留在 `index.html`，新模組透過全域存取；未來可考慮抽出 `js/game-state.js` 統一管理。
- **封面圖**：`assets/logo.jpeg` 是原始素材（1512×2688、9:16、約 3.1 MB、無標題字樣），不可裁切、轉檔、壓縮或覆寫；首頁只在 CSS 以 `object-fit: cover` 滿版呈現，標題與按鈕由程式疊加，圖片失敗時退回 `.landing-fallback` 深色漸層。首頁就是登入首頁，不要再加封面頁或另存登入狀態。
- **流程只能走 `AppFlow`**：`index.html` 開啟一律 `AppFlow.init()` → 首頁；大廳固定門派、不提供切換，登出只在大廳；換門派只能登出後按「初入江湖」並確認覆蓋。`AppFlow.logout()` 在非大廳會被拒絕，不要在戰鬥頁加登出或換門派。
- **戰鬥不存中途狀態**：重新整理一律回首頁；「返回大廳」與結算「返回大廳」都必須呼叫 `AppFlow.returnToLobby()`（內部先 `resetBattleState()` 清空 `player`、`currentDungeon`、`enemies`、特效與結算畫面）再回大廳。不要加入戰鬥續戰、通關解鎖、帳號、雲端同步或多角色。
- **角色紀錄**：只用 localStorage，key `jx3combo:profile:v1`，不可用 cookie 或後端；只存一份角色，欄位 `schemaVersion`（1）、`sectId`、`createdAt`、`updatedAt`、`progression`（本次不實作奇穴）。覆寫時建立全新角色（`progression` 歸零、`createdAt` 更新）；無效紀錄或無效門派只提示、不自動刪除或改寫；localStorage 不可用時仍允許以記憶體角色遊玩並提示，不可讓流程中斷。
- **關卡資料**：全部放在 `data/dungeons/*.js`，檔名（去 `.js`）即關卡 ID，內容呼叫 `JX3Dungeons.register({ schemaVersion: 1, id, name, subtitle, bgTheme, waves: [{ title, enemies: [...] }] })`；敵人欄位固定 `id`、`name`、`element`、`hp`、`atk`、`cd`、`initCd`、`hitCount`、`isBoss`、`spriteId`；不要再加 `waveNo`。不可使用 JSON 關卡、`fetch`、ES module 或 localStorage 儲存關卡；主遊戲不提供匯入／還原。新關卡必須同時把檔名加入 `data/dungeons/index.js` 的 `window.JX3_DUNGEON_FILES`。
- **關卡目錄錯誤處理**：`js/dungeon-catalog.js` 對格式錯誤的檔案略過並在 console 逐項說明（`[JX3Dungeons] 已跳過：…`）；`index.js` 缺失、清單為空或沒有任何有效關卡時，大廳必須顯示錯誤框與「重新載入關卡」重試按鈕、停用開始對戰，`startSelectedBattle()` 也必須拒絕開戰。新增錯誤類型時請同步更新 `logError` 與大廳錯誤框明細。
- **主遊戲直式版面**：`#app-stage` 內所有畫面（含彈窗）最大寬 500px；`.modal-box` 已是 `max-width: 500px`，不要再加回 540px／660px／920px 等內聯或 CSS 覆寫。只有 `tools/` 頁面使用 `tools/tools.css` 的寬版桌面版面。
- **開發工具與玩家介面隔離**：玩家介面不得出現任何 `tools/` 按鈕、文字連結或 `fetch` 提示；`tools/` 網址與用途只記在本檔「開發工具」章節；沒有 `tools/qa.html`。工具頁都必須保留 `noindex, nofollow`，不可自動寫回 `data/dungeons/` 或 `data/sprites-atlas.js`；`tools/level-designer.js` 的草稿只能使用自己的 key `jx3combo:level-designer:draft:v1`。上線部署時排除 `tools/`，因為入口隱藏不是權限保護。
- **QA 開關**：`index.html` 內聯 script 最上方 `const ENABLE_QA_TOOLS = true;`（上線改 `false`）。新增 QA 函式時，開頭必須加 `if (!ENABLE_QA_TOOLS) return;`；新增 QA 入口按鈕時必須加 `data-qa-entry` 屬性（由 `applyQaEntryVisibility()` 統一隱藏）；`window.onload` 必須先呼叫 `applyQaEntryVisibility()`。`true` 時抽屜在 `index.html` 內，不另開 `tools/qa.html`。
- **精靈圖與工具頁**：`drawDebugLabel`／`drawAnchorCrosshair`／`resolveAnimSequence`／`drawCharacter`／`renderSpritePreview` 位於 `js/sprite-preview.js`，`index.html` 必須在 `js/sprite-engine.js` 之後、`js/vfx-renderer.js` 之前載入它。`js/sprite-engine.js` 不得在頂層或回呼中無防護存取 `state`、`updateHud` 或主遊戲 DOM（工具頁也會載入它）；與工具頁的整合只能透過 `onSpriteSheetSliced(entry)` 這類存在才呼叫的 hook。`data/sprites-atlas.js` 的 `url` 永遠以 `index.html` 為基準（`./sect_*`），不要改成 `../`（工具頁會在記憶體中自行改寫並在複製 JSON 時還原）。
- **沒有建置流程**：本專案不使用 Node、打包器或後端；全部以傳統 `<script>` 載入（不用 ES module）。Tailwind CDN 與 Google Fonts 仍需網路；`styles.css` 已補上 `.hidden` 與新畫面樣式，新增 UI 時請同時提供不依賴 Tailwind 的關鍵樣式（至少顯示／隱藏與版面尺寸）。
- **測試方式**：`file://` 可直接雙擊 `index.html` 測試；完整 localStorage 流程請以任一靜態 HTTP 伺服器開啟專案根目錄驗收（本次使用暫存 PowerShell `HttpListener`，不屬於專案）。工具頁可用 `tools/level-designer.html`、`tools/sprite-manager.html` 直接開啟。