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
        stats.elemAttackMods[def.elem] = {
          mult: ELEM_MULT_TABLE[lv] || 1.0,
          add: ELEM_ADD_TABLE[lv] || 0
        };
      }
    });
  }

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