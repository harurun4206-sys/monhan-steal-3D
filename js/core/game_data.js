/**
 * game_data.js
 * 全コンテンツの受け皿となる中央データベース（プラグイン登録方式）
 */
(function () {
  // ★ 難易度（☆1〜☆10）ごとの基本報酬金テーブル（ここを書き換えるだけで一括調整できます）
  const STAR_REWARD_TABLE = {
    1:  1000,   // ☆1（fatalis.js）
    2:  2000,   // ☆2（fatalis1.js）
    3:  3000,   // ☆3（fatalis2.js）
    4:  4000,   // ☆4（fatalis3.js）
    5:  5000,   // ☆5（fatalis4.js）
    6:  6000,   // ☆6（fatalis5.js）
    7:  7000,   // ☆7（fatalis6.js）
    8:  8000,   // ☆8（fatalis7.js）
    9:  9000,   // ☆9（fatalis8.js）
    10: 10000   // ☆10（fatalis9.js）
  };

  function resolveQuestRewardZenny(q) {
    // クエスト個別に rewardZenny が指定されていればそれを優先
    if (typeof q.rewardZenny === 'number') return q.rewardZenny;

    // rank（'☆1' や '★10' など）から数字を抽出してテーブル参照
    if (typeof q.rank === 'string') {
      const m = q.rank.match(/[☆★]\s*(\d+)/);
      if (m) {
        const star = Number(m[1]);
        if (STAR_REWARD_TABLE[star] !== undefined) return STAR_REWARD_TABLE[star];
      }
    }

    // rank に数字がない場合は vol（1〜10）を参照
    if (typeof q.vol === 'number' && STAR_REWARD_TABLE[q.vol] !== undefined) {
      return STAR_REWARD_TABLE[q.vol];
    }

    return 1000;
  }

  const DB = window.GAME_DB = window.GAME_DB || {
    starRewards: STAR_REWARD_TABLE,
    weaponTypes: {},   // key -> 武器種定義（アクション・描画・UI）
    weapons: [],       // 全武器データ配列
    armors: [],        // 全防具データ配列
    skills: {},        // key -> スキル効果定義
    monsters: {},      // speciesKey -> モンスター定義（AI・描画・ステータス）
    quests: [],        // 全クエスト配列
    elements: {
      none:    { label: '無属性', color: '#eceff1' },
      fire:    { label: '火属性', color: '#ff6d00' },
      water:   { label: '水属性', color: '#4fc3f7' },
      thunder: { label: '雷属性', color: '#00e5ff' },
      ice:     { label: '氷属性', color: '#80deea' },
      dragon:  { label: '龍属性', color: '#d500f9' }
    }
  };

  // 1. 武器種の登録
  DB.registerWeaponType = function (def) {
    if (!def || !def.key) return;
    DB.weaponTypes[def.key] = Object.assign({
      key: def.key,
      label: def.label || def.key,
      moveSpeed: 4.5,
      controlsHtml: '攻撃: <span class="key">J</span> ｜ 特殊: <span class="key">K</span> ｜ 固有: <span class="key">L</span>',
      onInit: null,         // (player) => void
      onAction: null,       // (player, code, ctx) => boolean
      onUpdate: null,       // (player, ctx) => boolean (trueを返すと標準移動をスキップ)
      onHitMonster: null,   // (player, monster, hitbox, ctx) => { mv, elemMult, stagger, stun, textCol }
      onDrawWeapon: null,   // (player, handPos, renderer) => void
      getHudGauges: null    // (player) => [{ label, value, max, color }]
    }, def);
  };

  // 2. 武器の登録（単体または配列）
  DB.registerWeapon = function (data) {
    const list = Array.isArray(data) ? data : [data];
    for (const w of list) {
      if (!w || !w.id) continue;
      const idx = DB.weapons.findIndex(x => x.id === w.id);
      const item = Object.assign({
        id: w.id,
        type: w.type || 'longsword',
        name: w.name || '名称未設定武器',
        attack: w.attack || 100,
        element: w.element || 'none',
        elementValue: w.elementValue || 0,
        affinity: w.affinity || 0, // 会心率(%)
        desc: w.desc || ''
      }, w);
      if (idx >= 0) DB.weapons[idx] = item;
      else DB.weapons.push(item);
    }
  };

  // 3. 防具の登録（単体または配列）
  DB.registerArmor = function (data) {
    const list = Array.isArray(data) ? data : [data];
    for (const a of list) {
      if (!a || !a.id) continue;
      const idx = DB.armors.findIndex(x => x.id === a.id);
      const item = Object.assign({
        id: a.id,
        slot: a.slot || 'head', // head, chest, arms, waist, legs
        name: a.name || '名称未設定防具',
        defense: a.defense || 10,
        resistances: a.resistances || { fire: 0, water: 0, thunder: 0, ice: 0, dragon: 0 },
        skills: a.skills || {} // 例: { attackUp: 2, criticalEye: 1 }
      }, a);
      if (idx >= 0) DB.armors[idx] = item;
      else DB.armors.push(item);
    }
  };

  // 4. スキル効果の登録
  DB.registerSkill = function (def) {
    if (!def || !def.key) return;
    DB.skills[def.key] = Object.assign({
      key: def.key,
      name: def.name || def.key,
      maxLevel: def.maxLevel || 5,
      desc: def.desc || '',
      applyStats: null // (stats, level) => void
    }, def);
  };

  // 5. モンスター種族の登録
  DB.registerMonster = function (def) {
    if (!def || !def.species) return;
    DB.monsters[def.species] = Object.assign({
      species: def.species,
      name: def.name || def.species,
      maxHp: def.maxHp || 1000,
      w: def.w || 130,
      h: def.h || 95,
      d: def.d || 60, // 3D拡張用奥行き
      weakness: def.weakness || { fire: 1.0, water: 1.0, thunder: 1.0, ice: 1.0, dragon: 1.0 },
      staggerThreshold: def.staggerThreshold || 220,
      stunThreshold: def.stunThreshold || 250,
      onCreate: null,      // (monster, ctx) => void
      onUpdate: null,      // (monster, ctx) => boolean
      onDraw: null,        // (monster, renderer) => boolean
      onDamaged: null      // (monster, dmgInfo, ctx) => void
    }, def);
  };

  function resolveQuestStar(q) {
    if (typeof q.star === 'number') return q.star;
    if (typeof q.rank === 'string') {
      const m = q.rank.match(/[☆★]\s*(\d+)/);
      if (m) return Number(m[1]);
    }
    return 1;
  }

  // 6. クエストの登録
  DB.registerQuest = function (data) {
    const list = Array.isArray(data) ? data : [data];
    for (const q of list) {
      if (!q || !q.id) continue;
      const idx = DB.quests.findIndex(x => x.id === q.id);
      const star = resolveQuestStar(q);
      const isKeyQuest = !!q.isKeyQuest;
      const item = Object.assign({
        id: q.id,
        vol: q.vol || 1,
        star,
        rank: q.rank || `☆${star}`,
        isKeyQuest,
        targetHr: q.targetHr || (isKeyQuest ? star + 1 : 0),
        rankPoints: isKeyQuest ? 0 : (typeof q.rankPoints === 'number' ? q.rankPoints : 100),
        title: q.title || '無題のクエスト',
        tag: q.tag || '',
        desc: q.desc || '',
        rewardZenny: resolveQuestRewardZenny(q),
        timeLimitSec: q.timeLimitSec || 600,
        maxCarts: q.maxCarts || 3, // 3乙まで
        bgTheme: q.bgTheme || 'forest',
        targets: q.targets || []
      }, q);
      if (item.isKeyQuest) item.rankPoints = 0;
      if (idx >= 0) DB.quests[idx] = item;
      else DB.quests.push(item);
    }
  };
})();