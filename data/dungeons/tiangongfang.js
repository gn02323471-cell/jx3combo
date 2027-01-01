/* 劍網三・五行轉珠錄 — 關卡資料檔（天工坊） */
JX3Dungeons.register({
  "schemaVersion": 1,
  "id": "tiangongfang",
  "name": "天工坊",
  "subtitle": "古坊機關・高血機甲首領司徒一一",
  "bgTheme": "forge",
  "openingText": "天工坊的爐火日夜不熄，機括聲能傳出三里。坊主司徒一一的機關甲士就守在中樞門前——想見他，先過機器這關。",
  "endingText": "爐火漸熄，齒輪停轉。天工坊安靜下來，只剩鐵器的餘冷——司徒一一的中樞，關機了。",
  "waves": [
    {
      "title": "機關前廊",
      "introText": "前廊陰影裡，機關人偶的眼睛一亮。旁邊的火器匠人，已經在擦手等著看好戲了。",
      "enemies": [
        { "id": "tg_1a", "name": "機關人偶", "element": "metal", "hp": 18000, "atk": 700, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_mech", "shouts": { "intro": "入侵者識別完成。機關人偶，起動。" } },
        { "id": "tg_1b", "name": "火器匠人", "element": "fire", "hp": 10000, "atk": 420, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade" }
      ]
    },
    {
      "title": "淬火熔爐",
      "introText": "熔爐邊上熱浪撲人。兩個匠頭把守著淬火池，一個玩火，一個練指——都是天工坊裡數得著的高手。",
      "enemies": [
        { "id": "tg_2a", "name": "方季常", "element": "fire", "hp": 24000, "atk": 720, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade", "shouts": { "intro": "天工坊方季常，火器不長眼。退後三步，咱們好好談！", "beforeAttack": "燒起來了——！", "onDefeat": "我的火……滅了？" } },
        { "id": "tg_2b", "name": "平三指", "element": "wood", "hp": 19000, "atk": 960, "cd": 3, "initCd": 3, "hitCount": 1, "isBoss": false, "spriteId": "enemy_mech", "shouts": { "intro": "平三指的指頭能斷鋼。你的這身防具……我看看夠不夠硬。", "beforeAttack": "三指齊發！", "onDefeat": "斷……斷不了？" } }
      ]
    },
    {
      "title": "天工中樞",
      "introText": "中樞齒輪轟然轉動。司徒一一站在機關台上，甲士列陣在側——造物主，終於現身了。",
      "enemies": [
        { "id": "tg_3a", "name": "司徒一一", "element": "fire", "hp": 35000, "atk": 760, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": true, "spriteId": "enemy_boss_tg", "shouts": { "intro": "司徒一一。天工中樞啟動，機關甲士——把他碾碎給我看！", "beforeAttack": "中樞超載！給我躺下！", "onDefeat": "中樞……停機了。我的作品……輸了？" } },
        { "id": "tg_3b", "name": "機關甲士", "element": "earth", "hp": 14000, "atk": 580, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_mech", "shouts": { "intro": "機關甲士，列隊。排除入侵者。" } }
      ]
    }
  ]
});
