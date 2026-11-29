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
        foresightHit: false,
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
        ls.foresightHit = false;
        ls.normalStep = 0;
        ls.spiritStep = 0;
        p.state = 'ls_foresight';
        p.stateTimer = 26;
        p.invulnTimer = 20;
        p.vx = -p.facing * 5.2;
        p.attackHitbox = null;
        window.SOUND.playSE('dodge');
        window.COMBAT.addText('見切り！', p.x + p.w / 2, p.y - p.h - 18, '#38bdf8', 17, p.z || 0);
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
          p.vx *= 0.88;
        } else if (p.stateTimer === 14) {
          p.vx = p.facing * 8.5;
          window.SOUND.playSE('slash_heavy');
          p.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: p.facing === 1 ? p.x + p.w - 6 : p.x - 115,
            y: p.y,
            z: p.z,
            w: 120,
            h: p.h + 20,
            d: 75,
            mv: 48,
            stagger: 45,
            tag: 'foresight'
          };
        } else {
          p.vx *= 0.82;
          if (p.stateTimer <= 4) p.attackHitbox = null;
        }

        if (p.stateTimer <= 0) {
          p.attackHitbox = null;
          if (!ls.foresightHit) {
            ls.gauge = 0;
            window.COMBAT.addText('見切り失敗…練気全消費', p.x + p.w / 2, p.y - p.h - 16, '#94a3b8', 15, p.z || 0);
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
      if (hitbox.tag === 'foresight' && !ls.foresightHit) {
        ls.foresightHit = true;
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

          doll.state = 'doll_beam';
          doll.stateTimer = step === 2 ? 22 : 16;
          doll.vx = -doll.facing * (step === 2 ? 3.5 : 1.5);
          doll.beamVisualTimer = 14;
          doll.beamLength = [260, 310, 380][step];
          doll.beamColor = step === 2 ? '#7dd3fc' : '#38bdf8';

          const beamW = doll.beamLength;
          p.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: doll.facing === 1 ? doll.x + doll.w - 15 : doll.x - beamW + 15,
            y: doll.y + 10,
            z: doll.z,
            w: beamW + 15,
            h: 85,
            d: 105,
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
            p.attackHitbox = {
              swingId: window.COMBAT.nextSwingId(),
              x: doll.facing === 1 ? doll.x + doll.w - 20 : doll.x - 460 + 20,
              y: doll.y + 15,
              z: doll.z,
              w: 480,
              h: 115,
              d: 130,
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
            if (mx !== 0 || mz !== 0) {
              const len = Math.hypot(mx, mz);
              if (mx !== 0) doll.facing = mx > 0 ? 1 : -1;
              doll.vx = (mx / len) * speed;
              doll.vz = (mz / len) * speed;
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
      dGroup.rotation.y = doll.facing === 1 ? 0 : Math.PI;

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
})();