/* 劍網三・五行轉珠錄 — 關卡資料檔（三才陣） */
JX3Dungeons.register({
  "schemaVersion": 1,
  "id": "sancai",
  "name": "三才陣",
  "subtitle": "高血首領＋低血連擊小怪",
  "bgTheme": "courtyard",
  "waves": [
    {
      "title": "前鋒哨站",
      "enemies": [
        { "id": "sc_1a", "name": "神策統領", "element": "metal", "hp": 20000, "atk": 520, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard" },
        { "id": "sc_1b", "name": "陣眼刀客", "element": "fire", "hp": 6500, "atk": 350, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade" }
      ]
    },
    {
      "title": "雙將攔路",
      "enemies": [
        { "id": "sc_2a", "name": "熊奎", "element": "earth", "hp": 24000, "atk": 780, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard" },
        { "id": "sc_2b", "name": "鄧文峰", "element": "wood", "hp": 10000, "atk": 400, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade" }
      ]
    },
    {
      "title": "三才總陣",
      "enemies": [
        { "id": "sc_3a", "name": "商仲永", "element": "metal", "hp": 30000, "atk": 650, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": true, "spriteId": "enemy_boss_sc" },
        { "id": "sc_3b", "name": "親衛槍手", "element": "water", "hp": 11000, "atk": 420, "cd": 3, "initCd": 3, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard" }
      ]
    }
  ]
});
