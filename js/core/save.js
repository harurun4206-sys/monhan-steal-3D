/**
 * save.js
 * セーブデータ管理（装備構成・クリア状況・設定の自動保存）
 */
(function () {
  const SAVE_KEY = 'HUNTING_ACTION_SAVE_V1';

  const SAVE = window.SAVE = {
    data: {
      hunterName: 'Hunter',
      zenny: 1000,
      equip: {
        weaponType: 'longsword',
        weaponId: '',
        armors: {
          head: '',
          chest: '',
          arms: '',
          waist: '',
          legs: ''
        }
      },
      clearedQuests: []
    }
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
        SAVE.data.equip = Object.assign(
          { weaponType: 'longsword', weaponId: '', armors: { head: '', chest: '', arms: '', waist: '', legs: '' } },
          parsed.equip || {}
        );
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
})();