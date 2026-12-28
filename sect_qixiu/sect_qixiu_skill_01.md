【精靈影格圖導入規格書｜門派：七秀（純技能特效，不含人物本體）】

1. 圖片基本規格
- 網格結構：5 欄 × 4 列（cols = 5, rows = 4），原生比例 4:3。
- 背景特性：實檔為真透明 RGBA（角落 alpha=0；無格線、無外框、無文字標籤、無人物本體，僅含純水墨像素風特效）；僅在圖檔被轉存成純白底（#FFFFFF）時才需邊緣洪泛去背。
- 配色基準：粉紅（#ec4899）、梅紅（#831843）、水藍（#38bdf8）、淺青高光（#bae6fd）。
- 方向性：第 3 列「玳弦急曲」劍氣波統一「朝右」飛行；其他列（劍舞環、劍主天地、江海凝光）皆為對稱／徑向中心特效。

2. 特效列與影格索引對照表（列／欄索引皆從 0 起算）
| 特效鍵值 (vfxKey) | 對應技能名稱 | 列 (row) | 起始欄 (startCol) | 影格數 (count) | 空置欄 | 建議 FPS | 播放方式 | 建議合成錨點與圖層 |
|---|---|---|---|---|---|---|---|---|
| jianWu | 劍舞印記 / 迴避環 | 0 | 0 | 4 | 4 | 6～8 | loop: true | 中心 `(0.5, 0.5)`，套於七秀人物腰際或腳下光環層（低層） |
| jianZhu | 劍主天地（漩渦爆發） | 1 | 0 | 5 | 無 | 10～12 | loop: false (播畢銷毀) | 中心 `(0.5, 0.5)`，播放於鎖定敵人身上（或敵陣中心） |
| daiXian | 玳弦急曲（雙段劍氣） | 2 | 0 | 5 | 無 | 12～14 | loop: false (位移或擊中播放) | 中心 `(0.5, 0.5)`，原生朝右；若對應 2 段傷害，可連續觸發 2 次 |
| jiangHai | 江海凝光（蓮浪回血＋追擊） | 3 | 0 | 5 | 無 | 9～11 | loop: false (播畢銷毀) | 底部中心 `(0.5, 1.0)` 或中心 `(0.5, 0.5)`，先於自身播放回血蓮浪，追擊段可縮放重用於敵人身上 |

※ 現行鍵值對照：這四列已合併註冊為單一 `VFX_REGISTRY.qixiuVfx`（5 欄 × 4 列、`QIXIU_VFX_ATLAS` 19 格、`mergeGap: 18`、`chromaKey: 'none'`）。`VFX_REGISTRY` 裡的 `jianWu`／`jianZhu`／`daiXian`／`jiangHai` 只是 `url: ''` 的 4×1 兼容空殼，`index.html` 未引用；實際播放走 `qixiuVfx`：R0 = 劍舞環（4 格、fps 7、loop）、R1 = 劍主天地（5 格、fps 11）、R2 = 玳弦急曲（5 格、fps 13）、R3 = 江海凝光（5 格、fps 10、`anchorY 1.0` 底部錨點）。

※ 與人物圖同步時機：
- 當七秀人物播放 `skill`（轉圈圈劍舞）至第 5 格（row=2, col=5 雙劍突刺釋放幀）時，同步觸發 `qixiuVfx` 的 R1（劍主天地）、R2（玳弦急曲）或 R3（江海凝光）。
- `qixiuVfx` R0（劍舞環）由 `index.html` 的 `gameLoop` 在 `jianwu > 0` 時直接以 7 fps 畫在玩家身上（尺寸 `max(112, playerDrawH * 1.25)`、alpha 0.72），並在頭頂顯示「迴避 N%」；無圖時退回光點圓環。`jianWu` 這個鍵本身沒有被 `index.html` 使用。

3. 去背與邊緣處理規範（防誤挖空）
- 本圖實檔為真透明 RGBA（角落 alpha = 0），`data/sprites-atlas.js` 以 `chromaKey: 'none'` 直接使用透明通道；因水藍劍氣高光與浪花內部含有大量接近白色的亮部，**嚴禁改開全域純白替換**，否則浪花與水光內部會破洞。
- 僅在圖檔被轉存成純白底時，才改用「從影像四邊緣與四個角落出發的洪泛填充（Edge Flood-Fill）」去背（`chromaKey: 'white_flood'`），色差容差建議設為 `colorDiff <= 25`（可視水墨白邊殘留微調至 20～35）。
- 若去背後覺得特效邊緣略硬，可在繪製時搭配 Canvas `globalCompositeOperation = 'screen'` 或 `'lighter'` 做輕微疊加發光（僅針對爆發幀使用即可）。

4. 切圖與「統一影格大小」雙保險流程（LF2 規範）
※ 現況：已採用實測座標 `QIXIU_VFX_ATLAS`（19 格）＋ `mergeGap: 18`（跨格最小間隔 36，不可 `>= 36`），不是等距硬切；以下方案僅為無座標資料時的切圖備援。

因 AI 生成之特效包含花瓣、水滴等飛散元素，建議優先使用等距 `cols=5, rows=4` 網格，或配合投影切圖做「相鄰碎塊合併」：
- 方案 A（推薦優先）：直接以等距網格 `fw = img.width / 5, fh = img.height / 4` 切出 20 格，忽略第 0 列第 4 欄的空白格（實際使用 19 格），並確保每格尺寸完全一致（`fw × fh`）。
- 方案 B（投影自動切圖 + 碎塊合併 Fragment Merge）：
  1. 先以水平投影找出 4 列（rows = 4）。
  2. 在每列內以垂直投影切出影格，並實作 `pushIfValid` 過濾小於 `12×12px` 的微小雜點；⚠️ **特別留意每列末格（如消散的水霧與花瓣）較為稀疏**，建議將該列或該格的碎片以「水平間距閾值（例如 18px～24px）」合併為同一格，避免水珠與花瓣被拆成多格導致索引錯位。
  3. 統一將 19 個有效影格置中補齊至相同尺寸的離屏 Canvas（`cellW × cellH`）。

5. 繪製、翻轉與紅框除錯 SOP
- 關閉平滑縮放（`ctx.imageSmoothingEnabled = false`），維持水墨像素銳利感。
- 翻轉：`qixiuVfx` R2（規格上的 `daiXian`）原生朝右；若未來有敵方或反方向需求，於錨點處 `ctx.scale(-1, 1)` 翻轉繪製。
- 紅框除錯檢查清單：
  1. 開啟 debug 外框與 `R{row}:{col}` 編號，確認共切出 19 格：`qixiuVfx` R0:0–3（= 規格上的 `jianWu[0..3]`）、R1:0–4（`jianZhu[0..4]`）、R2:0–4（`daiXian[0..4]`）、R3:0–4（`jiangHai[0..4]`）。
  2. 特別檢查 `jianZhu[4]`、`daiXian[4]`、`jiangHai[4]`（各列最後一格的消散水霧與花瓣），確認沒有因像素稀疏而被誤刪或拆成兩格。
  3. 確認 `jiangHai[1]`（蓮花盛開）與 `jiangHai[2]`（巨浪湧起）的頂端浪尖與花瓣沒有被格線裁切。

6. 對現行架構的對照（已完成）
- 現行的 `VFX_REGISTRY` 定義在 `data/sprites-atlas.js`：七秀已建立 `qixiuVfx`（5 欄 × 4 列、19 格、`mergeGap: 18`、`chromaKey: 'none'`）；`VFX_REGISTRY` 的 `jianWu`、`jianZhu`、`daiXian`、`jiangHai` 只是 `url: ''` 的 4×1 兼容空殼，`index.html` 並未引用。
- 播放已改為精靈動畫：`index.html` 的 `hasQixiuVfx()` 檢查 `qixiuVfx.customRows.length >= 4`，`spawnQixiuSeqVfx(row, x, y, size, fps, opt)` 依 `qixiuVfx.customRows[row]` 逐格寫入 `state.qxFxList`（支援 `delay`、`anchorY`（R3 預設 1.0）、`flipX`、`trackPlayer`、`alpha`）；R1 劍主天地、R2 玳弦急曲、R3 江海凝光（含追擊）與玩家身上的 R0 劍舞環都已接線。無圖時才退回 `spawnVfx` 幾何特效／光點圓環備援。