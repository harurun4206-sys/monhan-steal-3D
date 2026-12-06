/**
 * js/weapons/skill_list.js
 * 全スキルデータ一覧（スキル定義・レベル別効果・ステータス反映）
 */
(function () {
  const DB = window.GAME_DB;
  if (!DB || typeof DB.registerSkill !== 'function') return;

  // 1. 攻撃（最大Lv.5）
  DB.registerSkill({
    key: 'attack',
    name: '攻撃',
    maxLevel: 5,
    desc: 'プレイヤーの基礎攻撃力を上昇させる。（Lv1:+5 / Lv2:+10 / Lv3:+15 / Lv4:+20 / Lv5:+28）',
    applyStats(stats, lv) {
      const table = [0, 5, 10, 15, 20, 28];
      stats.attackBonus += table[lv] || 0;
    }
  });

  // 2. 見切り（最大Lv.5）
  DB.registerSkill({
    key: 'critical_eye',
    name: '見切り',
    maxLevel: 5,
    desc: '会心率を上昇させる。（Lv1:+8% / Lv2:+16% / Lv3:+24% / Lv4:+32% / Lv5:+40%）',
    applyStats(stats, lv) {
      const table = [0, 8, 16, 24, 32, 40];
      stats.affinityBonus += table[lv] || 0;
    }
  });

  // 3. 体力増強（最大Lv.3）
  DB.registerSkill({
    key: 'health_boost',
    name: '体力増強',
    maxLevel: 3,
    desc: 'プレイヤーの最大体力を上昇させる。（Lv1:+20 / Lv2:+35 / Lv3:+50）',
    applyStats(stats, lv) {
      const table = [0, 20, 35, 50];
      stats.maxHp += table[lv] || 0;
    }
  });

  // 4. スタミナ急速回復（最大Lv.3）
  DB.registerSkill({
    key: 'stamina_surge',
    name: 'スタミナ急速回復',
    maxLevel: 3,
    desc: 'スタミナの自然回復速度を上昇させる。（Lv1:1.2倍 / Lv2:1.4倍 / Lv3:1.6倍）',
    applyStats(stats, lv) {
      const table = [1.0, 1.2, 1.4, 1.6];
      stats.staminaRegenMult = (stats.staminaRegenMult || 1.0) * (table[lv] || 1.0);
    }
  });

  // 5. 超会心（最大Lv.5）
  DB.registerSkill({
    key: 'critical_boost',
    name: '超会心',
    maxLevel: 5,
    desc: '会心攻撃時の物理ダメージ倍率を強化する。（Lv1:1.28倍 / Lv2:1.31倍 / Lv3:1.34倍 / Lv4:1.37倍 / Lv5:1.4倍）',
    applyStats(stats, lv) {
      const table = [1.25, 1.28, 1.31, 1.34, 1.37, 1.40];
      stats.critMultiplier = table[lv] || 1.25;
    }
  });

  // 6〜10. 全5属性攻撃強化（最大Lv.3）
  const ELEM_SKILL_DEFS = [
    { key: 'fire_attack',    elem: 'fire',    name: '火属性攻撃強化', label: '火属性' },
    { key: 'water_attack',   elem: 'water',   name: '水属性攻撃強化', label: '水属性' },
    { key: 'thunder_attack', elem: 'thunder', name: '雷属性攻撃強化', label: '雷属性' },
    { key: 'ice_attack',     elem: 'ice',     name: '氷属性攻撃強化', label: '氷属性' },
    { key: 'dragon_attack',  elem: 'dragon',  name: '龍属性攻撃強化', label: '龍属性' }
  ];

  const ELEM_MULT_TABLE = [1.0, 1.0, 1.1, 1.2];
  const ELEM_ADD_TABLE  = [0, 40, 50, 60];

  for (const def of ELEM_SKILL_DEFS) {
    DB.registerSkill({
      key: def.key,
      name: def.name,
      maxLevel: 3,
      desc: `${def.label}攻撃値を強化する。（Lv1:+40 / Lv2:1.1倍+50 / Lv3:1.2倍+60）`,
      applyStats(stats, lv) {
        if (!stats.elemAttackMods) stats.elemAttackMods = {};
        const prev = stats.elemAttackMods[def.elem] || { mult: 1.0, add: 0 };
        stats.elemAttackMods[def.elem] = {
          mult: prev.mult * (ELEM_MULT_TABLE[lv] || 1.0),
          add: prev.add + (ELEM_ADD_TABLE[lv] || 0)
        };
      }
    });
  }

  // 11. 防御（最大Lv.5）
  DB.registerSkill({
    key: 'defense_boost',
    name: '防御',
    maxLevel: 5,
    desc: 'プレイヤーの基礎防御力を上昇させる。（Lv1:+10 / Lv2:+20 / Lv3:+30 / Lv4:+45 / Lv5:+60）',
    applyStats(stats, lv) {
      const table = [0, 10, 20, 30, 45, 60];
      stats.defense = (stats.defense || 10) + (table[lv] || 0);
    }
  });

  // 12. 逆恨み（最大Lv.3）
  DB.registerSkill({
    key: 'resentment',
    name: '逆恨み',
    maxLevel: 3,
    desc: '自身のHPが50%以下の時に発動し、攻撃力を大きく強化する。（Lv1:+15 / Lv2:+30 / Lv3:+45）',
    applyStats(stats, lv) {
      const table = [0, 15, 30, 45];
      stats.resentmentAtkBonus = table[lv] || 0;
    }
  });

  // 13. フルチャージ（最大Lv.3）
  DB.registerSkill({
    key: 'peak_performance',
    name: 'フルチャージ',
    maxLevel: 3,
    desc: '自身のスタミナが最大の時のみ発動し、会心時の物理ダメージを強化する。（Lv1:1.1倍 / Lv2:1.25倍 / Lv3:1.4倍）',
    applyStats(stats, lv) {
      const table = [0, 0.10, 0.25, 0.40];
      stats.fullChargeCritAddMult = table[lv] || 0;
    }
  });

  // 14. 属性ダメージ（最大Lv.3）
  DB.registerSkill({
    key: 'element_damage',
    name: '属性ダメージ',
    maxLevel: 3,
    desc: '全5属性の属性攻撃値を底上げする。（Lv1:全属性+15 / Lv2:全属性+30 / Lv3:全属性+45）',
    applyStats(stats, lv) {
      const addTable = [0, 15, 30, 45];
      const addVal = addTable[lv] || 0;
      if (!stats.elemAttackMods) stats.elemAttackMods = {};
      for (const el of ['fire', 'water', 'thunder', 'ice', 'dragon']) {
        const prev = stats.elemAttackMods[el] || { mult: 1.0, add: 0 };
        stats.elemAttackMods[el] = { mult: prev.mult, add: prev.add + addVal };
      }
    }
  });

  // 15. 精霊の加護（最大Lv.3）
  DB.registerSkill({
    key: 'divine_blessing',
    name: '精霊の加護',
    maxLevel: 3,
    desc: '神秘の守りで防御力と最大HPを同時に高める生存スキル。（Lv1:防+12・HP+10 / Lv2:防+24・HP+20 / Lv3:防+35・HP+30）',
    applyStats(stats, lv) {
      const defTable = [0, 12, 24, 35];
      const hpTable  = [0, 10, 20, 30];
      stats.defense = (stats.defense || 10) + (defTable[lv] || 0);
      stats.maxHp += hpTable[lv] || 0;
    }
  });

  // 16〜20. 全5属性耐性（最大Lv.3）
  const ELEM_RES_DEFS = [
    { key: 'fire_res',    elem: 'fire',    name: '火耐性', label: '火属性' },
    { key: 'water_res',   elem: 'water',   name: '水耐性', label: '水属性' },
    { key: 'thunder_res', elem: 'thunder', name: '雷耐性', label: '雷属性' },
    { key: 'ice_res',     elem: 'ice',     name: '氷耐性', label: '氷属性' },
    { key: 'dragon_res',  elem: 'dragon',  name: '龍耐性', label: '龍属性' }
  ];

  const RES_REDUCE_TABLE = [0, 0.12, 0.24, 0.35];
  const RES_DEF_TABLE    = [0, 5, 10, 15];

  for (const def of ELEM_RES_DEFS) {
    DB.registerSkill({
      key: def.key,
      name: def.name,
      maxLevel: 3,
      desc: `${def.label}モンスターからの被ダメージを軽減し、防御力を上げる。（Lv1:12%軽減+防5 / Lv2:24%軽減+防10 / Lv3:35%軽減+防15）`,
      applyStats(stats, lv) {
        stats.defense = (stats.defense || 10) + (RES_DEF_TABLE[lv] || 0);
        if (!stats.elemResReduction) stats.elemResReduction = {};
        stats.elemResReduction[def.elem] = RES_REDUCE_TABLE[lv] || 0;
      }
    });
  }

  // 21. 魔力循環（最大Lv.3）
  DB.registerSkill({
    key: 'mana_circulation',
    name: '魔力循環',
    maxLevel: 3,
    desc: '魔法の杖装備時、1秒ごとに魔力が自動回復する。（Lv1:毎秒+3 / Lv2:毎秒+5 / Lv3:毎秒+8）',
    applyStats(stats, lv) {
      const table = [0, 3, 5, 8];
      stats.manaRegenPerSec = table[lv] || 0;
    }
  });

  // 22. 修理（最大Lv.3）
  DB.registerSkill({
    key: 'puppet_repair',
    name: '修理',
    maxLevel: 3,
    desc: '傀儡の耐久力を修復する。（Lv1:毎秒HP+1 / Lv2:毎秒HP+2 / Lv3:毎秒HP+2＋敵にダメージを与えるたびHP+3）',
    applyStats(stats, lv) {
      const regenTable  = [0, 1, 2, 2];
      const onHitTable  = [0, 0, 0, 3];
      stats.puppetRegenPerSec = regenTable[lv] || 0;
      stats.puppetHealOnHit   = onHitTable[lv] || 0;
    }
  });

  // 23. 不屈（最大Lv.5）
  DB.registerSkill({
    key: 'fortify',
    name: '不屈',
    maxLevel: 5,
    desc: '力尽きるたびに攻撃力と防御力が大きく上昇する逆転スキル。（1乙ごと Lv1:攻1.05倍・防+10 〜 Lv5:攻1.20倍・防+40）',
    applyStats(stats, lv) {
      const atkTable = [0, 0.05, 0.08, 0.12, 0.16, 0.20];
      const defTable = [0, 10, 15, 22, 30, 40];
      stats.fortifyAtkMultPerCart = atkTable[lv] || 0;
      stats.fortifyDefPerCart     = defTable[lv] || 0;
    }
  });

  // 護石データ登録
  DB.registerArmor([
    {
      id: 'charm_life_01',
      slot: 'charm',
      name: '生命の護石',
      defense: 0,
      skills: { health_boost: 1, attack: 1 }
    }
  ]);
})();