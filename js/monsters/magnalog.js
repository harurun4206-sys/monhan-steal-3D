/**
 * js/monsters/magnalog.js
 * 熔殻蛙（ようかくがえる）マグナログ 3Dモデル・AI・☆1クエスト登録
 */
(function () {
  const DB = window.GAME_DB;

  // マグナログ専用3Dモデル構築（黒曜石装甲＋発光マグマ亀裂＋重厚な両生種ボディ）
  function buildMagnalogMesh() {
    const group = new THREE.Group();

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.72,
      metalness: 0.25
    });
    const darkRockMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      roughness: 0.85,
      metalness: 0.15
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: 0x44403c,
      roughness: 0.65
    });
    const magmaMat = new THREE.MeshStandardMaterial({
      color: 0xff5500,
      emissive: 0xff3b00,
      emissiveIntensity: 1.2,
      roughness: 0.3
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffaa00,
      emissive: 0xff6a00,
      emissiveIntensity: 1.5
    });
    // 背中の棘専用マテリアル（通常時は黒曜石、怒り時に真っ赤に灼熱発光！）
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.55,
      metalness: 0.2
    });

    const bodyParts = [];

    // 1. どっしりとしたガマ胴体
    const torso = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 2.9), obsidianMat.clone());
    torso.position.set(-0.2, 1.8, 0);
    torso.rotation.z = 0.12;
    torso.castShadow = true;
    group.add(torso);
    bodyParts.push(torso);

    // 腹部（やや明るい岩肌）
    const belly = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.9, 2.5), bellyMat.clone());
    belly.position.set(0.1, 1.0, 0);
    belly.castShadow = true;
    group.add(belly);
    bodyParts.push(belly);

    // 2. 背中の溶岩岩殻＆発光するマグマ斑点・亀裂
    const shell = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 2.6), darkRockMat.clone());
    shell.position.set(-0.3, 2.9, 0);
    shell.rotation.z = 0.08;
    shell.castShadow = true;
    group.add(shell);
    bodyParts.push(shell);

    // 発光マグマ斑点＆亀裂（背中・側面）
    const crackPositions = [
      [-0.2, 3.48, 0, 2.7, 0.14, 0.34],
      [-0.4, 3.32, 0.88, 2.3, 0.14, 0.28],
      [-0.4, 3.32, -0.88, 2.3, 0.14, 0.28],
      [0.35, 2.65, 1.34, 0.32, 1.15, 0.16],
      [0.35, 2.65, -1.34, 0.32, 1.15, 0.16],
      [-0.85, 2.55, 1.34, 0.32, 1.05, 0.16],
      [-0.85, 2.55, -1.34, 0.32, 1.05, 0.16],
      [-1.55, 2.45, 0.75, 0.35, 0.35, 0.35],
      [-1.55, 2.45, -0.75, 0.35, 0.35, 0.35]
    ];
    for (const [cx, cy, cz, cw, ch, cd] of crackPositions) {
      const crack = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), magmaMat);
      crack.position.set(cx, cy, cz);
      group.add(crack);
    }

    // 背中の黒曜石トゲ岩（怒り時に真っ赤に赤熱化する）
    const spikeCoords = [
      [-1.15, 3.9, 0, 0.48, 1.2],
      [-0.1, 4.0, 0.48, 0.44, 1.15],
      [-0.1, 4.0, -0.48, 0.44, 1.15],
      [0.85, 3.75, 0, 0.38, 0.95],
      [-0.65, 3.65, 1.05, 0.3, 0.75],
      [-0.65, 3.65, -1.05, 0.3, 0.75]
    ];
    for (const [sx, sy, sz, sr, sh] of spikeCoords) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(sr, sh, 5), spikeMat);
      sp.position.set(sx, sy, sz);
      sp.rotation.z = -0.15;
      sp.castShadow = true;
      group.add(sp);
    }

    // 3. 巨大な頭部＆開閉する下顎（喉元はマグマ発光）
    const headPivot = new THREE.Group();
    headPivot.position.set(1.6, 2.1, 0);
    group.add(headPivot);

    const upperHead = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, 2.3), obsidianMat.clone());
    upperHead.position.set(0.75, 0.25, 0);
    upperHead.castShadow = true;
    headPivot.add(upperHead);
    bodyParts.push(upperHead);

    // 眉間の岩角
    const browL = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.7, 4), darkRockMat);
    browL.position.set(0.8, 0.9, 0.75);
    browL.rotation.z = -0.45;
    const browR = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.7, 4), darkRockMat);
    browR.position.set(0.8, 0.9, -0.75);
    browR.rotation.z = -0.45;
    headPivot.add(browL, browR);

    // 爛々と光る双眸
    const eyeGeo = new THREE.SphereGeometry(0.18, 10, 10);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(1.25, 0.52, 1.08);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(1.25, 0.52, -1.08);
    headPivot.add(eyeL, eyeR);

    // 下顎（喉袋兼用・ブレス時に大きく開いて発光）
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0.1, -0.25, 0);
    headPivot.add(jawPivot);

    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 2.0), bellyMat.clone());
    lowerJaw.position.set(0.75, -0.15, 0);
    lowerJaw.castShadow = true;
    jawPivot.add(lowerJaw);
    bodyParts.push(lowerJaw);

    const throatCore = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.25, 1.4), magmaMat);
    throatCore.position.set(0.7, 0.08, 0);
    jawPivot.add(throatCore);

    // 4. 太く力強い前脚（左右）とカエルらしい跳躍後脚（左右）
    const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.7, 0.95), obsidianMat.clone());
    frontLeft.position.set(1.35, 0.85, 1.55);
    frontLeft.rotation.z = -0.15;
    frontLeft.castShadow = true;

    const frontRight = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.7, 0.95), obsidianMat.clone());
    frontRight.position.set(1.35, 0.85, -1.55);
    frontRight.rotation.z = -0.15;
    frontRight.castShadow = true;

    const backLeft = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.45, 1.05), darkRockMat.clone());
    backLeft.position.set(-1.35, 0.72, 1.55);
    backLeft.rotation.z = 0.25;
    backLeft.castShadow = true;

    const backRight = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.45, 1.05), darkRockMat.clone());
    backRight.position.set(-1.35, 0.72, -1.55);
    backRight.rotation.z = 0.25;
    backRight.castShadow = true;

    group.add(frontLeft, frontRight, backLeft, backRight);
    bodyParts.push(frontLeft, frontRight, backLeft, backRight);

    // 5. 短い岩塊の尾
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.4, 6), darkRockMat.clone());
    tail.position.set(-2.35, 1.4, 0);
    tail.rotation.z = Math.PI / 2 - 0.2;
    tail.castShadow = true;
    group.add(tail);
    bodyParts.push(tail);

    // 6. 吐き出す熔岩弾メッシュ
    const magmaOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xff5500 })
    );
    magmaOrb.visible = false;
    group.add(magmaOrb);

    group.userData = {
      bodyParts,
      magmaMat,
      eyeMat,
      spikeMat,
      headPivot,
      jawPivot,
      frontLeft,
      frontRight,
      backLeft,
      backRight,
      magmaOrb
    };

    return group;
  }

  // 熔殻蛙 マグナログ 登録
  DB.registerMonster({
    species: 'magnalog',
    name: '熔殻蛙 マグナログ',
    maxHp: 5000,
    w: 175,
    h: 145,
    d: 115,
    staggerThreshold: 320,
    stunThreshold: 340,
    // 火: 無効(0), 水: 大弱点(1.4), 氷: 弱点(1.25), 雷/龍: 通りにくい(0.85)
    weakness: { fire: 0, water: 1.4, ice: 1.25, thunder: 0.85, dragon: 0.85 },

    onCreate(m) {
      m.custom.mag = {
        animTick: 0,
        enraged: false,
        lastHp: m.hp,
        waterAccum: 0,
        cooledTimer: 0,
        orbActive: false,
        orbX: 0,
        orbY: 0,
        orbZ: 0,
        orbVx: 0,
        orbVy: 0,
        orbVz: 0,
        swingId: 0
      };
    },

    onUpdate(m, ctx) {
      const mg = m.custom.mag;
      mg.animTick++;

      // 水属性弱点ギミック：HP減少時に水弱点判定で蓄積し、一定値で「冷却大ダウン」！
      if (m.hp < mg.lastHp) {
        const diff = mg.lastHp - m.hp;
        mg.lastHp = m.hp;
        if (mg.cooledTimer <= 0) {
          mg.waterAccum += diff;
        }
      }
      if (mg.cooledTimer > 0) {
        mg.cooledTimer--;
      }

      // HP 70%以下で怒り移行（背中のマグマ活性化）
      if (!mg.enraged && m.hp <= m.maxHp * 0.7) {
        mg.enraged = true;
        m.atkMult = 1.2;
        ctx.sound.playSE('crit');
        ctx.renderer.addShake(7);
        ctx.combat.addText('🔥 熔殻蛙マグナログ 怒り状態！炉心活性化！', m.x + m.w / 2, m.y - m.h - 28, '#fb923c', 20, m.z || 0);
      }

      // 吐き出した熔岩弾の飛翔＆着弾判定
      if (mg.orbActive) {
        mg.orbX += mg.orbVx;
        mg.orbY += mg.orbVy;
        mg.orbZ += mg.orbVz;
        mg.orbVy += 0.42; // 重力で放物線を描く

        if (mg.animTick % 2 === 0) {
          ctx.combat.addParticles(mg.orbX, mg.orbY, '#ff6a00', 3, 3.0, mg.orbZ);
        }

        // 地面に着弾したら溶岩爆発！
        if (mg.orbY >= ctx.GROUND_Y) {
          mg.orbActive = false;
          ctx.sound.playSE('slash_heavy');
          ctx.renderer.addShake(6);
          ctx.combat.addParticles(mg.orbX, ctx.GROUND_Y - 10, '#ff4500', 22, 6.0, mg.orbZ);
          m.attackHitbox = {
            swingId: window.COMBAT.nextSwingId(),
            x: mg.orbX - 85,
            y: ctx.GROUND_Y,
            z: mg.orbZ,
            w: 170,
            h: 115,
            d: 140,
            damage: 24
          };
          mg.orbClearTimer = 8;
        }
      }
      if (mg.orbClearTimer > 0) {
        mg.orbClearTimer--;
        if (mg.orbClearTimer <= 0 && m.state !== 'rush_attack' && m.state !== 'bite_attack' && m.state !== 'press_land') {
          m.attackHitbox = null;
        }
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
      const speedMult = mg.enraged ? 1.25 : 1.0;

      // --- 1. 技①：のっしのし重戦車突進 ---
      if (m.state === 'rush_windup') {
        m.vx *= 0.75;
        m.vz *= 0.75;
        if (absDx > 20) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          m.state = 'rush_attack';
          m.stateTimer = 30;
          mg.swingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('slash_heavy');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'rush_attack') {
        m.vx = m.facing * 9.5 * speedMult;
        m.vz = Math.sign(dz) * 1.4;
        m.stateTimer--;
        m.attackHitbox = {
          swingId: mg.swingId,
          x: m.x,
          y: m.y,
          z: m.z || 0,
          w: m.w,
          h: 115,
          d: m.d + 20,
          damage: 20
        };
        if (mg.animTick % 3 === 0) {
          ctx.combat.addParticles(m.x + m.w / 2, ctx.GROUND_Y - 5, '#78716c', 3, 2.5, m.z || 0);
        }
        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = mg.enraged ? 34 : 46;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 2. 技②：岩砕き噛みつき（近接） ---
      if (m.state === 'bite_windup') {
        m.vx *= 0.75;
        m.vz *= 0.75;
        if (absDx > 20) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          m.state = 'bite_attack';
          m.stateTimer = 18;
          m.vx = m.facing * 6.5;
          mg.swingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('slash_heavy');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'bite_attack') {
        m.vx *= 0.85;
        m.stateTimer--;
        if (m.stateTimer >= 6) {
          m.attackHitbox = {
            swingId: mg.swingId,
            x: m.facing === 1 ? m.x + m.w - 20 : m.x - 95,
            y: m.y,
            z: m.z || 0,
            w: 115,
            h: 105,
            d: 110,
            damage: 22
          };
        } else {
          m.attackHitbox = null;
        }
        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = mg.enraged ? 30 : 42;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 3. 技③：大ジャンプ重圧プレス（大きくしゃがんで跳躍→着地衝撃波） ---
      if (m.state === 'press_windup') {
        m.vx *= 0.7;
        m.vz *= 0.7;
        if (absDx > 20) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          m.state = 'press_air';
          m.stateTimer = 42;
          m.vy = -13.5;
          m.vx = Math.max(-11, Math.min(11, dx / 26));
          m.vz = Math.max(-5, Math.min(5, dz / 26));
          mg.swingId = window.COMBAT.nextSwingId();
          ctx.sound.playSE('dodge');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'press_air') {
        m.stateTimer--;
        // 着地判定
        if (m.y >= ctx.GROUND_Y - 2 && m.vy >= 0 && m.stateTimer < 34) {
          m.y = ctx.GROUND_Y;
          m.vy = 0;
          m.vx = 0;
          m.vz = 0;
          m.state = 'press_land';
          m.stateTimer = 14;
          ctx.sound.playSE('crit');
          ctx.renderer.addShake(9);
          ctx.combat.addParticles(m.x + m.w / 2, ctx.GROUND_Y - 8, '#ff5500', 26, 6.5, m.z || 0);
          m.attackHitbox = {
            swingId: mg.swingId,
            x: m.x - 65,
            y: ctx.GROUND_Y,
            z: m.z || 0,
            w: m.w + 130,
            h: 95,
            d: m.d + 110,
            damage: 28
          };
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      if (m.state === 'press_land') {
        m.vx = 0;
        m.vz = 0;
        m.stateTimer--;
        if (m.stateTimer <= 6) m.attackHitbox = null;
        if (m.stateTimer <= 0) {
          m.attackHitbox = null;
          m.state = 'cooldown';
          m.stateTimer = mg.enraged ? 42 : 55;
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 4. 技④：熔岩弾ブレス（中〜遠距離） ---
      if (m.state === 'spit_windup') {
        m.vx *= 0.75;
        m.vz *= 0.75;
        if (absDx > 20) m.facing = dx > 0 ? 1 : -1;
        m.stateTimer--;
        if (m.stateTimer <= 0) {
          m.state = 'cooldown';
          m.stateTimer = mg.enraged ? 34 : 46;
          mg.orbActive = true;
          mg.orbX = m.facing === 1 ? m.x + m.w + 15 : m.x - 15;
          mg.orbY = m.y - m.h * 0.65;
          mg.orbZ = m.z || 0;
          const flightFrames = 32;
          mg.orbVx = Math.max(-14, Math.min(14, (dx - m.facing * 50) / flightFrames));
          mg.orbVz = Math.max(-5, Math.min(5, dz / flightFrames));
          mg.orbVy = -7.5;
          ctx.sound.playSE('slash_heavy');
        }
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 5. 硬直（クールダウン） ---
      if (m.state === 'cooldown') {
        m.vx *= 0.82;
        m.vz *= 0.82;
        m.stateTimer--;
        if (m.stateTimer <= 0) m.state = 'idle';
        window.ENTITY.stepMonsterPhysics(m, ctx);
        return true;
      }

      // --- 6. 追跡移動＆攻撃選択 ---
      if (absDx > 20) {
        m.facing = dx > 0 ? 1 : -1;
      }

      if (absDx < 185 && absDz < 75) {
        // 近距離：岩砕き噛みつき or 大ジャンプ重圧プレス
        if (Math.random() < 0.62) {
          m.state = 'bite_windup';
          m.stateTimer = mg.enraged ? 20 : 26;
        } else {
          m.state = 'press_windup';
          m.stateTimer = mg.enraged ? 24 : 32;
        }
      } else if (absDx < 420 && absDz < 95 && Math.random() < 0.06) {
        // 中距離：重戦車突進 or 大ジャンププレス
        if (Math.random() < 0.55) {
          m.state = 'rush_windup';
          m.stateTimer = mg.enraged ? 22 : 28;
        } else {
          m.state = 'press_windup';
          m.stateTimer = mg.enraged ? 24 : 32;
        }
      } else if (absDx >= 260 && absDx < 640 && !mg.orbActive && Math.random() < (mg.enraged ? 0.08 : 0.045)) {
        // 遠距離：熔岩弾ブレス
        m.state = 'spit_windup';
        m.stateTimer = mg.enraged ? 22 : 28;
      } else {
        // のっしのし追跡歩行
        m.vx = (absDx > 20 ? m.facing : 0) * 2.5 * speedMult;
        m.vz = absDz > 10 ? Math.sign(dz) * Math.min(2.1, absDz * 0.09) : 0;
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
        group = buildMagnalogMesh();
        R.scene.add(group);
        R.entityMeshes.set(key, group);
      }

      const pos = R.toWorldPos(m.x + m.w / 2, m.y, m.z || 0);
      group.position.copy(pos);
      group.rotation.y = m.facing === 1 ? 0 : Math.PI;

      const ud = group.userData;
      const mg = m.custom.mag || { animTick: Date.now() * 0.05, enraged: false };
      if (window.NET && !window.NET.isHost()) {
        mg.animTick++;
        if (m.hp <= m.maxHp * 0.7) mg.enraged = true;
      }
      const t = mg.animTick * 0.1;

      // 怒り時は「目・背中の斑点（亀裂）・背中の棘」が真っ赤に灼熱発光＆火の粉が舞う！
      if (mg.enraged) {
        const pulse = 2.0 + Math.sin(t * 3.0) * 0.6;
        // 背中の斑点＆喉元：真紅発光
        ud.magmaMat.color.setHex(0xff1a00);
        ud.magmaMat.emissive.setHex(0xdc2626);
        ud.magmaMat.emissiveIntensity = pulse;
        // 両目：ギラつく深紅
        ud.eyeMat.color.setHex(0xff0000);
        ud.eyeMat.emissive.setHex(0xff1100);
        ud.eyeMat.emissiveIntensity = 2.4;
        // 背中の棘：黒曜石から赤熱した溶岩スパイクへ変化！
        if (ud.spikeMat) {
          ud.spikeMat.color.setHex(0x991b1b);
          ud.spikeMat.emissive.setHex(0xef4444);
          ud.spikeMat.emissiveIntensity = 1.2 + Math.sin(t * 3.0) * 0.4;
        }
        // 怒り中は体から赤い火の粉が立ち上る
        if (R.ctx && window.COMBAT && Math.floor(mg.animTick) % 6 === 0) {
          window.COMBAT.addParticles(
            m.x + m.w * (0.2 + Math.random() * 0.6),
            m.y - m.h * (0.5 + Math.random() * 0.4),
            Math.random() < 0.5 ? '#ef4444' : '#f97316',
            1,
            2.2,
            (m.z || 0) + (Math.random() - 0.5) * 60
          );
        }
      } else {
        // 通常時：オレンジ〜黄色のマグマ発光＆黒い黒曜石の棘
        ud.magmaMat.color.setHex(0xff7700);
        ud.magmaMat.emissive.setHex(0xff4500);
        ud.magmaMat.emissiveIntensity = 0.85 + Math.sin(t) * 0.2;
        ud.eyeMat.color.setHex(0xffaa00);
        ud.eyeMat.emissive.setHex(0xff6a00);
        ud.eyeMat.emissiveIntensity = 1.3;
        if (ud.spikeMat) {
          ud.spikeMat.color.setHex(0x292524);
          ud.spikeMat.emissive.setHex(0x000000);
          ud.spikeMat.emissiveIntensity = 0;
        }
      }

      // 歩行時の重厚な揺れ＆脚モーション
      if (m.state === 'walk' || m.state === 'rush_attack') {
        const wFreq = m.state === 'rush_attack' ? 3.2 : 1.4;
        const swing = Math.sin(t * wFreq) * 0.35;
        ud.frontLeft.rotation.z = -0.15 + swing;
        ud.frontRight.rotation.z = -0.15 - swing;
        ud.backLeft.rotation.z = 0.25 - swing;
        ud.backRight.rotation.z = 0.25 + swing;
        group.position.y += Math.abs(Math.sin(t * wFreq)) * 0.14;
      } else {
        ud.frontLeft.rotation.z = -0.15;
        ud.frontRight.rotation.z = -0.15;
        ud.backLeft.rotation.z = 0.25;
        ud.backRight.rotation.z = 0.25;
      }

      // アクションごとの頭・顎・姿勢変化
      if (m.state === 'press_windup' || m.state === 'rush_windup') {
        // 溜め姿勢（体を低く沈める）
        group.scale.set(1.06, 0.82, 1.08);
        ud.headPivot.rotation.z = -0.15;
        ud.jawPivot.rotation.z = -0.12;
      } else if (m.state === 'bite_windup' || m.state === 'spit_windup') {
        // 大口を開けて溜める
        group.scale.set(1, 1, 1);
        ud.headPivot.rotation.z = 0.25;
        ud.jawPivot.rotation.z = -0.65;
      } else if (m.state === 'bite_attack') {
        group.scale.set(1.05, 0.95, 1);
        ud.headPivot.rotation.z = -0.2;
        ud.jawPivot.rotation.z = -0.15;
      } else if (m.state === 'press_land') {
        // 着地衝撃で平たく潰れるバウンス演出
        group.scale.set(1.16, 0.76, 1.16);
        ud.headPivot.rotation.z = -0.1;
        ud.jawPivot.rotation.z = -0.35;
      } else if (m.state === 'stagger') {
        group.scale.set(1, 0.9, 1);
        ud.headPivot.rotation.z = -0.35;
        ud.jawPivot.rotation.z = -0.3;
      } else {
        group.scale.set(1, 1 + Math.sin(t * 0.8) * 0.025, 1);
        ud.headPivot.rotation.z = Math.sin(t * 0.8) * 0.05;
        ud.jawPivot.rotation.z = -0.06;
      }

      // 飛翔中の熔岩弾3D描画
      if (mg.orbActive) {
        ud.magmaOrb.visible = true;
        const oWorld = R.toWorldPos(mg.orbX, mg.orbY, mg.orbZ);
        const localO = group.worldToLocal(oWorld.clone());
        ud.magmaOrb.position.copy(localO);
        const s = 0.9 + Math.sin(t * 6) * 0.2;
        ud.magmaOrb.scale.set(s, s, s);
      } else {
        ud.magmaOrb.visible = false;
      }

      // 被弾時の白フラッシュ
      const flashHex = m.flashTimer > 0 ? 0x666666 : 0x000000;
      for (const part of ud.bodyParts) {
        if (part.material && part.material.emissive) {
          part.material.emissive.setHex(flashHex);
        }
      }

      // 頭上モンスター名表示
      if (R.ctx) {
        const scr = R.worldToScreen(m.x + m.w / 2, m.y - m.h - 22, m.z || 0);
        R.ctx.fillStyle = mg.enraged ? '#fb923c' : '#fca5a5';
        R.ctx.font = 'bold 14px sans-serif';
        R.ctx.textAlign = 'center';
        R.ctx.fillText(m.name, scr.x, scr.y);
        R.ctx.textAlign = 'left';
      }

      return true;
    }
  });

  // ☆1クエスト登録：熔殻蛙 マグナログ（「黒曜の炉心、目覚める時」）
  DB.registerQuest({
    id: 'q_magnalog_01',
    vol: 1,
    rank: '☆1',
    title: '黒曜の炉心、目覚める時',
    tag: 'MAGNALOG HUNT',
    bgTheme: 'volcano',
    timeLimitSec: 600,
    maxCarts: 3,
    desc: '火山岩場に潜む熔殻蛙マグナログの狩猟。重厚な押し潰しと熔岩弾に注意。火属性は無効のため、水や氷属性の武器が有効。',
    targets: [
      { species: 'magnalog', spawnX: 840, spawnZ: 0, hpMult: 1.0, atkMult: 1.0 }
    ]
  });
})();