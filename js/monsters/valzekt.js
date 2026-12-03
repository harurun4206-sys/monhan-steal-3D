/**
 * js/monsters/valzekt.js
 * 遺雷獣「ヴァルゼクト」3Dモデル・AI・HR2昇格キークエスト定義
 */
(function () {
  const DB = window.GAME_DB;

  // ヴァルゼクト専用3Dモデル構築（灰白色の重厚ボディ＋紫黒結晶の背ビレ＋六脚＋蓄電尾）
  function buildValzektMesh() {
    const group = new THREE.Group();

    const hideMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1, // 灰白色の硬い皮膚
      roughness: 0.72,
      metalness: 0.14
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: 0x78716c, // 腹部の暗灰石肌
      roughness: 0.82
    });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x2e1065, // 通常時：紫黒色の結晶突起
      emissive: 0x4c1d95,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.45
    });
    const thunderMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15, // 蓄電器官・雷気ライン
      emissive: 0xeab308,
      emissiveIntensity: 1.4,
      roughness: 0.25
    });
    const clawMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.4,
      metalness: 0.35
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.8
    });

    const bodyParts = [];

    // 1. 重厚で威圧感のある六脚獣の胴体
    const chest = new THREE.Mesh(new THREE.SphereGeometry(1.38, 16, 14), hideMat.clone());
    chest.scale.set(1.45, 0.96, 0.92);
    chest.position.set(0.75, 1.85, 0);
    chest.castShadow = true;
    group.add(chest);
    bodyParts.push(chest);

    const midTorso = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.18, 1.9, 14), hideMat.clone());
    midTorso.rotation.z = Math.PI / 2;
    midTorso.position.set(-0.55, 1.78, 0);
    midTorso.castShadow = true;
    group.add(midTorso);
    bodyParts.push(midTorso);

    const rearTorso = new THREE.Mesh(new THREE.SphereGeometry(1.12, 14, 12), hideMat.clone());
    rearTorso.scale.set(1.25, 0.9, 0.88);
    rearTorso.position.set(-1.65, 1.72, 0);
    rearTorso.castShadow = true;
    group.add(rearTorso);
    bodyParts.push(rearTorso);

    const underBelly = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 1.5), bellyMat.clone());
    underBelly.position.set(-0.4, 1.18, 0);
    group.add(underBelly);
    bodyParts.push(underBelly);

    // 2. 背中に並ぶ紫黒色の結晶状突起（怒り時に黄金色に強く発光！）
    const crystalSpecs = [
      { pos: [1.15, 2.85, 0],     r: 0.42, h: 1.45, rz: -0.25, rx: 0 },
      { pos: [0.45, 3.05, 0.45],  r: 0.45, h: 1.75, rz: -0.15, rx: 0.25 },
      { pos: [0.45, 3.05, -0.45], r: 0.45, h: 1.75, rz: -0.15, rx: -0.25 },
      { pos: [-0.35, 2.95, 0],    r: 0.48, h: 1.85, rz: -0.1,  rx: 0 },
      { pos: [-1.15, 2.8, 0.42],  r: 0.4,  h: 1.55, rz: 0.05,  rx: 0.24 },
      { pos: [-1.15, 2.8, -0.42], r: 0.4,  h: 1.55, rz: 0.05,  rx: -0.24 },
      { pos: [-1.85, 2.55, 0],    r: 0.35, h: 1.25, rz: 0.15,  rx: 0 }
    ];
    for (const cs of crystalSpecs) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(cs.r, cs.h, 5), crystalMat);
      spike.position.set(...cs.pos);
      spike.rotation.z = cs.rz;
      spike.rotation.x = cs.rx;
      spike.castShadow = true;
      group.add(spike);
    }

    // 3. 頭部＆前方に伸びた鋭い雷角
    const headPivot = new THREE.Group();
    headPivot.position.set(2.15, 2.05, 0);
    group.add(headPivot);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.05, 1.25), hideMat.clone());
    skull.position.set(0.55, 0.08, 0);
    skull.castShadow = true;
    headPivot.add(skull);
    bodyParts.push(skull);

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.42, 0.98), bellyMat.clone());
    jaw.position.set(0.52, -0.45, 0);
    jaw.rotation.z = -0.12;
    headPivot.add(jaw);
    bodyParts.push(jaw);

    // 頭部の結晶冠＆前方に伸びた鋭い角（左右2本＋中央主角）
    const mainHorn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.85, 5), crystalMat);
    mainHorn.rotation.z = -Math.PI / 2 + 0.28;
    mainHorn.position.set(1.55, 0.65, 0);
    mainHorn.castShadow = true;
    headPivot.add(mainHorn);

    for (const side of [1, -1]) {
      const sideHorn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.45, 5), crystalMat);
      sideHorn.rotation.z = -Math.PI / 2 + 0.38;
      sideHorn.rotation.y = side * -0.22;
      sideHorn.position.set(1.15, 0.62, side * 0.48);
      sideHorn.castShadow = true;
      headPivot.add(sideHorn);
    }

    // 鋭く黄色に発光する目
    const eyeGeo = new THREE.SphereGeometry(0.13, 10, 10);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(0.95, 0.25, 0.62);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.95, 0.25, -0.62);
    headPivot.add(eyeL, eyeR);

    // 4. 発達した6本の脚（前脚2・中脚2・後脚2）
    const legPivots = [];
    const legPositions = [
      { x: 1.35,  z: 1.05,  pair: 0 }, // 左前脚
      { x: 1.35,  z: -1.05, pair: 0 }, // 右前脚
      { x: -0.25, z: 1.12,  pair: 1 }, // 左中脚
      { x: -0.25, z: -1.12, pair: 1 }, // 右中脚
      { x: -1.75, z: 1.02,  pair: 2 }, // 左後脚
      { x: -1.75, z: -1.02, pair: 2 }  // 右後脚
    ];
    for (const lp of legPositions) {
      const pivot = new THREE.Group();
      pivot.position.set(lp.x, 1.35, lp.z);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.85, 8), hideMat.clone());
      upper.position.set(0, -0.35, 0);
      upper.castShadow = true;
      pivot.add(upper);
      bodyParts.push(upper);

      // 脚の結晶ガード
      const legCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.65, 5), crystalMat);
      legCrystal.position.set(-0.08, -0.25, lp.z > 0 ? 0.22 : -0.22);
      legCrystal.rotation.z = 0.45;
      pivot.add(legCrystal);

      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.72, 8), bellyMat.clone());
      lower.position.set(0.05, -0.95, 0);
      lower.castShadow = true;
      pivot.add(lower);
      bodyParts.push(lower);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.45), clawMat);
      foot.position.set(0.12, -1.28, 0);
      foot.castShadow = true;
      pivot.add(foot);

      group.add(pivot);
      legPivots.push({ pivot, pair: lp.pair, side: lp.z > 0 ? 1 : -1 });
    }

    // 5. 長く太い尻尾＆先端の蓄電器官
    const tailPivots = [];
    let parentTail = group;
    for (let i = 0; i < 3; i++) {
      const tp = new THREE.Group();
      tp.position.set(i === 0 ? -2.35 : -1.55, i === 0 ? 1.72 : 0.08, 0);

      const r1 = 0.62 - i * 0.14;
      const r2 = 0.78 - i * 0.14;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, 1.65, 10), hideMat.clone());
      seg.rotation.z = Math.PI / 2 - 0.12;
      seg.position.set(-0.78, 0.06, 0);
      seg.castShadow = true;
      tp.add(seg);
      bodyParts.push(seg);

      // 尻尾の結晶トゲ
      const tSpike = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.95, 5), crystalMat);
      tSpike.position.set(-0.75, 0.55, 0);
      tSpike.rotation.z = 0.35;
      tp.add(tSpike);

      // 先端節に黄金に輝く「蓄電器官」を装着
      if (i === 2) {
        const organ = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), thunderMat);
        organ.scale.set(1.45, 0.85, 0.85);
        organ.position.set(-1.65, 0.15, 0);
        tp.add(organ);
      }

      parentTail.add(tp);
      tailPivots.push(tp);
      parentTail = tp;
    }

    // 6. 遺跡崩しで降ってくる遺跡の石材・瓦礫メッシュ（最大4個）
    const debrisMeshes = [];
    const debrisMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 });
    for (let d = 0; d < 4; d++) {
      const deb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), debrisMat);
      deb.visible = false;
      group.add(deb);
      debrisMeshes.push(deb);
    }

    group.userData = {
      bodyParts,
      crystalMat,
      thunderMat,
      eyeMat,
      headPivot,
      legPivots,
      tailPivots,
      debrisMeshes
    };

    return group;
  }

  // 遺雷獣 ヴァルゼクト 登録
  DB.registerMonster({
    species: 'valzekt',
    name: '遺雷獣 ヴァルゼクト',
    maxHp: 6500,
    w: 235,
    h: 165,
    d: 130,
    staggerThreshold: 260,
    stunThreshold: 290,
    // 火:10(0.6), 水:40(1.25), 雷:10(0.6), 氷:50(1.45), 龍:30(1.0)
    weakness: { fire: 0.6, water: 1.25, thunder: 0.6, ice: 1.45, dragon: 1.0 },

    onCreate(m) {
      m.custom.vlz = {
        animTick: 0,
        isRage: false,
        rageTriggered: false,
        currentSwingId: 0,
        justTailSwept: false,
        debrisList: [] // { x, y, z, vy, active }
      };
    },

    onUpdate(m, ctx) {
      const vz = m.custom.vlz;
      vz.animTick++;

      // 遺跡崩しで降ってくる瓦礫の落下・着弾判定
      for (const deb of vz.debrisList) {
        if (!deb.active) continue;
        deb.y += deb.vy;
        deb.vy += 0.55;
        if (deb.y >= ctx.GROUND_Y) {
          deb.active = false;
          ctx.sound.playSE('slash_heavy');
          ctx.renderer.addShake(4);
          ctx.combat.addParticles(deb.x, ctx.GROUND_Y - 8, '#a8a29e', 10, 4.2, deb.z);
          ctx.combat.addParticles(deb.x, ctx.GROUND_Y - 12, '#facc15', 5, 3.5, deb.z);
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: deb.x - 55,
            y: ctx.GROUND_Y,
            z: deb.z,
            w: 110,
            h: 85,
            d: 100,
            damage: 18
          };
          vz.debrisHitTimer = 6;
        }
      }
      if (vz.debrisHitTimer > 0) {
        vz.debrisHitTimer--;
        if (vz.debrisHitTimer <= 0 && m.state === 'idle') {
          m.attackHitbox = null;
        }
      }

      // HP 60%以下で怒り移行（背中の紫黒結晶が黄金に強く発光し、全身に電流が走る！）
      if (!vz.rageTriggered && m.hp <= m.maxHp * 0.6) {
        vz.rageTriggered = true;
        vz.isRage = true;
        m.atkMult = 1.18;
        m.state = 'rage_roar';
        m.stateTimer = 42;
        m.vx = 0;
        m.vz = 0;
        m.attackHitbox = null;
        ctx.sound.playSE('roar');
        ctx.renderer.addShake(8);
        const cx = m.x + m.w / 2;
        const cy = m.y - m.h * 0.6;
        ctx.combat.addParticles(cx, cy, '#facc15', 26, 6.0, m.z || 0);
        ctx.combat.addParticles(cx, cy, '#a855f7', 16, 4.8, m.z || 0);
        ctx.combat.addText('⚡ 遺雷獣ヴァルゼクト 怒り状態！雷気活性化！', cx, m.y - m.h - 28, '#facc15', 20, m.z || 0);
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      const found = window.ENTITY.findNearestTarget(m, ctx.players);
      if (!found) {
        m.vx *= 0.8;
        m.vz *= 0.8;
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      const { target, dx, dz } = found;
      const absDx = Math.abs(dx);
      const absDz = Math.abs(dz);
      const spdMult = vz.isRage ? 1.22 : 1.0;

      // --- 0. 怒り移行咆哮 ---
      if (m.state === 'rage_roar') {
        m.vx = 0;
        m.vz = 0;
        m.stateTimer--;
        if (m.stateTimer % 4 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, m.y - 50, '#fde047', 6, 4.5, m.z || 0);
        }
        if (m.stateTimer <= 0) m.state = 'idle';
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 1. 雷角突き（角に雷を集中させ、前方へ直線突進） ---
      if (m.state === 'horn_windup') {
        m.vx *= 0.72;
        m.vz *= 0.72;
        if (absDx > 20) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer % 4 === 0) {
          const hornX = m.facing === 1 ? m.x + m.w : m.x;
          ctx.combat.addParticles(hornX, m.y - m.h * 0.55, '#facc15', 5, 3.5, m.z || 0);
        }
        if (m.stateTimer <= 0) {
          m.state = 'horn_charge';
          m.stateTimer = 32;
          vz.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('slash_heavy');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'horn_charge') {
        m.vx = m.facing * 12.2 * spdMult;
        m.vz = 0; // 直線的な突進
        m.stateTimer--;

        m.attackHitbox = {
          swingId: vz.currentSwingId,
          x: m.facing === 1 ? m.x + 20 : m.x - 35,
          y: m.y,
          z: m.z || 0,
          w: m.w + 15,
          h: m.h * 0.85,
          d: m.d * 0.9,
          damage: 22
        };

        if (vz.animTick % 2 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, m.y - 45, '#fde047', 4, 3.8, m.z || 0);
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = vz.isRage ? 30 : 42;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 2. 雷尾薙ぎ（尻尾に雷をまとわせ、周囲を大きく薙ぎ払う） ---
      if (m.state === 'tail_sweep') {
        m.vx *= 0.78;
        m.vz *= 0.78;
        m.stateTimer--;

        if (m.stateTimer === 16) {
          ctx.sound.playSE('slash_heavy');
          ctx.renderer.addShake(4);
          const sweepW = 195;
          const tailX = m.facing === 1 ? m.x - sweepW + 30 : m.x + m.w - 30;
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: tailX,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: sweepW,
            h: 95,
            d: 185,
            damage: 20
          };
          ctx.combat.addParticles(tailX + sweepW / 2, ctx.GROUND_Y - 25, '#facc15', 14, 4.8, m.z || 0);
        } else if (m.stateTimer < 8) {
          m.attackHitbox = null;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = vz.isRage ? 28 : 40;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 3. 全身放電（背中の結晶から周囲一帯へ雷放出 → 放出後に明確な反撃チャンス！） ---
      if (m.state === 'discharge_windup') {
        m.vx *= 0.7;
        m.vz *= 0.7;
        m.stateTimer--;
        if (m.stateTimer % 3 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, m.y - m.h * 0.85, '#facc15', 6, 4.0, m.z || 0);
        }
        if (m.stateTimer <= 0) {
          m.state = 'discharge_burst';
          m.stateTimer = 18;
          vz.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('crit');
          ctx.renderer.addShake(8);
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'discharge_burst') {
        m.vx = 0;
        m.vz = 0;
        m.stateTimer--;

        // 怒り状態では全身放電の範囲が大きく広がる！
        const rangeExpand = vz.isRage ? 135 : 85;
        m.attackHitbox = {
          swingId: vz.currentSwingId,
          x: m.x - rangeExpand,
          y: ctx.GROUND_Y,
          z: m.z || 0,
          w: m.w + rangeExpand * 2,
          h: m.h + 45,
          d: m.d + rangeExpand * 2,
          damage: vz.isRage ? 26 : 21
        };

        if (m.stateTimer % 2 === 0) {
          const cx = m.x + m.w / 2;
          const cz = m.z || 0;
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI * 2 * i) / 6 + m.stateTimer * 0.3;
            const r = rangeExpand + 60;
            ctx.combat.addParticles(
              cx + Math.cos(ang) * r,
              ctx.GROUND_Y - 25 - Math.random() * 55,
              '#fde047',
              3,
              4.5,
              cz + Math.sin(ang) * r
            );
          }
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          // 雷を放出した直後には反撃の隙（硬直）が生まれる！
          m.state = 'discharge_fatigue';
          m.stateTimer = vz.isRage ? 54 : 64;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'discharge_fatigue') {
        m.vx = 0;
        m.vz = 0;
        m.stateTimer--;
        if (m.stateTimer <= 0) m.state = 'idle';
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 4. 遺跡崩し（建造物を叩き砕き、頭上から遺跡の残骸を降らせる） ---
      if (m.state === 'ruin_smash') {
        m.vx *= 0.72;
        m.vz *= 0.72;
        if (absDx > 20) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;

        if (m.stateTimer === 18) {
          ctx.sound.playSE('slash_heavy');
          ctx.renderer.addShake(7);
          const slamX = m.facing === 1 ? m.x + m.w + 20 : m.x - 20;
          ctx.combat.addParticles(slamX, ctx.GROUND_Y - 10, '#a8a29e', 16, 5.0, m.z || 0);

          // ターゲット周辺に3〜4個の遺跡残骸を召喚して落下させる
          const count = vz.isRage ? 4 : 3;
          vz.debrisList = [];
          for (let i = 0; i < count; i++) {
            const offsetX = (i - (count - 1) / 2) * 115 + (Math.random() - 0.5) * 40;
            const offsetZ = (Math.random() - 0.5) * 120;
            vz.debrisList.push({
              x: (target.x + target.w / 2) + offsetX,
              y: ctx.GROUND_Y - 340 - i * 45,
              z: (target.z || 0) + offsetZ,
              vy: 3.5,
              active: true
            });
          }
        }

        if (m.stateTimer <= 0) {
          m.state = 'cooldown';
          m.stateTimer = vz.isRage ? 30 : 42;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 5. 雷跳躍突進（六本の脚で大きく跳び、雷をまとったまま着地する） ---
      if (m.state === 'leap_windup') {
        m.vx *= 0.7;
        m.vz *= 0.7;
        if (absDx > 20) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          m.state = 'leap_air';
          m.stateTimer = 46;
          m.vy = -14.5;
          m.vx = Math.max(-13, Math.min(13, dx / 24));
          m.vz = Math.max(-5.5, Math.min(5.5, dz / 24));
          vz.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('dodge');
          ctx.combat.addParticles(m.x + m.w / 2, ctx.GROUND_Y - 8, '#facc15', 14, 4.5, m.z || 0);
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'leap_air') {
        m.stateTimer--;
        m.attackHitbox = {
          swingId: vz.currentSwingId,
          x: m.x,
          y: m.y,
          z: m.z || 0,
          w: m.w,
          h: m.h,
          d: m.d + 25,
          damage: 22
        };

        if (vz.animTick % 2 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, m.y - m.h * 0.4, '#fde047', 4, 3.8, m.z || 0);
        }

        if (m.y >= ctx.GROUND_Y - 2 && m.vy >= 0 && m.stateTimer < 38) {
          m.y = ctx.GROUND_Y;
          m.vy = 0;
          m.vx = 0;
          m.vz = 0;
          m.state = 'leap_land';
          m.stateTimer = 14;
          ctx.sound.playSE('crit');
          ctx.renderer.addShake(9);
          ctx.combat.addParticles(m.x + m.w / 2, ctx.GROUND_Y - 10, '#facc15', 26, 6.5, m.z || 0);
          m.attackHitbox = {
            swingId: vz.currentSwingId,
            x: m.x - 75,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: m.w + 150,
            h: 95,
            d: m.d + 130,
            damage: 25
          };
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'leap_land') {
        m.vx = 0;
        m.vz = 0;
        m.stateTimer--;
        if (m.stateTimer <= 6) m.attackHitbox = null;
        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = vz.isRage ? 34 : 46;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 6. 硬直（クールダウン） ---
      if (m.state === 'cooldown') {
        m.vx *= 0.8;
        m.vz *= 0.8;
        m.stateTimer--;
        if (m.stateTimer <= 0) m.state = 'idle';
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 7. 六脚獣の重厚な移動＆攻撃選択 ---
      const isBehind = (m.facing === 1 && dx < -35) || (m.facing === -1 && dx > 35);
      if (isBehind && absDx < 200 && absDz < 130 && !vz.justTailSwept) {
        vz.justTailSwept = true;
        m.state = 'tail_sweep';
        m.stateTimer = vz.isRage ? 24 : 30;
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (absDx > 20) {
        m.facing = dx > 0 ? 1 : -1;
      }

      // 近距離：全身放電 or 雷尾薙ぎ
      if (absDx < 175 && absDz < 95) {
        vz.justTailSwept = false;
        if (Math.random() < 0.52) {
          m.state = 'discharge_windup';
          m.stateTimer = vz.isRage ? 22 : 28;
        } else {
          m.state = 'tail_sweep';
          m.stateTimer = vz.isRage ? 24 : 30;
        }
      } else if (absDx >= 190 && absDx < 480 && absDz < 95 && Math.random() < 0.048) {
        // 中距離：雷角突き or 雷跳躍突進
        vz.justTailSwept = false;
        if (Math.random() < 0.55) {
          m.state = 'horn_windup';
          m.stateTimer = vz.isRage ? 20 : 26;
        } else {
          m.state = 'leap_windup';
          m.stateTimer = vz.isRage ? 20 : 26;
        }
      } else if (absDx >= 280 && absDx < 660 && Math.random() < 0.04) {
        // 遠距離：遺跡崩し（残骸落下攻撃）
        vz.justTailSwept = false;
        m.state = 'ruin_smash';
        m.stateTimer = vz.isRage ? 28 : 34;
      } else {
        // 6本の脚で這うように重厚追跡
        const walkSpd = 3.1 * spdMult;
        m.vx = (absDx > 20 ? m.facing : 0) * walkSpd;
        m.vz = absDz > 10 ? Math.sign(dz) * Math.min(2.5 * spdMult, absDz * 0.1) : 0;
        m.state = 'walk';
      }

      window.ENTITY.stepMonsterPhysics(m, ctx);
      return true;
    },

    // Three.js カスタム3D描画＆怒り発光・六脚歩行アニメーション
    onDraw(m, R) {
      if (!R.scene) return false;
      const key = 'monster_' + m.uid;
      let group = R.entityMeshes.get(key);

      if (!group) {
        group = buildValzektMesh();
        group.scale.set(1.35, 1.35, 1.35);
        R.scene.add(group);
        R.entityMeshes.set(key, group);
      }

      const pos = R.toWorldPos(m.x + m.w / 2, m.y, m.z || 0);
      group.position.copy(pos);
      group.rotation.y = m.facing === 1 ? 0 : Math.PI;
      group.rotation.z = 0;

      const ud = group.userData;
      const vz = m.custom.vlz || { animTick: Date.now() * 0.05, isRage: false, debrisList: [] };
      if (window.NET && !window.NET.isHost()) {
        vz.animTick++;
        if (m.hp <= m.maxHp * 0.6) vz.isRage = true;
      }
      const t = vz.animTick * (vz.isRage ? 0.22 : 0.16);

      // 怒り状態：背中の紫黒結晶が黄金に強く発光し、目もより強く輝き全身に電流が走る！
      if (vz.isRage) {
        const pulse = 2.0 + Math.sin(t * 3.5) * 0.6;
        ud.crystalMat.color.setHex(0xfacc15);
        ud.crystalMat.emissive.setHex(0xeab308);
        ud.crystalMat.emissiveIntensity = pulse;

        ud.eyeMat.color.setHex(0xffffff);
        ud.eyeMat.emissive.setHex(0xfacc15);
        ud.eyeMat.emissiveIntensity = 3.0;

        ud.thunderMat.emissiveIntensity = 2.6;

        if (R.ctx && window.COMBAT && Math.floor(vz.animTick) % 5 === 0) {
          window.COMBAT.addParticles(
            m.x + m.w * (0.15 + Math.random() * 0.7),
            m.y - m.h * (0.35 + Math.random() * 0.55),
            Math.random() < 0.7 ? '#facc15' : '#fef08a',
            1,
            2.6,
            (m.z || 0) + (Math.random() - 0.5) * 90
          );
        }
      } else {
        ud.crystalMat.color.setHex(0x2e1065);
        ud.crystalMat.emissive.setHex(0x4c1d95);
        ud.crystalMat.emissiveIntensity = 0.45 + Math.sin(t) * 0.15;

        ud.eyeMat.color.setHex(0xfef08a);
        ud.eyeMat.emissive.setHex(0xfacc15);
        ud.eyeMat.emissiveIntensity = 1.6;

        ud.thunderMat.emissiveIntensity = 1.4;
      }

      // 六脚（3対）の交互クロール歩行モーション
      const isMoving = m.state === 'walk' || m.state === 'horn_charge';
      const legFreq = m.state === 'horn_charge' ? 2.6 : 1.3;
      for (const leg of ud.legPivots) {
        if (m.state === 'leap_air') {
          leg.pivot.rotation.z = leg.pair === 0 ? 0.75 : -0.65;
        } else if (isMoving) {
          // 昆虫・六脚獣らしい三脚支持歩行（左右＋前後で位相をずらす）
          const phase = (leg.pair % 2 === 0 ? 0 : Math.PI) + (leg.side > 0 ? 0 : Math.PI);
          leg.pivot.rotation.z = Math.sin(t * legFreq + phase) * 0.42;
        } else {
          leg.pivot.rotation.z = 0;
        }
      }

      // アクションごとの頭・角・尻尾モーション
      if (m.state === 'horn_windup' || m.state === 'horn_charge') {
        ud.headPivot.rotation.z = -0.32; // 鋭い角を前方へ突き出す
      } else if (m.state === 'tail_sweep') {
        group.rotation.y += m.stateTimer > 16 ? 0.45 : -0.65;
        ud.tailPivots.forEach((tp, idx) => {
          tp.rotation.y = (m.stateTimer > 16 ? 0.4 : -0.6) * (idx + 1) * 0.45;
        });
      } else if (m.state === 'discharge_windup' || m.state === 'discharge_burst') {
        ud.headPivot.rotation.z = 0.35;
        group.position.y += Math.sin(t * 5) * 0.08;
      } else if (m.state === 'discharge_fatigue' || m.state === 'stagger') {
        // 放電後の反撃チャンス（頭を垂れて息を整える）
        ud.headPivot.rotation.z = -0.45 + Math.sin(t * 1.5) * 0.06;
      } else if (m.state === 'ruin_smash') {
        ud.headPivot.rotation.z = m.stateTimer > 18 ? 0.35 : -0.35;
      } else {
        ud.headPivot.rotation.z = Math.sin(t * 0.6) * 0.05;
        ud.tailPivots.forEach((tp, idx) => {
          tp.rotation.y = Math.sin(t * 1.0 - idx * 0.55) * 0.18;
        });
      }

      // 遺跡崩しの落下瓦礫3D描画
      for (let i = 0; i < ud.debrisMeshes.length; i++) {
        const mesh = ud.debrisMeshes[i];
        const deb = vz.debrisList && vz.debrisList[i];
        if (deb && deb.active) {
          mesh.visible = true;
          const wPos = R.toWorldPos(deb.x, deb.y, deb.z);
          mesh.position.copy(group.worldToLocal(wPos.clone()));
          mesh.rotation.x += 0.12;
          mesh.rotation.y += 0.15;
        } else {
          mesh.visible = false;
        }
      }

      // 被弾時の白フラッシュ
      const flashHex = m.flashTimer > 0 ? 0x777777 : 0x000000;
      for (const part of ud.bodyParts) {
        if (part.material && part.material.emissive) {
          part.material.emissive.setHex(flashHex);
        }
      }

      // 頭上モンスター名表示
      if (R.ctx) {
        const scr = R.worldToScreen(m.x + m.w / 2, m.y - m.h - 24, m.z || 0);
        R.ctx.fillStyle = vz.isRage ? '#facc15' : '#e9d5ff';
        R.ctx.font = 'bold 14px sans-serif';
        R.ctx.textAlign = 'center';
        R.ctx.fillText(m.name, scr.x, scr.y);
        R.ctx.textAlign = 'left';
      }

      return true;
    }
  });
})();