/* 劍網三・五行轉珠錄 — 關卡資料檔（三才陣） */
JX3Dungeons.register({
  "schemaVersion": 1,
  "id": "sancai",
  "name": "三才陣",
  "subtitle": "高血首領＋低血連擊小怪",
  "bgTheme": "courtyard",
  "openingText": "神策軍三才陣橫在官道上，旗幡如林，塵沙不揚——這條路，想過去，得先破陣。",
  "endingText": "陣旗落地，塵沙歸於平靜。三才陣散，官道重通——神策軍的本事，也不過如此。",
  "waves": [
    {
      "title": "前鋒哨站",
      "introText": "陣前哨站，長槊如林。哨兵們一眼便瞧見了生人，刀光齊齊亮起。",
      "enemies": [
        { "id": "sc_1a", "name": "神策統領", "element": "metal", "hp": 20000, "atk": 520, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard", "shouts": { "intro": "神策軍前鋒在此！擅闖三才陣者，先報名來！", "beforeAttack": "看槊！" } },
        { "id": "sc_1b", "name": "陣眼刀客", "element": "fire", "hp": 6500, "atk": 350, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade" }
      ]
    },
    {
      "title": "雙將攔路",
      "introText": "陣勢忽然一收，兩員將領並騎而出——一個如山，一個如風。這是陣中留給你的硬仗。",
      "enemies": [
        { "id": "sc_2a", "name": "熊奎", "element": "earth", "hp": 24000, "atk": 780, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard", "shouts": { "intro": "熊奎在這裡！這一身橫練，可不是拿來好看的！", "beforeAttack": "吃我一拳！", "onDefeat": "……這陣，破了第一層了嗎……" } },
        { "id": "sc_2b", "name": "鄧文峰", "element": "wood", "hp": 10000, "atk": 400, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade", "shouts": { "intro": "鄧文峰的刀不講道理，只講快。跟得上嗎？", "onDefeat": "刀……慢了。" } }
      ]
    },
    {
      "title": "三才總陣",
      "introText": "塵沙驟起，陣旗獵獵作響。主將商仲永立於陣心，親衛環列——最後一道防線，就在眼前。",
      "enemies": [
        { "id": "sc_3a", "name": "商仲永", "element": "metal", "hp": 30000, "atk": 650, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": true, "spriteId": "enemy_boss_sc", "shouts": { "intro": "三才總陣，主將商仲永。金土雙行，碾壓而來——小子，敢不敢闖到底？", "beforeAttack": "三才合一——破！", "onDefeat": "陣……散了。神策軍，今日認輸。" } },
        { "id": "sc_3b", "name": "親衛槍手", "element": "water", "hp": 11000, "atk": 420, "cd": 3, "initCd": 3, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard", "shouts": { "intro": "主將之後，先過我這一關！" } }
      ]
    }
  ]
});
