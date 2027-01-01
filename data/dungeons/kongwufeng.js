/* 劍網三・五行轉珠錄 — 關卡資料檔（空霧峰） */
JX3Dungeons.register({
  "schemaVersion": 1,
  "id": "kongwufeng",
  "name": "空霧峰",
  "subtitle": "竹林雪影・多段連擊敵人與首領",
  "bgTheme": "bamboo",
  "openingText": "空霧峰終年被霧與雪吞沒。傳聞峰主王彥直就住在最深處——想見他，得先走出這片竹林。",
  "endingText": "雪落無聲，竹林重新被霧吞沒。空霧峰之名，今日起要改口了。",
  "waves": [
    {
      "title": "山道迷霧",
      "introText": "山道被霧吞得只剩三尺見方。霧裡，有呼吸聲。",
      "enemies": [
        { "id": "kw_1a", "name": "空霧伏兵", "element": "wood", "hp": 12000, "atk": 440, "cd": 1, "initCd": 1, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard", "shouts": { "intro": "霧裡的客人……走不出去了。你，也一樣。" } },
        { "id": "kw_1b", "name": "鬼影暗殺者", "element": "water", "hp": 15000, "atk": 340, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade" }
      ]
    },
    {
      "title": "竹林伏兵",
      "introText": "竹葉積雪，踩碎的聲音傳得很遠。兩個身影自竹後現身——這條山道，本就不許人走。",
      "enemies": [
        { "id": "kw_2a", "name": "馮度", "element": "earth", "hp": 20000, "atk": 540, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade", "shouts": { "intro": "馮度借這條道殺人，從不失手。回去躺著吧——橫著走，比較快。", "beforeAttack": "躺下！" } },
        { "id": "kw_2b", "name": "梅劍雄", "element": "metal", "hp": 22000, "atk": 880, "cd": 3, "initCd": 3, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard", "shouts": { "intro": "梅劍雄的劍，只認強者。你？還不夠格。", "beforeAttack": "這一劍，收下。" } }
      ]
    },
    {
      "title": "峰頂決戰",
      "introText": "霧到峰頂忽然散開。雪原之上，王彥直負手而立，鬼影三道，在他身後若隱若現。",
      "enemies": [
        { "id": "kw_3a", "name": "王彥直", "element": "water", "hp": 32000, "atk": 480, "cd": 2, "initCd": 2, "hitCount": 3, "isBoss": true, "spriteId": "enemy_boss_kw", "shouts": { "intro": "空霧峰，王彥直。三連鬼影——跟得上嗎？", "beforeAttack": "送你上路。", "onDefeat": "……雪，停了。峰主，敗了。" } }
      ]
    }
  ]
});
