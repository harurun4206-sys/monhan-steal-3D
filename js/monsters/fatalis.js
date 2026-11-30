/**
 * js/monsters/fatalis.js
 * 下位 ★1 クエスト登録ファイル（追加モンスターデータの自動読込も担当）
 */
(function () {
  // index.htmlを編集せずにモンスター定義ファイルを自動読み込み
  for (const file of ['garbango.js', 'tornagal.js', 'magnalog.js', 'meteorus.js', 'miraboreas.js']) {
    if (!document.querySelector(`script[src*="${file}"]`)) {
      const s = document.createElement('script');
      s.src = `js/monsters/${file}`;
      s.onload = () => {
        const navQuest = document.getElementById('btn-nav-quest');
        if (navQuest && navQuest.classList.contains('active')) {
          navQuest.click();
        }
      };
      document.body.appendChild(s);
    }
  }

  const DB = window.GAME_DB;

  // ==========================================
  // ☆1 クエスト一覧（rewardZenny省略時は1000z自動適用）
  // ==========================================

  // 1. 岩猪竜 ガルバンゴ（「大地を穿つ牙」）
  DB.registerQuest({
    id: 'q_garbango_01',
    vol: 1,
    rank: '☆1',
    title: '大地を穿つ牙',
    tag: 'GARBANGO HUNT',
    bgTheme: 'forest',
    timeLimitSec: 600,
    maxCarts: 3,
    desc: '森の奥や岩場に棲む岩猪竜ガルバンゴの狩猟。地面を2回かいたら直線突進の合図。壁に激突させると大きな隙が生まれる。',
    targets: [
      { species: 'garbango', spawnX: 820, spawnZ: 0, hpMult: 5.2632, atkMult: 1.0 }
    ]
  });

  // 2. 帆跳竜 トルナガル（「大空を舞う風の跳躍者」）
  DB.registerQuest({
    id: 'q_tornagal_01',
    vol: 2,
    rank: '☆1',
    title: '大空を舞う風の跳躍者',
    tag: 'TORNAGAL HUNT',
    bgTheme: 'forest',
    timeLimitSec: 600,
    maxCarts: 3,
    desc: '背中に大きな帆状の膜を持つ飛竜トルナガルの狩猟。長い後脚で高く跳び滑空攻撃を仕掛けるが、着地や突進のあとには大きな隙ができる。',
    targets: [
      { species: 'tornagal', spawnX: 840, spawnZ: 0, hpMult: 4.762, atkMult: 1.0 }
    ]
  });

  // 3. 熔殻蛙 マグナログ（「黒曜の炉心、目覚める時」）
  DB.registerQuest({
    id: 'q_magnalog_01',
    vol: 3,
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

  // 4. 空翔の羽竜 メテオルス（「空翔る羽の試練」）
  DB.registerQuest({
    id: 'q_meteorus_01',
    vol: 4,
    rank: '☆1',
    title: '空翔る羽の試練',
    tag: 'METEORUS HUNT',
    bgTheme: 'forest',
    timeLimitSec: 600,
    maxCarts: 3,
    desc: '夜空を纏いし、空の狩人――草原や高原の上空を舞う鳥竜種メテオルスの狩猟。空中での急旋回や急降下攻撃を仕掛けるが、着地後に大きな隙が生まれる。',
    targets: [
      { species: 'meteorus', spawnX: 840, spawnZ: 0, hpMult: 1.0, atkMult: 1.0 }
    ]
  });
})();