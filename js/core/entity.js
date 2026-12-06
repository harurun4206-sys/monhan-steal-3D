/**
 * entity.js
 * プレイヤー＆モンスターの生成・ステータス計算・3D空間共通物理演算（360度TPSカメラ連動）
 */
(function () {
  const ENTITY = window.ENTITY = {
    GRAVITY: 0.65,
    GROUND_Y: 470,
    WORLD_WIDTH: 1800,
    WORLD_DEPTH: 900, // 360度狩猟用に奥行きを拡大
    monsterUidCounter: 1
  };

  // 装備＋スキルからプレイヤーの最終ステータスを計算
  ENTITY.computePlayerStats = function (equipState) {
    const DB = window.GAME_DB;
    const stats = {
      maxHp: 100,
      maxStamina: 100,
      attackBonus: 0,
      affinityBonus: 0,
      critMultiplier: 1.25,
      staminaRegenMult: 1.0,
      defense: 10,
      elemBonus: 1.0,
      elemAttackMods: {},
      skillLevels: {}
    };

    const slots = ['head', 'chest', 'arms', 'waist', 'legs', 'charm'];
    for (const slot of slots) {
      const armorId = equipState.armors[slot];
      const armor = DB.armors.find(a => a.id === armorId);
      if (!armor) continue;
      stats.defense += armor.defense || 0;
      if (armor.skills) {
        for (const [skKey, lv] of Object.entries(armor.skills)) {
          stats.skillLevels[skKey] = (stats.skillLevels[skKey] || 0) + lv;
        }
      }
    }

    for (const [skKey, totalLv] of Object.entries(stats.skillLevels)) {
      const skDef = DB.skills[skKey];
      if (!skDef) continue;
      const cappedLv = Math.min(skDef.maxLevel || 5, totalLv);
      stats.skillLevels[skKey] = cappedLv;
      if (typeof skDef.applyStats === 'function') {
        skDef.applyStats(stats, cappedLv);
      }
    }

    return stats;
  };

  // プレイヤー生成
  ENTITY.createPlayer = function (id, name, equipState, spawnX = 520, spawnZ = 0) {
    const stats = ENTITY.computePlayerStats(equipState);
    const p = {
      id,
      name: name || 'Hunter',
      x: spawnX,
      y: ENTITY.GROUND_Y,
      z: spawnZ,
      w: 28,
      h: 56,
      d: 28,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: 1,
      yaw: 0, // 360度3D向き（ラジアン）
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      stamina: stats.maxStamina,
      maxStamina: stats.maxStamina,
      weaponType: equipState.weaponType || 'longsword',
      weaponId: equipState.weaponId || '',
      computedStats: stats,
      state: 'idle',
      stateTimer: 0,
      invulnTimer: 0,
      isGuarding: false,
      attackHitbox: null,
      hitByMonsterIds: {},
      statuses: {},
      custom: {}
    };

    const wDef = window.GAME_DB.weaponTypes[p.weaponType];
    if (wDef && typeof wDef.onInit === 'function') {
      wDef.onInit(p);
    }
    return p;
  };

  // 汎用状態異常・バフの毎フレーム更新
  ENTITY.updateStatuses = function (ent) {
    for (const [key, st] of Object.entries(ent.statuses)) {
      if (!st) continue;
      if (typeof st.timer === 'number') {
        st.timer--;
        if (st.timer <= 0) {
          delete ent.statuses[key];
          continue;
        }
      }
      if (st.dotDamage && st.timer % (st.interval || 35) === 0) {
        ent.hp = Math.max(1, ent.hp - st.dotDamage);
      }
    }
  };

  // 既存武器の「左右ベース(facing)攻撃判定」を、プレイヤーの3D向き(yaw)へ自動回転投影するヘルパー
  ENTITY.alignWeaponHitboxToYaw = function (p) {
    const hb = p.attackHitbox;
    if (!hb || hb._yawAligned) return;
    hb._yawAligned = true;

    const pCx = p.x + p.w / 2;
    const pCz = p.z || 0;
    const hbCx = hb.x + hb.w / 2;
    const hbCz = hb.z || pCz;

    // 武器が本来前に出そうとした距離（前方オフセット）
    const forwardDist = Math.abs(hbCx - pCx) || (hb.w * 0.5 + 16);
    const sideOffset = hbCz - pCz;

    const cos = Math.cos(p.yaw);
    const sin = Math.sin(p.yaw);

    const newCx = pCx + cos * forwardDist - sin * sideOffset;
    const newCz = pCz + sin * forwardDist + cos * sideOffset;

    // 360度どの角度からでも当たりやすいように幅・奥行きの最大値をベースに調整
    const span = Math.max(hb.w, hb.d || 70);
    hb.w = span;
    hb.d = span;
    hb.x = newCx - hb.w / 2;
    hb.z = newCz;
  };

  // ローカルプレイヤーの毎フレーム物理＆360度カメラ基準入力更新
  ENTITY.updateLocalPlayer = function (p, keys, ctx) {
    if (p.hp <= 0) return;

    if (p.invulnTimer > 0) p.invulnTimer--;
    ENTITY.updateStatuses(p);

    if (p.state !== 'dodge' && !p.isGuarding) {
      const regenMult = (p.computedStats && p.computedStats.staminaRegenMult) || 1.0;
      p.stamina = Math.min(p.maxStamina, p.stamina + 0.35 * regenMult);
    }

    // H(左)・I(右)・U(上)・N(下) キーによるカメラ回転（マウス操作と併用可能）
    const R = window.RENDERER;
    if (R) {
      if (keys['KeyH']) { R.camYaw -= 0.045; R.targetYaw = null; }
      if (keys['KeyI']) { R.camYaw += 0.045; R.targetYaw = null; }
      if (keys['KeyU']) R.camPitch = Math.max(0.08, R.camPitch - 0.025);
      if (keys['KeyN']) R.camPitch = Math.min(1.15, R.camPitch + 0.025);
    }

    // スキル「魔力循環」＆「修理」：1秒（60フレーム）ごとの自動回復
    p.skillSecTimer = (p.skillSecTimer || 0) + 1;
    if (p.skillSecTimer >= 60) {
      p.skillSecTimer = 0;
      const stats = p.computedStats || {};

      if (stats.manaRegenPerSec > 0 && p.custom && p.custom.stf) {
        const stf = p.custom.stf;
        if (stf.mana < stf.maxMana) {
          stf.mana = Math.min(stf.maxMana, stf.mana + stats.manaRegenPerSec);
        }
      }

      if (stats.puppetRegenPerSec > 0 && p.custom && p.custom.pup && p.custom.pup.doll) {
        const doll = p.custom.pup.doll;
        if (doll.downTimer <= 0 && doll.hp > 0 && doll.hp < doll.maxHp) {
          doll.hp = Math.min(doll.maxHp, doll.hp + stats.puppetRegenPerSec);
        }
      }
    }

    // 武器スクリプト実行前に、カメラ向きに応じて facing を同期（既存武器の向き判定互換用）
    const camYaw = R ? R.camYaw : 0;
    if (Math.abs(Math.cos(camYaw)) > 0.15) {
      p.facing = Math.cos(camYaw) >= 0 ? 1 : -1;
    }

    const wDef = window.GAME_DB.weaponTypes[p.weaponType];
    let handledByWeapon = false;
    if (wDef && typeof wDef.onUpdate === 'function') {
      handledByWeapon = !!wDef.onUpdate(p, ctx);
    }

    // 攻撃中の場合はカメラ正面方向へハンターを向け、攻撃判定も360度方向へ同期
    if (p.attackHitbox) {
      p.yaw = camYaw;
      ENTITY.alignWeaponHitboxToYaw(p);
    }

    if (!handledByWeapon) {
      if (p.statuses.paralysis || p.statuses.stun) {
        p.vx *= 0.7;
        p.vz *= 0.7;
        p.attackHitbox = null;
      } else if (['idle', 'run', 'jump'].includes(p.state)) {
        // カメラ向き基準の前後（W:前 / S:後ろ）・左右（A:左 / D:右）入力
        let forward = 0;
        let strafe = 0;
        if (keys['KeyW']) forward += 1;
        if (keys['KeyS']) forward -= 1;
        if (keys['KeyD']) strafe += 1;
        if (keys['KeyA']) strafe -= 1;

        const speed = (wDef && wDef.moveSpeed) || 5.2;
        if (forward !== 0 || strafe !== 0) {
          const len = Math.hypot(forward, strafe);
          const fNorm = forward / len;
          const sNorm = strafe / len;

          // カメラが向いている正面ベクトル (fwdX, fwdZ) と右手方向ベクトル (rightX, rightZ)
          const fwdX = Math.cos(camYaw);
          const fwdZ = Math.sin(camYaw);
          const rightX = -Math.sin(camYaw);
          const rightZ = Math.cos(camYaw);

          const moveX = fwdX * fNorm + rightX * sNorm;
          const moveZ = fwdZ * fNorm + rightZ * sNorm;

          p.vx = moveX * speed;
          p.vz = moveZ * speed;
          p.yaw = Math.atan2(moveZ, moveX);
          if (Math.abs(moveX) > 0.1) p.facing = moveX >= 0 ? 1 : -1;

          if (p.y >= ENTITY.GROUND_Y) p.state = 'run';
        } else {
          p.vx *= 0.72;
          p.vz *= 0.72;
          if (Math.abs(p.vx) < 0.08) p.vx = 0;
          if (Math.abs(p.vz) < 0.08) p.vz = 0;
          if (p.y >= ENTITY.GROUND_Y) p.state = 'idle';
        }

        if (keys['Space'] && p.y >= ENTITY.GROUND_Y) {
          p.vy = -12.5;
          p.state = 'jump';
        }
      } else if (p.state === 'dodge' || p.state === 'hurt') {
        p.vx *= 0.9;
        p.vz *= 0.9;
        p.stateTimer--;
        if (p.stateTimer <= 0) p.state = 'idle';
      }
    }

    // 重力＆3D座標反映（X・Y・Z）
    p.vy += ENTITY.GRAVITY;
    p.x = Math.max(40, Math.min(ENTITY.WORLD_WIDTH - p.w - 40, p.x + p.vx));
    p.z = Math.max(-ENTITY.WORLD_DEPTH, Math.min(ENTITY.WORLD_DEPTH, (p.z || 0) + (p.vz || 0)));
    p.y += p.vy;
    if (p.y >= ENTITY.GROUND_Y) {
      p.y = ENTITY.GROUND_Y;
      p.vy = 0;
    }
  };

  // モンスター生成
  ENTITY.createMonster = function (targetSpec, ctx) {
    const DB = window.GAME_DB;
    const def = DB.monsters[targetSpec.species] || {
      species: targetSpec.species,
      name: targetSpec.species,
      maxHp: 800,
      w: 130,
      h: 95,
      d: 75,
      weakness: {},
      staggerThreshold: 200,
      stunThreshold: 240
    };

    const maxHp = Math.round(def.maxHp * (targetSpec.hpMult || 1.0));
    const m = {
      uid: ++ENTITY.monsterUidCounter,
      species: def.species,
      name: def.name,
      x: targetSpec.spawnX || 1050,
      y: ENTITY.GROUND_Y,
      z: targetSpec.spawnZ || 0,
      w: def.w,
      h: def.h,
      d: def.d || 75,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: -1,
      yaw: Math.PI,
      hp: maxHp,
      maxHp: maxHp,
      atkMult: targetSpec.atkMult || 1.0,
      weakness: def.weakness || {},
      staggerAccum: 0,
      staggerThreshold: def.staggerThreshold || 200,
      stunAccum: 0,
      stunThreshold: def.stunThreshold || 240,
      state: 'idle',
      stateTimer: 40,
      flashTimer: 0,
      attackHitbox: null,
      hitBySwingIds: {},
      statuses: {},
      custom: {}
    };

    if (typeof def.onCreate === 'function') {
      def.onCreate(m, ctx);
    }
    return m;
  };

  // モンスター毎フレーム更新（3D空間追跡＋360度回転対応）
  ENTITY.updateMonster = function (m, players, ctx) {
    if (m.hp <= 0) return;
    if (m.flashTimer > 0) m.flashTimer--;
    ENTITY.updateStatuses(m);

    if (m.statuses.speedMod && m.statuses.speedMod.mult === 0) {
      m.vx = 0;
      m.vz = 0;
      m.attackHitbox = null;
      ENTITY.stepMonsterPhysics(m, ctx);
      return;
    }

    if (m.state === 'stagger' || m.state === 'stun') {
      m.vx *= 0.8;
      m.vz *= 0.8;
      m.stateTimer--;
      m.attackHitbox = null;
      if (m.stateTimer <= 0) m.state = 'idle';
      m.vy += ENTITY.GRAVITY;
      m.x = Math.max(40, Math.min(ENTITY.WORLD_WIDTH - m.w - 40, m.x + m.vx));
      m.z = Math.max(-ENTITY.WORLD_DEPTH, Math.min(ENTITY.WORLD_DEPTH, (m.z || 0) + (m.vz || 0)));
      m.y = Math.min(ENTITY.GROUND_Y, m.y + m.vy);
      return;
    }

    const def = window.GAME_DB.monsters[m.species];
    let handled = false;
    if (def && typeof def.onUpdate === 'function') {
      handled = !!def.onUpdate(m, ctx);
    }

    // 速度ベクトルまたはターゲット位置からモンスターの3D向き(yaw)を自動更新
    if (Math.hypot(m.vx, m.vz) > 0.2) {
      m.yaw = Math.atan2(m.vz, m.vx);
    } else {
      const near = ENTITY.findNearestTarget(m, players);
      if (near) {
        m.yaw = Math.atan2(near.dz, near.dx);
      }
    }

    // デフォルト3D追跡AI
    if (!handled) {
      const near = ENTITY.findNearestTarget(m, players);
      if (near) {
        const { dx, dz, dist } = near;
        m.facing = dx >= 0 ? 1 : -1;
        m.yaw = Math.atan2(dz, dx);

        if (dist > 130) {
          m.vx = (dx / dist) * 2.5;
          m.vz = (dz / dist) * 2.5;
          m.attackHitbox = null;
        } else {
          m.vx = 0;
          m.vz = 0;
          m.stateTimer--;
          if (m.stateTimer <= 0) {
            m.stateTimer = 70;
            const atkDist = m.w * 0.55 + 30;
            const hx = (m.x + m.w / 2) + Math.cos(m.yaw) * atkDist - 40;
            const hz = (m.z || 0) + Math.sin(m.yaw) * atkDist;
            m.attackHitbox = {
              swingId: window.COMBAT.nextSwingId(),
              x: hx,
              y: m.y - m.h + 15,
              z: hz,
              w: 80,
              h: m.h - 15,
              d: 80,
              damage: 22
            };
          } else if (m.stateTimer < 55) {
            m.attackHitbox = null;
          }
        }
      }
      ENTITY.stepMonsterPhysics(m, ctx);
    }
  };

  // 共通ヘルパー1：生存中の全プレイヤー＋傀儡から最も近いターゲットを取得
  ENTITY.findNearestTarget = function (m, players) {
    const targets = [];
    for (const p of (players || [])) {
      if (p.hp <= 0) continue;
      targets.push(p);
      const doll = p.custom && p.custom.pup && p.custom.pup.doll;
      if (doll && doll.downTimer <= 0) targets.push(doll);
    }
    if (targets.length === 0) return null;

    let best = targets[0];
    let bestDist = Infinity;
    const mCx = m.x + m.w / 2;
    const mCz = m.z || 0;
    for (const t of targets) {
      const dist = Math.hypot((t.x + t.w / 2) - mCx, (t.z || 0) - mCz);
      if (dist < bestDist) {
        bestDist = dist;
        best = t;
      }
    }
    return {
      target: best,
      dx: (best.x + best.w / 2) - mCx,
      dz: (best.z || 0) - mCz,
      dist: bestDist
    };
  };

  // 共通ヘルパー2：モンスターの重力・3D移動（速度倍率反映）・フィールド境界クランプを一括処理
  ENTITY.stepMonsterPhysics = function (m, ctx) {
    const spdMult = (m.statuses && m.statuses.speedMod) ? m.statuses.speedMod.mult : 1.0;
    m.vy += (ctx && ctx.GRAVITY) || ENTITY.GRAVITY;
    const maxW = (ctx && ctx.WORLD_WIDTH) || ENTITY.WORLD_WIDTH;
    const groundY = (ctx && ctx.GROUND_Y) || ENTITY.GROUND_Y;
    m.x = Math.max(40, Math.min(maxW - m.w - 40, m.x + m.vx * spdMult));
    m.z = Math.max(-ENTITY.WORLD_DEPTH, Math.min(ENTITY.WORLD_DEPTH, (m.z || 0) + (m.vz || 0) * spdMult));
    m.y += m.vy;
    if (m.y >= groundY) {
      m.y = groundY;
      m.vy = 0;
    }
  };
})();