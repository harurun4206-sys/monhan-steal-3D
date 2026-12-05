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
    volcanoLavaMeshes: [],
    volcanoLavaLight: null,
    entityMeshes: new Map(), // uid/id -> THREE.Group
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
    villagePropsGroup: null,
    villageForgeGlow: null,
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
    const hemi = RENDERER.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    scene.add(hemi);

    const dirLight = RENDERER.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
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

    const grid = RENDERER.gridHelper = new THREE.GridHelper(120, 40, 0x64748b, 0x334155);
    grid.position.set(40, 0.02, 0);
    scene.add(grid);

    // 奥の背景岩壁（フィールド境界の目安）
    const wallGeo = new THREE.BoxGeometry(140, 12, 2);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    const backWall = RENDERER.backWallMesh = new THREE.Mesh(wallGeo, wallMat);
    backWall.position.set(40, 6, -15);
    backWall.receiveShadow = true;
    scene.add(backWall);

    // 6. 砂漠ステージ専用3Dプロップ群（desertテーマ時のみ表示）
    const desertGroup = RENDERER.desertPropsGroup = new THREE.Group();
    desertGroup.visible = false;

    // 灼熱の太陽（遠景上空）
    const sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false })
    );
    sunMesh.position.set(58, 28, -48);
    desertGroup.add(sunMesh);

    // 砂岩のメサ・岩山（奥壁手前の背景装飾）
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0x9a5b25, roughness: 0.92 });
    const sandstoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x7c3f16, roughness: 0.95 });
    const rockSpecs = [
      { x: 6,  z: -13.2, w: 9,  h: 7.5, d: 3.2 },
      { x: 22, z: -13.5, w: 12, h: 10.5, d: 3.8 },
      { x: 40, z: -13.0, w: 15, h: 8.8, d: 3.5 },
      { x: 58, z: -13.4, w: 11, h: 11.2, d: 3.6 },
      { x: 74, z: -13.1, w: 10, h: 7.8, d: 3.2 }
    ];
    for (const rk of rockSpecs) {
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(rk.w * 0.36, rk.w * 0.52, rk.h, 7), sandstoneMat);
      mesa.position.set(rk.x, rk.h * 0.5, rk.z);
      mesa.castShadow = true;
      mesa.receiveShadow = true;
      desertGroup.add(mesa);

      const subRock = new THREE.Mesh(new THREE.DodecahedronGeometry(rk.w * 0.24, 0), sandstoneDarkMat);
      subRock.position.set(rk.x + rk.w * 0.32, rk.h * 0.22, rk.z + 1.1);
      desertGroup.add(subRock);
    }

    // ゆるやかな砂丘のうねり（奥側＆手前側）
    const duneMat = new THREE.MeshStandardMaterial({ color: 0xe2b26b, roughness: 0.88 });
    for (let i = 0; i < 7; i++) {
      const dune = new THREE.Mesh(new THREE.SphereGeometry(5.5, 16, 10), duneMat);
      dune.scale.set(2.4, 0.24, 1.3);
      dune.position.set(6 + i * 12, 0.1, -11.8 + (i % 2) * 0.8);
      dune.receiveShadow = true;
      desertGroup.add(dune);
    }

    // 柱サボテン（戦闘エリア外の奥＆手前端に配置）
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.75 });
    const cactusPositions = [
      { x: 12, z: -10.8, s: 1.15 },
      { x: 31, z: -11.2, s: 1.35 },
      { x: 50, z: -10.6, s: 1.05 },
      { x: 68, z: -11.0, s: 1.25 },
      { x: 18, z: 12.6,  s: 0.95 },
      { x: 46, z: 12.8,  s: 1.05 },
      { x: 66, z: 12.5,  s: 0.9 }
    ];
    for (const cp of cactusPositions) {
      const cGroup = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 2.8, 8), cactusMat);
      trunk.position.y = 1.4;
      trunk.castShadow = true;
      cGroup.add(trunk);

      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.1, 7), cactusMat);
      armL.position.set(-0.42, 1.75, 0);
      armL.rotation.z = 0.45;
      cGroup.add(armL);

      const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.95, 7), cactusMat);
      armR.position.set(0.4, 1.45, 0);
      armR.rotation.z = -0.45;
      cGroup.add(armR);

      cGroup.position.set(cp.x, 0, cp.z);
      cGroup.scale.setScalar(cp.s);
      desertGroup.add(cGroup);
    }

    scene.add(desertGroup);

    // 7. 火山ステージ専用3Dプロップ群（volcanoテーマ時のみ表示）
    const volcanoGroup = RENDERER.volcanoPropsGroup = new THREE.Group();
    volcanoGroup.visible = false;
    RENDERER.volcanoLavaMeshes = [];

    const basaltMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9, metalness: 0.25 });
    const charredRockMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.95 });
    const lavaFlowMat = new THREE.MeshStandardMaterial({
      color: 0xff4500,
      emissive: 0xdc2626,
      emissiveIntensity: 1.5,
      roughness: 0.35
    });

    // 遠景の巨大活火山（噴火口つき）
    const mainVolcano = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 28, 32, 12), basaltMat);
    mainVolcano.position.set(44, 15, -46);
    volcanoGroup.add(mainVolcano);

    const craterGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(7.6, 6.5, 1.2, 12),
      new THREE.MeshBasicMaterial({ color: 0xff5500, fog: false })
    );
    craterGlow.position.set(44, 30.8, -46);
    volcanoGroup.add(craterGlow);
    RENDERER.volcanoLavaMeshes.push(craterGlow);

    // 奥壁沿いの黒曜石の尖塔・玄武岩柱
    const spireSpecs = [
      { x: 4,  z: -13.3, r: 3.4, h: 11.5 },
      { x: 15, z: -13.6, r: 2.5, h: 8.5 },
      { x: 26, z: -13.2, r: 4.2, h: 13.5 },
      { x: 37, z: -13.5, r: 2.8, h: 9.2 },
      { x: 49, z: -13.1, r: 4.5, h: 14.0 },
      { x: 61, z: -13.6, r: 3.0, h: 10.0 },
      { x: 73, z: -13.2, r: 3.8, h: 12.2 }
    ];
    for (const sp of spireSpecs) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(sp.r, sp.h, 6), basaltMat);
      spire.position.set(sp.x, sp.h * 0.5, sp.z);
      spire.castShadow = true;
      spire.receiveShadow = true;
      volcanoGroup.add(spire);

      // 岩肌のマグマ亀裂ライン
      const vein = new THREE.Mesh(new THREE.BoxGeometry(0.35, sp.h * 0.55, 0.35), lavaFlowMat);
      vein.position.set(sp.x, sp.h * 0.3, sp.z + sp.r * 0.45);
      vein.rotation.z = 0.12;
      volcanoGroup.add(vein);
      RENDERER.volcanoLavaMeshes.push(vein);
    }

    // 奥側＆手前側の溶岩の川（戦闘エリア外の境界沿い）
    for (const riverZ of [-11.6, 13.0]) {
      const lavaRiver = new THREE.Mesh(new THREE.PlaneGeometry(136, 2.4), lavaFlowMat);
      lavaRiver.rotation.x = -Math.PI / 2;
      lavaRiver.position.set(40, 0.04, riverZ);
      volcanoGroup.add(lavaRiver);
      RENDERER.volcanoLavaMeshes.push(lavaRiver);

      // 溶岩の縁に転がる黒曜石の岩塊
      for (let rx = 2; rx <= 78; rx += 6.5) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 + (rx % 3) * 0.35, 0), charredRockMat);
        rock.scale.set(1.4, 0.75, 1.1);
        rock.position.set(rx, 0.35, riverZ + (riverZ < 0 ? 1.1 : -1.1));
        rock.castShadow = true;
        rock.receiveShadow = true;
        volcanoGroup.add(rock);
      }
    }

    // 溶岩の赤い照り返しライト
    const lavaLight = RENDERER.volcanoLavaLight = new THREE.PointLight(0xff4500, 1.8, 55);
    lavaLight.position.set(38, 4.5, -8);
    volcanoGroup.add(lavaLight);

    scene.add(volcanoGroup);

    // 8. 原生林ステージ専用3Dプロップ群（forestテーマ時のみ表示：ガルバンゴ等）
    const forestGroup = RENDERER.forestPropsGroup = new THREE.Group();
    forestGroup.visible = false;

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a321f, roughness: 0.9 });
    const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x1f4d28, roughness: 0.8 });
    const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.75 });
    const forestRockMat = new THREE.MeshStandardMaterial({ color: 0x575d66, roughness: 0.92 });
    const forestMossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.9 });

    // 奥壁沿いの巨木＆豊かな樹冠
    const treeSpecs = [
      { x: 5,  z: -12.6, h: 10.5, r: 0.75, crown: 3.4 },
      { x: 17, z: -13.0, h: 12.0, r: 0.9,  crown: 4.0 },
      { x: 29, z: -12.5, h: 9.8,  r: 0.7,  crown: 3.2 },
      { x: 42, z: -13.1, h: 12.8, r: 0.95, crown: 4.2 },
      { x: 55, z: -12.6, h: 10.2, r: 0.75, crown: 3.5 },
      { x: 68, z: -12.9, h: 11.6, r: 0.85, crown: 3.8 }
    ];
    for (const tr of treeSpecs) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(tr.r * 0.7, tr.r * 1.15, tr.h, 8), trunkMat);
      trunk.position.set(tr.x, tr.h * 0.5, tr.z);
      trunk.castShadow = true;
      forestGroup.add(trunk);

      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(tr.crown, 1), leafDarkMat);
      crown1.scale.set(1.25, 0.72, 1.1);
      crown1.position.set(tr.x, tr.h, tr.z + 0.4);
      crown1.castShadow = true;
      forestGroup.add(crown1);

      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(tr.crown * 0.78, 1), leafLightMat);
      crown2.scale.set(1.15, 0.65, 1.0);
      crown2.position.set(tr.x + 1.2, tr.h + 1.2, tr.z + 0.8);
      forestGroup.add(crown2);
    }

    // 苔むした岩塊＆シダ茂み（奥と手前のフィールド境界沿い）
    for (let bx = 4; bx <= 76; bx += 7.5) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15 + (bx % 3) * 0.3, 0), forestRockMat);
      rock.scale.set(1.35, 0.85, 1.1);
      rock.position.set(bx, 0.6, -11.4);
      rock.castShadow = true;
      rock.receiveShadow = true;
      forestGroup.add(rock);

      const mossCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), forestMossMat);
      mossCap.scale.set(1.3, 0.35, 1.05);
      mossCap.position.set(bx, 1.15, -11.35);
      forestGroup.add(mossCap);

      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), leafLightMat);
      bush.scale.set(1.3, 0.65, 1.1);
      bush.position.set(bx + 3.2, 0.35, 12.7);
      forestGroup.add(bush);
    }

    scene.add(forestGroup);

    // 9. 渓谷ステージ専用3Dプロップ群（canyonテーマ時のみ表示：トルナガル）
    const canyonGroup = RENDERER.canyonPropsGroup = new THREE.Group();
    canyonGroup.visible = false;

    const canyonRockMat = new THREE.MeshStandardMaterial({ color: 0x9a4e28, roughness: 0.9 });
    const canyonLayerMat = new THREE.MeshStandardMaterial({ color: 0xc2703e, roughness: 0.85 });

    // 段々岩壁＆風化岩柱（トルナガルが跳躍する風の渓谷）
    const cliffSpecs = [
      { x: 6,  z: -13.0, w: 12, h: 11.0 },
      { x: 21, z: -13.3, w: 14, h: 14.5 },
      { x: 38, z: -12.9, w: 16, h: 12.0 },
      { x: 54, z: -13.2, w: 13, h: 15.0 },
      { x: 70, z: -13.0, w: 14, h: 11.5 }
    ];
    for (const cl of cliffSpecs) {
      const baseCliff = new THREE.Mesh(new THREE.BoxGeometry(cl.w, cl.h, 3.8), canyonRockMat);
      baseCliff.position.set(cl.x, cl.h * 0.5, cl.z);
      baseCliff.castShadow = true;
      baseCliff.receiveShadow = true;
      canyonGroup.add(baseCliff);

      // 地層の段差テラス
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(cl.w * 1.12, 1.4, 4.4), canyonLayerMat);
      ledge.position.set(cl.x, cl.h * 0.58, cl.z + 0.2);
      canyonGroup.add(ledge);
    }

    // 渓谷の風化岩塊（境界沿い）
    for (let cx = 5; cx <= 75; cx += 8.5) {
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + (cx % 2) * 0.4, 0), canyonLayerMat);
      boulder.scale.set(1.4, 0.8, 1.1);
      boulder.position.set(cx, 0.55, -11.3);
      boulder.castShadow = true;
      canyonGroup.add(boulder);
    }

    scene.add(canyonGroup);

    // 10. 星降る高原ステージ専用3Dプロップ群（highlandテーマ時のみ表示：メテオルス）
    const highlandGroup = RENDERER.highlandPropsGroup = new THREE.Group();
    highlandGroup.visible = false;

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.15 });
    const crystalGlowMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7e22ce,
      emissiveIntensity: 1.3,
      roughness: 0.3
    });

    // 夜空に浮かぶ蒼白い満月
    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(4.8, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xe0e7ff, fog: false })
    );
    moonMesh.position.set(56, 27, -48);
    highlandGroup.add(moonMesh);

    // 古代の風化遺跡柱＆紫晶石（夜空を纏うメテオルスの棲処）
    for (let px = 8; px <= 72; px += 12) {
      const h = 7.5 + (px % 5) * 1.4;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, h, 8), pillarMat);
      pillar.position.set(px, h * 0.5, -12.4);
      pillar.castShadow = true;
      highlandGroup.add(pillar);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 2.1), pillarMat);
      cap.position.set(px, h + 0.25, -12.4);
      highlandGroup.add(cap);

      // 柱の根元に光る紫水晶
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), crystalGlowMat);
      crystal.scale.set(0.75, 1.5, 0.75);
      crystal.position.set(px + 1.3, 0.75, -11.5);
      highlandGroup.add(crystal);
    }

    scene.add(highlandGroup);

    // 11. 雪原・氷海ステージ専用3Dプロップ群（tundraテーマ時のみ表示）
    const tundraGroup = RENDERER.tundraPropsGroup = new THREE.Group();
    tundraGroup.visible = false;

    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.25,
      metalness: 0.2
    });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x1e3a2f, roughness: 0.85 });

    // 遠景の雪山連峰
    const peakSpecs = [
      { x: 10, z: -42, r: 16, h: 24 },
      { x: 38, z: -46, r: 22, h: 30 },
      { x: 66, z: -43, r: 18, h: 26 }
    ];
    for (const pk of peakSpecs) {
      const mountain = new THREE.Mesh(new THREE.ConeGeometry(pk.r, pk.h, 7), snowMat);
      mountain.position.set(pk.x, pk.h * 0.5, pk.z);
      tundraGroup.add(mountain);
    }

    // 巨大な氷柱クリスタル＆雪積もる針葉樹（フィールド境界沿い）
    for (let tx = 5; tx <= 75; tx += 7) {
      if (tx % 14 === 5) {
        // 氷山の尖塔
        const iceSpire = new THREE.Mesh(new THREE.ConeGeometry(1.4 + (tx % 3) * 0.4, 7.5 + (tx % 4) * 1.5, 5), iceMat);
        iceSpire.position.set(tx, 3.8, -12.2);
        iceSpire.rotation.z = (tx % 2 === 0 ? 1 : -1) * 0.14;
        iceSpire.castShadow = true;
        tundraGroup.add(iceSpire);
      } else {
        // 雪化粧のモミの木
        const treeGroup = new THREE.Group();
        for (let tier = 0; tier < 3; tier++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6 - tier * 0.35, 2.4, 7), pineMat);
          cone.position.y = 1.6 + tier * 1.4;
          cone.castShadow = true;
          treeGroup.add(cone);

          const snowCap = new THREE.Mesh(new THREE.ConeGeometry(1.45 - tier * 0.32, 1.1, 7), snowMat);
          snowCap.position.y = 2.15 + tier * 1.4;
          treeGroup.add(snowCap);
        }
        treeGroup.position.set(tx, 0, -11.8);
        tundraGroup.add(treeGroup);
      }
    }

    scene.add(tundraGroup);

    // 12. 古代遺跡・塔ステージ専用3Dプロップ群（ruinsテーマ時のみ表示）
    const ruinsGroup = RENDERER.ruinsPropsGroup = new THREE.Group();
    ruinsGroup.visible = false;

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85, metalness: 0.1 });
    const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.9 });
    const runeFireMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.8,
      roughness: 0.2
    });

    // 古代神殿の石柱・アーチ門・青い篝火（かがりび）
    for (let rx = 6; rx <= 74; rx += 11) {
      const colH = rx % 22 === 6 ? 10.5 : 6.8; // 交互に高い柱と折れた柱を配置
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, colH, 10), stoneMat);
      col.position.set(rx, colH * 0.5, -12.3);
      col.castShadow = true;
      col.receiveShadow = true;
      ruinsGroup.add(col);

      const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.9, 2.5), stoneDarkMat);
      baseBlock.position.set(rx, 0.45, -12.3);
      ruinsGroup.add(baseBlock);

      // アーチ梁（高い柱同士を繋ぐ）
      if (rx % 22 === 6 && rx + 22 <= 74) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(22.5, 1.1, 1.9), stoneDarkMat);
        beam.position.set(rx + 11, 10.2, -12.3);
        beam.castShadow = true;
        ruinsGroup.add(beam);
      }

      // 古代の蒼い篝火台
      const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.45, 1.2, 8), stoneDarkMat);
      brazier.position.set(rx + 4.5, 0.6, -11.2);
      ruinsGroup.add(brazier);

      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), runeFireMat);
      flame.scale.set(0.85, 1.4, 0.85);
      flame.position.set(rx + 4.5, 1.55, -11.2);
      ruinsGroup.add(flame);
    }

    scene.add(ruinsGroup);

    // 13. 狩猟の里（villageテーマ）3D拠点プロップ群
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

    // 奥の象徴的な和風大社（集会所）
    const shrineBase = new THREE.Mesh(new THREE.BoxGeometry(16, 5.5, 4.5), plasterMat);
    shrineBase.position.set(34, 2.75, -12.2);
    shrineBase.castShadow = true;
    villageGroup.add(shrineBase);

    const shrineRoof = new THREE.Mesh(new THREE.ConeGeometry(12.5, 4.5, 4), roofTileMat);
    shrineRoof.rotation.y = Math.PI / 4;
    shrineRoof.position.set(34, 7.6, -12.2);
    shrineRoof.castShadow = true;
    villageGroup.add(shrineRoof);

    // 赤い鳥居・門柱
    for (const px of [28.5, 39.5]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 5.2, 10), crimsonMat);
      pillar.position.set(px, 2.6, -9.5);
      pillar.castShadow = true;
      villageGroup.add(pillar);
    }
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.55, 0.85), crimsonMat);
    kasagi.position.set(34, 5.2, -9.5);
    villageGroup.add(kasagi);

    // 【施設1】左エリア：受付嬢の茶屋カウンター＆和傘・緋毛氈ベンチ（X=14付近）
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 1.8), crimsonMat);
    bench.position.set(14, 0.32, -6.5);
    bench.castShadow = true;
    villageGroup.add(bench);

    const umbrellaPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.8, 8), woodDarkMat);
    umbrellaPole.position.set(12.2, 2.4, -7.2);
    villageGroup.add(umbrellaPole);

    const umbrellaTop = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.1, 14), crimsonMat);
    umbrellaTop.position.set(12.2, 4.7, -7.2);
    villageGroup.add(umbrellaTop);

    // 【施設2】中央右エリア：鍛冶屋（加工屋）の工房・溶鉱炉・煙突・金床（X=26付近）
    const forgeHouse = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.4, 3.6), woodWarmMat);
    forgeHouse.position.set(26, 2.2, -9.8);
    forgeHouse.castShadow = true;
    villageGroup.add(forgeHouse);

    const forgeRoof = new THREE.Mesh(new THREE.ConeGeometry(6.0, 2.6, 4), roofTileMat);
    forgeRoof.rotation.y = Math.PI / 4;
    forgeRoof.position.set(26, 5.6, -9.8);
    villageGroup.add(forgeRoof);

    // 煙突
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 4.2, 8), roofTileMat);
    chimney.position.set(28.2, 6.8, -9.8);
    villageGroup.add(chimney);

    // 燃える炉＆金床
    const furnaceFire = RENDERER.villageForgeGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.3, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0xea580c, emissiveIntensity: 1.8 })
    );
    furnaceFire.position.set(24.5, 0.85, -7.8);
    villageGroup.add(furnaceFire);

    const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 0.7), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 }));
    anvil.position.set(26.8, 0.38, -6.5);
    anvil.castShadow = true;
    villageGroup.add(anvil);

    // 【施設3】右エリア：マイハウス前アイテムBOX（X=44付近）
    const chestBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.2, 1.3), woodWarmMat);
    chestBody.position.set(44, 0.6, -6.8);
    chestBody.castShadow = true;
    villageGroup.add(chestBody);

    const chestBand = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.25, 1.36), goldTrimMat);
    chestBand.position.set(44, 0.85, -6.8);
    villageGroup.add(chestBand);

    // 桜の大木＆提灯飾り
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
      if (RENDERER.backWallMesh && t.wall) RENDERER.backWallMesh.material.color.setHex(t.wall);
      if (RENDERER.hemiLight) {
        if (t.hemiSky) RENDERER.hemiLight.color.setHex(t.hemiSky);
        if (t.hemiGround) RENDERER.hemiLight.groundColor.setHex(t.hemiGround);
      }
      if (RENDERER.dirLight) {
        if (t.dirColor) RENDERER.dirLight.color.setHex(t.dirColor);
        if (typeof t.dirInt === 'number') RENDERER.dirLight.intensity = t.dirInt;
      }
      if (RENDERER.forestPropsGroup) {
        RENDERER.forestPropsGroup.visible = (themeKey === 'forest');
      }
      if (RENDERER.canyonPropsGroup) {
        RENDERER.canyonPropsGroup.visible = (themeKey === 'canyon');
      }
      if (RENDERER.highlandPropsGroup) {
        RENDERER.highlandPropsGroup.visible = (themeKey === 'highland');
      }
      if (RENDERER.desertPropsGroup) {
        RENDERER.desertPropsGroup.visible = (themeKey === 'desert');
      }
      if (RENDERER.volcanoPropsGroup) {
        RENDERER.volcanoPropsGroup.visible = (themeKey === 'volcano');
      }
      if (RENDERER.tundraPropsGroup) {
        RENDERER.tundraPropsGroup.visible = (themeKey === 'tundra');
      }
      if (RENDERER.ruinsPropsGroup) {
        RENDERER.ruinsPropsGroup.visible = (themeKey === 'ruins');
      }
      if (RENDERER.villagePropsGroup) {
        RENDERER.villagePropsGroup.visible = (themeKey === 'village');
      }
    }

    // 狩猟の里：舞い散る桜の花びら＆鍛冶屋の煙突から立ち昇る煙
    if (RENDERER.activeTheme === 'village') {
      if (RENDERER.villageForgeGlow && RENDERER.villageForgeGlow.material) {
        RENDERER.villageForgeGlow.material.emissiveIntensity = 1.4 + Math.sin(Date.now() * 0.008) * 0.5;
      }
      if (window.COMBAT && Math.random() < 0.35) {
        window.COMBAT.addParticles(
          100 + Math.random() * 1100,
          200 + Math.random() * 120,
          '#f9a8d4',
          1,
          0.9,
          (Math.random() - 0.5) * 360
        );
      }
      if (window.COMBAT && Math.random() < 0.28) {
        window.COMBAT.addParticles(
          625,
          270,
          '#94a3b8',
          1,
          1.4,
          -215
        );
      }
    }

    // 雪原ステージの舞い散る粉雪エフェクト
    if (RENDERER.activeTheme === 'tundra' && window.COMBAT && Math.random() < 0.4) {
      window.COMBAT.addParticles(
        150 + Math.random() * 1450,
        220 + Math.random() * 180,
        '#f8fafc',
        1,
        1.5,
        (Math.random() - 0.5) * 440
      );
    }

    // 古代遺跡ステージの蒼いルーン光粒エフェクト
    if (RENDERER.activeTheme === 'ruins' && window.COMBAT && Math.random() < 0.25) {
      window.COMBAT.addParticles(
        150 + Math.random() * 1450,
        280 + Math.random() * 160,
        Math.random() < 0.5 ? '#38bdf8' : '#a78bfa',
        1,
        1.2,
        (Math.random() - 0.5) * 420
      );
    }

    // 原生林の舞い散る木の葉＆木漏れ日パーティクル
    if (RENDERER.activeTheme === 'forest' && window.COMBAT && Math.random() < 0.22) {
      window.COMBAT.addParticles(
        150 + Math.random() * 1450,
        240 + Math.random() * 140,
        Math.random() < 0.5 ? '#86efac' : '#bef264',
        1,
        1.1,
        (Math.random() - 0.5) * 420
      );
    }

    // 渓谷の吹き抜ける風パーティクル
    if (RENDERER.activeTheme === 'canyon' && window.COMBAT && Math.random() < 0.28) {
      window.COMBAT.addParticles(
        150 + Math.random() * 1450,
        300 + Math.random() * 130,
        '#fed7aa',
        1,
        2.6,
        (Math.random() - 0.5) * 420
      );
    }

    // 星降る高原の幻想的な紫蒼の光粒
    if (RENDERER.activeTheme === 'highland' && window.COMBAT && Math.random() < 0.28) {
      window.COMBAT.addParticles(
        150 + Math.random() * 1450,
        260 + Math.random() * 160,
        Math.random() < 0.5 ? '#c084fc' : '#93c5fd',
        1,
        1.3,
        (Math.random() - 0.5) * 420
      );
    }

    // 火山ステージ専用の溶岩脈動＆舞い上がる火の粉エフェクト
    if (RENDERER.activeTheme === 'volcano') {
      const pulse = 1.35 + Math.sin(Date.now() * 0.004) * 0.45;
      if (RENDERER.volcanoLavaLight) {
        RENDERER.volcanoLavaLight.intensity = pulse + 0.4;
      }
      for (const m of RENDERER.volcanoLavaMeshes) {
        if (m.material && m.material.emissiveIntensity !== undefined) {
          m.material.emissiveIntensity = pulse;
        }
      }
      if (window.COMBAT && Math.random() < 0.35) {
        const emberX = 120 + Math.random() * 1500;
        const emberZ = (Math.random() - 0.5) * 460;
        window.COMBAT.addParticles(
          emberX,
          455,
          Math.random() < 0.5 ? '#fb923c' : '#ef4444',
          1,
          1.8,
          emberZ
        );
      }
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

  // 里のNPC・施設オブジェクト描画
  RENDERER.drawVillageNPC = function (npc, isNearby) {
    if (!RENDERER.scene) return;
    const key = 'village_npc_' + npc.id;
    let group = RENDERER.entityMeshes.get(key);

    if (!group) {
      group = new THREE.Group();

      if (npc.kind === 'human') {
        // 着物・作業着の胴体
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.62, 1.65, 12),
          new THREE.MeshStandardMaterial({ color: npc.robeColor || 0xdc2626, roughness: 0.6 })
        );
        body.position.y = 0.85;
        body.castShadow = true;
        group.add(body);

        // 帯・エプロン装飾
        const sash = new THREE.Mesh(
          new THREE.CylinderGeometry(0.52, 0.54, 0.38, 12),
          new THREE.MeshStandardMaterial({ color: npc.sashColor || 0xfbbf24, roughness: 0.4 })
        );
        sash.position.y = 1.05;
        group.add(sash);

        // 頭部
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 14, 14),
          new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.4 })
        );
        head.position.y = 2.02;
        head.castShadow = true;
        group.add(head);

        // 髪型・ハチマキ
        const hair = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 14, 14),
          new THREE.MeshStandardMaterial({ color: npc.hairColor || 0x1e293b, roughness: 0.7 })
        );
        hair.position.set(0, 2.12, -0.06);
        group.add(hair);
      } else {
        // 掲示板などのオブジェクト
        const postL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.4, 0.25), new THREE.MeshStandardMaterial({ color: 0x78350f }));
        postL.position.set(-0.9, 1.2, 0);
        const postR = postL.clone();
        postR.position.x = 0.9;
        const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 0.18), new THREE.MeshStandardMaterial({ color: 0x92400e }));
        board.position.set(0, 1.75, 0);
        group.add(postL, postR, board);
      }

      // 足元ガイドリング
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.05, 24),
        new THREE.MeshBasicMaterial({ color: isNearby ? 0xfacc15 : 0x38bdf8, side: THREE.DoubleSide })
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
    group.rotation.y = npc.facing === -1 ? Math.PI : 0;

    const ringMesh = group.getObjectByName('npcRing');
    if (ringMesh) {
      ringMesh.material.color.setHex(isNearby ? 0xfacc15 : 0x38bdf8);
      const s = isNearby ? 1.15 + Math.sin(Date.now() * 0.01) * 0.08 : 1.0;
      ringMesh.scale.set(s, s, 1);
    }

    // 頭上の役割ラベル＆会話吹き出し
    if (RENDERER.ctx) {
      const scr = RENDERER.worldToScreen(npc.x, npc.y - 115, npc.z || 0);
      RENDERER.ctx.textAlign = 'center';
      RENDERER.ctx.font = 'bold 13px sans-serif';
      RENDERER.ctx.strokeStyle = '#000';
      RENDERER.ctx.lineWidth = 3;
      RENDERER.ctx.strokeText(npc.title, scr.x, scr.y);
      RENDERER.ctx.fillStyle = isNearby ? '#fde047' : '#e2e8f0';
      RENDERER.ctx.fillText(npc.title, scr.x, scr.y);

      if (isNearby) {
        const promptText = `[F] ${npc.prompt}`;
        RENDERER.ctx.font = 'bold 14px sans-serif';
        const tw = RENDERER.ctx.measureText(promptText).width + 20;
        RENDERER.ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        RENDERER.ctx.fillRect(scr.x - tw / 2, scr.y - 34, tw, 24);
        RENDERER.ctx.strokeStyle = '#facc15';
        RENDERER.ctx.lineWidth = 1.5;
        RENDERER.ctx.strokeRect(scr.x - tw / 2, scr.y - 34, tw, 24);
        RENDERER.ctx.fillStyle = '#fef08a';
        RENDERER.ctx.fillText(promptText, scr.x, scr.y - 17);
      }
      RENDERER.ctx.textAlign = 'left';
    }
  };
})();