/**
 * js/monsters/garbango.js
 * 岩猪竜「ガルバンゴ」3Dモデル・AI・☆1クエスト「大地を穿つ牙」
 */
(function () {
  const DB = window.GAME_DB;

  // ガルバンゴ専用3Dモデル構築（猪らしい丸み・ゴツゴツ岩甲殻・湾曲牙・こん棒尾）
  function buildGarbangoMesh() {
    const group = new THREE.Group();

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0x3e2718, // 濃い焦げ茶色の剛毛皮膚
      roughness: 0.78,
      metalness: 0.05
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: 0x855c3e, // 腹・脚の内側の柔らかい茶色
      roughness: 0.85,
      metalness: 0.04
    });
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x646b73, // 灰色の硬い岩甲殻
      roughness: 0.94,
      metalness: 0.14
    });
    const rockDarkMat = new THREE.MeshStandardMaterial({
      color: 0x4b5158, // 岩甲殻の陰影用
      roughness: 0.96,
      metalness: 0.1
    });
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x3b6318, // 甲殻の隙間や背中に生えた苔
      roughness: 0.95
    });
    const tuskMat = new THREE.MeshStandardMaterial({
      color: 0xebe2c5, // 黄ばんだ白い牙
      roughness: 0.3,
      metalness: 0.15
    });
    const hoofMat = new THREE.MeshStandardMaterial({
      color: 0x1f1b18, // 黒い蹄
      roughness: 0.5
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15, // 通常時：小さい黄色い目
      emissive: 0xca8a04,
      emissiveIntensity: 0.8
    });

    const bodyParts = [];

    // 1. 猪らしい前傾で丸みのあるずんぐり胴体（肩が盛り上がり腰に向かって締まる）
    const chestBody = new THREE.Mesh(new THREE.SphereGeometry(1.48, 16, 14), skinMat.clone());
    chestBody.scale.set(1.15, 0.96, 0.86);
    chestBody.position.set(0.65, 1.65, 0);
    chestBody.castShadow = true;
    group.add(chestBody);
    bodyParts.push(chestBody);

    const hipBody = new THREE.Mesh(new THREE.SphereGeometry(1.28, 14, 12), skinMat.clone());
    hipBody.scale.set(1.2, 0.9, 0.82);
    hipBody.position.set(-0.85, 1.52, 0);
    hipBody.castShadow = true;
    group.add(hipBody);
    bodyParts.push(hipBody);

    // 柔らかい腹（弱点部位）
    const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.88, 2.3, 12), bellyMat.clone());
    belly.rotation.z = Math.PI / 2;
    belly.scale.set(0.65, 1.0, 0.95);
    belly.position.set(-0.05, 0.92, 0);
    group.add(belly);
    bodyParts.push(belly);

    // 2. 背中のゴツゴツした多面体岩甲殻＆苔（猪の背鬣のように並ぶ岩塊）
    const rockClusters = [
      { pos: [1.1, 2.55, 0], r: 0.72, scale: [1.2, 0.75, 1.15], mat: rockMat },
      { pos: [0.35, 2.82, 0], r: 0.85, scale: [1.3, 0.85, 1.25], mat: rockDarkMat },
      { pos: [-0.45, 2.68, 0], r: 0.78, scale: [1.25, 0.78, 1.15], mat: rockMat },
      { pos: [-1.18, 2.38, 0], r: 0.62, scale: [1.15, 0.68, 0.98], mat: rockDarkMat },
      // 側面を覆う岩プレート
      { pos: [0.55, 2.15, 0.98], r: 0.58, scale: [1.5, 0.75, 0.55], mat: rockMat },
      { pos: [0.55, 2.15, -0.98], r: 0.58, scale: [1.5, 0.75, 0.55], mat: rockMat },
      { pos: [-0.45, 2.05, 0.92], r: 0.54, scale: [1.4, 0.7, 0.5], mat: rockDarkMat },
      { pos: [-0.45, 2.05, -0.92], r: 0.54, scale: [1.4, 0.7, 0.5], mat: rockDarkMat }
    ];
    for (const rc of rockClusters) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rc.r, 0), rc.mat.clone());
      rock.position.set(...rc.pos);
      rock.scale.set(...rc.scale);
      rock.rotation.set(0.2, 0.4, -0.15);
      rock.castShadow = true;
      group.add(rock);
      bodyParts.push(rock);
    }

    // 岩甲殻に生えた苔の塊
    const mossList = [
      [0.85, 2.98, 0.32],
      [0.2, 3.25, -0.28],
      [-0.5, 3.08, 0.35],
      [0.5, 2.45, 1.05],
      [-0.35, 2.35, -1.02]
    ];
    for (const [mx, my, mz] of mossList) {
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mossMat);
      moss.scale.set(1.4, 0.45, 1.2);
      moss.position.set(mx, my, mz);
      group.add(moss);
    }

    // 3. 四足（太くたくましい前脚・後脚＋内側の柔らかい皮膚＋黒い蹄）
    const legPivots = [];
    const legCoords = [
      [1.15, 0.95, 0.85],   // 左前脚
      [1.15, 0.95, -0.85],  // 右前脚
      [-1.1, 0.95, 0.82],   // 左後脚
      [-1.1, 0.95, -0.82]   // 右後脚
    ];
    legCoords.forEach(([lx, ly, lz]) => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, ly, lz);

      // 太もも〜脛
      const legUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.85, 10), skinMat.clone());
      legUpper.position.set(0, -0.35, 0);
      legUpper.castShadow = true;
      pivot.add(legUpper);
      bodyParts.push(legUpper);

      // 脚の内側の柔らかい茶色部分
      const innerSkin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, 0.16), bellyMat.clone());
      innerSkin.position.set(0, -0.32, lz > 0 ? -0.22 : 0.22);
      pivot.add(innerSkin);

      // 黒い蹄
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.22, 10), hoofMat);
      hoof.position.set(0.04, -0.84, 0);
      hoof.castShadow = true;
      pivot.add(hoof);

      group.add(pivot);
      legPivots.push(pivot);
    });

    // 4. 猪の頭部ピボット（くさび形の頭・鼻ディスク・耳・岩兜・湾曲牙2本）
    const headPivot = new THREE.Group();
    headPivot.position.set(1.75, 1.48, 0);
    group.add(headPivot);

    // 頭蓋（前方に向かってすぼまる猪の頭）
    const skull = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.95, 1.45, 12), skinMat.clone());
    skull.rotation.z = -Math.PI / 2 - 0.18;
    skull.scale.set(0.88, 1.0, 0.95);
    skull.position.set(0.65, -0.08, 0);
    skull.castShadow = true;
    headPivot.add(skull);
    bodyParts.push(skull);

    // 頭頂〜首筋の岩甲殻ヘルメット＋苔
    const headRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), rockMat.clone());
    headRock.scale.set(1.35, 0.62, 1.12);
    headRock.position.set(0.42, 0.55, 0);
    headRock.rotation.z = -0.25;
    headRock.castShadow = true;
    headPivot.add(headRock);
    bodyParts.push(headRock);

    const headMoss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mossMat);
    headMoss.scale.set(1.3, 0.45, 1.1);
    headMoss.position.set(0.32, 0.92, 0.28);
    headPivot.add(headMoss);

    // 太くて短い鼻先（猪特有の円盤型鼻＋鼻の穴）
    const snoutDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.32, 14), bellyMat.clone());
    snoutDisk.rotation.z = -Math.PI / 2 - 0.12;
    snoutDisk.position.set(1.42, -0.24, 0);
    snoutDisk.castShadow = true;
    headPivot.add(snoutDisk);
    bodyParts.push(snoutDisk);

    const nostrilGeo = new THREE.SphereGeometry(0.07, 8, 8);
    const nostrilL = new THREE.Mesh(nostrilGeo, hoofMat);
    nostrilL.position.set(1.57, -0.2, 0.14);
    const nostrilR = new THREE.Mesh(nostrilGeo, hoofMat);
    nostrilR.position.set(1.57, -0.2, -0.14);
    headPivot.add(nostrilL, nostrilR);

    // 猪の尖った耳（左右）
    const earGeo = new THREE.ConeGeometry(0.22, 0.52, 6);
    const earL = new THREE.Mesh(earGeo, skinMat.clone());
    earL.position.set(0.15, 0.68, 0.68);
    earL.rotation.set(0.45, 0, -0.25);
    const earR = new THREE.Mesh(earGeo, skinMat.clone());
    earR.position.set(0.15, 0.68, -0.68);
    earR.rotation.set(-0.45, 0, -0.25);
    headPivot.add(earL, earR);

    // 小さい目（通常は黄色、怒りで赤く光る）
    const eyeGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(0.78, 0.16, 0.68);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.78, 0.16, -0.68);
    headPivot.add(eyeL, eyeR);

    // 口の両脇から大きく上に反り返る2本の牙（右牙は先端が欠けている）
    function createCurvedTusk(side, isChipped) {
      const tGroup = new THREE.Group();
      tGroup.position.set(0.95, -0.35, side * 0.58);

      // 根元（外へ張り出す）
      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.58, 8), tuskMat);
      seg1.position.set(0.22, -0.02, side * 0.22);
      seg1.rotation.z = -1.15;
      seg1.rotation.x = side * 0.45;
      seg1.castShadow = true;
      tGroup.add(seg1);

      // 中間（上へ反り上がる）
      const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.55, 8), tuskMat);
      seg2.position.set(0.46, 0.24, side * 0.42);
      seg2.rotation.z = -0.45;
      seg2.rotation.x = side * 0.15;
      seg2.castShadow = true;
      tGroup.add(seg2);

      if (!isChipped) {
        // 左牙：鋭く天を突く先端
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.58, 8), tuskMat);
        tip.position.set(0.56, 0.72, side * 0.46);
        tip.rotation.z = 0.08;
        tip.castShadow = true;
        tGroup.add(tip);
      } else {
        // 右牙：途中で折れて欠けた短い先端
        const brokenTip = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.22, 8), tuskMat);
        brokenTip.position.set(0.52, 0.54, side * 0.44);
        brokenTip.rotation.z = -0.15;
        brokenTip.castShadow = true;
        tGroup.add(brokenTip);
      }
      return tGroup;
    }

    headPivot.add(createCurvedTusk(1, false));  // 左牙（完全）
    headPivot.add(createCurvedTusk(-1, true));  // 右牙（少し欠けている）

    // 5. 短い尻尾＆先の岩コブ（こん棒形状）
    const tailPivot = new THREE.Group();
    tailPivot.position.set(-1.95, 1.55, 0);
    group.add(tailPivot);

    const tailShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.85, 8), skinMat.clone());
    tailShaft.rotation.z = Math.PI / 2 - 0.35;
    tailShaft.position.set(-0.38, 0.12, 0);
    tailShaft.castShadow = true;
    tailPivot.add(tailShaft);
    bodyParts.push(tailShaft);

    const tailClub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), rockMat.clone());
    tailClub.scale.set(1.25, 0.95, 0.95);
    tailClub.position.set(-0.92, 0.28, 0);
    tailClub.castShadow = true;
    tailPivot.add(tailClub);
    bodyParts.push(tailClub);

    group.userData = {
      bodyParts,
      legPivots,
      headPivot,
      tailPivot,
      eyeMat
    };

    return group;
  }

  // ガルバンゴ登録（日本語名「岩猪竜 ガルバンゴ」）
  DB.registerMonster({
    species: 'garbango',
    name: '岩猪竜 ガルバンゴ',
    maxHp: 950,
    w: 145,
    h: 92,
    d: 82,
    staggerThreshold: 170,
    stunThreshold: 190,
    // 水:50(1.5倍), 火・雷・氷:30(等倍), 龍:25(0.75倍)
    weakness: { fire: 30, water: 50, thunder: 30, ice: 30, dragon: 25 },

    onCreate(m) {
      m.custom.garb = {
        animTick: 0,
        enraged: false,
        enrageTriggered: false,
        rushCount: 0,
        currentSwingId: 0,
        justTailSlammed: false
      };
    },

    onUpdate(m, ctx) {
      const g = m.custom.garb;
      g.animTick++;

      // 怒り状態移行チェック（HP55%以下で目が赤く発光し、最初に「岩ぶるぶる」を行う）
      if (!g.enrageTriggered && m.hp <= m.maxHp * 0.55) {
        g.enrageTriggered = true;
        g.enraged = true;
        m.state = 'rock_shake';
        m.stateTimer = 46;
        m.attackHitbox = null;
        g.currentSwingId = window.COMBAT.nextSwingId();
        ctx.sound.playSE('crit');
        ctx.renderer.addShake(5);
        ctx.combat.addText('怒り状態！岩甲殻が震える！', m.x + m.w / 2, m.y - m.h - 18, '#ef4444', 18, m.z || 0);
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

      const { dx, dz } = found;
      const absDx = Math.abs(dx);
      const absDz = Math.abs(dz);

      // --- 1. 岩ぶるぶる（怒り移行時＆怒り中の距離取りサイン攻撃） ---
      if (m.state === 'rock_shake') {
        m.vx *= 0.75;
        m.vz *= 0.75;
        m.stateTimer--;

        if (m.stateTimer <= 26 && m.stateTimer >= 10) {
          m.attackHitbox = {
            swingId: g.currentSwingId,
            x: m.x - 55,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: m.w + 110,
            h: m.h + 25,
            d: m.d + 110,
            damage: 11
          };
          if (m.stateTimer % 3 === 0) {
            const rx = m.x + Math.random() * m.w;
            const ry = m.y - m.h * 0.6;
            const rz = (m.z || 0) + (Math.random() - 0.5) * 90;
            ctx.combat.addParticles(rx, ry, '#9ca3af', 5, 4.5, rz);
            ctx.sound.playSE('hit');
          }
        } else {
          m.attackHitbox = null;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = 34;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 2. 直線突進の予備動作（前脚で地面を2回かく） ---
      if (m.state === 'rush_paw') {
        m.vx *= 0.75;
        m.vz *= 0.75;
        if (absDx > 15) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;

        if (m.stateTimer === 30 || m.stateTimer === 14) {
          const footX = m.facing === 1 ? m.x + m.w * 0.75 : m.x + m.w * 0.25;
          ctx.combat.addParticles(footX, ctx.GROUND_Y - 6, '#a8a29e', 6, 3.0, m.z || 0);
          ctx.sound.playSE('dodge');
        }

        if (m.stateTimer <= 0) {
          m.state = 'rush_charge';
          m.stateTimer = 36;
          g.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('slash_heavy');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 3. 直線突進（まっすぐ突っ込む・壁激突で目回しダウン） ---
      if (m.state === 'rush_charge') {
        const speed = g.enraged ? 11.2 : 9.6;
        m.vx = m.facing * speed;
        m.vz = 0;
        m.stateTimer--;

        m.attackHitbox = {
          swingId: g.currentSwingId,
          x: m.x,
          y: m.y,
          z: m.z || 0,
          w: m.w,
          h: m.h,
          d: m.d,
          damage: g.enraged ? 21 : 17
        };

        if (g.animTick % 3 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, ctx.GROUND_Y - 4, '#78716c', 3, 2.5, m.z || 0);
        }

        const maxW = (ctx && ctx.WORLD_WIDTH) || window.ENTITY.WORLD_WIDTH;
        const hitWall = (m.facing === -1 && m.x <= 46) || (m.facing === 1 && m.x >= maxW - m.w - 46);
        if (hitWall) {
          m.vx = -m.facing * 2.5;
          m.attackHitbox = null;
          m.state = 'wall_dizzy';
          m.stateTimer = 115;
          ctx.sound.playSE('crit');
          ctx.renderer.addShake(7);
          ctx.combat.addText('壁激突！目を回している！', m.x + m.w / 2, m.y - m.h - 20, '#facc15', 19, m.z || 0);
          ctx.combat.addParticles(m.facing === 1 ? m.x + m.w : m.x, m.y - m.h * 0.5, '#d6d3d1', 14, 4.5, m.z || 0);
          window.ENTITY.stepMonsterPhysics(m, ctx);
          return true;
        }

        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          if (g.enraged && g.rushCount < 1) {
            g.rushCount++;
            m.state = 'rush_turn';
            m.stateTimer = 16;
            m.vx *= 0.2;
          } else {
            g.rushCount = 0;
            m.state = 'cooldown';
            m.stateTimer = 44;
          }
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 4. 怒り時の急停止＆折り返しターン ---
      if (m.state === 'rush_turn') {
        m.vx *= 0.65;
        m.vz *= 0.65;
        m.stateTimer--;
        if (m.stateTimer === 8) {
          m.facing = dx >= 0 ? 1 : -1;
          ctx.combat.addParticles(m.x + m.w / 2, ctx.GROUND_Y - 5, '#ef4444', 6, 3.0, m.z || 0);
        }
        if (m.stateTimer <= 0) {
          m.state = 'rush_charge';
          m.stateTimer = 34;
          g.currentSwingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('slash_heavy');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 5. 壁激突後の目回しダウン状態 ---
      if (m.state === 'wall_dizzy') {
        m.vx *= 0.82;
        m.vz = 0;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          g.rushCount = 0;
          m.state = 'idle';
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 6. 牙振り上げ（近距離すくい上げ） ---
      if (m.state === 'tusk_up') {
        m.vx *= 0.78;
        m.vz *= 0.78;
        m.stateTimer--;

        if (m.stateTimer === 14) {
          m.vx = m.facing * 4.5;
          ctx.sound.playSE('slash');
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: m.facing === 1 ? m.x + m.w - 15 : m.x - 65,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: 80,
            h: m.h + 15,
            d: 85,
            damage: g.enraged ? 19 : 15
          };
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

      // --- 7. 尻尾叩きつけ（背後・横への張り付き牽制） ---
      if (m.state === 'tail_slam') {
        m.vx *= 0.78;
        m.vz *= 0.78;
        m.stateTimer--;

        if (m.stateTimer === 15) {
          ctx.sound.playSE('slash_heavy');
          ctx.renderer.addShake(4);
          const tailX = m.facing === 1 ? m.x - 85 : m.x + m.w - 10;
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: tailX,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: 95,
            h: 85,
            d: 135,
            damage: g.enraged ? 18 : 14
          };
          ctx.combat.addParticles(tailX + 45, ctx.GROUND_Y - 6, '#9ca3af', 8, 3.5, m.z || 0);
        } else if (m.stateTimer < 8) {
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

      // --- 8. 硬直（クールダウン） ---
      if (m.state === 'cooldown') {
        m.vx *= 0.8;
        m.vz *= 0.8;
        m.stateTimer--;
        if (m.stateTimer <= 0) m.state = 'idle';
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 9. 通常追跡＆行動選択 ---
      const isBehind = (m.facing === 1 && dx < -25) || (m.facing === -1 && dx > 25);
      if ((isBehind || absDz > 42) && absDx < 140 && absDz < 95 && !g.justTailSlammed) {
        g.justTailSlammed = true;
        m.state = 'tail_slam';
        m.stateTimer = 30;
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (absDx > 18) {
        m.facing = dx > 0 ? 1 : -1;
      }

      if (g.enraged && absDx < 150 && absDz < 85 && Math.random() < 0.015) {
        g.justTailSlammed = false;
        m.state = 'rock_shake';
        m.stateTimer = 42;
        g.currentSwingId = window.COMBAT.nextSwingId();
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (absDx < 115 && absDz < 52) {
        g.justTailSlammed = false;
        m.state = 'tusk_up';
        m.stateTimer = 28;
      } else if (absDx < 460 && absDz < 60 && Math.random() < 0.045) {
        g.justTailSlammed = false;
        g.rushCount = 0;
        m.state = 'rush_paw';
        m.stateTimer = 42;
      } else {
        const walkSpd = g.enraged ? 3.2 : 2.4;
        m.vx = (absDx > 18 ? m.facing : 0) * walkSpd;
        m.vz = absDz > 8 ? Math.sign(dz) * Math.min(2.2, absDz * 0.09) : 0;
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
        group = buildGarbangoMesh();
        R.scene.add(group);
        R.entityMeshes.set(key, group);
      }

      const pos = R.toWorldPos(m.x + m.w / 2, m.y, m.z || 0);
      group.position.copy(pos);
      group.rotation.y = m.facing === 1 ? 0 : Math.PI;
      group.rotation.z = 0;

      const ud = group.userData;
      const g = m.custom.garb || { animTick: 0, enraged: false };
      if (window.NET && !window.NET.isHost()) {
        g.animTick++;
      }
      const t = g.animTick * 0.14;

      const isEnraged = g.enraged || m.hp <= m.maxHp * 0.55;
      if (isEnraged) {
        ud.eyeMat.color.setHex(0xff1e1e);
        ud.eyeMat.emissive.setHex(0xff0000);
        ud.eyeMat.emissiveIntensity = 1.8;
      } else {
        ud.eyeMat.color.setHex(0xfacc15);
        ud.eyeMat.emissive.setHex(0xca8a04);
        ud.eyeMat.emissiveIntensity = 0.8;
      }

      const isMoving = m.state === 'walk' || m.state === 'rush_charge';
      const legFreq = m.state === 'rush_charge' ? 2.4 : 1.0;
      ud.legPivots.forEach((lp, idx) => {
        if (m.state === 'rush_paw' && idx === 0) {
          lp.rotation.z = Math.sin(t * 2.5) * 0.65;
        } else if (isMoving) {
          const phase = (idx === 0 || idx === 3) ? 0 : Math.PI;
          lp.rotation.z = Math.sin(t * legFreq + phase) * 0.45;
        } else {
          lp.rotation.z = 0;
        }
      });

      if (m.state === 'tusk_up') {
        ud.headPivot.rotation.z = m.stateTimer > 14 ? -0.35 : 0.52;
        ud.tailPivot.rotation.y = 0;
      } else if (m.state === 'tail_slam') {
        group.rotation.y += m.stateTimer > 12 ? 0.45 : -0.55;
        ud.tailPivot.rotation.y = m.stateTimer > 12 ? 0.6 : -0.75;
        ud.headPivot.rotation.z = 0;
      } else if (m.state === 'rock_shake') {
        group.position.x += Math.sin(t * 7) * 0.14;
        group.position.z += Math.cos(t * 7) * 0.14;
        ud.headPivot.rotation.z = Math.sin(t * 5) * 0.15;
      } else if (m.state === 'wall_dizzy' || m.state === 'stagger') {
        group.rotation.z = Math.sin(t * 1.5) * 0.08;
        ud.headPivot.rotation.z = -0.45;
      } else {
        ud.headPivot.rotation.z = Math.sin(t * 0.5) * 0.05;
        ud.tailPivot.rotation.y = Math.sin(t * 0.8) * 0.2;
      }

      const flashHex = m.flashTimer > 0 ? 0x777777 : 0x000000;
      for (const part of ud.bodyParts) {
        if (part.material && part.material.emissive) {
          part.material.emissive.setHex(flashHex);
        }
      }

      if (R.ctx) {
        const scr = R.worldToScreen(m.x + m.w / 2, m.y - m.h - 18, m.z || 0);
        if (m.state === 'wall_dizzy') {
          const ang = Date.now() * 0.012;
          R.ctx.fillStyle = '#facc15';
          R.ctx.font = 'bold 15px sans-serif';
          R.ctx.textAlign = 'center';
          R.ctx.fillText('★ ピヨり中 ★', scr.x + Math.cos(ang) * 10, scr.y - 16);
        }
        R.ctx.fillStyle = isEnraged ? '#fb7185' : '#fca5a5';
        R.ctx.font = 'bold 13px sans-serif';
        R.ctx.textAlign = 'center';
        R.ctx.fillText(m.name, scr.x, scr.y);
        R.ctx.textAlign = 'left';
      }

      return true;
    }
  });

  // ☆1クエスト「大地を穿つ牙」登録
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