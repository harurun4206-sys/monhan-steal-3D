/**
 * js/weapons/weapon_guide.js
 * F4キー＆上部ボタンで開く「全武器種 自動連動操作ガイド」
 * DB.registerWeaponType() に登録された全武器種の controlsHtml / guideControls / guideDetails を自動取得して表示します。
 */
(function () {
  let selectedKey = null;

  // モード切り替え武器など、controlsHtml 以外の追加コマンド定義（武器側で guideControls を書けばそちらを優先）
  const EXTRA_CONTROLS = {
    puppet: [
      { action: '【傀儡操作中】蒼穹光線 (Ⅰ~Ⅲ)', keyHtml: '<span class="key">J</span>' },
      { action: '【傀儡操作中】戦禍の唄 (全体バフ/回復)', keyHtml: '<span class="key">K</span>' },
      { action: '【傀儡操作中】傀儡秘奥義・必殺技 (共鳴100)', keyHtml: '<span class="key">L</span>' },
      { action: '【傀儡操作中】本体へ操作帰還', keyHtml: '<span class="key">P</span>' }
    ]
  };

  // 各武器の補足解説（将来新武器を追加するとき、武器データ側に guideDetails を書けば自動反映）
  const DEFAULT_NOTES = {
    longsword: [
      '通常斬り(J)を当てると練気ゲージ（赤ゲージ）が溜まり、気刃斬り(K)の3段目ヒットでオーラ色（無→白→黄→赤）が上昇。',
      '見切り斬り(L)は約1秒間大きく後退する無敵中に敵の攻撃を見切り（青い閃光）、続く踏み込み斬りを当てるとオーラ色が1段階アップ。',
      'オーラが白以上のとき兜割(P)で色を1段階消費して高威力の多段落下斬りを放ちます。'
    ],
    puppet: [
      '本体操作中は J 長押しでダメージ50%軽減の強化ガード。P で傀儡と本体の操作を切り替えます。',
      '傀儡操作中の蒼穹光線(J)ヒットで共鳴ゲージ（青ゲージ）が溜まり、100で必殺技(L)が発動可能になります。',
      '戦禍の唄(K)は味方全員に「攻撃UP / 防御UP / HP回復」のいずれかの支援効果を付与します。'
    ],
    lance: [
      '3段突き(J)は3発目の威力が特に高く、隙が少ない堅実な主力攻撃です。',
      'ジャストガード(K)は成功でダメージ完全無効＋自動反撃。失敗すると2秒間の硬直が発生するためタイミング重視。',
      '突進(L)中はスタミナを消費して連続ヒットし、再度 L または J でフィニッシュ突きに派生します。'
    ],
    tonfa: [
      '空中で J を押すと高度を保ったまま高速突進し、ヒットすると最大3連撃まで往復派生できます。',
      'K で覇龍化をON/OFF。HPが徐々に減る代わりに攻撃力が1.5倍になります（HP30以下で自動解除）。',
      '連撃で龍気ゲージを100まで溜めると、P で気絶値+65の零距離大爆発「龍気穿撃」を放てます。'
    ],
    staff: [
      '魔力ゲージの最大値は「防御力の1/2」（開始時は満タン）。J の近接杖殴りを当てたときのみ魔力が回復します。',
      'K は属性魔法 / 全体回復 / 拘束罠、L は魔法陣（召喚陣・強化陣・足止め陣）を設置します。',
      'P 長押しで属性ごとの3段階チャージ大魔法（火:紅蓮爆発 / 雷:紫雷天穿 / 氷:絶対零度 など）を放ちます。'
    ],
  };

  function getWeaponTypes() {
    const DB = window.GAME_DB;
    if (!DB || !DB.weaponTypes) return [];
    return Array.isArray(DB.weaponTypes)
      ? DB.weaponTypes
      : Object.values(DB.weaponTypes);
  }

  function parseControls(wt) {
    const baseRows = wt.controlsHtml
      ? wt.controlsHtml
          .split('｜')
          .map(s => s.trim())
          .filter(Boolean)
          .map(item => {
            const idx = item.indexOf(':');
            if (idx === -1) return { action: item, keyHtml: '' };
            return {
              action: item.slice(0, idx).trim(),
              keyHtml: item.slice(idx + 1).trim()
            };
          })
      : [];

    const extraRows = wt.guideControls || EXTRA_CONTROLS[wt.key] || [];
    return [...baseRows, ...extraRows];
  }

  function renderGuideModal() {
    const tabsEl = document.getElementById('guide-weapon-tabs');
    const bodyEl = document.getElementById('guide-weapon-body');
    if (!tabsEl || !bodyEl) return;

    const types = getWeaponTypes();
    if (types.length === 0) {
      tabsEl.innerHTML = '';
      bodyEl.innerHTML = '<div style="color:#94a3b8;">武器種データが見つかりません。</div>';
      return;
    }

    // 現在装備中の武器種があれば初期選択にする
    if (!selectedKey || (selectedKey !== '__ALL__' && !types.some(t => t.key === selectedKey))) {
      const equippedId = window.SAVE && window.SAVE.data && window.SAVE.data.equippedWeaponId;
      const equippedWpn = window.GAME_DB && window.GAME_DB.weapons && window.GAME_DB.weapons.find(w => w.id === equippedId);
      selectedKey = (equippedWpn && types.some(t => t.key === equippedWpn.type))
        ? equippedWpn.type
        : types[0].key;
    }

    // 1. タブボタン自動生成（全武器表示＋各武器種）
    tabsEl.innerHTML = '';
    const allBtn = document.createElement('button');
    allBtn.className = 'btn small' + (selectedKey === '__ALL__' ? ' primary' : '');
    allBtn.textContent = `一覧表示 (${types.length}武器種)`;
    allBtn.onclick = () => {
      selectedKey = '__ALL__';
      renderGuideModal();
    };
    tabsEl.appendChild(allBtn);

    for (const wt of types) {
      const btn = document.createElement('button');
      btn.className = 'btn small' + (selectedKey === wt.key ? ' primary' : '');
      btn.textContent = wt.label || wt.key;
      btn.onclick = () => {
        selectedKey = wt.key;
        renderGuideModal();
      };
      tabsEl.appendChild(btn);
    }

    // 2. 本体描画
    const targetList = selectedKey === '__ALL__'
      ? types
      : types.filter(wt => wt.key === selectedKey);

    bodyEl.innerHTML = targetList.map(wt => {
      const rows = parseControls(wt);
      const notes = wt.guideDetails || DEFAULT_NOTES[wt.key] || [];
      const speedText = wt.moveSpeed ? `移動速度: ${wt.moveSpeed}` : '';

      const rowsHtml = rows.length > 0
        ? rows.map(r => `
            <tr style="border-bottom:1px solid #1e293b;">
              <td style="padding:9px 12px; color:#f8fafc; font-weight:bold; width:46%;">${r.action}</td>
              <td style="padding:9px 12px; color:#38bdf8;">${r.keyHtml}</td>
            </tr>
          `).join('')
        : `<tr><td colspan="2" style="padding:10px; color:#cbd5e1;">${wt.controlsHtml || '操作データ未登録'}</td></tr>`;

      const notesHtml = notes.length > 0
        ? `<div style="margin-top:10px; padding:10px 12px; background:#0f172a; border-left:3px solid #38bdf8; border-radius:4px; font-size:0.85rem; color:#cbd5e1; line-height:1.6;">
            <div style="color:#7dd3fc; font-weight:bold; margin-bottom:4px;">💡 立ち回り・特徴メモ</div>
            <ul style="margin:0; padding-left:18px;">
              ${notes.map(n => `<li>${n}</li>`).join('')}
            </ul>
          </div>`
        : '';

      return `
        <div style="background:#1b2232; border:1px solid #334155; border-radius:8px; padding:14px 16px; margin-bottom:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <strong style="font-size:1.05rem; color:#f6c453;">⚔️ ${wt.label || wt.key}</strong>
            <span style="font-size:0.8rem; color:#94a3b8;">${speedText}</span>
          </div>
          <table style="width:100%; border-collapse:collapse; background:#111622; border-radius:6px; overflow:hidden; font-size:0.9rem;">
            <thead>
              <tr style="background:#1e293b; color:#94a3b8; text-align:left; font-size:0.8rem;">
                <th style="padding:7px 12px;">アクション / 技名</th>
                <th style="padding:7px 12px;">入力コマンド</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          ${notesHtml}
        </div>
      `;
    }).join('');
  }

  function toggleGuideModal(forceState) {
    const modal = document.getElementById('weapon-guide-modal');
    if (!modal) return;
    const isOpen = modal.style.display === 'flex';
    const nextOpen = typeof forceState === 'boolean' ? forceState : !isOpen;

    if (nextOpen) {
      const weakModal = document.getElementById('weakness-modal');
      if (weakModal) weakModal.style.display = 'none';
      renderGuideModal();
      modal.style.display = 'flex';
    } else {
      modal.style.display = 'none';
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    const openBtn = document.getElementById('btn-open-guide');
    const closeBtn = document.getElementById('btn-close-guide');
    const modal = document.getElementById('weapon-guide-modal');

    if (openBtn) openBtn.addEventListener('click', () => toggleGuideModal(true));
    if (closeBtn) closeBtn.addEventListener('click', () => toggleGuideModal(false));
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) toggleGuideModal(false);
      });
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'F4') {
      e.preventDefault();
      toggleGuideModal();
    } else if (e.code === 'Escape') {
      const modal = document.getElementById('weapon-guide-modal');
      if (modal && modal.style.display === 'flex') {
        toggleGuideModal(false);
      }
    }
  });

  window.WEAPON_GUIDE = {
    refresh: renderGuideModal,
    toggle: toggleGuideModal
  };
})();