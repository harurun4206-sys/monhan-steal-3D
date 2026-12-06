/**
 * renderer.js
 * Three.js 3D描画エンジン（モンハン風360度ビハインドTPSカメラ + ターゲットカメラ + 2D HUD統合）
 */
(function () {
  const SCALE = 0.045; // ゲーム論理座標(px) -> 3Dワールド単位変換係数

  const RENDERER = window.RENDERER = {
    canvas: null,
    ctx: null,
    container: null,
    mode: '3d',
    scene: null,
    camera3D: null,
    webgl: null,
    groundMesh: null,
    backWallMesh: null,
    gridHelper: null,
    hemiLight: null,
    dirLight: null,
    forestPropsGroup: null,
    canyonPropsGroup: null,
    highlandPropsGroup: null,
    desertPropsGroup: null,
    volcanoPropsGroup: null,
    tundraPropsGroup: null,
    ruinsPropsGroup: null,
    villagePropsGroup: null,
    volcanoLavaMeshes: [],
    volcanoLavaLight: null,
    villageForgeGlow: null,
    entityMeshes: new Map(),

    // 360度ビハインドTPSカメラ制御パラメータ
    camYaw: 0,              // 水平角（0 = +X正面、Math.PI/2 = +Z奥行き）
    camPitch: 0.34,         // 俯角（見下ろし角）
    camDistance: 13.5,      // ハンターからの距離（3D単位）
    targetYaw: null,        // F/Tabターゲットカメラ旋回目標
    isDragging: false,
    lastMouseX: 0,
    lastMouseY: 0,
    inputBound: false,

    camera: {
      x: 0,
      y: 0,
      z: 0,
      shake: 0
    },
    themes: {
      forest:   { sky: 0x1d3b2a, fog: 0x234733, ground: 0x2d4f32, grid: 0x456b4c, wall: 0x243326, hemiSky: 0xdcfce7, hemiGround: 0x14532d, dirColor: 0xfef9c3, dirInt: 1.3 },
      canyon:   { sky: 0x2b5876, fog: 0x4e7994, ground: 0xa8643b, grid: 0x854d27, wall: 0x7c3f1d, hemiSky: 0xe0f2fe, hemiGround: 0x7c2d12, dirColor: 0xffedd5, dirInt: 1.4 },
      highland: { sky: 0x141736, fog: 0x1e1b4b, ground: 0x283547, grid: 0x4338ca, wall: 0x1e1b4b, hemiSky: 0xc7d2fe, hemiGround: 0x1e1b4b, dirColor: 0xe0e7ff, dirInt: 1.15 },
      volcano:  { sky: 0x331412, fog: 0x331412, ground: 0x382422, grid: 0x7c2d12, wall: 0x291512, hemiSky: 0xfed7aa, hemiGround: 0x291512, dirColor: 0xfb923c, dirInt: 1.2 },
      tundra:   { sky: 0x1e334d, fog: 0x1e334d, ground: 0xcbd5e1, grid: 0x94a3b8, wall: 0x334155, hemiSky: 0xe0f2fe, hemiGround: 0x475569, dirColor: 0xf8fafc, dirInt: 1.25 },
      ruins:    { sky: 0x231e38, fog: 0x231e38, ground: 0x302d42, grid: 0x585275, wall: 0x1e1b4b, hemiSky: 0xe9d5ff, hemiGround: 0x1e1b4b, dirColor: 0xf3e8ff, dirInt: 1.1 },
      desert:   { sky: 0x5c3a18, fog: 0x784b20, ground: 0xd9a760, grid: 0xb47b38, wall: 0x854d27, hemiSky: 0xfef3c7, hemiGround: 0x78350f, dirColor: 0xfde68a, dirInt: 1.45 },
      village:  { sky: 0x3b2a4a, fog: 0x4c355c, ground: 0x4b5563, grid: 0x64748b, wall: 0x292524, hemiSky: 0xfce7f3, hemiGround: 0x3f2e3e, dirColor: 0xfef3c7, dirInt: 1.35 }
    },
    activeTheme: ''
  };

  // マウスドラッグ・ホイール・F/Tabターゲットカメラ入力の登録
  RENDERER.bindCameraControls = function () {
    if (RENDERER.inputBound) return;
    RENDERER.inputBound = true;

    const wrapper = document.getElementById('viewport-wrapper') || window;

    wrapper.addEventListener('mousedown', (e) => {
      if (e.button === 0 || e.button === 2) {
        RENDERER.isDragging = true;
        RENDERER.lastMouseX = e.clientX;
        RENDERER.lastMouseY = e.clientY;
        RENDERER.targetYaw = null;
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!RENDERER.isDragging) return;
      const dx = e.clientX - RENDERER.lastMouseX;
      const dy = e.clientY - RENDERER.lastMouseY;
      RENDERER.lastMouseX = e.clientX;
      RENDERER.lastMouseY = e.clientY;

      RENDERER.camYaw -= dx * 0.0065;
      RENDERER.camPitch = Math.max(0.08, Math.min(1.15, RENDERER.camPitch + dy * 0.005));
    });

    window.addEventListener('mouseup', () => {
      RENDERER.isDragging = false;
    });

    wrapper.addEventListener('wheel', (e) => {
      e.preventDefault();
      RENDERER.camDistance = Math.max(7.5, Math.min(26.0, RENDERER.camDistance + e.deltaY * 0.012));
    }, { passive: false });

    // F / Tab でターゲットカメラ（大型モンスター、里では最寄りNPC方向へカメラ旋回）
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyF' || e.code === 'Tab') {
        const g = window.GAME;
        if (!g) return;
        if (g.state === 'battle' && g.players && g.monsters) {
          if (e.code === 'Tab') e.preventDefault();
          const localId = window.NET ? window.NET.localId : 'p1';
          const me = g.players.find(p => p.id === localId) || g.players[0];
          const target = g.monsters.find(m => m.hp > 0);
          if (me && target) {
            const dx = (target.x + target.w / 2) - (me.x + me.w / 2);
            const dz = (target.z || 0) - (me.z || 0);
            RENDERER.targetYaw = Math.atan2(dz, dx);
            if (window.SOUND && window.SOUND.playSE) window.SOUND.playSE('ui');
          }
        }
      }
    });
  };

  RENDERER.init = function (hudCanvasEl) {
    RENDERER.canvas = hudCanvasEl;
    RENDERER.ctx = hudCanvasEl.getContext('2d');
    RENDERER.container = document.getElementById('three-container');

    if (typeof THREE === 'undefined' || !RENDERER.container) {
      console.warn('Three.js 未ロードのためフォールバック動作');
      return;
    }

    const scene = RENDERER.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1e323d);
    scene.fog = new THREE.FogExp2(0x1e323d, 0.0085);

    const camera = RENDERER.camera3D = new THREE.PerspectiveCamera(50, 1100 / 560, 0.1, 320);
    camera.position.set(12, 8, 16);
    camera.lookAt(12, 2, 0);

    const webgl = RENDERER.webgl = new THREE.WebGLRenderer({ antialias: true });
    webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    webgl.shadowMap.enabled = true;
    webgl.shadowMap.type = THREE.PCFSoftShadowMap;
    RENDERER.container.innerHTML = '';
    RENDERER.container.appendChild(webgl.domElement);

    const hemi = RENDERER.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
    scene.add(hemi);

    const dirLight = RENDERER.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
    dirLight.position.set(35, 55, 35);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 5;
    dirLight.shadow.camera.far = 160;
    const d = 55;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    scene.add(dirLight);

    // 360度狩猟に対応した広大な床面＋グリッド
    const groundGeo = new THREE.PlaneGeometry(180, 140);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x2d4732, roughness: 0.85 });
    const ground = RENDERER.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(40, 0, 0);
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = RENDERER.gridHelper = new THREE.GridHelper(160, 48, 0x64748b, 0x334155);
    grid.position.set(40, 0.02, 0);
    scene.add(grid);

    const wallGeo = new THREE.BoxGeometry(160, 12, 2);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    const backWall = RENDERER.backWallMesh = new THREE.Mesh(wallGeo, wallMat);
    backWall.position.set(40, 6, -42);
    backWall.receiveShadow = true;
    scene.add(backWall);

    // --- 砂漠プロップ ---
    const desertGroup = RENDERER.desertPropsGroup = new THREE.Group();
    desertGroup.visible = false;
    const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(5.5, 20, 20), new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false }));
    sunMesh.position.set(58, 28, -58);
    desertGroup.add(sunMesh);
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0x9a5b25, roughness: 0.92 });
    for (const rk of [{ x: 6, z: -22, w: 9, h: 7.5 }, { x: 24, z: -24, w: 12, h: 10.5 }, { x: 44, z: -22, w: 15, h: 8.8 }, { x: 64, z: -24, w: 11, h: 11.2 }]) {
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(rk.w * 0.36, rk.w * 0.52, rk.h, 7), sandstoneMat);
      mesa.position.set(rk.x, rk.h * 0.5, rk.z);
      desertGroup.add(mesa);
    }
    scene.add(desertGroup);

    // --- 火山プロップ ---
    const volcanoGroup = RENDERER.volcanoPropsGroup = new THREE.Group();
    volcanoGroup.visible = false;
    RENDERER.volcanoLavaMeshes = [];
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9, metalness: 0.25 });
    const lavaFlowMat = new THREE.MeshStandardMaterial({ color: 0xff4500, emissive: 0xdc2626, emissiveIntensity: 1.5, roughness: 0.35 });
    const mainVolcano = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 28, 32, 12), basaltMat);
    mainVolcano.position.set(44, 15, -56);
    volcanoGroup.add(mainVolcano);
    const lavaLight = RENDERER.volcanoLavaLight = new THREE.PointLight(0xff4500, 1.8, 65);
    lavaLight.position.set(38, 4.5, -8);
    volcanoGroup.add(lavaLight);
    scene.add(volcanoGroup);

    // --- 原生林プロップ ---
    const forestGroup = RENDERER.forestPropsGroup = new THREE.Group();
    forestGroup.visible = false;
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a321f, roughness: 0.9 });
    const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x1f4d28, roughness: 0.8 });
    for (const tr of [{ x: 8, z: -22, h: 10.5, r: 0.75, crown: 3.4 }, { x: 24, z: -24, h: 12.0, r: 0.9, crown: 4.0 }, { x: 42, z: -23, h: 12.8, r: 0.95, crown: 4.2 }, { x: 60, z: -22, h: 10.2, r: 0.75, crown: 3.5 }]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(tr.r * 0.7, tr.r * 1.15, tr.h, 8), trunkMat);
      trunk.position.set(tr.x, tr.h * 0.5, tr.z);
      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(tr.crown, 1), leafDarkMat);
      crown1.scale.set(1.25, 0.72, 1.1);
      crown1.position.set(tr.x, tr.h, tr.z + 0.4);
      forestGroup.add(trunk, crown1);
    }
    scene.add(forestGroup);

    // --- 渓谷・高原・雪原・遺跡プロップ ---
    const canyonGroup = RENDERER.canyonPropsGroup = new THREE.Group();
    canyonGroup.visible = false;
    scene.add(canyonGroup);

    const highlandGroup = RENDERER.highlandPropsGroup = new THREE.Group();
    highlandGroup.visible = false;
    scene.add(highlandGroup);

    const tundraGroup = RENDERER.tundraPropsGroup = new THREE.Group();
    tundraGroup.visible = false;
    scene.add(tundraGroup);

    const ruinsGroup = RENDERER.ruinsPropsGroup = new THREE.Group();
    ruinsGroup.visible = false;
    scene.add(ruinsGroup);

    // --- 狩猟の里プロップ ---
    const villageGroup = RENDERER.villagePropsGroup = new THREE.Group();
    villageGroup.visible = false;

    const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    const woodWarmMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    const plasterMat  = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.9 });
    const roofTileMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const crimsonMat  = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.5, roughness: 0.35 });
    const sakuraMat   = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.75 });
    const lanternMat  = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.4 });

    const shrineBase = new THREE.Mesh(new THREE.BoxGeometry(16, 5.5, 4.5), plasterMat);
    shrineBase.position.set(34, 2.75, -12.2);
    villageGroup.add(shrineBase);

    const shrineRoof = new THREE.Mesh(new THREE.ConeGeometry(12.5, 4.5, 4), roofTileMat);
    shrineRoof.rotation.y = Math.PI / 4;
    shrineRoof.position.set(34, 7.6, -12.2);
    villageGroup.add(shrineRoof);

    for (const px of [28.5, 39.5]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 5.2, 10), crimsonMat);
      pillar.position.set(px, 2.6, -9.5);
      villageGroup.add(pillar);
    }
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.55, 0.85), crimsonMat);
    kasagi.position.set(34, 5.2, -9.5);
    villageGroup.add(kasagi);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 1.8), crimsonMat);
    bench.position.set(14, 0.32, -6.5);
    villageGroup.add(bench);

    const umbrellaPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.8, 8), woodDarkMat);
    umbrellaPole.position.set(12.2, 2.4, -7.2);
    villageGroup.add(umbrellaPole);

    const umbrellaTop = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.1, 14), crimsonMat);
    umbrellaTop.position.set(12.2, 4.7, -7.2);
    villageGroup.add(umbrellaTop);

    const forgeHouse = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.4, 3.6), woodWarmMat);
    forgeHouse.position.set(26, 2.2, -9.8);
    villageGroup.add(forgeHouse);

    const forgeRoof = new THREE.Mesh(new THREE.ConeGeometry(6.0, 2.6, 4), roofTileMat);
    forgeRoof.rotation.y = Math.PI / 4;
    forgeRoof.position.set(26, 5.6, -9.8);
    villageGroup.add(forgeRoof);

    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 4.2, 8), roofTileMat);
    chimney.position.set(28.2, 6.8, -9.8);
    villageGroup.add(chimney);

    const furnaceFire = RENDERER.villageForgeGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.3, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0xea580c, emissiveIntensity: 1.8 })
    );
    furnaceFire.position.set(24.5, 0.85, -7.8);
    villageGroup.add(furnaceFire);

    const chestBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.2, 1.3), woodWarmMat);
    chestBody.position.set(44, 0.6, -6.8);
    villageGroup.add(chestBody);

    const chestBand = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.25, 1.36), goldTrimMat);
    chestBand.position.set(44, 0.85, -6.8);
    villageGroup.add(chestBand);

    for (const sx of [6, 20, 49]) {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 5.5, 8), woodDarkMat);
      tr.position.set(sx, 2.75, -10.8);
      villageGroup.add(tr);

      const bl1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), sakuraMat);
      bl1.scale.set(1.3, 0.75, 1.1);
      bl1.position.set(sx, 5.8, -10.4);
      villageGroup.add(bl1);

      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.65, 10), lanternMat);
      lantern.position.set(sx + 1.5, 3.2, -9.2);
      villageGroup.add(lantern);
    }

    scene.add(villageGroup);

    RENDERER.bindCameraControls();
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

  RENDERER.toWorldPos = function (x, y, z = 0) {
    const groundY = window.ENTITY ? window.ENTITY.GROUND_Y : 470;
    return new THREE.Vector3(
      x * SCALE,
      Math.max(0, (groundY - y) * SCALE),
      z * SCALE
    );
  };

  RENDERER.worldToScreen = function (x, y, z = 0) {
    if (!RENDERER.camera3D || !RENDERER.canvas) return { x, y };
    const v = RENDERER.toWorldPos(x, y, z);
    v.project(RENDERER.camera3D);
    if (v.z > 1) return { x: -9999, y: -9999 };
    return {
      x: (v.x * 0.5 + 0.5) * RENDERER.canvas.width,
      y: (-(v.y * 0.5) + 0.5) * RENDERER.canvas.height
    };
  };

  // モンハン風 360度ビハインドTPSカメラ追従更新
  RENDERER.updateCamera = function (targetPlayer) {
    if (!RENDERER.camera3D || !targetPlayer) return;
    if (RENDERER.camera.shake > 0) {
      RENDERER.camera.shake = Math.max(0, RENDERER.camera.shake - 0.8);
    }

    // 里（拠点）に入った直後は奥の施設が見渡せる正面アングル（-Math.PI/2）に自動セット
    if (RENDERER.activeTheme === 'village' && RENDERER._lastSceneMode !== 'village') {
      RENDERER._lastSceneMode = 'village';
      RENDERER.camYaw = -Math.PI / 2;
      RENDERER.camPitch = 0.36;
      RENDERER.camDistance = 14.5;
      RENDERER.targetYaw = null;
    } else if (RENDERER.activeTheme !== 'village' && RENDERER._lastSceneMode === 'village') {
      RENDERER._lastSceneMode = 'battle';
      RENDERER.camYaw = 0; // クエスト開始時はモンスターがいる +X 方向を正面に
      RENDERER.camPitch = 0.30;
      RENDERER.camDistance = 12.5;
      RENDERER.targetYaw = null;
    }

    // F / Tab ターゲットカメラの滑らか旋回補間
    if (RENDERER.targetYaw !== null) {
      let diff = RENDERER.targetYaw - RENDERER.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 0.03) {
        RENDERER.camYaw = RENDERER.targetYaw;
        RENDERER.targetYaw = null;
      } else {
        RENDERER.camYaw += diff * 0.22;
      }
    }

    const wp = RENDERER.toWorldPos(targetPlayer.x + (targetPlayer.w || 28) / 2, targetPlayer.y, targetPlayer.z || 0);
    const sx = RENDERER.camera.shake > 0 ? (Math.random() - 0.5) * RENDERER.camera.shake * 0.12 : 0;
    const sy = RENDERER.camera.shake > 0 ? (Math.random() - 0.5) * RENDERER.camera.shake * 0.12 : 0;

    const focusX = wp.x;
    const focusY = wp.y + 2.0;
    const focusZ = wp.z;

    const horizDist = Math.cos(RENDERER.camPitch) * RENDERER.camDistance;
    const vertDist = Math.sin(RENDERER.camPitch) * RENDERER.camDistance;

    const desiredX = focusX - Math.cos(RENDERER.camYaw) * horizDist + sx;
    const desiredZ = focusZ - Math.sin(RENDERER.camYaw) * horizDist;
    const desiredY = Math.max(1.2, focusY + vertDist + sy);

    RENDERER.camera3D.position.x += (desiredX - RENDERER.camera3D.position.x) * 0.18;
    RENDERER.camera3D.position.y += (desiredY - RENDERER.camera3D.position.y) * 0.18;
    RENDERER.camera3D.position.z += (desiredZ - RENDERER.camera3D.position.z) * 0.18;

    // 少し前方を注視してハンターの背中越しに前方が広く見えるモンハン構図にする
    const lookAhead = 3.2;
    RENDERER.camera3D.lookAt(
      focusX + Math.cos(RENDERER.camYaw) * lookAhead,
      focusY + 0.35,
      focusZ + Math.sin(RENDERER.camYaw) * lookAhead
    );
  };

  RENDERER.beginFrame = function (themeKey) {
    if (RENDERER.scene && themeKey && RENDERER.activeTheme !== themeKey) {
      RENDERER.activeTheme = themeKey;
      const t = RENDERER.themes[themeKey] || RENDERER.themes.forest;
      RENDERER.scene.background.setHex(t.sky);
      RENDERER.scene.fog.color.setHex(t.fog);
      if (RENDERER.groundMesh) RENDERER.groundMesh.material.color.setHex(t.ground);
      if (RENDERER.backWallMesh && t.wall) RENDERER.backWallMesh.material.color.setHex(t.wall);
      if (RENDERER.hemiLight) {
        if (t.hemiSky) RENDERER.hemiLight.color.setHex(t.hemiSky);
        if (t.hemiGround) RENDERER.hemiLight.groundColor.setHex(t.hemiGround);
      }
      if (RENDERER.dirLight) {
        if (t.dirColor) RENDERER.dirLight.color.setHex(t.dirColor);
        if (typeof t.dirInt === 'number') RENDERER.dirLight.intensity = t.dirInt;
      }
      if (RENDERER.forestPropsGroup) RENDERER.forestPropsGroup.visible = (themeKey === 'forest');
      if (RENDERER.canyonPropsGroup) RENDERER.canyonPropsGroup.visible = (themeKey === 'canyon');
      if (RENDERER.highlandPropsGroup) RENDERER.highlandPropsGroup.visible = (themeKey === 'highland');
      if (RENDERER.desertPropsGroup) RENDERER.desertPropsGroup.visible = (themeKey === 'desert');
      if (RENDERER.volcanoPropsGroup) RENDERER.volcanoPropsGroup.visible = (themeKey === 'volcano');
      if (RENDERER.tundraPropsGroup) RENDERER.tundraPropsGroup.visible = (themeKey === 'tundra');
      if (RENDERER.ruinsPropsGroup) RENDERER.ruinsPropsGroup.visible = (themeKey === 'ruins');
      if (RENDERER.villagePropsGroup) RENDERER.villagePropsGroup.visible = (themeKey === 'village');
    }

    if (RENDERER.activeTheme === 'village') {
      if (RENDERER.villageForgeGlow && RENDERER.villageForgeGlow.material) {
        RENDERER.villageForgeGlow.material.emissiveIntensity = 1.4 + Math.sin(Date.now() * 0.008) * 0.5;
      }
      if (window.COMBAT && Math.random() < 0.35) {
        window.COMBAT.addParticles(100 + Math.random() * 1100, 200 + Math.random() * 120, '#f9a8d4', 1, 0.9, (Math.random() - 0.5) * 360);
      }
    }

    if (RENDERER.ctx && RENDERER.canvas) {
      RENDERER.ctx.clearRect(0, 0, RENDERER.canvas.width, RENDERER.canvas.height);
    }
  };

  RENDERER.endFrame = function () {
    // カメラ操作ヒントバーを画面下部に描画
    if (RENDERER.ctx && RENDERER.canvas) {
      const ctx = RENDERER.ctx;
      const H = RENDERER.canvas.height;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(14, H - 30, 445, 22);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px sans-serif';
      ctx.fillText('視点操作: H(左) N(下) U(上) I(右) / ドラッグ ｜ ターゲットカメラ: F / Tab ｜ ズーム: ホイール', 22, H - 15);
    }

    if (RENDERER.webgl && RENDERER.scene && RENDERER.camera3D) {
      RENDERER.webgl.render(RENDERER.scene, RENDERER.camera3D);
    }
  };

  RENDERER.cleanupUnusedMeshes = function (activeIds) {
    if (!RENDERER.scene) return;
    for (const [key, mesh] of RENDERER.entityMeshes.entries()) {
      if (!activeIds.has(key)) {
        RENDERER.scene.remove(mesh);
        RENDERER.entityMeshes.delete(key);
      }
    }
  };

  // 3Dプレイヤー描画（王道クール＆スタイリッシュなイケメンハンター3Dモデル）
  RENDERER.drawPlayer = function (p, isLocal) {
    if (!RENDERER.scene) return;
    const key = 'player_' + p.id;
    let group = RENDERER.entityMeshes.get(key);

    if (!group) {
      group = new THREE.Group();
      const visual = new THREE.Group();
      visual.name = 'hunterVisual';

      const skinMat = new THREE.MeshStandardMaterial({ color: 0xffe4d6, roughness: 0.35 });
      const coatMat = new THREE.MeshStandardMaterial({
        color: isLocal ? 0x1e293b : 0x14532d,
        roughness: 0.45,
        metalness: 0.15
      });
      const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
      const scarfMat = new THREE.MeshStandardMaterial({
        color: isLocal ? 0xdc2626 : 0x0284c7,
        roughness: 0.6,
        side: THREE.DoubleSide
      });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.2 });

      // 1. スラッと長い脚（黒スリムパンツ＋ロングブーツ）
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.92, 10), pantsMat);
      legL.position.set(0, 0.46, 0.17);
      legL.castShadow = true;
      legL.name = 'legL';

      const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.92, 10), pantsMat);
      legR.position.set(0, 0.46, -0.17);
      legR.castShadow = true;
      legR.name = 'legR';
      visual.add(legL, legR);

      // 2. スタイリッシュなロングコートの裾（腰回り）
      const coatTail = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.44, 0.56, 14), coatMat);
      coatTail.position.y = 0.94;
      coatTail.castShadow = true;
      visual.add(coatTail);

      // 3. 逆三角形のスリムな上半身（白インナー＋開襟ハンタージャケット＋金バックルベルト）
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.72, 14), coatMat);
      torso.position.y = 1.48;
      torso.castShadow = true;
      visual.add(torso);

      // 正面（+X）のVネック白シャツ＆ネックレス
      const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.26), shirtMat);
      innerShirt.position.set(0.28, 1.50, 0);
      visual.add(innerShirt);

      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.10, 14), goldMat);
      belt.position.y = 1.15;
      visual.add(belt);

      // 4. 風になびく深紅のマフラー（首元＋背中になびくロングテール）
      const neckScarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.08, 10, 18), scarfMat);
      neckScarf.rotation.x = Math.PI / 2;
      neckScarf.position.y = 1.84;
      visual.add(neckScarf);

      const scarfPivot = new THREE.Group();
      scarfPivot.position.set(-0.22, 1.82, 0.08);
      scarfPivot.name = 'hunterCape';
      const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.24), scarfMat);
      scarfTail.position.set(-0.08, -0.45, 0);
      scarfTail.rotation.z = 0.22;
      scarfTail.castShadow = true;
      scarfPivot.add(scarfTail);
      visual.add(scarfPivot);

      // 5. イケメン素顔ヘッド（シャープな輪郭＋凛々しい眉＋涼しげな蒼い瞳）
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 18), skinMat);
      head.scale.set(0.96, 1.06, 0.92);
      head.position.y = 2.18;
      head.castShadow = true;
      visual.add(head);

      // 涼しげでクールな蒼い瞳＆シャープな眉（正面 +X）
      const browMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
      const irisMat = new THREE.MeshBasicMaterial({ color: 0x0284c7 });
      const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

      for (const side of [1, -1]) {
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.14), browMat);
        brow.position.set(0.33, 2.22, side * 0.12);
        brow.rotation.x = side * -0.18;

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), irisMat);
        eye.position.set(0.33, 2.16, side * 0.12);

        const shine = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), shineMat);
        shine.position.set(0.365, 2.175, side * 0.11);

        visual.add(brow, eye, shine);
      }

      // 6. さらさらシルバーアッシュのイケメンヘア（前髪流し＋襟足ウルフカット）
      const hairMat = new THREE.MeshStandardMaterial({
        color: isLocal ? 0xe2e8f0 : 0x334155,
        roughness: 0.35,
        metalness: 0.15
      });

      // トップ＆バックの立体ヘアベース
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 16), hairMat);
      hairCap.position.set(-0.05, 2.24, 0);
      visual.add(hairCap);

      // 斜めに流すクールな前髪（片目にかかる流しバング）
      const frontBang1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.44, 7), hairMat);
      frontBang1.position.set(0.28, 2.30, 0.14);
      frontBang1.rotation.set(0.35, 0, -2.55);
      const frontBang2 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 7), hairMat);
      frontBang2.position.set(0.31, 2.32, -0.06);
      frontBang2.rotation.set(0.15, 0, -2.65);
      const sideLockL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 7), hairMat);
      sideLockL.position.set(0.10, 2.12, 0.34);
      sideLockL.rotation.set(0.22, 0, -3.0);
      const sideLockR = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 7), hairMat);
      sideLockR.position.set(0.10, 2.12, -0.34);
      sideLockR.rotation.set(-0.22, 0, -3.0);
      visual.add(frontBang1, frontBang2, sideLockL, sideLockR);

      // 後ろの無造作ウルフハネ髪
      for (const sp of [
        { x: -0.22, y: 2.52, z: 0, rx: 0, rz: 0.35 },
        { x: -0.34, y: 2.38, z: 0.18, rx: 0.25, rz: 0.75 },
        { x: -0.34, y: 2.38, z: -0.18, rx: -0.25, rz: 0.75 },
        { x: -0.36, y: 2.02, z: 0.16, rx: 0.2, rz: 2.6 },
        { x: -0.36, y: 2.02, z: -0.16, rx: -0.2, rz: 2.6 }
      ]) {
        const lock = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 7), hairMat);
        lock.position.set(sp.x, sp.y, sp.z);
        lock.rotation.set(sp.rx, 0, sp.rz);
        visual.add(lock);
      }

      // 7. スリムな両腕（袖まくり＋フィンガーレスグローブ）
      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.62, 10), coatMat);
      armL.position.set(0.05, 1.48, 0.42);
      armL.rotation.x = 0.22;
      const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.62, 10), coatMat);
      armR.position.set(0.05, 1.48, -0.42);
      armR.rotation.x = -0.22;
      visual.add(armL, armR);

      group.add(visual);

      // 足元リング
      const ringGeo = new THREE.RingGeometry(0.65, 0.82, 24);
      const ringMat = new THREE.MeshBasicMaterial({ color: isLocal ? 0x38bdf8 : 0x34d399, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      group.add(ring);

      // 武器メッシュ
      const swordGeo = new THREE.BoxGeometry(2.6, 0.16, 0.28);
      const swordMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.2 });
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

    const yaw = (typeof p.yaw === 'number') ? p.yaw : (p.facing === -1 ? Math.PI : 0);
    group.rotation.y = -yaw;

    // 疾走・待機時のスタイリッシュな動き（マフラーなびき＋軽快なステップ）
    const visual = group.getObjectByName('hunterVisual');
    const scarfPivot = group.getObjectByName('hunterCape');
    const legL = group.getObjectByName('legL');
    const legR = group.getObjectByName('legR');
    const t = Date.now() * 0.016;
    const isMoving = Math.hypot(p.vx || 0, p.vz || 0) > 0.3 || p.state === 'run';

    if (isMoving) {
      if (visual) visual.position.y = Math.abs(Math.sin(t)) * 0.10;
      if (scarfPivot) scarfPivot.rotation.z = 0.45 + Math.sin(t * 1.5) * 0.16;
      if (legL && legR) {
        legL.rotation.z = Math.sin(t) * 0.58;
        legR.rotation.z = -Math.sin(t) * 0.58;
      }
    } else {
      if (visual) visual.position.y = Math.sin(t * 0.25) * 0.025;
      if (scarfPivot) scarfPivot.rotation.z = 0.12 + Math.sin(t * 0.35) * 0.05;
      if (legL && legR) {
        legL.rotation.z = 0;
        legR.rotation.z = 0;
      }
    }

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

    group.visible = !(p.invulnTimer > 0 && Math.floor(p.invulnTimer / 3) % 2 === 1);

    if (RENDERER.ctx) {
      const scr = RENDERER.worldToScreen(p.x + p.w / 2, p.y - p.h - 18, p.z || 0);
      if (scr.x > -100) {
        RENDERER.ctx.fillStyle = isLocal ? '#f8fafc' : '#a7f3d0';
        RENDERER.ctx.font = 'bold 12px sans-serif';
        RENDERER.ctx.textAlign = 'center';
        RENDERER.ctx.fillText(p.name, scr.x, scr.y);
        RENDERER.ctx.textAlign = 'left';
      }
    }
  };

  // 3Dモンスター描画（360度yaw回転対応）
  RENDERER.drawDefaultMonster = function (m) {
    if (!RENDERER.scene) return;
    const key = 'monster_' + m.uid;
    let group = RENDERER.entityMeshes.get(key);

    const mw = m.w * SCALE;
    const mh = m.h * SCALE;
    const md = (m.d || 60) * SCALE;

    if (!group) {
      group = new THREE.Group();

      const bodyGeo = new THREE.BoxGeometry(mw * 0.75, mh * 0.72, md);
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.set(0, mh * 0.45, 0);
      body.castShadow = true;
      body.name = 'bodyMesh';
      group.add(body);

      const headGeo = new THREE.BoxGeometry(mw * 0.38, mh * 0.45, md * 0.75);
      const headMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45 });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.set(mw * 0.45, mh * 0.65, 0);
      head.castShadow = true;
      head.name = 'headMesh';
      group.add(head);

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
    const mYaw = (typeof m.yaw === 'number') ? m.yaw : (m.facing === -1 ? Math.PI : 0);
    group.rotation.y = -mYaw;

    const bodyMesh = group.getObjectByName('bodyMesh');
    const headMesh = group.getObjectByName('headMesh');
    if (bodyMesh && headMesh) {
      bodyMesh.material.emissive.setHex(m.flashTimer > 0 ? 0x888888 : 0x000000);
      headMesh.material.emissive.setHex(m.flashTimer > 0 ? 0x888888 : 0x000000);
    }

    if (RENDERER.ctx) {
      const scr = RENDERER.worldToScreen(m.x + m.w / 2, m.y - m.h - 16, m.z || 0);
      if (scr.x > -100) {
        RENDERER.ctx.fillStyle = '#fca5a5';
        RENDERER.ctx.font = 'bold 13px sans-serif';
        RENDERER.ctx.textAlign = 'center';
        RENDERER.ctx.fillText(m.name, scr.x, scr.y);
        RENDERER.ctx.textAlign = 'left';
      }
    }
  };

  // 立ち絵画像の緑背景＆足元グレー床を自動透過してThree.jsテクスチャ化するヘルパー
  RENDERER.loadChromaKeyTexture = function (url) {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1600;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      try {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        const h = canvas.height;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const py = Math.floor((i / 4) / canvas.width);
          // 緑背景（クロマキー）の除去
          const isGreenBg = (g > 115 && g > r * 1.18 && g > b * 1.05);
          // 画像下部（86%以降）の無彩色グレー床の除去
          const isBottomFloor = (py > h * 0.855 && Math.abs(r - g) < 14 && Math.abs(g - b) < 14 && r > 150 && r < 235);
          if (isGreenBg || isBottomFloor) {
            d[i + 3] = 0;
          }
        }
        ctx.putImageData(imgData, 0, 0);
      } catch (e) {
        console.warn('透過処理スキップ:', e);
      }
      tex.needsUpdate = true;
    };
    img.src = url;
    return tex;
  };

  // 里のNPC描画（受付嬢アヤナちゃん＆鍛冶屋ユウチさん専用3Dモデル対応）
  RENDERER.drawVillageNPC = function (npc, isNearby) {
    if (!RENDERER.scene) return;
    const key = 'village_npc_' + npc.id;
    let group = RENDERER.entityMeshes.get(key);

    const isAyana = (npc.id === 'ayana' || npc.id === 'quest' || (npc.title && npc.title.includes('アヤナ')));
    const isYuuchi = (npc.id === 'yuuchi' || npc.id === 'smith' || npc.id === 'blacksmith' || (npc.title && npc.title.includes('ユウチ')));

    if (!group) {
      group = new THREE.Group();

      if (isAyana) {
        // === 受付嬢アヤナちゃん専用：3Dモデル ===
        const visualRoot = new THREE.Group();
        visualRoot.name = 'ayanaVisual';
        visualRoot.position.set(0, 0, 1.35);

        const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde2d2, roughness: 0.45 });
        const kimonoBlueMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.65 });
        const hakamaNavyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
        const obiWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
        const hairMat = new THREE.MeshStandardMaterial({ color: 0x291d18, roughness: 0.5 });
        const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 });

        const hakama = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.55, 0.95, 16), hakamaNavyMat);
        hakama.position.y = 0.48;
        hakama.castShadow = true;
        visualRoot.add(hakama);

        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.72, 16), kimonoBlueMat);
        torso.position.y = 1.28;
        torso.castShadow = true;
        visualRoot.add(torso);

        const obi = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.24, 16), obiWhiteMat);
        obi.position.y = 0.98;
        visualRoot.add(obi);

        for (const side of [-1, 1]) {
          const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.36), kimonoBlueMat);
          sleeve.position.set(side * 0.36, 1.25, 0);
          sleeve.rotation.z = side * -0.15;
          sleeve.castShadow = true;
          visualRoot.add(sleeve);
        }

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 18), skinMat);
        head.position.y = 1.92;
        head.castShadow = true;
        visualRoot.add(head);

        const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 18), hairMat);
        hairBack.position.set(0, 1.94, -0.05);
        visualRoot.add(hairBack);

        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), hairMat);
        bun.position.set(0, 2.15, -0.28);
        visualRoot.add(bun);

        const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.08), ribbonMat);
        ribbon.position.set(0.18, 2.16, -0.18);
        ribbon.rotation.y = 0.4;
        visualRoot.add(ribbon);

        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
        for (const side of [-1, 1]) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), eyeMat);
          eye.position.set(side * 0.12, 1.90, 0.31);
          visualRoot.add(eye);
        }

        group.add(visualRoot);

      } else if (isYuuchi) {
        // === 鍛冶屋ユウチさん専用：頼れるベテラン刀鍛冶3Dモデル ===
        const visualRoot = new THREE.Group();
        visualRoot.name = 'yuuchiVisual';

        const skinMat = new THREE.MeshStandardMaterial({ color: 0xe2a77f, roughness: 0.55 });
        const navyClothMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
        const leatherMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.5 });
        const goldRivetMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.25 });

        const hakama = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.65, 0.92, 14), navyClothMat);
        hakama.position.y = 0.46;
        hakama.castShadow = true;
        visualRoot.add(hakama);

        const chest = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.86, 0.96), navyClothMat);
        chest.position.y = 1.28;
        chest.castShadow = true;
        visualRoot.add(chest);

        const bareShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), skinMat);
        bareShoulder.position.set(0.05, 1.54, -0.44);
        visualRoot.add(bareShoulder);

        const apron = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.76), leatherMat);
        apron.position.set(0.42, 1.05, 0);
        apron.castShadow = true;
        visualRoot.add(apron);

        for (const rz of [-0.26, 0.26]) {
          for (const ry of [0.75, 1.35]) {
            const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldRivetMat);
            rivet.position.set(0.51, ry, rz);
            visualRoot.add(rivet);
          }
        }

        const belt = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 1.04), goldRivetMat);
        belt.position.y = 0.94;
        visualRoot.add(belt);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 16), skinMat);
        head.position.y = 2.02;
        head.castShadow = true;
        visualRoot.add(head);

        const hachimaki = new THREE.Mesh(
          new THREE.CylinderGeometry(0.455, 0.455, 0.14, 18),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
        );
        hachimaki.position.y = 2.16;
        visualRoot.add(hachimaki);

        const knotTail1 = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 0.08, 0.12),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc })
        );
        knotTail1.position.set(-0.52, 2.08, 0.08);
        knotTail1.rotation.z = 0.45;
        const knotTail2 = knotTail1.clone();
        knotTail2.position.z = -0.08;
        knotTail2.rotation.z = 0.25;
        visualRoot.add(knotTail1, knotTail2);

        const darkHairMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 });
        for (const spike of [
          { x: -0.05, y: 2.46, z: 0, rx: 0, rz: -0.2 },
          { x: -0.15, y: 2.40, z: 0.24, rx: 0.35, rz: -0.3 },
          { x: -0.15, y: 2.40, z: -0.24, rx: -0.35, rz: -0.3 },
          { x: -0.34, y: 2.26, z: 0.14, rx: 0.2, rz: -0.7 },
          { x: -0.34, y: 2.26, z: -0.14, rx: -0.2, rz: -0.7 }
        ]) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42, 7), darkHairMat);
          sp.position.set(spike.x, spike.y, spike.z);
          sp.rotation.set(spike.rx, 0, spike.rz);
          visualRoot.add(sp);
        }

        const browMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
        for (const side of [1, -1]) {
          const brow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.18), browMat);
          brow.position.set(0.41, 2.07, side * 0.15);
          brow.rotation.x = side * -0.25;

          const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.11), browMat);
          eye.position.set(0.42, 1.99, side * 0.15);
          visualRoot.add(brow, eye);
        }

        const beard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.34), darkHairMat);
        beard.position.set(0.40, 1.74, 0);
        visualRoot.add(beard);

        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.62, 10), skinMat);
        armL.position.set(0.32, 1.32, 0.42);
        armL.rotation.set(0.6, 0, -0.7);
        visualRoot.add(armL);

        const armRPivot = new THREE.Group();
        armRPivot.position.set(0.12, 1.52, -0.52);
        armRPivot.name = 'yuuchiHammerArm';

        const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.64, 10), skinMat);
        armR.position.set(0, -0.26, 0);
        armRPivot.add(armR);

        const handle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.05, 0.95, 8),
          new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 })
        );
        handle.position.set(0.28, -0.54, 0);
        handle.rotation.z = Math.PI / 2;
        armRPivot.add(handle);

        const hammerHead = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.26, 0.48),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.25 })
        );
        hammerHead.position.set(0.68, -0.54, 0);
        hammerHead.rotation.y = Math.PI / 2;
        hammerHead.castShadow = true;
        armRPivot.add(hammerHead);

        visualRoot.add(armRPivot);

        const anvilBase = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.48, 0.44),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.35 })
        );
        anvilBase.position.set(0.95, 0.24, -0.35);
        anvilBase.castShadow = true;
        visualRoot.add(anvilBase);

        const anvilTop = new THREE.Mesh(
          new THREE.BoxGeometry(0.86, 0.22, 0.46),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 })
        );
        anvilTop.position.set(0.95, 0.56, -0.35);
        visualRoot.add(anvilTop);

        const hotBlade = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 0.06, 0.14),
          new THREE.MeshStandardMaterial({ color: 0xff6b00, emissive: 0xea580c, emissiveIntensity: 1.8 })
        );
        hotBlade.position.set(0.95, 0.70, -0.35);
        hotBlade.name = 'yuuchiHotBlade';
        visualRoot.add(hotBlade);

        group.add(visualRoot);

      } else if (npc.kind === 'human') {
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.62, 1.65, 12),
          new THREE.MeshStandardMaterial({ color: npc.robeColor || 0xdc2626, roughness: 0.6 })
        );
        body.position.y = 0.85;
        group.add(body);

        const sash = new THREE.Mesh(
          new THREE.CylinderGeometry(0.52, 0.54, 0.38, 12),
          new THREE.MeshStandardMaterial({ color: npc.sashColor || 0xfbbf24, roughness: 0.4 })
        );
        sash.position.y = 1.05;
        group.add(sash);

        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 14, 14),
          new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.4 })
        );
        head.position.y = 2.02;
        group.add(head);
      } else {
        const postL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.4, 0.25), new THREE.MeshStandardMaterial({ color: 0x78350f }));
        postL.position.set(-0.9, 1.2, 0);
        const postR = postL.clone();
        postR.position.x = 0.9;
        const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 0.18), new THREE.MeshStandardMaterial({ color: 0x92400e }));
        board.position.set(0, 1.75, 0);
        group.add(postL, postR, board);
      }

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.05, 24),
        new THREE.MeshBasicMaterial({
          color: isAyana ? 0x38bdf8 : (isYuuchi ? 0xf59e0b : (isNearby ? 0xfacc15 : 0x38bdf8)),
          side: THREE.DoubleSide
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      ring.name = 'npcRing';
      group.add(ring);

      RENDERER.scene.add(group);
      RENDERER.entityMeshes.set(key, group);
    }

    const pos = RENDERER.toWorldPos(npc.x, npc.y, npc.z || 0);
    group.position.copy(pos);

    if (isAyana) {
      const visual = group.getObjectByName('ayanaVisual');
      const t = Date.now() * 0.003;

      if (visual) {
        visual.position.y = Math.sin(t) * 0.02;
        const targetBow = isNearby ? 0.18 + Math.sin(t * 1.5) * 0.04 : 0;
        visual.rotation.x += (targetBow - visual.rotation.x) * 0.15;
      }
      group.rotation.y = 0;
    } else if (isYuuchi) {
      const hammerArm = group.getObjectByName('yuuchiHammerArm');
      const hotBlade = group.getObjectByName('yuuchiHotBlade');
      const t = Date.now() * 0.007;

      if (hammerArm) {
        const swing = Math.sin(t * 1.5);
        hammerArm.rotation.z = swing > 0 ? swing * 0.85 : swing * 0.25;
      }
      if (hotBlade && hotBlade.material) {
        hotBlade.material.emissiveIntensity = 1.4 + Math.sin(t * 2.0) * 0.5;
      }
      group.rotation.y = -Math.PI / 2;
    } else {
      group.rotation.y = npc.facing === -1 ? Math.PI : 0;
    }

    const ringMesh = group.getObjectByName('npcRing');
    if (ringMesh) {
      ringMesh.material.color.setHex(
        isNearby ? 0xfacc15 : (isAyana ? 0x38bdf8 : (isYuuchi ? 0xf59e0b : 0x38bdf8))
      );
      const s = isNearby ? 1.15 + Math.sin(Date.now() * 0.01) * 0.08 : 1.0;
      ringMesh.scale.set(s, s, 1);
    }

    if (RENDERER.ctx) {
      const scr = RENDERER.worldToScreen(npc.x, npc.y - 135, npc.z || 0);
      if (scr.x > -100) {
        RENDERER.ctx.textAlign = 'center';
        RENDERER.ctx.font = 'bold 13px sans-serif';
        RENDERER.ctx.strokeStyle = '#000';
        RENDERER.ctx.lineWidth = 3;

        const label = isAyana ? `♥ ${npc.title} ♥` : (isYuuchi ? `⚔ ${npc.title} ⚔` : npc.title);
        RENDERER.ctx.strokeText(label, scr.x, scr.y);
        RENDERER.ctx.fillStyle = isAyana ? '#bae6fd' : (isYuuchi ? '#fbbf24' : (isNearby ? '#fde047' : '#e2e8f0'));
        RENDERER.ctx.fillText(label, scr.x, scr.y);

        if (isNearby) {
          const promptText = isAyana
            ? `[F] 今日もご武運をお祈りしております (${npc.prompt})`
            : (isYuuchi ? `[F] いい武器を鍛えてやるぜ！ (${npc.prompt})` : `[F] ${npc.prompt}`);
          RENDERER.ctx.font = 'bold 14px sans-serif';
          const tw = RENDERER.ctx.measureText(promptText).width + 22;
          RENDERER.ctx.fillStyle = isAyana
            ? 'rgba(12, 74, 110, 0.92)'
            : (isYuuchi ? 'rgba(69, 26, 3, 0.92)' : 'rgba(15, 23, 42, 0.92)');
          RENDERER.ctx.fillRect(scr.x - tw / 2, scr.y - 34, tw, 24);
          RENDERER.ctx.strokeStyle = isAyana ? '#38bdf8' : (isYuuchi ? '#f59e0b' : '#facc15');
          RENDERER.ctx.lineWidth = 1.5;
          RENDERER.ctx.strokeRect(scr.x - tw / 2, scr.y - 34, tw, 24);
          RENDERER.ctx.fillStyle = isAyana ? '#e0f2fe' : (isYuuchi ? '#fef3c7' : '#fef08a');
          RENDERER.ctx.fillText(promptText, scr.x, scr.y - 17);
        }
        RENDERER.ctx.textAlign = 'left';
      }
    }
  };
})();