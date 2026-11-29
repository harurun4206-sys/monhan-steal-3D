/**
 * weapon_list.js
 * 全武器データ一覧（攻撃力・属性・会心率・解説・傀儡スペック）
 */
(function () {
  const DB = window.GAME_DB;
  if (!DB) return;

  // --- 太刀 ---
  DB.registerWeapon([
    {
      id: 'ls_iron_01',
      type: 'longsword',
      name: '鉄刀（テスト用）',
      attack: 100,
      element: 'none',
      elementValue: 0,
      affinity: 0,
      desc: '太刀アクション調整用の基本刀'
    }
  ]);

  // --- 傀儡 ---
  DB.registerWeapon([
    {
      id: 'pup_proto_01',
      type: 'puppet',
      name: '機巧人形・蒼天式（テスト用）',
      attack: 95,
      element: 'thunder',
      elementValue: 20,
      affinity: 5,
      desc: '蒼穹光線と戦禍の唄を操る基本型からくり人形。',
      puppetSpec: {
        maxHp: 320,
        defense: 25,
        attack: 150,
        element: 'thunder',
        elementValue: 30,
        ultimateName: '極光・天雷殲滅砲',
        ultimateDesc: '共鳴エネルギーを全解放し、極太の雷撃レーザーで前方を焼き払う。'
      }
    }
  ]);

  // --- ランス ---
  DB.registerWeapon([
    {
      id: 'lnc_iron_01',
      type: 'lance',
      name: 'アイアンランス（テスト用）',
      attack: 105,
      element: 'none',
      elementValue: 0,
      affinity: 0,
      desc: '鉄壁の盾と3段突き・突進を備えた基本槍。'
    }
  ]);
// --- 穿龍棍 ---
  DB.registerWeapon([
    {
      id: 'tnf_proto_01',
      type: 'tonfa',
      name: '機巧旋棍・蒼龍（テスト用）',
      attack: 96,
      element: 'blast',
      elementValue: 22,
      affinity: 10,
      desc: '覇龍化と龍気穿撃を操る試作型穿龍棍。空中連撃と一点集中突きが得意。'
    }
  ]);
})();