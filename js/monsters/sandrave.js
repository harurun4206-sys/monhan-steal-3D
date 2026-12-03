/**
 * js/monsters/sandrave.js
 * 大砂の耳獣「サンドラーヴ」3Dモデル・AI・怒り変身演出・基本データ定義
 */
(function () {
  const DB = window.GAME_DB;

  // サンドラーヴ専用3Dモデル構築（巨大な耳・ふさふさの長尾・四足俊敏獣フォルム）
  function buildSandraveMesh() {
    const group = new THREE.Group();

    // 怒り状態時に色味を動的に切り替えるため、共有マテリアルとして保持
    const furMainMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc, // 通常時：白砂のような純白の毛並み
      roughness: 0.65,
      metalness: 0.08
    });
    const furSubMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0, // 胸部・耳内側・尾先のアクセント毛並み
      roughness: 0.58,
      metalness: 0.1
    });
    const earInnerMat = new THREE.MeshStandardMaterial({
      color: 0xfed7aa, // 耳の内側（通常時は淡い砂桃色、怒り時は暗紅へ）
      roughness: 0.5
    });
    const clawMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.35
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15, // 通常時：鋭い黄色の瞳
      emissive: 0xeab308,
      emissiveIntensity: 1.4
    });

    // 1. 俊敏で引き締まった四足獣の胴体
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 1.35, 0);
    group.add(torsoGroup);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 14), furMainMat);
    chest.scale.set(1.35, 0.92, 0.88);
    chest.position.set(0.65, 0.12, 0);
    chest.castShadow = true;
    torsoGroup.add(chest);

    // 胸元のふさふさ襟巻き毛
    const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.88, 14, 12), furSubMat);
    ruff.scale.set(1.05, 0.95, 0.96);
    ruff.position.set(1.15, 0.22, 0);
    ruff.castShadow = true;
    torsoGroup.add(ruff);

    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.84, 1.85, 14), furMainMat);
    abdomen.rotation.z = Math.PI / 2;
    abdomen.position.set(-0.55, 0.06, 0);
    abdomen.castShadow = true;
    torsoGroup.add(abdomen);

    // 2. 頭部・鋭いマズル・特徴的な巨大耳（左右独立可動）
    const headPivot = new THREE.Group();
    headPivot.position.set(1.65, 0.62, 0);
    torsoGroup.add(headPivot);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), furMainMat);
    skull.scale.set(1.18, 0.92, 0.98);
    skull.position.set(0.25, 0.08, 0);
    skull.castShadow = true;
    headPivot.add(skull);

    // 頬の飾り毛（左右）
    for (const side of [1, -1]) {
      const cheekTuft = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 6), furSubMat);
      cheekTuft.position.set(0.05, -0.05, side * 0.56);
      cheekTuft.rotation.z = 0.85;
      cheekTuft.rotation.x = side * 0.45;
      headPivot.add(cheekTuft);
    }

    // 精悍なキツネ・フェネック風の細長いマズル
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 8), furSubMat);
    snout.rotation.z = -Math.PI / 2;
    snout.scale.set(0.85, 1.0, 0.82);
    snout.position.set(0.95, -0.02, 0);
    snout.castShadow = true;
    headPivot.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), clawMat);
    nose.position.set(1.42, 0.02, 0);
    headPivot.add(nose);

    // 鋭い双眸（怒り時に深紅へ発光変化）
    const eyeGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.scale.set(1.2, 0.85, 0.9);
    eyeL.position.set(0.62, 0.22, 0.36);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.scale.set(1.2, 0.85, 0.9);
    eyeR.position.set(0.62, 0.22, -0.36);
    headPivot.add(eyeL, eyeR);

    // 巨大な耳（頭部に対して非常に大きく、先端が外側に開く）
    function createGiantEar(side) {
      const earPivot = new THREE.Group();
      earPivot.position.set(0.12, 0.48, side * 0.32);

      // 外耳（大きな三角錐を平たく加工）
      const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.56, 2.35, 6), furMainMat);
      outerEar.scale.set(0.45, 1.0, 1.15);
      outerEar.position.set(-0.08, 1.12, side * 0.24);
      outerEar.rotation.x = side * 0.34; // 先端が外側に開く
      outerEar.rotation.z = 0.14;
      outerEar.castShadow = true;
      earPivot.add(outerEar);

      // 内耳プレート
      const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.95, 6), earInnerMat);
      innerEar.scale.set(0.35, 1.0, 0.95);
      innerEar.position.set(0.03, 1.05, side * 0.22);
      innerEar.rotation.x = side * 0.34;
      innerEar.rotation.z = 0.14;
      earPivot.add(innerEar);

      return earPivot;
    }

    const earLeft = createGiantEar(1);
    const earRight = createGiantEar(-1);
    headPivot.add(earLeft, earRight);

    // 3. 四足歩行の俊敏な脚（前脚2本・発達した後脚2本）
    const frontLegs = [];
    const backLegs = [];
    for (const side of [1, -1]) {
      // 前脚
      const flPivot = new THREE.Group();
      flPivot.position.set(1.05, 1.15, side * 0.56);
      const flUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.65, 8), furMainMat);
      flUpper.position.set(0, -0.3, 0);
      flUpper.castShadow = true;
      flPivot.add(flUpper);

      const flLower = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.62, 8), furSubMat);
      flLower.position.set(0.04, -0.82, 0);
      flLower.castShadow = true;
      flPivot.add(flLower);

      const fPaw = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), clawMat);
      fPaw.scale.set(1.3, 0.65, 1.0);
      fPaw.position.set(0.1, -1.1, 0);
      flPivot.add(fPaw);

      group.add(flPivot);
      frontLegs.push(flPivot);

      // 発達した跳躍力を持つ後脚
      const blPivot = new THREE.Group();
      blPivot.position.set(-1.05, 1.25, side * 0.62);
      const blThigh = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 10), furMainMat);
      blThigh.scale.set(0.95, 1.35, 0.82);
      blThigh.position.set(-0.08, -0.28, 0);
      blThigh.rotation.z = 0.25;
      blThigh.castShadow = true;
      blPivot.add(blThigh);

      const blShin = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.78, 8), furSubMat);
      blShin.position.set(-0.12, -0.85, 0);
      blShin.rotation.z = -0.18;
      blShin.castShadow = true;
      blPivot.add(blShin);

      const bPaw = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), clawMat);
      bPaw.scale.set(1.35, 0.65, 1.0);
      bPaw.position.set(0.02, -1.2, 0);
      blPivot.add(bPaw);

      group.add(blPivot);
      backLegs.push(blPivot);
    }

    // 4. 体長に匹敵する超ボリュームのふさふさ尻尾（3節＋逆立つトゲ毛パーツ）
    const tailPivots = [];
    const bristleMeshes = [];
    let parentTail = torsoGroup;
    for (let i = 0; i < 3; i++) {
      const tp = new THREE.Group();
      tp.position.set(i === 0 ? -1.35 : -1.25, i === 0 ? 0.15 : 0.08, 0);

      const radius = i === 0 ? 0.48 : (i === 1 ? 0.62 : 0.44);
      const len = i === 2 ? 1.55 : 1.35;
      const tailSeg = new THREE.Mesh(
        i === 2 ? new THREE.ConeGeometry(radius, len, 10) : new THREE.SphereGeometry(radius, 12, 10),
        i === 2 ? furSubMat : furMainMat
      );
      if (i === 2) {
        tailSeg.rotation.z = Math.PI / 2 - 0.18;
        tailSeg.position.set(-0.72, 0.12, 0);
      } else {
        tailSeg.scale.set(1.65, 0.95, 0.95);
        tailSeg.position.set(-0.62, 0.06, 0);
      }
      tailSeg.castShadow = true;
      tp.add(tailSeg);

      // 怒り時に逆立つ尻尾の毛束
      for (const side of [1, -1]) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.68, 5), furSubMat);
        spike.position.set(-0.55, 0.38, side * 0.25);
        spike.rotation.z = 0.65;
        spike.rotation.x = side * 0.4;
        spike.visible = false; // 通常時は伏せていて、怒り時に逆立つ！
        tp.add(spike);
        bristleMeshes.push(spike);
      }

      parentTail.add(tp);
      tailPivots.push(tp);
      parentTail = tp;
    }

    // 怒り状態専用の暗黒＆紅眼カラー反映ヘルパー
    function applyRageVisual(isRage, isFlash) {
      if (isFlash) {
        furMainMat.emissive.setHex(0x666666);
        furSubMat.emissive.setHex(0x666666);
      } else if (isRage) {
        furMainMat.color.setHex(0x1f2430); // 全身の白毛が漆黒に変化
        furSubMat.color.setHex(0x374151);  // チャコールグレーの飾り毛
        earInnerMat.color.setHex(0x7f1d1d);
        furMainMat.emissive.setHex(0x1e1b4b);
        furSubMat.emissive.setHex(0x1e1b4b);
        eyeMat.color.setHex(0xff1e42);     // 鮮烈な紅眼！
        eyeMat.emissive.setHex(0xdc2626);
        eyeMat.emissiveIntensity = 2.4;
      } else {
        furMainMat.color.setHex(0xf8fafc); // 通常時：純白
        furSubMat.color.setHex(0xe2e8f0);
        earInnerMat.color.setHex(0xfed7aa);
        furMainMat.emissive.setHex(0x000000);
        furSubMat.emissive.setHex(0x000000);
        eyeMat.color.setHex(0xfacc15);     // 通常時：黄色の瞳
        eyeMat.emissive.setHex(0xeab308);
        eyeMat.emissiveIntensity = 1.4;
      }
      for (const sp of bristleMeshes) {
        sp.visible = isRage;
      }
    }

    group.userData = {
      torsoGroup,
      headPivot,
      earLeft,
      earRight,
      frontLegs,
      backLegs,
      tailPivots,
      applyRageVisual
    };

    return group;
  }

  // 大砂の耳獣 サンドラーヴ 登録
  DB.registerMonster({
    species: 'sandrave',
    name: '大砂の耳獣 サンドラーヴ',
    maxHp: 5500,
    w: 280,
    h: 195,
    d: 145,
    staggerThreshold: 195,
    stunThreshold: 220,
    // 火:✕(0), 水:50(1.4), 雷:25(0.8), 氷:30(1.0), 龍:30(1.0)
    weakness: { fire: 0, water: 1.4, thunder: 0.8, ice: 1.0, dragon: 1.0 },

    onCreate(m) {
      m.custom.snd = {
        animTick: 0,
        isRage: false,
        rageCount: 0,
        rageTimer: 0,
        currentSwingId: 0,
        justTailSwept: false
      };
    },

    onUpdate(m, ctx) {
      const sd = m.custom.snd;
      sd.animTick++;

      // 怒りタイマー減算（通常時へ戻ると再度怒り移行可能）
      if (sd.isRage) {
        sd.rageTimer--;
        if (sd.rageTimer <= 0) {
          sd.isRage = false;
          m.atkMult = 1.0;
        }
      }

      // HP65%以下で初回怒り移行、以降は一定間隔で怒り再発動
      const hpRatio = m.hp / m.maxHp;
      const canTriggerRage = !sd.isRage && m.state === 'idle' && (
        (sd.rageCount === 0 && hpRatio <= 0.65) ||
        (sd.rageCount > 0 && hpRatio <= 0.45 && Math.random() < 0.015)
      );

      if (canTriggerRage) {
        sd.isRage = true;
        sd.rageCount++;
        sd.rageTimer = 1500; // 約25秒間の怒り状態
        m.atkMult = 1.12;    // ☆1なので攻撃力は控えめ上昇（速度・頻度がメイン）
        m.state = 'rage_roar';
        m.stateTimer = 36;
        m.vx = 0;
        m.vz = 0;
        m.attackHitbox = null;
        ctx.sound.playSE('roar');
        ctx.renderer.addShake(6);
        // 怒り移行の瞬間：紅眼フラッシュ＆黒霧・砂塵パーティクル演出！
        const cx = m.x + m.w / 2;
        const cy = m.y - m.h * 0.65;
        ctx.combat.addParticles(cx + m.facing * 50, cy - 12, '#ef4444', 18, 4.5, m.z || 0);
        ctx.combat.addParticles(cx, cy, '#1e1b4b', 22, 5.2, m.z || 0);
        ctx.combat.addText('怒り状態！紅眼の白獣', cx, m.y - m.h - 24, '#f43f5e', 18, m.z || 0);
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
      const spdScale = sd.isRage ? 1.24 : 1.0;

      // --- 0. 怒り移行咆哮モーション ---
      if (m.state === 'rage_roar') {
        m.vx = 0;
        m.vz = 0;
        m.stateTimer--;
        if (m.stateTimer % 4 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, m.y - 30, '#dc2626', 4, 3.8, m.z || 0);
        }
        if (m.stateTimer <= 0) {
          m.state = 'idle';
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 1. 耳ビンタ（大きな耳を振り、前方〜側面を攻撃） ---
      if (m.state === 'ear_slap') {
        m.vx *= 0.76;
        m.vz *= 0.76;
        m.stateTimer--;

        if (m.stateTimer === 14) {
          m.vx = m.facing * 4.5 * spdScale;
          ctx.sound.playSE('slash_heavy');
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: m.facing === 1 ? m.x + m.w - 30 : m.x - 85,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: 115,
            h: 95,
            d: 130, // 大きな耳なので側面カバー範囲が広い
            damage: 16
          };
          ctx.combat.addParticles(m.x + m.w / 2 + m.facing * 55, ctx.GROUND_Y - 45, '#f8fafc', 9, 3.6, m.z || 0);
        } else if (m.stateTimer < 7) {
          m.attackHitbox = null;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = sd.isRage ? 22 : 34;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 2. 前脚ひっかき（前脚の爪で素早く攻撃） ---
      if (m.state === 'claw_swipe') {
        m.vx *= 0.78;
        m.vz *= 0.78;
        m.stateTimer--;

        if (m.stateTimer === 12) {
          m.vx = m.facing * 6.2 * spdScale;
          ctx.sound.playSE('slash');
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: m.facing === 1 ? m.x + m.w - 10 : m.x - 80,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: 90,
            h: 72,
            d: 75,
            damage: 14
          };
        } else if (m.stateTimer < 6) {
          m.attackHitbox = null;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = sd.isRage ? 18 : 28;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 3. 飛びかかり（距離を詰めながら高速跳躍体当たり） ---
      if (m.state === 'pounce_windup') {
        m.vx *= 0.7;
        m.vz *= 0.7;
        if (absDx > 15) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          m.state = 'pounce_attack';
          m.stateTimer = 26;
          m.vx = m.facing * (12.0 * spdScale);
          m.vz = Math.sign(dz) * Math.min(4.8, absDz * 0.14);
          m.vy = -7.8;
          sd.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('dodge');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'pounce_attack') {
        m.stateTimer--;
        m.attackHitbox = {
          swingId: sd.currentSwingId,
          x: m.x,
          y: m.y,
          z: m.z || 0,
          w: m.w,
          h: m.h,
          d: m.d + 16,
          damage: 19
        };

        if (m.stateTimer <= 0 || (m.stateTimer < 18 && m.y >= ctx.GROUND_Y - 1)) {
          m.vx *= 0.45;
          m.vz *= 0.45;
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = sd.isRage ? 24 : 40;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 4. 尻尾払い（長い尻尾を横に振る・怒り時は範囲拡大） ---
      if (m.state === 'tail_sweep') {
        m.vx *= 0.78;
        m.vz *= 0.78;
        m.stateTimer--;

        if (m.stateTimer === 14) {
          ctx.sound.playSE('slash_heavy');
          const sweepW = sd.isRage ? 165 : 135;
          const sweepD = sd.isRage ? 165 : 135;
          const tailX = m.facing === 1 ? m.x - sweepW + 25 : m.x + m.w - 25;
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: tailX,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: sweepW,
            h: 75,
            d: sweepD,
            damage: 15
          };
          ctx.combat.addParticles(tailX + sweepW / 2, ctx.GROUND_Y - 20, '#e2e8f0', 10, 3.8, m.z || 0);
        } else if (m.stateTimer < 7) {
          m.attackHitbox = null;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = sd.isRage ? 22 : 34;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 5. 砂煙攻撃（地面を蹴って砂煙を巻き上げ、視界を遮りつつ攻撃） ---
      if (m.state === 'sand_blast') {
        m.vx *= 0.72;
        m.vz *= 0.72;
        m.stateTimer--;

        if (m.stateTimer === 15) {
          ctx.sound.playSE('roar');
          ctx.renderer.addShake(3);
          const blastX = m.facing === 1 ? m.x + m.w - 10 : m.x - 165;
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: blastX,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: 175,
            h: 95,
            d: 140,
            damage: 14
          };
          // 視界を遮る濃密な砂嵐エフェクト
          for (let p = 0; p < 5; p++) {
            const px = blastX + 30 + p * 30;
            const pz = (m.z || 0) + (Math.random() - 0.5) * 90;
            ctx.combat.addParticles(px, ctx.GROUND_Y - 25 - Math.random() * 45, '#d97706', 8, 4.8, pz);
            ctx.combat.addParticles(px, ctx.GROUND_Y - 35 - Math.random() * 45, '#fde68a', 6, 4.2, pz);
          }
        } else if (m.stateTimer < 6) {
          m.attackHitbox = null;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = sd.isRage ? 24 : 36;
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

      // --- 7. 地上での俊敏な行動選択 ---
      const isBehind = (m.facing === 1 && dx < -30) || (m.facing === -1 && dx > 30);
      if (isBehind && absDx < 170 && absDz < 110 && !sd.justTailSwept) {
        sd.justTailSwept = true;
        m.state = 'tail_sweep';
        m.stateTimer = sd.isRage ? 22 : 28;
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (absDx > 16) {
        m.facing = dx > 0 ? 1 : -1;
      }

      // 中〜遠距離：飛びかかり（怒り時は頻度アップ！）
      const pounceChance = sd.isRage ? 0.055 : 0.028;
      if (absDx >= 175 && absDx <= 480 && absDz < 95 && Math.random() < pounceChance) {
        sd.justTailSwept = false;
        m.state = 'pounce_windup';
        m.stateTimer = sd.isRage ? 14 : 20;
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // 近〜中距離（砂煙攻撃 or 耳ビンタ or 前脚ひっかき）
      if (absDx < 185 && absDz < 80 && Math.random() < 0.025) {
        sd.justTailSwept = false;
        m.state = 'sand_blast';
        m.stateTimer = sd.isRage ? 22 : 28;
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (absDx < 130 && absDz < 68) {
        sd.justTailSwept = false;
        const r = Math.random();
        if (r < 0.45) {
          m.state = 'ear_slap';
          m.stateTimer = sd.isRage ? 20 : 26;
        } else if (r < 0.8) {
          m.state = 'claw_swipe';
          m.stateTimer = sd.isRage ? 18 : 24;
        } else {
          m.state = 'tail_sweep';
          m.stateTimer = sd.isRage ? 22 : 28;
        }
      } else {
        // 俊敏な四足ステップダッシュ
        const runSpeed = 4.2 * spdScale;
        m.vx = (absDx > 16 ? m.facing : 0) * runSpeed;
        m.vz = absDz > 10 ? Math.sign(dz) * Math.min(3.4 * spdScale, absDz * 0.14) : 0;
        m.state = 'walk';
      }

      window.ENTITY.stepMonsterPhysics(m, ctx);
      return true;
    },

    // Three.js カスタム3D描画＆怒り変身アニメーション
    onDraw(m, R) {
      if (!R.scene) return false;
      const key = 'monster_' + m.uid;
      let group = R.entityMeshes.get(key);

      if (!group) {
        group = buildSandraveMesh();
        group.scale.set(1.95, 1.95, 1.95);
        R.scene.add(group);
        R.entityMeshes.set(key, group);
      }

      const pos = R.toWorldPos(m.x + m.w / 2, m.y, m.z || 0);
      group.position.copy(pos);
      group.rotation.y = m.facing === 1 ? 0 : Math.PI;
      group.rotation.z = 0;

      const ud = group.userData;
      const sd = m.custom.snd || { animTick: Date.now() * 0.05, isRage: false };
      if (window.NET && !window.NET.isHost()) {
        sd.animTick++;
      }

      // 怒り状態の色変化（白→漆黒・黄眼→紅眼・尻尾逆立ち）
      if (ud.applyRageVisual) {
        ud.applyRageVisual(!!sd.isRage, m.flashTimer > 0);
      }

      const t = sd.animTick * (sd.isRage ? 0.24 : 0.18);

      // 怒り時は耳を後方に倒し、低い姿勢を取る！
      if (sd.isRage) {
        ud.torsoGroup.position.y = 1.15;
        ud.headPivot.position.y = 0.45;
        ud.earLeft.rotation.z = 0.72;
        ud.earRight.rotation.z = 0.72;
      } else {
        ud.torsoGroup.position.y = 1.35;
        ud.headPivot.position.y = 0.62;
        ud.earLeft.rotation.z = 0.08 + Math.sin(t * 0.8) * 0.05;
        ud.earRight.rotation.z = 0.08 - Math.sin(t * 0.8) * 0.05;
      }

      // アクション別モーション
      if (m.state === 'rage_roar') {
        ud.headPivot.rotation.z = 0.38;
        ud.earLeft.rotation.z = 0.85;
        ud.earRight.rotation.z = 0.85;
        group.position.y += Math.sin(t * 4) * 0.08;
      } else if (m.state === 'ear_slap') {
        const swing = m.stateTimer > 14 ? 0.75 : -0.95;
        ud.headPivot.rotation.y = swing;
        ud.earLeft.rotation.x = m.stateTimer > 14 ? 0.5 : -0.6;
        ud.earRight.rotation.x = m.stateTimer > 14 ? -0.5 : 0.6;
      } else if (m.state === 'claw_swipe') {
        ud.headPivot.rotation.y = 0;
        ud.frontLegs[0].rotation.z = m.stateTimer > 12 ? 0.9 : -1.1;
      } else if (m.state === 'pounce_attack') {
        group.rotation.z = m.vy < 0 ? 0.25 : -0.25;
        ud.frontLegs.forEach(fl => { fl.rotation.z = 0.85; });
        ud.backLegs.forEach(bl => { bl.rotation.z = -0.85; });
      } else if (m.state === 'tail_sweep') {
        group.rotation.y += m.stateTimer > 14 ? 0.4 : -0.65;
        ud.tailPivots.forEach((tp, idx) => {
          tp.rotation.y = (m.stateTimer > 14 ? 0.45 : -0.65) * (idx + 1) * 0.45;
        });
      } else if (m.state === 'sand_blast') {
        ud.frontLegs[0].rotation.z = -0.95;
        ud.headPivot.rotation.z = -0.25;
      } else {
        ud.headPivot.rotation.y = 0;
        ud.headPivot.rotation.z = Math.sin(t * 0.7) * 0.04;
        ud.earLeft.rotation.x = 0;
        ud.earRight.rotation.x = 0;

        // 四足走行・待機モーション
        if (m.state === 'walk') {
          ud.frontLegs[0].rotation.z = Math.sin(t * 1.6) * 0.65;
          ud.frontLegs[1].rotation.z = -Math.sin(t * 1.6) * 0.65;
          ud.backLegs[0].rotation.z = -Math.sin(t * 1.6) * 0.65;
          ud.backLegs[1].rotation.z = Math.sin(t * 1.6) * 0.65;
          ud.torsoGroup.position.y += Math.abs(Math.sin(t * 1.6)) * 0.14;
        } else {
          ud.frontLegs.forEach(fl => { fl.rotation.z = 0; });
          ud.backLegs.forEach(bl => { bl.rotation.z = 0; });
        }

        // ふさふさの長い尻尾の揺れ
        ud.tailPivots.forEach((tp, idx) => {
          tp.rotation.y = Math.sin(t * 1.2 - idx * 0.55) * 0.22;
          tp.rotation.z = 0.12 + Math.cos(t * 1.0 - idx * 0.4) * 0.08;
        });
      }

      // 頭上モンスター名表示（怒り時は紅蓮カラー）
      if (R.ctx) {
        const scr = R.worldToScreen(m.x + m.w / 2, m.y - m.h - 20, m.z || 0);
        R.ctx.fillStyle = sd.isRage ? '#fb7185' : '#f8fafc';
        R.ctx.font = 'bold 13px sans-serif';
        R.ctx.textAlign = 'center';
        R.ctx.fillText(m.name, scr.x, scr.y);
        R.ctx.textAlign = 'left';
      }

      return true;
    }
  });
})();