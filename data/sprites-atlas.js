/* =========================================================================
 * 精靈圖與特效 Atlas 座標與登錄表（圖片 url 相對路徑以 index.html 所在位置為基準）
 * ========================================================================= */
// 純陽人物實測 Atlas（對應 ./sect_chunyang/sect_chunyang_01.png，2304×1728 RGBA）
const CHUNYANG_CHAR_ATLAS = [
  [{"x":93,"y":43,"w":189,"h":286},{"x":482,"y":35,"w":189,"h":295},{"x":868,"y":34,"w":188,"h":296},{"x":1245,"y":44,"w":190,"h":286}],
  [{"x":80,"y":398,"w":211,"h":274},{"x":453,"y":395,"w":256,"h":277},{"x":800,"y":402,"w":382,"h":270},{"x":1238,"y":395,"w":208,"h":277}],
  [{"x":101,"y":724,"w":165,"h":297},{"x":454,"y":762,"w":202,"h":259},{"x":836,"y":719,"w":219,"h":302},{"x":1155,"y":757,"w":308,"h":264},{"x":1561,"y":756,"w":395,"h":264},{"x":1998,"y":736,"w":274,"h":284}],
  [{"x":90,"y":1098,"w":194,"h":272},{"x":456,"y":1093,"w":239,"h":277},{"x":860,"y":1084,"w":246,"h":286}],
  [{"x":80,"y":1478,"w":217,"h":223},{"x":459,"y":1497,"w":222,"h":204},{"x":824,"y":1529,"w":274,"h":174},{"x":1180,"y":1621,"w":332,"h":93}]
];

// 純陽技能特效實測 Atlas（對應 ./sect_chunyang/sect_chunyang_skill_01.png，2048×1920 RGBA）
// 新版＝舊 1152×864 高解析重製（寬 ×1.7778、高 ×2.2222 非等比）＋第 6 列（index 5）新增鎮山河雲霧 4 格
// R1:3/4/5 為同一透視陣面三檔強度（橢圓描線位置重合、只差亮度與 R1:5 外焰）；第 9 版起三格統一幾何 315×248（以 R1:5 rect 為基準、各格橢圓中心對齊到它在 rect 內的相對位置），topSlack 大是刻意的統一空白、非缺陷；R5 雲霧列左右內縮 2px 避格線噪點、底緣保留 2px 避圖邊
// R0~R4 rect 已逐格像素實測重建（alpha≥17 內容框 ∪ 原 rect，外溢側再留 2px）；R3 特效溢墨最深達 y=1388，
// 故 R3 各格 h 加 21~65px、R2 底緣加 17~19px；嚴禁再以等比倍率換算 rect（見 jx3_skill.md §6 紅線 2）
const CHUNYANG_VFX_ATLAS = [
  [{"x":46,"y":48,"w":249,"h":255},{"x":389,"y":50,"w":245,"h":252},{"x":731,"y":50,"w":245,"h":252},{"x":1054,"y":34,"w":279,"h":285},{"x":1381,"y":34,"w":306,"h":285},{"x":1737,"y":34,"w":281,"h":285}],
  [{"x":126,"y":347,"w":92,"h":324},{"x":395,"y":391,"w":235,"h":265},{"x":721,"y":414,"w":270,"h":247},{"x":1037,"y":434,"w":315,"h":248},{"x":1378,"y":435,"w":315,"h":248},{"x":1718,"y":431,"w":315,"h":248}],
  [{"x":52,"y":732,"w":240,"h":266},{"x":406,"y":752,"w":234,"h":219},{"x":657,"y":779,"w":350,"h":167},{"x":1048,"y":715,"w":291,"h":302},{"x":1397,"y":720,"w":277,"h":291},{"x":1760,"y":731,"w":233,"h":253}],
  [{"x":43,"y":1083,"w":254,"h":257},{"x":386,"y":1079,"w":233,"h":265},{"x":694,"y":1100,"w":314,"h":218},{"x":1108,"y":1058,"w":194,"h":296},{"x":1374,"y":1028,"w":324,"h":363},{"x":1735,"y":1056,"w":284,"h":307}],
  [{"x":20,"y":1428,"w":302,"h":93},{"x":361,"y":1428,"w":302,"h":93},{"x":703,"y":1428,"w":302,"h":93},{"x":1044,"y":1428,"w":302,"h":93},{"x":1385,"y":1428,"w":302,"h":93},{"x":1727,"y":1428,"w":302,"h":93}],
  [{"x":4,"y":1540,"w":334,"h":377},{"x":345,"y":1540,"w":334,"h":377},{"x":686,"y":1540,"w":334,"h":377},{"x":1028,"y":1540,"w":334,"h":377},{"x":0,"y":0,"w":1,"h":1},{"x":0,"y":0,"w":1,"h":1}]
];

// 純陽鎮山河地面陣（R1:3/4/5）統一倍率表——常數、非動態；單位＝透視變換內 px（螢幕 px = 0.52×）
// 第 9 版（方案一：統一縮放倍率）：三格 rect 已統一 315×248 且橢圓中心同位（見上），故共用同一 size 130.6、
// dx/dy 全同（0 / -11.7）——換格不再各自反推倍率而脹縮，光暈與 R1:5 外焰自然向外溢出、不裁切。
// 螢幕橢圓寬依素材本體：275→114.0、276→114.4、301→124.8（R1:5 本體寬 9%，如實呈現）；高度約 39.7/40.0/38.6。
// 數值由映射式（X = dx + size·(ax/fr.w − 0.5)）＋橢圓中心量測直接解出（sect_chunyang/CHANGELOG.md 第 9 版）；
// 素材重繪或 rect 重建後必須重量（見 CHANGELOG 第 9 版）。
const CHUNYANG_ARRAY_ALIGN = {
  3: { size: 130.6, dx: 0, dy: -11.7 },
  4: { size: 130.6, dx: 0, dy: -11.7 },
  5: { size: 130.6, dx: 0, dy: -11.7 },
};

// 純陽鎮山河進場三格（R1:0/1/2）底緣錨定表：統一 size 118，dy 為相對腳底 py 的常數偏移（底緣對齊腳下同一線）
// R1:0 唯一破例保留下落：fall 為 ease-out 下落距離（只動 Y、size 恆定）；R1:1/2 零位移、只做淡入淡出。
const CHUNYANG_BURST_ANCHOR = {
  0: { size: 118, dy: -54, fall: 98 },
  1: { size: 118, dy: -56 },
  2: { size: 118, dy: -48 },
};

// 萬花人物實測 Atlas（對應 ./sect_wanhua/sect_wanhua_01.png，2304×1728 RGBA）
const WANHUA_CHAR_ATLAS = [
  [{"x":99,"y":48,"w":230,"h":285},{"x":488,"y":40,"w":225,"h":293},{"x":870,"y":61,"w":229,"h":272},{"x":1252,"y":48,"w":230,"h":285}],
  [{"x":72,"y":403,"w":230,"h":274},{"x":447,"y":408,"w":294,"h":269},{"x":811,"y":408,"w":332,"h":269},{"x":1241,"y":402,"w":226,"h":275}],
  [{"x":81,"y":759,"w":205,"h":263},{"x":457,"y":729,"w":219,"h":293},{"x":797,"y":720,"w":258,"h":302},{"x":1205,"y":768,"w":312,"h":254},{"x":1566,"y":765,"w":352,"h":257},{"x":2020,"y":740,"w":230,"h":284}],
  [{"x":101,"y":1094,"w":189,"h":275},{"x":462,"y":1108,"w":227,"h":261},{"x":850,"y":1112,"w":222,"h":257},{"x":1252,"y":1086,"w":230,"h":284}],
  [{"x":109,"y":1439,"w":195,"h":266},{"x":462,"y":1501,"w":247,"h":209},{"x":790,"y":1544,"w":337,"h":166},{"x":1178,"y":1592,"w":336,"h":118}]
];

// 萬花技能特效實測 Atlas（對應 ./sect_wanhua/sect_wanhua_skill_01.png，2304×1728 RGBA）
const WANHUA_VFX_ATLAS = [
  [{"x":113,"y":108,"w":172,"h":146},{"x":421,"y":107,"w":300,"h":148},{"x":794,"y":111,"w":333,"h":141},{"x":1189,"y":50,"w":293,"h":262},{"x":1598,"y":63,"w":260,"h":239}],
  [{"x":120,"y":454,"w":144,"h":144},{"x":471,"y":417,"w":209,"h":206},{"x":817,"y":379,"w":286,"h":285},{"x":1246,"y":424,"w":197,"h":195}],
  [{"x":92,"y":780,"w":205,"h":230},{"x":460,"y":751,"w":234,"h":259},{"x":818,"y":764,"w":284,"h":248},{"x":1185,"y":745,"w":318,"h":270},{"x":1573,"y":745,"w":311,"h":270},{"x":1965,"y":751,"w":288,"h":258}],
  [{"x":77,"y":1099,"w":227,"h":230},{"x":416,"y":1058,"w":320,"h":312},{"x":799,"y":1069,"w":325,"h":291},{"x":1191,"y":1074,"w":310,"h":282},{"x":1576,"y":1067,"w":305,"h":297},{"x":1975,"y":1078,"w":274,"h":275}],
  [{"x":101,"y":1468,"w":179,"h":180},{"x":448,"y":1436,"w":248,"h":257},{"x":821,"y":1426,"w":274,"h":268},{"x":1221,"y":1428,"w":256,"h":265}]
];

// 天策人物實測 Atlas（對應 ./sect_tiance/sect_tiance_01.png，2688×1512 RGBA）
const TIANCE_CHAR_ATLAS = [
  [{"x":83,"y":29,"w":313,"h":265},{"x":537,"y":24,"w":305,"h":270},{"x":967,"y":49,"w":338,"h":245},{"x":1424,"y":29,"w":314,"h":265}],
  [{"x":70,"y":333,"w":352,"h":262},{"x":504,"y":333,"w":366,"h":261},{"x":932,"y":338,"w":401,"h":255},{"x":1424,"y":332,"w":314,"h":264}],
  [{"x":65,"y":653,"w":339,"h":243},{"x":508,"y":655,"w":340,"h":241},{"x":974,"y":636,"w":322,"h":260},{"x":1364,"y":652,"w":418,"h":243},{"x":1807,"y":662,"w":434,"h":233},{"x":2321,"y":632,"w":314,"h":265}],
  [{"x":90,"y":936,"w":283,"h":264},{"x":541,"y":927,"w":271,"h":273},{"x":966,"y":960,"w":348,"h":240},{"x":1424,"y":936,"w":314,"h":264}],
  [{"x":84,"y":1208,"w":249,"h":284},{"x":525,"y":1292,"w":337,"h":203},{"x":944,"y":1357,"w":375,"h":140},{"x":1386,"y":1400,"w":391,"h":96}]
];

// 天策技能特效實測 Atlas（對應 ./sect_tiance/sect_tiance_skill_01.png，2240×1790 RGBA；R0:4 含 mergeGap=8 併入 1px 外側火星）
const TIANCE_VFX_ATLAS = [
  [{"x":101,"y":96,"w":247,"h":258},{"x":468,"y":104,"w":401,"h":251},{"x":932,"y":39,"w":376,"h":373},{"x":1386,"y":45,"w":364,"h":366},{"x":1872,"y":101,"w":286,"h":243}],
  [{"x":120,"y":559,"w":274,"h":199},{"x":468,"y":570,"w":411,"h":175},{"x":923,"y":496,"w":399,"h":323},{"x":1376,"y":495,"w":349,"h":325},{"x":1871,"y":566,"w":250,"h":178}],
  [{"x":65,"y":1080,"w":319,"h":129},{"x":492,"y":914,"w":342,"h":305},{"x":932,"y":868,"w":375,"h":368},{"x":1363,"y":937,"w":410,"h":274},{"x":1945,"y":942,"w":147,"h":265}],
  [{"x":156,"y":1303,"w":135,"h":139},{"x":483,"y":1333,"w":382,"h":80},{"x":944,"y":1284,"w":351,"h":176},{"x":1442,"y":1328,"w":242,"h":97}],
  [{"x":97,"y":1511,"w":254,"h":254},{"x":544,"y":1511,"w":255,"h":254},{"x":993,"y":1511,"w":254,"h":254},{"x":1441,"y":1511,"w":254,"h":254}]
];

// 七秀人物實測 Atlas（對應 ./sect_qixiu/sect_qixiu_01.png，2304×1728 RGBA）
const QIXIU_CHAR_ATLAS = [
  [{"x":87,"y":59,"w":312,"h":269},{"x":473,"y":64,"w":311,"h":264},{"x":861,"y":63,"w":312,"h":268},{"x":1239,"y":59,"w":310,"h":269}],
  [{"x":48,"y":410,"w":225,"h":260},{"x":416,"y":412,"w":343,"h":259},{"x":785,"y":412,"w":358,"h":258},{"x":1231,"y":411,"w":300,"h":259},{"x":1627,"y":408,"w":239,"h":265}],
  [{"x":76,"y":768,"w":212,"h":247},{"x":432,"y":746,"w":316,"h":272},{"x":770,"y":752,"w":381,"h":265},{"x":1184,"y":741,"w":276,"h":276},{"x":1545,"y":750,"w":373,"h":268},{"x":1958,"y":770,"w":323,"h":247}],
  [{"x":70,"y":1107,"w":226,"h":257},{"x":450,"y":1106,"w":226,"h":258},{"x":853,"y":1113,"w":208,"h":251},{"x":1241,"y":1094,"w":239,"h":270}],
  [{"x":100,"y":1444,"w":237,"h":257},{"x":459,"y":1470,"w":273,"h":235},{"x":810,"y":1522,"w":334,"h":187},{"x":1181,"y":1555,"w":344,"h":152}]
];

// 七秀技能特效實測 Atlas（對應 ./sect_qixiu/sect_qixiu_skill_01.png，2048×1920 RGBA；mergeGap=18；R4 為江海追擊斬擊）
const QIXIU_VFX_ATLAS = [
  [{"x":23,"y":78,"w":364,"h":265},{"x":432,"y":75,"w":361,"h":282},{"x":841,"y":75,"w":364,"h":300},{"x":1262,"y":84,"w":350,"h":285},{"x":1672,"y":73,"w":343,"h":273}],
  [{"x":85,"y":462,"w":239,"h":240},{"x":455,"y":455,"w":320,"h":256},{"x":862,"y":420,"w":324,"h":326},{"x":1266,"y":419,"w":337,"h":327},{"x":1680,"y":423,"w":324,"h":319}],
  [{"x":35,"y":873,"w":331,"h":181},{"x":432,"y":866,"w":348,"h":200},{"x":846,"y":851,"w":355,"h":230},{"x":1252,"y":830,"w":358,"h":270},{"x":1685,"y":838,"w":299,"h":252}],
  [{"x":65,"y":1233,"w":270,"h":253},{"x":430,"y":1236,"w":366,"h":264},{"x":838,"y":1211,"w":376,"h":289},{"x":1244,"y":1252,"w":379,"h":235},{"x":1668,"y":1248,"w":346,"h":225}],
  [{"x":69,"y":1650,"w":288,"h":218},{"x":446,"y":1608,"w":338,"h":273},{"x":829,"y":1566,"w":399,"h":324},{"x":1263,"y":1593,"w":333,"h":286},{"x":1707,"y":1608,"w":298,"h":254}]
];

// 少林人物實測 Atlas（對應 ./sect_shaolin/sect_shaolin_01.png，2496×1664 RGBA；autoSlice colGate=1 切得 [4,5,6,4,4] 共 23 格）
const SHAOLIN_CHAR_ATLAS = [
  [{"x":76,"y":42,"w":289,"h":276},{"x":493,"y":42,"w":289,"h":276},{"x":910,"y":42,"w":290,"h":276},{"x":1324,"y":42,"w":289,"h":276}],
  [{"x":76,"y":378,"w":289,"h":275},{"x":467,"y":380,"w":293,"h":273},{"x":911,"y":353,"w":280,"h":300},{"x":1306,"y":384,"w":338,"h":269},{"x":1744,"y":380,"w":289,"h":273}],
  [{"x":67,"y":712,"w":293,"h":273},{"x":457,"y":727,"w":338,"h":259},{"x":885,"y":727,"w":321,"h":259},{"x":1312,"y":700,"w":278,"h":285},{"x":1706,"y":734,"w":362,"h":250},{"x":2154,"y":711,"w":290,"h":274}],
  [{"x":89,"y":1049,"w":237,"h":271},{"x":501,"y":1033,"w":239,"h":287},{"x":921,"y":1059,"w":233,"h":262},{"x":1322,"y":1044,"w":289,"h":276}],
  [{"x":112,"y":1364,"w":202,"h":277},{"x":522,"y":1365,"w":208,"h":276},{"x":894,"y":1472,"w":316,"h":179},{"x":1274,"y":1544,"w":368,"h":109}]
];

// 少林技能特效實測 Atlas（對應 ./sect_shaolin/sect_shaolin_skill_01.png，2496×1664 RGBA；mergeGap=8 切得 [5,6,5,4,4] 共 24 格，mergeGap 安全範圍 1~29：R1 內部碎裂間距 1~3px、相鄰格最小間距 30px）
const SHAOLIN_VFX_ATLAS = [
  [{"x":15,"y":20,"w":386,"h":341},{"x":427,"y":19,"w":388,"h":349},{"x":861,"y":44,"w":355,"h":296},{"x":1262,"y":117,"w":388,"h":221},{"x":1695,"y":77,"w":351,"h":248}],
  [{"x":73,"y":416,"w":270,"h":266},{"x":435,"y":410,"w":350,"h":290},{"x":839,"y":390,"w":397,"h":333},{"x":1268,"y":390,"w":377,"h":328},{"x":1675,"y":525,"w":393,"h":183},{"x":2104,"y":445,"w":351,"h":251}],
  [{"x":54,"y":891,"w":310,"h":174},{"x":462,"y":780,"w":324,"h":281},{"x":922,"y":775,"w":237,"h":289},{"x":1260,"y":777,"w":391,"h":288},{"x":1744,"y":780,"w":280,"h":281}],
  [{"x":62,"y":1128,"w":292,"h":240},{"x":467,"y":1128,"w":313,"h":295},{"x":875,"y":1139,"w":328,"h":251},{"x":1294,"y":1160,"w":324,"h":212}],
  [{"x":64,"y":1477,"w":288,"h":128},{"x":470,"y":1469,"w":307,"h":144},{"x":877,"y":1460,"w":326,"h":165},{"x":1295,"y":1466,"w":319,"h":151}]
];

// 五行普攻特效實測 Atlas（對應 ./sect/attack.png，1728×2304 RGBA；4 欄×5 列共 20 格）
// 列序＝五屬行：R0 金 / R1 木 / R2 水 / R3 火 / R4 土，每列 4 格攻擊動畫；影格動向原為右→左，播放時鏡像為左→右
const ELEMENT_ATTACK_VFX_ATLAS = [
  [{"x":208,"y":144,"w":266,"h":271},{"x":571,"y":111,"w":320,"h":320},{"x":926,"y":88,"w":343,"h":346},{"x":1316,"y":124,"w":311,"h":308}],
  [{"x":219,"y":586,"w":275,"h":277},{"x":562,"y":562,"w":322,"h":311},{"x":929,"y":540,"w":335,"h":339},{"x":1317,"y":556,"w":314,"h":315}],
  [{"x":213,"y":1016,"w":295,"h":298},{"x":559,"y":1003,"w":336,"h":325},{"x":929,"y":980,"w":346,"h":353},{"x":1319,"y":1007,"w":317,"h":311}],
  [{"x":202,"y":1459,"w":298,"h":315},{"x":562,"y":1446,"w":329,"h":336},{"x":917,"y":1436,"w":366,"h":349},{"x":1318,"y":1452,"w":325,"h":313}],
  [{"x":198,"y":1924,"w":282,"h":261},{"x":564,"y":1899,"w":319,"h":305},{"x":912,"y":1868,"w":375,"h":349},{"x":1323,"y":1900,"w":303,"h":293}]
];
// 元素 id → 五行普攻特效列索引（與 ELEMENTS 五鍵一致）
const ELEMENT_VFX_ROW = { metal: 0, wood: 1, water: 2, fire: 3, earth: 4 };

function cloneAtlasRows(rows) {
  return rows.map(r => r.map(f => ({ x: f.x, y: f.y, w: f.w, h: f.h })));
}

function createRegEntry(label, cols = 4, rows = 4) {
  return {
    label, url: '', chromaKey: 'none', tolerance: 35, floodThreshold: 240,
    cols, rows, flipX: false, scale: 1.0, debugBox: false,
    sliceMode: 'char',
    customFrames: null, customRows: null,
    cellW: null, cellH: null,
    expectedSize: null,
    animations: {
      idle:   { row: 0, startCol: 0, count: Math.min(4, cols), fps: 6, loop: true },
      attack: { row: Math.min(1, rows - 1), startCol: 0, count: Math.min(4, cols), fps: 10, loop: false },
      skill:  { row: Math.min(2, rows - 1), startCol: 0, count: Math.min(4, cols), fps: 10, loop: false },
      hurt:   { row: Math.min(3, rows - 1), startCol: 0, count: Math.min(2, cols), fps: 8, loop: false },
      defeat: { row: Math.min(4, rows - 1), startCol: 0, count: Math.min(4, cols), fps: 6, loop: false, holdLast: true }
    },
    _img: null, _processedCanvas: null, _processedKey: '', _normCache: {}, _loadFailed: false
  };
}

const SPRITE_REGISTRY = {
  sect_chunyang: Object.assign(createRegEntry('門派・純陽', 6, 5), {
    url: './sect_chunyang/sect_chunyang_01.png',
    chromaKey: 'none',
    sliceMode: 'char',
    customRows: cloneAtlasRows(CHUNYANG_CHAR_ATLAS),
    cellW: 399, // max(f.w)=395 + 4px 安全留白
    cellH: 306, // max(f.h)=302 + 4px 安全留白
    expectedSize: { w: 2304, h: 1728 },
    animations: {
      // 預設略過 R0:1（右手缺劍）改為 3 格呼吸待機；若補劍可改回 [0, 1, 2, 3]
      idle:   { row: 0, startCol: 0, count: 4, frames: [0, 2, 3], fps: 5.5, loop: true },
      attack: { row: 1, startCol: 0, count: 4, fps: 11, loop: false },
      skill:  { row: 2, startCol: 0, count: 6, fps: 10, loop: false },
      hurt:   { row: 3, startCol: 0, count: 3, fps: 10, loop: false },
      defeat: { row: 4, startCol: 0, count: 4, fps: 6,  loop: false, holdLast: true }
    }
  }),
  sect_wanhua: Object.assign(createRegEntry('門派・萬花', 6, 5), {
    url: './sect_wanhua/sect_wanhua_01.png',
    chromaKey: 'none',
    tolerance: 35,
    floodThreshold: 240,
    sliceMode: 'char',
    customRows: [
      [
        { x: 87, y: 18, w: 230, h: 320 },
        { x: 459, y: 18, w: 239, h: 319 },
        { x: 846, y: 19, w: 238, h: 318 },
        { x: 1231, y: 18, w: 239, h: 320 }
      ],
      [
        { x: 60, y: 376, w: 245, h: 306 },
        { x: 435, y: 382, w: 305, h: 298 },
        { x: 798, y: 394, w: 358, h: 286 },
        { x: 1240, y: 366, w: 231, h: 320 }
      ],
      [
        { x: 70, y: 724, w: 230, h: 302 },
        { x: 456, y: 721, w: 243, h: 305 },
        { x: 825, y: 719, w: 273, h: 307 },
        { x: 1198, y: 720, w: 275, h: 306 },
        { x: 1546, y: 742, w: 374, h: 284 },
        { x: 1939, y: 747, w: 343, h: 277 }
      ],
      [
        { x: 80, y: 1064, w: 231, h: 311 },
        { x: 436, y: 1059, w: 266, h: 317 },
        { x: 821, y: 1123, w: 262, h: 251 },
        { x: 1240, y: 1057, w: 230, h: 319 }
      ],
      [
        { x: 93, y: 1412, w: 173, h: 304 },
        { x: 443, y: 1468, w: 255, h: 240 },
        { x: 796, y: 1533, w: 301, h: 176 },
        { x: 1161, y: 1592, w: 374, h: 114 }
      ]
    ],
    cellW: 378,
    cellH: 324,
    expectedSize: { w: 2304, h: 1728 },
    animations: {
      idle:   { row: 0, startCol: 0, count: 4, fps: 6,  loop: true },
      attack: { row: 1, startCol: 0, count: 4, fps: 10, loop: false },
      skill:  { row: 2, startCol: 0, count: 6, fps: 10, loop: false },
      hurt:   { row: 3, startCol: 0, count: 4, fps: 8,  loop: false },
      defeat: { row: 4, startCol: 0, count: 4, fps: 6,  loop: false, holdLast: true }
    }
  }),
  sect_tiance: Object.assign(createRegEntry('門派・天策', 6, 5), {
    url: './sect_tiance/sect_tiance_01.png',
    chromaKey: 'none',
    sliceMode: 'char',
    customRows: cloneAtlasRows(TIANCE_CHAR_ATLAS),
    cellW: 438, // max(f.w)=434 + 4px 留白
    cellH: 288, // max(f.h)=284 + 4px 留白
    expectedSize: { w: 2688, h: 1512 },
    animations: {
      idle:   { row: 0, startCol: 0, count: 4, fps: 5.5, loop: true },
      attack: { row: 1, startCol: 0, count: 4, fps: 13,  loop: false }, // 約 0.31s
      skill:  { row: 2, startCol: 0, count: 6, fps: 11,  loop: false }, // 約 0.55s
      hurt:   { row: 3, startCol: 0, count: 4, fps: 11,  loop: false }, // 約 0.36s
      defeat: { row: 4, startCol: 0, count: 4, fps: 7,   loop: false, holdLast: true }
    }
  }),
  sect_shaolin: Object.assign(createRegEntry('門派・少林', 6, 5), {
    url: './sect_shaolin/sect_shaolin_01.png',
    chromaKey: 'none', // 真透明 RGBA PNG，嚴禁全域白底去背（保護綁腿/布鞋與淡金飾邊）
    sliceMode: 'char',
    customRows: cloneAtlasRows(SHAOLIN_CHAR_ATLAS),
    cellW: 372, // max(f.w)=368 + 4px 安全留白
    cellH: 304, // max(f.h)=300 + 4px 安全留白
    expectedSize: { w: 2496, h: 1664 },
    animations: {
      idle:   { row: 0, startCol: 0, count: 4, fps: 5,   loop: true },
      attack: { row: 1, startCol: 0, count: 5, fps: 11,  loop: false }, // 韋陀獻杵揮棍，約 0.45s
      skill:  { row: 2, startCol: 0, count: 6, fps: 7.7, loop: false }, // 摩訶蓄力釋放，等速近似 0.78s
      hurt:   { row: 3, startCol: 0, count: 4, fps: 10,  loop: false }, // 約 0.40s
      defeat: { row: 4, startCol: 0, count: 4, fps: 6,   loop: false, holdLast: true }
    }
  }),
  sect_qixiu: Object.assign(createRegEntry('門派・七秀', 6, 5), {
    url: './sect_qixiu/sect_qixiu_01.png',
    chromaKey: 'none', // 真透明 RGBA PNG，嚴禁全域白底去背（保護淺象牙內袖與亮銀雙劍）
    sliceMode: 'char',
    customRows: cloneAtlasRows(QIXIU_CHAR_ATLAS),
    cellW: 385, // max(f.w)=381 + 4px 安全留白
    cellH: 280, // max(f.h)=276 + 4px 安全留白
    expectedSize: { w: 2304, h: 1728 },
    animations: {
      idle:   { row: 0, startCol: 0, count: 4, fps: 5.5, loop: true },
      attack: { row: 1, startCol: 0, count: 5, fps: 11,  loop: false }, // 約 0.45s
      skill:  { row: 2, startCol: 0, count: 6, fps: 11,  loop: false }, // 約 0.55s（R2:5 雙劍突刺釋放幀）
      hurt:   { row: 3, startCol: 0, count: 4, fps: 10,  loop: false }, // 約 0.40s
      defeat: { row: 4, startCol: 0, count: 4, fps: 7,   loop: false, holdLast: true }
    }
  }),
  enemy_guard:   createRegEntry('敵人・護衛/巡衛'),
  enemy_blade:   createRegEntry('敵人・刀客/暗殺者'),
  enemy_boss_sc: createRegEntry('首領・商仲永'),
  enemy_boss_kw: createRegEntry('首領・王彥直'),
  enemy_boss_tg: createRegEntry('首領・司徒一一'),
  enemy_mech:    createRegEntry('敵人・機關傀儡')
};

const VFX_REGISTRY = {
  chunyangVfx: Object.assign(createRegEntry('純陽・技能特效總圖集', 6, 6), {
    url: './sect_chunyang/sect_chunyang_skill_01.png',
    chromaKey: 'none', // 真透明 RGBA PNG，嚴禁全域白底去背
    sliceMode: 'vfx',
    customRows: cloneAtlasRows(CHUNYANG_VFX_ATLAS),
    expectedSize: { w: 2048, h: 1920 },
    animations: {
      idle:   { row: 0, startCol: 0, count: 6, fps: 5,  loop: true },  // 生太極
      attack: { row: 2, startCol: 0, count: 6, fps: 10, loop: false }, // 太極無極
      skill:  { row: 3, startCol: 0, count: 6, fps: 10, loop: false }, // 兩儀化形
      hurt:   { row: 1, startCol: 0, count: 6, fps: 6,  loop: false }, // 鎮山河
      defeat: { row: 4, startCol: 0, count: 6, fps: 3,  loop: true }   // 氣燈號
    }
  }),
  shengTaiJi: Object.assign(createRegEntry('純陽・生太極氣場（兼容）', 4, 1), { sliceMode: 'vfx' }),
  liangYi:    Object.assign(createRegEntry('純陽・兩儀化形（兼容）',   4, 1), { sliceMode: 'vfx' }),
  wanhuaVfx: Object.assign(createRegEntry('萬花・技能特效總圖集', 6, 5), {
    url: './sect_wanhua/sect_wanhua_skill_01.png',
    chromaKey: 'none',
    tolerance: 35,
    floodThreshold: 240,
    sliceMode: 'vfx',
    mergeGap: 12, // 避免 R0:4 (10px 縫隙) 邊緣綠點遺失；跨格最小間隔 >= 62px
    customRows: [
      [
        { x: 113, y: 108, w: 172, h: 146 },
        { x: 421, y: 107, w: 300, h: 148 },
        { x: 794, y: 111, w: 333, h: 141 },
        { x: 1189, y: 50, w: 293, h: 262 },
        { x: 1598, y: 63, w: 260, h: 239 }
      ],
      [
        { x: 120, y: 454, w: 144, h: 144 },
        { x: 471, y: 417, w: 209, h: 206 },
        { x: 817, y: 379, w: 286, h: 285 },
        { x: 1246, y: 424, w: 197, h: 195 }
      ],
      [
        { x: 92, y: 780, w: 205, h: 230 },
        { x: 460, y: 751, w: 234, h: 259 },
        { x: 818, y: 764, w: 284, h: 248 },
        { x: 1185, y: 745, w: 318, h: 270 },
        { x: 1573, y: 745, w: 311, h: 270 },
        { x: 1965, y: 751, w: 288, h: 258 }
      ],
      [
        { x: 77, y: 1099, w: 227, h: 230 },
        { x: 416, y: 1058, w: 320, h: 312 },
        { x: 799, y: 1069, w: 325, h: 291 },
        { x: 1191, y: 1074, w: 310, h: 282 },
        { x: 1576, y: 1067, w: 305, h: 297 },
        { x: 1975, y: 1078, w: 274, h: 275 }
      ],
      [
        { x: 101, y: 1468, w: 179, h: 180 },
        { x: 448, y: 1436, w: 248, h: 257 },
        { x: 821, y: 1426, w: 274, h: 268 },
        { x: 1221, y: 1428, w: 256, h: 265 }
      ]
    ],
    cellW: null,
    cellH: null,
    expectedSize: { w: 2304, h: 1728 },
    animations: {
      idle:   { row: 2, startCol: 0, count: 6, fps: 10, loop: false },
      attack: { row: 0, startCol: 0, count: 5, fps: 10, loop: false },
      skill:  { row: 3, startCol: 0, count: 6, fps: 12, loop: false },
      hurt:   { row: 1, startCol: 0, count: 4, fps: 10, loop: false },
      defeat: { row: 4, startCol: 0, count: 4, fps: 12, loop: false }
    }
  }),
  yuShi:      Object.assign(createRegEntry('萬花・玉石俱焚（兼容）',   4, 1), { sliceMode: 'vfx' }),
  yangMing:   Object.assign(createRegEntry('萬花・陽明指（兼容）',     4, 1), { sliceMode: 'vfx' }),
  qixiuVfx: Object.assign(createRegEntry('七秀・技能特效總圖集', 5, 5), {
    url: './sect_qixiu/sect_qixiu_skill_01.png',
    chromaKey: 'none', // 真透明 RGBA PNG，嚴禁全域白底去背（保護水藍浪花高光）
    sliceMode: 'vfx',
    mergeGap: 18, // 合併 R0:0 水珠與 R3:4 右側星芒（全圖跨格最小內容間隔 31px，不可 >= 31）
    customRows: cloneAtlasRows(QIXIU_VFX_ATLAS),
    expectedSize: { w: 2048, h: 1920 },
    animations: {
      idle:   { row: 0, startCol: 0, count: 5, fps: 7,  loop: true },  // 劍舞迴避陣（腳下常駐，實際節奏由 drawQixiuJianWuGround 相位控制）
      attack: { row: 1, startCol: 0, count: 5, fps: 11, loop: false }, // 劍主天地（漩渦爆發）
      skill:  { row: 2, startCol: 0, count: 5, fps: 13, loop: false }, // 玳弦急曲（雙段劍氣）
      hurt:   { row: 3, startCol: 0, count: 5, fps: 10, loop: false }, // 江海凝光（蓮浪回血）
      defeat: { row: 4, startCol: 0, count: 5, fps: 20, loop: false }  // 江海追擊斬擊（預覽佔用 defeat 鍵，遊戲時間軸每格 49ms）
    }
  }),
  jianWu:     Object.assign(createRegEntry('七秀・劍舞印記（兼容）', 4, 1), { sliceMode: 'vfx' }),
  jianZhu:    Object.assign(createRegEntry('七秀・劍主天地（兼容）', 4, 1), { sliceMode: 'vfx' }),
  daiXian:    Object.assign(createRegEntry('七秀・玳弦急曲（兼容）', 4, 1), { sliceMode: 'vfx' }),
  jiangHai:   Object.assign(createRegEntry('七秀・江海凝光（兼容）', 4, 1), { sliceMode: 'vfx' }),
  tianceVfx: Object.assign(createRegEntry('天策・技能特效總圖集', 5, 5), {
    url: './sect_tiance/sect_tiance_skill_01.png',
    chromaKey: 'none', // 真透明 RGBA，嚴禁綠幕去背以保護 R4:2 疾如風
    sliceMode: 'vfx',
    customRows: cloneAtlasRows(TIANCE_VFX_ATLAS),
    expectedSize: { w: 2240, h: 1790 },
    animations: {
      idle:   { row: 2, startCol: 0, count: 5, fps: 9,  loop: false }, // 嘯如虎
      attack: { row: 3, startCol: 0, count: 4, fps: 15, loop: false }, // 普攻槍鋒/火芒
      skill:  { row: 0, startCol: 0, count: 5, fps: 11, loop: false }, // 戰八方
      hurt:   { row: 1, startCol: 0, count: 5, fps: 12, loop: false }, // 龍牙
      defeat: { row: 4, startCol: 0, count: 4, fps: 0,  loop: false }  // 天策三寶與不死徽記
    }
  }),
  zhanBa:     Object.assign(createRegEntry('天策・戰八方（兼容）', 4, 1), { sliceMode: 'vfx' }),
  shaolinVfx: Object.assign(createRegEntry('少林・技能特效總圖集', 6, 5), {
    url: './sect_shaolin/sect_shaolin_skill_01.png',
    chromaKey: 'none', // 真透明 RGBA PNG，嚴禁全域白底去背（保護淡黃梵文光暈與半透明墨煙）
    sliceMode: 'vfx',
    mergeGap: 8, // 合併 R1 內部碎裂間距 1~3px（相鄰格最小間距 30px，不可 >= 30）
    customRows: cloneAtlasRows(SHAOLIN_VFX_ATLAS),
    expectedSize: { w: 2496, h: 1664 },
    animations: {
      idle:   { row: 2, startCol: 0, count: 5, fps: 5,   loop: false }, // 無相訣金鐘（常駐盾，見 drawShaolinWuXiangShield）
      attack: { row: 0, startCol: 0, count: 5, fps: 11,  loop: false }, // 韋陀獻杵
      skill:  { row: 1, startCol: 0, count: 6, fps: 8.7, loop: false }, // 摩訶無量（等速近似約 0.69s，實際以分段 sleep 排程）
      hurt:   { row: 3, startCol: 0, count: 4, fps: 10,  loop: false }, // 降魔 Debuff（原降攻）
      defeat: { row: 4, startCol: 0, count: 4, fps: 9,   loop: true }   // 擊暈暈星（常駐頭頂，見 gameLoop）
    }
  }),
  moHe:       Object.assign(createRegEntry('少林・摩訶無量（兼容）', 4, 1), { sliceMode: 'vfx' }),
  elementVfx: Object.assign(createRegEntry('五行・普攻特效總圖集', 4, 5), {
    url: './sect/attack.png',
    chromaKey: 'none', // 真透明 RGBA PNG，嚴禁全域白底去背
    sliceMode: 'vfx',
    customRows: cloneAtlasRows(ELEMENT_ATTACK_VFX_ATLAS),
    expectedSize: { w: 1728, h: 2304 },
    animations: {
      // 列＝五屬行（每列 4 格攻擊影格）：idle R0 金 / attack R1 木 / skill R2 水 / hurt R3 火 / defeat R4 土
      idle:   { row: 0, startCol: 0, count: 4, fps: 10, loop: true },
      attack: { row: 1, startCol: 0, count: 4, fps: 10, loop: false },
      skill:  { row: 2, startCol: 0, count: 4, fps: 10, loop: false },
      hurt:   { row: 3, startCol: 0, count: 4, fps: 10, loop: false },
      defeat: { row: 4, startCol: 0, count: 4, fps: 10, loop: false }
    }
  })
};