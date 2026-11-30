/**
 * js/monsters/meteorus.js
 * 空翔の羽竜「メテオルス」3Dモデル・AI・基本データ定義
 */
(function () {
  const DB = window.GAME_DB;

  // メテオルス専用3Dモデル構築（濃紺・紫・銀の美しい羽毛＋二股尾羽＋冠羽の鳥竜フォルム）
  function buildMeteorusMesh() {
    const group = new THREE.Group();

    const navyMat = new THREE.MeshStandardMaterial({
      color: 0x131c38, // メインカラー：夜空のような深い濃紺
      roughness: 0.52,
      metalness: 0.22
    });
    const purpleMat = new THREE.MeshStandardMaterial({
      color: 0x6d28d9, // サブカラー：光の角度で鮮やかに見える紫
      emissive: 0x3b0764,
      emissiveIntensity: 0.32,
      roughness: 0.42,
      metalness: 0.28
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe, // アクセントカラー：首元・胸元を引き締める銀白羽毛
      roughness: 0.35,
      metalness: 0.48
    });
    const beakMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b, // 鋭い黒銀のくちばし・鉤爪
      roughness: 0.3,
      metalness: 0.4
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.5
    });

    const bodyParts = [];

    // 1. 細身で流線型の鳥竜胴体
    const chest = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 14), navyMat.clone());
    chest.scale.set(1.5, 0.92, 0.82);
    chest.position.set(0.35, 1.95, 0);
    chest.rotation.z = 0.18;
    chest.castShadow = true;
    group.add(chest);
    bodyParts.push(chest);

    // 胸元の銀色羽毛プレート
    const silverChest = new THREE.Mesh(new THREE.SphereGeometry(0.86, 14, 12), silverMat.clone());
    silverChest.scale.set(1.35, 0.72, 0.76);
    silverChest.position.set(0.55, 1.72, 0);
    silverChest.rotation.z = 0.28;
    silverChest.castShadow = true;
    group.add(silverChest);
    bodyParts.push(silverChest);

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.82, 1.75, 12), navyMat.clone());
    waist.rotation.z = Math.PI / 2 - 0.14;
    waist.position.set(-0.85, 1.8, 0);
    waist.castShadow = true;
    group.add(waist);
    bodyParts.push(waist);

    // 2. 細長い首（銀の首飾り羽毛付き）＆細長いくちばし・冠羽の頭部
    const neckPivot = new THREE.Group();
    neckPivot.position.set(1.45, 2.25, 0);
    group.add(neckPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 1.75, 10), navyMat.clone());
    neck.rotation.z = -0.68;
    neck.position.set(0.6, 0.62, 0);
    neck.castShadow = true;
    neckPivot.add(neck);
    bodyParts.push(neck);

    // 首元の銀羽毛リング
    const neckSilver = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.56, 0.65, 10), silverMat.clone());
    neckSilver.rotation.z = -0.68;
    neckSilver.position.set(0.32, 0.32, 0);
    neckPivot.add(neckSilver);
    bodyParts.push(neckSilver);

    const headPivot = new THREE.Group();
    headPivot.position.set(1.25, 1.18, 0);
    neckPivot.add(headPivot);

    // 精悍な鳥竜の頭蓋
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 10), navyMat.clone());
    skull.scale.set(1.35, 0.85, 0.82);
    skull.position.set(0.25, 0.05, 0);
    skull.castShadow = true;
    headPivot.add(skull);
    bodyParts.push(skull);

    // 細長く鋭いくちばし（上下）
    const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.15, 6), beakMat);
    upperBeak.rotation.z = -Math.PI / 2 - 0.06;
    upperBeak.scale.set(0.75, 1.0, 0.68);
    upperBeak.position.set(1.05, 0.03, 0);
    upperBeak.castShadow = true;
    headPivot.add(upperBeak);

    const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 6), beakMat);
    lowerBeak.rotation.z = -Math.PI / 2 + 0.05;
    lowerBeak.scale.set(0.65, 1.0, 0.62);
    lowerBeak.position.set(0.95, -0.1, 0);
    headPivot.add(lowerBeak);

    // 輝く紫の双眸
    const eyeGeo = new THREE.SphereGeometry(0.08, 8, 8);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(0.42, 0.14, 0.3);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.42, 0.14, -0.3);
    headPivot.add(eyeL, eyeR);

    // 後方に伸びた美しい紫×銀の冠羽（3本構成）
    const crestCenter = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.08), purpleMat);
    crestCenter.position.set(-0.48, 0.36, 0);
    crestCenter.rotation.z = 0.32;
    headPivot.add(crestCenter);

    for (const side of [1, -1]) {
      const crestSide = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.06), silverMat);
      crestSide.position.set(-0.42, 0.28, side * 0.16);
      crestSide.rotation.z = 0.25;
      crestSide.rotation.y = side * -0.18;
      headPivot.add(crestSide);
    }

    // 3. 細長く先端が大きく広がる主翼（濃紺＋先端の紫風切羽）
    function createWing(side) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(0.45, 2.38, side * 0.55);

      // 内側翼（濃紺）
      const innerWing = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 2.7), navyMat.clone());
      innerWing.position.set(-0.15, 0.25, side * 1.35);
      innerWing.rotation.x = side * -0.15;
      innerWing.castShadow = true;
      wingPivot.add(innerWing);
      bodyParts.push(innerWing);

      // 銀色の翼縁ライン
      const silverTrim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 2.8), silverMat);
      silverTrim.position.set(0.95, 0.28, side * 1.4);
      silverTrim.rotation.x = side * -0.15;
      wingPivot.add(silverTrim);

      // 外側翼（鮮やかな紫の翼端）
      const outerWing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.07, 2.5), purpleMat);
      outerWing.position.set(-0.45, 0.55, side * 3.65);
      outerWing.rotation.x = side * -0.08;
      outerWing.rotation.y = side * 0.22;
      outerWing.castShadow = true;
      wingPivot.add(outerWing);

      // 先端に広がる3枚の大きな紫の風切羽
      for (let f = 0; f < 3; f++) {
        const feather = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.05, 0.42), purpleMat);
        feather.position.set(-0.75 - f * 0.48, 0.58, side * (4.85 - f * 0.25));
        feather.rotation.y = side * (0.35 + f * 0.18);
        wingPivot.add(feather);
      }

      return wingPivot;
    }

    const wingLeft = createWing(1);
    const wingRight = createWing(-1);
    group.add(wingLeft, wingRight);

    // 4. 細身で鋭い鉤爪を持つ鳥脚（左右）
    const legPivots = [];
    for (const side of [1, -1]) {
      const lPivot = new THREE.Group();
      lPivot.position.set(-0.35, 1.55, side * 0.62);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.15, 0.85, 8), navyMat.clone());
      thigh.position.set(-0.08, -0.38, 0);
      thigh.rotation.z = -0.22;
      thigh.castShadow = true;
      lPivot.add(thigh);
      bodyParts.push(thigh);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.95, 8), silverMat.clone());
      shin.position.set(-0.05, -1.05, 0);
      shin.rotation.z = 0.18;
      shin.castShadow = true;
      lPivot.add(shin);
      bodyParts.push(shin);

      // 鋭い3本の鉤爪
      for (let c = -1; c <= 1; c++) {
        const talon = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 5), beakMat);
        talon.position.set(0.22, -1.48, c * 0.12);
        talon.rotation.z = -1.15;
        lPivot.add(talon);
      }

      group.add(lPivot);
      legPivots.push(lPivot);
    }

    // 5. 長い尻尾＆先端が二股に分かれた美しい尾羽
    const tailPivots = [];
    let parentTail = group;
    for (let i = 0; i < 3; i++) {
      const tp = new THREE.Group();
      tp.position.set(i === 0 ? -1.55 : -1.45, i === 0 ? 1.82 : 0.04, 0);
      const r1 = Math.max(0.1, 0.34 - i * 0.09);
      const r2 = Math.max(0.18, 0.45 - i * 0.09);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, 1.55, 8), navyMat.clone());
      seg.rotation.z = Math.PI / 2 - 0.05;
      seg.position.set(-0.74, 0.03, 0);
      seg.castShadow = true;
      tp.add(seg);
      bodyParts.push(seg);

      // 先端節に「二股に分かれた尾羽（濃紺×紫×銀）」を追加
      if (i === 2) {
        for (const side of [1, -1]) {
          const forkGroup = new THREE.Group();
          forkGroup.position.set(-1.35, 0.05, side * 0.12);
          forkGroup.rotation.y = side * -0.34; // V字に二股に広がる

          const forkMain = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 0.46), navyMat);
          forkMain.position.set(-0.82, 0, side * 0.12);
          forkGroup.add(forkMain);

          const forkTip = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.48), purpleMat);
          forkTip.position.set(-1.55, 0, side * 0.16);
          forkGroup.add(forkTip);

          const forkSilver = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.12), silverMat);
          forkSilver.position.set(-1.05, 0.01, side * 0.02);
          forkGroup.add(forkSilver);

          tp.add(forkGroup);
        }
      }

      parentTail.add(tp);
      tailPivots.push(tp);
      parentTail = tp;
    }

    group.userData = {
      bodyParts,
      neckPivot,
      headPivot,
      wingLeft,
      wingRight,
      legPivots,
      tailPivots
    };

    return group;
  }

  // 空翔の羽竜 メテオルス 登録
  DB.registerMonster({
    species: 'meteorus',
    name: '空翔の羽竜 メテオルス',
    maxHp: 5000,
    w: 160,
    h: 125,
    d: 88,
    staggerThreshold: 190,
    stunThreshold: 215,
    // 雷:大弱点(1.4倍), 氷:弱点(1.25倍), 水・火:等倍(1.0倍), 龍:通りにくい(0.8倍)
    weakness: { fire: 1.0, water: 1.0, thunder: 1.4, ice: 1.25, dragon: 0.8 },

    onCreate(m) {
      m.custom.met = {
        animTick: 0,
        airborne: false,
        airTimer: 0,
        diveTargetX: 0,
        diveTargetZ: 0,
        currentSwingId: 0,
        justTailSwept: false
      };
    },

    onUpdate(m, ctx) {
      const mt = m.custom.met;
      mt.animTick++;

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

      // --- 1. 上昇気流で舞い上がる（飛行モード移行） ---
      if (m.state === 'takeoff') {
        m.vx *= 0.75;
        m.vz *= 0.75;
        m.vy = -6.8;
        m.stateTimer--;
        if (mt.animTick % 3 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, m.y - 10, '#c084fc', 3, 3.0, m.z || 0);
        }
        if (m.stateTimer <= 0) {
          mt.airborne = true;
          mt.airTimer = 150; // 約2.5秒間上空を旋回
          m.state = 'air_hover';
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 2. 空中ホバリング＆急旋回（トルナガルより滞空時間が長い） ---
      if (m.state === 'air_hover') {
        mt.airborne = true;
        mt.airTimer--;

        // 地面から約135px上の高度を維持するホバリング制御
        const desiredY = ctx.GROUND_Y - 135;
        const diffY = desiredY - m.y;
        m.vy = diffY * 0.14 - ctx.GRAVITY;

        // 翼を細かく動かして空中急旋回・距離調整
        if (absDx > 25) m.facing = dx > 0 ? 1 : -1;
        const idealDist = 260;
        const moveDir = absDx > idealDist ? m.facing : -m.facing * 0.6;
        m.vx = moveDir * 4.4;
        m.vz = Math.sign(dz) * Math.min(3.4, absDz * 0.12);

        if (mt.animTick % 5 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, m.y - 20, '#818cf8', 2, 2.2, m.z || 0);
        }

        // 一定時間飛んだら急降下攻撃の予備動作へ！
        if (mt.airTimer <= 0 || (mt.airTimer < 90 && absDx < 360 && absDz < 90 && Math.random() < 0.04)) {
          m.state = 'dive_windup';
          m.stateTimer = 24;
          mt.diveTargetX = target.x + target.w / 2;
          mt.diveTargetZ = target.z || 0;
          ctx.sound.playSE('dodge');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 3. 急降下攻撃（予備動作 → 高速急降下 → 着地後の大きな隙） ---
      if (m.state === 'dive_windup') {
        m.vx *= 0.7;
        m.vz *= 0.7;
        m.vy = -1.2 - ctx.GRAVITY; // 空中で一瞬静止して狙いを定める
        if (absDx > 15) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          m.state = 'dive_attack';
          m.stateTimer = 45;
          const aimDx = mt.diveTargetX - (m.x + m.w / 2);
          const aimDz = mt.diveTargetZ - (m.z || 0);
          m.vx = Math.max(-13, Math.min(13, aimDx / 16));
          m.vz = Math.max(-6, Math.min(6, aimDz / 16));
          m.vy = 11.5;
          mt.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('slash_heavy');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'dive_attack') {
        m.stateTimer--;
        m.attackHitbox = {
          swingId: mt.currentSwingId,
          x: m.x,
          y: m.y,
          z: m.z || 0,
          w: m.w,
          h: m.h,
          d: m.d + 30,
          damage: 20
        };
        if (mt.animTick % 2 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, m.y - m.h * 0.4, '#a855f7', 4, 3.6, m.z || 0);
        }

        // 着地したら大きな隙（地上攻撃チャンス）が生まれる！
        if (m.y >= ctx.GROUND_Y - 2) {
          m.y = ctx.GROUND_Y;
          m.vy = 0;
          m.vx = 0;
          m.vz = 0;
          mt.airborne = false;
          m.attackHitbox = null;
          m.state = 'land_fatigue';
          m.stateTimer = 64; // 約1秒以上の明確な攻撃チャンス
          ctx.sound.playSE('slash');
          ctx.renderer.addShake(4);
          ctx.combat.addParticles(m.x + m.w / 2, ctx.GROUND_Y - 6, '#dbeafe', 12, 4.0, m.z || 0);
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'land_fatigue') {
        m.vx = 0;
        m.vz = 0;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          m.state = 'idle';
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 4. 翼撃（基本攻撃：翼を大きく振って近距離を薙ぐ） ---
      if (m.state === 'wing_slash') {
        m.vx *= 0.78;
        m.vz *= 0.78;
        m.stateTimer--;

        if (m.stateTimer === 15) {
          m.vx = m.facing * 4.2;
          ctx.sound.playSE('slash_heavy');
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: m.facing === 1 ? m.x + m.w - 20 : m.x - 95,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: 115,
            h: 105,
            d: 125,
            damage: 16
          };
          ctx.combat.addParticles(m.x + m.w / 2 + m.facing * 60, ctx.GROUND_Y - 40, '#9333ea', 8, 3.5, m.z || 0);
        } else if (m.stateTimer < 7) {
          m.attackHitbox = null;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = 36;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 5. くちばし突き（素早いが攻撃範囲は狭い前方突き） ---
      if (m.state === 'beak_thrust') {
        m.vx *= 0.78;
        m.vz *= 0.78;
        m.stateTimer--;

        if (m.stateTimer === 13) {
          m.vx = m.facing * 6.5;
          ctx.sound.playSE('slash');
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: m.facing === 1 ? m.x + m.w : m.x - 90,
            y: ctx.GROUND_Y - 10,
            z: m.z || 0,
            w: 90,
            h: 65,
            d: 52, // 範囲は狭い
            damage: 14
          };
        } else if (m.stateTimer < 7) {
          m.attackHitbox = null;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = 30;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 6. 尾羽払い（二股の長い尻尾を横に振り、後方・側面を攻撃） ---
      if (m.state === 'tail_fan') {
        m.vx *= 0.78;
        m.vz *= 0.78;
        m.stateTimer--;

        if (m.stateTimer === 15) {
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
          ctx.combat.addParticles(tailX + 65, ctx.GROUND_Y - 15, '#c084fc', 8, 3.6, m.z || 0);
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

      // --- 7. 硬直（クールダウン） ---
      if (m.state === 'cooldown') {
        m.vx *= 0.8;
        m.vz *= 0.8;
        m.stateTimer--;
        if (m.stateTimer <= 0) m.state = 'idle';
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 8. 地上での行動選択（警戒心が強く、すぐ空へ飛び立とうとする） ---
      const isBehind = (m.facing === 1 && dx < -30) || (m.facing === -1 && dx > 30);
      if (isBehind && absDx < 165 && absDz < 105 && !mt.justTailSwept) {
        mt.justTailSwept = true;
        m.state = 'tail_fan';
        m.stateTimer = 30;
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (absDx > 18) {
        m.facing = dx > 0 ? 1 : -1;
      }

      // 地上長期戦を嫌い、中距離や一定確率ですぐ上昇気流に乗って飛び立つ
      if ((absDx >= 180 && Math.random() < 0.045) || (absDx < 160 && Math.random() < 0.022)) {
        mt.justTailSwept = false;
        m.state = 'takeoff';
        m.stateTimer = 22;
        ctx.sound.playSE('dodge');
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // 近距離：翼撃（基本攻撃） or くちばし突き
      if (absDx < 135 && absDz < 65) {
        mt.justTailSwept = false;
        if (Math.random() < 0.6) {
          m.state = 'wing_slash';
          m.stateTimer = 28;
        } else {
          m.state = 'beak_thrust';
          m.stateTimer = 22;
        }
      } else {
        // 地上ステップ移動
        m.vx = (absDx > 18 ? m.facing : 0) * 2.9;
        m.vz = absDz > 10 ? Math.sign(dz) * Math.min(2.4, absDz * 0.1) : 0;
        m.state = 'walk';
      }

      window.ENTITY.stepMonsterPhysics(m, ctx);
      return true;
    },

    // Three.js カスタム3D描画＆リアルタイムアニメーション
    onDraw(m, R) {
      if (!R.scene) return false;
      const key = 'monster_' + m.uid;
      let group = R.entityMeshes.get(key);

      if (!group) {
        group = buildMeteorusMesh();
        R.scene.add(group);
        R.entityMeshes.set(key, group);
      }

      const pos = R.toWorldPos(m.x + m.w / 2, m.y, m.z || 0);
      group.position.copy(pos);
      group.rotation.y = m.facing === 1 ? 0 : Math.PI;
      group.rotation.z = 0;

      const ud = group.userData;
      const mt = m.custom.met || { animTick: Date.now() * 0.05 };
      if (window.NET && !window.NET.isHost()) {
        mt.animTick++;
      }
      const t = mt.animTick * 0.16;
      const isAirborne = m.y < window.ENTITY.GROUND_Y - 12;

      // 翼の羽ばたき（空中では細かく羽ばたき、翼撃時は大きく振り抜く）
      if (m.state === 'wing_slash') {
        const swing = m.stateTimer > 15 ? -0.85 : 0.95;
        ud.wingLeft.rotation.x = swing;
        ud.wingRight.rotation.x = -swing;
      } else if (isAirborne) {
        const flap = Math.sin(t * 2.4) * 0.42;
        ud.wingLeft.rotation.x = flap;
        ud.wingRight.rotation.x = -flap;
      } else {
        const idleFlap = Math.sin(t * 0.7) * 0.08;
        ud.wingLeft.rotation.x = -0.35 + idleFlap;
        ud.wingRight.rotation.x = 0.35 - idleFlap;
      }

      // 脚のポーズ（空中では鉤爪を構えて折り畳む）
      ud.legPivots.forEach((lp, idx) => {
        if (m.state === 'dive_attack') {
          lp.rotation.z = 0.65; // 鉤爪を前方に突き出す
        } else if (isAirborne) {
          lp.rotation.z = -0.45;
        } else if (m.state === 'walk') {
          const phase = idx === 0 ? 0 : Math.PI;
          lp.rotation.z = Math.sin(t * 1.4 + phase) * 0.42;
        } else {
          lp.rotation.z = 0;
        }
      });

      // 首・頭・二股尾羽のモーション
      if (m.state === 'dive_attack') {
        group.rotation.z = -0.55;
        ud.neckPivot.rotation.z = -0.35;
      } else if (m.state === 'beak_thrust') {
        ud.neckPivot.rotation.z = m.stateTimer > 13 ? 0.35 : -0.45;
        ud.headPivot.rotation.z = m.stateTimer > 13 ? -0.25 : 0.35;
      } else if (m.state === 'tail_fan') {
        group.rotation.y += m.stateTimer > 15 ? 0.45 : -0.6;
        ud.tailPivots.forEach((tp, idx) => {
          tp.rotation.y = (m.stateTimer > 15 ? 0.4 : -0.55) * (idx + 1) * 0.45;
        });
      } else if (m.state === 'land_fatigue' || m.state === 'stagger') {
        // 着地後の隙（翼を広げて息を整える）
        ud.neckPivot.rotation.z = -0.45 + Math.sin(t * 1.5) * 0.08;
        ud.headPivot.rotation.z = -0.25;
      } else {
        ud.neckPivot.rotation.z = Math.sin(t * 0.8) * 0.06;
        ud.headPivot.rotation.z = Math.cos(t * 0.8) * 0.05;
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
        R.ctx.fillStyle = '#c084fc';
        R.ctx.font = 'bold 13px sans-serif';
        R.ctx.textAlign = 'center';
        R.ctx.fillText(m.name, scr.x, scr.y);
        R.ctx.textAlign = 'left';
      }

      return true;
    }
  });
})();