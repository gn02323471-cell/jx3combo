/* =========================================================================
 * 4. 關卡資料（預載三才陣 / 空霧峰 / 天工坊）
 * ========================================================================= */
const DEFAULT_DUNGEONS = [
  {
    id: 'sancai', name: '三才陣', subtitle: '高血首領＋低血連擊小怪', bgTheme: 'courtyard',
    waves: [
      { waveNo: 1, title: '前鋒哨站', enemies: [
        { id: 'sc_1a', name: '神策統領', element: 'metal', hp: 20000, atk: 520, cd: 2, initCd: 2, hitCount: 1, isBoss: false, spriteId: 'enemy_guard' },
        { id: 'sc_1b', name: '陣眼刀客', element: 'fire',  hp: 6500,  atk: 350, cd: 2, initCd: 2, hitCount: 2, isBoss: false, spriteId: 'enemy_blade' }
      ]},
      { waveNo: 2, title: '雙將攔路', enemies: [
        { id: 'sc_2a', name: '熊奎',   element: 'earth', hp: 24000, atk: 780, cd: 2, initCd: 2, hitCount: 1, isBoss: false, spriteId: 'enemy_guard' },
        { id: 'sc_2b', name: '鄧文峰', element: 'wood',  hp: 10000, atk: 400, cd: 2, initCd: 2, hitCount: 2, isBoss: false, spriteId: 'enemy_blade' }
      ]},
      { waveNo: 3, title: '三才總陣', enemies: [
        { id: 'sc_3a', name: '商仲永',   element: 'metal', hp: 30000, atk: 650, cd: 2, initCd: 2, hitCount: 2, isBoss: true,  spriteId: 'enemy_boss_sc' },
        { id: 'sc_3b', name: '親衛槍手', element: 'water', hp: 11000, atk: 420, cd: 3, initCd: 3, hitCount: 1, isBoss: false, spriteId: 'enemy_guard' }
      ]}
    ]
  },
  {
    id: 'kongwufeng', name: '空霧峰', subtitle: '竹林雪影・多段連擊敵人與首領', bgTheme: 'bamboo',
    waves: [
      { waveNo: 1, title: '山道迷霧', enemies: [
        { id: 'kw_1a', name: '空霧伏兵',   element: 'wood',  hp: 12000, atk: 440, cd: 1, initCd: 1, hitCount: 1, isBoss: false, spriteId: 'enemy_guard' },
        { id: 'kw_1b', name: '鬼影暗殺者', element: 'water', hp: 15000, atk: 340, cd: 2, initCd: 2, hitCount: 2, isBoss: false, spriteId: 'enemy_blade' }
      ]},
      { waveNo: 2, title: '竹林伏兵', enemies: [
        { id: 'kw_2a', name: '馮度',   element: 'earth', hp: 20000, atk: 540, cd: 2, initCd: 2, hitCount: 2, isBoss: false, spriteId: 'enemy_blade' },
        { id: 'kw_2b', name: '梅劍雄', element: 'metal', hp: 22000, atk: 880, cd: 3, initCd: 3, hitCount: 1, isBoss: false, spriteId: 'enemy_guard' }
      ]},
      { waveNo: 3, title: '峰頂決戰', enemies: [
        { id: 'kw_3a', name: '王彥直', element: 'water', hp: 32000, atk: 480, cd: 2, initCd: 2, hitCount: 3, isBoss: true, spriteId: 'enemy_boss_kw' }
      ]}
    ]
  },
  {
    id: 'tiangongfang', name: '天工坊', subtitle: '古坊機關・高血機甲首領司徒一一', bgTheme: 'forge',
    waves: [
      { waveNo: 1, title: '機關前廊', enemies: [
        { id: 'tg_1a', name: '機關人偶', element: 'metal', hp: 18000, atk: 700, cd: 2, initCd: 2, hitCount: 1, isBoss: false, spriteId: 'enemy_mech' },
        { id: 'tg_1b', name: '火器匠人', element: 'fire',  hp: 10000, atk: 420, cd: 2, initCd: 2, hitCount: 2, isBoss: false, spriteId: 'enemy_blade' }
      ]},
      { waveNo: 2, title: '淬火熔爐', enemies: [
        { id: 'tg_2a', name: '方季常', element: 'fire', hp: 24000, atk: 720, cd: 2, initCd: 2, hitCount: 2, isBoss: false, spriteId: 'enemy_blade' },
        { id: 'tg_2b', name: '平三指', element: 'wood', hp: 19000, atk: 960, cd: 3, initCd: 3, hitCount: 1, isBoss: false, spriteId: 'enemy_mech' }
      ]},
      { waveNo: 3, title: '天工中樞', enemies: [
        { id: 'tg_3a', name: '司徒一一', element: 'fire',  hp: 35000, atk: 760, cd: 2, initCd: 2, hitCount: 2, isBoss: true,  spriteId: 'enemy_boss_tg' },
        { id: 'tg_3b', name: '機關甲士', element: 'earth', hp: 14000, atk: 580, cd: 2, initCd: 2, hitCount: 1, isBoss: false, spriteId: 'enemy_mech' }
      ]}
    ]
  }
];

const STORAGE_KEY = 'jx3_orb_rpg_dungeons';
let DUNGEONS_DATA = (() => {
  try { const r = localStorage.getItem(STORAGE_KEY); if (r) { const p = JSON.parse(r); if (Array.isArray(p) && p.length) return p; } } catch (e) {}
  return JSON.parse(JSON.stringify(DEFAULT_DUNGEONS));
})();
function saveDungeons() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(DUNGEONS_DATA)); } catch (e) {} }