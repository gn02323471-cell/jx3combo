/* 劍網三・五行轉珠錄 — 關卡資料檔（梵空禪院） */
JX3Dungeons.register({
  "schemaVersion": 1,
  "id": "fankong",
  "name": "梵空禪院",
  "subtitle": "三王遞進：悟影四招式護盾招架、雙雄劍意輪換攻錯、幻影劍聖天罰與雙劍重生",
  "bgTheme": "courtyard",
  "openingText": "傳說中的梵空禪院，終於到了。山門寂寂，唯有風掃落葉之聲——劍聖幻影，就在這禪院深處等著挑戰者。",
  "endingText": "劍聖幻影緩緩散去，雙劍歸於寂靜。梵空禪院的風，又吹起了落葉——挑戰者，站到了最後。",
  "waves": [
    {
      "title": "禪院山門",
      "introText": "山門口，兩名守衛攔住去路，刀已半出鞘。看來這一關，未必能好好講理。",
      "enemies": [
        { "id": "fk_1a", "name": "禪院護衛", "element": "earth", "hp": 16000, "atk": 420, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard", "shouts": { "intro": "站住！禪院重地，閒人退散！" } },
        { "id": "fk_1b", "name": "禪院刀客", "element": "metal", "hp": 12000, "atk": 380, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade" }
      ]
    },
    {
      "title": "一王・悟影",
      "introText": "越過山門，長廊盡頭有一僧人無言而立，雙手合十，靜靜看著來人——正是守門的悟影。",
      "enemies": [
        {
          "id": "fk_2a", "name": "悟影", "element": "metal", "hp": 42000, "atk": 520, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": true, "spriteId": "enemy_boss_kw",
          "tags": ["boss"],
          "shouts": { "intro": "阿彌陀佛。施主，禪院內的劍聖非常人可挑戰，請三思。若還要往前——先過老衲這一關。", "onDefeat": "呼……老衲的測試，到此為止。後頭的兩柄劍意，是劍聖親手留下的考驗。施主，好自為之……" },
          "skills": [
            { "id": "damo", "name": "達摩捏訣", "cd": 2, "weight": 3, "effects": [ { "kind": "extraHits", "count": 2 } ], "shout": "達摩捏訣。施主，看好了，這一輪老衲會多打幾下。" },
            { "id": "jingang", "name": "金剛伏虎", "cd": 2, "weight": 2, "effects": [ { "kind": "shield", "pctMaxHp": 0.2, "onExpire": { "kind": "atkBuff", "atkPct": 0.5, "durationTurns": 3 } } ], "shout": "金剛伏虎！這一盾，你破得開嗎？破不開，老衲接下來的拳頭可重了。" },
            { "id": "tongzi", "name": "童子拜佛", "cd": 2, "weight": 2, "hpBelow": 0.6, "effects": [ { "kind": "shield", "pctMaxHp": 0.2, "onExpire": { "kind": "healFromRemainingShield", "multiplier": 2 } } ], "shout": "童子拜佛……施主，莫讓老衲喘過這口氣。" },
            { "id": "shuangzhen", "name": "雙針定陽", "cd": 2, "weight": 1, "hpBelow": 0.4, "effects": [ { "kind": "playerStatus", "statusId": "shuangzhen", "durationTurns": 2, "atkMultiplier": 2, "endTurnSelfDamagePct": 0.1, "cleanseOnHealPct": 0.2 } ], "shout": "雙針定陽。施主這一身力氣，小心反噬了——回血，便就解得。" }
          ]
        }
      ]
    },
    {
      "title": "恢復波",
      "introText": "悟影退下後，長廊歸於寧靜。只是……有兩道身影，正鬼鬼祟祟地盯著你發愣的模樣。",
      "enemies": [
        { "id": "fk_3a", "name": "禪院沙彌", "element": "earth", "hp": 11000, "atk": 160, "cd": 3, "initCd": 3, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard", "shouts": { "intro": "嘿嘿！你看來剛經歷一場大戰，讓我來撿點便宜吧！" } },
        { "id": "fk_3b", "name": "巡林僧", "element": "metal", "hp": 9000, "atk": 200, "cd": 4, "initCd": 4, "hitCount": 1, "isBoss": false, "spriteId": "enemy_blade" }
      ]
    },
    {
      "title": "二王・雙雄劍意",
      "introText": "廂房空寂，唯有兩柄劍意懸空對峙，劍氣如旗、交錯流轉。沒有言語，沒有殺意——只有劍鳴，一下、又一下，催著人往前走。",
      "clearText": "兩柄劍意盡數碎去，劍鳴止息。房裡，只剩通往深處的長廊。",
      "enemies": [
        {
          "id": "fk_4a", "name": "王者劍意", "element": "metal", "hp": 25000, "atk": 480, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_blade",
          "tags": ["king_intent", "sword_intent"],
          "skills": [
            { "id": "jianyi_king", "name": "劍意合併", "passive": true, "effects": [ { "kind": "lastAliveAtkBuff", "tag": "sword_intent", "maxAlive": 1, "atkPct": 1.0, "durationTurns": 2 } ] }
          ]
        },
        {
          "id": "fk_4b", "name": "聖者劍意", "element": "wood", "hp": 25000, "atk": 480, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_mech",
          "tags": ["saint_intent", "sword_intent"],
          "skills": [
            { "id": "jianyi_saint", "name": "劍意合併", "passive": true, "effects": [ { "kind": "lastAliveAtkBuff", "tag": "sword_intent", "maxAlive": 1, "atkPct": 1.0, "durationTurns": 2 } ] }
          ]
        }
      ],
      "effects": [
        {
          "id": "fk4_rotate", "kind": "rotateAffix", "intervalTurns": 3, "durationTurns": 3,
          "options": [
            { "stateId": "king", "correctTag": "king_intent" },
            { "stateId": "saint", "correctTag": "saint_intent" }
          ]
        }
      ]
    },
    {
      "title": "恢復波",
      "introText": "劍意考驗過後，耳根清淨了些。只是前方檐下，又有人影探頭探腦。",
      "enemies": [
        { "id": "fk_5a", "name": "參拜雜役", "element": "wood", "hp": 13000, "atk": 180, "cd": 3, "initCd": 3, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard", "shouts": { "intro": "嘿嘿，又一個喘氣的！這波換我撿便宜啦！" } },
        { "id": "fk_5b", "name": "護山行者", "element": "earth", "hp": 11000, "atk": 220, "cd": 4, "initCd": 4, "hitCount": 1, "isBoss": false, "spriteId": "enemy_mech" }
      ]
    },
    {
      "title": "三王・幻影劍聖",
      "introText": "門後無光。幻影劍聖靜立不動，王者劍與聖者劍分立兩側，一動也不動——這一戰，沒有人會開口。",
      "clearWhen": "boss",
      "enemies": [
        {
          "id": "fk_6a", "name": "幻影劍聖", "element": "metal", "hp": 62000, "atk": 560, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": true, "spriteId": "enemy_boss_sc",
          "tags": ["phantom"],
          "skills": [
            { "id": "tianfa", "name": "天罰", "cd": 6, "effects": [ { "kind": "damagePlayerPctMaxHp", "pctPerAliveTag": 0.3, "tag": "sword" }, { "kind": "respawnMissing", "tag": "sword" } ] }
          ]
        },
        { "id": "fk_6b", "name": "王者劍", "element": "metal", "hp": 18500, "atk": 420, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_blade", "tags": ["king_sword", "sword"] },
        { "id": "fk_6c", "name": "聖者劍", "element": "wood", "hp": 18500, "atk": 420, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_mech", "tags": ["saint_sword", "sword"] }
      ]
    }
  ]
});
