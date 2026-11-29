/**
 * js/monsters/tornagal.js
 * 帆跳竜「トルナガル」3Dモデル・AI・☆1クエスト「大空を舞う風の跳躍者」
 */
(function () {
  const DB = window.GAME_DB;

  // トルナガル専用3Dモデル構築（鮮やかなオレンジ×ターコイズの巨大な帆膜・飛竜フォルム）
  function buildTornagalMesh() {
    const group = new THREE.Group();

    // マテリアル定義（図鑑絵巻の配色を再現）
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xd6cdb8, // クリーム〜淡い砂色の鱗皮膚
      roughness: 0.62,
      metalness: 0.08
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0x3b7a75, // 体側のターコイズ青緑の縞・甲殻
      roughness: 0.58,
      metalness: 0.12
    });
    const sailOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xe67e22, // 鮮やかなオレンジ色の帆膜
      emissive: 0x7c2d12,
      emissiveIntensity: 0.18,
      roughness: 0.55,
      side: THREE.DoubleSide
    });
    const sailTealMat = new THREE.MeshStandardMaterial({
      color: 0x2a9d8f, // 帆膜のターコイズブルー帯
      roughness: 0.55,
      side: THREE.DoubleSide
    });
    const spineMat = new THREE.MeshStandardMaterial({
      color: 0x785638, // 帆を支える骨・トゲ
      roughness: 0.45,
      metalness: 0.2
    });
    const clawMat = new THREE.MeshStandardMaterial({
      color: 0x292524, // 鋭い黒褐色の鉤爪・クチバシ先端
      roughness: 0.35,
      metalness: 0.25
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.9
    });

    const bodyParts = [];

    // 1. 流線型のスマートな飛竜胴体
    const chest = new THREE.Mesh(new THREE.SphereGeometry(1.18, 16, 14), bodyMat.clone());
    chest.scale.set(1.45, 0.95, 0.85);
    chest.position.set(0.45, 1.95, 0);
    chest.rotation.z = 0.15;
    chest.castShadow = true;
    group.add(chest);
    bodyParts.push(chest);

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.95, 1.85, 12), bodyMat.clone());
    waist.rotation.z = Math.PI / 2 - 0.12;
    waist.position.set(-0.85, 1.82, 0);
    waist.castShadow = true;
    group.add(waist);
    bodyParts.push(waist);

    // 肩〜背中のターコイズ装甲プレート
    const backArmor = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.38, 1.15), stripeMat.clone());
    backArmor.position.set(0.15, 2.52, 0);
    backArmor.rotation.z = -0.08;
    backArmor.castShadow = true;
    group.add(backArmor);
    bodyParts.push(backArmor);

    // 2. 細長い首＆フリル状の帆トサカ付き頭部
    const neckPivot = new THREE.Group();
    neckPivot.position.set(1.55, 2.25, 0);
    group.add(neckPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 1.65, 10), bodyMat.clone());
    neck.rotation.z = -0.78;
    neck.position.set(0.62, 0.55, 0);
    neck.castShadow = true;
    neckPivot.add(neck);
    bodyParts.push(neck);

    const headPivot = new THREE.Group();
    headPivot.position.set(1.25, 1.05, 0);
    neckPivot.add(headPivot);

    // 精悍な飛竜の頭蓋＆クチバシ状の吻部
    const skull = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.45, 8), bodyMat.clone());
    skull.rotation.z = -Math.PI / 2 - 0.08;
    skull.scale.set(0.75, 1.0, 0.85);
    skull.position.set(0.55, 0.05, 0);
    skull.castShadow = true;
    headPivot.add(skull);
    bodyParts.push(skull);

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.42), bodyMat.clone());
    jaw.position.set(0.45, -0.22, 0);
    jaw.rotation.z = -0.14;
    headPivot.add(jaw);

    // 鋭い目
    const eyeGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(0.48, 0.14, 0.34);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.48, 0.14, -0.34);
    headPivot.add(eyeL, eyeR);

    // 頭部の扇状帆トサカ（オレンジ＆ターコイズのヒレ）
    for (const side of [1, -1]) {
      const crest = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.06), sailOrangeMat);
      crest.position.set(-0.25, 0.38, side * 0.28);
      crest.rotation.y = side * -0.32;
      crest.rotation.z = 0.28;
      headPivot.add(crest);

      const crestEdge = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 0.07), sailTealMat);
      crestEdge.position.set(-0.28, 0.65, side * 0.32);
      crestEdge.rotation.y = side * -0.32;
      crestEdge.rotation.z = 0.28;
      headPivot.add(crestEdge);
    }

    // 3. 背中から左右に伸びる巨大な「帆状の膜」（開閉アニメーション対応ピボット）
    function createSail(side) {
      const sailPivot = new THREE.Group();
      sailPivot.position.set(0.35, 2.55, side * 0.38);

      // 帆を支える3本の放射状骨格
      const ribConfigs = [
        { len: 3.6, rotX: side * -0.52, rotZ: -0.22, pos: [0.3, 1.35, side * 1.15] },
        { len: 4.1, rotX: side * -0.68, rotZ: 0.12,  pos: [-0.45, 1.45, side * 1.45] },
        { len: 3.4, rotX: side * -0.82, rotZ: 0.45,  pos: [-1.15, 1.15, side * 1.35] }
      ];
      for (const rc of ribConfigs) {
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, rc.len, 7), spineMat);
        rib.position.set(...rc.pos);
        rib.rotation.x = rc.rotX;
        rib.rotation.z = rc.rotZ;
        rib.castShadow = true;
        sailPivot.add(rib);
      }

      // オレンジ色の大きな帆膜（前帆・後帆）
      const mainMembrane = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 3.1), sailOrangeMat);
      mainMembrane.position.set(-0.35, 1.35, side * 1.45);
      mainMembrane.rotation.x = side * 0.85;
      mainMembrane.rotation.y = side * 0.15;
      mainMembrane.castShadow = true;
      sailPivot.add(mainMembrane);

      // ターコイズブルーの模様帯（帆の外縁・中帯）
      const tealBand = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.07, 0.85), sailTealMat);
      tealBand.position.set(-0.45, 2.05, side * 2.15);
      tealBand.rotation.x = side * 0.85;
      tealBand.rotation.y = side * 0.15;
      sailPivot.add(tealBand);

      return sailPivot;
    }

    const sailLeft = createSail(1);
    const sailRight = createSail(-1);
    group.add(sailLeft, sailRight);

    // 4. 前脚（地上歩行時は地面へ、跳躍時は胸元に引き寄せる）
    const frontLegPivots = [];
    for (const side of [1, -1]) {
      const fPivot = new THREE.Group();
      fPivot.position.set(1.25, 1.65, side * 0.72);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.95, 8), stripeMat.clone());
      upperArm.position.set(0.15, -0.42, 0);
      upperArm.rotation.z = 0.22;
      upperArm.castShadow = true;
      fPivot.add(upperArm);
      bodyParts.push(upperArm);

      const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.95, 8), bodyMat.clone());
      foreArm.position.set(0.32, -1.18, 0);
      foreArm.rotation.z = -0.15;
      foreArm.castShadow = true;
      fPivot.add(foreArm);
      bodyParts.push(foreArm);

      // 鋭い3本の鉤爪
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 5), clawMat);
        claw.position.set(0.45, -1.62, c * 0.11);
        claw.rotation.z = -0.7;
        fPivot.add(claw);
      }

      group.add(fPivot);
      frontLegPivots.push(fPivot);
    }

    // 5. 長く強靭な後脚（跳躍のバネとなる逆関節レッグ）
    const backLegPivots = [];
    for (const side of [1, -1]) {
      const bPivot = new THREE.Group();
      bPivot.position.set(-0.95, 1.65, side * 0.78);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 1.1, 8), stripeMat.clone());
      thigh.position.set(-0.15, -0.45, 0);
      thigh.rotation.z = -0.35;
      thigh.castShadow = true;
      bPivot.add(thigh);
      bodyParts.push(thigh);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 1.15, 8), bodyMat.clone());
      shin.position.set(-0.12, -1.22, 0);
      shin.rotation.z = 0.32;
      shin.castShadow = true;
      bPivot.add(shin);
      bodyParts.push(shin);

      const footClaw = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 6), clawMat);
      footClaw.position.set(0.22, -1.65, 0);
      footClaw.rotation.z = -Math.PI / 2;
      bPivot.add(footClaw);

      group.add(bPivot);
      backLegPivots.push(bPivot);
    }

    // 6. 長い尻尾＆先端の帆状尾ビレ
    const tailPivots = [];
    let parentTail = group;
    for (let i = 0; i < 3; i++) {
      const tp = new THREE.Group();
      tp.position.set(i === 0 ? -1.65 : -1.55, i === 0 ? 1.85 : 0.05, 0);
      const r1 = Math.max(0.12, 0.42 - i * 0.11);
      const r2 = Math.max(0.22, 0.55 - i * 0.11);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, 1.65, 8), bodyMat.clone());
      seg.rotation.z = Math.PI / 2 - 0.06;
      seg.position.set(-0.78, 0.04, 0);
      seg.castShadow = true;
      tp.add(seg);
      bodyParts.push(seg);

      // 背面のトゲ棘
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 5), spineMat);
      spike.position.set(-0.75, 0.35, 0);
      spike.rotation.z = 0.5;
      tp.add(spike);

      // 先端節に鮮やかなオレンジ×ターコイズの尾ビレ帆を追加
      if (i === 2) {
        const tailFin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.95), sailOrangeMat);
        tailFin.position.set(-1.35, 0.08, 0);
        tp.add(tailFin);

        const tailFinTip = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.07, 0.75), sailTealMat);
        tailFinTip.position.set(-1.85, 0.08, 0);
        tp.add(tailFinTip);
      }

      parentTail.add(tp);
      tailPivots.push(tp);
      parentTail = tp;
    }

    group.userData = {
      bodyParts,
      neckPivot,
      headPivot,
      sailLeft,
      sailRight,
      frontLegPivots,
      backLegPivots,
      tailPivots
    };

    return group;
  }

  // 帆跳竜 トルナガル登録
  DB.registerMonster({
    species: 'tornagal',
    name: '帆跳竜 トルナガル',
    maxHp: 1050,
    w: 165,
    h: 120,
    d: 90,
    staggerThreshold: 185,
    stunThreshold: 210,
    // 氷:50(1.5倍), 雷:40(1.25倍), 水:30(1.0倍), 火:25(0.75倍), 龍:25(0.75倍)
    weakness: { fire: 25, water: 30, thunder: 40, ice: 50, dragon: 25 },

    onCreate(m) {
      m.custom.torn = {
        animTick: 0,
        sailSpread: 0.25, // 0.25=地上半開き, 1.0=全開
        currentSwingId: 0,
        justTailSwept: false
      };
    },

    onUpdate(m, ctx) {
      const tr = m.custom.torn;
      tr.animTick++;

      const found = window.ENTITY.findNearestTarget(m, ctx.players);
      if (!found) {
        m.vx *= 0.8;
        m.vz *= 0.8;
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      const { dx, dz } = found;
      const absDx = Math.abs(dx);
      const absDz = Math.abs(dz);

      // --- 1. 帆広げ突進（予備動作 → 帆全開ワイド突進 → 大きな隙） ---
      if (m.state === 'sail_rush_windup') {
        m.vx *= 0.72;
        m.vz *= 0.72;
        if (absDx > 15) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer === 14) {
          ctx.sound.playSE('dodge');
          ctx.combat.addParticles(m.x + m.w / 2, m.y - m.h * 0.5, '#fdba74', 8, 3.5, m.z || 0);
        }
        if (m.stateTimer <= 0) {
          m.state = 'sail_rush';
          m.stateTimer = 34;
          tr.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('slash_heavy');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'sail_rush') {
        m.vx = m.facing * 10.2;
        m.vz = Math.sign(dz) * 1.1;
        m.stateTimer--;

        // 帆を左右に大きく広げているため奥行き(d)判定が広い
        m.attackHitbox = {
          swingId: tr.currentSwingId,
          x: m.x,
          y: m.y,
          z: m.z || 0,
          w: m.w,
          h: m.h,
          d: m.d + 75,
          damage: 17
        };

        if (tr.animTick % 3 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, ctx.GROUND_Y - 10, '#e2e8f0', 4, 3.2, m.z || 0);
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          // ☆1らしく攻撃後に大きめの硬直（隙）
          m.state = 'cooldown';
          m.stateTimer = 54;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 2. 跳躍体当たり ＆ 風圧着地（高く跳躍 → 滑空急襲 → 着地風圧 → 大きな隙） ---
      if (m.state === 'jump_prep') {
        m.vx *= 0.7;
        m.vz *= 0.7;
        if (absDx > 15) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          // 長い後脚で大きく跳躍！
          m.vy = -17.5;
          m.vx = Math.max(-9.5, Math.min(9.5, dx * 0.028));
          m.vz = Math.max(-4.5, Math.min(4.5, dz * 0.03));
          m.state = 'glide_dive';
          m.stateTimer = 60;
          tr.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('dodge');
          ctx.combat.addParticles(m.x + m.w / 2, ctx.GROUND_Y - 4, '#cbd5e1', 10, 3.8, m.z || 0);
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'glide_dive') {
        m.stateTimer--;
        // 帆で風を受け止めるため落下速度が緩やかになり、ターゲット方向へ滑空調整
        if (m.vy > 0) {
          m.vy *= 0.84;
          m.vx += Math.sign(dx) * 0.22;
          m.vz += Math.sign(dz) * 0.14;
        }

        m.attackHitbox = {
          swingId: tr.currentSwingId,
          x: m.x,
          y: m.y,
          z: m.z || 0,
          w: m.w,
          h: m.h,
          d: m.d + 45,
          damage: 18
        };

        if (tr.animTick % 3 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, m.y - m.h * 0.4, '#bae6fd', 3, 2.8, m.z || 0);
        }

        // 地面に着地した瞬間に「風圧着地」発生！
        if (m.y >= ctx.GROUND_Y - 2 && m.vy >= 0 && m.stateTimer < 52) {
          m.y = ctx.GROUND_Y;
          m.vy = 0;
          m.vx = 0;
          m.vz = 0;
          m.state = 'wind_land';
          m.stateTimer = 48; // 風圧発生＋着地後の大きな隙
          tr.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('slash_heavy');
          ctx.renderer.addShake(5);

          // 周囲に風圧リングのパーティクルを放出
          const cx = m.x + m.w / 2;
          const cz = m.z || 0;
          for (let i = 0; i < 16; i++) {
            const ang = (Math.PI * 2 * i) / 16;
            ctx.combat.addParticles(
              cx + Math.cos(ang) * 70,
              ctx.GROUND_Y - 8,
              '#e0f2fe',
              2,
              4.2,
              cz + Math.sin(ang) * 70
            );
          }
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'wind_land') {
        m.vx = 0;
        m.vz = 0;
        m.stateTimer--;

        // 着地直後の12フレームだけ周囲に風圧ダメージ判定
        if (m.stateTimer >= 36) {
          m.attackHitbox = {
            swingId: tr.currentSwingId,
            x: m.x - 75,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: m.w + 150,
            h: 75,
            d: m.d + 150,
            damage: 12
          };
        } else {
          // 後半は息を整える大きな攻撃チャンス
          m.attackHitbox = null;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'idle';
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 3. 前脚ひっかき（近距離の素早い爪攻撃） ---
      if (m.state === 'claw_swipe') {
        m.vx *= 0.78;
        m.vz *= 0.78;
        m.stateTimer--;

        if (m.stateTimer === 14) {
          m.vx = m.facing * 4.8;
          ctx.sound.playSE('slash');
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: m.facing === 1 ? m.x + m.w - 15 : m.x - 75,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: 90,
            h: 85,
            d: 85,
            damage: 14
          };
        } else if (m.stateTimer < 7) {
          m.attackHitbox = null;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = 38;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 4. 尾先払い（長い尻尾を左右に薙ぎ払う） ---
      if (m.state === 'tail_whip') {
        m.vx *= 0.78;
        m.vz *= 0.78;
        m.stateTimer--;

        if (m.stateTimer === 16) {
          ctx.sound.playSE('slash_heavy');
          const tailX = m.facing === 1 ? m.x - 125 : m.x + m.w - 10;
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: tailX,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: 135,
            h: 80,
            d: 145,
            damage: 15
          };
          ctx.combat.addParticles(tailX + 65, ctx.GROUND_Y - 12, '#fdba74', 8, 3.6, m.z || 0);
        } else if (m.stateTimer < 8) {
          m.attackHitbox = null;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = 44;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 5. 硬直（☆1らしい分かりやすい隙） ---
      if (m.state === 'cooldown') {
        m.vx *= 0.8;
        m.vz *= 0.8;
        m.stateTimer--;
        if (m.stateTimer <= 0) m.state = 'idle';
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 6. 通常追跡＆行動選択 ---
      const isBehind = (m.facing === 1 && dx < -30) || (m.facing === -1 && dx > 30);
      if (isBehind && absDx < 170 && absDz < 105 && !tr.justTailSwept) {
        tr.justTailSwept = true;
        m.state = 'tail_whip';
        m.stateTimer = 32;
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (absDx > 18) {
        m.facing = dx > 0 ? 1 : -1;
      }

      // 近距離：前脚ひっかき
      if (absDx < 120 && absDz < 55) {
        tr.justTailSwept = false;
        m.state = 'claw_swipe';
        m.stateTimer = 26;
      } else if (absDx >= 170 && absDx < 520 && Math.random() < 0.038) {
        // 中〜遠距離：跳躍体当たり or 帆広げ突進
        tr.justTailSwept = false;
        if (Math.random() < 0.55) {
          m.state = 'jump_prep';
          m.stateTimer = 22;
        } else {
          m.state = 'sail_rush_windup';
          m.stateTimer = 26;
        }
      } else {
        // 軽快な四足ステップで距離を詰める
        m.vx = (absDx > 18 ? m.facing : 0) * 3.1;
        m.vz = absDz > 10 ? Math.sign(dz) * Math.min(2.6, absDz * 0.1) : 0;
        m.state = 'walk';
      }

      window.ENTITY.stepMonsterPhysics(m, ctx);
      return true;
    },

    // Three.js カスタム3D描画＆アニメーション
    onDraw(m, R) {
      if (!R.scene) return false;
      const key = 'monster_' + m.uid;
      let group = R.entityMeshes.get(key);

      if (!group) {
        group = buildTornagalMesh();
        R.scene.add(group);
        R.entityMeshes.set(key, group);
      }

      const pos = R.toWorldPos(m.x + m.w / 2, m.y, m.z || 0);
      group.position.copy(pos);
      group.rotation.y = m.facing === 1 ? 0 : Math.PI;
      group.rotation.z = 0;

      const ud = group.userData;
      const tr = m.custom.torn || { animTick: 0, sailSpread: 0.25 };
      if (window.NET && !window.NET.isHost()) {
        tr.animTick++;
      }
      const t = tr.animTick * 0.15;

      // 空中（跳躍中）または帆広げ突進中は背中の帆を左右いっぱいに展開！
      const isAirborne = m.y < window.ENTITY.GROUND_Y - 8 || m.state === 'glide_dive';
      const wantOpenSail = isAirborne || m.state === 'sail_rush' || m.state === 'sail_rush_windup';
      const targetSpread = wantOpenSail ? 1.0 : 0.22;
      tr.sailSpread += (targetSpread - tr.sailSpread) * 0.18;

      const flap = isAirborne ? Math.sin(t * 1.8) * 0.12 : Math.sin(t * 0.6) * 0.04;
      ud.sailLeft.rotation.x = -(1 - tr.sailSpread) * 0.55 + flap;
      ud.sailRight.rotation.x = (1 - tr.sailSpread) * 0.55 - flap;

      // 地上では四足歩行、跳躍すると前脚を胸元にグッと引き寄せる！
      ud.frontLegPivots.forEach((fp, idx) => {
        if (isAirborne) {
          // 跳躍中：前脚を折りたたんで体に寄せる
          fp.rotation.z = 1.15;
          fp.position.y = 1.75;
        } else if (m.state === 'claw_swipe' && idx === 0) {
          // 前脚ひっかきモーション
          fp.rotation.z = m.stateTimer > 14 ? 0.95 : -0.85;
          fp.position.y = 1.65;
        } else if (m.state === 'walk' || m.state === 'sail_rush') {
          const phase = idx === 0 ? 0 : Math.PI;
          fp.rotation.z = Math.sin(t * 1.4 + phase) * 0.42;
          fp.position.y = 1.65;
        } else {
          fp.rotation.z = 0;
          fp.position.y = 1.65;
        }
      });

      // 長い後脚のアニメーション
      ud.backLegPivots.forEach((bp, idx) => {
        if (m.state === 'jump_prep') {
          // 跳躍前のしゃがみ込みバネ溜め
          bp.rotation.z = -0.55;
        } else if (isAirborne) {
          // 滑空中は後脚を後方へピンと伸ばす
          bp.rotation.z = -0.75;
        } else if (m.state === 'walk' || m.state === 'sail_rush') {
          const phase = idx === 0 ? Math.PI : 0;
          bp.rotation.z = Math.sin(t * 1.4 + phase) * 0.45;
        } else {
          bp.rotation.z = 0;
        }
      });

      // 首・頭・尻尾のポーズ制御
      if (m.state === 'jump_prep') {
        group.position.y -= 0.45;
        ud.neckPivot.rotation.z = -0.25;
      } else if (m.state === 'glide_dive') {
        group.rotation.z = m.vy < 0 ? 0.25 : -0.22;
        ud.neckPivot.rotation.z = -0.15;
      } else if (m.state === 'tail_whip') {
        group.rotation.y += m.stateTimer > 14 ? 0.5 : -0.65;
        ud.tailPivots.forEach((tp, idx) => {
          tp.rotation.y = (m.stateTimer > 14 ? 0.45 : -0.55) * (idx + 1) * 0.5;
        });
      } else if (m.state === 'cooldown' || m.state === 'wind_land' || m.state === 'stagger') {
        // 攻撃後・着地後の大きな隙（息を切らして首を垂らす）
        ud.neckPivot.rotation.z = -0.42 + Math.sin(t * 1.6) * 0.08;
        ud.headPivot.rotation.z = -0.25;
      } else {
        ud.neckPivot.rotation.z = Math.sin(t * 0.7) * 0.06;
        ud.headPivot.rotation.z = Math.cos(t * 0.7) * 0.05;
        ud.tailPivots.forEach((tp, idx) => {
          tp.rotation.y = Math.sin(t * 1.1 - idx * 0.6) * 0.18;
        });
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
        const scr = R.worldToScreen(m.x + m.w / 2, m.y - m.h - 20, m.z || 0);
        R.ctx.fillStyle = '#fdba74';
        R.ctx.font = 'bold 13px sans-serif';
        R.ctx.textAlign = 'center';
        R.ctx.fillText(m.name, scr.x, scr.y);
        R.ctx.textAlign = 'left';
      }

      return true;
    }
  });

  // ☆1クエスト「大空を舞う風の跳躍者」登録
  DB.registerQuest({
    id: 'q_tornagal_01',
    vol: 2,
    rank: '☆1',
    title: '大空を舞う風の跳躍者',
    tag: 'TORNAGAL HUNT',
    bgTheme: 'forest',
    timeLimitSec: 600,
    maxCarts: 3,
    desc: '背中に大きな帆状の膜を持つ飛竜トルナガルの狩猟。長い後脚で高く跳び滑空攻撃を仕掛けるが、着地や突進のあとには大きな隙ができる。',
    targets: [
      { species: 'tornagal', spawnX: 840, spawnZ: 0, hpMult: 1.0, atkMult: 1.0 }
    ]
  });
})();