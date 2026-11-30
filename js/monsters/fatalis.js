/**
 * js/monsters/fatalis.js
 * 伝説の黒龍「ミラボレアス」3Dモデル・AI・テストクエスト登録（動作確認用・低火力調整版）
 */
(function () {
  // index.htmlを編集せずに同階層の追加モンスターファイルを自動読み込み
  for (const file of ['garbango.js', 'tornagal.js', 'magnalog.js']) {
    if (!document.querySelector(`script[src*="${file}"]`)) {
      const s = document.createElement('script');
      s.src = `js/monsters/${file}`;
      s.onload = () => {
        const navQuest = document.getElementById('btn-nav-quest');
        if (navQuest && navQuest.classList.contains('active')) {
          navQuest.click();
        }
      };
      document.body.appendChild(s);
    }
  }

  const DB = window.GAME_DB;
  const SCALE = 0.045;
  // ミラボレアス専用3Dモデル構築
  function buildFatalisMesh(m) {
    const group = new THREE.Group();

    const scaleMat = new THREE.MeshStandardMaterial({
      color: 0x16181d,
      roughness: 0.42,
      metalness: 0.35
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: 0x262932,
      roughness: 0.55,
      metalness: 0.2
    });
    const wingMembraneMat = new THREE.MeshStandardMaterial({
      color: 0x22161a,
      roughness: 0.65,
      side: THREE.DoubleSide
    });
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0x3b3632,
      roughness: 0.35,
      metalness: 0.4
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xff2200,
      emissive: 0xff1100,
      emissiveIntensity: 1.4
    });
    const throatGlowMat = new THREE.MeshStandardMaterial({
      color: 0x1a1210,
      emissive: 0x000000,
      emissiveIntensity: 0
    });

    const bodyParts = []; // 被弾フラッシュ用マテリアル保持

    // 1. 胴体（重厚な黒龍の体躯）
    const torsoGeo = new THREE.BoxGeometry(4.6, 2.5, 2.7);
    const torso = new THREE.Mesh(torsoGeo, scaleMat.clone());
    torso.position.set(0, 2.5, 0);
    torso.rotation.z = 0.14;
    torso.castShadow = true;
    group.add(torso);
    bodyParts.push(torso);

    // 胸部（前方に張り出した胸郭）
    const chestGeo = new THREE.BoxGeometry(2.4, 2.3, 2.4);
    const chest = new THREE.Mesh(chestGeo, bellyMat.clone());
    chest.position.set(2.1, 3.1, 0);
    chest.rotation.z = 0.35;
    chest.castShadow = true;
    group.add(chest);
    bodyParts.push(chest);

    // 背中の棘（背びれスパイク）
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 5), hornMat);
      spike.position.set(-1.6 + i * 0.85, 3.9 + i * 0.15, 0);
      spike.rotation.z = -0.35;
      group.add(spike);
    }

    // 2. 4本の脚（前脚・後脚）
    const legGeo = new THREE.BoxGeometry(0.85, 2.2, 0.85);
    const legPositions = [
      [1.6, 1.1, 1.25], [1.6, 1.1, -1.25],
      [-1.5, 1.1, 1.25], [-1.5, 1.1, -1.25]
    ];
    for (const [lx, ly, lz] of legPositions) {
      const leg = new THREE.Mesh(legGeo, scaleMat.clone());
      leg.position.set(lx, ly, lz);
      leg.castShadow = true;
      group.add(leg);
      bodyParts.push(leg);
    }

    // 3. 多関節の長大な首＆頭部（ピボット階層構造）
    const neckPivot1 = new THREE.Group();
    neckPivot1.position.set(2.8, 3.8, 0);
    group.add(neckPivot1);

    const neckSeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, 2.5, 10), scaleMat.clone());
    neckSeg1.position.set(0.8, 1.0, 0);
    neckSeg1.rotation.z = -0.62;
    neckSeg1.castShadow = true;
    neckPivot1.add(neckSeg1);
    bodyParts.push(neckSeg1);

    const neckPivot2 = new THREE.Group();
    neckPivot2.position.set(1.6, 2.0, 0);
    neckPivot1.add(neckPivot2);

    const neckSeg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.72, 2.4, 10), scaleMat.clone());
    neckSeg2.position.set(0.9, 0.9, 0);
    neckSeg2.rotation.z = -0.78;
    neckSeg2.castShadow = true;
    neckPivot2.add(neckSeg2);
    bodyParts.push(neckSeg2);

    // 頭部グループ
    const headPivot = new THREE.Group();
    headPivot.position.set(1.8, 1.6, 0);
    neckPivot2.add(headPivot);

    // 上顎・頭蓋
    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.78, 1.15), scaleMat.clone());
    skull.position.set(0.75, 0.15, 0);
    skull.castShadow = true;
    headPivot.add(skull);
    bodyParts.push(skull);

    // 下顎（ブレス時に口が開く）
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 0.9), throatGlowMat);
    jaw.position.set(0.65, -0.32, 0);
    headPivot.add(jaw);

    // 輝く赤い双眸
    const eyeGeo = new THREE.SphereGeometry(0.13, 8, 8);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(0.95, 0.25, 0.56);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.95, 0.25, -0.56);
    headPivot.add(eyeL, eyeR);

    // 黒龍の4本の角（大角2本・副角2本）
    const hornBigGeo = new THREE.ConeGeometry(0.18, 2.2, 6);
    const hornL = new THREE.Mesh(hornBigGeo, hornMat);
    hornL.position.set(-0.45, 0.85, 0.42);
    hornL.rotation.z = 0.85;
    hornL.rotation.x = 0.18;

    const hornR = new THREE.Mesh(hornBigGeo, hornMat);
    hornR.position.set(-0.45, 0.85, -0.42);
    hornR.rotation.z = 0.85;
    hornR.rotation.x = -0.18;

    const hornSubGeo = new THREE.ConeGeometry(0.12, 1.3, 6);
    const subL = new THREE.Mesh(hornSubGeo, hornMat);
    subL.position.set(-0.2, 0.45, 0.58);
    subL.rotation.z = 1.05;
    subL.rotation.x = 0.35;

    const subR = new THREE.Mesh(hornSubGeo, hornMat);
    subR.position.set(-0.2, 0.45, -0.58);
    subR.rotation.z = 1.05;
    subR.rotation.x = -0.35;
    headPivot.add(hornL, hornR, subL, subR);

    // 4. 左右の巨大な翼（羽ばたきアニメーション用ピボット）
    function createWing(side) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(0.9, 3.6, side * 1.1);

      // 翼腕・翼骨
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 4.4), scaleMat.clone());
      arm.position.set(-0.3, 0.8, side * 2.1);
      arm.rotation.x = side * -0.35;
      arm.castShadow = true;
      wingPivot.add(arm);
      bodyParts.push(arm);

      // 翼膜（内側・外側）
      const memInner = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 2.8), wingMembraneMat);
      memInner.position.set(-1.3, 0.55, side * 1.5);
      memInner.rotation.x = side * -0.3;
      memInner.castShadow = true;
      wingPivot.add(memInner);

      const memOuter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 3.2), wingMembraneMat);
      memOuter.position.set(-1.7, 1.1, side * 3.7);
      memOuter.rotation.x = side * -0.15;
      memOuter.rotation.y = side * 0.25;
      memOuter.castShadow = true;
      wingPivot.add(memOuter);

      return wingPivot;
    }

    const wingLeft = createWing(1);
    const wingRight = createWing(-1);
    group.add(wingLeft, wingRight);

    // 5. 4節の超ロング尻尾
    const tailPivots = [];
    let parentTail = group;
    for (let i = 0; i < 4; i++) {
      const tp = new THREE.Group();
      tp.position.set(i === 0 ? -2.2 : -2.2, i === 0 ? 2.1 : -0.15, 0);
      const rTop = Math.max(0.18, 0.72 - i * 0.15);
      const rBot = Math.max(0.1, 0.56 - i * 0.14);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rBot, rTop, 2.4, 8), scaleMat.clone());
      seg.rotation.z = Math.PI / 2 - 0.12;
      seg.position.set(-1.1, -0.1, 0);
      seg.castShadow = true;
      tp.add(seg);
      bodyParts.push(seg);
      parentTail.add(tp);
      tailPivots.push(tp);
      parentTail = tp;
    }

    // 6. 火炎ブレス球メッシュ（攻撃時のみ表示）
    const fireBall = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xff6a00 })
    );
    fireBall.visible = false;
    group.add(fireBall);

    group.userData = {
      bodyParts,
      neckPivot1,
      neckPivot2,
      headPivot,
      jaw,
      throatGlowMat,
      wingLeft,
      wingRight,
      tailPivots,
      fireBall
    };

    return group;
  }

  // ミラボレアス登録
  DB.registerMonster({
    species: 'fatalis',
    name: '黒龍ミラボレアス (演習個体)',
    maxHp: 2200,
    w: 220,
    h: 175,
    d: 110,
    staggerThreshold: 260,
    stunThreshold: 300,
    weakness: { dragon: 1.4, fire: 1.2, thunder: 0.8, water: 0.7, ice: 0.8 },

    onCreate(m) {
      m.custom.fat = {
        animTick: 0,
        sweepDir: 1,
        breathX: 0,
        breathY: 0,
        breathZ: 0,
        breathActive: false
      };
    },

    onUpdate(m, ctx) {
      const f = m.custom.fat;
      f.animTick++;
      f.breathActive = false;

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

      // --- 1. 予備動作：単発火炎ブレス溜め ---
      if (m.state === 'breath_windup') {
        m.vx *= 0.78;
        m.vz *= 0.78;
        if (absDx > 20) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          m.state = 'breath_fire';
          m.stateTimer = 34;
          f.breathX = m.facing === 1 ? m.x + m.w + 20 : m.x - 20;
          f.breathY = ctx.GROUND_Y - 35;
          f.breathZ = m.z || 0;
          f.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('slash_heavy');
          ctx.renderer.addShake(4);
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 2. 発射：単発火炎ブレス（口元から火球先端まで炎全体に判定） ---
      if (m.state === 'breath_fire') {
        m.vx = 0;
        m.vz = 0;
        m.stateTimer--;
        f.breathActive = true;
        f.breathX += m.facing * 15;

        const mouthX = m.facing === 1 ? m.x + m.w : m.x;
        const minX = Math.min(mouthX, f.breathX) - 70;
        const maxX = Math.max(mouthX, f.breathX) + 70;

        m.attackHitbox = {
          swingId: f.currentSwingId,
          x: minX,
          y: ctx.GROUND_Y,
          z: f.breathZ,
          w: maxX - minX,
          h: 160,
          d: 180,
          damage: 18
        };

        if (f.animTick % 2 === 0) {
          ctx.combat.addParticles(f.breathX, f.breathY, '#ff6a00', 5, 4.2, f.breathZ);
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = 42;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 3. 予備動作：薙ぎ払いブレス ---
      if (m.state === 'sweep_windup') {
        m.vx *= 0.75;
        m.vz *= 0.75;
        if (absDx > 20) m.facing = dx > 0 ? 1 : -1;
        f.sweepDir = dz >= 0 ? -1 : 1;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          m.state = 'sweep_fire';
          m.stateTimer = 42;
          f.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('crit');
          ctx.renderer.addShake(5);
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 4. 発射：薙ぎ払いブレス（口元から前方380pxの炎全体に判定） ---
      if (m.state === 'sweep_fire') {
        m.vx = 0;
        m.vz = 0;
        m.stateTimer--;
        const progress = 1 - (m.stateTimer / 42);
        const sweepZ = (m.z || 0) + f.sweepDir * (-160 + progress * 320);
        f.breathActive = true;
        f.breathX = m.facing === 1 ? m.x + m.w + 190 : m.x - 190;
        f.breathY = ctx.GROUND_Y - 35;
        f.breathZ = sweepZ;

        m.attackHitbox = {
          swingId: f.currentSwingId,
          x: m.facing === 1 ? m.x + m.w - 30 : m.x - 380,
          y: ctx.GROUND_Y,
          z: sweepZ,
          w: 410,
          h: 160,
          d: 180,
          damage: 20
        };

        ctx.combat.addParticles(f.breathX, f.breathY, '#ff4500', 4, 4.5, sweepZ);

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = 50;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 5. 這いずり突進（低火力: 14ダメージ） ---
      if (m.state === 'crawl_windup') {
        m.vx *= 0.75;
        m.vz *= 0.75;
        if (absDx > 20) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          m.state = 'crawl_rush';
          m.stateTimer = 28;
          f.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('slash_heavy');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'crawl_rush') {
        m.vx = m.facing * 10.5;
        m.vz = Math.sign(dz) * 1.6;
        m.stateTimer--;
        m.attackHitbox = {
          swingId: f.currentSwingId,
          x: m.x,
          y: m.y,
          z: m.z || 0,
          w: m.w,
          h: 105,
          d: m.d + 25,
          damage: 14
        };
        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = 40;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 6. 尻尾薙ぎ払い（低火力: 12ダメージ） ---
      if (m.state === 'tail_sweep') {
        m.vx *= 0.8;
        m.vz *= 0.8;
        m.stateTimer--;
        if (m.stateTimer === 16) {
          ctx.sound.playSE('slash');
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: m.facing === 1 ? m.x - 190 : m.x + m.w,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: 190,
            h: 90,
            d: 160,
            damage: 12
          };
        } else if (m.stateTimer < 8) {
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

      // --- 7. 硬直（クールダウン） ---
      if (m.state === 'cooldown') {
        m.vx *= 0.82;
        m.vz *= 0.82;
        m.stateTimer--;
        if (m.stateTimer <= 0) m.state = 'idle';
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 8. 追跡移動＆攻撃選択（確実にターゲットへ向かい、射程に入ったら即攻撃） ---
      const isBehind = (m.facing === 1 && dx < -60) || (m.facing === -1 && dx > 60);
      if (isBehind && !f.justTailSwept && absDx < 200 && absDz < 110) {
        f.justTailSwept = true;
        m.state = 'tail_sweep';
        m.stateTimer = 28;
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // ターゲットの方向へしっかり振り向く
      if (absDx > 20) {
        m.facing = dx > 0 ? 1 : -1;
      }

      // 近〜中距離に入ったら確実に攻撃発動
      if (absDx < 290 && absDz < 85) {
        f.justTailSwept = false;
        if (Math.random() < 0.55) {
          m.state = 'crawl_windup';
          m.stateTimer = 24;
        } else {
          m.state = 'sweep_windup';
          m.stateTimer = 30;
        }
      } else if (absDx < 620 && absDz < 105 && Math.random() < 0.08) {
        // 遠距離からの火炎ブレス
        f.justTailSwept = false;
        m.state = 'breath_windup';
        m.stateTimer = 28;
      } else {
        // ターゲットに向かってしっかり追跡移動
        m.vx = (absDx > 20 ? m.facing : 0) * 3.4;
        m.vz = absDz > 10 ? Math.sign(dz) * Math.min(2.6, absDz * 0.1) : 0;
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
        group = buildFatalisMesh(m);
        R.scene.add(group);
        R.entityMeshes.set(key, group);
      }

      const pos = R.toWorldPos(m.x + m.w / 2, m.y, m.z || 0);
      group.position.copy(pos);
      group.rotation.y = m.facing === 1 ? 0 : Math.PI;

      const ud = group.userData;
      if (window.NET && !window.NET.isHost() && m.custom && m.custom.fat) {
        m.custom.fat.animTick++;
        if (m.custom.fat.breathActive && R.ctx && window.COMBAT) {
          window.COMBAT.addParticles(m.custom.fat.breathX, m.custom.fat.breathY, '#ff6a00', 3, 4.0, m.custom.fat.breathZ);
        }
      }
      const t = (m.custom.fat ? m.custom.fat.animTick : Date.now() * 0.05) * 0.08;

      // 翼の羽ばたきアニメーション
      const flapSpeed = m.state.includes('windup') || m.state.includes('fire') ? 2.4 : 1.0;
      const flap = Math.sin(t * flapSpeed) * 0.38;
      ud.wingLeft.rotation.x = flap;
      ud.wingRight.rotation.x = -flap;

      // 尻尾のうねりアニメーション
      ud.tailPivots.forEach((tp, idx) => {
        const tailSwing = m.state === 'tail_sweep'
          ? Math.sin(t * 4) * 0.65
          : Math.sin(t * 1.2 - idx * 0.7) * 0.16;
        tp.rotation.y = tailSwing;
      });

      // 首・頭・顎のポーズ制御
      if (m.state === 'crawl_windup' || m.state === 'crawl_rush') {
        // 這いずり姿勢（首を低く前へ突き出す）
        group.position.y -= 0.65;
        ud.neckPivot1.rotation.z = -0.55;
        ud.neckPivot2.rotation.z = -0.35;
        ud.headPivot.rotation.z = 0.75;
        ud.jaw.rotation.z = -0.35;
      } else if (m.state === 'breath_windup' || m.state === 'sweep_windup') {
        // ブレス溜め（首を大きく反らし、喉が灼熱発光）
        ud.neckPivot1.rotation.z = 0.32;
        ud.neckPivot2.rotation.z = 0.25;
        ud.headPivot.rotation.z = -0.35;
        ud.jaw.rotation.z = -0.55;
        ud.throatGlowMat.emissive.setHex(0xff5500);
        ud.throatGlowMat.emissiveIntensity = 1.6;
      } else if (m.state === 'breath_fire' || m.state === 'sweep_fire') {
        // ブレス放射中
        ud.neckPivot1.rotation.z = -0.22;
        ud.neckPivot2.rotation.z = -0.18;
        ud.headPivot.rotation.z = 0.25;
        ud.jaw.rotation.z = -0.65;
        ud.throatGlowMat.emissive.setHex(0xff7700);
        ud.throatGlowMat.emissiveIntensity = 2.0;
      } else if (m.state === 'stagger') {
        // 怯み・気絶（首をガクッと垂らす）
        ud.neckPivot1.rotation.z = -0.65;
        ud.neckPivot2.rotation.z = -0.45;
        ud.headPivot.rotation.z = 0.55;
        ud.jaw.rotation.z = -0.2;
        ud.throatGlowMat.emissive.setHex(0x000000);
      } else {
        // 通常時の威厳ある首の揺れ
        ud.neckPivot1.rotation.z = Math.sin(t) * 0.08;
        ud.neckPivot2.rotation.z = Math.cos(t) * 0.08;
        ud.headPivot.rotation.z = Math.sin(t + 0.5) * 0.06;
        ud.jaw.rotation.z = -0.08;
        ud.throatGlowMat.emissive.setHex(0x000000);
      }

      // ブレス炎球の3D位置更新
      if (m.custom.fat && m.custom.fat.breathActive) {
        ud.fireBall.visible = true;
        const bWorld = R.toWorldPos(m.custom.fat.breathX, m.custom.fat.breathY, m.custom.fat.breathZ);
        // groupローカル座標へ変換
        const localB = group.worldToLocal(bWorld.clone());
        ud.fireBall.position.copy(localB);
        const pulse = 0.9 + Math.sin(t * 8) * 0.25;
        ud.fireBall.scale.set(pulse, pulse, pulse);
      } else {
        ud.fireBall.visible = false;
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
        const scr = R.worldToScreen(m.x + m.w / 2, m.y - m.h - 22, m.z || 0);
        R.ctx.fillStyle = '#f87171';
        R.ctx.font = 'bold 14px sans-serif';
        R.ctx.textAlign = 'center';
        R.ctx.fillText(m.name, scr.x, scr.y);
        R.ctx.textAlign = 'left';
      }

      return true;
    }
  });

  // 動作確認用・低火力テストクエスト登録
  DB.registerQuest({
    id: 'q_fatalis_test',
    vol: 99,
    rank: '特別演習',
    title: '【動作確認】伝説の黒龍・演習戦',
    tag: 'FATALIS 3D TEST',
    bgTheme: 'ruins',
    timeLimitSec: 900,
    maxCarts: 5,
    desc: '3Dモデル化した黒龍ミラボレアスの動作・当たり判定・ブレス挙動を確認する演習クエスト（被ダメージ低め調整）。',
    targets: [
      { species: 'fatalis', spawnX: 980, spawnZ: 0, hpMult: 1.0, atkMult: 1.0 }
    ]
  });

  // ☆1クエスト：岩猪竜 ガルバンゴ（「大地を穿つ牙」）
  DB.registerQuest({
    id: 'q_garbango_01',
    vol: 1,
    rank: '☆1',
    title: '大地を穿つ牙',
    tag: 'GARBANGO HUNT',
    bgTheme: 'forest',
    timeLimitSec: 600,
    maxCarts: 3,
    desc: '森の奥や岩場に棲む岩猪竜ガルバンゴの狩猟。地面を2回かいたら直線突進の合図。壁に激突させると大きな隙が生まれる。',
    targets: [
      { species: 'garbango', spawnX: 820, spawnZ: 0, hpMult: 1.0, atkMult: 1.0 }
    ]
  });
})();