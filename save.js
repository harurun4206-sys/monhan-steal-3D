/**
 * save.js
 * セーブデータ管理（装備構成・クリア状況・設定の自動保存）
 */
(function () {
  const SAVE_KEY = 'HUNTING_ACTION_SAVE_V1';

  const SAVE = window.SAVE = {
    data: {
      hunterName: 'Hunter',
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