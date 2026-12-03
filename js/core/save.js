/**
 * save.js
 * セーブデータ管理（装備構成・クリア状況・設定の自動保存）
 */
(function () {
  const SAVE_KEY = 'HUNTING_ACTION_SAVE_V1';

  // HR必要ポイントテーブル（1→2:500, 2→3:1500, 3→4:2500, 4→5:5000, 5→6:6500, 6→7:8000, 7～:各8000）
  const HR_NEXT_POINTS = {
    1: 500,
    2: 1500,
    3: 2500,
    4: 5000,
    5: 6500,
    6: 8000
  };

  const SAVE = window.SAVE = {
    data: {
      hunterName: 'Hunter',
      zenny: 1000,
      hr: 1,
      hrPoints: 0,
      mr: 0, // 0 = 未解放（☆8到達で MR 1 解放）
      mrPoints: 0,
      equip: {
        weaponType: 'longsword',
        weaponId: '',
        armors: {
          head: '',
          chest: '',
          arms: '',
          waist: '',
          legs: '',
          charm: ''
        }
      },
      craftedCharms: [],
      clearedQuests: []
    }
  };

  SAVE.getRequiredHrPoints = function (currentHr) {
    const hr = Math.max(1, Math.floor(currentHr || 1));
    return HR_NEXT_POINTS[hr] || 8000;
  };

  SAVE.getRequiredMrPoints = function () {
    return 8000;
  };

  // 現在のHRで昇格キークエストが解放条件を満たしているか
  SAVE.isHrPromotionReady = function () {
    const hr = SAVE.data.hr || 1;
    const req = SAVE.getRequiredHrPoints(hr);
    return (SAVE.data.hrPoints || 0) >= req;
  };

  // クエストクリア時のHR / MRポイント付与（昇格クエストは0pt、☆1～7はHRpt、☆8～10はMRpt）
  SAVE.grantQuestRankPoints = function (quest) {
    if (!quest || quest.isKeyQuest) {
      return { type: 'none', gained: 0, unlockedKey: false, mrUp: false };
    }

    const star = typeof quest.star === 'number' ? quest.star : 1;
    const pts = Math.max(0, Math.floor(quest.rankPoints || 0));
    if (pts <= 0) return { type: 'none', gained: 0, unlockedKey: false, mrUp: false };

    // ☆8～10はMRポイント（☆8をやってもHRポイントはもらえない）
    if (star >= 8) {
      if ((SAVE.data.mr || 0) < 1) return { type: 'none', gained: 0, unlockedKey: false, mrUp: false };
      SAVE.data.mrPoints = (SAVE.data.mrPoints || 0) + pts;
      const reqMr = SAVE.getRequiredMrPoints();
      let mrUp = false;
      while (SAVE.data.mrPoints >= reqMr) {
        SAVE.data.mrPoints -= reqMr;
        SAVE.data.mr += 1;
        mrUp = true;
      }
      SAVE.save();
      return { type: 'mr', gained: pts, unlockedKey: false, mrUp };
    }

    // ☆1～7はHRポイント（すでに昇格条件を満たしている場合はポイント上限で待機）
    const curHr = SAVE.data.hr || 1;
    const reqHr = SAVE.getRequiredHrPoints(curHr);
    const wasReady = (SAVE.data.hrPoints || 0) >= reqHr;
    if (wasReady) {
      return { type: 'hr', gained: 0, unlockedKey: false, mrUp: false };
    }

    SAVE.data.hrPoints = Math.min(reqHr, (SAVE.data.hrPoints || 0) + pts);
    const nowReady = SAVE.data.hrPoints >= reqHr;
    SAVE.save();
    return { type: 'hr', gained: pts, unlockedKey: nowReady, mrUp: false };
  };

  // HR昇格キークエスト達成時のランクアップ処理（☆8解放到達で MR 1 も解放）
  SAVE.promoteHunterRank = function (targetHr) {
    const nextHr = Math.max((SAVE.data.hr || 1) + 1, targetHr || ((SAVE.data.hr || 1) + 1));
    SAVE.data.hr = nextHr;
    SAVE.data.hrPoints = 0;
    let unlockedMr = false;
    if (nextHr >= 8 && (SAVE.data.mr || 0) < 1) {
      SAVE.data.mr = 1;
      SAVE.data.mrPoints = 0;
      unlockedMr = true;
    }
    SAVE.save();
    return { newHr: SAVE.data.hr, unlockedMr };
  };

  SAVE.load = function () {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        SAVE.data = Object.assign(SAVE.data, parsed);
        if (typeof SAVE.data.zenny !== 'number' || Number.isNaN(SAVE.data.zenny)) {
          SAVE.data.zenny = 1000;
        }
        if (typeof SAVE.data.hr !== 'number' || SAVE.data.hr < 1) SAVE.data.hr = 1;
        if (typeof SAVE.data.hrPoints !== 'number' || SAVE.data.hrPoints < 0) SAVE.data.hrPoints = 0;
        if (typeof SAVE.data.mr !== 'number' || SAVE.data.mr < 0) SAVE.data.mr = 0;
        if (typeof SAVE.data.mrPoints !== 'number' || SAVE.data.mrPoints < 0) SAVE.data.mrPoints = 0;

        SAVE.data.equip = Object.assign(
          { weaponType: 'longsword', weaponId: '', armors: { head: '', chest: '', arms: '', waist: '', legs: '', charm: '' } },
          parsed.equip || {}
        );
        if (!Array.isArray(SAVE.data.craftedCharms)) {
          SAVE.data.craftedCharms = [];
        }
        if (window.GAME_DB && typeof window.GAME_DB.registerArmor === 'function') {
          window.GAME_DB.registerArmor(SAVE.data.craftedCharms);
        }
      }
    } catch (e) {
      console.warn('Save load skipped:', e);
    }
    SAVE.ensureValidEquipment();
  };

  SAVE.addZenny = function (amount) {
    const add = Math.max(0, Math.floor(amount || 0));
    SAVE.data.zenny = (SAVE.data.zenny || 0) + add;
    SAVE.save();
    return SAVE.data.zenny;
  };

  SAVE.spendZenny = function (amount) {
    const cost = Math.max(0, Math.floor(amount || 0));
    if ((SAVE.data.zenny || 0) < cost) return false;
    SAVE.data.zenny -= cost;
    SAVE.save();
    return true;
  };

  SAVE.save = function () {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE.data));
    } catch (e) {
      console.warn('Save write failed:', e);
    }
  };

  // 未装備や削除済みIDになっていた場合に利用可能な初期装備へ自動補正
  SAVE.ensureValidEquipment = function () {
    const DB = window.GAME_DB;
    const typeKeys = Object.keys(DB.weaponTypes);
    if (typeKeys.length > 0 && !DB.weaponTypes[SAVE.data.equip.weaponType]) {
      SAVE.data.equip.weaponType = typeKeys[0];
    }
    const matchingWeapons = DB.weapons.filter(w => w.type === SAVE.data.equip.weaponType);
    if (matchingWeapons.length > 0 && !matchingWeapons.some(w => w.id === SAVE.data.equip.weaponId)) {
      SAVE.data.equip.weaponId = matchingWeapons[0].id;
    }
  };

  SAVE.markQuestCleared = function (questId) {
    if (!SAVE.data.clearedQuests.includes(questId)) {
      SAVE.data.clearedQuests.push(questId);
      SAVE.save();
    }
  };

  SAVE.deleteCraftedCharm = function (charmId) {
    if (!Array.isArray(SAVE.data.craftedCharms)) return false;
    const idx = SAVE.data.craftedCharms.findIndex(c => c.id === charmId);
    if (idx < 0) return false;
    SAVE.data.craftedCharms.splice(idx, 1);

    if (SAVE.data.equip && SAVE.data.equip.armors && SAVE.data.equip.armors.charm === charmId) {
      SAVE.data.equip.armors.charm = '';
    }
    if (window.GAME_DB && Array.isArray(window.GAME_DB.armors)) {
      const dbIdx = window.GAME_DB.armors.findIndex(a => a.id === charmId);
      if (dbIdx >= 0) window.GAME_DB.armors.splice(dbIdx, 1);
    }
    SAVE.save();
    return true;
  };
})();