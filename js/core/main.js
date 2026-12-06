/**
 * main.js
 * ゲーム統括コントローラ（画面遷移・3Dメインループ・HUD・マルチロビー・同期制御）
 */
(function () {
  const GAME = window.GAME = {
    state: 'menu', // 'menu' | 'battle' | 'result'
    currentScreen: 'quest',
    activeQuest: null,
    questTimerFrames: 0,
    cartsUsed: 0,
    players: [],
    monsters: [],
    keys: {},
    resultBanner: null,
    netSyncTick: 0
  };

  // アイテム定義＆ポーチ永続管理
  const ITEM_DEFS = [
    { key: 'potion',     slot: 1, code: 'Digit1', name: '回復薬',         max: 10, desc: 'HPを25回復' },
    { key: 'megaPotion', slot: 2, code: 'Digit2', name: '回復薬グレート', max: 10, desc: 'HPを55回復' },
    { key: 'maxPotion',  slot: 3, code: 'Digit3', name: '秘薬',           max: 2,  desc: 'HPを全回復' },
    { key: 'demondrug',  slot: 4, code: 'Digit4', name: '鬼人薬',         max: 10, desc: 'クエスト中 攻撃力+20' },
    { key: 'armorskin',  slot: 5, code: 'Digit5', name: '硬化薬',         max: 10, desc: 'クエスト中 防御力+20' }
  ];

  function ensurePlayerPouch() {
    if (!window.SAVE || !window.SAVE.data) return { potion: 10, megaPotion: 10, maxPotion: 2, demondrug: 10, armorskin: 10 };
    if (!window.SAVE.data.pouch) {
      window.SAVE.data.pouch = {};
      for (const it of ITEM_DEFS) {
        window.SAVE.data.pouch[it.key] = it.max;
      }
      window.SAVE.save();
    } else {
      let changed = false;
      for (const it of ITEM_DEFS) {
        if (typeof window.SAVE.data.pouch[it.key] !== 'number') {
          window.SAVE.data.pouch[it.key] = it.max;
          changed = true;
        }
      }
      if (changed) window.SAVE.save();
    }
    return window.SAVE.data.pouch;
  }

  function registerFallbackSamplesIfEmpty() {
    const DB = window.GAME_DB;
    if (Object.keys(DB.weaponTypes).length === 0) {
      DB.registerWeaponType({
        key: 'longsword',
        label: '太刀 (サンプル)',
        moveSpeed: 4.8,
        controlsHtml: '縦斬り: <span class="key">J</span> ｜ 強斬り: <span class="key">K</span> ｜ 回避: <span class="key">Shift</span> ｜ 移動: <span class="key">WASD</span> ｜ ジャンプ: <span class="key">Space</span>',
        onAction(p, code) {
          if ((code === 'KeyJ' || code === 'KeyZ') && ['idle', 'run', 'jump'].includes(p.state)) {
            p.state = 'slash';
            p.stateTimer = 16;
            p.vx = p.facing * 3.2;
            window.SOUND.playSE('slash');
            return true;
          }
          return false;
        },
        onUpdate(p) {
          if (p.state === 'slash') {
            p.vx *= 0.85;
            p.stateTimer--;
            if (p.stateTimer <= 0) p.state = 'idle';
            return true;
          }
          return false;
        }
      });
      DB.registerWeapon({
        id: 'proto_katana',
        type: 'longsword',
        name: 'プロトタイプ太刀',
        attack: 100,
        element: 'none',
        affinity: 10,
        desc: 'コア動作確認用の基本太刀'
      });
    }

    if (DB.quests.length === 0) {
      DB.registerMonster({
        species: 'training_wyvern',
        name: '演習用ドスジャグラス',
        maxHp: 1200,
        w: 130,
        h: 90,
        d: 75,
        onUpdate(m, ctx) {
          const players = ctx.players || [];
          const targets = [];
          for (const p of players) {
            if (p.hp <= 0) continue;
            targets.push(p);
            const doll = p.custom && p.custom.pup && p.custom.pup.doll;
            if (doll && doll.downTimer <= 0) targets.push(doll);
          }
          if (targets.length === 0) return;

          let target = targets[0];
          let bestDist = Infinity;
          for (const t of targets) {
            const dist = Math.hypot((t.x + t.w / 2) - (m.x + m.w / 2), (t.z || 0) - (m.z || 0));
            if (dist < bestDist) {
              bestDist = dist;
              target = t;
            }
          }

          if (m.state === 'stagger') {
            m.vx *= 0.85;
            m.vz *= 0.85;
            m.stateTimer--;
            if (m.stateTimer <= 0) m.state = 'idle';
            return;
          }
          if (m.state === 'bite_windup') {
            m.vx *= 0.8;
            m.vz *= 0.8;
            m.stateTimer--;
            if (m.stateTimer <= 0) {
              m.state = 'bite_attack';
              m.stateTimer = 16;
              m.vx = m.facing * 7.5;
              m.attackHitbox = {
                swingId: window.COMBAT.nextSwingId(),
                x: m.facing === 1 ? m.x + m.w - 15 : m.x - 75,
                y: m.y,
                z: m.z || 0,
                w: 90,
                h: 85,
                d: 85,
                damage: 28
              };
              window.SOUND.playSE('slash_heavy');
            }
            return;
          }
          if (m.state === 'bite_attack') {
            m.vx *= 0.85;
            m.stateTimer--;
            if (m.stateTimer <= 4) m.attackHitbox = null;
            if (m.stateTimer <= 0) {
              m.attackHitbox = null;
              m.state = 'cooldown';
              m.stateTimer = 55;
            }
            return;
          }
          if (m.state === 'cooldown') {
            m.vx *= 0.8;
            m.vz *= 0.8;
            m.stateTimer--;
            if (m.stateTimer <= 0) m.state = 'idle';
            return;
          }

          const dx = (target.x + target.w / 2) - (m.x + m.w / 2);
          const dz = (target.z || 0) - (m.z || 0);
          m.facing = dx >= 0 ? 1 : -1;

          if (Math.abs(dx) < 120 && Math.abs(dz) < 42) {
            m.state = 'bite_windup';
            m.stateTimer = 28;
          } else {
            m.vx = m.facing * 2.6;
            m.vz = Math.sign(dz) * Math.min(2.2, Math.abs(dz) * 0.1);
            m.state = 'walk';
          }
        }
      });
      DB.registerQuest({
        id: 'q_test_01',
        vol: 0,
        rank: '演習',
        title: '【動作確認】3D土台テスト狩猟',
        tag: '3D CORE ENGINE TEST',
        desc: '3Dフィールドでの移動（WASD）・攻撃・ダメージ計算・サウンドを確認するテストクエストです。',
        targets: [{ species: 'training_wyvern', spawnX: 760, spawnZ: 0 }]
      });
    }
  }

  function updateZennyDisplay() {
    const el = document.getElementById('zenny-amount');
    if (el && window.SAVE && window.SAVE.data) {
      el.textContent = (window.SAVE.data.zenny || 0).toLocaleString();
    }
  }
  window.updateZennyDisplay = updateZennyDisplay;

  function updateRankDisplay() {
    const el = document.getElementById('rank-display');
    if (!el || !window.SAVE || !window.SAVE.data) return;
    const hr = window.SAVE.data.hr || 1;
    const mr = window.SAVE.data.mr || 0;
    if (mr >= 1) {
      el.textContent = `HR ${hr} / MR ${mr}`;
      el.classList.add('mr-unlocked');
    } else {
      el.textContent = `HR ${hr}`;
      el.classList.remove('mr-unlocked');
    }
  }
  window.updateRankDisplay = updateRankDisplay;

  // 狩猟の里（拠点）NPC＆施設定義
  const VILLAGE_NPCS = [
    {
      id: 'receptionist',
      kind: 'human',
      title: '👘 受付嬢アヤナ（クエスト窓口）',
      prompt: 'クエストを受注する',
      x: 315,
      y: 470,
      z: -125,
      facing: 1,
      robeColor: 0xdc2626,
      sashColor: 0xfef08a,
      hairColor: 0x1e1b4b,
      action: 'quest'
    },
    {
      id: 'blacksmith',
      kind: 'human',
      title: '🔨 鍛冶屋ユウチ（加工屋）',
      prompt: '武器・防具を作る／装備する',
      x: 585,
      y: 470,
      z: -125,
      facing: -1,
      robeColor: 0x1e3a8a,
      sashColor: 0xf97316,
      hairColor: 0x475569,
      action: 'equip'
    },
    {
      id: 'itembox',
      kind: 'chest',
      title: '📦 アイテムBOX・素材管理',
      prompt: 'アイテム補充・素材BOXを見る',
      x: 965,
      y: 470,
      z: -135,
      facing: -1,
      action: 'equip_box'
    },
    {
      id: 'multiboard',
      kind: 'board',
      title: '📜 集会所マルチ掲示板',
      prompt: 'マルチプレイロビーへ',
      x: 760,
      y: 470,
      z: -175,
      facing: 1,
      action: 'multi'
    }
  ];

  function enterVillage() {
    GAME.state = 'village';
    GAME.activeQuest = null;
    if (window.COMBAT && window.COMBAT.resetEffects) window.COMBAT.resetEffects();
    if (window.RENDERER && window.RENDERER.cleanupUnusedMeshes) {
      window.RENDERER.cleanupUnusedMeshes(new Set());
    }

    const equipData = window.SAVE.data.equip;
    const prevPlayer = GAME.villagePlayer;
    const pl = window.ENTITY.createPlayer(
      window.NET.localId || 'local',
      window.SAVE.data.hunterName || 'Hunter',
      equipData,
      prevPlayer ? prevPlayer.x : 450,
      prevPlayer ? prevPlayer.z : 20
    );
    GAME.villagePlayer = pl;
    GAME.players = [pl];
    GAME.monsters = [];

    if (window.SOUND && window.SOUND.playBGM) {
      window.SOUND.playBGM('village');
    }
    switchScreen('village');
  }

  function getNearbyVillageNPC() {
    const p = GAME.villagePlayer;
    if (!p) return null;
    let best = null;
    let bestDist = 115;
    for (const npc of VILLAGE_NPCS) {
      const dist = Math.hypot((p.x + p.w / 2) - npc.x, (p.z || 0) - npc.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = npc;
      }
    }
    return best;
  }

  function interactVillageNPC(npc) {
    if (!npc) return;
    window.SOUND.playSE('ui');
    if (npc.action === 'quest') {
      switchScreen('quest');
    } else if (npc.action === 'equip') {
      switchScreen('smith');
    } else if (npc.action === 'equip_box') {
      switchScreen('equip');
      setTimeout(() => {
        const box = document.getElementById('equip-pouch-box');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    } else if (npc.action === 'multi') {
      switchScreen('multi');
    }
  }

  function updateVillage() {
    const p = GAME.villagePlayer;
    if (!p) return;

    // 視点操作キー（H:左 / N:下 / U:上 / I:右）の里でのサポート
    const R = window.RENDERER;
    if (R) {
      if (GAME.keys['KeyH']) { R.camYaw -= 0.045; R.targetYaw = null; }
      if (GAME.keys['KeyI']) { R.camYaw += 0.045; R.targetYaw = null; }
      if (GAME.keys['KeyU']) R.camPitch = Math.max(0.08, R.camPitch - 0.025);
      if (GAME.keys['KeyN']) R.camPitch = Math.min(1.15, R.camPitch + 0.025);
    }

    // カメラが向いている方向を前として W:前 / S:後ろ / A:左 / D:右 で移動
    const speed = 5.2;
    let forward = 0;
    let strafe = 0;
    if (GAME.keys['KeyW']) forward += 1;
    if (GAME.keys['KeyS']) forward -= 1;
    if (GAME.keys['KeyD']) strafe += 1;
    if (GAME.keys['KeyA']) strafe -= 1;

    const camYaw = (R && typeof R.camYaw === 'number') ? R.camYaw : -Math.PI / 2;
    let vx = 0;
    let vz = 0;

    if (forward !== 0 || strafe !== 0) {
      const len = Math.hypot(forward, strafe);
      const fNorm = forward / len;
      const sNorm = strafe / len;

      const fwdX = Math.cos(camYaw);
      const fwdZ = Math.sin(camYaw);
      const rightX = -Math.sin(camYaw);
      const rightZ = Math.cos(camYaw);

      vx = (fwdX * fNorm + rightX * sNorm) * speed;
      vz = (fwdZ * fNorm + rightZ * sNorm) * speed;

      p.yaw = Math.atan2(vz, vx);
      if (Math.abs(vx) > 0.1) p.facing = vx > 0 ? 1 : -1;
    }

    p.vx = vx;
    p.vz = vz;
    p.x = Math.max(120, Math.min(1150, p.x + vx));
    p.z = Math.max(-160, Math.min(210, (p.z || 0) + vz));
    p.state = (vx !== 0 || vz !== 0) ? 'run' : 'idle';

    // ジャンプ動作
    if (GAME.keys['Space'] && p.y >= window.ENTITY.GROUND_Y) {
      p.vy = -10.5;
      window.SOUND.playSE('dodge');
    }
    p.y += (p.vy || 0);
    if (p.y < window.ENTITY.GROUND_Y) {
      p.vy = (p.vy || 0) + window.ENTITY.GRAVITY;
    } else {
      p.y = window.ENTITY.GROUND_Y;
      p.vy = 0;
    }

    window.RENDERER.updateCamera(p, window.ENTITY.WORLD_WIDTH);
  }

  function drawVillage() {
    const R = window.RENDERER;
    const ctx = R.ctx;
    const p = GAME.villagePlayer;
    if (!ctx || !p) return;

    R.beginFrame('village', window.ENTITY.GROUND_Y);

    const activeKeys = new Set();
    const nearby = getNearbyVillageNPC();

    for (const npc of VILLAGE_NPCS) {
      activeKeys.add('village_npc_' + npc.id);
      R.drawVillageNPC(npc, nearby && nearby.id === npc.id);
    }

    activeKeys.add('player_' + p.id);
    R.drawPlayer(p, true);

    if (R.cleanupUnusedMeshes) {
      R.cleanupUnusedMeshes(activeKeys);
    }

    drawProjectedEffects(ctx, R);
    R.endFrame();

    // 狩猟の里 画面上部タイトルバッジ＆操作ヒント
    ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
    ctx.fillRect(18, 16, 330, 56);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(18, 16, 330, 56);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('🏯 狩猟の里・カムラ風拠点', 30, 39);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px sans-serif';
    ctx.fillText('WASDで移動 ／ 受付嬢・鍛冶屋に近づいて [F] で会話', 30, 60);

    if (nearby) {
      ctx.fillStyle = 'rgba(234, 179, 8, 0.92)';
      ctx.fillRect(380, 514, 340, 32);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`▶ [F] または [Enter] で ${nearby.prompt}`, 550, 535);
      ctx.textAlign = 'left';
    }
  }

  function switchScreen(name) {
    GAME.currentScreen = name;
    const is3DView = (name === 'battle' || name === 'village');
    if (!is3DView && GAME.state === 'village') {
      GAME.state = 'menu';
    }
    document.body.classList.toggle('in-battle', name === 'battle');
    document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));

    // 里画面もバトル画面と同じ3Dビューポート（screen-battle）を共有して描画
    const target = document.getElementById(is3DView ? 'screen-battle' : `screen-${name}`);
    if (target) target.classList.add('active');

    // 里画面ではリタイアボタンを隠し、操作ガイドを里用に切り替え
    const abandonBtn = document.getElementById('btn-abandon-quest');
    const guideEl = document.getElementById('weapon-controls-guide');
    if (abandonBtn) abandonBtn.style.display = (name === 'battle') ? 'inline-block' : 'none';
    if (guideEl && name === 'village') {
      guideEl.innerHTML = '里の操作: 移動 <span class="key">WASD</span> ｜ ジャンプ <span class="key">Space</span> ｜ 話しかける <span class="key">F</span> / <span class="key">Enter</span> ｜ 弱点表 <span class="key">F2</span>';
    }

    ['village', 'equip', 'multi'].forEach(nav => {
      const btn = document.getElementById(`btn-nav-${nav}`);
      if (btn) btn.classList.toggle('active', nav === name || ((name === 'quest' || name === 'smith') && nav === 'village'));
    });

    if (name === 'quest') renderQuestBoard();
    if (name === 'equip') renderEquipScreen();
    if (name === 'smith') renderSmithScreen();
    if (name === 'multi') renderMultiLobby();
    if (is3DView) {
      setTimeout(() => {
        if (window.RENDERER && window.RENDERER.resize) window.RENDERER.resize();
      }, 0);
    }
  }

  // クエストボード描画（HR / MR進捗・ランク別受注制限・キークエスト出現制御）
  function renderQuestBoard() {
    const DB = window.GAME_DB;
    const listEl = document.getElementById('quest-list');
    const sumEl = document.getElementById('current-equip-summary');
    const equip = window.SAVE.data.equip;
    const wpn = DB.weapons.find(w => w.id === equip.weaponId);
    const wType = DB.weaponTypes[equip.weaponType];

    const curHr = window.SAVE.data.hr || 1;
    const curMr = window.SAVE.data.mr || 0;
    const promoReady = window.SAVE.isHrPromotionReady();

    // 受注可能な最大☆ランク（MR解放後は☆8以上、それまではHRと同じ☆まで）
    const maxAllowedStar = curMr >= 1 ? (7 + curMr) : curHr;

    const rankLabel = curMr >= 1 ? `HR ${curHr} / MR ${curMr}` : `HR ${curHr}`;
    const devBadge = GAME.devMode
      ? `<span style="margin-left:10px; padding:2px 8px; background:#7c3aed; color:#fff; border-radius:4px; font-size:0.75rem; font-weight:bold;">🛠️ 製作者モードON</span>`
      : '';
    sumEl.innerHTML = `<span style="color:#7dd3fc; font-weight:bold; margin-right:12px;">🎖 ${rankLabel}</span>装備中: [${wType ? wType.label : ''}] ${wpn ? wpn.name : 'なし'}${devBadge}`;

    // 製作者モード用コントロールパネル描画（有効時のみクエストボード上部に表示）
    const questScreen = document.getElementById('screen-quest');
    let devPanel = document.getElementById('dev-mode-panel');
    if (GAME.devMode && questScreen) {
      if (!devPanel) {
        devPanel = document.createElement('div');
        devPanel.id = 'dev-mode-panel';
        devPanel.style.cssText = 'margin:10px 0 14px; padding:12px 14px; background:rgba(88,28,135,0.28); border:1px solid #a855f7; border-radius:8px; display:flex; flex-wrap:wrap; align-items:center; gap:8px; justify-content:space-between;';
        listEl.parentNode.insertBefore(devPanel, listEl);
      }
      devPanel.innerHTML = `
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <strong style="color:#e9d5ff; font-size:0.9rem;">🛠️ 製作者デバッグ操作：</strong>
          <button class="btn small" id="dev-hr-down">HR -1</button>
          <span style="font-weight:bold; color:#fde047; min-width:86px; text-align:center;">HR ${curHr}${curMr >= 1 ? ` / MR ${curMr}` : ''}</span>
          <button class="btn small" id="dev-hr-up">HR +1</button>
          <select id="dev-hr-select" style="background:#12151c; color:#fff; padding:4px 8px; border:1px solid #7e22ce; border-radius:4px;">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(h => {
              const label = h >= 8 ? `HR ${h} (MR ${h - 7} / ☆${h})` : `HR ${h} (☆${h})`;
              return `<option value="${h}" ${curHr === h ? 'selected' : ''}>${label}</option>`;
            }).join('')}
          </select>
          <button class="btn small" id="dev-trigger-promo" style="background:#b91c1c; color:#fff;">🔥 緊急クエ即出現</button>
          <button class="btn small" id="dev-unlock-all" style="background:${GAME.devUnlockAll ? '#15803d' : '#334155'}; color:#fff;">
            ${GAME.devUnlockAll ? '🔓 全☆ランク表示中' : '🔒 通常ランク制限'}
          </button>
        </div>
        <button class="btn small danger" id="dev-exit">製作者モード終了</button>
      `;

      const applyDevHr = (nextHr) => {
        const clamped = Math.max(1, Math.min(10, nextHr));
        window.SAVE.data.hr = clamped;
        window.SAVE.data.mr = clamped >= 8 ? (clamped - 7) : 0;
        window.SAVE.data.hrPoints = 0;
        window.SAVE.data.mrPoints = 0;
        window.SAVE.save();
        updateRankDisplay();
        window.SOUND.playSE('ui');
        renderQuestBoard();
      };

      devPanel.querySelector('#dev-hr-down').addEventListener('click', () => applyDevHr(curHr - 1));
      devPanel.querySelector('#dev-hr-up').addEventListener('click', () => applyDevHr(curHr + 1));
      devPanel.querySelector('#dev-hr-select').addEventListener('change', (e) => applyDevHr(Number(e.target.value)));
      devPanel.querySelector('#dev-trigger-promo').addEventListener('click', () => {
        window.SAVE.data.hrPoints = 99999;
        // すでにクリア済みの同HR昇格クエがあれば再出現できるよう一時解除
        window.SAVE.data.clearedQuests = (window.SAVE.data.clearedQuests || []).filter(id => {
          const qObj = DB.quests.find(item => item.id === id);
          return !(qObj && qObj.isKeyQuest && (qObj.targetHr || (qObj.star || 1) + 1) === curHr + 1);
        });
        window.SAVE.save();
        window.SOUND.playSE('crit');
        renderQuestBoard();
      });
      devPanel.querySelector('#dev-unlock-all').addEventListener('click', () => {
        GAME.devUnlockAll = !GAME.devUnlockAll;
        window.SOUND.playSE('ui');
        renderQuestBoard();
      });
      devPanel.querySelector('#dev-exit').addEventListener('click', () => {
        GAME.devMode = false;
        GAME.devUnlockAll = false;
        // 製作者専用防具（devOnly）を装備中だった場合は自動で解除する
        const eqArmors = window.SAVE.data.equip && window.SAVE.data.equip.armors;
        if (eqArmors) {
          let stripped = false;
          for (const slot of ['head', 'chest', 'arms', 'waist', 'legs', 'charm']) {
            const equippedObj = DB.armors.find(a => a.id === eqArmors[slot]);
            if (equippedObj && equippedObj.devOnly) {
              eqArmors[slot] = '';
              stripped = true;
            }
          }
          if (stripped) window.SAVE.save();
        }
        window.SOUND.playSE('ui');
        renderQuestBoard();
      });
    } else if (devPanel) {
      devPanel.remove();
    }

    listEl.innerHTML = '';

    // 現在のランクで受注可能なクエストのみ抽出（製作者モードの全表示ON時は全クエスト表示）
    const visibleQuests = DB.quests.filter(q => {
      if (GAME.devMode && GAME.devUnlockAll) return true;
      const star = q.star || 1;
      if (q.isKeyQuest) {
        const targetHr = q.targetHr || (star + 1);
        const alreadyCleared = window.SAVE.data.clearedQuests.includes(q.id);
        return !alreadyCleared && curHr === targetHr - 1 && promoReady;
      }
      return star <= maxAllowedStar;
    });

    // キークエストを最上部に表示し、残りは新しい☆ランク順（またはVol順）
    const sorted = visibleQuests.sort((a, b) => {
      if (a.isKeyQuest && !b.isKeyQuest) return -1;
      if (!a.isKeyQuest && b.isKeyQuest) return 1;
      if ((b.star || 1) !== (a.star || 1)) return (b.star || 1) - (a.star || 1);
      return (a.vol || 0) - (b.vol || 0);
    });

    for (const q of sorted) {
      const cleared = window.SAVE.data.clearedQuests.includes(q.id);
      const card = document.createElement('div');
      card.className = q.isKeyQuest ? 'quest-card key-quest' : 'quest-card';
      const rewardStr = (q.rewardZenny || 0).toLocaleString();

      card.innerHTML = `
        <div>
          ${q.isKeyQuest ? `<div class="key-quest-badge">🔥 緊急・HR昇格キークエスト</div>` : ''}
          <div class="quest-title">${q.title} ${cleared ? '✅ CLEAR' : ''}</div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin: 4px 0 6px; gap:6px; flex-wrap:wrap;">
            <span class="quest-vol">${q.rank}</span>
            ${q.isKeyQuest ? `<span style="font-size:0.78rem; font-weight:bold; color:#fca5a5;">⚔️ クリアで HR ${q.targetHr} 昇格！</span>` : ''}
            <span style="font-size:0.82rem; font-weight:bold; color:#fde68a; background:rgba(245,158,11,0.14); border:1px solid rgba(245,158,11,0.4); padding:1px 8px; border-radius:999px;">💰 ${rewardStr} z</span>
          </div>
          <div class="quest-desc">${q.desc}</div>
        </div>
        <button class="btn primary">${q.isKeyQuest ? '🔥 昇格試験に出発' : 'クエスト出発'}</button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        window.SOUND.playSE('ui');
        if (window.NET.mode === 'host') {
          window.NET.postQuest(q.id);
          switchScreen('multi');
          window.COMBAT.addText('マルチロビーにクエストを掲示しました！', 550, 200, '#facc15', 18);
          return;
        } else if (window.NET.mode === 'guest') {
          switchScreen('multi');
          return;
        }
        startQuest(q);
      });
      listEl.appendChild(card);
    }
  }

  // 装備変更画面描画
  function renderEquipScreen() {
    const DB = window.GAME_DB;
    const equip = window.SAVE.data.equip;
    const tabsEl = document.getElementById('weapon-type-tabs');
    const wListEl = document.getElementById('weapon-list');
    const armorEl = document.getElementById('armor-slots');
    const skillEl = document.getElementById('active-skills-box');
    const previewEl = document.getElementById('player-stats-preview');

    tabsEl.innerHTML = '';
    for (const wt of Object.values(DB.weaponTypes)) {
      const btn = document.createElement('button');
      btn.className = `btn small ${equip.weaponType === wt.key ? 'active' : ''}`;
      btn.textContent = wt.label;
      btn.addEventListener('click', () => {
        equip.weaponType = wt.key;
        window.SAVE.ensureValidEquipment();
        window.SAVE.save();
        window.NET.syncLocalProfile();
        window.SOUND.playSE('ui');
        renderEquipScreen();
      });
      tabsEl.appendChild(btn);
    }

    wListEl.innerHTML = '';
    const weapons = DB.weapons.filter(w => w.type === equip.weaponType && window.SAVE.isWeaponOwned(w));
    for (const w of weapons) {
      const row = document.createElement('div');
      row.className = `item-row ${equip.weaponId === w.id ? 'selected' : ''}`;
      const elemInfo = DB.elements[w.element] || DB.elements.none;
      row.innerHTML = `
        <div>
          <strong>${w.name}</strong>
          <div style="font-size:0.8rem;color:#9ca3af;">攻撃 ${w.attack} / <span style="color:${elemInfo.color}">${elemInfo.label}${w.elementValue ? ' ' + w.elementValue : ''}</span> / 会心 ${w.affinity}%</div>
        </div>
        <span>${equip.weaponId === w.id ? '装備中' : '選択'}</span>
      `;
      row.addEventListener('click', () => {
        equip.weaponId = w.id;
        window.SAVE.save();
        window.NET.syncLocalProfile();
        window.SOUND.playSE('ui');
        renderEquipScreen();
      });
      wListEl.appendChild(row);
    }

    // 護石の売値計算（(i)1種Lv1:1000z / (ii)1種Lv2:2500z / (iii)2種1,1:3000z / (iv)2種1,2:4000z / (v)2種2,2:7500z）
    const getCharmSellPrice = (charm) => {
      const lvs = Object.values(charm.skills || {}).sort((a, b) => a - b);
      if (lvs.length === 1) {
        return lvs[0] >= 2 ? 2500 : 1000;
      }
      if (lvs.length >= 2) {
        if (lvs[0] >= 2 && lvs[1] >= 2) return 7500;
        if (lvs[1] >= 2) return 4000;
        return 3000;
      }
      return 1000;
    };

    const allCharms = DB.armors.filter(a => a.slot === 'charm');
    const CHARM_MAX = 100;
    const CHARM_PAGE_SIZE = 10;
    const totalCharmPages = Math.max(1, Math.ceil(allCharms.length / CHARM_PAGE_SIZE));
    if (typeof GAME.charmPage !== 'number' || GAME.charmPage < 0) GAME.charmPage = 0;
    if (GAME.charmPage >= totalCharmPages) GAME.charmPage = totalCharmPages - 1;

    const pageStart = GAME.charmPage * CHARM_PAGE_SIZE;
    const pagedCharms = allCharms.slice(pageStart, pageStart + CHARM_PAGE_SIZE);

    const slotLabels = { head: '頭', chest: '胴', arms: '腕', waist: '腰', legs: '脚', charm: '護石' };
    armorEl.innerHTML = '';
    // スキル詳細モーダル表示（防具スロット横の青いスキルバッジクリック時のみ呼び出し）
    const openSkillDetailModal = (skillKey, armorPieceLv) => {
      const skDef = DB.skills[skillKey];
      if (!skDef) return;

      // 現在の装備一式（頭〜脚＋護石）での合計スキルレベルを算出
      let totalLv = 0;
      for (const s of ['head', 'chest', 'arms', 'waist', 'legs', 'charm']) {
        const piece = DB.armors.find(a => a.id === equip.armors[s]);
        if (piece && piece.skills && piece.skills[skillKey]) {
          totalLv += piece.skills[skillKey];
        }
      }
      const maxLv = skDef.maxLevel || 5;
      const activeLv = Math.min(totalLv, maxLv);

      // desc（例: "説明文。（Lv1:+5 / Lv2:+10 ...）"）から概要とレベル別効果を自動抽出
      const rawDesc = skDef.desc || '';
      const parenMatch = rawDesc.match(/^(.*?)[（(](Lv\s*1[\s\S]*?)[）)]\s*$/);
      const summaryText = parenMatch ? parenMatch[1].trim() : rawDesc;
      const levelEffects = {};
      if (parenMatch) {
        parenMatch[2].split('/').forEach(part => {
          const m = part.trim().match(/^Lv\s*(\d+)\s*[:：]\s*(.+)$/i);
          if (m) levelEffects[Number(m[1])] = m[2].trim();
        });
      }

      let modal = document.getElementById('skill-detail-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'skill-detail-modal';
        modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.78); display:flex; align-items:center; justify-content:center; z-index:9998; padding:16px;';
        modal.addEventListener('click', (ev) => {
          if (ev.target === modal) {
            modal.style.display = 'none';
            window.SOUND.playSE('ui');
          }
        });
        document.body.appendChild(modal);
      }

      // レベルゲージ（■□表示）と各レベル行HTML生成
      let levelsHtml = '';
      for (let lv = 1; lv <= maxLv; lv++) {
        const isCurrent = lv === activeLv;
        const isReached = lv <= activeLv;
        const effText = levelEffects[lv] || (Array.isArray(skDef.levelDescs) ? skDef.levelDescs[lv - 1] : `スキル効果 Lv.${lv}`);
        levelsHtml += `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:8px 12px; border-radius:6px; margin-bottom:6px;
            background:${isCurrent ? 'rgba(234,179,8,0.16)' : isReached ? 'rgba(56,189,248,0.08)' : 'rgba(15,23,42,0.65)'};
            border:1px solid ${isCurrent ? '#eab308' : isReached ? 'rgba(56,189,248,0.35)' : '#1e293b'};">
            <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
              <span style="font-weight:bold; font-size:0.88rem; color:${isCurrent ? '#fde047' : isReached ? '#7dd3fc' : '#64748b'};">Lv.${lv}</span>
              ${isCurrent ? '<span style="font-size:0.7rem; padding:1px 6px; border-radius:3px; background:#ca8a04; color:#fff; font-weight:bold;">発動中</span>' : ''}
            </div>
            <div style="font-size:0.86rem; color:${isCurrent ? '#fef08a' : isReached ? '#e2e8f0' : '#94a3b8'}; text-align:right;">
              ${effText}
            </div>
          </div>
        `;
      }

      const pipsHtml = Array.from({ length: maxLv }, (_, idx) => {
        const filled = idx < activeLv;
        return `<span style="display:inline-block; width:14px; height:8px; border-radius:2px; background:${filled ? '#38bdf8' : '#1e293b'}; border:1px solid ${filled ? '#7dd3fc' : '#334155'};"></span>`;
      }).join('');

      modal.innerHTML = `
        <div style="background:#141923; border:1px solid #38bdf8; border-radius:12px; padding:20px 22px; width:100%; max-width:440px; box-shadow:0 16px 40px rgba(0,0,0,0.7);">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px; border-bottom:1px solid #263144; padding-bottom:12px; margin-bottom:12px;">
            <div>
              <div style="font-size:0.74rem; color:#38bdf8; letter-spacing:0.06em; font-weight:bold;">SKILL DETAIL / スキル詳細</div>
              <div style="font-size:1.2rem; font-weight:bold; color:#f8fafc; margin-top:2px;">${skDef.name}</div>
              <div style="display:flex; align-items:center; gap:4px; margin-top:6px;">
                ${pipsHtml}
                <span style="margin-left:6px; font-size:0.82rem; color:#fde047; font-weight:bold;">現在 Lv.${activeLv} / 最大 Lv.${maxLv}</span>
                <span style="font-size:0.75rem; color:#94a3b8;">（この部位: +${armorPieceLv}）</span>
              </div>
            </div>
            <button id="skill-detail-close" class="btn small" style="padding:4px 10px;">✕</button>
          </div>
          <div style="font-size:0.85rem; color:#cbd5e1; line-height:1.5; margin-bottom:14px; background:rgba(15,23,42,0.6); padding:9px 12px; border-radius:6px; border-left:3px solid #38bdf8;">
            ${summaryText}
          </div>
          <div style="font-size:0.78rem; color:#94a3b8; font-weight:bold; margin-bottom:6px;">レベル別効果一覧</div>
          <div>${levelsHtml}</div>
        </div>
      `;

      modal.querySelector('#skill-detail-close').addEventListener('click', () => {
        modal.style.display = 'none';
        window.SOUND.playSE('ui');
      });
      modal.style.display = 'flex';
      window.SOUND.playSE('ui');
    };

    for (const [slotKey, slotName] of Object.entries(slotLabels)) {
      const isCharm = slotKey === 'charm';
      // 護石プルダウンは現在のページ（10個単位）＋装備中護石を表示（devOnly防具は製作者モードON時のみ表示）
      let candidates = isCharm
        ? [...pagedCharms]
        : DB.armors.filter(a => a.slot === slotKey && (!a.devOnly || GAME.devMode) && window.SAVE.isArmorOwned(a));
      if (isCharm && equip.armors.charm) {
        const equippedObj = allCharms.find(c => c.id === equip.armors.charm);
        if (equippedObj && !candidates.some(c => c.id === equippedObj.id)) {
          candidates.unshift(equippedObj);
        }
      }

      const row = document.createElement('div');
      row.className = isCharm ? 'item-row charm-row' : 'item-row';
      row.style.gap = '10px';

      // 現在装備中の防具からクリック可能な発動スキルバッジを生成（頭〜脚のみ）
      const equippedArmor = DB.armors.find(a => a.id === equip.armors[slotKey]);
      const equippedSkills = equippedArmor ? Object.entries(equippedArmor.skills || {}) : [];
      const equippedSkillHtml = equippedSkills.length > 0
        ? equippedSkills
            .map(([k, lv]) => `<button type="button" class="armor-slot-skill-badge" data-skill-key="${k}" data-skill-lv="${lv}" title="クリックでスキル効果を確認" style="cursor:pointer; display:inline-flex; align-items:center; gap:4px; padding:2px 9px; border-radius:4px; background:rgba(56,189,248,0.16); border:1px solid rgba(56,189,248,0.5); color:#7dd3fc; font-size:0.78rem; font-weight:bold; transition:all 0.15s;">${DB.skills[k] ? DB.skills[k].name : k} Lv.${lv} <span style="font-size:0.68rem; opacity:0.8;">ⓘ</span></button>`)
            .join(' ')
        : `<span style="font-size:0.78rem; color:#64748b;">スキルなし</span>`;

      const select = document.createElement('select');
      if (isCharm) {
        select.className = 'charm-select';
      } else {
        select.style.cssText = 'background:#12151c;color:#fff;padding:4px 8px;border:1px solid #3f4b63;border-radius:4px;flex-shrink:0;';
      }
      select.innerHTML = `<option value="">-- 装備なし --</option>` +
        candidates.map(a => {
          const skText = Object.entries(a.skills || {})
            .map(([k, lv]) => `${DB.skills[k] ? DB.skills[k].name : k}Lv.${lv}`)
            .join(' / ');
          const label = isCharm
            ? `${a.name}${skText ? ` (${skText})` : ''}`
            : `${a.name} (防+${a.defense})`;
          return `<option value="${a.id}" ${equip.armors[slotKey] === a.id ? 'selected' : ''}>${label}</option>`;
        }).join('');
      select.addEventListener('change', () => {
        equip.armors[slotKey] = select.value;
        window.SAVE.save();
        window.NET.syncLocalProfile();
        window.SOUND.playSE('ui');
        renderEquipScreen();
      });

      if (isCharm) {
        row.innerHTML = `<span class="charm-label"><span class="charm-gem"></span>護石 (${allCharms.length}/${CHARM_MAX})</span>`;
      } else {
        row.innerHTML = `
          <div style="display:flex; align-items:center; gap:12px; flex:1; min-width:0; flex-wrap:wrap;">
            <span style="min-width:56px; font-weight:bold;">${slotName}防具</span>
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">${equippedSkillHtml}</div>
          </div>
        `;
        row.querySelectorAll('.armor-slot-skill-badge').forEach(btn => {
          btn.addEventListener('mouseenter', () => {
            btn.style.background = 'rgba(56,189,248,0.32)';
            btn.style.borderColor = '#38bdf8';
            btn.style.color = '#ffffff';
          });
          btn.addEventListener('mouseleave', () => {
            btn.style.background = 'rgba(56,189,248,0.16)';
            btn.style.borderColor = 'rgba(56,189,248,0.5)';
            btn.style.color = '#7dd3fc';
          });
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            openSkillDetailModal(btn.dataset.skillKey, Number(btn.dataset.skillLv || 1));
          });
        });
      }
      row.appendChild(select);
      armorEl.appendChild(row);
    }

    // 護石10個単位ページ切り替え＆整理（売却）ボックス
    const charmBoxPanel = document.createElement('div');
    charmBoxPanel.className = 'charm-box-panel';
    charmBoxPanel.innerHTML = `
      <div class="charm-page-bar">
        <button id="btn-charm-prev" class="btn small" ${GAME.charmPage <= 0 ? 'disabled' : ''}>◀ 前へ</button>
        <span style="font-weight:bold; color:#fde68a;">護石ボックス Page ${GAME.charmPage + 1} / ${totalCharmPages}（所持: ${allCharms.length}/${CHARM_MAX}）</span>
        <button id="btn-charm-next" class="btn small" ${GAME.charmPage >= totalCharmPages - 1 ? 'disabled' : ''}>次へ ▶</button>
      </div>
      <div class="charm-manage-list" id="charm-manage-list"></div>
    `;
    armorEl.appendChild(charmBoxPanel);

    charmBoxPanel.querySelector('#btn-charm-prev').addEventListener('click', () => {
      if (GAME.charmPage > 0) {
        GAME.charmPage--;
        window.SOUND.playSE('ui');
        renderEquipScreen();
      }
    });
    charmBoxPanel.querySelector('#btn-charm-next').addEventListener('click', () => {
      if (GAME.charmPage < totalCharmPages - 1) {
        GAME.charmPage++;
        window.SOUND.playSE('ui');
        renderEquipScreen();
      }
    });

    const manageListEl = charmBoxPanel.querySelector('#charm-manage-list');
    pagedCharms.forEach((c, idx) => {
      const num = pageStart + idx + 1;
      const isEquipped = equip.armors.charm === c.id;
      const isInitial = c.id === 'charm_life_01';
      const isGold = c.charmColor === 'gold';
      const badge = isInitial ? '💎' : (isGold ? '🟡' : '🟢');
      const skText = Object.entries(c.skills || {})
        .map(([k, lv]) => `${DB.skills[k] ? DB.skills[k].name : k}Lv.${lv}`)
        .join(' / ');
      const sellPrice = getCharmSellPrice(c);

      const mRow = document.createElement('div');
      mRow.className = `charm-manage-row ${isEquipped ? 'equipped' : ''}`;
      mRow.innerHTML = `
        <div style="min-width:0; flex:1;">
          <div style="font-weight:bold; color:${isGold ? '#fde68a' : '#6ee7b7'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            #${num} ${badge} ${c.name}
          </div>
          <div style="font-size:0.74rem; color:#cbd5e1;">${skText}</div>
        </div>
        <div style="display:flex; gap:4px; flex-shrink:0;">
          <button class="btn small" data-act="equip" ${isEquipped ? 'disabled' : ''}>${isEquipped ? '装備中' : '装備'}</button>
          ${isInitial
            ? `<span style="font-size:0.72rem; color:#94a3b8; padding:4px 6px;">初期配布</span>`
            : `<button class="btn small danger" data-act="sell">売却 +${sellPrice.toLocaleString()}z</button>`
          }
        </div>
      `;

      mRow.querySelector('[data-act="equip"]').addEventListener('click', () => {
        equip.armors.charm = c.id;
        window.SAVE.save();
        window.NET.syncLocalProfile();
        window.SOUND.playSE('ui');
        renderEquipScreen();
      });

      const sellBtn = mRow.querySelector('[data-act="sell"]');
      if (sellBtn) {
        sellBtn.addEventListener('click', () => {
          if (window.SAVE.deleteCraftedCharm(c.id)) {
            window.SAVE.addZenny(sellPrice);
            updateZennyDisplay();
            window.NET.syncLocalProfile();
            window.SOUND.playSE('ui');
            GAME.charmGachaWarning = '';
            renderEquipScreen();
          }
        });
      }

      manageListEl.appendChild(mRow);
    });

    const stats = window.ENTITY.computePlayerStats(equip);
    const wpn = DB.weapons.find(w => w.id === equip.weaponId);
    previewEl.textContent = `HP: ${stats.maxHp} ｜ スタミナ: ${stats.maxStamina} ｜ 攻撃力: ${(wpn ? wpn.attack : 0) + stats.attackBonus} ｜ 防御力: ${stats.defense}`;

    const skillEntries = Object.entries(stats.skillLevels);
    skillEl.innerHTML = skillEntries.length === 0
      ? '発動スキル: なし'
      : '発動スキル: ' + skillEntries.map(([k, lv]) => `${DB.skills[k] ? DB.skills[k].name : k} Lv.${lv}`).join(' / ');

    // --- 🔮 護石錬金ガチャUI（1回 10,000z / 10回 100,000z / 上限100個） ---
    const armorBox = armorEl.parentElement;
    if (armorBox) {
      let gachaBox = document.getElementById('charm-gacha-box');
      if (!gachaBox) {
        gachaBox = document.createElement('div');
        gachaBox.id = 'charm-gacha-box';
        gachaBox.className = 'charm-gacha-box';
        armorBox.appendChild(gachaBox);
      }

      const currentZenny = window.SAVE.data.zenny || 0;
      const canSingle = currentZenny >= 10000;
      const canMulti = currentZenny >= 100000;

      gachaBox.innerHTML = `
        <div class="charm-gacha-header">
          <div>
            <strong style="color:#fde68a; font-size:0.92rem;">🔮 護石錬金ガチャ（所持 ${allCharms.length}/${CHARM_MAX}）</strong>
            <div style="font-size:0.76rem; color:#94a3b8;">全スキルからランダム1〜2種（各Lv1〜2）が発現！</div>
          </div>
          <div class="charm-gacha-btns">
            <button id="btn-gacha-1" class="btn small gacha-single" ${canSingle ? '' : 'disabled'}>1回引く (10,000z)</button>
            <button id="btn-gacha-10" class="btn small gacha-multi" ${canMulti ? '' : 'disabled'}>10回引く (100,000z)</button>
          </div>
        </div>
        ${GAME.charmGachaWarning ? `<div class="gacha-warning-msg">⚠️ ${GAME.charmGachaWarning}</div>` : ''}
        <div id="charm-gacha-results"></div>
      `;

      const renderGachaResults = (list) => {
        const resEl = gachaBox.querySelector('#charm-gacha-results');
        if (!resEl || !list || list.length === 0) return;
        resEl.innerHTML = `
          <div style="font-size:0.78rem; color:#a7f3d0; font-weight:bold; margin-top:6px;">✨ 錬金結果</div>
          <div class="gacha-result-list">
            ${list.map(c => {
              const isGold = c.charmColor === 'gold';
              const badge = isGold ? '🟡' : '🟢';
              const skText = Object.entries(c.skills || {})
                .map(([k, lv]) => `${DB.skills[k] ? DB.skills[k].name : k} Lv.${lv}`)
                .join(' / ');
              return `
                <div class="gacha-result-item ${isGold ? 'gold' : 'emerald'}">
                  <span style="font-weight:bold; color:${isGold ? '#fde68a' : '#6ee7b7'};">${badge} ${c.name}</span>
                  <span style="color:#e2e8f0; font-weight:bold;">${skText}</span>
                </div>
              `;
            }).join('')}
          </div>
        `;
      };

      if (GAME.lastCharmGachaResults) {
        renderGachaResults(GAME.lastCharmGachaResults);
      }

      const executeCharmGacha = (count, cost) => {
        const currentTotal = DB.armors.filter(a => a.slot === 'charm').length;
        // 所持上限100チェック（100個以上、または今回の回数で100個を超える場合）
        if (currentTotal >= CHARM_MAX || currentTotal + count > CHARM_MAX) {
          GAME.charmGachaWarning = '空きがたりません。整理しましょう。';
          window.SOUND.playSE('hurt');
          renderEquipScreen();
          return;
        }

        const skillKeys = Object.keys(DB.skills || {});
        if (skillKeys.length === 0) return;
        if (!window.SAVE.spendZenny(cost)) return;

        GAME.charmGachaWarning = '';
        updateZennyDisplay();
        const results = [];

        for (let i = 0; i < count; i++) {
          const isGold = Math.random() < 0.5;
          const charmColor = isGold ? 'gold' : 'emerald';
          const numSkills = (skillKeys.length >= 2 && Math.random() < 0.5) ? 2 : 1;

          const pool = [...skillKeys];
          const pickedSkills = {};
          for (let s = 0; s < numSkills; s++) {
            const pickIdx = Math.floor(Math.random() * pool.length);
            const skKey = pool.splice(pickIdx, 1)[0];
            const lv = Math.random() < 0.5 ? 1 : 2;
            pickedSkills[skKey] = lv;
          }

          const skNames = Object.keys(pickedSkills)
            .map(k => DB.skills[k] ? DB.skills[k].name : k)
            .join('・');
          const prefix = isGold ? '黄金の護石' : '翠玉の護石';
          const charmObj = {
            id: `charm_gacha_${Date.now()}_${Math.floor(Math.random() * 100000)}_${i}`,
            slot: 'charm',
            name: `${prefix}【${skNames}】`,
            defense: 0,
            charmColor,
            skills: pickedSkills
          };

          DB.registerArmor(charmObj);
          window.SAVE.data.craftedCharms.push(charmObj);
          results.push(charmObj);
        }

        window.SAVE.save();
        GAME.lastCharmGachaResults = results;
        // 新しく引いた護石がある最後のページへ自動移動
        const newTotal = DB.armors.filter(a => a.slot === 'charm').length;
        GAME.charmPage = Math.max(0, Math.ceil(newTotal / CHARM_PAGE_SIZE) - 1);
        window.SOUND.playSE(count >= 10 ? 'clear' : 'crit');
        renderEquipScreen();
      };

      const btn1 = gachaBox.querySelector('#btn-gacha-1');
      const btn10 = gachaBox.querySelector('#btn-gacha-10');
      if (btn1) btn1.addEventListener('click', () => executeCharmGacha(1, 10000));
      if (btn10) btn10.addEventListener('click', () => executeCharmGacha(10, 100000));
    }

    // --- 持ち物ポーチ＆無限アイテムボックス補充UI ---
    const pouch = ensurePlayerPouch();
    const equipScreen = document.getElementById('screen-equip');
    if (equipScreen) {
      let pouchBox = document.getElementById('equip-pouch-box');
      if (!pouchBox) {
        pouchBox = document.createElement('div');
        pouchBox.id = 'equip-pouch-box';
        pouchBox.style.cssText = 'margin-top:16px;padding:14px;background:#161b26;border:1px solid #334155;border-radius:8px;';
        equipScreen.appendChild(pouchBox);
      }

      pouchBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <strong style="color:#facc15;font-size:1rem;">🎒 アイテムポーチ（アイテムボックス補充）</strong>
            <div style="font-size:0.8rem;color:#94a3b8;">※クエストで消費したアイテムは自動補充されません。出発前に補充してください。</div>
          </div>
          <button id="btn-refill-all-pouch" class="btn primary small">✨ すべてMAX補充</button>
        </div>
        <div id="pouch-items-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px;"></div>
      `;

      const grid = pouchBox.querySelector('#pouch-items-grid');
      for (const it of ITEM_DEFS) {
        const cur = pouch[it.key] || 0;
        const isFull = cur >= it.max;
        const card = document.createElement('div');
        card.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#0f131a;border:1px solid #293245;border-radius:6px;';
        card.innerHTML = `
          <div>
            <div style="font-weight:bold;color:#f8fafc;">[${it.slot}] ${it.name} <span style="color:${cur === 0 ? '#ef4444' : (isFull ? '#4ade80' : '#facc15')};">(${cur}/${it.max})</span></div>
            <div style="font-size:0.76rem;color:#94a3b8;">${it.desc}</div>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="btn small" data-act="one" ${isFull ? 'disabled' : ''}>+1</button>
            <button class="btn small" data-act="max" ${isFull ? 'disabled' : ''}>MAX</button>
            <button class="btn small" data-act="zero" ${cur === 0 ? 'disabled' : ''}>0</button>
          </div>
        `;
        card.querySelector('[data-act="one"]').addEventListener('click', () => {
          pouch[it.key] = Math.min(it.max, (pouch[it.key] || 0) + 1);
          window.SAVE.save();
          window.SOUND.playSE('ui');
          renderEquipScreen();
        });
        card.querySelector('[data-act="max"]').addEventListener('click', () => {
          pouch[it.key] = it.max;
          window.SAVE.save();
          window.SOUND.playSE('ui');
          renderEquipScreen();
        });
        card.querySelector('[data-act="zero"]').addEventListener('click', () => {
          pouch[it.key] = 0;
          window.SAVE.save();
          window.SOUND.playSE('ui');
          renderEquipScreen();
        });
        grid.appendChild(card);
      }

      pouchBox.querySelector('#btn-refill-all-pouch').addEventListener('click', () => {
        for (const it of ITEM_DEFS) {
          pouch[it.key] = it.max;
        }
        window.SAVE.save();
        window.SOUND.playSE('clear');
        renderEquipScreen();
      });

      // --- 📦 モンスター素材BOX一覧 ---
      let matBox = document.getElementById('equip-material-box');
      if (!matBox) {
        matBox = document.createElement('div');
        matBox.id = 'equip-material-box';
        matBox.style.cssText = 'margin-top:16px;padding:14px;background:#161b26;border:1px solid #334155;border-radius:8px;';
        equipScreen.appendChild(matBox);
      }

      const ownedEntries = Object.entries(window.SAVE.data.materials || {}).filter(([, cnt]) => cnt > 0);
      const devBtnHtml = GAME.devMode
        ? `<button id="btn-dev-add-materials" class="btn small" style="background:#7c3aed;color:#fff;">🛠️ 全モンスター素材+10</button>`
        : '';

      matBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
          <div>
            <strong style="color:#38bdf8;font-size:1rem;">📦 モンスター素材BOX（所持種類: ${ownedEntries.length}種）</strong>
            <div style="font-size:0.8rem;color:#94a3b8;">クエストクリア報酬で獲得した素材（皮 57% / 鱗 40% / 宝玉 3%）</div>
          </div>
          ${devBtnHtml}
        </div>
        <div id="material-items-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;">
          ${ownedEntries.length === 0
            ? `<div style="color:#64748b;font-size:0.85rem;padding:6px 0;">まだ素材を所持していません。クエストをクリアして素材を集めましょう！</div>`
            : ownedEntries.map(([matId, cnt]) => {
                const info = window.SAVE.getMaterialInfo(matId);
                const isGem = info.rarity === 'rare';
                const isScale = info.rarity === 'uncommon';
                const badge = isGem ? '💎' : (isScale ? '💠' : '皮革');
                const borderCol = isGem ? '#eab308' : (isScale ? '#38bdf8' : '#293245');
                const textCol = isGem ? '#fde047' : (isScale ? '#7dd3fc' : '#f8fafc');
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:#0f131a;border:1px solid ${borderCol};border-radius:6px;">
                    <span style="font-weight:bold;color:${textCol};font-size:0.88rem;">${isGem ? '💎 ' : ''}${info.name}</span>
                    <span style="font-weight:bold;color:#e2e8f0;font-size:0.9rem;">× ${cnt}</span>
                  </div>
                `;
              }).join('')
          }
        </div>
      `;

      const devAddBtn = matBox.querySelector('#btn-dev-add-materials');
      if (devAddBtn) {
        devAddBtn.addEventListener('click', () => {
          for (const sp of Object.keys(DB.monsters || {})) {
            const defs = window.SAVE.getMonsterMaterialDefs(sp);
            if (!defs) continue;
            window.SAVE.addMaterial(defs.hide.id, 10);
            window.SAVE.addMaterial(defs.scale.id, 10);
            window.SAVE.addMaterial(defs.gem.id, 10);
          }
          window.SOUND.playSE('clear');
          renderEquipScreen();
        });
      }
    }
  }

  // 鍛冶屋ユウチ専用：加工屋（武器・防具生産）画面描画
  function renderSmithScreen() {
    const DB = window.GAME_DB;
    const listEl = document.getElementById('smith-craft-list');
    const subFiltersEl = document.getElementById('smith-sub-filters');
    const summaryEl = document.getElementById('smith-zenny-summary');
    const tabWpn = document.getElementById('btn-smith-tab-weapon');
    const tabArm = document.getElementById('btn-smith-tab-armor');
    if (!listEl || !subFiltersEl) return;

    if (!GAME.smithTab) GAME.smithTab = 'weapon';
    if (!GAME.smithWpnFilter) GAME.smithWpnFilter = 'all';
    if (!GAME.smithArmFilter) GAME.smithArmFilter = 'all';

    tabWpn.classList.toggle('active', GAME.smithTab === 'weapon');
    tabArm.classList.toggle('active', GAME.smithTab === 'armor');

    const curZenny = window.SAVE.data.zenny || 0;
    if (summaryEl) {
      summaryEl.innerHTML = `所持ゼニー: <strong style="color:#fde68a;">${curZenny.toLocaleString()} z</strong>`;
    }

    // サブフィルター描画
    subFiltersEl.innerHTML = '';
    if (GAME.smithTab === 'weapon') {
      const filters = [{ key: 'all', label: '全武器種' }, ...Object.values(DB.weaponTypes).map(wt => ({ key: wt.key, label: wt.label }))];
      for (const f of filters) {
        const b = document.createElement('button');
        b.className = `btn small ${GAME.smithWpnFilter === f.key ? 'active' : ''}`;
        b.textContent = f.label;
        b.addEventListener('click', () => {
          GAME.smithWpnFilter = f.key;
          window.SOUND.playSE('ui');
          renderSmithScreen();
        });
        subFiltersEl.appendChild(b);
      }
    } else {
      const slotFilters = [
        { key: 'all', label: '全部位' },
        { key: 'head', label: '頭防具' },
        { key: 'chest', label: '胴防具' },
        { key: 'arms', label: '腕防具' },
        { key: 'waist', label: '腰防具' },
        { key: 'legs', label: '脚防具' }
      ];
      for (const f of slotFilters) {
        const b = document.createElement('button');
        b.className = `btn small ${GAME.smithArmFilter === f.key ? 'active' : ''}`;
        b.textContent = f.label;
        b.addEventListener('click', () => {
          GAME.smithArmFilter = f.key;
          window.SOUND.playSE('ui');
          renderSmithScreen();
        });
        subFiltersEl.appendChild(b);
      }
    }

    // 必要素材バッジHTML生成ヘルパー（スリム版）
    const buildReqHtml = (craft) => {
      const costZ = craft.zenny || 0;
      const enoughZ = curZenny >= costZ;
      const matEntries = Object.entries(craft.materials || {});
      const matRows = matEntries.map(([matId, need]) => {
        const info = window.SAVE.getMaterialInfo(matId);
        const have = window.SAVE.getMaterialCount(matId);
        const ok = have >= need;
        return `
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.74rem; padding:2px 6px; border-radius:4px; background:rgba(15,23,42,0.75); border:1px solid ${ok ? 'rgba(74,222,128,0.35)' : 'rgba(248,113,113,0.35)'};">
            <span style="color:${info.rarity === 'rare' ? '#fde047' : '#e2e8f0'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${info.rarity === 'rare' ? '💎' : ''}${info.name}</span>
            <span style="font-weight:bold; color:${ok ? '#4ade80' : '#f87171'}; margin-left:4px; white-space:nowrap;">${have}/${need}</span>
          </div>
        `;
      }).join('');

      return `
        <div style="margin-top:6px; padding-top:6px; border-top:1px solid #293245; display:flex; flex-direction:column; gap:3px;">
          <div style="display:flex; justify-content:space-between; font-size:0.75rem;">
            <span style="color:#94a3b8;">費用</span>
            <span style="font-weight:bold; color:${enoughZ ? '#fde68a' : '#f87171'};">${costZ.toLocaleString()} z</span>
          </div>
          ${matRows}
        </div>
      `;
    };

    listEl.innerHTML = '';

    if (GAME.smithTab === 'weapon') {
      const craftables = DB.weapons.filter(w => w.craft && (GAME.smithWpnFilter === 'all' || w.type === GAME.smithWpnFilter));
      if (craftables.length === 0) {
        listEl.innerHTML = `<div style="color:#94a3b8; padding:12px; grid-column:1/-1;">現在このカテゴリの生産可能武器はありません。新しい武器レシピを追加するとここに表示されます！</div>`;
        return;
      }

      for (const w of craftables) {
        const owned = window.SAVE.isWeaponOwned(w);
        const canCraft = !owned && curZenny >= (w.craft.zenny || 0) && window.SAVE.hasMaterials(w.craft.materials);
        const wType = DB.weaponTypes[w.type];
        const elemInfo = DB.elements[w.element] || DB.elements.none;

        const card = document.createElement('div');
        card.className = 'quest-card';
        card.style.padding = '10px 11px';
        card.style.gap = '6px';
        card.style.borderColor = owned ? '#22c55e' : (canCraft ? '#f59e0b' : '#334155');
        card.innerHTML = `
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
              <span class="quest-vol" style="font-size:0.72rem;">${wType ? wType.label : w.type}</span>
              ${owned ? `<span style="font-size:0.7rem; font-weight:bold; color:#4ade80;">✅ 済</span>` : ''}
            </div>
            <div class="quest-title" style="margin-top:2px; font-size:0.95rem;">${w.name}</div>
            <div style="font-size:0.76rem; color:#cbd5e1; margin-top:3px; line-height:1.35;">
              攻<strong>${w.attack}</strong> / <span style="color:${elemInfo.color}; font-weight:bold;">${elemInfo.label}${w.elementValue ? w.elementValue : ''}</span> / 会${w.affinity || 0}%
            </div>
            ${buildReqHtml(w.craft)}
          </div>
          <div style="margin-top:6px; display:flex;">
            ${owned
              ? `<button class="btn small" data-act="equip-now" style="flex:1; padding:5px 6px; font-size:0.76rem; border-color:#38bdf8; color:#7dd3fc;">⚔️ 装備する</button>`
              : `<button class="btn primary" data-act="craft" style="flex:1; padding:5px 6px; font-size:0.76rem;" ${canCraft ? '' : 'disabled'}>${canCraft ? '🔨 生産する' : '素材・費用不足'}</button>`
            }
          </div>
        `;

        const craftBtn = card.querySelector('[data-act="craft"]');
        if (craftBtn) {
          craftBtn.addEventListener('click', () => {
            if (window.SAVE.craftWeapon(w)) {
              updateZennyDisplay();
              window.SOUND.playSE('clear');
              renderSmithScreen();
            }
          });
        }
        const eqBtn = card.querySelector('[data-act="equip-now"]');
        if (eqBtn) {
          eqBtn.addEventListener('click', () => {
            window.SAVE.data.equip.weaponType = w.type;
            window.SAVE.data.equip.weaponId = w.id;
            window.SAVE.save();
            window.NET.syncLocalProfile();
            window.SOUND.playSE('ui');
            renderSmithScreen();
          });
        }
        listEl.appendChild(card);
      }
    } else {
      const slotNames = { head: '頭防具', chest: '胴防具', arms: '腕防具', waist: '腰防具', legs: '脚防具' };
      const craftables = DB.armors.filter(a => a.craft && a.slot !== 'charm' && (!a.devOnly || GAME.devMode) && (GAME.smithArmFilter === 'all' || a.slot === GAME.smithArmFilter));
      if (craftables.length === 0) {
        listEl.innerHTML = `<div style="color:#94a3b8; padding:12px; grid-column:1/-1;">現在この部位の生産可能防具はありません。新しい防具レシピを追加するとここに表示されます！</div>`;
        return;
      }

      for (const a of craftables) {
        const owned = window.SAVE.isArmorOwned(a);
        const canCraft = !owned && curZenny >= (a.craft.zenny || 0) && window.SAVE.hasMaterials(a.craft.materials);
        const skText = Object.entries(a.skills || {})
          .map(([k, lv]) => `${DB.skills[k] ? DB.skills[k].name : k} Lv.${lv}`)
          .join(' / ') || 'スキルなし';

        const card = document.createElement('div');
        card.className = 'quest-card';
        card.style.padding = '10px 11px';
        card.style.gap = '6px';
        card.style.borderColor = owned ? '#22c55e' : (canCraft ? '#f59e0b' : '#334155');
        card.innerHTML = `
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
              <span class="quest-vol" style="font-size:0.72rem;">${slotNames[a.slot] || a.slot}</span>
              ${owned ? `<span style="font-size:0.7rem; font-weight:bold; color:#4ade80;">✅ 済</span>` : ''}
            </div>
            <div class="quest-title" style="margin-top:2px; font-size:0.95rem;">${a.name}</div>
            <div style="font-size:0.76rem; color:#cbd5e1; margin-top:3px; line-height:1.35;">
              防御 <strong>+${a.defense}</strong><br><span style="color:#7dd3fc; font-weight:bold;">${skText}</span>
            </div>
            ${buildReqHtml(a.craft)}
          </div>
          <div style="margin-top:6px; display:flex;">
            ${owned
              ? `<button class="btn small" data-act="equip-now" style="flex:1; padding:5px 6px; font-size:0.76rem; border-color:#38bdf8; color:#7dd3fc;">🛡️ 装備する</button>`
              : `<button class="btn primary" data-act="craft" style="flex:1; padding:5px 6px; font-size:0.76rem;" ${canCraft ? '' : 'disabled'}>${canCraft ? '🔨 生産する' : '素材・費用不足'}</button>`
            }
          </div>
        `;

        const craftBtn = card.querySelector('[data-act="craft"]');
        if (craftBtn) {
          craftBtn.addEventListener('click', () => {
            if (window.SAVE.craftArmor(a)) {
              updateZennyDisplay();
              window.SOUND.playSE('clear');
              renderSmithScreen();
            }
          });
        }
        const eqBtn = card.querySelector('[data-act="equip-now"]');
        if (eqBtn) {
          eqBtn.addEventListener('click', () => {
            window.SAVE.data.equip.armors[a.slot] = a.id;
            window.SAVE.save();
            window.NET.syncLocalProfile();
            window.SOUND.playSE('ui');
            renderSmithScreen();
          });
        }
        listEl.appendChild(card);
      }
    }
  }

  // マルチロビー描画
  function renderMultiLobby() {
    const DB = window.GAME_DB;
    const infoEl = document.getElementById('room-info-box');
    const partyEl = document.getElementById('party-list');
    const netBadge = document.getElementById('net-status');
    const questPanel = document.getElementById('lobby-quest-panel');
    const hostControls = document.getElementById('host-quest-controls');
    const selectQuest = document.getElementById('select-lobby-quest');
    const postedDisplay = document.getElementById('posted-quest-display');
    const btnReady = document.getElementById('btn-toggle-ready');
    const btnDepart = document.getElementById('btn-multi-depart');
    const hintEl = document.getElementById('lobby-status-hint');

    if (window.NET.mode === 'solo') {
      infoEl.textContent = window.NET.statusMessage || '現在はソロモードです。';
      netBadge.textContent = 'OFFLINE (1P)';
      questPanel.style.display = 'none';
    } else {
      infoEl.textContent = window.NET.statusMessage || `ルームID: 【 ${window.NET.roomId} 】 (${window.NET.mode.toUpperCase()})`;
      netBadge.textContent = `ONLINE (${window.NET.peers.length}/4P)`;
      questPanel.style.display = 'block';

      // HOST用クエスト選択肢を更新
      if (window.NET.mode === 'host') {
        hostControls.style.display = 'flex';
        const sortedQuests = [...DB.quests].sort((a, b) => a.vol - b.vol);
        selectQuest.innerHTML = sortedQuests.map(q =>
          `<option value="${q.id}" ${window.NET.postedQuestId === q.id ? 'selected' : ''}>[Vol.${q.vol} ${q.rank}] ${q.title}</option>`
        ).join('');
      } else {
        hostControls.style.display = 'none';
      }

      // 掲示中クエストの表示
      const postedQ = DB.quests.find(q => q.id === window.NET.postedQuestId);
      if (postedQ) {
        postedDisplay.innerHTML = `
          <div style="color:#facc15;font-size:0.8rem;">Vol.${postedQ.vol} ｜ ${postedQ.rank}</div>
          <div style="font-size:1.05rem;font-weight:bold;color:#fff;margin:2px 0;">${postedQ.title}</div>
          <div style="font-size:0.85rem;color:#94a3b8;">${postedQ.desc}</div>
        `;
      } else {
        postedDisplay.innerHTML = `<span style="color:#94a3b8;">現在貼られているクエストはありません。HOSTがクエストを貼るのを待っています...</span>`;
      }

      // 自分の準備OKボタン表示
      const me = window.NET.peers.find(p => p.id === window.NET.localId);
      const isMeReady = me ? !!me.ready : false;
      btnReady.disabled = !postedQ;
      btnReady.textContent = isMeReady ? '✅ 準備OK（クリックで解除）' : '準備OKにする';
      btnReady.style.background = isMeReady ? '#16a34a' : '';
      btnReady.style.color = isMeReady ? '#fff' : '';

      // HOST専用：全員準備OKなら出発ボタン有効化
      if (window.NET.mode === 'host') {
        btnDepart.style.display = 'inline-block';
        const readyOk = window.NET.canDepart();
        btnDepart.disabled = !readyOk;
        btnDepart.textContent = readyOk ? '⚔️ 全員準備OK！クエスト出発！' : '全員の準備待ち...';
        btnDepart.style.background = readyOk ? '#eab308' : '';
        btnDepart.style.color = readyOk ? '#000' : '';
        hintEl.textContent = !postedQ
          ? '※ まず上のリストからクエストを貼ってください'
          : (readyOk ? '出発できます！' : '※ 参加メンバー全員が「準備OK」になると出発できます');
      } else {
        btnDepart.style.display = 'none';
        hintEl.textContent = !postedQ
          ? '※ HOSTがクエストを貼ると準備OKが押せます'
          : (isMeReady ? 'HOSTが出発するのを待っています...' : '「準備OKにする」を押してください！');
      }
    }

    // 4人分のパーティスロット描画
    partyEl.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const peer = window.NET.peers[i];
      const slot = document.createElement('div');
      slot.className = 'party-slot';
      if (peer) {
        const wType = peer.equip && DB.weaponTypes[peer.equip.weaponType];
        const wpn = peer.equip && DB.weapons.find(w => w.id === peer.equip.weaponId);
        const readyBadge = peer.ready
          ? `<span style="display:inline-block;margin-top:6px;padding:2px 8px;border-radius:4px;background:#16a34a;color:#fff;font-size:0.78rem;font-weight:bold;">✅ 準備OK</span>`
          : `<span style="display:inline-block;margin-top:6px;padding:2px 8px;border-radius:4px;background:#334155;color:#cbd5e1;font-size:0.78rem;">⏳ 準備中</span>`;
        slot.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>P${i + 1}: ${peer.name}</strong>
            <span style="font-size:0.75rem;color:#f6c453;font-weight:bold;">${peer.isHost ? 'HOST' : 'GUEST'}</span>
          </div>
          <div style="font-size:0.8rem;color:#94a3b8;margin-top:4px;">武器: [${wType ? wType.label : '太刀'}] ${wpn ? wpn.name : ''}</div>
          <div>${readyBadge}</div>
        `;
      } else {
        slot.innerHTML = `<span style="color:#6b7280;">空きスロット (${i + 1}P)</span>`;
      }
      partyEl.appendChild(slot);
    }
  }

  // F2 属性弱点表の描画＆開閉（現在のHR/MRで解禁済みのクエスト・緊急出現中・クリア済み・戦闘中のみ表示）
  function renderWeaknessTable() {
    const tbody = document.getElementById('weakness-table-body');
    if (!tbody) return;
    const DB = window.GAME_DB;
    const save = (window.SAVE && window.SAVE.data) || {};
    const curHr = save.hr || 1;
    const curMr = save.mr || 0;
    const maxAllowedStar = curMr >= 1 ? (7 + curMr) : curHr;
    const promoReady = window.SAVE && typeof window.SAVE.isHrPromotionReady === 'function'
      ? window.SAVE.isHrPromotionReady()
      : false;
    const clearedList = Array.isArray(save.clearedQuests) ? save.clearedQuests : [];

    const unlockedSpecies = new Set();
    for (const q of DB.quests) {
      const star = q.star || 1;
      const isCleared = clearedList.includes(q.id);
      let isAvailable = false;

      if (isCleared) {
        isAvailable = true;
      } else if (q.isKeyQuest) {
        // 昇格キークエスト限定モンスターは「緊急クエスト出現中」になったら解禁！
        const targetHr = q.targetHr || (star + 1);
        isAvailable = (curHr === targetHr - 1 && promoReady);
      } else {
        // 通常クエストに登場するモンスターは、現在のランクで受注可能になったら解禁
        isAvailable = (star <= maxAllowedStar);
      }

      if (isAvailable) {
        for (const t of (q.targets || [])) {
          if (t.species) unlockedSpecies.add(t.species);
        }
      }
    }
    for (const m of GAME.monsters) {
      if (m.species) unlockedSpecies.add(m.species);
    }
    const monsters = Object.values(DB.monsters).filter(m => unlockedSpecies.has(m.species));
    const activeSpecies = new Set(GAME.monsters.filter(m => m.hp > 0).map(m => m.species));
    const elemKeys = ['fire', 'water', 'thunder', 'ice', 'dragon'];

    const getCellStyle = (label) => {
      if (label === '50') return 'color:#ef4444; font-weight:900; font-size:1.05rem; background:rgba(239,68,68,0.12);';
      if (label === '40') return 'color:#f97316; font-weight:800; background:rgba(249,115,22,0.10);';
      if (label === '30') return 'color:#e2e8f0; font-weight:bold;';
      if (label === '25') return 'color:#38bdf8;';
      if (label === '10') return 'color:#818cf8;';
      return 'color:#64748b; font-weight:bold;';
    };

    tbody.innerHTML = monsters.map(m => {
      const isFighting = activeSpecies.has(m.species);
      const rowBg = isFighting ? 'background:rgba(245,158,11,0.16); border-left:4px solid #f59e0b;' : 'border-bottom:1px solid #293245;';
      const badge = isFighting ? `<span style="margin-left:8px; padding:2px 6px; background:#d97706; color:#fff; border-radius:4px; font-size:0.72rem;">狩猟中</span>` : '';

      const cells = elemKeys.map(k => {
        const raw = m.weakness ? m.weakness[k] : undefined;
        const label = window.COMBAT.getHitzoneDisplayValue(raw);
        return `<td style="padding:9px; border-left:1px solid #1e293b; ${getCellStyle(label)}">${label}</td>`;
      }).join('');

      return `
        <tr style="${rowBg}">
          <td style="padding:9px 12px; text-align:left; font-weight:bold; color:#f8fafc;">${m.name}${badge}</td>
          ${cells}
        </tr>
      `;
    }).join('');
  }

  function toggleWeaknessModal(forceState = null) {
    const modal = document.getElementById('weakness-modal');
    if (!modal) return;
    const isOpen = modal.style.display === 'flex';
    const nextOpen = forceState !== null ? forceState : !isOpen;
    if (nextOpen) {
      renderWeaknessTable();
      modal.style.display = 'flex';
      window.SOUND.playSE('ui');
    } else {
      modal.style.display = 'none';
      window.SOUND.playSE('ui');
    }
  }

  // クエスト開始（ソロ・マルチ共通）
  function startQuest(quest, partyPeers = null) {
    if (window.SOUND && window.SOUND.stopBGM) window.SOUND.stopBGM();
    GAME.activeQuest = quest;
    GAME.state = 'battle';
    GAME.questTimerFrames = (quest.timeLimitSec || 600) * 60;
    GAME.cartsUsed = 0;
    GAME.resultBanner = null;
    if (window.COMBAT.resetEffects) {
      window.COMBAT.resetEffects();
    } else if (window.COMBAT.clearEffects) {
      window.COMBAT.clearEffects();
    }

    const localPouch = ensurePlayerPouch();
    const members = partyPeers || window.NET.peers;
    GAME.players = members.map((peer, idx) => {
      const equipData = peer.id === window.NET.localId
        ? window.SAVE.data.equip
        : (peer.equip || window.SAVE.data.equip);
      const pl = window.ENTITY.createPlayer(
        peer.id,
        peer.name,
        equipData,
        240 + idx * 45,
        (idx - 1) * 35
      );
      pl.items = peer.id === window.NET.localId
        ? localPouch
        : { potion: 10, megaPotion: 10, maxPotion: 2, demondrug: 10, armorskin: 10 };
      pl.itemBuffs = { atk: 0, def: 0 };
      pl.itemCooldown = 0;
      return pl;
    });

    const ctx = getBattleContext();
    GAME.monsters = (quest.targets || []).map(t => window.ENTITY.createMonster(t, ctx));

    const localP = getLocalPlayer();
    const wDef = localP && window.GAME_DB.weaponTypes[localP.weaponType];
    document.getElementById('weapon-controls-guide').innerHTML =
      wDef ? wDef.controlsHtml : '移動: WASD ｜ ジャンプ: Space ｜ 回避: Shift';

    switchScreen('battle');
  }

  function getLocalPlayer() {
    return GAME.players.find(p => p.id === window.NET.localId) || GAME.players[0];
  }

  function getBattleContext() {
    return {
      players: GAME.players,
      monsters: GAME.monsters,
      keys: GAME.keys,
      GROUND_Y: window.ENTITY.GROUND_Y,
      GRAVITY: window.ENTITY.GRAVITY,
      WORLD_WIDTH: window.ENTITY.WORLD_WIDTH,
      combat: window.COMBAT,
      renderer: window.RENDERER,
      sound: window.SOUND
    };
  }

  GAME.reduceCartCount = function (amount = 1) {
    GAME.cartsUsed = Math.max(0, GAME.cartsUsed - amount);
    if (window.NET && window.NET.mode === 'guest' && window.NET.sendHurtEvent) {
      window.NET.sendHurtEvent({ reduceCart: amount });
    }
  };

  function handlePlayerCarted(cartedPlayer) {
    GAME.cartsUsed++;
    window.COMBAT.addText(`力尽きた！ (${GAME.cartsUsed}/${GAME.activeQuest.maxCarts || 3})`, cartedPlayer.x, cartedPlayer.y - 70, '#ef4444', 22, cartedPlayer.z || 0);
    if (GAME.cartsUsed >= (GAME.activeQuest.maxCarts || 3)) {
      finishQuest(false, 'QUEST FAILED - 力尽きた');
    } else {
      cartedPlayer.hp = cartedPlayer.maxHp;
      cartedPlayer.stamina = cartedPlayer.maxStamina;
      cartedPlayer.x = 120;
      cartedPlayer.z = 0;
      cartedPlayer.y = window.ENTITY.GROUND_Y;
      cartedPlayer.invulnTimer = 120;
      cartedPlayer.statuses = {};
    }
  }

  function useBattleItem(p, code) {
    if (!p || p.hp <= 0 || !p.items) return false;
    if (p.itemCooldown && p.itemCooldown > 0) return false;
    if (['hurt', 'dodge'].includes(p.state)) return false;

    const cx = p.x + p.w / 2;
    const cy = p.y - p.h - 12;
    const cz = p.z || 0;

    if (code === 'Digit1' && p.items.potion > 0) {
      if (p.hp >= p.maxHp) return false;
      p.items.potion--;
      window.SAVE.save();
      const heal = Math.min(p.maxHp - p.hp, 25);
      p.hp += heal;
      p.itemCooldown = 35;
      window.SOUND.playSE('ui');
      window.COMBAT.addText(`回復薬 +${heal}`, cx, cy, '#4ade80', 18, cz);
      window.COMBAT.addParticles(cx, p.y - p.h / 2, '#4ade80', 12, 3.5, cz);
      return true;
    }

    if (code === 'Digit2' && p.items.megaPotion > 0) {
      if (p.hp >= p.maxHp) return false;
      p.items.megaPotion--;
      window.SAVE.save();
      const heal = Math.min(p.maxHp - p.hp, 55);
      p.hp += heal;
      p.itemCooldown = 35;
      window.SOUND.playSE('ui');
      window.COMBAT.addText(`回復薬グレート +${heal}`, cx, cy, '#22c55e', 19, cz);
      window.COMBAT.addParticles(cx, p.y - p.h / 2, '#22c55e', 16, 4.0, cz);
      return true;
    }

    if (code === 'Digit3' && p.items.maxPotion > 0) {
      if (p.hp >= p.maxHp) return false;
      p.items.maxPotion--;
      window.SAVE.save();
      p.hp = p.maxHp;
      p.itemCooldown = 40;
      window.SOUND.playSE('clear');
      window.COMBAT.addText('秘薬！HP全回復！', cx, cy, '#86efac', 21, cz);
      window.COMBAT.addParticles(cx, p.y - p.h / 2, '#86efac', 22, 4.5, cz);
      return true;
    }

    if (code === 'Digit4' && p.items.demondrug > 0) {
      p.items.demondrug--;
      window.SAVE.save();
      p.itemBuffs.atk += 20;
      if (p.computedStats) p.computedStats.attackBonus = (p.computedStats.attackBonus || 0) + 20;
      p.itemCooldown = 35;
      window.SOUND.playSE('crit');
      window.COMBAT.addText(`鬼人薬！攻撃力+${p.itemBuffs.atk}`, cx, cy, '#f87171', 19, cz);
      window.COMBAT.addParticles(cx, p.y - p.h / 2, '#f87171', 16, 4.0, cz);
      return true;
    }

    if (code === 'Digit5' && p.items.armorskin > 0) {
      p.items.armorskin--;
      window.SAVE.save();
      p.itemBuffs.def += 20;
      if (p.computedStats) p.computedStats.defense = (p.computedStats.defense || 10) + 20;
      p.itemCooldown = 35;
      window.SOUND.playSE('guard');
      window.COMBAT.addText(`硬化薬！防御力+${p.itemBuffs.def}`, cx, cy, '#fb923c', 19, cz);
      window.COMBAT.addParticles(cx, p.y - p.h / 2, '#fb923c', 16, 4.0, cz);
      return true;
    }

    return false;
  }

  // バトル更新ループ
  function updateBattle() {
    if (GAME.state !== 'battle') return;

    if (window.COMBAT.hitstopTimer > 0) {
      window.COMBAT.hitstopTimer--;
      return;
    }

    GAME.questTimerFrames--;
    if (GAME.questTimerFrames <= 0) {
      finishQuest(false, 'TIME UP - 時間切れ');
      return;
    }

    const ctx = getBattleContext();
    const localP = getLocalPlayer();

    if (localP) {
      if (localP.itemCooldown > 0) localP.itemCooldown--;
      window.ENTITY.updateLocalPlayer(localP, GAME.keys, ctx);
    }

    // マルチプレイ時のリアルタイム同期（3フレームに1回・軽量データのみ送信）
    GAME.netSyncTick++;
    if (window.NET.mode !== 'solo' && localP && GAME.netSyncTick % 3 === 0) {
      const pup = localP.custom && localP.custom.pup;
      const stf = localP.custom && localP.custom.stf;
      window.NET.sendPlayerSync({
        id: localP.id,
        hp: localP.hp,
        x: Math.round(localP.x),
        y: Math.round(localP.y),
        z: Math.round(localP.z || 0),
        facing: localP.facing,
        state: localP.state,
        lsLevel: localP.custom && localP.custom.ls ? localP.custom.ls.level : 0,
        tnfHaryuka: !!(localP.custom && localP.custom.tnf && localP.custom.tnf.haryuka),
        stfCircle: stf && stf.circle ? {
          type: stf.circle.type,
          x: Math.round(stf.circle.x),
          y: Math.round(stf.circle.y),
          z: Math.round(stf.circle.z || 0),
          radius: stf.circle.radius,
          color: stf.circle.color
        } : null,
        dollSync: pup && pup.doll ? {
          x: Math.round(pup.doll.x),
          y: Math.round(pup.doll.y),
          z: Math.round(pup.doll.z || 0),
          facing: pup.doll.facing,
          state: pup.doll.state,
          hp: pup.doll.hp,
          downTimer: pup.doll.downTimer
        } : null
      });
    }

    // 自分の攻撃判定（ホストは直接適用、ゲストは計算してホストへ送信）
    window.COMBAT.resolvePlayerAttacks(GAME.players, GAME.monsters, () => {});

    // 自分の被弾判定（ホストもゲストも、自分の画面で見た目通り当たったら即確定！）
    window.COMBAT.resolveMonsterAttacks(GAME.monsters, GAME.players, (cartedPlayer) => {
      if (window.NET.isHost()) {
        handlePlayerCarted(cartedPlayer);
      }
    });

    if (window.NET.isHost()) {
      for (const m of GAME.monsters) {
        window.ENTITY.updateMonster(m, GAME.players, ctx);
      }

      if (window.NET.mode === 'host' && GAME.netSyncTick % 3 === 0) {
        window.NET.broadcastWorldState({
          cartsUsed: GAME.cartsUsed,
          questTimerFrames: GAME.questTimerFrames,
          playerHps: GAME.players.map(p => ({
            id: p.id,
            hp: p.hp,
            dollHp: p.custom && p.custom.pup && p.custom.pup.doll ? p.custom.pup.doll.hp : null,
            dollDownTimer: p.custom && p.custom.pup && p.custom.pup.doll ? p.custom.pup.doll.downTimer : 0
          })),
          monsters: GAME.monsters.map(m => ({
            uid: m.uid,
            x: m.x,
            y: m.y,
            z: m.z || 0,
            facing: m.facing,
            state: m.state,
            hp: m.hp,
            maxHp: m.maxHp,
            atkMult: m.atkMult || 1.0,
            attackHitbox: m.attackHitbox ? { ...m.attackHitbox } : null,
            stunTimer: m.statuses && m.statuses.stun ? m.statuses.stun.timer : 0,
            fat: m.custom && m.custom.fat ? {
              breathActive: !!m.custom.fat.breathActive,
              breathX: m.custom.fat.breathX || 0,
              breathY: m.custom.fat.breathY || 0,
              breathZ: m.custom.fat.breathZ || 0
            } : null
          }))
        });
      }

      if (GAME.monsters.length > 0 && GAME.monsters.every(m => m.hp <= 0)) {
        finishQuest(true, 'QUEST CLEAR!');
      }
    }

    if (localP) {
      const camTarget = (localP.custom && localP.custom.pup && localP.custom.pup.controllingDoll && localP.custom.pup.doll.downTimer <= 0)
        ? localP.custom.pup.doll
        : localP;
      window.RENDERER.updateCamera(camTarget, window.ENTITY.WORLD_WIDTH);
    }
  }

  function finishQuest(isClear, message) {
    if (GAME.state === 'result') return;
    GAME.state = 'result';

    let earnedZenny = 0;
    let rankNote = '';
    if (isClear && GAME.activeQuest) {
      const baseReward = GAME.activeQuest.rewardZenny || 0;
      const mult = Math.max(0.2, 1.0 - GAME.cartsUsed * 0.2);
      earnedZenny = Math.round(baseReward * mult);
      if (earnedZenny > 0 && window.SAVE.addZenny) {
        window.SAVE.addZenny(earnedZenny);
        updateZennyDisplay();
      }

      // HR / MR ポイント付与またはキークエスト昇格処理（ポイント数値は非表示）
      if (GAME.activeQuest.isKeyQuest) {
        const promo = window.SAVE.promoteHunterRank(GAME.activeQuest.targetHr);
        updateRankDisplay();
        rankNote = promo.unlockedMr
          ? `🎊 昇格達成！ HR ${promo.newHr} ＆ MR 1 解放！`
          : `🎊 昇格試験達成！ HR ${promo.newHr} に昇格！`;
      } else {
        const res = window.SAVE.grantQuestRankPoints(GAME.activeQuest);
        updateRankDisplay();
        if (res.type === 'hr' && res.unlockedKey) {
          rankNote = `🔥 緊急・HR昇格キークエストが出現しました！`;
        } else if (res.type === 'mr' && res.mrUp) {
          rankNote = `✨ マスターランク上昇！ MR ${window.SAVE.data.mr} になりました！`;
        }
      }
    }

    let droppedMaterials = [];
    if (isClear && GAME.activeQuest && window.SAVE && typeof window.SAVE.rollQuestMaterials === 'function') {
      droppedMaterials = window.SAVE.rollQuestMaterials(GAME.activeQuest);
    }

    GAME.resultBanner = {
      isClear,
      message,
      earnedZenny,
      rankNote,
      droppedMaterials,
      timer: droppedMaterials.length > 0 ? 280 : 220
    };

    // ホストがクエスト終了した瞬間、最終のモンスターHP(0)とクリア結果を全ゲストへ即送信！
    if (window.NET.mode === 'host') {
      window.NET.broadcastWorldState({
        cartsUsed: GAME.cartsUsed,
        questTimerFrames: GAME.questTimerFrames,
        questEnded: { isClear, message },
        monsters: GAME.monsters.map(m => ({
          uid: m.uid,
          x: m.x,
          y: m.y,
          z: m.z || 0,
          facing: m.facing,
          state: m.state,
          hp: m.hp,
          maxHp: m.maxHp,
          stunTimer: 0
        }))
      });
    }

    if (isClear && GAME.activeQuest) {
      window.SAVE.markQuestCleared(GAME.activeQuest.id);
      window.SOUND.playSE('clear');
    } else {
      window.SOUND.playSE('hurt');
    }
  }

  // バトル描画ループ
  function drawBattle() {
    const R = window.RENDERER;
    const ctx = R.ctx;
    if (!ctx || !GAME.activeQuest) return;

    R.beginFrame(GAME.activeQuest.bgTheme, window.ENTITY.GROUND_Y);

    const activeMeshKeys = new Set();

    for (const m of GAME.monsters) {
      if (m.hp <= 0) continue;
      activeMeshKeys.add('monster_' + m.uid);
      const def = window.GAME_DB.monsters[m.species];
      let drawn = false;
      if (def && typeof def.onDraw === 'function') {
        drawn = !!def.onDraw(m, R);
      }
      if (!drawn) R.drawDefaultMonster(m);

      if (m.statuses && m.statuses.stun && m.statuses.stun.timer > 0) {
        m.statuses.stun.timer--;
        const scr = R.worldToScreen(m.x + m.w / 2, m.y - m.h - 18, m.z || 0);
        const angle = Date.now() * 0.01;
        ctx.font = 'bold 16px sans-serif';
        ctx.fillStyle = '#facc15';
        ctx.textAlign = 'center';
        ctx.fillText('★  ★  ★', scr.x + Math.cos(angle) * 14, scr.y + Math.sin(angle) * 4);
        ctx.textAlign = 'left';
      }
    }

    const localP = getLocalPlayer();
    for (const p of GAME.players) {
      if (p.hp <= 0) continue;
      activeMeshKeys.add('player_' + p.id);
      if (p.custom && p.custom.pup) {
        activeMeshKeys.add('puppet_doll_' + p.id);
      }
      if (p.custom && p.custom.tnf) {
        activeMeshKeys.add('tnf_blast_' + p.id);
      }
      if (p.custom && p.custom.stf) {
        activeMeshKeys.add('stf_circle_' + p.id);
        activeMeshKeys.add('stf_laser_' + p.id);
        activeMeshKeys.add('stf_trap_' + p.id);
      }
      R.drawPlayer(p, localP && p.id === localP.id);
    }

    if (R.cleanupUnusedMeshes) {
      R.cleanupUnusedMeshes(activeMeshKeys);
    }

    drawProjectedEffects(ctx, R);
    R.endFrame();

    drawBattleHUD(ctx, localP);
  }

  function drawProjectedEffects(ctx, R) {
    const C = window.COMBAT;
    for (let i = C.particles.length - 1; i >= 0; i--) {
      const pt = C.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.15;
      pt.life--;
      if (pt.life <= 0) {
        C.particles.splice(i, 1);
        continue;
      }
      const scr = R.worldToScreen ? R.worldToScreen(pt.x, pt.y, pt.z || 0) : pt;
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.min(1, pt.life / 12);
      ctx.fillRect(scr.x, scr.y, (pt.size || pt.r || 3) + 1, (pt.size || pt.r || 3) + 1);
    }
    ctx.globalAlpha = 1;

    for (let i = C.floatingTexts.length - 1; i >= 0; i--) {
      const ft = C.floatingTexts[i];
      ft.y += ft.vy;
      ft.life--;
      if (ft.life <= 0) {
        C.floatingTexts.splice(i, 1);
        continue;
      }
      const scr = R.worldToScreen ? R.worldToScreen(ft.x, ft.y, ft.z || 0) : ft;
      ctx.globalAlpha = Math.min(1, ft.life / 15);
      ctx.font = `bold ${ft.size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, scr.x, scr.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, scr.x, scr.y);
    }
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  function drawBattleHUD(ctx, localP) {
    if (localP) {
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(20, 18, 220, 14);
      ctx.fillStyle = localP.hp < localP.maxHp * 0.25 ? '#ef4444' : '#22c55e';
      ctx.fillRect(20, 18, 220 * (localP.hp / localP.maxHp), 14);
      ctx.strokeStyle = '#9ca3af';
      ctx.strokeRect(20, 18, 220, 14);

      ctx.fillStyle = '#1f2937';
      ctx.fillRect(20, 36, 220, 10);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(20, 36, 220 * (localP.stamina / localP.maxStamina), 10);
      ctx.strokeRect(20, 36, 220, 10);

      const wDef = window.GAME_DB.weaponTypes[localP.weaponType];
      if (wDef && typeof wDef.getHudGauges === 'function') {
        const gauges = wDef.getHudGauges(localP) || [];
        gauges.forEach((g, idx) => {
          const gy = 52 + idx * 14;
          ctx.fillStyle = '#1f2937';
          ctx.fillRect(20, gy, 180, 10);
          ctx.fillStyle = g.color || '#38bdf8';
          ctx.fillRect(20, gy, 180 * Math.max(0, Math.min(1, g.value / (g.max || 100))), 10);
          ctx.strokeStyle = '#9ca3af';
          ctx.strokeRect(20, gy, 180, 10);
        });
      }

      if (localP.items) {
        const it = localP.items;
        const cdStr = localP.itemCooldown > 0 ? ' [使用硬直中]' : '';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(
          `[1]回復薬:${it.potion}  [2]回復G:${it.megaPotion}  [3]秘薬:${it.maxPotion}  [4]鬼人薬:${it.demondrug}  [5]硬化薬:${it.armorskin}${cdStr}`,
          20,
          98
        );
      }
    }

    GAME.monsters.forEach((m, i) => {
      const bx = 760;
      const by = 18 + i * 34;
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`${m.name} (${m.hp}/${m.maxHp})`, bx, by + 10);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(bx, by + 14, 310, 10);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(bx, by + 14, 310 * (m.hp / m.maxHp), 10);
      ctx.strokeStyle = '#9ca3af';
      ctx.strokeRect(bx, by + 14, 310, 10);
    });

    const sec = Math.max(0, Math.ceil(GAME.questTimerFrames / 60));
    const minStr = String(Math.floor(sec / 60)).padStart(2, '0');
    const secStr = String(sec % 60).padStart(2, '0');
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`TIME ${minStr}:${secStr}  |  力尽き ${GAME.cartsUsed}/${GAME.activeQuest.maxCarts || 3}`, 550, 28);
    ctx.textAlign = 'left';

    if (GAME.resultBanner) {
      const drops = GAME.resultBanner.droppedMaterials || [];
      const hasDrops = GAME.resultBanner.isClear && drops.length > 0;
      const boxTop = hasDrops ? 150 : 185;
      const boxHeight = hasDrops ? 235 : 175;

      ctx.fillStyle = 'rgba(0,0,0,0.78)';
      ctx.fillRect(0, boxTop, 1100, boxHeight);
      ctx.fillStyle = GAME.resultBanner.isClear ? '#facc15' : '#ef4444';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(GAME.resultBanner.message, 550, boxTop + 62);

      let curY = boxTop + 95;
      if (GAME.resultBanner.isClear && GAME.resultBanner.earnedZenny > 0) {
        const penaltyNote = GAME.cartsUsed > 0 ? `（力尽き ${GAME.cartsUsed}回 減額）` : '';
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 19px sans-serif';
        ctx.fillText(`💰 報酬金獲得: +${GAME.resultBanner.earnedZenny.toLocaleString()} z ${penaltyNote}`, 550, curY);
        curY += 28;
      }

      if (GAME.resultBanner.isClear && GAME.resultBanner.rankNote) {
        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(GAME.resultBanner.rankNote, 550, curY);
        curY += 28;
      }

      if (hasDrops) {
        const hasGem = drops.some(d => d.rarity === 'rare');
        const dropText = drops.map(d => `${d.rarity === 'rare' ? '💎' : '📦'}${d.name}×${d.count}`).join(' ');
        ctx.fillStyle = hasGem ? '#fde047' : '#a7f3d0';
        ctx.font = 'bold 17px sans-serif';
        ctx.fillText(`獲得素材: ${dropText}`, 550, curY);
        curY += 28;
      }

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '14px sans-serif';
      ctx.fillText('まもなく戻ります...', 550, boxTop + boxHeight - 16);
      ctx.textAlign = 'left';

      GAME.resultBanner.timer--;
      if (GAME.resultBanner.timer <= 0) {
        GAME.state = 'menu';
        GAME.activeQuest = null;
        if (window.RENDERER.cleanupUnusedMeshes) {
          window.RENDERER.cleanupUnusedMeshes(new Set());
        }
        // マルチ接続中なら全員の準備OKをリセットしてロビーへ戻る、ソロなら狩猟の里へ帰還！
        if (window.NET.mode !== 'solo') {
          if (window.NET.mode === 'host') window.NET.postQuest(window.NET.postedQuestId);
          switchScreen('multi');
        } else {
          enterVillage();
        }
      }
    }
  }

  let lastStepTime = performance.now();

  function stepGame() {
    if (GAME.state === 'village' && GAME.currentScreen === 'village') {
      updateVillage();
      if (!document.hidden) {
        drawVillage();
      }
      return;
    }
    if (GAME.state === 'battle' || GAME.state === 'result') {
      updateBattle();
      if (!document.hidden) {
        drawBattle();
      }
    }
  }

  function mainLoop() {
    lastStepTime = performance.now();
    stepGame();
    requestAnimationFrame(mainLoop);
  }

  // ウィンドウが裏に隠れて requestAnimationFrame が止まっても 60fps 相当で進行を維持
  setInterval(() => {
    if (performance.now() - lastStepTime > 40) {
      stepGame();
    }
  }, 16);

  window.addEventListener('DOMContentLoaded', () => {
    registerFallbackSamplesIfEmpty();
    window.SAVE.load();
    updateZennyDisplay();
    updateRankDisplay();
    window.RENDERER.init(document.getElementById('game-canvas'));

    window.NET.hunterName = window.SAVE.data.hunterName;
    window.NET.initLocal();

    window.NET.onPartyChanged = () => {
      const netBadge = document.getElementById('net-status');
      if (netBadge) {
        netBadge.textContent = window.NET.mode === 'solo'
          ? 'OFFLINE (1P)'
          : `ONLINE (${window.NET.peers.length}/4P)`;
      }
      if (GAME.currentScreen === 'multi') renderMultiLobby();
    };

    // ホストの「出発」合図で全プレイヤー同時にクエスト突入！
    window.NET.onQuestDepart = (questId, peers) => {
      const q = window.GAME_DB.quests.find(item => item.id === questId);
      if (q) {
        window.SOUND.playSE('crit');
        startQuest(q, peers);
      }
    };

    // 戦闘中のリアルタイムパケット反映
    window.NET.onStateReceived = (packet) => {
      if (GAME.state !== 'battle') return;
      if (packet.type === 'PLAYER_SYNC' && packet.data) {
        const targetP = GAME.players.find(p => p.id === packet.from);
        if (targetP && targetP.id !== window.NET.localId) {
          const { hp, maxHp, dollSync, stfCircle, ...posData } = packet.data;
          Object.assign(targetP, posData);
          if (window.NET.isHost() && typeof hp === 'number') {
            targetP.hp = hp;
          }
          if (targetP.custom && targetP.custom.stf) {
            targetP.custom.stf.circle = stfCircle || null;
          }
          if (dollSync && targetP.custom && targetP.custom.pup && targetP.custom.pup.doll) {
            const { hp: dHp, ...dPos } = dollSync;
            Object.assign(targetP.custom.pup.doll, dPos);
            if (!window.NET.isHost() && typeof dHp === 'number') {
              targetP.custom.pup.doll.hp = dHp;
            }
          }
        }
      } else if (packet.type === 'PLAYER_HIT' && packet.data && window.NET.isHost()) {
        const d = packet.data;
        const m = GAME.monsters.find(item => item.uid === d.monsterUid);
        const attacker = GAME.players.find(p => p.id === packet.from);
        if (m && m.hp > 0) {
          window.COMBAT.addText(`${d.damage}${d.isCrit ? '!' : ''}`, d.hx, d.hy - 10, d.isCrit ? '#ff5555' : '#38bdf8', d.isCrit ? 21 : 17, d.hz);
          window.COMBAT.addParticles(d.hx, d.hy, '#38bdf8', 10, 4, d.hz);
          window.COMBAT.applyDamageToMonster(m, d.damage, d.stagger, d.stun, d.elemType, d.elemValue, () => {}, attacker);
        }
      } else if (packet.type === 'PLAYER_HURT' && packet.data && window.NET.isHost()) {
        const d = packet.data;
        const targetP = GAME.players.find(p => p.id === d.playerId);
        if (targetP) {
          targetP.hp = d.hp;
          const doll = targetP.custom && targetP.custom.pup && targetP.custom.pup.doll;
          if (doll && typeof d.dollHp === 'number') {
            doll.hp = d.dollHp;
            doll.downTimer = d.dollDownTimer || 0;
          }
          if (d.carted && targetP.hp <= 0) {
            handlePlayerCarted(targetP);
          }
        }
      } else if (packet.type === 'WORLD_SYNC' && packet.data && !window.NET.isHost()) {
        GAME.cartsUsed = packet.data.cartsUsed;
        GAME.questTimerFrames = packet.data.questTimerFrames;
        for (const pHp of (packet.data.playerHps || [])) {
          const targetP = GAME.players.find(p => p.id === pHp.id);
          if (targetP && typeof pHp.hp === 'number') {
            if (targetP.id !== window.NET.localId || (targetP.hp <= 0 && pHp.hp > 0)) {
              targetP.hp = pHp.hp;
            }
            const doll = targetP.custom && targetP.custom.pup && targetP.custom.pup.doll;
            if (doll && typeof pHp.dollHp === 'number') {
              if (targetP.id !== window.NET.localId || (doll.hp <= 0 && pHp.dollHp > 0)) {
                doll.hp = pHp.dollHp;
                doll.downTimer = pHp.dollDownTimer || 0;
              }
            }
          }
        }
        (packet.data.monsters || []).forEach((mSnap, idx) => {
          const m = GAME.monsters[idx];
          if (m) {
            m.x = mSnap.x;
            m.y = mSnap.y;
            m.z = mSnap.z;
            m.facing = mSnap.facing;
            m.state = mSnap.state;
            m.hp = mSnap.hp;
            m.atkMult = mSnap.atkMult || 1.0;
            m.attackHitbox = mSnap.attackHitbox || null;
            m.statuses.stun = mSnap.stunTimer > 0 ? { timer: mSnap.stunTimer } : undefined;
            if (mSnap.fat && m.custom && m.custom.fat) {
              Object.assign(m.custom.fat, mSnap.fat);
            }
          }
        });
        if (packet.data.questEnded) {
          finishQuest(packet.data.questEnded.isClear, packet.data.questEnded.message);
        } else if (GAME.monsters.length > 0 && GAME.monsters.every(m => m.hp <= 0)) {
          finishQuest(true, 'QUEST CLEAR!');
        }
      }  
    };

    const btnNavVillage = document.getElementById('btn-nav-village');
    if (btnNavVillage) btnNavVillage.addEventListener('click', () => { window.SOUND.playSE('ui'); enterVillage(); });
    const btnQuestBackVillage = document.getElementById('btn-quest-back-village');
    if (btnQuestBackVillage) btnQuestBackVillage.addEventListener('click', () => { window.SOUND.playSE('ui'); enterVillage(); });
    const btnSmithBackVillage = document.getElementById('btn-smith-back-village');
    if (btnSmithBackVillage) btnSmithBackVillage.addEventListener('click', () => { window.SOUND.playSE('ui'); enterVillage(); });
    const btnSmithTabWpn = document.getElementById('btn-smith-tab-weapon');
    if (btnSmithTabWpn) btnSmithTabWpn.addEventListener('click', () => { GAME.smithTab = 'weapon'; window.SOUND.playSE('ui'); renderSmithScreen(); });
    const btnSmithTabArm = document.getElementById('btn-smith-tab-armor');
    if (btnSmithTabArm) btnSmithTabArm.addEventListener('click', () => { GAME.smithTab = 'armor'; window.SOUND.playSE('ui'); renderSmithScreen(); });
    document.getElementById('btn-nav-equip').addEventListener('click', () => { window.SOUND.playSE('ui'); switchScreen('equip'); });
    document.getElementById('btn-nav-multi').addEventListener('click', () => { window.SOUND.playSE('ui'); switchScreen('multi'); });

    const btnSound = document.getElementById('btn-sound');
    btnSound.addEventListener('click', () => {
      const on = window.SOUND.toggle();
      btnSound.textContent = on ? '🔊 SOUND: ON' : '🔇 SOUND: OFF';
      if (on) window.SOUND.playSE('ui');
    });

    document.getElementById('input-hunter-name').value = window.SAVE.data.hunterName;
    document.getElementById('input-hunter-name').addEventListener('change', (e) => {
      const val = e.target.value.trim() || 'Hunter';
      window.SAVE.data.hunterName = val;
      window.SAVE.save();
      window.NET.hunterName = val;
      window.NET.syncLocalProfile();
      renderMultiLobby();
    });

    document.getElementById('btn-host-room').addEventListener('click', () => {
      window.SOUND.playSE('ui');
      window.NET.hostRoom();
      document.getElementById('btn-leave-room').style.display = 'inline-block';
      renderMultiLobby();
    });

    document.getElementById('btn-join-room').addEventListener('click', () => {
      const id = document.getElementById('input-room-id').value;
      if (window.NET.joinRoom(id)) {
        window.SOUND.playSE('ui');
        document.getElementById('btn-leave-room').style.display = 'inline-block';
        renderMultiLobby();
      }
    });

    document.getElementById('btn-leave-room').addEventListener('click', () => {
      window.SOUND.playSE('ui');
      window.NET.leaveRoom();
      document.getElementById('btn-leave-room').style.display = 'none';
      renderMultiLobby();
    });

    // HOST: クエストを貼るボタン
    document.getElementById('btn-post-quest').addEventListener('click', () => {
      const selectEl = document.getElementById('select-lobby-quest');
      if (selectEl && selectEl.value) {
        window.SOUND.playSE('ui');
        window.NET.postQuest(selectEl.value);
      }
    });

    // 全員: 準備OKトグルボタン
    document.getElementById('btn-toggle-ready').addEventListener('click', () => {
      window.SOUND.playSE('ui');
      window.NET.toggleReady();
    });

    // HOST: 全員準備OKでクエスト出発ボタン
    document.getElementById('btn-multi-depart').addEventListener('click', () => {
      if (window.NET.departQuest()) {
        window.SOUND.playSE('crit');
      }
    });

    document.getElementById('btn-abandon-quest').addEventListener('click', () => {
      window.SOUND.playSE('ui');
      GAME.state = 'menu';
      GAME.activeQuest = null;
      if (window.RENDERER.cleanupUnusedMeshes) {
        window.RENDERER.cleanupUnusedMeshes(new Set());
      }
      if (window.NET.mode !== 'solo') {
        switchScreen('multi');
      } else {
        enterVillage();
      }
    });

    const btnCloseWeakness = document.getElementById('btn-close-weakness');
    if (btnCloseWeakness) {
      btnCloseWeakness.addEventListener('click', () => toggleWeaknessModal(false));
    }

    // 製作者モード用パスワードモーダル生成・表示
    function openDevPasswordModal() {
      let devModal = document.getElementById('dev-password-modal');
      if (!devModal) {
        devModal = document.createElement('div');
        devModal.id = 'dev-password-modal';
        devModal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.78); display:flex; align-items:center; justify-content:center; z-index:9999;';
        devModal.innerHTML = `
          <div style="background:#161b26; border:1px solid #a855f7; border-radius:10px; padding:20px 24px; width:340px; box-shadow:0 12px 32px rgba(0,0,0,0.6);">
            <div style="font-weight:bold; font-size:1.05rem; color:#e9d5ff; margin-bottom:6px;">🔐 製作者モード認証</div>
            <div style="font-size:0.8rem; color:#94a3b8; margin-bottom:12px;">パスワードを入力してください</div>
            <input id="dev-password-input" type="password" placeholder="Password..." style="width:100%; box-sizing:border-box; padding:8px 10px; background:#0f131a; color:#fff; border:1px solid #4c1d95; border-radius:6px; font-size:0.95rem; margin-bottom:8px;" />
            <div id="dev-password-error" style="font-size:0.78rem; color:#f87171; min-height:18px; margin-bottom:10px;"></div>
            <div style="display:flex; justify-content:flex-end; gap:8px;">
              <button id="dev-password-cancel" class="btn small">キャンセル</button>
              <button id="dev-password-submit" class="btn small primary">認証</button>
            </div>
          </div>
        `;
        document.body.appendChild(devModal);

        const inputEl = devModal.querySelector('#dev-password-input');
        const errEl = devModal.querySelector('#dev-password-error');
        const closeModal = () => {
          devModal.style.display = 'none';
          inputEl.value = '';
          errEl.textContent = '';
        };
        const submitPassword = () => {
          if (inputEl.value.trim() === 'monhan.steal') {
            GAME.devMode = true;
            closeModal();
            window.SOUND.playSE('clear');
            renderQuestBoard();
          } else {
            errEl.textContent = 'パスワードが違います。';
            window.SOUND.playSE('hurt');
            inputEl.select();
          }
        };

        devModal.querySelector('#dev-password-cancel').addEventListener('click', closeModal);
        devModal.querySelector('#dev-password-submit').addEventListener('click', submitPassword);
        inputEl.addEventListener('keydown', (ev) => {
          ev.stopPropagation();
          if (ev.key === 'Enter') submitPassword();
          if (ev.key === 'Escape') closeModal();
        });
      }

      devModal.style.display = 'flex';
      const inputEl = devModal.querySelector('#dev-password-input');
      inputEl.value = '';
      devModal.querySelector('#dev-password-error').textContent = '';
      setTimeout(() => inputEl.focus(), 10);
    }

    window.addEventListener('keydown', (e) => {
      GAME.keys[e.code] = true;

      // クエストボード画面で Shift + H + A 同時押し → 製作者パスワード画面
      const devModal = document.getElementById('dev-password-modal');
      if (devModal && devModal.style.display === 'flex') {
        return;
      }
      if (
        GAME.currentScreen === 'quest' &&
        e.shiftKey &&
        GAME.keys['KeyH'] &&
        GAME.keys['KeyA']
      ) {
        e.preventDefault();
        GAME.keys['KeyH'] = false;
        GAME.keys['KeyA'] = false;
        window.SOUND.playSE('ui');
        openDevPasswordModal();
        return;
      }

      const skillModal = document.getElementById('skill-detail-modal');
      if (skillModal && skillModal.style.display === 'flex') {
        if (e.code === 'Escape') {
          e.preventDefault();
          skillModal.style.display = 'none';
          window.SOUND.playSE('ui');
        }
        return;
      }

      if (e.code === 'F2') {
        e.preventDefault();
        toggleWeaknessModal();
        return;
      }

      const modal = document.getElementById('weakness-modal');
      if (modal && modal.style.display === 'flex') {
        if (e.code === 'Escape') {
          e.preventDefault();
          toggleWeaknessModal(false);
        }
        return;
      }

      // 受付嬢アヤナのクエストボード・鍛冶屋ユウチの加工屋表示中に [Escape] で狩猟の里へ戻る
      if ((GAME.currentScreen === 'quest' || GAME.currentScreen === 'smith') && e.code === 'Escape') {
        e.preventDefault();
        window.SOUND.playSE('ui');
        enterVillage();
        return;
      }

      // 里にいるときに [F] または [Enter] で近くの受付嬢・鍛冶屋と会話！
      if (GAME.state === 'village' && GAME.currentScreen === 'village') {
        if (window.SOUND && window.SOUND.playBGM) window.SOUND.playBGM('village');
        if (e.code === 'KeyF' || e.code === 'Enter') {
          const npc = getNearbyVillageNPC();
          if (npc) {
            e.preventDefault();
            interactVillageNPC(npc);
          }
        }
        return;
      }

      if (GAME.state !== 'battle') return;

      const p = getLocalPlayer();
      if (!p || p.hp <= 0) return;

      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && ['idle', 'run', 'jump'].includes(p.state)) {
        if (p.stamina >= 18) {
          p.stamina -= 18;
          p.state = 'dodge';
          p.stateTimer = 16;
          p.invulnTimer = 16;
          p.vx = p.facing * 8.5;
          window.SOUND.playSE('dodge');
          return;
        }
      }

      if (useBattleItem(p, e.code)) {
        return;
      }

      const wDef = window.GAME_DB.weaponTypes[p.weaponType];
      if (wDef && typeof wDef.onAction === 'function') {
        wDef.onAction(p, e.code, getBattleContext());
      }
    });

    window.addEventListener('keyup', (e) => {
      GAME.keys[e.code] = false;
    });

    enterVillage();
    requestAnimationFrame(mainLoop);
  });
})();