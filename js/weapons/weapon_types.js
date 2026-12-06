/**
 * weapon_types.js
 * 全17武器種のアクション・専用ゲージ・3D武器モデル定義
 */
(function () {
  const DB = window.GAME_DB;
  if (!DB) return;

  // =========================================================================
  // 1. 太刀 (longsword)
  // =========================================================================
  const LS_LEVELS = [
    { name: '無色', mult: 1.0, color: '#64748b', bladeHex: 0xe2e8f0, emissiveHex: 0x000000 },
    { name: '白色', mult: 1.1, color: '#f8fafc', bladeHex: 0xffffff, emissiveHex: 0x64748b },
    { name: '黄色', mult: 1.2, color: '#facc15', bladeHex: 0xfef08a, emissiveHex: 0xca8a04 },
    { name: '赤色', mult: 1.5, color: '#ef4444', bladeHex: 0xfca5a5, emissiveHex: 0xdc2626 }
  ];

  function advanceSpiritLevel(p) {
    const ls = p.custom.ls;
    if (ls.level < 3) {
      ls.level++;
      const lvInfo = LS_LEVELS[ls.level];
      window.COMBAT.addText(`オーラ上昇！【${lvInfo.name}】`, p.x + p.w / 2, p.y - p.h - 26, lvInfo.color, 20, p.z || 0);
      window.COMBAT.addParticles(p.x + p.w / 2, p.y - p.h / 2, lvInfo.color, 18, 5, p.z || 0);
      window.SOUND.playSE('crit');
    } else {
      window.COMBAT.addText('オーラ最大【赤色】', p.x + p.w / 2, p.y - p.h - 26, '#ef4444', 18, p.z || 0);
    }
  }

  DB.registerWeaponType({
    key: 'longsword',
    label: '太刀',
    moveSpeed: 4.8,
    controlsHtml:
      '通常斬り(Ⅰ~Ⅲ): <span class="key">J</span> ｜ ' +
      '気刃斬り(Ⅰ~Ⅲ): <span class="key">K</span> ｜ ' +
      '見切り斬り: <span class="key">L</span> ｜ ' +
      '兜割: <span class="key">P</span> ｜ ' +
      '回避: <span class="key">Shift</span>',

    onInit(p) {
      p.custom.ls = {
        gauge: 0,
        level: 0,
        normalStep: 0,
        spiritStep: 0,
        comboResetTimer: 0,
        foresightEvaded: false,
        foresightLeveled: false,
        helmPhase: 'none',
        helmTicksLeft: 0,
        helmTickTimer: 0
      };
    },

    onAction(p, code) {
      const ls = p.custom.ls;
      const canAct = ['idle', 'run', 'jump', 'ls_recover'].includes(p.state);

      if (code === 'KeyJ' && canAct) {
        const step = ls.normalStep;
        ls.normalStep = (step + 1) % 3;
        ls.spiritStep = 0;
        ls.comboResetTimer = 55;

        p.state = 'ls_normal';
        p.stateTimer = step === 2 ? 20 : 15;
        p.vx = p.facing * (step === 2 ? 4.2 : 2.8);
        p.attackHitbox = {
          swingId: window.COMBAT.nextSwingId(),
          x: p.facing === 1 ? p.x + p.w - 4 : p.x - 95,
          y: p.y,
          z: p.z,
          w: 98,
          h: p.h + 16,
          d: 68,
          mv: [24, 30, 42][step],
          stagger: [20, 25, 35][step],
          tag: 'normal',
          stepIndex: step
        };
        window.SOUND.playSE(step === 2 ? 'slash_heavy' : 'slash');
        return true;
      }

      if (code === 'KeyK' && canAct) {
        const step = ls.spiritStep;
        const cost = [20, 25, 30][step];
        if (ls.gauge < cost) {
          window.COMBAT.addText('練気不足！', p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
          return true;
        }
        ls.gauge = Math.max(0, ls.gauge - cost);
        ls.spiritStep = (step + 1) % 3;
        ls.normalStep = 0;
        ls.comboResetTimer = 60;

        p.state = 'ls_spirit';
        p.stateTimer = step === 2 ? 24 : 17;
        p.vx = p.facing * (step === 2 ? 5.5 : 3.6);
        p.attackHitbox = {
          swingId: window.COMBAT.nextSwingId(),
          x: p.facing === 1 ? p.x + p.w - 4 : p.x - 110,
          y: p.y,
          z: p.z,
          w: 114,
          h: p.h + 18,
          d: 75,
          mv: [34, 44, 62][step],
          stagger: [30, 40, 55][step],
          tag: 'spirit',
          stepIndex: step
        };
        window.SOUND.playSE('slash_heavy');
        return true;
      }

      if (code === 'KeyL' && canAct) {
        if (ls.gauge < 1) {
          window.COMBAT.addText('練気ゲージが必要！', p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
          return true;
        }
        ls.foresightEvaded = false;
        ls.foresightLeveled = false;
        ls.normalStep = 0;
        ls.spiritStep = 0;

        p.state = 'ls_foresight';
        p.stateTimer = 60;
        p.invulnTimer = 48;
        p.vx = -p.facing * 2.2;
        p.attackHitbox = null;
        window.SOUND.playSE('dodge');
        window.COMBAT.addText('見切り構え！', p.x + p.w / 2, p.y - p.h - 18, '#38bdf8', 17, p.z || 0);
        return true;
      }

      if (code === 'KeyP' && canAct) {
        if (ls.level <= 0) {
          window.COMBAT.addText('刀の色（白以上）が必要！', p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
          return true;
        }
        ls.level--;
        ls.normalStep = 0;
        ls.spiritStep = 0;
        ls.helmPhase = 'rise';
        ls.helmTicksLeft = 0;
        ls.helmTickTimer = 0;

        p.state = 'ls_helmbreaker';
        p.stateTimer = 60;
        p.invulnTimer = 24;
        p.vy = -15.5;
        p.vx = p.facing * 4.8;
        p.attackHitbox = null;
        window.SOUND.playSE('dodge');
        window.COMBAT.addText('気刃兜割！', p.x + p.w / 2, p.y - p.h - 24, '#facc15', 22, p.z || 0);
        return true;
      }

      return false;
    },

    onInvulnDodge(p, monster) {
      const ls = p.custom.ls;
      if (!ls) return;
      if (p.state === 'ls_foresight' && p.stateTimer > 16 && !ls.foresightEvaded) {
        ls.foresightEvaded = true;
        window.SOUND.playSE('crit');
        window.RENDERER.addShake(4);
        window.COMBAT.addText('★ 見切り成立！！ ★', p.x + p.w / 2, p.y - p.h - 26, '#38bdf8', 21, p.z || 0);
        window.COMBAT.addParticles(p.x + p.w / 2, p.y - p.h / 2, '#38bdf8', 22, 6.0, p.z || 0);
        window.COMBAT.addParticles(p.x + p.w / 2, p.y - p.h / 2, '#e0f2fe', 14, 4.0, p.z || 0);
      }
    },

    onUpdate(p, ctx) {
      const ls = p.custom.ls;
      if (ls.comboResetTimer > 0) {
        ls.comboResetTimer--;
        if (ls.comboResetTimer <= 0) {
          ls.normalStep = 0;
          ls.spiritStep = 0;
        }
      }

      if (p.state === 'ls_normal' || p.state === 'ls_spirit') {
        p.vx *= 0.84;
        p.vz *= 0.84;
        p.stateTimer--;
        if (p.stateTimer <= 6) p.attackHitbox = null;
        if (p.stateTimer <= 0) {
          p.state = 'ls_recover';
          p.stateTimer = 10;
        }
        return true;
      }

      if (p.state === 'ls_foresight') {
        p.stateTimer--;
        if (p.stateTimer > 14) {
          p.vx = -p.facing * 1.45;
          p.vz *= 0.85;
        } else if (p.stateTimer === 14) {
          p.vx = p.facing * 9.5;
          window.SOUND.playSE('slash_heavy');
          p.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: p.facing === 1 ? p.x + p.w - 6 : p.x - 130,
            y: p.y,
            z: p.z,
            w: 136,
            h: p.h + 22,
            d: 80,
            mv: ls.foresightEvaded ? 58 : 32,
            stagger: ls.foresightEvaded ? 50 : 20,
            tag: 'foresight'
          };
        } else {
          p.vx *= 0.82;
          if (p.stateTimer <= 4) p.attackHitbox = null;
        }

        if (p.stateTimer <= 0) {
          p.attackHitbox = null;
          if (!ls.foresightLeveled) {
            ls.gauge = 0;
            window.COMBAT.addText(
              ls.foresightEvaded ? '切り返し空振り…練気全消費' : '見切り不成立…練気全消費',
              p.x + p.w / 2,
              p.y - p.h - 16,
              '#94a3b8',
              15,
              p.z || 0
            );
          }
          p.state = 'idle';
        }
        return true;
      }

      if (p.state === 'ls_helmbreaker') {
        if (ls.helmPhase === 'rise') {
          p.vx *= 0.94;
          if (p.vy >= -1.0) {
            ls.helmPhase = 'fall';
            p.vy = 18.0;
            p.vx = p.facing * 3.5;
            window.SOUND.playSE('slash_heavy');
            p.attackHitbox = {
              swingId: window.COMBAT.nextSwingId(),
              x: p.facing === 1 ? p.x + p.w - 10 : p.x - 105,
              y: p.y,
              z: p.z,
              w: 115,
              h: p.h + 30,
              d: 80,
              mv: 32,
              stagger: 30,
              tag: 'helm_drop'
            };
          }
        } else if (ls.helmPhase === 'fall') {
          if (p.y >= ctx.GROUND_Y - 2) {
            p.vx = 0;
            p.attackHitbox = null;
            ls.helmPhase = 'burst';
            ls.helmTicksLeft = 6;
            ls.helmTickTimer = 1;
            window.RENDERER.addShake(9);
          }
        } else if (ls.helmPhase === 'burst') {
          p.vx = 0;
          ls.helmTickTimer--;
          if (ls.helmTickTimer <= 0 && ls.helmTicksLeft > 0) {
            ls.helmTicksLeft--;
            ls.helmTickTimer = 4;
            p.attackHitbox = {
              swingId: window.COMBAT.nextSwingId(),
              x: p.facing === 1 ? p.x + p.w - 10 : p.x - 115,
              y: p.y,
              z: p.z,
              w: 125,
              h: p.h + 30,
              d: 85,
              mv: 28,
              stagger: 22,
              tag: 'helm_burst'
            };
            window.SOUND.playSE('slash');
          } else if (ls.helmTicksLeft <= 0 && ls.helmTickTimer <= 0) {
            p.attackHitbox = null;
            p.state = 'idle';
            ls.helmPhase = 'none';
          }
        }
        return true;
      }

      if (p.state === 'ls_recover') {
        p.vx *= 0.75;
        p.vz *= 0.75;
        p.stateTimer--;
        if (p.stateTimer <= 0) p.state = 'idle';
        return false;
      }

      return false;
    },

    onHitMonster(p, monster, hitbox) {
      const ls = p.custom.ls;
      const lvInfo = LS_LEVELS[ls.level] || LS_LEVELS[0];

      if (hitbox.tag === 'normal') {
        const gain = [10, 15, 20][hitbox.stepIndex] || 10;
        ls.gauge = Math.min(100, ls.gauge + gain);
      }
      if (hitbox.tag === 'spirit' && hitbox.stepIndex === 2) {
        advanceSpiritLevel(p);
      }
      if (hitbox.tag === 'foresight' && ls.foresightEvaded && !ls.foresightLeveled) {
        ls.foresightLeveled = true;
        ls.gauge = Math.min(100, ls.gauge + 35);
        advanceSpiritLevel(p);
      }

      return {
        mult: lvInfo.mult,
        textCol: ls.level > 0 ? lvInfo.color : '#ffd700'
      };
    },

    onDrawWeapon(p, group) {
      const ls = p.custom.ls;
      const sword = group && group.getObjectByName && group.getObjectByName('weaponMesh');
      if (sword && sword.material && ls) {
        const lvInfo = LS_LEVELS[ls.level] || LS_LEVELS[0];
        sword.material.color.setHex(lvInfo.bladeHex);
        sword.material.emissive.setHex(lvInfo.emissiveHex);
        sword.scale.set(1.25, 1.0, 1.0);
        const isAtk = p.attackHitbox !== null || ['ls_normal', 'ls_spirit', 'ls_foresight', 'ls_helmbreaker'].includes(p.state);
        sword.rotation.z = isAtk ? -0.45 : 0.75;
        sword.rotation.y = isAtk ? -0.65 : 0;
      }
    },

    getHudGauges(p) {
      const ls = p.custom.ls || { gauge: 0, level: 0 };
      const lvInfo = LS_LEVELS[ls.level] || LS_LEVELS[0];
      return [
        { value: ls.gauge, max: 100, color: '#ef4444' },
        { value: ls.level === 0 ? 100 : ls.level * 33.4, max: 100, color: lvInfo.color }
      ];
    }
  });

  // =========================================================================
  // カメラ視点基準の移動・向き変換ヘルパー（全武器種・傀儡共通）
  // =========================================================================
  function getCameraRelativeVec(mx, mz) {
    const len = Math.hypot(mx, mz);
    if (len < 0.001) return { vx: 0, vz: 0, facing: null, yaw: 0, active: false };
    const nx = mx / len;
    const nz = mz / len;

    // RENDERERのカメラ水平角度を取得（未定義時は0＝正面奥向き）
    const r = window.RENDERER || {};
    const camYaw = (typeof r.cameraYaw === 'number') ? r.cameraYaw
      : (typeof r.cameraAngle === 'number') ? r.cameraAngle
      : (r.cameraOrbit && typeof r.cameraOrbit.theta === 'number') ? r.cameraOrbit.theta
      : 0;

    // カメラが向いている方向を「W（前）」としてワールドの(vx, vz)に変換
    const cos = Math.cos(camYaw);
    const sin = Math.sin(camYaw);
    const vx = nx * cos - nz * sin;
    const vz = nx * sin + nz * cos;
    const yaw = Math.atan2(-vz, vx);

    return {
      vx,
      vz,
      facing: Math.abs(vx) > 0.05 ? (vx > 0 ? 1 : -1) : null,
      yaw,
      active: true
    };
  }

  // =========================================================================
  // 2. 傀儡 (puppet)
  // =========================================================================
  function getDollSpec(p) {
    const wpn = window.GAME_DB.weapons.find(w => w.id === p.weaponId);
    const d = (wpn && wpn.puppetSpec) || {};
    return {
      maxHp: d.maxHp || 300,
      defense: d.defense || 20,
      attack: d.attack || 120,
      element: d.element || 'none',
      elementValue: d.elementValue || 0,
      ultimateName: d.ultimateName || '傀儡秘奥義・蒼穹殲滅砲',
      ultimateDesc: d.ultimateDesc || '特大威力の多段レーザーを発射',
      onUltimate: d.onUltimate || null
    };
  }

  function updatePuppetControlsGuide(p) {
    if (window.NET && p.id !== window.NET.localId) return;
    const guideEl = document.getElementById('weapon-controls-guide');
    if (!guideEl) return;
    const pup = p.custom.pup;
    const spec = getDollSpec(p);
    if (pup.controllingDoll) {
      guideEl.innerHTML =
        `【傀儡操作中】蒼穹光線(Ⅰ~Ⅲ): <span class="key">J</span> ｜ ` +
        `戦禍の唄: <span class="key">K</span> ｜ ` +
        `${spec.ultimateName}: <span class="key">L</span> ｜ ` +
        `本体へ戻る: <span class="key">P</span>`;
    } else {
      guideEl.innerHTML =
        `【本体操作中】強化ガード(長押し): <span class="key">J</span> ｜ ` +
        `傀儡へ操作切替: <span class="key">P</span> ｜ ` +
        `移動: <span class="key">WASD</span> ｜ 回避: <span class="key">Shift</span>`;
    }
  }

  DB.registerWeaponType({
    key: 'puppet',
    label: '傀儡',
    moveSpeed: 4.7,
    controlsHtml: '【本体操作中】強化ガード(長押し): <span class="key">J</span> ｜ 傀儡へ操作切替: <span class="key">P</span>',

    onInit(p) {
      const spec = getDollSpec(p);
      p.custom.pup = {
        controllingDoll: false,
        resonance: 0,
        beamStep: 0,
        comboResetTimer: 0,
        songCooldown: 0,
        ultCooldown: 0,
        doll: {
          x: p.x - 45,
          y: p.y,
          z: (p.z || 0) - 35,
          w: 28,
          h: 52,
          d: 28,
          vx: 0,
          vy: 0,
          vz: 0,
          facing: 1,
          yaw: 0,
          hp: spec.maxHp,
          maxHp: spec.maxHp,
          defense: spec.defense,
          attack: spec.attack,
          element: spec.element,
          elementValue: spec.elementValue,
          downTimer: 0,
          invulnTimer: 0,
          state: 'idle',
          stateTimer: 0,
          beamVisualTimer: 0,
          beamLength: 260,
          beamColor: '#38bdf8'
        }
      };
      setTimeout(() => updatePuppetControlsGuide(p), 0);
    },

    onAction(p, code, ctx) {
      const pup = p.custom.pup;
      const doll = pup.doll;
      const spec = getDollSpec(p);

      if (code === 'KeyP') {
        if (doll.downTimer > 0) {
          const sec = Math.ceil(doll.downTimer / 60);
          window.COMBAT.addText(`傀儡修復中…あと${sec}秒`, p.x + p.w / 2, p.y - p.h - 18, '#94a3b8', 16, p.z || 0);
          return true;
        }
        pup.controllingDoll = !pup.controllingDoll;
        p.isGuarding = false;
        p.attackHitbox = null;
        window.SOUND.playSE('ui');
        const targetEnt = pup.controllingDoll ? doll : p;
        window.COMBAT.addText(
          pup.controllingDoll ? '【傀儡操作】リンク接続！' : '【本体操作】へ帰還！',
          targetEnt.x + targetEnt.w / 2,
          targetEnt.y - targetEnt.h - 22,
          '#38bdf8',
          18,
          targetEnt.z || 0
        );
        updatePuppetControlsGuide(p);
        return true;
      }

      if (pup.controllingDoll && doll.downTimer <= 0) {
        const canDollAct = ['idle', 'run', 'jump'].includes(doll.state);

        if (code === 'KeyJ' && canDollAct) {
          const step = pup.beamStep;
          pup.beamStep = (step + 1) % 3;
          pup.comboResetTimer = 65;

          const dirX = Math.cos(doll.yaw || (doll.facing === 1 ? 0 : Math.PI));
          const dirZ = -Math.sin(doll.yaw || (doll.facing === 1 ? 0 : Math.PI));

          doll.state = 'doll_beam';
          doll.stateTimer = step === 2 ? 22 : 16;
          doll.vx = -dirX * (step === 2 ? 3.5 : 1.5);
          doll.vz = -dirZ * (step === 2 ? 3.5 : 1.5);
          doll.beamVisualTimer = 14;
          doll.beamLength = [260, 310, 380][step];
          doll.beamColor = step === 2 ? '#7dd3fc' : '#38bdf8';

          // 向いている方向（360度）へビーム判定を展開
          const beamLen = doll.beamLength;
          const cx = doll.x + doll.w / 2 + dirX * (beamLen * 0.5);
          const cz = (doll.z || 0) + dirZ * (beamLen * 0.5);
          const spanX = Math.max(95, Math.abs(dirX) * beamLen + 45);
          const spanZ = Math.max(95, Math.abs(dirZ) * beamLen + 45);

          p.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: cx - spanX / 2,
            y: doll.y + 10,
            z: cz,
            w: spanX,
            h: 85,
            d: spanZ,
            mv: [26, 36, 52][step],
            stagger: [18, 25, 38][step],
            tag: 'doll_beam',
            stepIndex: step,
            useDollStats: true
          };
          window.SOUND.playSE(step === 2 ? 'slash_heavy' : 'slash');
          window.COMBAT.addText(['蒼穹光線・Ⅰ', '蒼穹光線・Ⅱ', '蒼穹光線・Ⅲ'][step], doll.x + doll.w / 2, doll.y - doll.h - 16, '#38bdf8', 15, doll.z || 0);
          return true;
        }

        if (code === 'KeyK' && canDollAct) {
          if (pup.songCooldown > 0) {
            const sec = Math.ceil(pup.songCooldown / 60);
            window.COMBAT.addText(`戦禍の唄 CTあと${sec}秒`, doll.x + doll.w / 2, doll.y - doll.h - 18, '#94a3b8', 15, doll.z || 0);
            return true;
          }

          pup.songCooldown = 30 * 60;
          doll.state = 'doll_sing';
          doll.stateTimer = 24;
          window.SOUND.playSE('crit');

          const roll = Math.floor(Math.random() * 3);
          const steps50 = Math.floor(doll.attack / 50);

          if (roll === 0) {
            const bonusAtk = steps50 * 3;
            for (const ally of ctx.players) {
              if (ally.hp <= 0) continue;
              ally.statuses.puppetAtkUp = { timer: 30 * 60, value: bonusAtk };
              window.COMBAT.addText(`戦禍の唄【攻撃力+${bonusAtk}】`, ally.x + ally.w / 2, ally.y - ally.h - 24, '#f97316', 19, ally.z || 0);
            }
          } else if (roll === 1) {
            const bonusDef = steps50 * 3;
            for (const ally of ctx.players) {
              if (ally.hp <= 0) continue;
              ally.statuses.puppetDefUp = { timer: 30 * 60, value: bonusDef };
              window.COMBAT.addText(`戦禍の唄【防御力+${bonusDef}】`, ally.x + ally.w / 2, ally.y - ally.h - 24, '#38bdf8', 19, ally.z || 0);
            }
          } else {
            const pct = Math.min(80, Math.max(30, 30 + Math.max(0, steps50 - 1) * 5));
            for (const ally of ctx.players) {
              if (ally.hp <= 0) continue;
              const healAmt = Math.round(ally.maxHp * (pct / 100));
              ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
              window.COMBAT.addText(`戦禍の唄【HP+${healAmt} (${pct}%)】`, ally.x + ally.w / 2, ally.y - ally.h - 24, '#22c55e', 19, ally.z || 0);
              window.COMBAT.addParticles(ally.x + ally.w / 2, ally.y - ally.h / 2, '#22c55e', 16, 4, ally.z || 0);
            }
          }
          window.COMBAT.addParticles(doll.x + doll.w / 2, doll.y - doll.h / 2, '#fde047', 22, 5, doll.z || 0);
          return true;
        }

        if (code === 'KeyL' && canDollAct) {
          if (pup.resonance < 100) {
            window.COMBAT.addText('共鳴ゲージ100が必要！', doll.x + doll.w / 2, doll.y - doll.h - 18, '#94a3b8', 15, doll.z || 0);
            return true;
          }
          if (pup.ultCooldown > 0) {
            const sec = Math.ceil(pup.ultCooldown / 60);
            window.COMBAT.addText(`必殺技 CTあと${sec}秒`, doll.x + doll.w / 2, doll.y - doll.h - 18, '#94a3b8', 15, doll.z || 0);
            return true;
          }

          pup.resonance = 0;
          pup.ultCooldown = 30 * 60;
          doll.state = 'doll_ult';
          doll.stateTimer = 36;
          doll.invulnTimer = 36;
          doll.beamVisualTimer = 30;
          doll.beamLength = 460;
          doll.beamColor = '#facc15';
          window.SOUND.playSE('crit');
          window.RENDERER.addShake(10);
          window.COMBAT.addText(`必殺技【${spec.ultimateName}】！`, doll.x + doll.w / 2, doll.y - doll.h - 28, '#facc15', 22, doll.z || 0);

          if (typeof spec.onUltimate === 'function') {
            spec.onUltimate(p, doll, ctx);
          } else {
            const dirX = Math.cos(doll.yaw || (doll.facing === 1 ? 0 : Math.PI));
            const dirZ = -Math.sin(doll.yaw || (doll.facing === 1 ? 0 : Math.PI));
            const beamLen = 460;
            const cx = doll.x + doll.w / 2 + dirX * (beamLen * 0.5);
            const cz = (doll.z || 0) + dirZ * (beamLen * 0.5);
            const spanX = Math.max(120, Math.abs(dirX) * beamLen + 60);
            const spanZ = Math.max(120, Math.abs(dirZ) * beamLen + 60);

            p.attackHitbox = {
              swingId: window.COMBAT.nextSwingId(),
              x: cx - spanX / 2,
              y: doll.y + 15,
              z: cz,
              w: spanX,
              h: 115,
              d: spanZ,
              mv: 145,
              stagger: 90,
              tag: 'doll_ult',
              useDollStats: true
            };
          }
          return true;
        }
      }

      return false;
    },

    onUpdate(p, ctx) {
      const pup = p.custom.pup;
      const doll = pup.doll;
      const keys = ctx.keys;

      if (pup.songCooldown > 0) pup.songCooldown--;
      if (pup.ultCooldown > 0) pup.ultCooldown--;
      if (doll.invulnTimer > 0) doll.invulnTimer--;
      if (doll.beamVisualTimer > 0) doll.beamVisualTimer--;
      if (pup.comboResetTimer > 0) {
        pup.comboResetTimer--;
        if (pup.comboResetTimer <= 0) pup.beamStep = 0;
      }

      if (doll.downTimer > 0) {
        doll.downTimer--;
        if (pup.controllingDoll) {
          pup.controllingDoll = false;
          updatePuppetControlsGuide(p);
        }
        if (doll.downTimer === 0) {
          doll.hp = doll.maxHp;
          doll.x = p.x - 40;
          doll.y = p.y;
          doll.z = p.z || 0;
          doll.state = 'idle';
          window.SOUND.playSE('crit');
          window.COMBAT.addText('傀儡 修復完了！再稼働！', p.x + p.w / 2, p.y - p.h - 24, '#38bdf8', 20, p.z || 0);
        }
      }

      if (doll.downTimer <= 0) {
        if (pup.controllingDoll) {
          if (['idle', 'run', 'jump'].includes(doll.state)) {
            let mx = 0, mz = 0;
            if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
            if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
            if (keys['KeyW'] || keys['ArrowUp']) mz -= 1;
            if (keys['KeyS'] || keys['ArrowDown']) mz += 1;
            const speed = 5.4;

            // ★ プレイヤーと同じカメラ視点基準で移動方向と向きを計算！
            const camDir = getCameraRelativeVec(mx, mz);
            if (camDir.active) {
              if (camDir.facing !== null) doll.facing = camDir.facing;
              doll.yaw = camDir.yaw;
              doll.vx = camDir.vx * speed;
              doll.vz = camDir.vz * speed;
              if (doll.y >= ctx.GROUND_Y) doll.state = 'run';
            } else {
              doll.vx *= 0.72;
              doll.vz *= 0.72;
              if (doll.y >= ctx.GROUND_Y) doll.state = 'idle';
            }
            if (keys['Space'] && doll.y >= ctx.GROUND_Y) {
              doll.vy = -13.0;
              doll.state = 'jump';
            }
          } else {
            doll.vx *= 0.85;
            doll.vz *= 0.85;
            doll.stateTimer--;
            if (doll.stateTimer <= 5) p.attackHitbox = null;
            if (doll.stateTimer <= 0) {
              doll.state = 'idle';
              p.attackHitbox = null;
            }
          }
        } else {
          const targetX = p.x - p.facing * 48;
          const targetZ = (p.z || 0) - 28;
          doll.vx = (targetX - doll.x) * 0.1;
          doll.vz = (targetZ - doll.z) * 0.1;
          doll.facing = p.facing;
          doll.yaw = p.facing === 1 ? 0 : Math.PI;
          doll.state = 'idle';
        }

        doll.vy += ctx.GRAVITY;
        doll.x = Math.max(20, Math.min(ctx.WORLD_WIDTH - doll.w - 20, doll.x + doll.vx));
        doll.z = Math.max(-260, Math.min(260, (doll.z || 0) + (doll.vz || 0)));
        doll.y += doll.vy;
        if (doll.y >= ctx.GROUND_Y) {
          doll.y = ctx.GROUND_Y;
          doll.vy = 0;
        }
      }

      if (pup.controllingDoll) {
        p.vx *= 0.7;
        p.vz *= 0.7;
        p.isGuarding = false;
        p.state = 'idle';
        return true;
      } else {
        if (keys['KeyJ'] && p.stamina > 1 && ['idle', 'run', 'guard'].includes(p.state)) {
          p.isGuarding = true;
          p.guardReduction = 0.5;
          p.state = 'guard';
          p.vx *= 0.65;
          p.vz *= 0.65;
          p.stamina = Math.max(0, p.stamina - 0.35);
          if (p.stamina <= 0) {
            p.isGuarding = false;
            p.state = 'idle';
          }
          return true;
        } else {
          p.isGuarding = false;
          if (p.state === 'guard') p.state = 'idle';
        }
      }

      return false;
    },

    onHitMonster(p, monster, hitbox) {
      const pup = p.custom.pup;
      if (hitbox.tag === 'doll_beam') {
        const gain = [10, 15, 20][hitbox.stepIndex] || 10;
        pup.resonance = Math.min(100, pup.resonance + gain);
      }
      return {
        textCol: hitbox.tag === 'doll_ult' ? '#facc15' : '#38bdf8'
      };
    },

    onDrawWeapon(p, group, renderer) {
      const sword = group && group.getObjectByName && group.getObjectByName('weaponMesh');
      if (sword) {
        sword.scale.set(0.35, 2.2, 2.2);
        sword.position.set(0.7, 1.2, 0.3);
        sword.material.color.setHex(p.isGuarding ? 0x38bdf8 : 0xa855f7);
        sword.material.emissive.setHex(p.isGuarding ? 0x0284c7 : 0x581c87);
      }

      const pup = p.custom.pup;
      if (!pup || !renderer || !renderer.scene) return;
      const doll = pup.doll;
      const dollKey = 'puppet_doll_' + p.id;
      let dGroup = renderer.entityMeshes.get(dollKey);

      if (!dGroup) {
        dGroup = new THREE.Group();

        const bGeo = new THREE.CylinderGeometry(0.42, 0.32, 1.4, 10);
        const bMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.4 });
        const bMesh = new THREE.Mesh(bGeo, bMat);
        bMesh.position.y = 0.9;
        bMesh.castShadow = true;
        bMesh.name = 'dollBody';
        dGroup.add(bMesh);

        const hGeo = new THREE.SphereGeometry(0.4, 12, 12);
        const hMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 });
        const hMesh = new THREE.Mesh(hGeo, hMat);
        hMesh.position.y = 1.95;
        hMesh.castShadow = true;
        dGroup.add(hMesh);

        const bitGeo = new THREE.OctahedronGeometry(0.26);
        const bitMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7 });
        const bitL = new THREE.Mesh(bitGeo, bitMat);
        bitL.position.set(0.2, 1.5, -0.65);
        dGroup.add(bitL);
        const bitR = new THREE.Mesh(bitGeo, bitMat);
        bitR.position.set(0.2, 1.5, 0.65);
        dGroup.add(bitR);

        const beamGeo = new THREE.CylinderGeometry(0.22, 0.22, 1, 10);
        beamGeo.rotateZ(Math.PI / 2);
        const beamMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
        const beamMesh = new THREE.Mesh(beamGeo, beamMat);
        beamMesh.name = 'dollBeam';
        beamMesh.visible = false;
        dGroup.add(beamMesh);

        renderer.scene.add(dGroup);
        renderer.entityMeshes.set(dollKey, dGroup);
      }

      const dPos = renderer.toWorldPos(doll.x + doll.w / 2, doll.y, doll.z || 0);
      dGroup.position.copy(dPos);
      if (doll.downTimer > 0) {
        dGroup.rotation.z = Math.PI / 2;
        dGroup.position.y = 0.3;
      } else {
        dGroup.rotation.z = 0;
        dGroup.position.y += Math.sin(Date.now() * 0.008) * 0.12;
      }
      // 360度の進行方向に人形モデルとビームを回転させる
      dGroup.rotation.y = (typeof doll.yaw === 'number') ? doll.yaw : (doll.facing === 1 ? 0 : Math.PI);

      const beamMesh = dGroup.getObjectByName('dollBeam');
      if (beamMesh) {
        if (doll.beamVisualTimer > 0 && doll.downTimer <= 0) {
          beamMesh.visible = true;
          const worldLen = doll.beamLength * 0.045;
          const thickness = doll.state === 'doll_ult' ? 2.6 : 1.0;
          beamMesh.scale.set(worldLen, thickness, thickness);
          beamMesh.position.set(worldLen / 2 + 0.6, 1.3, 0);
          beamMesh.material.color.set(doll.beamColor);
        } else {
          beamMesh.visible = false;
        }
      }

      if (renderer.ctx) {
        const scr = renderer.worldToScreen(doll.x + doll.w / 2, doll.y - doll.h - 14, doll.z || 0);
        renderer.ctx.font = 'bold 12px sans-serif';
        renderer.ctx.textAlign = 'center';
        if (doll.downTimer > 0) {
          renderer.ctx.fillStyle = '#94a3b8';
          renderer.ctx.fillText(`傀儡 [修復中 ${Math.ceil(doll.downTimer / 60)}s]`, scr.x, scr.y);
        } else {
          renderer.ctx.fillStyle = pup.controllingDoll ? '#38bdf8' : '#fcd34d';
          renderer.ctx.fillText(`傀儡 (${doll.hp}/${doll.maxHp})`, scr.x, scr.y);
        }
        renderer.ctx.textAlign = 'left';
      }
    },

    getHudGauges(p) {
      const pup = p.custom.pup;
      if (!pup) return [];
      const doll = pup.doll;
      return [
        { value: doll.downTimer > 0 ? 0 : doll.hp, max: doll.maxHp, color: doll.hp < doll.maxHp * 0.3 ? '#ef4444' : '#34d399' },
        { value: pup.resonance, max: 100, color: '#38bdf8' }
      ];
    }
  });

  // =========================================================================
  // 3. ランス (lance)
  // =========================================================================
  function triggerLanceFinishThrust(p) {
    const lnc = p.custom.lnc;
    p.state = 'lance_finish';
    p.stateTimer = 22;
    p.vx = p.facing * 6.5;
    lnc.dashTickTimer = 0;
    p.attackHitbox = {
      swingId: window.COMBAT.nextSwingId(),
      x: p.facing === 1 ? p.x + p.w - 4 : p.x - 135,
      y: p.y,
      z: p.z,
      w: 140,
      h: p.h + 12,
      d: 65,
      mv: 64,
      stagger: 35,
      tag: 'lance_finish'
    };
    window.SOUND.playSE('slash_heavy');
    window.COMBAT.addText('フィニッシュ突き！', p.x + p.w / 2, p.y - p.h - 18, '#facc15', 18, p.z || 0);
  }

  DB.registerWeaponType({
    key: 'lance',
    label: 'ランス',
    moveSpeed: 3.9,
    controlsHtml:
      '3段突き(Ⅰ~Ⅲ): <span class="key">J</span> ｜ ' +
      'ジャストガード: <span class="key">K</span> ｜ ' +
      '突進 / フィニッシュ: <span class="key">L</span> ｜ ' +
      'パワーガード(長押し): <span class="key">P</span>',

    onInit(p) {
      p.custom.lnc = {
        thrustStep: 0,      // 0:Ⅰ, 1:Ⅱ, 2:Ⅲ
        comboResetTimer: 0,
        justGuardWindow: 0, // ジャストガード受付フレーム
        guardMode: 'none',  // 'none' | 'just' | 'power'
        dashTickTimer: 0
      };
    },

    onAction(p, code) {
      const lnc = p.custom.lnc;
      const canAct = ['idle', 'run', 'jump', 'lance_recover'].includes(p.state);

      // --- 突進中のフィニッシュ突き (L または J) ---
      if (p.state === 'lance_dash' && (code === 'KeyL' || code === 'KeyJ')) {
        triggerLanceFinishThrust(p);
        return true;
      }

      // --- Jキー: 3段突き (Ⅰ → Ⅱ → Ⅲ / 怯み値なし) ---
      if (code === 'KeyJ' && canAct) {
        const step = lnc.thrustStep;
        lnc.thrustStep = (step + 1) % 3;
        lnc.comboResetTimer = 55;

        p.state = 'lance_thrust';
        p.stateTimer = step === 2 ? 20 : 14;
        p.vx = p.facing * (step === 2 ? 3.8 : 2.2);
        p.attackHitbox = {
          swingId: window.COMBAT.nextSwingId(),
          x: p.facing === 1 ? p.x + p.w - 4 : p.x - 125,
          y: p.y,
          z: p.z,
          w: 130,
          h: p.h + 10,
          d: 60,
          mv: [24, 28, 52][step], // 3発目は高威力
          stagger: 0,              // 怯み値なし
          tag: 'lance_thrust',
          stepIndex: step
        };
        window.SOUND.playSE(step === 2 ? 'slash_heavy' : 'slash');
        return true;
      }

      // --- Kキー: ジャストガード（無効化＋自動反撃 / 失敗時は2秒硬直） ---
      if (code === 'KeyK' && canAct) {
        lnc.thrustStep = 0;
        lnc.guardMode = 'just';
        lnc.justGuardWindow = 18; // 約0.3秒のジャスト受付
        p.state = 'lance_just_guard';
        p.stateTimer = 20;
        p.isGuarding = true;
        p.guardReduction = 0.0; // ジャスガ成功時はダメージ無効化
        p.vx = 0;
        p.vz = 0;
        p.attackHitbox = null;
        window.SOUND.playSE('guard');
        window.COMBAT.addText('ジャストガード構え！', p.x + p.w / 2, p.y - p.h - 16, '#38bdf8', 15, p.z || 0);
        return true;
      }

      // --- Lキー: 人車突進（スタミナ消費・連続ヒット） ---
      if (code === 'KeyL' && canAct) {
        if (p.stamina < 15) {
          window.COMBAT.addText('スタミナ不足！', p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
          return true;
        }
        lnc.thrustStep = 0;
        lnc.dashTickTimer = 1;
        p.state = 'lance_dash';
        p.stateTimer = 180; // 最大3秒突進
        p.attackHitbox = null;
        window.SOUND.playSE('dodge');
        window.COMBAT.addText('突進！', p.x + p.w / 2, p.y - p.h - 18, '#38bdf8', 17, p.z || 0);
        return true;
      }

      // --- Pキー: パワーガード開始（長押しで維持） ---
      if (code === 'KeyP' && canAct) {
        if (p.stamina < 8) {
          window.COMBAT.addText('スタミナ不足！', p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
          return true;
        }
        lnc.thrustStep = 0;
        lnc.guardMode = 'power';
        lnc.justGuardWindow = 16; // パワーガードのジャスガ受付
        p.state = 'lance_power_guard';
        p.isGuarding = true;
        p.guardReduction = 0.10; // ジャスガ時は90%カット（被ダメ10%）
        p.vx = 0;
        p.vz = 0;
        p.attackHitbox = null;
        window.SOUND.playSE('guard');
        return true;
      }

      return false;
    },

    onUpdate(p, ctx) {
      const lnc = p.custom.lnc;
      const keys = ctx.keys;

      if (lnc.comboResetTimer > 0) {
        lnc.comboResetTimer--;
        if (lnc.comboResetTimer <= 0) lnc.thrustStep = 0;
      }
      if (lnc.justGuardWindow > 0) {
        lnc.justGuardWindow--;
      }

      // 3段突き・フィニッシュ突き中
      if (p.state === 'lance_thrust' || p.state === 'lance_finish') {
        p.vx *= 0.82;
        p.vz *= 0.82;
        p.stateTimer--;
        if (p.stateTimer <= 5) p.attackHitbox = null;
        if (p.stateTimer <= 0) {
          p.attackHitbox = null;
          p.state = 'lance_recover';
          p.stateTimer = 8;
        }
        return true;
      }

      // Kキー：ジャストガード構え中
      if (p.state === 'lance_just_guard') {
        p.vx = 0;
        p.vz = 0;
        p.stateTimer--;
        if (p.stateTimer <= 0) {
          // 攻撃を受けずに終わった -> 2秒（120f）硬直！
          p.isGuarding = false;
          lnc.guardMode = 'none';
          p.state = 'lance_stiff';
          p.stateTimer = 120;
          window.COMBAT.addText('ジャスガ失敗…硬直(2秒)', p.x + p.w / 2, p.y - p.h - 18, '#ef4444', 17, p.z || 0);
        }
        return true;
      }

      // Kキー：ジャストガード成功後の自動反撃突き
      if (p.state === 'lance_counter') {
        p.vx *= 0.84;
        p.vz *= 0.84;
        p.stateTimer--;
        if (p.stateTimer <= 5) p.attackHitbox = null;
        if (p.stateTimer <= 0) {
          p.attackHitbox = null;
          p.state = 'idle';
        }
        return true;
      }

      // Kキー失敗後の2秒硬直
      if (p.state === 'lance_stiff') {
        p.vx = 0;
        p.vz = 0;
        p.stateTimer--;
        if (p.stateTimer <= 0) {
          p.state = 'idle';
        }
        return true;
      }

      // Lキー：突進中
      if (p.state === 'lance_dash') {
        p.vx = p.facing * 8.2;
        p.vz *= 0.8;
        p.stamina = Math.max(0, p.stamina - 0.55);
        p.stateTimer--;

        lnc.dashTickTimer--;
        if (lnc.dashTickTimer <= 0) {
          lnc.dashTickTimer = 8; // 8フレームごとに多段ヒット判定
          p.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: p.facing === 1 ? p.x + p.w - 10 : p.x - 105,
            y: p.y,
            z: p.z,
            w: 115,
            h: p.h + 10,
            d: 65,
            mv: 18,
            stagger: 8,
            hitstop: 1,
            tag: 'lance_dash_hit'
          };
          window.SOUND.playSE('slash');
        }

        if (p.stamina <= 0 || p.stateTimer <= 0) {
          triggerLanceFinishThrust(p);
        }
        return true;
      }

      // Pキー：パワーガード長押し中
      if (p.state === 'lance_power_guard') {
        if (!keys['KeyP'] || p.stamina <= 1) {
          p.isGuarding = false;
          lnc.guardMode = 'none';
          p.state = 'idle';
          return false;
        }
        p.isGuarding = true;
        // ジャスト受付時間内なら90%カット(0.10)、それ以降は通常パワーガード65%カット(0.35)
        p.guardReduction = lnc.justGuardWindow > 0 ? 0.10 : 0.35;
        p.vx = 0;
        p.vz = 0;
        p.stamina = Math.max(0, p.stamina - 0.45);
        return true;
      }

      if (p.state === 'lance_recover') {
        p.vx *= 0.75;
        p.vz *= 0.75;
        p.stateTimer--;
        if (p.stateTimer <= 0) p.state = 'idle';
        return false;
      }

      return false;
    },

    // ガード被弾時フック（combat.js から呼び出し）
    onGuardHit(p, monster) {
      const lnc = p.custom.lnc;
      if (!lnc) return false;

      // 1. Kキーのジャストガード成功 -> 無効化＋自動反撃
      if (p.state === 'lance_just_guard' && lnc.justGuardWindow > 0) {
        p.isGuarding = false;
        lnc.guardMode = 'none';
        lnc.justGuardWindow = 0;
        p.invulnTimer = 28;
        p.state = 'lance_counter';
        p.stateTimer = 22;
        p.vx = p.facing * 5.2;

        // 攻めの守勢フック用ステータス付与（スキル実装時に倍率参照可能）
        p.statuses.offensiveGuard = { timer: 12 * 60, active: true };

        p.attackHitbox = {
          swingId: window.COMBAT.nextSwingId(),
          x: p.facing === 1 ? p.x + p.w - 4 : p.x - 135,
          y: p.y,
          z: p.z,
          w: 140,
          h: p.h + 15,
          d: 70,
          mv: 68,
          stagger: 40,
          tag: 'lance_counter'
        };
        window.SOUND.playSE('crit');
        window.RENDERER.addShake(6);
        window.COMBAT.addText('ジャストガード反撃！', p.x + p.w / 2, p.y - p.h - 24, '#38bdf8', 21, p.z || 0);
        window.COMBAT.addParticles(p.x + p.w / 2, p.y - p.h / 2, '#38bdf8', 18, 5, p.z || 0);
        return true; // ダメージ処理をスキップ（完全無効化）
      }

      // 2. Pキーのパワーガード中にジャストタイミング被弾 -> 90%カット（反撃なし）
      if (p.state === 'lance_power_guard' && lnc.justGuardWindow > 0) {
        lnc.justGuardWindow = 0;
        p.statuses.offensiveGuard = { timer: 12 * 60, active: true };
        window.SOUND.playSE('crit');
        window.COMBAT.addText('パワーガード・ジャスト！(90%軽減)', p.x + p.w / 2, p.y - p.h - 24, '#facc15', 18, p.z || 0);
        window.COMBAT.addParticles(p.x + p.w / 2, p.y - p.h / 2, '#facc15', 14, 4, p.z || 0);
        return false; // 90%軽減ダメージ計算へ進む
      }

      return false;
    },

    onDrawWeapon(p, group) {
      const sword = group && group.getObjectByName && group.getObjectByName('weaponMesh');
      if (sword) {
        // 長大なランス（槍）形状に変形
        sword.scale.set(0.95, 1.55, 0.95);
        sword.material.color.setHex(0xe2e8f0);
        sword.material.emissive.setHex(0x1e293b);
        const isThrusting = ['lance_thrust', 'lance_counter', 'lance_dash', 'lance_finish'].includes(p.state);
        sword.rotation.z = isThrusting ? -Math.PI / 2 : -1.1;
        sword.position.set(isThrusting ? 1.55 : 0.95, 1.05, -0.35);
      }

      // 左手に大盾を追加・更新
      if (group) {
        let shield = group.getObjectByName('lanceShieldMesh');
        if (!shield) {
          const sGeo = new THREE.BoxGeometry(0.24, 1.45, 1.05);
          const sMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.3 });
          shield = new THREE.Mesh(sGeo, sMat);
          shield.name = 'lanceShieldMesh';
          shield.castShadow = true;
          group.add(shield);
        }
        const guarding = p.isGuarding || p.state === 'lance_dash';
        shield.position.set(guarding ? 0.72 : 0.35, 1.0, guarding ? 0.0 : 0.58);
        shield.rotation.y = guarding ? 0.0 : 0.4;
        shield.material.emissive.setHex(
          p.state === 'lance_just_guard' ? 0x0284c7 :
          p.state === 'lance_power_guard' ? 0xb45309 : 0x000000
        );
      }
    }
  });
// =========================================================================
  // 4. 穿龍棍 (tonfa)
  // =========================================================================
  DB.registerWeaponType({
    key: 'tonfa',
    label: '穿龍棍',
    moveSpeed: 5.3,
    controlsHtml:
      '連撃(Ⅰ~Ⅲ): <span class="key">J</span> ｜ ' +
      '覇龍化(ON/OFF): <span class="key">K</span> ｜ ' +
      '穿連撃・渦龍: <span class="key">L</span> ｜ ' +
      '龍気穿撃(100): <span class="key">P</span>',

    onInit(p) {
      p.custom.tnf = {
        dragonGauge: 0,      // 龍気ゲージ (0〜100)
        comboStep: 0,        // 地上コンボ段数 (0:Ⅰ, 1:Ⅱ, 2:Ⅲ)
        comboResetTimer: 0,
        airStep: 0,          // 空中シャトルラン段数 (0:Ⅰ, 1:Ⅱ, 2:Ⅲ)
        airCanChain: true,   // 空中でJを出せるか（攻撃ヒットで次段解放、Ⅲ終了or空振りで着地まで封印）
        airHitConfirmed: false,
        haryuka: false,      // 覇龍化状態
        hpDrainTimer: 0,
        flurryTicksLeft: 0,  // 穿連撃・渦龍の残りヒット数
        flurryTickTimer: 0,
        ultBlastTimer: 0,    // 龍気穿撃の大爆発エフェクト用
        ultBlastPos: { x: 0, y: 0, z: 0 }
      };
    },

    onAction(p, code, ctx) {
      const tnf = p.custom.tnf;
      const keys = ctx.keys || {};
      const canAct = ['idle', 'run', 'jump', 'tnf_recover'].includes(p.state);

      // --- Kキー: 覇龍化 ON / OFF 切り替え ---
      if (code === 'KeyK') {
        if (tnf.haryuka) {
          tnf.haryuka = false;
          window.SOUND.playSE('ui');
          window.COMBAT.addText('覇龍化 解除', p.x + p.w / 2, p.y - p.h - 18, '#94a3b8', 16, p.z || 0);
          return true;
        } else if (canAct) {
          if (p.hp <= 30) {
            window.COMBAT.addText('HPが低すぎて覇龍化できない！', p.x + p.w / 2, p.y - p.h - 18, '#ef4444', 15, p.z || 0);
            return true;
          }
          tnf.haryuka = true;
          tnf.hpDrainTimer = 0;
          window.SOUND.playSE('crit');
          window.COMBAT.addText('【覇龍化】解放！攻撃1.5倍！', p.x + p.w / 2, p.y - p.h - 24, '#ef4444', 20, p.z || 0);
          window.COMBAT.addParticles(p.x + p.w / 2, p.y - p.h / 2, '#ef4444', 20, 5, p.z || 0);
          return true;
        }
      }

      // --- Jキー: 地上連撃(Ⅰ~Ⅲ) / 空中シャトルラン連撃(Ⅰ~Ⅲ) ---
      if (code === 'KeyJ' && canAct) {
        const isAir = p.y < ctx.GROUND_Y - 4;

        // 【空中時】シャトルラン連撃（Ⅰ → Ⅱ → Ⅲ）
        if (isAir) {
          if (!tnf.airCanChain || tnf.airStep >= 3) {
            return true; // Ⅲまで出し切った後 or 空振り後は着地までJ不可
          }

          // 入力方向（A/D）があれば反転してシャトルラン往復できる！
          if (keys['KeyA'] || keys['ArrowLeft']) p.facing = -1;
          if (keys['KeyD'] || keys['ArrowRight']) p.facing = 1;

          const step = tnf.airStep;
          tnf.airStep = step + 1;
          tnf.airCanChain = false;     // 一旦ロックし、攻撃が当たったら次段を解放する
          tnf.airHitConfirmed = false;

          p.state = 'tnf_air_dash';
          p.stateTimer = step === 2 ? 20 : 16;
          p.vy = 0;                 // 高度をキープしつつ横へ猛ダッシュ！
          p.vx = p.facing * (step === 2 ? 12.5 : 10.5);
          p.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: p.facing === 1 ? p.x + p.w - 10 : p.x - 95,
            y: p.y + 8,
            z: p.z,
            w: 105,
            h: p.h + 18,
            d: 72,
            mv: [22, 28, 42][step],
            stagger: [12, 16, 25][step],
            stun: step === 2 ? 10 : 0, // Ⅲヒット時に気絶値+10
            tag: 'tnf_air_combo',
            stepIndex: step
          };
          window.SOUND.playSE(step === 2 ? 'slash_heavy' : 'dodge');
          window.COMBAT.addText(['空中穿撃・Ⅰ', '空中穿撃・Ⅱ', '空中穿撃・Ⅲ'][step], p.x + p.w / 2, p.y - p.h - 16, '#38bdf8', 15, p.z || 0);
          return true;
        }

        // 【地上時】通常連撃コンボ（Ⅰ → Ⅱ → Ⅲ）
        const step = tnf.comboStep;
        tnf.comboStep = (step + 1) % 3;
        tnf.comboResetTimer = 55;

        p.state = 'tnf_combo';
        p.stateTimer = step === 2 ? 18 : 13;
        p.vx = p.facing * (step === 2 ? 4.4 : 3.0);
        p.attackHitbox = {
          swingId: window.COMBAT.nextSwingId(),
          x: p.facing === 1 ? p.x + p.w - 6 : p.x - 86,
          y: p.y,
          z: p.z,
          w: 92,
          h: p.h + 12,
          d: 64,
          mv: [20, 26, 38][step],
          stagger: [10, 14, 22][step],
          stun: step === 2 ? 10 : 0, // Ⅲヒット時に気絶値+10
          tag: 'tnf_combo',
          stepIndex: step
        };
        window.SOUND.playSE(step === 2 ? 'slash_heavy' : 'slash');
        return true;
      }

      // --- Lキー: 穿連撃・渦龍 (スタミナ1/4消費・7連続高速突き・1発ごとに気絶値+2) ---
      if (code === 'KeyL' && canAct) {
        const stamCost = Math.ceil(p.maxStamina * 0.25);
        if (p.stamina < stamCost) {
          window.COMBAT.addText('スタミナ不足！(1/4必要)', p.x + p.w / 2, p.y - p.h - 18, '#94a3b8', 15, p.z || 0);
          return true;
        }
        p.stamina = Math.max(0, p.stamina - stamCost);
        tnf.comboStep = 0;
        tnf.flurryTicksLeft = 7;
        tnf.flurryTickTimer = 1;

        p.state = 'tnf_flurry';
        p.stateTimer = 32;
        p.vx = p.facing * 4.5;
        window.SOUND.playSE('dodge');
        window.COMBAT.addText('穿連撃・渦龍！', p.x + p.w / 2, p.y - p.h - 20, '#38bdf8', 18, p.z || 0);
        return true;
      }

      // --- Pキー: 龍気穿撃 (龍気ゲージ100消費・ゼロ距離大爆発・気絶値+65) ---
      if (code === 'KeyP' && canAct) {
        if (tnf.dragonGauge < 100) {
          window.COMBAT.addText('龍気ゲージ100が必要！', p.x + p.w / 2, p.y - p.h - 18, '#94a3b8', 15, p.z || 0);
          return true;
        }
        tnf.dragonGauge = 0;
        tnf.comboStep = 0;
        p.state = 'tnf_ult';
        p.stateTimer = 30;
        p.invulnTimer = 30;
        p.vx = p.facing * 5.5;

        const blastX = p.facing === 1 ? p.x + p.w + 35 : p.x - 35;
        const blastY = p.y - p.h * 0.5;
        const blastZ = p.z || 0;
        tnf.ultBlastTimer = 26;
        tnf.ultBlastPos = { x: blastX, y: blastY, z: blastZ };

        p.attackHitbox = {
          swingId: window.COMBAT.nextSwingId(),
          x: p.facing === 1 ? p.x + p.w - 15 : p.x - 145,
          y: p.y + 10,
          z: blastZ,
          w: 160,
          h: p.h + 40,
          d: 95,
          mv: 155,
          stagger: 85,
          stun: 65, // 一発で気絶値+65
          hitstop: 6,
          tag: 'tnf_ult'
        };

        window.SOUND.playSE('crit');
        window.RENDERER.addShake(13);
        window.COMBAT.addText('龍気穿撃・零距離大爆発！！', p.x + p.w / 2, p.y - p.h - 28, '#f97316', 23, blastZ);
        window.COMBAT.addParticles(blastX, blastY, '#f97316', 32, 7.5, blastZ);
        window.COMBAT.addParticles(blastX, blastY, '#facc15', 24, 5.5, blastZ);
        window.COMBAT.addParticles(blastX, blastY, '#ef4444', 20, 4.0, blastZ);
        return true;
      }

      return false;
    },

    onUpdate(p, ctx) {
      const tnf = p.custom.tnf;

      // 着地したら空中シャトルランの状態を完全リセット
      if (p.y >= ctx.GROUND_Y - 1) {
        tnf.airStep = 0;
        tnf.airCanChain = true;
        tnf.airHitConfirmed = false;
      }

      if (tnf.comboResetTimer > 0) {
        tnf.comboResetTimer--;
        if (tnf.comboResetTimer <= 0) tnf.comboStep = 0;
      }
      if (tnf.ultBlastTimer > 0) {
        tnf.ultBlastTimer--;
      }

      // 覇龍化中のHPスリップ減少＆HP30以下自動解除
      if (tnf.haryuka) {
        tnf.hpDrainTimer++;
        if (tnf.hpDrainTimer >= 18) {
          tnf.hpDrainTimer = 0;
          p.hp = Math.max(1, p.hp - 1);
          if (Math.random() < 0.45) {
            window.COMBAT.addParticles(p.x + p.w / 2, p.y - p.h * 0.5, '#ef4444', 3, 2.2, p.z || 0);
          }
        }
        if (p.hp <= 30) {
          tnf.haryuka = false;
          window.SOUND.playSE('ui');
          window.COMBAT.addText('HP30以下・覇龍化自動解除！', p.x + p.w / 2, p.y - p.h - 22, '#facc15', 17, p.z || 0);
        }
      }

      // 空中シャトルラン突進中（ヒットボックスをプレイヤーと一緒に移動させる！）
      if (p.state === 'tnf_air_dash') {
        p.vx *= 0.92;
        p.vz *= 0.85;
        p.vy = 0; // 突進中はゆっくり落下
        p.stateTimer--;

        if (p.attackHitbox) {
          p.attackHitbox.x = p.facing === 1 ? p.x + p.w - 10 : p.x - 95;
          p.attackHitbox.y = p.y + 8;
          p.attackHitbox.z = p.z;
        }

        // ヒット確認済みなら途中で次のJ入力へ即キャンセル派生できる！
        if (tnf.airHitConfirmed && tnf.airStep < 3 && p.stateTimer <= 10) {
          p.attackHitbox = null;
          p.state = 'jump';
          return false;
        }

        if (p.stateTimer <= 0) {
          p.attackHitbox = null;
          p.state = p.y < ctx.GROUND_Y - 2 ? 'jump' : 'idle';
        }
        return true;
      }

      // Jキー：地上連撃コンボ中
      if (p.state === 'tnf_combo') {
        p.vx *= 0.84;
        p.vz *= 0.84;
        p.stateTimer--;
        if (p.stateTimer <= 4) p.attackHitbox = null;
        if (p.stateTimer <= 0) {
          p.attackHitbox = null;
          p.state = 'tnf_recover';
          p.stateTimer = 7;
        }
        return true;
      }

      // Lキー：穿連撃・渦龍（7連続ヒット処理）
      if (p.state === 'tnf_flurry') {
        p.vx *= 0.72;
        p.vz *= 0.72;
        if (p.y < ctx.GROUND_Y) p.vy = 0;
        p.stateTimer--;
        tnf.flurryTickTimer--;

        if (tnf.flurryTickTimer <= 0 && tnf.flurryTicksLeft > 0) {
          tnf.flurryTicksLeft--;
          tnf.flurryTickTimer = 4;
          p.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: p.facing === 1 ? p.x + p.w - 4 : p.x - 95,
            y: p.y,
            z: p.z,
            w: 100,
            h: p.h + 12,
            d: 68,
            mv: 11,
            stagger: 5,
            stun: 2,
            hitstop: 1,
            tag: 'tnf_flurry'
          };
          window.SOUND.playSE('slash');
        }

        if (tnf.flurryTicksLeft <= 0 && p.stateTimer <= 4) {
          p.attackHitbox = null;
          p.state = 'idle';
        }
        return true;
      }

      // Pキー：龍気穿撃 硬直・余韻
      if (p.state === 'tnf_ult') {
        p.vx *= 0.82;
        p.vz *= 0.82;
        p.stateTimer--;
        if (p.stateTimer <= 14) p.attackHitbox = null;
        if (p.stateTimer <= 0) {
          p.attackHitbox = null;
          p.state = 'idle';
        }
        return true;
      }

      if (p.state === 'tnf_recover') {
        p.vx *= 0.75;
        p.vz *= 0.75;
        p.stateTimer--;
        if (p.stateTimer <= 0) p.state = 'idle';
        return false;
      }

      return false;
    },

    onHitMonster(p, monster, hitbox) {
      const tnf = p.custom.tnf;

      // 地上連撃 or 空中シャトル連撃でのみ龍気ゲージ増加 (+5 / +10 / +15)
      if (hitbox.tag === 'tnf_combo' || hitbox.tag === 'tnf_air_combo') {
        const gain = [5, 10, 15][hitbox.stepIndex] || 5;
        tnf.dragonGauge = Math.min(100, tnf.dragonGauge + gain);
      }

      // 空中シャトルランで攻撃が当たったら、Ⅲ未満なら次の空中J派生を解放＆少し浮き上がる！
      if (hitbox.tag === 'tnf_air_combo') {
        tnf.airHitConfirmed = true;
        if (tnf.airStep < 3) {
          tnf.airCanChain = true;
          p.vy = 0; // ヒット反動でフワッと浮き、次の往復Jに繋げやすくする
        }
      }

      const mult = tnf.haryuka ? 1.5 : 1.0;
      const textCol = hitbox.tag === 'tnf_ult'
        ? '#f97316'
        : (tnf.haryuka ? '#ef4444' : '#38bdf8');

      return { mult, textCol };
    },

    onDrawWeapon(p, group, renderer) {
      const tnf = p.custom.tnf;
      const sword = group && group.getObjectByName && group.getObjectByName('weaponMesh');
      if (sword) {
        sword.scale.set(0.45, 0.72, 0.45);
        sword.position.set(0.65, 1.0, -0.45);
        sword.rotation.set(0, 0, Math.PI / 2);
        sword.material.color.setHex(tnf && tnf.haryuka ? 0xef4444 : 0x38bdf8);
        sword.material.emissive.setHex(tnf && tnf.haryuka ? 0x991b1b : 0x0369a1);
      }

      if (group) {
        let leftTonfa = group.getObjectByName('tonfaLeftMesh');
        if (!leftTonfa) {
          const geo = new THREE.BoxGeometry(0.22, 0.95, 0.22);
          const mat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.5, roughness: 0.3 });
          leftTonfa = new THREE.Mesh(geo, mat);
          leftTonfa.name = 'tonfaLeftMesh';
          group.add(leftTonfa);
        }
        leftTonfa.position.set(0.65, 1.0, 0.45);
        leftTonfa.rotation.set(0, 0, Math.PI / 2);
        leftTonfa.material.color.setHex(tnf && tnf.haryuka ? 0xef4444 : 0x38bdf8);
        leftTonfa.material.emissive.setHex(tnf && tnf.haryuka ? 0x991b1b : 0x0369a1);

        let aura = group.getObjectByName('haryukaAuraMesh');
        if (!aura) {
          const aGeo = new THREE.RingGeometry(0.65, 1.05, 24);
          aGeo.rotateX(-Math.PI / 2);
          const aMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.65 });
          aura = new THREE.Mesh(aGeo, aMat);
          aura.name = 'haryukaAuraMesh';
          aura.position.y = 0.08;
          group.add(aura);
        }
        aura.visible = !!(tnf && tnf.haryuka);
        if (aura.visible) {
          const pulse = 1.0 + Math.sin(Date.now() * 0.015) * 0.14;
          aura.scale.set(pulse, 1, pulse);
        }

        if (renderer && renderer.scene) {
          const blastKey = 'tnf_blast_' + p.id;
          let blastMesh = renderer.entityMeshes.get(blastKey);
          if (tnf && tnf.ultBlastTimer > 0) {
            if (!blastMesh) {
              const bGeo = new THREE.SphereGeometry(1.0, 18, 18);
              const bMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78 });
              blastMesh = new THREE.Mesh(bGeo, bMat);
              renderer.scene.add(blastMesh);
              renderer.entityMeshes.set(blastKey, blastMesh);
            }
            const bPos = renderer.toWorldPos(tnf.ultBlastPos.x, tnf.ultBlastPos.y, tnf.ultBlastPos.z);
            blastMesh.position.copy(bPos);
            const prog = 1 - (tnf.ultBlastTimer / 26);
            const s = 0.8 + prog * 3.4;
            blastMesh.scale.set(s, s, s);
            blastMesh.material.opacity = Math.max(0, 0.85 * (1 - prog));
            blastMesh.visible = true;
          } else if (blastMesh) {
            blastMesh.visible = false;
          }
        }
      }
    },

    getHudGauges(p) {
      const tnf = p.custom.tnf || { dragonGauge: 0, haryuka: false };
      return [
        { value: tnf.dragonGauge, max: 100, color: tnf.dragonGauge >= 100 ? '#f97316' : '#38bdf8' }
      ];
    }
  });
  // =========================================================================
  // 5. 魔法の杖 (staff)
  // =========================================================================
  const ELEMENT_GREAT_NAMES = {
    fire: '爆炎・紅蓮爆発',
    water: '激流・渦潮',
    thunder: '紫雷天穿',
    ice: '絶対零度',
    dragon: '龍脈崩壊',
    none: '魔力砲'
  };

  function getStaffSpec(p) {
    const wpn = window.GAME_DB.weapons.find(w => w.id === p.weaponId) || {};
    const d = wpn.staffSpec || {};
    const elem = wpn.element || 'none';
    const inferredType = d.staffType || (elem !== 'none' ? 'element' : 'attack_none');
    return {
      staffType: inferredType, // 'element' | 'attack_none' | 'support_none'
      element: elem,
      elementValue: wpn.elementValue || 0,
      circleType: d.circleType || (inferredType === 'attack_none' ? 'summon' : 'slow'), // 'summon' | 'buff' | 'slow'
      summonMode: d.summonMode || 'turret', // 'turret' (A案) | 'blade' (B案)
      greatMagicName: d.greatMagicName || ELEMENT_GREAT_NAMES[elem] || '大魔法'
    };
  }

  function calcMaxMana(p) {
    const def = (p.computedStats && p.computedStats.defense) || 20;
    return Math.max(20, Math.floor(def * 0.5));
  }

  function getElementColorHex(elem) {
    switch (elem) {
      case 'fire': return { css: '#f97316', hex: 0xf97316 };
      case 'water': return { css: '#38bdf8', hex: 0x38bdf8 };
      case 'thunder': return { css: '#c084fc', hex: 0xa855f7 };
      case 'ice': return { css: '#67e8f9', hex: 0x22d3ee };
      case 'dragon': return { css: '#e879f9', hex: 0xc026d3 };
      default: return { css: '#fde047', hex: 0xfacc15 };
    }
  }

  function spawnStaffProjectile(stf, p, opts) {
    stf.projectiles.push({
      x: opts.x,
      y: opts.y,
      z: opts.z || 0,
      vx: opts.vx || 0,
      vy: opts.vy || 0,
      vz: opts.vz || 0,
      w: opts.w || 60,
      h: opts.h || 60,
      d: opts.d || 70,
      life: opts.life || 40,
      maxLife: opts.life || 40,
      mv: opts.mv || 40,
      stagger: opts.stagger || 20,
      stun: opts.stun || 0,
      color: opts.color || '#f97316',
      hex: opts.hex || 0xf97316,
      pierce: !!opts.pierce,
      hitIds: {},
      tag: opts.tag || 'staff_magic',
      freezeTimer: opts.freezeTimer || 0,
      pushVx: opts.pushVx || 0,
      explosionRadius: opts.explosionRadius || 0,
      tickInterval: opts.tickInterval || 0,
      tickTimer: 0
    });
  }

  function releaseGreatMagic(p, stf, spec, chargeLv) {
    const col = getElementColorHex(spec.element);
    const mult = [1.0, 1.55, 2.3][chargeLv - 1] || 1.0;
    const cx = p.facing === 1 ? p.x + p.w + 20 : p.x - 20;
    const cy = p.y - p.h * 0.45;
    const cz = p.z || 0;

    window.SOUND.playSE('crit');
    window.RENDERER.addShake(5 + chargeLv * 3);
    window.COMBAT.addText(`${spec.greatMagicName} Lv.${chargeLv}！`, p.x + p.w / 2, p.y - p.h - 28, col.css, 21, cz);

    if (spec.element === 'fire') {
      // 火：前方へ火球を放ち、着弾地点で広範囲大爆発
      spawnStaffProjectile(stf, p, {
        x: cx, y: cy, z: cz,
        vx: p.facing * 11,
        w: 48, h: 48, d: 60,
        life: 32,
        mv: Math.round(75 * mult),
        stagger: Math.round(40 * mult),
        color: '#f97316',
        hex: 0xf97316,
        explosionRadius: 110 + chargeLv * 35,
        tag: 'staff_great_fire'
      });
    } else if (spec.element === 'water') {
      // 水：激流・渦潮（多段ヒット＋押し戻し）
      spawnStaffProjectile(stf, p, {
        x: p.facing === 1 ? p.x + p.w : p.x - 160,
        y: p.y, z: cz,
        vx: p.facing * 4.5,
        w: 150 + chargeLv * 25,
        h: 95, d: 105,
        life: 36,
        mv: Math.round(24 * mult),
        stagger: Math.round(15 * mult),
        color: '#38bdf8',
        hex: 0x38bdf8,
        pierce: true,
        tickInterval: 6,
        pushVx: p.facing * (4.5 + chargeLv * 1.5),
        tag: 'staff_great_water'
      });
    } else if (spec.element === 'thunder') {
      // 雷：紫雷天穿（超射程の紫色貫通レーザー）
      const beamW = 360 + chargeLv * 80;
      p.attackHitbox = {
        swingId: window.COMBAT.nextSwingId(),
        x: p.facing === 1 ? p.x + p.w : p.x - beamW,
        y: p.y + 8,
        z: cz,
        w: beamW,
        h: 75 + chargeLv * 14,
        d: 85,
        mv: Math.round(82 * mult),
        stagger: Math.round(45 * mult),
        hitstop: 5,
        tag: 'staff_great_thunder'
      };
      stf.laserBeam = {
        timer: 18,
        maxTimer: 18,
        x: p.facing === 1 ? p.x + p.w : p.x - beamW,
        y: cy,
        z: cz,
        w: beamW,
        thickness: 0.9 + chargeLv * 0.45,
        color: '#a855f7'
      };
      window.COMBAT.addParticles(cx, cy, '#c084fc', 26, 6.5, cz);
    } else if (spec.element === 'ice') {
      // 氷：絶対零度（高ダメージ＋凍結足止め）
      spawnStaffProjectile(stf, p, {
        x: cx, y: cy, z: cz,
        vx: p.facing * 9.5,
        w: 75 + chargeLv * 15,
        h: 75 + chargeLv * 15,
        d: 85,
        life: 38,
        mv: Math.round(70 * mult),
        stagger: Math.round(35 * mult),
        color: '#67e8f9',
        hex: 0x22d3ee,
        pierce: true,
        freezeTimer: (2.5 + chargeLv * 1.2) * 60,
        tag: 'staff_great_ice'
      });
    } else {
      // 龍：龍脈崩壊（特大威力＋怯み値特大）
      spawnStaffProjectile(stf, p, {
        x: cx, y: cy, z: cz,
        vx: p.facing * 8.5,
        w: 95 + chargeLv * 18,
        h: 95 + chargeLv * 18,
        d: 95,
        life: 36,
        mv: Math.round(92 * mult),
        stagger: Math.round(95 * mult),
        stun: 15 * chargeLv,
        color: '#e879f9',
        hex: 0xc026d3,
        pierce: true,
        tag: 'staff_great_dragon'
      });
    }
  }

  DB.registerWeaponType({
    key: 'staff',
    label: '魔法の杖',
    moveSpeed: 4.5,
    controlsHtml:
      '杖打撃(魔力回復): <span class="key">J</span> ｜ ' +
      '基本魔法/回復/罠: <span class="key">K</span> ｜ ' +
      '魔法陣設置: <span class="key">L</span> ｜ ' +
      '大魔法(長押し)/奥義: <span class="key">P</span>',
    guideControls: [
      { action: '【属性の杖】K: 属性魔法 / P長押し: 3段階チャージ大魔法', keyHtml: '<span class="key">K</span> / <span class="key">P</span>' },
      { action: '【無属性①攻撃】K: 全体回復 / L: 召喚陣 / P: 魔力槍(全消費)', keyHtml: '<span class="key">K</span> / <span class="key">L</span> / <span class="key">P</span>' },
      { action: '【無属性②支援】K: 拘束罠(5秒停止) / P: 蘇生の秘儀(乙-1・1回限)', keyHtml: '<span class="key">K</span> / <span class="key">P</span>' }
    ],
    guideDetails: [
      '魔力ゲージの最大値は「防御力の1/2」。クエスト開始時は満タンでスタートします。',
      '魔力は J キーの近接殴りをモンスターに当てたときのみ回復します。',
      '詠唱・チャージ中は移動できないため、魔法陣や罠と組み合わせて隙を作りましょう。'
    ],

    onInit(p) {
      const maxM = calcMaxMana(p);
      p.custom.stf = {
        maxMana: maxM,
        mana: maxM, // クエスト開始時はMaxでスタート
        meleeStep: 0,
        comboResetTimer: 0,
        castTimer: 0,
        castTotal: 0,
        castAction: null,
        chargingGreat: false,
        chargeFrames: 0,
        reviveUsed: false, // 乙カウンター-1（クエスト中1回のみ）
        circle: null,      // 設置中の魔法陣
        traps: [],         // 設置中の拘束罠
        projectiles: [],   // 飛翔中の魔法弾・渦潮・魔力槍
        laserBeam: null    // 紫雷天穿・魔力槍ビーム表示
      };
    },

    onAction(p, code, ctx) {
      const stf = p.custom.stf;
      stf.maxMana = calcMaxMana(p);
      stf.mana = Math.min(stf.mana, stf.maxMana);
      const spec = getStaffSpec(p);
      const canAct = ['idle', 'run', 'jump', 'stf_recover'].includes(p.state);

      // --- Jキー: 杖近接打撃コンボ (Ⅰ〜Ⅲ) ※ヒット時のみ魔力回復 ---
      if (code === 'KeyJ' && canAct) {
        const step = stf.meleeStep;
        stf.meleeStep = (step + 1) % 3;
        stf.comboResetTimer = 55;

        p.state = 'stf_melee';
        p.stateTimer = step === 2 ? 19 : 14;
        p.vx = p.facing * (step === 2 ? 3.8 : 2.4);
        p.attackHitbox = {
          swingId: window.COMBAT.nextSwingId(),
          x: p.facing === 1 ? p.x + p.w - 4 : p.x - 82,
          y: p.y,
          z: p.z,
          w: 86,
          h: p.h + 12,
          d: 64,
          mv: [18, 24, 34][step],
          stagger: [12, 16, 24][step],
          tag: 'staff_melee',
          stepIndex: step
        };
        window.SOUND.playSE(step === 2 ? 'slash_heavy' : 'slash');
        return true;
      }

      // --- Kキー: 杖タイプ別の基本魔法（詠唱中硬直） ---
      if (code === 'KeyK' && canAct) {
        if (spec.staffType === 'element') {
          const cost = 20;
          if (stf.mana < cost) {
            window.COMBAT.addText(`魔力不足！(${cost}必要)`, p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
            return true;
          }
          stf.mana -= cost;
          p.state = 'stf_casting';
          stf.castTimer = 21; // 0.35秒詠唱
          stf.castTotal = 21;
          stf.castAction = 'elem_magic';
          p.vx = 0;
          p.vz = 0;
          window.SOUND.playSE('ui');
          window.COMBAT.addText('詠唱中…', p.x + p.w / 2, p.y - p.h - 16, '#38bdf8', 14, p.z || 0);
          return true;
        }

        if (spec.staffType === 'attack_none') {
          const cost = 45;
          if (stf.mana < cost) {
            window.COMBAT.addText(`魔力不足！(${cost}必要)`, p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
            return true;
          }
          stf.mana -= cost;
          p.state = 'stf_casting';
          stf.castTimer = 54; // 0.9秒詠唱
          stf.castTotal = 54;
          stf.castAction = 'heal_magic';
          p.vx = 0;
          p.vz = 0;
          window.SOUND.playSE('ui');
          window.COMBAT.addText('回復魔法 詠唱中…', p.x + p.w / 2, p.y - p.h - 16, '#34d399', 15, p.z || 0);
          return true;
        }

        if (spec.staffType === 'support_none') {
          const cost = 50;
          if (stf.mana < cost) {
            window.COMBAT.addText(`魔力不足！(${cost}必要)`, p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
            return true;
          }
          stf.mana -= cost;
          p.state = 'stf_casting';
          stf.castTimer = 42; // 0.7秒詠唱
          stf.castTotal = 42;
          stf.castAction = 'place_trap';
          p.vx = 0;
          p.vz = 0;
          window.SOUND.playSE('ui');
          window.COMBAT.addText('拘束罠 設置詠唱…', p.x + p.w / 2, p.y - p.h - 16, '#facc15', 15, p.z || 0);
          return true;
        }
      }

      // --- Lキー: 魔法陣の設置（召喚陣・強化陣・足止め陣） ---
      if (code === 'KeyL' && canAct) {
        const cost = 35;
        if (stf.mana < cost) {
          window.COMBAT.addText(`魔力不足！(${cost}必要)`, p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
          return true;
        }
        stf.mana -= cost;
        p.state = 'stf_casting';
        stf.castTimer = 24;
        stf.castTotal = 24;
        stf.castAction = 'place_circle';
        p.vx = 0;
        p.vz = 0;
        window.SOUND.playSE('ui');
        return true;
      }

      // --- Pキー: 属性大魔法チャージ開始 / 魔力槍 / 乙カウンター-1 ---
      if (code === 'KeyP' && canAct) {
        if (spec.staffType === 'element') {
          const minCost = Math.min(30, stf.maxMana);
          if (stf.mana < minCost) {
            window.COMBAT.addText(`魔力不足！(${minCost}必要)`, p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
            return true;
          }
          p.state = 'stf_charging';
          stf.chargingGreat = true;
          stf.chargeFrames = 0;
          p.vx = 0;
          p.vz = 0;
          window.SOUND.playSE('ui');
          window.COMBAT.addText(`${spec.greatMagicName} 詠唱開始…`, p.x + p.w / 2, p.y - p.h - 20, getElementColorHex(spec.element).css, 16, p.z || 0);
          return true;
        }

        if (spec.staffType === 'attack_none') {
          const minCost = Math.min(30, stf.maxMana);
          if (stf.mana < minCost) {
            window.COMBAT.addText(`魔力不足！(${minCost}以上必要)`, p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
            return true;
          }
          p.state = 'stf_casting';
          stf.castTimer = 36;
          stf.castTotal = 36;
          stf.castAction = 'mana_spear';
          p.vx = 0;
          p.vz = 0;
          window.SOUND.playSE('ui');
          window.COMBAT.addText('魔力槍 収束中…', p.x + p.w / 2, p.y - p.h - 20, '#fde047', 17, p.z || 0);
          return true;
        }

        if (spec.staffType === 'support_none') {
          if (stf.reviveUsed) {
            window.COMBAT.addText('蘇生の秘儀はクエスト中1回のみ！', p.x + p.w / 2, p.y - p.h - 16, '#ef4444', 15, p.z || 0);
            return true;
          }
          const need = Math.min(100, stf.maxMana);
          if (stf.mana < need) {
            window.COMBAT.addText(`魔力不足！(${need}必要)`, p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
            return true;
          }
          p.state = 'stf_casting';
          stf.castTimer = 90; // 1.5秒詠唱
          stf.castTotal = 90;
          stf.castAction = 'revive_cart';
          p.vx = 0;
          p.vz = 0;
          window.SOUND.playSE('ui');
          window.COMBAT.addText('蘇生の秘儀 大詠唱中…(1.5秒)', p.x + p.w / 2, p.y - p.h - 22, '#facc15', 17, p.z || 0);
          return true;
        }
      }

      return false;
    },

    onUpdate(p, ctx) {
      const stf = p.custom.stf;
      const spec = getStaffSpec(p);
      const keys = ctx.keys || {};
      stf.maxMana = calcMaxMana(p);

      if (stf.comboResetTimer > 0) {
        stf.comboResetTimer--;
        if (stf.comboResetTimer <= 0) stf.meleeStep = 0;
      }

      if (stf.laserBeam && stf.laserBeam.timer > 0) {
        stf.laserBeam.timer--;
        if (stf.laserBeam.timer <= 0) {
          stf.laserBeam = null;
          p.attackHitbox = null;
        }
      }

      // 1. 設置中魔法陣の更新（12秒間・範囲内で効果継続）
      if (stf.circle) {
        const c = stf.circle;
        c.timer--;
        c.tickTimer++;
        const r = c.radius;

        // 強化陣：範囲内の味方のスタミナ急速回復＆会心UP
        if (c.type === 'buff') {
          for (const ally of ctx.players) {
            if (ally.hp <= 0) continue;
            const dist = Math.hypot((ally.x + ally.w / 2) - c.x, (ally.z || 0) - c.z);
            if (dist <= r) {
              ally.stamina = Math.min(ally.maxStamina, ally.stamina + 0.9);
              ally.statuses.staffCritUp = { timer: 15, value: 25 };
            }
          }
        }

        // 足止め陣：範囲内のモンスターの移動・攻撃速度 0.55倍
        if (c.type === 'slow') {
          for (const m of ctx.monsters) {
            if (m.hp <= 0) continue;
            const dist = Math.hypot((m.x + m.w / 2) - c.x, (m.z || 0) - c.z);
            if (dist <= r + m.w * 0.4) {
              m.statuses.speedMod = { timer: 10, mult: 0.55, label: '足止め' };
            }
          }
        }

        // 召喚陣（無属性攻撃型専用）：A案(精霊タレット弾) / B案(魔力剣ビット斬撃)
        if (c.type === 'summon' && c.tickTimer >= 45) {
          c.tickTimer = 0;
          const target = ctx.monsters.find(m => m.hp > 0);
          if (target) {
            const tx = target.x + target.w / 2;
            const ty = target.y - target.h * 0.5;
            const tz = target.z || 0;
            const dx = tx - c.x;
            const dz = tz - c.z;
            const len = Math.max(1, Math.hypot(dx, dz));
            if (c.summonMode === 'blade') {
              // B案：魔力剣ビット自動斬撃
              spawnStaffProjectile(stf, p, {
                x: tx - 35, y: target.y, z: tz,
                vx: (dx / len) * 6,
                w: 75, h: 80, d: 75,
                life: 16,
                mv: 28,
                stagger: 18,
                color: '#fde047',
                hex: 0xfacc15,
                tag: 'staff_summon_blade'
              });
            } else {
              // A案：精霊タレット自動追尾弾
              spawnStaffProjectile(stf, p, {
                x: c.x, y: c.y - 45, z: c.z,
                vx: (dx / len) * 9.5,
                vz: (dz / len) * 9.5,
                w: 36, h: 36, d: 45,
                life: 45,
                mv: 24,
                stagger: 12,
                color: '#38bdf8',
                hex: 0x38bdf8,
                tag: 'staff_summon_turret'
              });
            }
            window.SOUND.playSE('slash');
          }
        }

        if (c.timer <= 0) stf.circle = null;
      }

      /// 2. 設置中「拘束罠」の判定（踏んだ敵を5秒間完全停止・ビリビリスパーク演出）
      for (let i = stf.traps.length - 1; i >= 0; i--) {
        const tr = stf.traps[i];
        tr.timer--;
        if (tr.timer % 5 === 0) {
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * 34;
          window.COMBAT.addParticles(
            tr.x + Math.cos(ang) * rad,
            tr.y - 6,
            Math.random() < 0.5 ? '#facc15' : '#fef08a',
            2,
            2.8,
            tr.z + Math.sin(ang) * rad
          );
        }
        let triggered = false;
        for (const m of ctx.monsters) {
          if (m.hp <= 0) continue;
          const dist = Math.hypot((m.x + m.w / 2) - tr.x, (m.z || 0) - tr.z);
          if (dist <= tr.radius + m.w * 0.4) {
            m.statuses.speedMod = { timer: 300, mult: 0, label: '拘束罠' };
            m.state = 'stagger';
            m.stateTimer = Math.max(m.stateTimer || 0, 300);
            m.attackHitbox = null;
            window.SOUND.playSE('crit');
            window.RENDERER.addShake(6);
            window.COMBAT.addText('★ 拘束罠発動！5秒完全停止！ ★', m.x + m.w / 2, m.y - m.h - 24, '#facc15', 20, m.z || 0);
            window.COMBAT.addParticles(tr.x, tr.y - 10, '#facc15', 22, 5, tr.z);
            triggered = true;
            break;
          }
        }
        if (triggered || tr.timer <= 0) {
          stf.traps.splice(i, 1);
        }
      }

      // 3. 飛翔中の魔法弾・大魔法・魔力槍の当たり判定＆移動
      for (let i = stf.projectiles.length - 1; i >= 0; i--) {
        const pr = stf.projectiles[i];
        pr.x += pr.vx;
        pr.y += pr.vy;
        pr.z += pr.vz;
        pr.life--;
        if (pr.tickInterval > 0) {
          pr.tickTimer++;
          if (pr.tickTimer >= pr.tickInterval) {
            pr.tickTimer = 0;
            pr.hitIds = {}; // 多段ヒットリセット
          }
        }

        if (Math.random() < 0.65) {
          window.COMBAT.addParticles(pr.x + pr.w / 2, pr.y - pr.h / 2, pr.color, 2, 2.2, pr.z);
        }

        let hitAny = false;
        for (const m of ctx.monsters) {
          if (m.hp <= 0 || pr.hitIds[m.uid]) continue;
          if (window.COMBAT.checkAABB(pr, m)) {
            pr.hitIds[m.uid] = true;
            hitAny = true;

            const tempHb = {
              x: pr.x, y: pr.y, z: pr.z, w: pr.w, h: pr.h, d: pr.d,
              mv: pr.mv, stagger: pr.stagger, stun: pr.stun, tag: pr.tag
            };
            const res = window.COMBAT.calcPlayerDamage(p, m, tempHb);
            const onHitDollHeal = p.computedStats && p.computedStats.puppetHealOnHit;
            if (onHitDollHeal > 0 && p.custom && p.custom.pup && p.custom.pup.doll) {
              const doll = p.custom.pup.doll;
              if (doll.downTimer <= 0 && doll.hp > 0 && doll.hp < doll.maxHp) {
                doll.hp = Math.min(doll.maxHp, doll.hp + onHitDollHeal);
              }
            }
            const hz = m.z || 0;
            window.SOUND.playSE(res.isCrit ? 'crit' : 'hit');
            window.COMBAT.addText(`${res.damage}${res.isCrit ? '!' : ''}`, m.x + m.w / 2, m.y - m.h * 0.5, pr.color, res.isCrit ? 22 : 18, hz);
            window.COMBAT.addParticles(m.x + m.w / 2, m.y - m.h * 0.5, pr.color, 14, 4.5, hz);

            if (window.NET && window.NET.mode === 'guest') {
              window.NET.sendHitEvent({
                monsterUid: m.uid,
                damage: res.damage,
                isCrit: res.isCrit,
                stagger: pr.stagger,
                stun: pr.stun,
                elemType: spec.element,
                elemValue: spec.elementValue,
                hx: m.x + m.w / 2, hy: m.y - m.h * 0.5, hz
              });
            } else {
              window.COMBAT.applyDamageToMonster(m, res.damage, pr.stagger, pr.stun, spec.element, spec.elementValue, null, p);
            }

            // 氷・絶対零度：凍結足止め
            if (pr.freezeTimer > 0) {
              m.statuses.speedMod = { timer: pr.freezeTimer, mult: 0, label: '凍結' };
              m.state = 'stagger';
              m.stateTimer = Math.max(m.stateTimer || 0, pr.freezeTimer);
              window.COMBAT.addText('❄️ 絶対零度・凍結！', m.x + m.w / 2, m.y - m.h - 22, '#67e8f9', 19, hz);
            }
            // 水・渦潮：押し戻し
            if (pr.pushVx !== 0) {
              m.x = Math.max(40, Math.min(ctx.WORLD_WIDTH - m.w - 40, m.x + pr.pushVx * 3));
            }
          }
        }

        // 火・大爆発の追加範囲判定
        if (hitAny && pr.explosionRadius > 0) {
          window.RENDERER.addShake(9);
          window.COMBAT.addParticles(pr.x + pr.w / 2, pr.y - pr.h / 2, '#f97316', 32, 7.5, pr.z);
          window.COMBAT.addParticles(pr.x + pr.w / 2, pr.y - pr.h / 2, '#facc15', 22, 5.5, pr.z);
        }

        if ((hitAny && !pr.pierce) || pr.life <= 0) {
          stf.projectiles.splice(i, 1);
        }
      }

      // 4. 近接殴り中
      if (p.state === 'stf_melee') {
        p.vx *= 0.84;
        p.vz *= 0.84;
        p.stateTimer--;
        if (p.stateTimer <= 5) p.attackHitbox = null;
        if (p.stateTimer <= 0) {
          p.attackHitbox = null;
          p.state = 'stf_recover';
          p.stateTimer = 8;
        }
        return true;
      }

      // 魔法陣の中に立っているか判定（自分またはマルチの仲間の魔法陣内なら詠唱・チャージ速度2倍）
      const inOwnCircle = (ctx.players || []).some(ally => {
        const ac = ally.custom && ally.custom.stf && ally.custom.stf.circle;
        return ac && Math.hypot((p.x + p.w / 2) - ac.x, (p.z || 0) - ac.z) <= ac.radius;
      });

      // 5. K/L/P 詠唱中（移動不可のリスク・魔法陣内なら2倍速）
      if (p.state === 'stf_casting') {
        p.vx = 0;
        p.vz = 0;
        stf.castTimer -= inOwnCircle ? 2 : 1;
        if (Math.floor(stf.castTimer) % 6 === 0) {
          const col = getElementColorHex(spec.element).css;
          window.COMBAT.addParticles(p.x + p.w / 2, p.y - p.h * 0.5, col, 4, 2.5, p.z || 0);
        }
        if (stf.castTimer <= 0) {
          const cz = p.z || 0;
          const col = getElementColorHex(spec.element);

          if (stf.castAction === 'elem_magic') {
            // 属性魔法（Kキー）
            window.SOUND.playSE('slash_heavy');
            spawnStaffProjectile(stf, p, {
              x: p.facing === 1 ? p.x + p.w + 10 : p.x - 55,
              y: p.y - p.h * 0.35,
              z: cz,
              vx: p.facing * 10.5,
              w: 58, h: 58, d: 65,
              life: 36,
              mv: 46,
              stagger: 22,
              color: col.css,
              hex: col.hex,
              tag: 'staff_elem_magic'
            });
          } else if (stf.castAction === 'heal_magic') {
            // 無属性①：味方全体HP 35%回復
            window.SOUND.playSE('crit');
            for (const ally of ctx.players) {
              if (ally.hp <= 0) continue;
              const heal = Math.round(ally.maxHp * 0.35);
              ally.hp = Math.min(ally.maxHp, ally.hp + heal);
              window.COMBAT.addText(`回復魔法 +${heal}HP！`, ally.x + ally.w / 2, ally.y - ally.h - 24, '#34d399', 20, ally.z || 0);
              window.COMBAT.addParticles(ally.x + ally.w / 2, ally.y - ally.h * 0.5, '#34d399', 18, 4.5, ally.z || 0);
            }
          } else if (stf.castAction === 'place_trap') {
            // 無属性②：拘束罠設置
            window.SOUND.playSE('crit');
            stf.traps.push({
              x: p.x + p.w / 2 + p.facing * 55,
              y: ctx.GROUND_Y,
              z: cz,
              radius: 58,
              timer: 45 * 60
            });
            window.COMBAT.addText('拘束罠 設置完了！', p.x + p.w / 2, p.y - p.h - 22, '#facc15', 18, cz);
          } else if (stf.castAction === 'place_circle') {
            // Lキー：魔法陣設置（12秒間・ミラボレアス影の面積2倍の巨大円形）
            window.SOUND.playSE('crit');
            const cNames = { summon: '召喚陣', buff: '強化陣', slow: '足止め陣' };
            const cCols = { summon: '#38bdf8', buff: '#34d399', slow: '#c084fc' };
            stf.circle = {
              type: spec.circleType,
              summonMode: spec.summonMode,
              x: p.x + p.w / 2 + p.facing * 45,
              y: ctx.GROUND_Y,
              z: cz,
              radius: 185,
              timer: 12 * 60,
              tickTimer: 0,
              color: cCols[spec.circleType] || '#38bdf8'
            };
            window.COMBAT.addText(`【${cNames[spec.circleType] || '魔法陣'}】展開！(12秒)`, p.x + p.w / 2, p.y - p.h - 22, stf.circle.color, 18, cz);
          } else if (stf.castAction === 'mana_spear') {
            // 無属性①：魔力槍（残り魔力を全消費して放つ超威力貫通槍）
            const spent = stf.mana;
            stf.mana = 0;
            const ratio = Math.max(1.0, spent / 30);
            const spearW = 420;
            window.SOUND.playSE('crit');
            window.RENDERER.addShake(11);
            p.attackHitbox = {
              swingId: window.COMBAT.nextSwingId(),
              x: p.facing === 1 ? p.x + p.w : p.x - spearW,
              y: p.y + 8,
              z: cz,
              w: spearW,
              h: 82,
              d: 85,
              mv: Math.round(70 * ratio),
              stagger: Math.round(45 * ratio),
              hitstop: 6,
              tag: 'staff_mana_spear'
            };
            stf.laserBeam = {
              timer: 20,
              maxTimer: 20,
              x: p.facing === 1 ? p.x + p.w : p.x - spearW,
              y: p.y - p.h * 0.45,
              z: cz,
              w: spearW,
              thickness: 1.2 + ratio * 0.25,
              color: '#facc15'
            };
            window.COMBAT.addText(`魔力槍・全解放！(消費${spent})`, p.x + p.w / 2, p.y - p.h - 28, '#fde047', 22, cz);
          } else if (stf.castAction === 'revive_cart') {
            // 無属性②：蘇生の秘儀（乙カウンター -1・クエスト中1回のみ）
            const need = Math.min(100, stf.maxMana);
            stf.mana = Math.max(0, stf.mana - need);
            stf.reviveUsed = true;
            window.SOUND.playSE('crit');
            window.RENDERER.addShake(8);
            if (window.GAME && typeof window.GAME.reduceCartCount === 'function') {
              window.GAME.reduceCartCount(1);
            } else if (window.GAME && typeof window.GAME.carts === 'number') {
              window.GAME.carts = Math.max(0, window.GAME.carts - 1);
            }
            window.COMBAT.addText('✨ 蘇生の秘儀！乙カウント -1 ✨', p.x + p.w / 2, p.y - p.h - 30, '#fde047', 23, cz);
            window.COMBAT.addParticles(p.x + p.w / 2, p.y - p.h * 0.5, '#fde047', 35, 6.5, cz);
          }

          stf.castAction = null;
          p.state = 'idle';
        }
        return true;
      }

      // 6. Pキー長押し：属性大魔法3段階チャージ (Ⅰ:0.6s/30 → Ⅱ:1.3s/60 → Ⅲ:2.1s/100) ※魔法陣内なら2倍速！
      if (p.state === 'stf_charging') {
        p.vx = 0;
        p.vz = 0;
        const prevFrames = stf.chargeFrames;
        stf.chargeFrames += inOwnCircle ? 2 : 1;
        const col = getElementColorHex(spec.element).css;

        if (prevFrames < 36 && stf.chargeFrames >= 36) {
          window.SOUND.playSE('ui');
          window.COMBAT.addText(inOwnCircle ? '【陣加速】チャージ Ⅰ 完了！' : 'チャージ Ⅰ 完了！', p.x + p.w / 2, p.y - p.h - 22, col, 16, p.z || 0);
        } else if (prevFrames < 78 && stf.chargeFrames >= 78 && stf.mana >= Math.min(60, stf.maxMana)) {
          window.SOUND.playSE('ui');
          window.COMBAT.addText(inOwnCircle ? '【陣加速】チャージ Ⅱ 完了！！' : 'チャージ Ⅱ 完了！！', p.x + p.w / 2, p.y - p.h - 24, col, 18, p.z || 0);
        } else if (prevFrames < 126 && stf.chargeFrames >= 126 && stf.mana >= Math.min(100, stf.maxMana)) {
          window.SOUND.playSE('crit');
          window.COMBAT.addText(inOwnCircle ? '【陣加速】最大チャージ Ⅲ 完了！！！' : '最大チャージ Ⅲ 完了！！！', p.x + p.w / 2, p.y - p.h - 26, col, 20, p.z || 0);
        }

        if (stf.chargeFrames % 8 === 0) {
          window.COMBAT.addParticles(p.x + p.w / 2, p.y - p.h * 0.5, col, 5, 3.0, p.z || 0);
        }

        // Pキーを離したら発動！
        if (!keys['KeyP']) {
          let lv = 1;
          let cost = Math.min(30, stf.maxMana);
          if (stf.chargeFrames >= 126 && stf.mana >= Math.min(100, stf.maxMana)) {
            lv = 3;
            cost = Math.min(100, stf.maxMana);
          } else if (stf.chargeFrames >= 78 && stf.mana >= Math.min(60, stf.maxMana)) {
            lv = 2;
            cost = Math.min(60, stf.maxMana);
          }
          stf.mana = Math.max(0, stf.mana - cost);
          stf.chargingGreat = false;
          releaseGreatMagic(p, stf, spec, lv);
          p.state = 'idle';
        }
        return true;
      }

      if (p.state === 'stf_recover') {
        p.vx *= 0.75;
        p.vz *= 0.75;
        p.stateTimer--;
        if (p.stateTimer <= 0) p.state = 'idle';
        return false;
      }

      return false;
    },

    onHitMonster(p, monster, hitbox) {
      const stf = p.custom.stf;
      // Jキーの近接殴りヒット時のみ魔力回復！
      if (hitbox.tag === 'staff_melee') {
        const gain = [12, 16, 22][hitbox.stepIndex] || 12;
        stf.mana = Math.min(stf.maxMana, stf.mana + gain);
        window.COMBAT.addText(`魔力+${gain}`, p.x + p.w / 2, p.y - p.h - 14, '#38bdf8', 14, p.z || 0);
      }
      const critBonus = p.statuses && p.statuses.staffCritUp ? p.statuses.staffCritUp.value : 0;
      return {
        addAffinity: critBonus,
        textCol: hitbox.tag === 'staff_melee' ? '#e2e8f0' : '#38bdf8'
      };
    },

    onDrawWeapon(p, group, renderer) {
      const stf = p.custom.stf;
      const spec = getStaffSpec(p);
      const col = getElementColorHex(spec.element);
      const sword = group && group.getObjectByName && group.getObjectByName('weaponMesh');
      if (sword) {
        // 長杖＋先端の魔導宝玉イメージ
        sword.scale.set(0.32, 1.45, 0.32);
        sword.material.color.setHex(0x92400e);
        sword.material.emissive.setHex(col.hex);
        const casting = ['stf_casting', 'stf_charging'].includes(p.state);
        sword.rotation.z = casting ? 0 : -0.35;
        sword.position.set(casting ? 0.85 : 0.65, 1.15, -0.35);
      }

      if (!renderer || !renderer.scene || !stf) return;

      // 魔法陣の3D描画（ミラボレアス影の面積2倍の巨大円形）
      const circleKey = 'stf_circle_' + p.id;
      let cMesh = renderer.entityMeshes.get(circleKey);
      if (stf.circle) {
        if (!cMesh) {
          const groupCircle = new THREE.Group();
          const outerGeo = new THREE.RingGeometry(7.2, 8.2, 48);
          outerGeo.rotateX(-Math.PI / 2);
          const outerMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
          const outerRing = new THREE.Mesh(outerGeo, outerMat);

          const innerGeo = new THREE.CircleGeometry(7.2, 48);
          innerGeo.rotateX(-Math.PI / 2);
          const innerMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.22 });
          const innerDisk = new THREE.Mesh(innerGeo, innerMat);

          groupCircle.add(outerRing);
          groupCircle.add(innerDisk);
          groupCircle.userData = { outerMat, innerMat };
          cMesh = groupCircle;
          renderer.scene.add(cMesh);
          renderer.entityMeshes.set(circleKey, cMesh);
        }
        const pos = renderer.toWorldPos(stf.circle.x, stf.circle.y, stf.circle.z);
        cMesh.position.set(pos.x, 0.08, pos.z);
        cMesh.rotation.y += 0.025;
        if (cMesh.userData && cMesh.userData.outerMat) {
          cMesh.userData.outerMat.color.set(stf.circle.color);
          cMesh.userData.innerMat.color.set(stf.circle.color);
        }
        cMesh.visible = true;
      } else if (cMesh) {
        cMesh.visible = false;
      }

      // 紫雷天穿・魔力槍レーザーの3D描画
      const beamKey = 'stf_laser_' + p.id;
      let bMesh = renderer.entityMeshes.get(beamKey);
      if (stf.laserBeam && stf.laserBeam.timer > 0) {
        if (!bMesh) {
          const bGeo = new THREE.CylinderGeometry(0.35, 0.35, 1, 12);
          bGeo.rotateZ(Math.PI / 2);
          const bMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.88 });
          bMesh = new THREE.Mesh(bGeo, bMat);
          renderer.scene.add(bMesh);
          renderer.entityMeshes.set(beamKey, bMesh);
        }
        const lb = stf.laserBeam;
        const wLen = lb.w * 0.045;
        const pos = renderer.toWorldPos(lb.x + lb.w / 2, lb.y, lb.z);
        bMesh.position.copy(pos);
        bMesh.scale.set(wLen, lb.thickness, lb.thickness);
        bMesh.material.color.set(lb.color);
        bMesh.visible = true;
      } else if (bMesh) {
        bMesh.visible = false;
      }

      // 拘束罠の3D描画（地面で回転＆点滅するビリビリ小さな魔法陣）
      const trapKey = 'stf_trap_' + p.id;
      let tMesh = renderer.entityMeshes.get(trapKey);
      const activeTrap = stf.traps && stf.traps[0];
      if (activeTrap) {
        if (!tMesh) {
          const tGroup = new THREE.Group();
          const ringGeo = new THREE.RingGeometry(1.9, 2.5, 24);
          ringGeo.rotateX(-Math.PI / 2);
          const ringMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
          const ring = new THREE.Mesh(ringGeo, ringMat);

          const coreGeo = new THREE.RingGeometry(0.6, 1.2, 6);
          coreGeo.rotateX(-Math.PI / 2);
          const coreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
          const core = new THREE.Mesh(coreGeo, coreMat);

          tGroup.add(ring);
          tGroup.add(core);
          tGroup.userData = { ringMat, coreMat, core };
          tMesh = tGroup;
          renderer.scene.add(tMesh);
          renderer.entityMeshes.set(trapKey, tMesh);
        }
        const pos = renderer.toWorldPos(activeTrap.x, activeTrap.y, activeTrap.z);
        tMesh.position.set(pos.x, 0.1, pos.z);
        tMesh.rotation.y -= 0.14; // 高速回転でビリビリ感を演出
        if (tMesh.userData) {
          tMesh.userData.core.rotation.y += 0.28;
          const blink = Math.sin(Date.now() * 0.03) > 0 ? 0xfacc15 : 0x38bdf8;
          tMesh.userData.ringMat.color.setHex(blink);
        }
        tMesh.visible = true;
      } else if (tMesh) {
        tMesh.visible = false;
      }
    },

    getHudGauges(p) {
      const stf = p.custom.stf || { mana: 20, maxMana: 20 };
      return [
        { value: stf.mana, max: stf.maxMana, color: '#38bdf8' }
      ];
    }
  });
})();