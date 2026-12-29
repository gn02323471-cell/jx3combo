/* 劍網三・五行轉珠錄 — 關卡資料檔（空霧峰） */
JX3Dungeons.register({
  "schemaVersion": 1,
  "id": "kongwufeng",
  "name": "空霧峰",
  "subtitle": "竹林雪影・多段連擊敵人與首領",
  "bgTheme": "bamboo",
  "waves": [
    {
      "title": "山道迷霧",
      "enemies": [
        { "id": "kw_1a", "name": "空霧伏兵", "element": "wood", "hp": 12000, "atk": 440, "cd": 1, "initCd": 1, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard" },
        { "id": "kw_1b", "name": "鬼影暗殺者", "element": "water", "hp": 15000, "atk": 340, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade" }
      ]
    },
    {
      "title": "竹林伏兵",
      "enemies": [
        { "id": "kw_2a", "name": "馮度", "element": "earth", "hp": 20000, "atk": 540, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade" },
        { "id": "kw_2b", "name": "梅劍雄", "element": "metal", "hp": 22000, "atk": 880, "cd": 3, "initCd": 3, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard" }
      ]
    },
    {
      "title": "峰頂決戰",
      "enemies": [
        { "id": "kw_3a", "name": "王彥直", "element": "water", "hp": 32000, "atk": 480, "cd": 2, "initCd": 2, "hitCount": 3, "isBoss": true, "spriteId": "enemy_boss_kw" }
      ]
    }
  ]
});
