/**
 * combat.js
 * 3D空間の当たり判定（足元基準AABB + Z軸奥行き判定）、ダメージ計算、
 * 属性計算、状態異常、ヒットエフェクト、傀儡・ジャストガード処理を担当
 */
(function () {
  const COMBAT = {
    floatingTexts: [],
    particles: [],
    swingIdCounter: 1,
    hitstopTimer: 0
  };

  // 肉質値 ⇔ 属性ダメージ倍率の対応表（50=1.5倍, 40=1.25倍, 30=等倍, 25=3/4倍, 10=1/4倍, ✕=0倍）
  COMBAT.HITZONE_TO_MULT = {
    50: 1.5,
    40: 1.25,
    30: 1.0,
    25: 0.75,
    10: 0.25,
    0: 0,
    '✕': 0,
    '×': 0
  };

  // モンスターの weakness 値（肉質値または倍率）を実際の計算倍率に変換
  COMBAT.resolveWeaknessMultiplier = function (val) {
    if (val === undefined || val === null) return 1.0;
    if (Object.prototype.hasOwnProperty.call(COMBAT.HITZONE_TO_MULT, val)) {
      return COMBAT.HITZONE_TO_MULT[val];
    }
    if (typeof val === 'number') return val;
    return 1.0;
  };

  // 表示用：倍率または肉質値から表に出す数値（50, 40, 30, 25, 10, ✕）を取得
  COMBAT.getHitzoneDisplayValue = function (val) {
    const mult = COMBAT.resolveWeaknessMultiplier(val);
    if (mult >= 1.5) return '50';
    if (mult >= 1.25) return '40';
    if (mult >= 1.0) return '30';
    if (mult >= 0.75) return '25';
    if (mult > 0) return '10';
    return '✕';
  };

  // モンスターの属性（weakness内で最も耐性が高い＝倍率が低い属性）を特定
  COMBAT.getMonsterElement = function (monster) {
    if (!monster) return 'none';
    if (monster.element && monster.element !== 'none') return monster.element;
    if (!monster.weakness) return 'none';

    let minMult = 1.0;
    let primaryElem = 'none';
    for (const el of ['fire', 'water', 'thunder', 'ice', 'dragon']) {
      if (monster.weakness[el] === undefined) continue;
      const mult = COMBAT.resolveWeaknessMultiplier(monster.weakness[el]);
      if (mult < minMult) {
        minMult = mult;
        primaryElem = el;
      }
    }
    return primaryElem;
  };

  COMBAT.nextSwingId = function () {
    return COMBAT.swingIdCounter++;
  };

  COMBAT.resetEffects = function () {
    COMBAT.floatingTexts = [];
    COMBAT.particles = [];
    COMBAT.hitstopTimer = 0;
  };
  COMBAT.clearEffects = COMBAT.resetEffects;

  // 3D AABB 当たり判定（yは足元基準: 上端 = y - h, 下端 = y）
  COMBAT.checkAABB = function (a, b) {
    const az = a.z || 0;
    const bz = b.z || 0;
    const ad = a.d || 85;
    const bd = b.d || 85;

    const aTop = a.y - a.h;
    const aBot = a.y;
    const bTop = b.y - b.h;
    const bBot = b.y;

    const hitXY = (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      aTop < bBot &&
      aBot > bTop
    );
    const hitZ = Math.abs(az - bz) < (ad + bd) * 0.5 + 35;
    return hitXY && hitZ;
  };

  // ダメージ計算（物理 + 属性 + 会心 + 武器固有倍率 + 戦禍の唄バフ）
  COMBAT.calcPlayerDamage = function (player, monster, hitbox) {
    const DB = window.GAME_DB;
    const wpn = DB.weapons.find(w => w.id === player.weaponId) || {
      attack: 80, element: 'none', elementValue: 0, affinity: 0
    };
    const stats = player.computedStats || { attackBonus: 0, affinityBonus: 0, elemBonus: 1.0 };

    const doll = hitbox.useDollStats && player.custom && player.custom.pup ? player.custom.pup.doll : null;
    const atkBuff = player.statuses && player.statuses.puppetAtkUp ? player.statuses.puppetAtkUp.value : 0;

    // 逆恨み：自身のHPが50%以下の時のみ攻撃力ボーナス加算
    const isHpHalfOrLess = (player.maxHp > 0) && (player.hp <= player.maxHp * 0.5);
    const resentmentBonus = (isHpHalfOrLess && stats.resentmentAtkBonus) ? stats.resentmentAtkBonus : 0;

    const baseWeaponAtk = doll ? doll.attack : wpn.attack;
    let flatAtkBonus = (stats.attackBonus || 0) + atkBuff + resentmentBonus;
    let affinity = (wpn.affinity || 0) + stats.affinityBonus;
    let elemType = doll ? (doll.element || 'none') : (wpn.element || 'none');
    let elemVal = doll ? (doll.elementValue || 0) : (wpn.elementValue || 0);
    let customMult = 1.0;
    let forceCrit = false;
    let customTextColor = null;

    const wType = DB.weaponTypes[player.weaponType];
    if (wType && typeof wType.onHitMonster === 'function') {
      const mod = wType.onHitMonster(player, monster, hitbox);
      if (mod) {
        if (typeof mod.mult === 'number') customMult *= mod.mult;
        if (typeof mod.addAtk === 'number') flatAtkBonus += mod.addAtk;
        if (typeof mod.addAffinity === 'number') affinity += mod.addAffinity;
        if (mod.forceCrit) forceCrit = true;
        if (mod.elemType) elemType = mod.elemType;
        if (typeof mod.elemVal === 'number') elemVal = mod.elemVal;
        if (mod.textCol) customTextColor = mod.textCol;
      }
    }

    const isCrit = forceCrit || (Math.random() * 100 < Math.max(0, Math.min(100, affinity)));
    const critMult = isCrit ? (stats.critMultiplier || 1.25) : 1.0;

    // フルチャージ：自身のスタミナが最大の時のみ、会心時に「元の武器基礎攻撃力 × 加算倍率」を上乗せ
    const maxStam = player.maxStamina || (stats.maxStamina || 100);
    const isStaminaFull = (player.stamina !== undefined) && (player.stamina >= maxStam - 0.01);
    const fullChargeAddMult = (isCrit && isStaminaFull && stats.fullChargeCritAddMult) ? stats.fullChargeCritAddMult : 0;

    // 不屈：力尽きた回数（GAME.carts）に応じて攻撃力倍率アップ
    const carts = (window.GAME && typeof window.GAME.carts === 'number') ? window.GAME.carts : 0;
    const fortifyAtkMult = (carts > 0 && stats.fortifyAtkMultPerCart)
      ? (1 + stats.fortifyAtkMultPerCart * carts)
      : 1.0;

    const mv = hitbox.mv || 25;
    // 元の武器基礎攻撃力には（超会心倍率 + フルチャージ加算倍率）を適用し、鬼人薬等の固定加算分は等倍で足す
    const effectiveAtk = ((baseWeaponAtk * (critMult + fullChargeAddMult)) + flatAtkBonus) * fortifyAtkMult;
    const physDmg = (effectiveAtk * (mv / 100)) * customMult;

    let elemDmg = 0;
    if (elemType !== 'none' && elemVal > 0) {
      const mod = stats.elemAttackMods && stats.elemAttackMods[elemType];
      const boostedElemVal = mod ? (elemVal * mod.mult + mod.add) : elemVal;
      const rawWeak = monster.weakness ? monster.weakness[elemType] : undefined;
      const weakMult = COMBAT.resolveWeaknessMultiplier(rawWeak);
      elemDmg = (boostedElemVal * 0.35) * weakMult * stats.elemBonus;
    }

    const total = Math.max(1, Math.round(physDmg + elemDmg));
    return { damage: total, isCrit, elemType, customTextColor };
  };

  // 状態異常蓄積処理
  COMBAT.applyStatusAccumulation = function (monster, elemType, elemVal) {
    if (!monster.statusAccum) {
      monster.statusAccum = { poison: 0, paralysis: 0, sleep: 0, blast: 0 };
    }
    const threshold = monster.statusThreshold || 180;
    if (['poison', 'paralysis', 'sleep', 'blast'].includes(elemType) && elemVal > 0) {
      monster.statusAccum[elemType] += elemVal * 0.6;
      if (monster.statusAccum[elemType] >= threshold) {
        monster.statusAccum[elemType] = 0;
        const cx = monster.x + monster.w / 2;
        const cy = monster.y - monster.h * 0.6;
        const cz = monster.z || 0;
        if (elemType === 'poison') {
          monster.statuses.poison = { timer: 600, tickTimer: 60, dmg: 12 };
          COMBAT.addText('毒状態！', cx, cy - 20, '#c084fc', 18, cz);
        } else if (elemType === 'paralysis') {
          monster.statuses.paralysis = { timer: 240 };
          monster.state = 'stagger';
          monster.stateTimer = 240;
          COMBAT.addText('麻痺！', cx, cy - 20, '#facc15', 20, cz);
        } else if (elemType === 'sleep') {
          monster.statuses.sleep = { timer: 300 };
          monster.state = 'stagger';
          monster.stateTimer = 300;
          COMBAT.addText('睡眠！', cx, cy - 20, '#38bdf8', 20, cz);
        } else if (elemType === 'blast') {
          const blastDmg = 120;
          monster.hp = Math.max(0, monster.hp - blastDmg);
          COMBAT.addText(`爆破！ -${blastDmg}`, cx, cy - 20, '#fb923c', 22, cz);
          COMBAT.addParticles(cx, cy, '#fb923c', 24, 6, cz);
          window.SOUND.playSE('crit');
          window.RENDERER.addShake(8);
        }
      }
    }
  };

  COMBAT.addText = function (text, x, y, color = '#ffffff', size = 16, z = 0) {
    COMBAT.floatingTexts.push({
      text, x, y, z, vy: -1.4, life: 52, maxLife: 52, color, size
    });
  };

  COMBAT.addParticles = function (x, y, color = '#ffd700', count = 10, speed = 4, z = 0) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * speed;
      COMBAT.particles.push({
        x, y, z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.5,
        life: 22 + Math.floor(Math.random() * 14),
        maxLife: 36,
        color,
        size: 2.5 + Math.random() * 2.5
      });
    }
  };

  // プレイヤーの攻撃判定 -> モンスターへのヒット処理（ソロ・HOST・GUEST対応）
  COMBAT.resolvePlayerAttacks = function (players, monsters, onMonsterSlain) {
    const isGuest = window.NET && window.NET.mode === 'guest';
    const localId = window.NET ? window.NET.localId : 'p1';

    for (const p of players) {
      if (p.hp <= 0 || !p.attackHitbox) continue;
      if (p.id !== localId) continue;

      const hb = p.attackHitbox;
      if (hb.d === undefined) hb.d = 95;

      for (const m of monsters) {
        if (m.hp <= 0) continue;
        if (m.hitBySwingIds[hb.swingId]) continue;

        if (COMBAT.checkAABB(hb, m)) {
          m.hitBySwingIds[hb.swingId] = true;

          const isSleepWake = m.statuses && m.statuses.sleep;
          if (isSleepWake) {
            delete m.statuses.sleep;
          }

          const res = COMBAT.calcPlayerDamage(p, m, hb);
          const finalDmg = isSleepWake ? res.damage * 2 : res.damage;

          const hx = Math.max(m.x + 10, Math.min(m.x + m.w - 10, hb.x + hb.w / 2));
          const hy = m.y - m.h * 0.5;
          const hz = m.z || 0;

          if (res.isCrit) {
            window.SOUND.playSE('crit');
            COMBAT.addText(`${finalDmg}!`, hx, hy - 12, res.customTextColor || '#ff5555', 22, hz);
            COMBAT.addParticles(hx, hy, '#ff7777', 16, 5.5, hz);
            window.RENDERER.addShake(5);
          } else {
            window.SOUND.playSE('hit');
            COMBAT.addText(`${finalDmg}`, hx, hy - 8, res.customTextColor || '#ffd700', 17, hz);
            COMBAT.addParticles(hx, hy, '#ffd700', 9, 3.8, hz);
          }

          COMBAT.hitstopTimer = hb.hitstop || 3;

          // 修理Lv3：モンスターにダメージを与えるごとに傀儡HP回復
          const onHitDollHeal = p.computedStats && p.computedStats.puppetHealOnHit;
          if (onHitDollHeal > 0 && p.custom && p.custom.pup && p.custom.pup.doll) {
            const doll = p.custom.pup.doll;
            if (doll.downTimer <= 0 && doll.hp > 0 && doll.hp < doll.maxHp) {
              doll.hp = Math.min(doll.maxHp, doll.hp + onHitDollHeal);
            }
          }

          const wpn = window.GAME_DB.weapons.find(w => w.id === p.weaponId);
          const elemType = (wpn && wpn.element !== 'none') ? wpn.element : 'none';
          const elemValue = wpn ? (wpn.elementValue || 0) : 0;

          // ゲストの場合は確定したダメージ・怯み・気絶値をホストへ送信！
          if (isGuest) {
            window.NET.sendHitEvent({
              monsterUid: m.uid,
              damage: finalDmg,
              isCrit: res.isCrit,
              stagger: hb.stagger || 0,
              stun: hb.stun || 0,
              elemType,
              elemValue,
              hx, hy, hz
            });
            continue;
          }

          // ソロ・ホスト側は直接モンスターへ適用
          COMBAT.applyDamageToMonster(m, finalDmg, hb.stagger || 0, hb.stun || 0, elemType, elemValue, onMonsterSlain, p);
        }
      }
    }
  };

  // モンスターへの実ダメージ・状態異常・怯み・気絶適用（ホスト＆ソロ専用）
  COMBAT.applyDamageToMonster = function (m, damage, stagger, stun, elemType, elemValue, onMonsterSlain, attacker) {
    if (!m || m.hp <= 0) return;
    m.hp = Math.max(0, m.hp - damage);
    m.flashTimer = 6;
    const hz = m.z || 0;

    if (elemType && elemType !== 'none' && elemValue > 0) {
      COMBAT.applyStatusAccumulation(m, elemType, elemValue);
    }

    m.staggerAccum = (m.staggerAccum || 0) + (stagger || 0);
    if (m.staggerAccum >= (m.staggerThreshold || 140) && m.state !== 'stagger') {
      m.staggerAccum = 0;
      m.state = 'stagger';
      m.stateTimer = 55;
      m.attackHitbox = null;
      COMBAT.addText('怯み！', m.x + m.w / 2, m.y - m.h - 14, '#38bdf8', 18, hz);
    }

    if (stun && stun > 0) {
      if (m.stunThreshold === undefined) m.stunThreshold = 120;
      m.stunAccum = (m.stunAccum || 0) + stun;
      if (m.stunAccum >= m.stunThreshold) {
        m.stunAccum = 0;
        m.stunThreshold += 50;
        m.state = 'stagger';
        m.stateTimer = 240;
        m.attackHitbox = null;
        m.statuses.stun = { timer: 240 };
        window.SOUND.playSE('crit');
        window.RENDERER.addShake(7);
        COMBAT.addText('★ 気絶（スタン）！ ★', m.x + m.w / 2, m.y - m.h - 26, '#facc15', 22, hz);
        COMBAT.addParticles(m.x + m.w / 2, m.y - m.h - 8, '#facc15', 22, 4.5, hz);
      }
    }

    if (m.hp <= 0 && typeof onMonsterSlain === 'function') {
      onMonsterSlain(m, attacker);
    }
  };

  // モンスターの攻撃判定 -> ローカルプレイヤー＆自分の傀儡の被弾処理（ソロ・HOST・GUEST共通で自分の画面基準！）
  COMBAT.resolveMonsterAttacks = function (monsters, players, onPlayerCarted) {
    const isGuest = window.NET && window.NET.mode === 'guest';
    const localId = window.NET ? window.NET.localId : 'p1';

    for (const m of monsters) {
      if (m.hp <= 0 || !m.attackHitbox) continue;
      const hb = m.attackHitbox;

      for (const p of players) {
        if (p.hp <= 0) continue;
        if (window.NET && window.NET.mode !== 'solo' && p.id !== localId) continue;

        // 1. 傀儡への被弾判定
        const doll = p.custom && p.custom.pup && p.custom.pup.doll;
        if (doll && doll.downTimer <= 0 && doll.invulnTimer <= 0) {
          const hitKeyD = `${m.uid}_${hb.swingId}_doll`;
          if (!doll.hitByMonsterIds) doll.hitByMonsterIds = {};
          if (!doll.hitByMonsterIds[hitKeyD] && COMBAT.checkAABB(hb, doll)) {
            doll.hitByMonsterIds[hitKeyD] = true;
            doll.invulnTimer = 42;
            const defBuff = p.statuses && p.statuses.puppetDefUp ? p.statuses.puppetDefUp.value : 0;
            const totalDef = (doll.defense || 20) + defBuff;
            const raw = (hb.damage || 20) * (m.atkMult || 1.0);
            const finalDmg = Math.max(1, Math.round(raw * (80 / (80 + totalDef))));
            doll.hp = Math.max(0, doll.hp - finalDmg);
            window.SOUND.playSE('hurt');
            COMBAT.addText(`傀儡 -${finalDmg}`, doll.x + doll.w / 2, doll.y - doll.h - 10, '#f97316', 18, doll.z || 0);
            COMBAT.addParticles(doll.x + doll.w / 2, doll.y - doll.h / 2, '#f97316', 12, 4, doll.z || 0);

            if (doll.hp <= 0) {
              doll.downTimer = 30 * 60;
              COMBAT.addText('傀儡大破！30秒間行動不能！', doll.x + doll.w / 2, doll.y - doll.h - 28, '#ef4444', 20, doll.z || 0);
            }

            if (isGuest && window.NET.sendHurtEvent) {
              window.NET.sendHurtEvent({ playerId: p.id, hp: p.hp, dollHp: doll.hp, dollDownTimer: doll.downTimer, carted: false });
            }
          }
        }

        // 2. プレイヤー本体への被弾判定
        const hitKey = `${m.uid}_${hb.swingId}`;
        if (p.hitByMonsterIds[hitKey]) continue;

        // 無敵時間中にモンスターの攻撃が重なった場合（見切り斬り等のカウンター検知）
        if (p.invulnTimer > 0) {
          if (COMBAT.checkAABB(hb, p)) {
            p.hitByMonsterIds[hitKey] = true;
            const wTypeDodge = window.GAME_DB.weaponTypes[p.weaponType];
            if (wTypeDodge && typeof wTypeDodge.onInvulnDodge === 'function') {
              wTypeDodge.onInvulnDodge(p, m);
            }
          }
          continue;
        }

        if (COMBAT.checkAABB(hb, p)) {
          p.hitByMonsterIds[hitKey] = true;

          // ジャストガード・武器固有ガード判定
          const wType = window.GAME_DB.weaponTypes[p.weaponType];
          if (p.isGuarding && wType && typeof wType.onGuardHit === 'function') {
            const negated = wType.onGuardHit(p, m);
            if (negated) {
              continue; // 完全無効化（カウンター突き等へ移行済み）
            }
          }

          p.invulnTimer = 45;

          const defBuff = p.statuses && p.statuses.puppetDefUp ? p.statuses.puppetDefUp.value : 0;
          const carts = (window.GAME && typeof window.GAME.carts === 'number') ? window.GAME.carts : 0;
          const fortifyDef = (carts > 0 && p.computedStats && p.computedStats.fortifyDefPerCart)
            ? (p.computedStats.fortifyDefPerCart * carts)
            : 0;
          const def = ((p.computedStats && p.computedStats.defense) || 10) + defBuff + fortifyDef;
          let raw = (hb.damage || 20) * (m.atkMult || 1.0);

          // 属性耐性スキルによる軽減（攻撃元のモンスター属性に対応）
          const mElem = COMBAT.getMonsterElement(m);
          const elemReduce = (mElem !== 'none' && p.computedStats && p.computedStats.elemResReduction)
            ? (p.computedStats.elemResReduction[mElem] || 0)
            : 0;
          if (elemReduce > 0) {
            raw *= (1 - elemReduce);
          }

          if (p.isGuarding) {
            raw *= (p.guardReduction !== undefined ? p.guardReduction : 0.35);
            window.SOUND.playSE('guard');
          } else {
            window.SOUND.playSE('hurt');
            p.state = 'hurt';
            p.stateTimer = 14;
            p.vx = (p.x < m.x ? -1 : 1) * 5.5;
          }

          const finalDmg = Math.max(1, Math.round(raw * (80 / (80 + def))));
          p.hp = Math.max(0, p.hp - finalDmg);
          window.RENDERER.addShake(7);
          COMBAT.addText(`-${finalDmg}`, p.x + p.w / 2, p.y - p.h - 10, p.isGuarding ? '#38bdf8' : '#ff4d4f', 19, p.z || 0);
          COMBAT.addParticles(p.x + p.w / 2, p.y - p.h / 2, '#ff4d4f', 12, 4, p.z || 0);

          const isCarted = p.hp <= 0;
          if (isGuest && window.NET.sendHurtEvent) {
            window.NET.sendHurtEvent({
              playerId: p.id,
              hp: p.hp,
              dollHp: doll ? doll.hp : null,
              dollDownTimer: doll ? doll.downTimer : 0,
              carted: isCarted
            });
          }

          if (isCarted && typeof onPlayerCarted === 'function') {
            onPlayerCarted(p);
          }
        }
      }
    }
  };

  window.COMBAT = COMBAT;
})();