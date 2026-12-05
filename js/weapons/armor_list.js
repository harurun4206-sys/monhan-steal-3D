/**
 * armor_list.js
 * 全防具データ一覧（部位・防御力・発動スキル・解説）
 */
(function () {
  const DB = window.GAME_DB;
  if (!DB) return;

  // --- 【製作者モード専用】デバッグ検証防具（合計防御力1000） ---
  DB.registerArmor([
    { id: 'chk_head',  slot: 'head',  name: 'Check①', defense: 200, devOnly: true },
    { id: 'chk_chest', slot: 'chest', name: 'Check②', defense: 200, devOnly: true },
    { id: 'chk_arms',  slot: 'arms',  name: 'Check③', defense: 200, devOnly: true },
    { id: 'chk_waist', slot: 'waist', name: 'Check④', defense: 200, devOnly: true },
    { id: 'chk_legs',  slot: 'legs',  name: 'Check⑤', defense: 200, devOnly: true }
  ]);

  // =========================================================
  // ここから下に新防具シリーズを追加していきます
  // =========================================================
  // --- 【初期防具】ハンターシリーズ（防御力 各5 / 計25） ---
  DB.registerArmor([
    {
      id: 'hunter_head',
      slot: 'head',
      name: 'ハンターヘルム',
      defense: 5,
      skills: { attack: 1 },
      desc: '使い込まれた革と鉄の補強板で作られた狩人用の頭防具。'
    },
    {
      id: 'hunter_chest',
      slot: 'chest',
      name: 'ハンターメイル',
      defense: 5,
      skills: { health_boost: 1 },
      desc: '動きやすさと堅牢さを両立した狩人用の胴鎧。'
    },
    {
      id: 'hunter_arms',
      slot: 'arms',
      name: 'ハンターアーム',
      defense: 5,
      skills: { critical_eye: 1 },
      desc: '武器の取り回しを妨げない軽快な革製籠手。'
    },
    {
      id: 'hunter_waist',
      slot: 'waist',
      name: 'ハンターコイル',
      defense: 5,
      skills: { attack: 1 },
      desc: '狩猟道具を携行するための丈夫な腰当てとポーチ。'
    },
    {
      id: 'hunter_legs',
      slot: 'legs',
      name: 'ハンターグリーヴ',
      defense: 5,
      skills: { critical_boost: 1 },
      desc: '悪路でも踏ん張りが効く実戦仕様の脚絆と靴。'
    }
  ]);
})();