export const SCHEMA_VERSION = 1;

export const BASE_SHOTS = 3;
export const MAX_SHOTS = 100;

export const ALLOWED_TYPES = [
  'chrysanthemum',
  'peony',
  'willow',
  'crossette',
  'shiniri',
  'kamuro',
  'double',
  'ring',
  'strobe',
  'palm',
  'dahlia',
  'yaeshin',
  'hosoYanagi',
  'bunpo',
  'hachi',
  'hiyusei',
  'hanarai',
  'toraNoO',
  // Special varieties unlocked via Ch.5 survey combinations
  'mangekyo',
  'senrin',
  'saturn',
  'mizuhanabi',
];

export const VARIETY_PROGRESSION = [
  'chrysanthemum', // base 1
  'peony',         // base 2
  'willow',        // 3
  'crossette',     // 4
  'shiniri',       // 5
  'kamuro',        // 6
  'double',        // 7
  'ring',          // 8
  'strobe',        // 9
  'palm',          // 10
  'dahlia',        // 11
  'yaeshin',       // 12
  'hosoYanagi',    // 13
  'bunpo',         // 14
  'hachi',         // 15
  'hiyusei',       // 16
  'hanarai',       // 17
  'toraNoO',       // 18 (Lv.8 MAX!)
];

export const SECRET_TYPES = ['mangekyo', 'senrin', 'saturn', 'mizuhanabi'];

export const ALLOWED_GO = [3, 4, 5, 6, 7, 8, 10];
export const ALLOWED_LANES = ['left', 'center', 'right'];
export const ALLOWED_PALETTES = [
  'pink',
  'gold',
  'yellow',
  'blue',
  'emerald',
  'purple',
  'crimson',
  'silver',
];

export const TYPE_META = {
  chrysanthemum: { id: 'chrysanthemum', label: '菊', minGo: 3 },
  peony: { id: 'peony', label: '牡丹', minGo: 3 },
  willow: { id: 'willow', label: '柳', minGo: 3 },
  crossette: { id: 'crossette', label: 'クロセット', minGo: 3 },
  shiniri: { id: 'shiniri', label: '芯入菊', minGo: 4 },
  kamuro: { id: 'kamuro', label: '冠菊', minGo: 5 },
  double: { id: 'double', label: '二段咲', minGo: 4 },
  ring: { id: 'ring', label: '輪', minGo: 4 },
  strobe: { id: 'strobe', label: '点滅（ストロボ）', minGo: 3 },
  palm: { id: 'palm', label: '椰子', minGo: 5 },
  dahlia: { id: 'dahlia', label: 'ダリア（大粒）', minGo: 6 },
  yaeshin: { id: 'yaeshin', label: '八重芯菊', minGo: 5 },
  hosoYanagi: { id: 'hosoYanagi', label: '糸柳', minGo: 4 },
  bunpo: { id: 'bunpo', label: '分砲', minGo: 3, maxGo: 6 },
  hachi: { id: 'hachi', label: '蜂', minGo: 3, maxGo: 6 },
  hiyusei: { id: 'hiyusei', label: '飛遊星', minGo: 3, maxGo: 6 },
  hanarai: { id: 'hanarai', label: '花雷', minGo: 3, maxGo: 6 },
  toraNoO: { id: 'toraNoO', label: '虎の尾', minGo: 3, maxGo: 6 },
  mangekyo: { id: 'mangekyo', label: '万華鏡', minGo: 5, secret: true },
  senrin: { id: 'senrin', label: '千輪', minGo: 5, secret: true },
  saturn: { id: 'saturn', label: '土星', minGo: 5, secret: true },
  mizuhanabi: { id: 'mizuhanabi', label: '水上花火', minGo: 3, maxGo: 5, secret: true },
};

export const PALETTE_LABELS = {
  pink: '桃',
  gold: '橙金',
  yellow: '黄白',
  blue: '青',
  emerald: '翠',
  purple: '紫',
  crimson: '紅',
  silver: '銀',
};

export const LANE_LABELS = {
  left: '左岸側',
  center: '中央',
  right: '右岸側',
};

/* ================= Ch.5 Survey (3 choices x 4 questions) ================= */

export const SURVEY_QUESTIONS = [
  {
    id: 'q1',
    title: 'Q1. 今夜の夜空、どの色を多めにしますか？',
    options: [
      {
        id: 'warm',
        label: '赤・桃・橙多め（にぎやかな夏祭り色）',
        hint: '紅・桃・橙金などの暖色系がメインになります',
        taste: 'festival',
      },
      {
        id: 'gold',
        label: '金・銀多め（しっとり黄金の余韻色）',
        hint: '黄金・銀・白金などの落ち着いた光がメインになります',
        taste: 'golden',
      },
      {
        id: 'cool',
        label: '青・緑・紫多め（涼しげな星空の色）',
        hint: '青・翠・紫などの寒色系がメインになります',
        taste: 'starlight',
      },
    ],
  },
  {
    id: 'q2',
    title: 'Q2. プログラムの「時間コース」はどうしますか？',
    options: [
      {
        id: 'sec100',
        label: '100秒コース（序25・中25・目玉25・終25秒）',
        hint: '4幕すべて25秒ずつでテンポ良く展開する100秒コースです',
        rhythm: 'brisk',
        durationSec: 100,
      },
      {
        id: 'sec120',
        label: '120秒コース（中盤45秒）',
        hint: '中盤を45秒に広げて多彩な品目をじっくり味わう120秒コースです',
        rhythm: 'wave',
        durationSec: 120,
      },
      {
        id: 'sec140',
        label: '140秒コース（中盤45秒・終盤45秒）',
        hint: '中盤45秒・終盤45秒でクライマックスまでたっぷり堪能する140秒の大長編です',
        rhythm: 'stately',
        durationSec: 140,
      },
    ],
  },
  {
    id: 'q3',
    title: 'Q3. 今夜の目玉となる「特別仕込み玉」をどれにしますか？',
    options: [
      {
        id: 'mizuhanabi',
        label: '水上花火（川面から半円に咲く目玉玉）',
        hint: '月渡川の水面で扇状に広がる特別仕込み玉を組み込みます',
      },
      {
        id: 'senrin',
        label: '千輪（無数の小花が一斉に弾ける目玉玉）',
        hint: '親玉のあとに夜空いっぱいの小花が咲く特別仕込み玉です',
      },
      {
        id: 'mangekyo',
        label: '万華鏡（多彩な星が宝石のように瞬く目玉玉）',
        hint: '色とりどりの星が一玉に詰まった特別仕込み玉です',
      },
    ],
  },
  {
    id: 'q4',
    title: 'Q4. 大会を締めくくる「クライマックス演出」は？',
    options: [
      {
        id: 'single_grand',
        label: '大玉揃い踏みフィナーレ（大玉を一斉に並べて余韻で締める）',
        hint: '終景で大玉が一斉に並んで夜空を彩る構成になります',
        climaxLabel: '大玉揃い踏みフィナーレ',
      },
      {
        id: 'starmine_rush',
        label: '連発スターマイン（左右から中央へ畳みかけて一斉締め）',
        hint: '終景で左右から中央へ畳みかける連発構成になります',
        climaxLabel: '左右畳みかけ連発→一斉締め',
      },
      {
        id: 'wide_bloom',
        label: 'ワイド同時咲フィナーレ（夜空いっぱいに光を重ねる）',
        hint: '終景で夜空いっぱいに光が広がるワイド同時咲き構成になります',
        climaxLabel: '夜空ワイド同時咲フィナーレ',
      },
    ],
  },
];

export const SECRET_RULES = [
  {
    match: { q3: 'mizuhanabi' },
    type: 'mizuhanabi',
    name: '水上花火',
    reason: '今夜の目玉として選択！月渡川の水面で半円に咲く特別仕掛です。',
  },
  {
    match: { q3: 'senrin' },
    type: 'senrin',
    name: '千輪',
    reason: '今夜の目玉として選択！親玉のあとに無数の小花が一斉に咲きます。',
  },
  {
    match: { q3: 'mangekyo' },
    type: 'mangekyo',
    name: '万華鏡',
    reason: '今夜の目玉として選択！多彩な星が一玉に詰まった秘蔵玉です。',
  },
];

export const TASTES = {
  festival: {
    id: 'festival',
    label: '赤・桃・橙多め（夏祭り色）',
    palettes: ['crimson', 'pink', 'gold', 'yellow', 'crimson', 'gold'],
    lanes: ['left', 'right', 'center', 'left', 'right', 'center'],
    finalePalette: 'crimson',
  },
  golden: {
    id: 'golden',
    label: '金・銀多め（黄金の余韻）',
    palettes: ['gold', 'yellow', 'silver', 'gold', 'silver', 'yellow'],
    lanes: ['center', 'left', 'right', 'center', 'left', 'right'],
    finalePalette: 'gold',
  },
  starlight: {
    id: 'starlight',
    label: '青・緑・紫多め（星空の色）',
    palettes: ['blue', 'emerald', 'purple', 'silver', 'blue', 'emerald'],
    lanes: ['left', 'center', 'right', 'left', 'center', 'right'],
    finalePalette: 'blue',
  },
};

export const CLIMAX_LABELS = {
  single_grand: '大玉揃い踏みフィナーレ',
  starmine_rush: '左右畳みかけ連発→一斉締め',
  wide_bloom: '夜空ワイド同時咲フィナーレ',
};

/* ================= Ch.1 Characters (42 lively shopping-street characters!) ================= */
export const CH1_PEOPLE = [
  // 協賛 (+1点) x15
  { id: 'p_okami', name: '甘味処の女将', quote: '花火応援するよ！', kind: 'good', pts: 1, icon: '🍡' },
  { id: 'p_taisho', name: '食堂の大将', quote: '協賛出すよ！', kind: 'good', pts: 1, icon: '🍜' },
  { id: 'p_yaoya', name: '八百屋の親父', quote: '町を盛り上げよう！', kind: 'good', pts: 1, icon: '🍉' },
  { id: 'p_bakery', name: 'パン屋の店長', quote: '焼きたてと一緒に応援！', kind: 'good', pts: 1, icon: '🥐' },
  { id: 'p_flower', name: '花屋のお姉さん', quote: '夜空にも花を咲かせて！', kind: 'good', pts: 1, icon: '💐' },
  { id: 'p_sento', name: '銭湯の番台さん', quote: '湯上がりに観たいねぇ', kind: 'good', pts: 1, icon: '♨️' },
  { id: 'p_book', name: '本屋の店主', quote: '少ないけど使ってくれ', kind: 'good', pts: 1, icon: '📚' },
  { id: 'p_fish', name: '魚屋の兄ちゃん', quote: '威勢よく上げてくれよ！', kind: 'good', pts: 1, icon: '🐟' },
  { id: 'p_cafe', name: '喫茶店のマスター', quote: '昔の花火、忘れられんよ', kind: 'good', pts: 1, icon: '☕' },
  { id: 'p_barber', name: '床屋の親方', quote: '若いもんが頑張るなら！', kind: 'good', pts: 1, icon: '💈' },
  { id: 'p_tofu', name: '豆腐屋のおばちゃん', quote: '子どもたち喜ぶねぇ', kind: 'good', pts: 1, icon: '🍲' },
  { id: 'p_meat', name: '精肉店の若旦那', quote: 'コロッケ売上で協賛だ！', kind: 'good', pts: 1, icon: '🍖' },
  { id: 'p_bike', name: '自転車屋の兄貴', quote: 'よし、一口乗るぜ！', kind: 'good', pts: 1, icon: '🚲' },
  { id: 'p_stationery', name: '文房具屋の女将', quote: 'ポスター貼っておくよ！', kind: 'good', pts: 1, icon: '✏️' },
  { id: 'p_laundry', name: 'クリーニング店長', quote: '浴衣の季節だもんね！', kind: 'good', pts: 1, icon: '👘' },

  // 特別協賛 (+2点) x10
  { id: 'p_danna', name: '老舗呉服の旦那', quote: '特別協賛しよう！', kind: 'great', pts: 2, icon: '🏮' },
  { id: 'p_shacho', name: '地元工務店の社長', quote: 'ドカンと協賛だ！', kind: 'great', pts: 2, icon: '✨' },
  { id: 'p_sake', name: '造り酒屋の当主', quote: '大玉を頼んだぞ！', kind: 'great', pts: 2, icon: '🍶' },
  { id: 'p_hotel', name: '駅前ホテル支配人', quote: '観光の目玉にぜひ！', kind: 'great', pts: 2, icon: '🏨' },
  { id: 'p_ryotei', name: '川辺料亭の女将', quote: '特別枠でお出しします', kind: 'great', pts: 2, icon: '🌸' },
  { id: 'p_bank', name: '地元銀行の支店長', quote: '地域振興に特別協賛！', kind: 'great', pts: 2, icon: '🏦' },
  { id: 'p_stationmaster', name: '月渡駅の駅長さん', quote: '臨時列車も出すぞ！', kind: 'great', pts: 2, icon: '🚃' },
  { id: 'p_chair', name: '商店街組合の会長', quote: '100発取り戻そう！', kind: 'great', pts: 2, icon: '🎖️' },
  { id: 'p_wagashi', name: '銘菓本舗の会長', quote: '祝儀を弾むぞ！', kind: 'great', pts: 2, icon: '🍵' },
  { id: 'p_patron', name: '花火好きの資産家', quote: '大玉の分も任せて！', kind: 'great', pts: 2, icon: '💎' },

  // 通行人 (-1秒) x10
  { id: 'p_busy', name: '急ぐ通勤客', quote: '電車に遅れる〜！', kind: 'bad', pts: 0, icon: '💼' },
  { id: 'p_tourist', name: '道に迷った旅人', quote: '駅はどっち？', kind: 'bad', pts: 0, icon: '🗺️' },
  { id: 'p_jogger', name: 'ランニング中の人', quote: '今タイム計測中！', kind: 'bad', pts: 0, icon: '🏃' },
  { id: 'p_music', name: 'イヤホンで夢中な人', quote: '♪〜（聴こえてない）', kind: 'bad', pts: 0, icon: '🎧' },
  { id: 'p_phone', name: '電話中の会社員', quote: 'はい、ただいま向かって…', kind: 'bad', pts: 0, icon: '📱' },
  { id: 'p_delivery', name: '急ぎの配達員', quote: '時間指定なんです！', kind: 'bad', pts: 0, icon: '📦' },
  { id: 'p_student', name: '寝坊した大学生', quote: '1限に間に合わない！', kind: 'bad', pts: 0, icon: '🎒' },
  { id: 'p_dogwalk', name: '犬に引かれる人', quote: 'ちょっと待ってポチ〜！', kind: 'bad', pts: 0, icon: '🐕' },
  { id: 'p_bus', name: 'バスを追う人', quote: '待ってー乗せてー！', kind: 'bad', pts: 0, icon: '🚌' },
  { id: 'p_shopping', name: '特売に急ぐ主婦', quote: '卵のタイムセールが！', kind: 'bad', pts: 0, icon: '🛍️' },

  // 危険キャラ (-3点 & -3秒) x7
  { id: 'p_auditor', name: '堅物の監査役', quote: '予算の無駄は許さん！', kind: 'hazard', pts: -3, icon: '💢' },
  { id: 'p_complainer', name: '花火反対のクレーマー', quote: '音がうるさいんだよ！', kind: 'hazard', pts: -3, icon: '⚠️' },
  { id: 'p_advisor', name: '厳格な町内顧問', quote: '前例がないから却下だ！', kind: 'hazard', pts: -3, icon: '📋' },
  { id: 'p_noise', name: '騒音計を持つ人', quote: 'デシベル測ってるぞ！', kind: 'hazard', pts: -3, icon: '📢' },
  { id: 'p_paperwork', name: '書類不備を責める係', quote: 'ハンコが斜めです！', kind: 'hazard', pts: -3, icon: '📑' },
  { id: 'p_cut', name: '予算削減派の議員', quote: '花火より道路修繕だ！', kind: 'hazard', pts: -3, icon: '🏛️' },
  { id: 'p_preacher', name: '説教が長いご隠居', quote: 'わしが若い頃はなぁ…', kind: 'hazard', pts: -3, icon: '🗯️' },
];

/* ================= Ch.4 Flash Items (2 flyers + 2 lanterns) ================= */
export const CH4_ITEMS = [
  { id: 'flyer_station', label: '駅前ビラ', badge: 'ビラ・青', icon: '📄', accent: 'blue' },
  { id: 'flyer_shop', label: '商店街ビラ', badge: 'ビラ・紅', icon: '🗞️', accent: 'crimson' },
  { id: 'lantern_round', label: '丸提灯', badge: '提灯・祭', icon: '🏮', accent: 'gold' },
  { id: 'lantern_long', label: '長提灯', badge: '提灯・月', icon: '🪔', accent: 'emerald' },
];
