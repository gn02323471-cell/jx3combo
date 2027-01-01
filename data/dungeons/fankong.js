/* 劍網三・五行轉珠錄 — 關卡資料檔（梵空禪院） */
JX3Dungeons.register({
  "schemaVersion": 1,
  "id": "fankong",
  "name": "梵空禪院",
  "subtitle": "三王遞進：悟影四招式護盾招架、雙雄劍意輪換攻錯、幻影劍聖天罰與雙劍重生",
  "bgTheme": "courtyard",
  "waves": [
    {
      "title": "禪院山門",
      "enemies": [
        { "id": "fk_1a", "name": "禪院護衛", "element": "earth", "hp": 16000, "atk": 420, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard" },
        { "id": "fk_1b", "name": "禪院刀客", "element": "metal", "hp": 12000, "atk": 380, "cd": 2, "initCd": 2, "hitCount": 2, "isBoss": false, "spriteId": "enemy_blade" }
      ]
    },
    {
      "title": "一王・悟影",
      "enemies": [
        {
          "id": "fk_2a", "name": "悟影", "element": "metal", "hp": 42000, "atk": 520, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": true, "spriteId": "enemy_boss_kw",
          "tags": ["boss"],
          "skills": [
            { "id": "damo", "name": "達摩捏訣", "cd": 2, "weight": 3, "effects": [ { "kind": "extraHits", "count": 2 } ] },
            { "id": "jingang", "name": "金剛伏虎", "cd": 2, "weight": 2, "effects": [ { "kind": "shield", "pctMaxHp": 0.2, "onExpire": { "kind": "atkBuff", "atkPct": 0.5, "durationTurns": 3 } } ] },
            { "id": "tongzi", "name": "童子拜佛", "cd": 2, "weight": 2, "hpBelow": 0.6, "effects": [ { "kind": "shield", "pctMaxHp": 0.2, "onExpire": { "kind": "healFromRemainingShield", "multiplier": 2 } } ] },
            { "id": "shuangzhen", "name": "雙針定陽", "cd": 2, "weight": 1, "hpBelow": 0.4, "effects": [ { "kind": "playerStatus", "statusId": "shuangzhen", "durationTurns": 2, "atkMultiplier": 2, "endTurnSelfDamagePct": 0.1, "cleanseOnHealPct": 0.2 } ] }
          ]
        }
      ]
    },
    {
      "title": "恢復波",
      "enemies": [
        { "id": "fk_3a", "name": "禪院沙彌", "element": "earth", "hp": 11000, "atk": 160, "cd": 3, "initCd": 3, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard" },
        { "id": "fk_3b", "name": "巡林僧", "element": "metal", "hp": 9000, "atk": 200, "cd": 4, "initCd": 4, "hitCount": 1, "isBoss": false, "spriteId": "enemy_blade" }
      ]
    },
    {
      "title": "二王・雙雄劍意",
      "enemies": [
        {
          "id": "fk_4a", "name": "王者劍意", "element": "metal", "hp": 25000, "atk": 480, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_blade",
          "tags": ["king_sword", "sword"],
          "skills": [
            { "id": "jianyi_king", "name": "劍意合併", "passive": true, "effects": [ { "kind": "aliveCountAtkPct", "tag": "sword", "pctPerUnit": 0.3 } ] }
          ]
        },
        {
          "id": "fk_4b", "name": "聖者劍意", "element": "wood", "hp": 25000, "atk": 480, "cd": 2, "initCd": 2, "hitCount": 1, "isBoss": false, "spriteId": "enemy_mech",
          "tags": ["saint_sword", "sword"],
          "skills": [
            { "id": "jianyi_saint", "name": "劍意合併", "passive": true, "effects": [ { "kind": "aliveCountAtkPct", "tag": "sword", "pctPerUnit": 0.3 } ] }
          ]
        }
      ],
      "effects": [
        {
          "id": "fk4_rotate", "kind": "rotateAffix", "intervalTurns": 3, "durationTurns": 3,
          "options": [
            { "stateId": "king", "correctTag": "king_sword" },
            { "stateId": "saint", "correctTag": "saint_sword" }
          ]
        }
      ]
    },
    {
      "title": "恢復波",
      "enemies": [
        { "id": "fk_5a", "name": "參拜雜役", "element": "wood", "hp": 13000, "atk": 180, "cd": 3, "initCd": 3, "hitCount": 1, "isBoss": false, "spriteId": "enemy_guard" },
        { "id": "fk_5b", "name": "護山行者", "element": "earth", "hp": 11000, "atk": 220, "cd": 4, "initCd": 4, "hitCount": 1, "isBoss": false, "spriteId": "enemy_mech" }
      ]
    },
    {
      "title": "三王・幻影劍聖",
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
