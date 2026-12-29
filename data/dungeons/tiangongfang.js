/* 劍網三・五行轉珠錄 — 關卡資料檔（天工坊） */
JX3Dungeons.register({
  "schemaVersion": 1,
  "id": "tiangongfang",
  "name": "天工坊",
  "subtitle": "古坊機關・高血機甲首領司徒一一",
  "bgTheme": "forge",
  "waves": [
    {
      "title": "機關前廊",
      "enemies": [
        { "id": "tg_1a", "name": "機關人偶", "element": "metal", "hp": 18000, "atk": 700, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_mech" },
        { "id": "tg_1b", "name": "火器匠人", "element": "fire", "hp": 10000, "atk": 420, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade" }
      ]
    },
    {
      "title": "淬火熔爐",
      "enemies": [
        { "id": "tg_2a", "name": "方季常", "element": "fire", "hp": 24000, "atk": 720, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade" },
        { "id": "tg_2b", "name": "平三指", "element": "wood", "hp": 19000, "atk": 960, "cd": 3, "initCd": 3, "hitCount": 1, "isBoss": false, "spriteId": "enemy_mech" }
      ]
    },
    {
      "title": "天工中樞",
      "enemies": [
        { "id": "tg_3a", "name": "司徒一一", "element": "fire", "hp": 35000, "atk": 760, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": true, "spriteId": "enemy_boss_tg" },
        { "id": "tg_3b", "name": "機關甲士", "element": "earth", "hp": 14000, "atk": 580, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_mech" }
      ]
    }
  ]
});
