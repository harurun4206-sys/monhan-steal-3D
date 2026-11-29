/**
 * renderer.js
 * Three.js 3D描画エンジン + 2D HUDオーバーレイ統合レイヤー
 */
(function () {
  const SCALE = 0.045; // ゲーム論理座標(px) -> 3Dワールド単位変換係数

  const RENDERER = window.RENDERER = {
    canvas: null,      // HUD用2DオーバーレイCanvas
    ctx: null,
    container: null,   // Three.jsマウント先
    mode: '3d',
    scene: null,
    camera3D: null,
    webgl: null,
    groundMesh: null,
    entityMeshes: new Map(), // uid/id -> THREE.Group
    camera: {
      x: 0,
      y: 0,
      z: 0,
      shake: 0
    },
    themes: {
      forest:  { sky: 0x1e323d, fog: 0x1e323d, ground: 0x2d4732, grid: 0x456b4c },
      volcano: { sky: 0x331412, fog: 0x331412, ground: 0x382422, grid: 0x7c2d12 },
      tundra:  { sky: 0x1e334d, fog: 0x1e334d, ground: 0xcbd5e1, grid: 0x94a3b8 },
      ruins:   { sky: 0x231e38, fog: 0x231e38, ground: 0x302d42, grid: 0x585275 }
    },
    activeTheme: ''
  };

  RENDERER.init = function (hudCanvasEl) {
    RENDERER.canvas = hudCanvasEl;
    RENDERER.ctx = hudCanvasEl.getContext('2d');
    RENDERER.container = document.getElementById('three-container');

    if (typeof THREE === 'undefined' || !RENDERER.container) {
      console.warn('Three.js 未ロードのためフォールバック動作');
      return;
    }

    // 1. シーン & フォグ
    const scene = RENDERER.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1e323d);
    scene.fog = new THREE.FogExp2(0x1e323d, 0.012);

    // 2. カメラ（クォータービュー〜斜め見下ろし3Dアクション視点）
    const camera = RENDERER.camera3D = new THREE.PerspectiveCamera(46, 1100 / 560, 0.1, 250);
    camera.position.set(12, 14, 26);
    camera.lookAt(12, 2, 0);

    // 3. WebGLレンダラー（影有効）
    const webgl = RENDERER.webgl = new THREE.WebGLRenderer({ antialias: true });
    webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    webgl.shadowMap.enabled = true;
    webgl.shadowMap.type = THREE.PCFSoftShadowMap;
    RENDERER.container.innerHTML = '';
    RENDERER.container.appendChild(webgl.domElement);

    // 4. ライティング
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
    dirLight.position.set(25, 45, 30);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 5;
    dirLight.shadow.camera.far = 140;
    const d = 45;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    scene.add(dirLight);

    // 5. 3Dフィールド床面 + グリッド
    const groundGeo = new THREE.PlaneGeometry(140, 36);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x2d4732, roughness: 0.85 });
    const ground = RENDERER.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(40, 0, 0);
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(120, 40, 0x64748b, 0x334155);
    grid.position.set(40, 0.02, 0);
    scene.add(grid);

    // 奥の背景岩壁（フィールド境界の目安）
    const wallGeo = new THREE.BoxGeometry(140, 12, 2);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    const backWall = new THREE.Mesh(wallGeo, wallMat);
    backWall.position.set(40, 6, -15);
    backWall.receiveShadow = true;
    scene.add(backWall);

    window.addEventListener('resize', RENDERER.resize);
    RENDERER.resize();
  };

  RENDERER.resize = function () {
    const wrapper = document.getElementById('viewport-wrapper');
    if (!wrapper || !RENDERER.webgl || !RENDERER.camera3D) return;
    const rect = wrapper.getBoundingClientRect();
    const w = Math.max(300, rect.width);
    const h = Math.max(200, rect.height);
    RENDERER.webgl.setSize(w, h, false);
    RENDERER.camera3D.aspect = w / h;
    RENDERER.camera3D.updateProjectionMatrix();
  };

  RENDERER.addShake = function (amount) {
    RENDERER.camera.shake = Math.max(RENDERER.camera.shake, amount);
  };

  // 論理座標(x, y, z) -> Three.js 3Dワールド座標へ変換
  RENDERER.toWorldPos = function (x, y, z = 0) {
    const groundY = window.ENTITY ? window.ENTITY.GROUND_Y : 470;
    return new THREE.Vector3(
      x * SCALE,
      Math.max(0, (groundY - y) * SCALE),
      z * SCALE
    );
  };

  // 論理座標(x, y, z) -> HUD 2Dスクリーン座標へ投影（ダメージ数字表示用）
  RENDERER.worldToScreen = function (x, y, z = 0) {
    if (!RENDERER.camera3D || !RENDERER.canvas) return { x, y };
    const v = RENDERER.toWorldPos(x, y, z);
    v.project(RENDERER.camera3D);
    return {
      x: (v.x * 0.5 + 0.5) * RENDERER.canvas.width,
      y: (-(v.y * 0.5) + 0.5) * RENDERER.canvas.height
    };
  };

  RENDERER.updateCamera = function (targetPlayer) {
    if (!RENDERER.camera3D || !targetPlayer) return;
    if (RENDERER.camera.shake > 0) {
      RENDERER.camera.shake = Math.max(0, RENDERER.camera.shake - 0.8);
    }

    const wp = RENDERER.toWorldPos(targetPlayer.x, targetPlayer.y, targetPlayer.z || 0);
    const sx = RENDERER.camera.shake > 0 ? (Math.random() - 0.5) * RENDERER.camera.shake * 0.12 : 0;
    const sy = RENDERER.camera.shake > 0 ? (Math.random() - 0.5) * RENDERER.camera.shake * 0.12 : 0;

    const desiredX = wp.x + 3.5;
    const desiredZ = wp.z + 23.0;
    RENDERER.camera3D.position.x += (desiredX - RENDERER.camera3D.position.x) * 0.1;
    RENDERER.camera3D.position.z += (desiredZ - RENDERER.camera3D.position.z) * 0.1;
    RENDERER.camera3D.position.y = 12.5 + sy;
    RENDERER.camera3D.position.x += sx;
    RENDERER.camera3D.lookAt(RENDERER.camera3D.position.x, 2.2, wp.z * 0.6);
  };

  RENDERER.beginFrame = function (themeKey) {
    if (RENDERER.scene && themeKey && RENDERER.activeTheme !== themeKey) {
      RENDERER.activeTheme = themeKey;
      const t = RENDERER.themes[themeKey] || RENDERER.themes.forest;
      RENDERER.scene.background.setHex(t.sky);
      RENDERER.scene.fog.color.setHex(t.fog);
      if (RENDERER.groundMesh) RENDERER.groundMesh.material.color.setHex(t.ground);
    }

    // HUDオーバーレイCanvasをクリア
    if (RENDERER.ctx && RENDERER.canvas) {
      RENDERER.ctx.clearRect(0, 0, RENDERER.canvas.width, RENDERER.canvas.height);
    }
  };

  RENDERER.endFrame = function () {
    if (RENDERER.webgl && RENDERER.scene && RENDERER.camera3D) {
      RENDERER.webgl.render(RENDERER.scene, RENDERER.camera3D);
    }
  };

  // 不要になったメッシュを掃除
  RENDERER.cleanupUnusedMeshes = function (activeIds) {
    if (!RENDERER.scene) return;
    for (const [key, mesh] of RENDERER.entityMeshes.entries()) {
      if (!activeIds.has(key)) {
        RENDERER.scene.remove(mesh);
        RENDERER.entityMeshes.delete(key);
      }
    }
  };

  // 3Dプレイヤー描画
  RENDERER.drawPlayer = function (p, isLocal) {
    if (!RENDERER.scene) return;
    const key = 'player_' + p.id;
    let group = RENDERER.entityMeshes.get(key);

    if (!group) {
      group = new THREE.Group();

      // 胴体
      const bodyGeo = new THREE.CylinderGeometry(0.45, 0.55, 1.6, 12);
      const bodyMat = new THREE.MeshStandardMaterial({ color: isLocal ? 0x38bdf8 : 0x34d399, roughness: 0.4 });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.9;
      body.castShadow = true;
      group.add(body);

      // 頭部
      const headGeo = new THREE.SphereGeometry(0.42, 14, 14);
      const headMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 2.05;
      head.castShadow = true;
      group.add(head);

      // 足元リング
      const ringGeo = new THREE.RingGeometry(0.65, 0.82, 24);
      const ringMat = new THREE.MeshBasicMaterial({ color: isLocal ? 0x38bdf8 : 0x34d399, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      group.add(ring);

      // 武器メッシュ（剣身）
      const swordGeo = new THREE.BoxGeometry(2.6, 0.16, 0.28);
      const swordMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.2 });
      const sword = new THREE.Mesh(swordGeo, swordMat);
      sword.position.set(1.1, 1.3, 0.5);
      sword.rotation.z = 0.45;
      sword.castShadow = true;
      sword.name = 'weaponMesh';
      group.add(sword);

      RENDERER.scene.add(group);
      RENDERER.entityMeshes.set(key, group);
    }

    const pos = RENDERER.toWorldPos(p.x + p.w / 2, p.y, p.z || 0);
    group.position.copy(pos);
    group.rotation.y = p.facing === 1 ? 0 : Math.PI;

    // 武器種固有の3Dモデル・モーションフック
    const wDef = window.GAME_DB.weaponTypes[p.weaponType];
    if (wDef && typeof wDef.onDrawWeapon === 'function') {
      wDef.onDrawWeapon(p, group, RENDERER);
    } else {
      const sword = group.getObjectByName('weaponMesh');
      if (sword) {
        const isAtk = p.attackHitbox !== null || ['slash', 'heavy'].includes(p.state);
        sword.rotation.z = isAtk ? -0.35 : 0.65;
        sword.rotation.y = isAtk ? -0.6 : 0;
      }
    }

    // 無敵点滅
    group.visible = !(p.invulnTimer > 0 && Math.floor(p.invulnTimer / 3) % 2 === 0);

    // 頭上ハンター名（HUD投影）
    if (RENDERER.ctx) {
      const scr = RENDERER.worldToScreen(p.x + p.w / 2, p.y - p.h - 14, p.z || 0);
      RENDERER.ctx.fillStyle = isLocal ? '#f8fafc' : '#a7f3d0';
      RENDERER.ctx.font = 'bold 12px sans-serif';
      RENDERER.ctx.textAlign = 'center';
      RENDERER.ctx.fillText(p.name, scr.x, scr.y);
      RENDERER.ctx.textAlign = 'left';
    }
  };

  // 3Dモンスター描画
  RENDERER.drawDefaultMonster = function (m) {
    if (!RENDERER.scene) return;
    const key = 'monster_' + m.uid;
    let group = RENDERER.entityMeshes.get(key);

    const mw = m.w * SCALE;
    const mh = m.h * SCALE;
    const md = (m.d || 60) * SCALE;

    if (!group) {
      group = new THREE.Group();

      // 胴体メイン
      const bodyGeo = new THREE.BoxGeometry(mw * 0.75, mh * 0.72, md);
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.set(0, mh * 0.45, 0);
      body.castShadow = true;
      body.name = 'bodyMesh';
      group.add(body);

      // 頭部（前方突き出し）
      const headGeo = new THREE.BoxGeometry(mw * 0.38, mh * 0.45, md * 0.75);
      const headMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45 });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.set(mw * 0.45, mh * 0.65, 0);
      head.castShadow = true;
      head.name = 'headMesh';
      group.add(head);

      // 尻尾（後方）
      const tailGeo = new THREE.ConeGeometry(md * 0.28, mw * 0.65, 8);
      const tailMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 });
      const tail = new THREE.Mesh(tailGeo, tailMat);
      tail.rotation.z = Math.PI / 2;
      tail.position.set(-mw * 0.55, mh * 0.4, 0);
      tail.castShadow = true;
      group.add(tail);

      RENDERER.scene.add(group);
      RENDERER.entityMeshes.set(key, group);
    }

    const pos = RENDERER.toWorldPos(m.x + m.w / 2, m.y, m.z || 0);
    group.position.copy(pos);
    group.rotation.y = m.facing === 1 ? 0 : Math.PI;

    // 被弾時白フラッシュ
    const bodyMesh = group.getObjectByName('bodyMesh');
    const headMesh = group.getObjectByName('headMesh');
    if (bodyMesh && headMesh) {
      bodyMesh.material.emissive.setHex(m.flashTimer > 0 ? 0x888888 : 0x000000);
      headMesh.material.emissive.setHex(m.flashTimer > 0 ? 0x888888 : 0x000000);
    }

    // 頭上モンスター名（HUD投影）
    if (RENDERER.ctx) {
      const scr = RENDERER.worldToScreen(m.x + m.w / 2, m.y - m.h - 16, m.z || 0);
      RENDERER.ctx.fillStyle = '#fca5a5';
      RENDERER.ctx.font = 'bold 13px sans-serif';
      RENDERER.ctx.textAlign = 'center';
      RENDERER.ctx.fillText(m.name, scr.x, scr.y);
      RENDERER.ctx.textAlign = 'left';
    }
  };
})();