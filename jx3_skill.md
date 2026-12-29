---
name: jx3combo-architecture
description: 《劍網三・五行轉珠錄》（jx3combo-main）專案架構與圖檔／資料拆分指引。在修改角色或特效精靈圖、調整 Atlas 座標與去背／切圖參數、擴充門派或關卡資料、排查 HUD 圖示或 Canvas 渲染層順序、以及將 index.html 進一步模組化拆分時優先載入。
---

# 《劍網三・五行轉珠錄》架構與拆分地圖（以 `index.html` 為入口）

## 1. 專案檔案現況總覽（2026-12-29 重新盤點：51 個檔案，總計 68,559,823 bytes，不含 `.opencode/`）

> 本節的檔案清單、大小、行數與 `index.html` 行號已於 2026-12-29 逐檔實測重寫；第 3 節之後的函式級索引（行號、行區間）仍屬舊版拆分時的記載，**改動前請先回讀原檔**（見第 7 節）。
> 總 bytes 含本檔與各門派 `CHANGELOG.md`，**本檔一編輯這個數字就過期**，只能當量級參考，不別當驗收依據。

### 1.1 程式與樣式檔（拆分已完成，`index.html` 只留 UI 與主迴圈）

| 檔案路徑 | 大小 / 行數 | 狀態 | 職責摘要 |
| --- | --- | --- | --- |
| `index.html` | 113,319 bytes / 1,831 行 | 主入口 | 畫面 DOM、彈窗、載入順序（行 352–373 依序引入 14 個本機腳本）；內聯 `<script>` 只剩行 375–1866（UI 流程與主迴圈） |
| `styles.css` | 9,627 bytes / 237 行 | 已拆分 | CSS 變數、舞台容器（`max-width: 500px`, `100dvh`）、按鈕／捲軸／浮動傷害／彈窗／Toast 樣式 |
| `sect-stats.js` | 1,570 bytes / 31 行 | 已拆分 | `window.SECT_BASE_STATS`（避開 GitHub Pages／本機 `fetch` JSON 的 CORS 問題） |
| `data/elements-sects.js` | 14,151 bytes / 253 行 | 已拆分 | 五行相生相剋、門派屬性與珠色定義（原建議模組 A） |
| `data/dungeons/index.js` ＋ `sancai.js`／`kongwufeng.js`／`tiangongfang.js` | 427＋1,510＋1,348＋1,526 bytes / 8＋31＋30＋31 行 | 已拆分 | `window.JX3_DUNGEON_FILES` 註冊表（檔名清單）＋一檔一副本，由 `js/dungeon-catalog.js` 以 `JX3Dungeons.register(...)` 載入 |
| `data/dungeons.js` | 4,278 bytes / 62 行 | ⚠️ 遺留、未被載入 | 舊單檔版副本資料（`DEFAULT_DUNGEONS`／`DUNGEONS_DATA`）。`index.html` 已改載 `data/dungeons/index.js`，`REFACTORING.md` 標記為「已刪除」但檔案仍在。**不得與新註冊表混用**；要刪檔需另行確認 |
| `data/sprites-atlas.js` | 24,355 bytes / 337 行 | 已拆分 | 10 組實測 Atlas 座標（純陽、萬花、天策、七秀、少林各人物＋特效）、`cloneAtlasRows`、`createRegEntry`、`SPRITE_REGISTRY`、`VFX_REGISTRY` |
| `js/sprite-engine.js` | 19,362 bytes / 403 行 | 已拆分 | 登錄查詢、圖片載入與去背、`autoSliceSpriteSheet`、`getNormalizedVfxFrame` 正規化快取 |
| `js/sprite-preview.js` | 9,101 bytes / 167 行 | 已拆分 | 遊戲內精靈圖預覽（走 `customRows` 分支） |
| `js/vfx-renderer.js` | 21,023 bytes / 413 行 | 已拆分 | `drawVfxAtlasFrame`、各門派特效序列與狀態盾層 |
| `js/stage-renderer.js` | 20,602 bytes / 353 行 | 已拆分 | 畫布尺寸、角色繪製與 `gameLoop` 主迴圈 |
| `js/dungeon-schema.js`／`js/dungeon-catalog.js`／`js/dungeon-engine.js` | 10,393／6,781／1,764 bytes / 310／203／28 行 | 已拆分 | 副本資料驗證、載入註冊表、副本執行介面 |
| `js/profile-store.js`／`js/app-flow.js` | 4,505／18,172 bytes / 129／450 行 | 已拆分 | 存檔與設定持久化、選單／戰鬥流程串接 |
| `js/audio.js` | 2,898 bytes / 36 行 | 已拆分 | Web Audio API 五聲音階音效系統（11 個播放函式與開關） |
| `tools/sprite-manager.html`＋`.js`／`tools/level-designer.html`＋`.js`／`tools/tools.css` | 6,502／10,075／5,676／22,243／10,796 bytes | 工具頁 | 精靈圖管理器（`spAutoSlice()` 手動觸發自動切圖）與關卡編輯器，非遊戲執行鏈 |

### 1.2 美術圖集與對應規格檔（10 張 PNG 實測皆為真透明 RGBA）

| 門派 | 角色精靈圖（大小 / 尺寸 / mode） | 對應規格檔 | 特效精靈圖（大小 / 尺寸 / mode） | 對應規格檔 |
| --- | --- | --- | --- | --- |
| 純陽 | `sect_chunyang/sect_chunyang_01.png`（5,225,787 bytes / `2304×1728` RGBA） | `sect_chunyang_01.txt`（8,323 bytes） | `sect_chunyang/sect_chunyang_skill_01.png`（6,387,713 bytes / **`2048×1920`** RGBA，6 列）；舊 `1152×864` 版保留為 `sect_chunyang_skill_01@20261229.png`（2,156,325 bytes） | `sect_chunyang_skill_01.txt`（6,630 bytes，**記載的是舊 1152×864 圖，座標以 `CHUNYANG_VFX_ATLAS` 實測為準**） |
| 天策 | `sect_tiance/sect_tiance_01.png`（5,660,853 bytes / `2688×1512` RGBA） | `sect_tiance_01.txt`（7,905 bytes） | `sect_tiance/sect_tiance_skill_01.png`（5,687,310 bytes / `2240×1790` RGBA） | `sect_tiance_skill_01.txt`（9,480 bytes） |
| 萬花 | `sect_wanhua/sect_wanhua_01.png`（5,278,031 bytes / `2304×1728` RGBA） | `sect_wanhua_01.txt`（7,564 bytes） | `sect_wanhua/sect_wanhua_skill_01.png`（6,330,277 bytes / `2304×1728` RGBA） | `sect_wanhua_skill_01.txt`（30,873 bytes） |
| 七秀 | `sect_qixiu/sect_qixiu_01.png`（5,456,793 bytes / `2304×1728` RGBA） | `sect_qixiu_01.md`（6,780 bytes） | `sect_qixiu/sect_qixiu_skill_01.png`（6,158,024 bytes / `2304×1728` RGBA） | `sect_qixiu_skill_01.md`（6,522 bytes） |
| 少林 | `sect_shaolin/sect_shaolin_01.png`（5,569,477 bytes / `2496×1664` RGBA） | `sect_shaolin_01.txt` | `sect_shaolin/sect_shaolin_skill_01.png`（10,337,338 bytes / `2496×1664` RGBA） | `sect_shaolin_skill_01.txt`（**注意：該 txt 記載的 1248×832／路徑 `./sprites/...` 為舊版圖資訊，實際 PNG 為 2496×1664，座標以 `SHAOLIN_*_ATLAS` 實測為準**） |

---

## 2. `index.html` 載入順序與啟動生命週期

1. 行 7–10：Tailwind CSS CDN 與 Google Fonts（`Noto Sans TC`、`Noto Serif TC`）
2. 行 11：`./styles.css`
3. 行 352：`./sect-stats.js`（失敗時設 `window.__SECT_STATS_LOAD_FAILED = true`）
4. 行 355：`./data/elements-sects.js`
5. 行 358–363：`./data/dungeons/index.js` → `./js/dungeon-schema.js` → `./js/dungeon-catalog.js` → `./js/dungeon-engine.js`（註冊表 → schema → 載入器 → 執行介面）
6. 行 364–368：`./data/sprites-atlas.js` → `./js/sprite-engine.js` → `./js/sprite-preview.js` → `./js/vfx-renderer.js` → `./js/stage-renderer.js`
7. 行 369：`./js/audio.js`
8. 行 372–373：`./js/profile-store.js` → `./js/app-flow.js`
9. 行 375–1866：內聯 `<script>`（UI 流程與主迴圈）
10. 行 1859–1865：`window.onload` → `applyQaEntryVisibility()` → `autoLoadDefaultSprites()` → `resizeAllCanvases()` → `requestAnimationFrame(gameLoop)` → `AppFlow.init()`

**硬性依賴順序（拆分後不可對調）：**
- `sect-stats.js` → 先於 `getSectBaseStats()`（否則誤判為 fallback）
- `data/dungeons/index.js` → 先於 `js/dungeon-catalog.js`（讀 `window.JX3_DUNGEON_FILES`）→ 先於任何讀 `DUNGEONS_DATA` 的程式（`js/dungeon-engine.js`、`index.html` 行 1652 的 fallback、`js/app-flow.js` 選關）
- ⚠️ 已遺留的 `data/dungeons.js` 也自定義全域 `DUNGEONS_DATA`／`STORAGE_KEY`／`saveDungeons()`，**若被誤加回載入鏈會覆寫新註冊表的結果**；新增副本只放 `data/dungeons/<id>.js` 並把檔名加入 `index.js`
- `data/sprites-atlas.js` → 先於所有使用 `SPRITE_REGISTRY` / `VFX_REGISTRY` 物件參考比對的函式（`getNormalizedVfxFrame`、`loadSpriteImage`、`renderSpritePreview`）；其中 `getNormalizedVfxFrame`、`loadSpriteImage`、`renderSpritePreview` 直接以 `VFX_REGISTRY.chunyangVfx`／`wanhuaVfx`／`tianceVfx`／`qixiuVfx` 物件參考分支
- `js/audio.js` → 先於戰鬥與 UI 事件呼叫音效函式

---

## 3. 已拆分檔案的資料定義規格

### 3.1 `styles.css`（237 行）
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

### 3.3 副本資料：`data/dungeons/`（新）與 `data/dungeons.js`（⚠️ 遺留）
- 現行載入鏈：`data/dungeons/index.js`（`window.JX3_DUNGEON_FILES = ['sancai.js','kongwufeng.js','tiangongfang.js']`，順序即顯示順序）→ `js/dungeon-schema.js`（欄位驗證）→ `js/dungeon-catalog.js`（以 `basePath: 'data/dungeons/'` 載入並 `JX3Dungeons.register(...)`，把結果寫入全域 `DUNGEONS_DATA`）→ `js/dungeon-engine.js`
- 新增關卡只放 `data/dungeons/<id>.js` 並把檔名加進 `index.js`（`tools/level-designer.html` 可下載產出）
- `data/dungeons.js`（62 行）**不在載入鏈內**，內容仍是舊單檔版：`STORAGE_KEY = 'jx3_orb_rpg_dungeons'`、`DEFAULT_DUNGEONS`、`DUNGEONS_DATA`、`saveDungeons()`。三個內建副本的對照（新檔內容相同）：
  - `sancai`（三才陣，`bgTheme: 'courtyard'`）：使用 `enemy_guard`、`enemy_blade`、`enemy_boss_sc`
  - `kongwufeng`（空霧峰，`bgTheme: 'bamboo'`）：使用 `enemy_guard`、`enemy_blade`、`enemy_boss_kw`
  - `tiangongfang`（天工坊，`bgTheme: 'forge'`）：使用 `enemy_mech`、`enemy_blade`、`enemy_boss_tg`
- 敵人欄位結構：`{ id, name, element, hp, atk, cd, initCd, hitCount, isBoss, spriteId }`

### 3.4 `js/audio.js`（36 行）
- 狀態與底層：`audioCtx`、`soundEnabled`、`ensureAudio()`、`toggleSound()`（同步 `#menu-sound-btn`、`#battle-sound-btn`）、`playTone(freq, dur, type, vol, slideTo)`
- 音效清單：`playSwapSound`、`playComboSound(c)`、`playHealSound`、`playSkillSound`、`playJadeBlastSound`、`playShieldOpenSound`、`playShieldBreakSound`、`playEvadeSound`、`playHitSound(e)`、`playVictorySound`、`playDefeatSound`

### 3.5 `data/sprites-atlas.js`（337 行）

#### A. 通用登錄結構 `createRegEntry(label, cols = 4, rows = 4)`
- 欄位：`label`、`url`、`chromaKey`（預設 `'none'`）、`tolerance`（`35`）、`floodThreshold`（`240`）、`cols`、`rows`、`flipX`、`scale`（`1.0`）、`debugBox`、`sliceMode`（`'char'` 或 `'vfx'`）、`customFrames`、`customRows`、`cellW`、`cellH`、`expectedSize`、`animations`（`idle`/`attack`/`skill`/`hurt`/`defeat`）
- 執行期私有快取（複製 JSON 時排除 `_` 開頭欄位）：`_img`、`_processedCanvas`、`_processedKey`、`_normCache`、`_loadFailed`（尺寸重算時另有 `_normScale`、`_userUploadedSameSizeNotified`）

#### B. `SPRITE_REGISTRY`（角色）

| 鍵名 | 圖檔 / 尺寸 | Atlas 列數（總格數） | `cellW × cellH` | 關鍵動畫設定與備註 |
| --- | --- | --- | --- | --- |
| `sect_chunyang` | `./sect_chunyang/sect_chunyang_01.png`（`2304×1728`） | `CHUNYANG_CHAR_ATLAS`：R0:4 / R1:4 / R2:6 / R3:3 / R4:4（21 格） | `399×306`（max `395×302` + 4） | `idle` 預設 `frames:[0,2,3]`（**略過 R0:1 右手缺劍**），`fps:5.5`；`attack` R1:4 fps11；`skill` R2:6 fps10；`hurt` R3:3 fps10；`defeat` R4:4 fps6 `holdLast:true` |
| `sect_wanhua` | `./sect_wanhua/sect_wanhua_01.png`（`2304×1728`） | `WANHUA_CHAR_ATLAS`：R0:4 / R1:4 / R2:6 / R3:4 / R4:4（22 格） | `356×306`（max `352×302` + 4） | `idle` R0:4 fps6；`attack` R1:4 fps10；`skill` R2:6 fps10；`hurt` R3:4 fps8；`defeat` R4:4 fps6 `holdLast:true` |
| `sect_tiance` | `./sect_tiance/sect_tiance_01.png`（`2688×1512`） | `TIANCE_CHAR_ATLAS`：R0:4 / R1:4 / R2:6 / R3:4 / R4:4（22 格） | `438×288`（max `434×284` + 4） | `idle` R0:4 fps5.5；`attack` R1:4 fps13（~0.31s）；`skill` R2:6 fps11（~0.55s）；`hurt` R3:4 fps11（~0.36s）；`defeat` R4:4 fps7 `holdLast:true` |
| `sect_qixiu` | `./sect_qixiu/sect_qixiu_01.png`（`2304×1728`） | `QIXIU_CHAR_ATLAS`：R0:4 / R1:5 / R2:6 / R3:4 / R4:4（23 格） | `398×319`（max `394×315` + 4） | `chromaKey:'none'`（真透明 RGBA，嚴禁全域白底去背，保護淺象牙內袖與亮銀雙劍）；`idle` R0:4 fps5.5；`attack` R1:5 fps11（~0.45s）；`skill` R2:6 fps11（~0.55s，**R2:5 為雙劍突刺釋放幀**）；`hurt` R3:4 fps10（~0.40s）；`defeat` R4:4 fps7 `holdLast:true` |
| `sect_shaolin` | `./sect_shaolin/sect_shaolin_01.png`（`2496×1664`） | `SHAOLIN_CHAR_ATLAS`：R0:4 / R1:5 / R2:6 / R3:4 / R4:4（23 格） | `372×304`（max `368×300` + 4） | `chromaKey:'none'`（真透明 RGBA）；`idle` R0:4 fps5；`attack` R1:5 fps11（~0.45s，韋陀）；`skill` R2:6 fps7.7（~0.78s 摩訶蓄力，等速近似）；`hurt` R3:4 fps10（~0.40s）；`defeat` R4:4 fps6 `holdLast:true` |
| 未綁圖（向量 fallback） | `url: ''` | — | — | `enemy_guard`、`enemy_blade`、`enemy_boss_sc`、`enemy_boss_kw`、`enemy_boss_tg`、`enemy_mech` |

#### C. `VFX_REGISTRY`（技能特效）

| 鍵名 | 圖檔 / 尺寸 | Atlas 列數（總格數） | `chromaKey` / `mergeGap` | 列（Row）用途對照 |
| --- | --- | --- | --- | --- |
| `chunyangVfx` | `./sect_chunyang/sect_chunyang_skill_01.png`（`2048×1920`；舊 `1152×864` 高解析重製，**寬 ×1.7778、高 ×2.2222 非等比**，並新增第 6 列） | `CHUNYANG_VFX_ATLAS`：R0:6 / R1:6 / R2:6 / R3:6 / R4:6 / R5:4（34 格有效＋R5 兩空格）；登錄 `rows: 6`；R0~R4 rect 已於 2026-12-29 逐格像素實測重建（alpha≥17 內容框外溢側留 2px），R5 僅 1px 貼圖邊不處理 | `'none'` / 預設 `8`（**嚴禁 `>= 11`**，免 R2:1 與 R2:2 沾黏） | R0 生太極（`idle`）、R1 鎮山河（`hurt`；R1:3/4/5 同構強度三檔）、R2 太極無極（`attack`）、R3 兩儀化形（`skill`）、R4 氣燈號（`defeat`）、R5 鎮山河雲霧循環（常駐直繪 `drawVfxAtlasFrame(ctx, e, 5, mi, px, py+6, 100, ...)`，`mi = floor(t×2.2) % 4`；**未登錄在 `animations` 表**，故預覽面板選不到） |
| `wanhuaVfx` | `./sect_wanhua/sect_wanhua_skill_01.png`（`2304×1728`） | `WANHUA_VFX_ATLAS`：R0:5 / R1:4 / R2:6 / R3:6 / R4:4（25 格） | `'none'` / 覆寫 `12`（保護 R0:4 10px 縫隙綠點；跨格最小間隔 `>= 62px`） | R0 陽明指（`attack`）、R1 點穴印記（`hurt`）、R2 春泥護花（`idle`）、R3 玉石俱焚（`skill`）、R4 通用木系命中／扣層爆閃（`defeat`） |
| `qixiuVfx` | `./sect_qixiu/sect_qixiu_skill_01.png`（`2304×1728`） | `QIXIU_VFX_ATLAS`：R0:4 / R1:5 / R2:5 / R3:5（19 格） | `'none'` / 覆寫 `18`（合併 R0:0 水珠與 R3:4 右側 12px 星芒；跨格最小間隔 `36px`，**不可 `>= 36`**）；嚴禁全域白底去背（保護水藍浪花高光） | R0 劍舞印記／迴避環（`idle`, 4 格 fps7 loop）；R1 劍主天地（`attack`, 5 格 fps11）；R2 玳弦急曲（`skill`, 5 格 fps13）；R3 江海凝光（`hurt`, 5 格 fps10，底部錨點 `1.0`）；`defeat` 重用 R0 4 格 fps7 loop（圖集僅 4 列 R0–R3，為預留設定） |
| `tianceVfx` | `./sect_tiance/sect_tiance_skill_01.png`（`2240×1790`） | `TIANCE_VFX_ATLAS`：R0:5 / R1:5 / R2:5 / R3:4 / R4:4（23 格） | `'none'` / 預設 `8`（R0:4 含併入 1px 外側火星；**嚴禁綠幕去背**以保護 R4:2 疾如風） | R0 戰八方（`skill`）、R1 龍牙（`hurt`）、R2 嘯如虎（`idle`）、R3 普攻槍鋒／火芒（`attack`）、R4 天策三寶與不死徽記（`defeat`, fps 0） |
| `shaolinVfx` | `./sect_shaolin/sect_shaolin_skill_01.png`（`2496×1664`） | `SHAOLIN_VFX_ATLAS`：R0:5 / R1:6 / R2:5 / R3:4 / R4:4（24 格） | `'none'` / 覆寫 `mergeGap: 8`（安全範圍 **1~29**：合併 R1 內部碎裂 1~3px；相鄰格最小間距 30px，**不可 `>= 30`**） | R0 韋陀獻杵（`attack`，`playShaolinWeiTuoVfx` 分段 sleep、衝擊幀結算，命中後 50% +1 禪那，觸發限首消非心珠 ≥8）；R1 摩訶無量（`skill`，`playShaolinMoHeVfx`：R1:0 玩家法輪→R1:1 佛掌 `proj` 飛行→R1:2~5 目標腳底底部錨點 `anchorY:1.0`）；R2 無相訣金鐘（`idle`，`drawShaolinWuXiangShield` 常駐盾：open R2:0~2→sustain R2:2↔3→fade R2:4，仿春泥，效果為防禦 +300/2T，觸發限首消消心珠且首消 ≥3 Combo；禪那另於每回合開始回血 5% maxHp/層）；R3 降攻（`hurt`，`spawnShaolinSeqVfx`）；R4 擊暈暈星（`defeat`，`gameLoop` 常駐敵人頭頂：R4:0→R4:1↔2→解除 R4:3） |
| 兼容空鍵 | `url: ''`（`cols:4, rows:1, sliceMode:'vfx'`） | — | — | `shengTaiJi`、`liangYi`、`yuShi`、`yangMing`、`jianWu`、`jianZhu`、`daiXian`、`jiangHai`、`zhanBa`、`moHe`。其中 `jianWu`／`jianZhu`／`daiXian`／`jiangHai` 只是七秀四列的 4×1 兼容空殼，**`index.html` 未引用**；七秀實際特效走 `qixiuVfx` 的 R0–R3；`moHe` 同為兼容空鍵，少林實際特效走 `shaolinVfx` 的 R0–R4 |

---

## 4. `index.html` 內聯 JS 的第二批建議拆分模組（圖檔邏輯＋資料定義）
> 現況：A–E 五個模組目前仍全數內聯於 `index.html`，尚未拆分；以下行號皆為現行版本。

### 模組 A：`data/elements-sects.js`（資料定義層，對應 `index.html` 行 421–672）
- 五行與珠子（Section 1，行 422–440）：`ELEMENTS`（行 425，`metal`/`wood`/`water`/`fire`/`earth`/`heart`）、`ORB_TYPES`（行 433）、`getElementMultiplier(atkElem, defElem)`（行 435；受 `ruleOptions.elementCounter` 控制，剋制 `1.5` / 被剋 `0.7`）
- 基礎素質合併（Section 2 前半，行 442–488）：`MOVE_TIME_MIN = 1.0`（行 445）、`MOVE_TIME_MAX = 30.0`（行 446）、`PLAYER_DEFAULTS`（行 449）、`toSafeNumber()`（行 457）、`getSectBaseStats(sectId)`（行 464；優先序：門派獨立值 > 外部 `defaults` > 內建 `PLAYER_DEFAULTS`）
- 五門派單一資料來源（行 490–672）：`SECTS`（行 491）、`getSkillStatsCtx()`（行 554）、`formatSkillDesc(sk)`（行 566）、`getAcupointEnemy()`（行 571）、`getActiveSkillView()`（行 577）

### 模組 B：`js/sprite-engine.js`（圖檔載入、去背、切圖與正規化快取，對應行 674–1051 ＋ 3491–3494）
- `getRegistryEntry(k)`（行 677）、`invalidateEntryCaches(entry)`（行 679）
- `loadSpriteImage(entry, silent)`（行 686）：
  - 僅對跨網域 `http(s)` URL 設 `crossOrigin = 'anonymous'`，避免 `file://` 或相對路徑被擋
  - `onload` 尺寸與 `expectedSize` 不符時：若等比差異 `< 0.005` 自動縮放 `customRows`/`cellW`/`cellH`/`_normScale`/`expectedSize`；否則清空舊 Atlas 並提示「自動切圖」
  - 當 `entry === VFX_REGISTRY.tianceVfx` 且 `state.screen === 'battle'` 時主動呼叫 `updateHud()`（行 727）
- `applyWhiteFloodFill(imgData, w, h, threshold = 240)`（行 739）：四邊緣 BFS 洪水填充＋邊緣羽化降白邊（保護淺色道袍）
- `getProcessedSpriteSource(entry)`（行 794）：快取鍵 `url|chromaKey|param`；支援 `'none'` / `'white_flood'` / `'white'` / `'green'` / `'magenta'`
- `trimFrame(d, iw, xStart, xEnd, yStart, yEnd, alphaThresh = 20)`（行 826）
- `autoSliceSpriteSheet(entry)`（行 845）：水平投影分列 → 垂直投影切格（角色 `colGate=1`、VFX `colGate=0`）→ VFX 模式 `mergeGap` 水平合併（預設 `8`，行 860：`Number.isFinite(entry.mergeGap) ? entry.mergeGap : (isVfx ? 8 : 0)`）→ `pushIfValid`（`minSize=12`，行 911）→ 寫入 `customRows`、`cellW = maxW+4`、`cellH = maxH+4`、清 `_normCache`
- `getNormalizedVfxFrame(entry, row, col)`（行 942）：快取鍵 `url|chromaKey|param|row|col|x,y,w,h`；特例尺寸與錨點如下：
  - `chunyangVfx` R1:3~5：壓扁透視陣面拉伸還原為正方形畫布（由 `drawChunyangZhenShanHeGround` 的 `scale(1,0.52)` 統一壓回貼地，三格同構互換）
  - `chunyangVfx` R5：原尺寸擷取、底部中心錨點（`anchorY: 1.0`）貼腳底地面
  - `chunyangVfx` R4：氣燈號條置中畫布 `max(168, fr.w) × max(48, fr.h)`（新版 2048 系六格**統一幾何** `302×93`、僅 x 依格平移 → `dh` 恆定、換氣零跳位；舊圖自動退回 168×48）
  - `wanhuaVfx` R2：`max(336*sc, fr.w) × max(280*sc, fr.h)`，底部對齊 `anchorY: 1.0`
  - `wanhuaVfx` 其他列：`max(340*sc, fr.w, fr.h)` 正方形置中，`anchorY: 0.5`
  - `tianceVfx` R2（嘯如虎）：`max(416*sc, fr.w) × max(376*sc, fr.h)`，底部對齊 `anchorY: 1.0`
  - `tianceVfx` R4（徽記）：`max(260*sc, fr.w, fr.h)` 正方形置中，`anchorY: 0.5`
  - `tianceVfx` 其他列：`max(416*sc, fr.w, fr.h)` 正方形置中，`anchorY: 0.5`
  - `qixiuVfx` R3（江海凝光）：`max(432*sc, fr.w) × max(326*sc, fr.h)`，底部對齊 `anchorY: 1.0`（行 1004–1012）
  - `qixiuVfx` 其他列（R0 劍舞環／R1 劍主天地／R2 玳弦急曲）：`max(408*sc, fr.w, fr.h)` 正方形置中，`anchorY: 0.5`（行 1013–1020）
  - 其餘 VFX：`max(200, fr.w, fr.h)` 正方形置中
- 可用性檢查：`hasChunyangVfx()`（行 1033）、`hasWanhuaVfx()`（行 1038）、`hasTianceVfx()`（行 1043）皆要求 `getProcessedSpriteSource(e) && e.customRows?.length >= 5`；`hasQixiuVfx()`（行 1048）要求 `customRows?.length >= 4`（七秀特效圖集僅 4 列）
- `autoLoadDefaultSprites()`（行 3491–3494）：啟動時載入所有含 `url` 的 `SPRITE_REGISTRY` 與 `VFX_REGISTRY`

### 模組 C：`js/vfx-renderer.js`（門派特效序列與狀態盾層，對應行 2223–2514）
- 通用：`spawnFloatText`（行 2223）、`spawnVfx`（行 2229）、`drawVfxAtlasFrame(ctx, entry, row, col, cx, cy, drawSize, opts)`（行 2235，支援 `debugBox` 紅框、`R{row}:{col}` 標籤與十字錨點）
- 純陽：`playChunyangTaijiWujiVfx`（R2，行 2273）、`playChunyangLiangYiVfx`（R3，行 2298）、`drawChunyangZhenShanHeGround`（R1：落劍＋旋轉正圓陣＋氣霧，行 2342）、`drawChunyangShengTaiJiShield`（R0，行 2378）
- 萬花：`playWanhuaYangMingVfx`（R0 飛針＋R1 點穴，行 2414）、`spawnWanhuaWoodBurst`（R4 通用木系爆閃／春泥扣層，行 2438）、`drawWanhuaChunniShield`（R2，`anchorY: 1.0`，行 2445）
- 天策：`spawnTianceSeqVfx(row, x, y, size, fps, opt)`（行 2475，支援 `trackPlayer`、`anchorY`、`delay`、`alpha`；R0 戰八方／R1 龍牙／R2 嘯如虎／R3 普攻火芒）
- 七秀：`spawnQixiuSeqVfx(row, x, y, size, fps, opt)`（行 2496–2514）：依 `qixiuVfx.customRows[row].length` 逐格寫入 `state.qxFxList`；支援 `delay`、`anchorY`（預設 row 3 = `1.0`、其餘 `0.5`）、`flipX`、`trackPlayer`、`alpha`；每格 `age = -(delay + c * step)`、`maxAge = step * 1.15`（`step = 1/fps`），末格 `fadeOut` 且 alpha × 0.9。R0 劍舞環不走此函式，由 `gameLoop` 直接以 7 fps 畫在玩家身上

### 模組 D：`js/stage-renderer.js`（畫布、角色與主迴圈，對應行 2571–3015）
- 畫布與輔助：`battleCanvas`／`vfxCanvas`／`boardCanvas`（行 2574–2575、2519）、`resizeCanvasToParent`（行 2577）、`resizeAllCanvases`（行 2582）、`drawTaijiAura`（無圖集 fallback，行 2591）、`drawDebugLabel`（行 2607）、`drawAnchorCrosshair`（行 2620）、`drawBg`（`bamboo`/`forge`/預設 `courtyard`，行 2739）、`drawOrb`（行 3005–3015）
- 影格選擇：`resolveAnimSequence(anim, rowLength)`（行 2631，優先使用 `anim.frames`，否則依 `startCol` + `count`）
- `drawCharacter(ctx, x, y, scale, opt)`（行 2644）四級優先序：
  1. `customRows` 按列 Atlas：統一以 `cellH` 換算縮放避免戰敗躺平拉大，固定底部中心錨點（`anchorX=0.5, anchorY=1.0`）；開 `debugBox` 同步畫藍虛線 `cellW×cellH` 與紅框 `drawW×drawH`
  2. `customFrames` 平面影格陣列
  3. `cols × rows` 等分切格
  4. 內建向量人物 fallback
- `gameLoop(now)`（行 2751–3003）渲染順序：
  `drawBg` → 震屏偏移 → 後排小怪（`scale 0.56, flipX: true`）→ 腳下圖層（`drawChunyangZhenShanHeGround` 或 `drawTaijiAura`）→ 玩家（`scale 0.98`）→ 人物上層護盾（`drawChunyangShengTaiJiShield` / `drawWanhuaChunniShield`）→ 純陽頭頂氣燈號（R4）→ **七秀劍舞環**（玩家 `jianwu > 0` 時：有圖以 7 fps 畫 `qixiuVfx` R0 於玩家身上 `py - playerDrawH*0.45`、尺寸 `max(112, playerDrawH*1.25)`、`alpha 0.72`；無圖退回光點圓環；皆另畫「迴避 N%」文字，行 2847–2861）→ 主目標敵人（`scale 1.12/0.96`）→ `vfxCanvas` 頂層（`cyFxList` → `whFxList` → `tcFxList` → **`qxFxList`**，後者支援 `trackPlayer` 跟隨玩家並跟隨 `lunge`/`evadeShift`，行 2963–2982）→ `boardCanvas` `drawOrb` → 若 `#sprite-modal.open` 則呼叫 `renderSpritePreview(t)`

### 模組 E：`js/sprite-manager.js`（精靈圖管理彈窗，對應 JS 行 3335–3489／HTML 行 350–409）
- 狀態：`spKey`（行 3336）、`spPreviewAnim`（行 3337）、`spPreviewRow`（行 3338）、`spPreviewStartTime`（行 3339）、`SP_ANIM_KEYS`（行 3340）
- 介面與操作：`openSpriteManager`（行 3342）、`spSyncToleranceUi`（行 3350）、`spUpdateTolerance`（行 3365）、`spSetPreviewAnim`（行 3373）、`spSetPreviewRow`（行 3374）、`spRenderPreviewControls`（行 3376）、`spUpdateAnimProp`（行 3391）、`spSelectKey`（行 3405）、`spUpdateField`（行 3436）、`spAutoSlice`（行 3442）、`spUploadFile`（行 3443）、`spClearImage`（行 3450）、`spCopyJson`（行 3458，過濾 `_` 開頭私有鍵）
- 預覽：`renderSpritePreview(t)`（行 3461–3489）（`wanhuaVfx`、`tianceVfx` 的 R2 與 **`qixiuVfx` 的 R3** 採底部基準線 `anchorY: 1.0` 預覽，行 3472）

---

## 5. 其餘仍留在 `index.html` 的核心遊戲模組索引

| 區段 | 行號 | 核心內容（跨圖檔呼叫點已標出） |
| --- | --- | --- |
| HTML：舞台與彈窗 0–3 DOM | 15–348 | 開場選單、主遊戲視窗、技能詳情試算、規則/紀錄、QA 測試抽屜、關卡設計器 |
| HTML：彈窗 4 DOM | 350–409 | `#sprite-modal`（精靈圖與特效管理介面） |
| Section 6 狀態與計時 | 1053–1259 | `ruleOptions`（行 1056）、`COLS=6`/`ROWS=5`（行 1057）、`state`（行 1060–1094，含 `cyFxList`, `cyShieldFx`, `cyZhenShanHe`, `whFxList`, `whChunniFx`, `tcFxList`, **`qxFxList`**, `screenShake`, `enemyHitBoxes`）、轉珠計時器（行 1097 起）、`createInitialPlayer`（行 1206）、`setPlayerAnim`（行 1226，引用 `getRegistryEntry`）、`addLog`（行 1248）／`showToast`（行 1256） |
| Section 7 開場選單 | 1261–1318 | `renderMenu`（行 1264） |
| Section 8 啟動與波次 | 1319–1405 | `startSelectedBattle`（行 1322）、`startBattleWith`（行 1329）、`restartCurrentBattle`（行 1353）、`backToMenu`（行 1354）、`loadWave`（行 1367）、`selectEnemyTarget`（行 1385）、`ensureAliveTarget`（行 1389）、`showStageBanner`（行 1397）、`getEffAtk`/`getComboStep`/`getEffectiveCombo`（行 1402–1404） |
| Section 9 HUD | 1406–1522 | `updateHud`（行 1409；含 `#player-resource-row .tc-buff-cv` 透過 `getNormalizedVfxFrame(hasTianceVfx(), 4, col)` 繪製天策 R4 圓徽，行 1464 起；七秀 `jianwu`／`jianghaiTurns` 資源 pill，行 1459–1461） |
| Section 10 主動技能 | 1523–1652 | `triggerActiveSkill`（行 1526；串接 `playChunyangLiangYiVfx`、`hasWanhuaVfx`、`spawnTianceSeqVfx(2, ...)`；七秀江海凝光：`spawnQixiuSeqVfx(3, w*0.25, h*0.9, 152, 10, { anchorY: 1.0, alpha: 0.96, trackPlayer: true })`，行 1633–1644） |
| Section 11 回合結算 | 1653–2221 | 盤面、BFS、`resolveTurn`（行 1710）、`executeTurnCombat`（行 1770；串接 `playChunyangTaijiWujiVfx`、`playWanhuaYangMingVfx`、`spawnWanhuaWoodBurst`、`spawnTianceSeqVfx` 0/1/3；七秀：劍主天地 `spawnQixiuSeqVfx(1, …, 148, 11)` 行 1954–1974、玳弦急曲 `sleep(240)` 後 `spawnQixiuSeqVfx(2, …, 138, 13)` ×2 行 1975–1990、江海追擊 `spawnQixiuSeqVfx(3, …, 108, 12, { anchorY: 1.0, alpha: 0.9 })` 行 2005–2016）、`dealDamageToEnemy`（行 2033）、`executeEnemyHitSegment`（行 2055；七秀劍舞迴避逐段獨立檢定 行 2067–2075）、`executeEnemyTurn`（行 2142）、`endOfTurnDecay`（行 2175）、`handleWaveCleared`（行 2209）、`showResult`（行 2216） |
| 特效序列與繪製（模組 C） | 2223–2514 | `spawnFloatText`（2223）、`spawnVfx`（2229）、`drawVfxAtlasFrame`（2235）；純陽 2273／2298／2342／2378；萬花 2414／2438／2445；天策 `spawnTianceSeqVfx`（2475）；七秀 `spawnQixiuSeqVfx`（2496–2514） |
| Section 12 拖曳控制 | 2516–2569 | `boardCanvas` Pointer Events、`getBoardCell`（行 2520）、`finishDrag`（行 2557） |
| Section 13 畫布與主迴圈 | 2571–3015 | 見 §4 模組 D（含七秀劍舞環 行 2847–2861、`qxFxList` 頂層繪製 行 2963–2982） |
| Section 14 前半彈窗 | 3017–3333 | `closeModal`（行 3020）、`openSectDetailModal`（行 3022）、`buildSectFormulaHtml`（行 3042）、`openRulesModal`（行 3099）、`renderCombatLog`（行 3126）、`qa*` 測試函式（行 3134–3261，含 `qaSetJianwu` 行 3199、`qaSetupQixiuBoard` 行 3200–3217）、`dd*` 關卡設計器函式（行 3263–3333） |
| 精靈圖管理器（模組 E） | 3335–3489 | 見 §4 模組 E |
| 啟動 | 3491–3497 | `autoLoadDefaultSprites`（行 3491–3494）、`window.onload`（行 3496） |

---

## 6. 修改與擴充時必守的踩坑清單（Gotchas）

1. **禁止對現有四門派（含七秀人物與特效）共 8 張 PNG 開啟白底／綠幕去背**：8 張 PNG 皆為真透明 RGBA，必須保持 `chromaKey: 'none'`（尤其 `tianceVfx` 開綠幕會毀損 R4:2 疾如風徽記；七秀兩張 PNG 實測角落 alpha = 0，`sect_qixiu_skill_01.md` 舊版的白底洪泛說法已不適用，該檔已更新對齊現況）。
2. **atlas rect 嚴禁等比換算，必須逐格像素實測**：素材重繪或解析度變更後（純陽特效 1152×864 → 2048×1920，x×1.7778、y×2.2222 且網格 5 列 → 6 列），`data/sprites-atlas.js` 的切圖矩形要**用像素量測重建**，不能用「舊 rect × 比例」推。用舊 rect × 16/9 換算出的 R4 氣格 rect 使頭頂氣珠上下各缺一截、正圓變半圓（詳見 `sect_chunyang/CHANGELOG.md` 第 6 版）。驗收必須查「**rect 罩得住該格 alpha bounding box**」這一層——`dx/dy >= 0`、正規化畫布不小於 rect、內容佔比隨影格單調上升，**都不是**充分條件。體檢與建議工具：`.opencode/skills/sprite-atlas-audit/scripts/atlas-audit.ps1`（唯讀，改檔需另行核准）。建議 rect 採**grow-only**語意——只把「墨跡真的越出去」的那一側推到墨跡邊＋`Margin`，已乾淨的四邊絕不外擴（圖集格線帶低 alpha 噪點，外擴會無警示地吞掉鄰格邊緣）。量測需 `-NeighborClamp` 把視窗限縮到與鄰格 rect 的中點，必要時以 `-WinMinY`／`-WinMaxY`（只放寬**量測視窗**）越過中點；`-MinY`／`-MaxY` 則只約束**建議 rect**，兩套不要混用。驗收要跑**雙閾值**：`-AlphaGate 17` 定出 rect 後，再用 `-AlphaGate 40` 覆核一次——若 CLIPPED 只剩 1px 且 40 閾值下消失，那是格線噪點／發光暈，不是真裁圖。改 rect 後務必同步核對登錄條目的 `rows`／`cols` 是否仍等於 atlas 實際列數與最大格數（工具會印 `WARN registry rows != atlas rows`）。
3. **`mergeGap` 不可亂改**：`chunyangVfx` 維持預設 `8`（`>= 11` 會使 R2:1 與 R2:2 沾黏）；`wanhuaVfx` 需保持 `12`（保護 R0:4 內 10px 縫隙綠點）；`qixiuVfx` 需保持 `18`（跨格最小間隔 `36`，**不可 `>= 36`**；用來合併 R0:0 水珠與 R3:4 右側 12px 星芒）。
4. **純陽 `idle` 預設略過 R0:1**：目前 `frames: [0, 2, 3]` 是為了避開右手缺劍格；若補畫完成才改回 `[0, 1, 2, 3]`。
5. **切圖或調閾值後務必清快取**：透過 `invalidateEntryCaches(entry)` 同步清除 `_processedCanvas`、`_processedKey`、`_normCache`。
6. **物件參考強耦合**：`getNormalizedVfxFrame`、`loadSpriteImage`、`renderSpritePreview` 直接比對 `VFX_REGISTRY.*` 物件參考（含 `VFX_REGISTRY.qixiuVfx`），修改登錄表時不可隨意整包重建替換參考。
7. **以七秀／少林為範本新增門派（少林已綁圖：`sect_shaolin` + `shaolinVfx`，走法同七秀模式）或敵人圖集 SOP**：
   - 圖檔輸出 RGBA 放入獨立資料夾（例如 `sect_xxx/`）
   - 在 `data/sprites-atlas.js` 補 `*_CHAR_ATLAS` 與 `SPRITE_REGISTRY` 欄位（`url`, `customRows`, `cellW`, `cellH`, `expectedSize`, `animations`，`chromaKey: 'none'`）
   - 若含特效圖集：在 `data/sprites-atlas.js` 新增 `VFX_REGISTRY` 條目（`sliceMode: 'vfx'`、必要時 `mergeGap`），完整範本為 `qixiuVfx`：`index.html` 補 `hasXxxVfx()`（門檻依列數，七秀為 `>= 4`）→ `getNormalizedVfxFrame()` 正規化尺寸與錨點分支（七秀 R3 底部 `anchorY 1.0`、其餘列中心 `408`）→ `state.*FxList`（七秀為 `qxFxList`）→ `spawnXxxSeqVfx()`（七秀為 `spawnQixiuSeqVfx`）→ `updateHud()` / `triggerActiveSkill()` / `executeTurnCombat()` 呼叫點 → `gameLoop` 頂層繪製（`vfxCanvas`）與玩家身上的常駐環（`battleCtx`，七秀劍舞環行 2847–2861）
   - 只補兼容空鍵（如 `jianWu`、`jianZhu`、`daiXian`、`jiangHai` 四個 `url: ''` 的 4×1 條目）不會產生任何效果；`index.html` 未引用它們，七秀實際特效一律走 `qixiuVfx` 的 R0–R3

---

## 7. 本版 Skill 尚未逐行展開的區段（修改前需回讀原檔）

> ⚠️ 本節與第 4、5 節的 `index.html` **行號與行區間是拆分前 3,499 行版本的記載，早已過期**（現檔 1,831 行）。僅「哪些函式／區段還沒展開」的清單可用，行號一律以現在檔案為準。

- **Atlas rect 體檢進度（2026-12-29）**：`chunyangVfx` R0~R4 共 30 格已逐格像素實測重建並通過（含 `-Preview` 視覺覆核），R5 雲霧列 4 格的 `botCut 1` 是圖片自身邊界所致（該列由 `vfx-renderer` 寫死列索引 5 直繪、未登錄 `animations`），不處理。`qixiuVfx` 只做抽樣檢查，未全數重建：R0:2 四邊各溢出 1px、R3:0 上溢 4px／下溢 3px／右溢 1px、R3:3 上溢 1px 在 `alphaGate 17` 下判 CLIPPED，但同批像素的 alpha 僅 17~20（≈8% 不透明度）且 `alphaGate 40` 下全部消失，屬特效自身的軟光暈；改與否都屬低視覺影響，若要改則建議 `R0:2 = {x:968,y:39,w:366,h:363}`、`R3:0 = {x:77,y:1381,w:300,h:291}`、`R3:3 = {x:1400,y:1405,w:426,h:261}`（grow-only，墨跡邊＋2px；三者與鄰格 rect 最近距離仍 ≥ 55px，`mergeGap = 18` 紅線不受 rect 變動影響，因為 rect 不參與水平投影切圖）。**其餘 8 張 atlas（五張人物圖與萬花／天策／少林特效）尚未體檢**，本輪明確暫緩，不得由本次結果推論其座標正確。
- `index.html`：行 1–412（HTML 舞台與五個彈窗 DOM，含 173–348 彈窗 0–3、350–409 彈窗 4）、行 446–672（`SECTS` 完整技能公式與敘述）、行 1096–1405（計時器、`createInitialPlayer`、`setPlayerAnim`、`renderMenu`、`startBattleWith`）、行 1529–2221（`triggerActiveSkill` 各門派分支、`resolveTurn`、`executeTurnCombat` 完整時序、`executeEnemyHitSegment`、`executeEnemyTurn`）、行 2223–3015（各特效詳細影格時間軸、`drawCharacter`、`gameLoop` 完整繪製順序、七秀劍舞環與 `qxFxList` 軌跡）、行 3017–3333（規則/QA/關卡設計器細節）
- 8 個素材說明檔：`sect_chunyang/sect_chunyang_01.txt`、`sect_chunyang/sect_chunyang_skill_01.txt`、`sect_tiance/sect_tiance_01.txt`、`sect_tiance/sect_tiance_skill_01.txt`、`sect_wanhua/sect_wanhua_01.txt`、`sect_wanhua/sect_wanhua_skill_01.txt`、`sect_qixiu/sect_qixiu_01.md`、`sect_qixiu/sect_qixiu_skill_01.md`（前六個舊門派 `.txt` 仍以拆分前 `index-v2.html` 為背景撰寫，僅供素材規格參考；七秀兩個 `.md` 已對齊現況）
