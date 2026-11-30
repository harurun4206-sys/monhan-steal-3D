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
  // --- 魔法の杖 ---
  DB.registerWeapon([
    {
      id: 'stf_fire_01',
      type: 'staff',
      name: '紅蓮の魔導杖（テスト用・火）',
      attack: 98,
      element: 'fire',
      elementValue: 28,
      affinity: 5,
      desc: '爆炎の大魔法と足止め魔法陣を操る火属性の試作魔導杖。',
      staffSpec: {
        staffType: 'element',
        circleType: 'slow',
        greatMagicName: '爆炎・紅蓮爆発'
      }
    },
    {
      id: 'stf_thunder_01',
      type: 'staff',
      name: '紫電の魔導杖（テスト用・雷）',
      attack: 98,
      element: 'thunder',
      elementValue: 28,
      affinity: 5,
      desc: '超射程の貫通レーザー「紫雷天穿」と強化魔法陣を操る雷の杖。',
      staffSpec: {
        staffType: 'element',
        circleType: 'buff',
        greatMagicName: '紫雷天穿'
      }
    },
    {
      id: 'stf_ice_01',
      type: 'staff',
      name: '氷晶の魔導杖（テスト用・氷）',
      attack: 96,
      element: 'ice',
      elementValue: 30,
      affinity: 0,
      desc: '敵を凍結させる「絶対零度」と足止め魔法陣を操る氷の杖。',
      staffSpec: {
        staffType: 'element',
        circleType: 'slow',
        greatMagicName: '絶対零度'
      }
    },
    {
      id: 'stf_none_atk_01',
      type: 'staff',
      name: '星霊の戦杖（テスト用・無属性攻撃）',
      attack: 105,
      element: 'none',
      elementValue: 0,
      affinity: 10,
      desc: '全体回復魔法と精霊召喚陣、全魔力を込める「魔力槍」を放つ戦杖。',
      staffSpec: {
        staffType: 'attack_none',
        circleType: 'summon',
        summonMode: 'turret'
      }
    },
    {
      id: 'stf_none_sup_01',
      type: 'staff',
      name: '賢者の封陣杖（テスト用・無属性支援）',
      attack: 88,
      element: 'none',
      elementValue: 0,
      affinity: 0,
      desc: '敵を完全停止させる拘束罠と、クエスト中1度だけ乙数を-1する蘇生の杖。',
      staffSpec: {
        staffType: 'support_none',
        circleType: 'buff'
      }
    }
  ]);
  // --- 【一時確認用】化け物テスト防具（確認後に削除OK） ---
  DB.registerArmor([
    { id: 'chk_head',  slot: 'head',  name: 'Check①', defense: 200 },
    { id: 'chk_chest', slot: 'chest', name: 'Check②', defense: 200 },
    { id: 'chk_arms',  slot: 'arms',  name: 'Check③', defense: 200 },
    { id: 'chk_waist', slot: 'waist', name: 'Check④', defense: 200 },
    { id: 'chk_legs',  slot: 'legs',  name: 'Check⑤', defense: 200 }
  ]);
})();