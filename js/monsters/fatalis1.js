/**
 * js/monsters/fatalis1.js
 * 下位 ★2 モンスター＆クエスト登録ファイル
 */
(function () {
  const DB = window.GAME_DB;

  // 1. 遺雷獣 ヴァルゼクト（「紫電の獣豪、再臨す」）
  DB.registerQuest({
    id: 'q_valzekt_02',
    vol: 7,
    rank: '☆2',
    rankPoints: 250,
    rewardZenny: 2800,
    title: '紫電の獣豪、再臨す',
    tag: 'VALZEKT HUNT',
    bgTheme: 'ruins',
    timeLimitSec: 600,
    maxCarts: 3,
    desc: '古代遺跡を再び震撼させる遺雷獣ヴァルゼクトの狩猟依頼。昇格試験の時よりも遥かに強靭な生命力と雷気を纏う。氷属性の武器が有効。',
    targets: [
      { species: 'valzekt', spawnX: 840, spawnZ: 0, hpMult: 1.5385, atkMult: 1.05 }
    ]
  });
})();