【精靈影格圖導入規格書｜門派：七秀（純人物本體，不含特效）】

1. 圖片基本規格
- 網格結構：6 欄 × 5 列（cols = 6, rows = 5），原生比例 4:3，人物全部統一「朝右」。
- 背景特性：無格線、無外框、無文字標籤、無陰影、無技能特效（純人物動作）。
- 武器特徵：全狀態雙持銀色長劍；包含受擊與戰敗倒地共 23 格均保留雙劍。
- 注意：同張圖內每格必須統一尺寸（見第 4 點補齊規則）。

2. 動作列與影格索引對照表（列／欄索引皆從 0 起算）
| 狀態鍵值 (state) | 動作名稱 | 列 (row) | 起始欄 (startCol) | 影格數 (count) | 空置欄 | 建議 FPS | 播放方式 | 動作重點 |
|---|---|---|---|---|---|---|---|---|
| idle | 戰鬥待機 | 0 | 0 | 4 | 4, 5 | 5～6 | loop: true | 雙劍持勢呼吸起伏與飄帶微擺 |
| attack | 普通攻擊 | 1 | 0 | 5 | 5 | 10～12 | loop: false (播完回 idle) | 蓄勢→右刺→交錯橫斬→雙劍併刺→收招 |
| skill | 招式（劍舞轉圈） | 2 | 0 | 6 | 無 | 10～12 | loop: false (建議第 5 格釋放時同步掛載技能特效) | 蓄力→起轉→背旋→正旋→騰起→落地雙劍突刺 |
| hurt | 受擊硬直 | 3 | 0 | 4 | 4, 5 | 10 | loop: false (播完回 idle) | 後仰→踉蹌→交叉雙劍架擋→穩住 |
| defeat | 戰敗倒地 | 4 | 0 | 4 | 4, 5 | 6～8 | loop: false (停在末格 col=3) | 垂劍虛弱→雙膝跪倒→側身倒地→平躺雙劍落旁 |

※ 時機同步建議：`skill` 第 5 格（row=2, col=5，雙劍向前突刺）為招式釋放幀，可在進入該幀時觸發獨立的七秀技能特效圖層，疊加於人物前方或腳下。

3. 去背與邊緣處理規範（防誤挖空）
※ 現況：`sect_qixiu_01.png` 為真透明 RGBA（角落 alpha = 0），`data/sprites-atlas.js` 以 `chromaKey: 'none'` 載入，直接使用透明通道；以下白底流程僅供圖檔被轉存成白底時參考。
- 若導入的檔案本身已帶 Alpha 透明通道：直接使用透明通道（chromaKey: 'none'），無需二次顏色去背。
- 若檔案經過轉存變成純白底（RGB 接近 255,255,255）：
  - ⚠️ 七秀擁有「淺象牙色內袖」與「亮銀色長劍」，嚴禁使用全域色差替換，避免劍刃或袖子內部被挖空。
  - 請改用「從影像四邊緣與四個角落出發的洪泛填充（Edge Flood-Fill）」去背，色差容差建議設為 `colorDiff <= 20`（可視邊緣鋸齒微調至 15～25）。

4. 切圖與「統一影格大小」雙保險流程（LF2 規範）
※ 現況：已採用實測座標 `QIXIU_CHAR_ATLAS`（23 格）＋ `cellW 398`／`cellH 319`（各取最大框 +4px 留白），不是執行期投影切圖；以下為精靈圖管理器「自動切圖」的備援流程。
因 AI 生成之精靈圖可能存在數像素的微幅偏移，建議實作「投影自動切圖 + 統一尺寸補齊畫布」，不要盲目直接硬切等分網格：
- Step A：先試以等距 `cols=6, rows=5` 預覽；若發現劍尖被切斷或人物偏移，改採雙向投影切圖：
  1. 掃描每列 Alpha > 0 的像素進行水平投影，找出 5 段動作列區間（rows）。
  2. 在每列內進行垂直投影，找出各動作格的左右邊界。
  3. 實作 `pushIfValid` 雜訊過濾：忽略寬度 < 18px、高度 < 18px 或總不透明像素過少的微小孤立點；特別留意 **第 3 列（row=2）的 col=2（背旋）與 col=3（正旋）劍尖間隔較近**，投影切分時請確保最小空白欄門檻設為 >= 1px，避免兩格被誤合併。
- Step B：統一畫布尺寸（確保所有影格相同大小）：
  1. 計算所有 23 個有效影格 Bounding Box 的最大寬度 `maxW` 與最大高度 `maxH`，並四捨五入加留白安全邊（例如 `cellW = maxW + 8`, `cellH = maxH + 8`，或統一為正方形 `cellSize = Math.max(maxW, maxH) + 8`）。
  2. 建立相同尺寸的離屏 Canvas，將每一格以「**水平置中（cx = cellW / 2）＋ 底部對齊（by = cellH - bottomPad）**」繪製進去。
  3. 最終產出按狀態分組的二維結構：`framesByState = { idle: [4], attack: [5], skill: [6], hurt: [4], defeat: [4] }`（每張 Canvas 尺寸皆嚴格等於 `cellW × cellH`）。

5. 繪製、錨點與翻轉規範
- 錨點（Anchor）：統一以「底部中心 `(0.5, 1.0)`」對齊角色腳底站位座標 `(x, y)`，避免待機／轉圈／倒地切換時產生上下漂浮或位移跳動。
- 比例與清晰度：關閉平滑縮放（`ctx.imageSmoothingEnabled = false`）以保持水墨像素邊緣銳利；以單一等比係數 `scale` 計算目標寬高，嚴禁非等比拉伸。
- 水平翻轉：圖片原生面向「右」。若該角色面向「左」（敵方視角），於錨點處執行：
  `ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(frame, -drawW / 2, -drawH, drawW, drawH); ctx.restore();`

6. 紅框除錯 SOP（導入後必查）
提供 debug 開關（精靈圖管理器的「紅框（`debugBox`）」，由 `index.html` 的 `drawCharacter`／`drawVfxAtlasFrame` 繪製），繪製時於每張切出的影格周圍畫出紅色外框並標示 `R{row}:{col}`（例如 `skill` 為 `R2:2`）與底部錨點十字線：
1. 檢查全部 23 格是否皆在框內，確認雙劍劍尖、髮髻與藍色飄帶沒有被裁切。
2. 特別檢查 `skill[2]`（背旋）與 `skill[3]`（正旋）是否各自獨立成格、無沾黏。
3. 確認 `idle` / `attack` / `hurt` 切換時雙腳是否穩定貼在錨點十字線上。
4. 確認 `defeat[3]`（平躺倒地）能穩定停留在末格不循環重播。

7. 現行架構對照（index.html 與 data/sprites-atlas.js，已完成）
- `SPRITE_REGISTRY.sect_qixiu` 已綁圖：`url: './sect_qixiu/sect_qixiu_01.png'`、`cols: 6, rows: 5`、`customRows = QIXIU_CHAR_ATLAS`、`cellW: 398, cellH: 319`、`expectedSize: { w: 2304, h: 1728 }`、`chromaKey: 'none'`；`animations`：`idle` R0:4 fps5.5 loop／`attack` R1:5 fps11／`skill` R2:6 fps11（R2:5 為雙劍突刺釋放幀）／`hurt` R3:4 fps10／`defeat` R4:4 fps7 `holdLast: true`。
- 切圖以二維 `customRows[row][col]` 存放（`customFrames` 僅為舊格式 fallback）；動畫以 `animations`（`row`／`startCol`／`count`／`fps`／`loop`／`holdLast`，必要時另有 `frames`）描述，非 `framesByState`。
- `drawCharacter` 採四級優先序：`customRows` → `customFrames` → `cols × rows` 等分格 → 內建向量 fallback；`customRows` 以 `cellH` 統一換算縮放、固定底部中心錨點（`anchorX = 0.5, anchorY = 1.0`）。`skill` 釋放幀的掛鉤在 `index.html` 的 `executeTurnCombat` 七秀分支：`skill` 起手後 `sleep(240)` 對齊 R2:5，再呼叫 `spawnQixiuSeqVfx(2, …)` 播 `qixiuVfx` R2（玳弦急曲）。