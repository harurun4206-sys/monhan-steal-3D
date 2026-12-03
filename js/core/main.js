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

  function switchScreen(name) {
    GAME.currentScreen = name;
    document.body.classList.toggle('in-battle', name === 'battle');
    document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(`screen-${name}`);
    if (target) target.classList.add('active');

    ['quest', 'equip', 'multi'].forEach(nav => {
      const btn = document.getElementById(`btn-nav-${nav}`);
      if (btn) btn.classList.toggle('active', nav === name);
    });

    if (name === 'quest') renderQuestBoard();
    if (name === 'equip') renderEquipScreen();
    if (name === 'multi') renderMultiLobby();
    if (name === 'battle') {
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
    sumEl.innerHTML = `<span style="color:#7dd3fc; font-weight:bold; margin-right:12px;">🎖 ${rankLabel}</span>装備中: [${wType ? wType.label : ''}] ${wpn ? wpn.name : 'なし'}`;

    listEl.innerHTML = '';

    // 現在のランクで受注可能なクエストのみ抽出（キークエストはHRポイント達成時かつ未クリア時のみ出現）
    const visibleQuests = DB.quests.filter(q => {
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
    const weapons = DB.weapons.filter(w => w.type === equip.weaponType);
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
    for (const [slotKey, slotName] of Object.entries(slotLabels)) {
      const isCharm = slotKey === 'charm';
      // 護石プルダウンは現在のページ（10個単位）＋装備中護石を表示
      let candidates = isCharm ? [...pagedCharms] : DB.armors.filter(a => a.slot === slotKey);
      if (isCharm && equip.armors.charm) {
        const equippedObj = allCharms.find(c => c.id === equip.armors.charm);
        if (equippedObj && !candidates.some(c => c.id === equippedObj.id)) {
          candidates.unshift(equippedObj);
        }
      }

      const row = document.createElement('div');
      row.className = isCharm ? 'item-row charm-row' : 'item-row';
      const select = document.createElement('select');
      if (isCharm) {
        select.className = 'charm-select';
      } else {
        select.style.cssText = 'background:#12151c;color:#fff;padding:4px 8px;border:1px solid #3f4b63;border-radius:4px;';
      }
      select.innerHTML = `<option value="">-- 装備なし --</option>` +
        candidates.map(a => {
          const skText = Object.entries(a.skills || {})
            .map(([k, lv]) => `${DB.skills[k] ? DB.skills[k].name : k}Lv${lv}`)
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
      row.innerHTML = isCharm
        ? `<span class="charm-label"><span class="charm-gem"></span>護石 (${allCharms.length}/${CHARM_MAX})</span>`
        : `<span>${slotName}防具</span>`;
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

    GAME.resultBanner = { isClear, message, earnedZenny, rankNote, timer: 220 };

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
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(0, 185, 1100, 175);
      ctx.fillStyle = GAME.resultBanner.isClear ? '#facc15' : '#ef4444';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(GAME.resultBanner.message, 550, 255);

      if (GAME.resultBanner.isClear && GAME.resultBanner.earnedZenny > 0) {
        const penaltyNote = GAME.cartsUsed > 0 ? `（力尽き ${GAME.cartsUsed}回 減額）` : '';
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 19px sans-serif';
        ctx.fillText(`💰 報酬金獲得: +${GAME.resultBanner.earnedZenny.toLocaleString()} z ${penaltyNote}`, 550, 288);
      }

      if (GAME.resultBanner.isClear && GAME.resultBanner.rankNote) {
        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(GAME.resultBanner.rankNote, 550, 316);
      }

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '14px sans-serif';
      ctx.fillText('まもなく戻ります...', 550, 344);
      ctx.textAlign = 'left';

      GAME.resultBanner.timer--;
      if (GAME.resultBanner.timer <= 0) {
        GAME.state = 'menu';
        GAME.activeQuest = null;
        if (window.RENDERER.cleanupUnusedMeshes) {
          window.RENDERER.cleanupUnusedMeshes(new Set());
        }
        // マルチ接続中なら全員の準備OKをリセットしてロビーへ戻る
        if (window.NET.mode !== 'solo') {
          if (window.NET.mode === 'host') window.NET.postQuest(window.NET.postedQuestId);
          switchScreen('multi');
        } else {
          switchScreen('quest');
        }
      }
    }
  }

  let lastStepTime = performance.now();

  function stepGame() {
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

    document.getElementById('btn-nav-quest').addEventListener('click', () => { window.SOUND.playSE('ui'); switchScreen('quest'); });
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
      switchScreen(window.NET.mode !== 'solo' ? 'multi' : 'quest');
    });

    const btnCloseWeakness = document.getElementById('btn-close-weakness');
    if (btnCloseWeakness) {
      btnCloseWeakness.addEventListener('click', () => toggleWeaknessModal(false));
    }

    window.addEventListener('keydown', (e) => {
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

      GAME.keys[e.code] = true;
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

    switchScreen('quest');
    requestAnimationFrame(mainLoop);
  });
})();