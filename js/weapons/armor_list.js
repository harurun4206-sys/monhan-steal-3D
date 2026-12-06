/**
 * armor_list.js
 * 全防具データ一覧（部位・防御力・発動スキル・解説）
 */
(function () {
  const DB = window.GAME_DB;
  if (!DB) return;

  // --- 【製作者モード専用】デバッグ検証防具（合計防御力1000） ---
  DB.registerArmor([
    { id: 'chk_head',  slot: 'head',  name: 'Check①', defense: 200, devOnly: true },
    { id: 'chk_chest', slot: 'chest', name: 'Check②', defense: 200, devOnly: true },
    { id: 'chk_arms',  slot: 'arms',  name: 'Check③', defense: 200, devOnly: true },
    { id: 'chk_waist', slot: 'waist', name: 'Check④', defense: 200, devOnly: true },
    { id: 'chk_legs',  slot: 'legs',  name: 'Check⑤', defense: 200, devOnly: true }
  ]);

  // =========================================================
  // ここから下に新防具シリーズを追加していきます
  // =========================================================
  // --- 【初期防具】ハンターシリーズ（防御力 各5 / 計25） ---
  DB.registerArmor([
    {
      id: 'hunter_head',
      slot: 'head',
      name: 'ハンターヘルム',
      defense: 5,
      skills: { attack: 1 },
      desc: '使い込まれた革と鉄の補強板で作られた狩人用の頭防具。'
    },
    {
      id: 'hunter_chest',
      slot: 'chest',
      name: 'ハンターメイル',
      defense: 5,
      skills: { health_boost: 1 },
      desc: '動きやすさと堅牢さを両立した狩人用の胴鎧。'
    },
    {
      id: 'hunter_arms',
      slot: 'arms',
      name: 'ハンターアーム',
      defense: 5,
      skills: { critical_eye: 1 },
      desc: '武器の取り回しを妨げない軽快な革製籠手。'
    },
    {
      id: 'hunter_waist',
      slot: 'waist',
      name: 'ハンターコイル',
      defense: 5,
      skills: { attack: 1 },
      desc: '狩猟道具を携行するための丈夫な腰当てとポーチ。'
    },
    {
      id: 'hunter_legs',
      slot: 'legs',
      name: 'ハンターグリーヴ',
      defense: 5,
      skills: { critical_boost: 1 },
      desc: '悪路でも踏ん張りが効く実戦仕様の脚絆と靴。'
    }
  ]);

  // --- 【☆1 岩猪竜】ガルバンゴシリーズ（防御力 各10 / 計50） ---
  DB.registerArmor([
    {
      id: 'garbango_head',
      slot: 'head',
      name: 'ガルバンゴヘルム',
      defense: 10,
      skills: { defense_boost: 1, attack: 1 },
      craft: {
        zenny: 400,
        materials: { garbango_hide: 2, garbango_scale: 1 }
      },
      desc: '岩猪竜の硬質な頭殻と湾曲した牙を加工した重厚な兜。'
    },
    {
      id: 'garbango_chest',
      slot: 'chest',
      name: 'ガルバンゴメイル',
      defense: 10,
      skills: { defense_boost: 1, health_boost: 1 },
      craft: {
        zenny: 500,
        materials: { garbango_hide: 3, garbango_scale: 1 }
      },
      desc: '背中の苔むした岩甲殻を重ね合わせた、打撃に強い胸鎧。'
    },
    {
      id: 'garbango_arms',
      slot: 'arms',
      name: 'ガルバンゴアーム',
      defense: 10,
      skills: { attack: 1, resentment: 1 },
      craft: {
        zenny: 400,
        materials: { garbango_hide: 2 }
      },
      desc: '岩砕きの突進を支える前脚の甲殻を転用した剛腕の籠手。'
    },
    {
      id: 'garbango_waist',
      slot: 'waist',
      name: 'ガルバンゴコイル',
      defense: 10,
      skills: { health_boost: 1 },
      craft: {
        zenny: 400,
        materials: { garbango_hide: 2, garbango_scale: 1 }
      },
      desc: '分厚い剛毛皮で腰回りを保護し、体勢崩れを防ぐ腰当て。'
    },
    {
      id: 'garbango_legs',
      slot: 'legs',
      name: 'ガルバンゴグリーヴ',
      defense: 10,
      skills: { defense_boost: 1 },
      craft: {
        zenny: 400,
        materials: { garbango_hide: 2 }
      },
      desc: '岩場でもビクともしない蹄の踏ん張りを再現した重装脚甲。'
    }
  ]);

  // --- 【☆1 熔殻蛙】マグナログシリーズ（防御力 各10 / 計50） ---
  DB.registerArmor([
    {
      id: 'magnalog_head',
      slot: 'head',
      name: 'マグナログヘルム',
      defense: 10,
      skills: { fire_res: 1, fire_attack: 1 },
      craft: {
        zenny: 400,
        materials: { magnalog_hide: 2, magnalog_scale: 1 }
      },
      desc: '黒曜石の熔殻を鍛え上げた頭兜。内側に熱を遮断する断熱層を持つ。'
    },
    {
      id: 'magnalog_chest',
      slot: 'chest',
      name: 'マグナログメイル',
      defense: 10,
      skills: { fire_res: 1, peak_performance: 1 },
      craft: {
        zenny: 500,
        materials: { magnalog_hide: 3, magnalog_scale: 1 }
      },
      desc: '炉心の熱量を脈動として循環させ、装者の集中力を極限まで高める胸鎧。'
    },
    {
      id: 'magnalog_arms',
      slot: 'arms',
      name: 'マグナログアーム',
      defense: 10,
      skills: { fire_attack: 1, peak_performance: 1 },
      craft: {
        zenny: 400,
        materials: { magnalog_hide: 2 }
      },
      desc: '灼熱の溶岩弾を受け止める厚い黒曜鱗で覆われた重籠手。'
    },
    {
      id: 'magnalog_waist',
      slot: 'waist',
      name: 'マグナログコイル',
      defense: 10,
      skills: { fire_res: 1, health_boost: 1 },
      craft: {
        zenny: 400,
        materials: { magnalog_hide: 2, magnalog_scale: 1 }
      },
      desc: '火山帯の熱気から身体を守り、生命力を底上げする耐熱腰当て。'
    },
    {
      id: 'magnalog_legs',
      slot: 'legs',
      name: 'マグナロググリーヴ',
      defense: 10,
      skills: { health_boost: 1 },
      craft: {
        zenny: 400,
        materials: { magnalog_hide: 2 }
      },
      desc: '熔岩の地面を踏みしめてもびくともしない重厚な黒曜脚甲。'
    }
  ]);

  // --- 【☆1 帆跳竜】トルナガルシリーズ（防御力 各10 / 計50・傀儡特化） ---
  DB.registerArmor([
    {
      id: 'tornagal_head',
      slot: 'head',
      name: 'トルナガルヘルム',
      defense: 10,
      skills: { puppet_repair: 1, critical_eye: 1 },
      craft: {
        zenny: 400,
        materials: { tornagal_hide: 2, tornagal_scale: 1 }
      },
      desc: '風の流れを敏感に捉える帆膜飾り付きの頭兜。遠隔の傀儡との同調精度を高める。'
    },
    {
      id: 'tornagal_chest',
      slot: 'chest',
      name: 'トルナガルメイル',
      defense: 10,
      skills: { puppet_repair: 1, stamina_surge: 1 },
      craft: {
        zenny: 500,
        materials: { tornagal_hide: 3, tornagal_scale: 1 }
      },
      desc: '空気抵抗を極限まで減らした軽装胸鎧。傀儡操作中の本体防御や回避を軽やかに支える。'
    },
    {
      id: 'tornagal_arms',
      slot: 'arms',
      name: 'トルナガルアーム',
      defense: 10,
      skills: { puppet_repair: 1, critical_eye: 1 },
      craft: {
        zenny: 400,
        materials: { tornagal_hide: 2 }
      },
      desc: '繊細な魔導糸の制御に適した指先の自由度が高い軽量籠手。'
    },
    {
      id: 'tornagal_waist',
      slot: 'waist',
      name: 'トルナガルコイル',
      defense: 10,
      skills: { stamina_surge: 1, divine_blessing: 1 },
      craft: {
        zenny: 400,
        materials: { tornagal_hide: 2, tornagal_scale: 1 }
      },
      desc: '疾風の加護を宿した帆布の腰飾り。乱戦の中でも息切れせず立ち回れる。'
    },
    {
      id: 'tornagal_legs',
      slot: 'legs',
      name: 'トルナガルグリーヴ',
      defense: 10,
      skills: {},
      craft: {
        zenny: 400,
        materials: { tornagal_hide: 2 }
      },
      desc: '跳躍の衝撃を和らげるバネ構造を備えた軽快な脚甲。'
    }
  ]);

  // --- 【☆1 空翔の羽竜】メテオルスシリーズ（防御力 各10 / 計50・魔法の杖特化） ---
  DB.registerArmor([
    {
      id: 'meteorus_head',
      slot: 'head',
      name: 'メテオルスヘルム',
      defense: 10,
      skills: { mana_circulation: 1, element_damage: 1 },
      craft: {
        zenny: 400,
        materials: { meteorus_hide: 2, meteorus_scale: 1 }
      },
      desc: '星光を宿す羽飾りが大気中の魔力を集束させ、術者の精神を研ぎ澄ます頭冠。'
    },
    {
      id: 'meteorus_chest',
      slot: 'chest',
      name: 'メテオルスメイル',
      defense: 10,
      skills: { mana_circulation: 1, defense_boost: 1 },
      craft: {
        zenny: 500,
        materials: { meteorus_hide: 3, meteorus_scale: 1 }
      },
      desc: '蒼い風切羽を幾重にも重ねた魔導胸鎧。高い魔力容量と軽快さを両立する。'
    },
    {
      id: 'meteorus_arms',
      slot: 'arms',
      name: 'メテオルスアーム',
      defense: 10,
      skills: { mana_circulation: 1, element_damage: 1 },
      craft: {
        zenny: 400,
        materials: { meteorus_hide: 2 }
      },
      desc: '杖先へ属性魔力を滞りなく流し込む紋様が刻まれた魔導籠手。'
    },
    {
      id: 'meteorus_waist',
      slot: 'waist',
      name: 'メテオルスコイル',
      defense: 10,
      skills: { defense_boost: 1, critical_boost: 1 },
      craft: {
        zenny: 400,
        materials: { meteorus_hide: 2, meteorus_scale: 1 }
      },
      desc: '夜空を駆ける羽竜の尾羽を模した腰飾り。魔力陣の展開時に鋭い一撃を導く。'
    },
    {
      id: 'meteorus_legs',
      slot: 'legs',
      name: 'メテオルスグリーヴ',
      defense: 10,
      skills: {},
      craft: {
        zenny: 400,
        materials: { meteorus_hide: 2 }
      },
      desc: '星降る高原の風を纏い、詠唱の合間も軽やかにステップを踏める翼脚甲。'
    }
  ]);

  // --- 【☆1 大砂の耳獣】サンドラーヴシリーズ（防御力 各10 / 計50・対雷汎用装備） ---
  DB.registerArmor([
    {
      id: 'sandrave_head',
      slot: 'head',
      name: 'サンドラーヴヘルム',
      defense: 10,
      skills: { thunder_res: 1, attack: 1 },
      craft: {
        zenny: 400,
        materials: { sandrave_hide: 2, sandrave_scale: 1 }
      },
      desc: '大きな耳を模した砂色の頭兜。微弱な静電気を砂粒へと逃がし、装者の闘志を高める。'
    },
    {
      id: 'sandrave_chest',
      slot: 'chest',
      name: 'サンドラーヴメイル',
      defense: 10,
      skills: { thunder_res: 1, health_boost: 1 },
      craft: {
        zenny: 500,
        materials: { sandrave_hide: 3, sandrave_scale: 1 }
      },
      desc: '絶縁性に優れた乾いた毛皮で裏打ちされた胸鎧。落雷の衝撃をも和らげる。'
    },
    {
      id: 'sandrave_arms',
      slot: 'arms',
      name: 'サンドラーヴアーム',
      defense: 10,
      skills: { attack: 1, critical_eye: 1 },
      craft: {
        zenny: 400,
        materials: { sandrave_hide: 2 }
      },
      desc: '砂嵐の中でも正確な武器捌きを可能にする、しなやかな革製の籠手。'
    },
    {
      id: 'sandrave_waist',
      slot: 'waist',
      name: 'サンドラーヴコイル',
      defense: 10,
      skills: { thunder_res: 1 },
      craft: {
        zenny: 400,
        materials: { sandrave_hide: 2, sandrave_scale: 1 }
      },
      desc: '地面へ電流を逃がすアース構造を備えた砂獣の腰当て。'
    },
    {
      id: 'sandrave_legs',
      slot: 'legs',
      name: 'サンドラーヴグリーヴ',
      defense: 10,
      skills: {},
      craft: {
        zenny: 400,
        materials: { sandrave_hide: 2 }
      },
      desc: '深い流砂の上でも足を取られず踏み込める軽快な砂獣脚甲。'
    }
  ]);
})();