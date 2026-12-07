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
  // 虎の尾は号数で昇る高さが決まる。正本の番組と同じ6号で揚げる（3〜4号だと伸びが半分ほどになる）。
  toraNoO: { id: 'toraNoO', label: '虎の尾', minGo: 3, maxGo: 6, showGo: 6 },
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
    title: 'Q1. 今夜の夜空は、どんな色合いを中心に組まれたのですか？',
    options: [
      {
        id: 'warm',
        label: 'にぎやかな祭りの灯（赤・桃・橙多め）',
        hint: '紅・桃・橙金などの暖色系がメインの構成です',
        taste: 'festival',
      },
      {
        id: 'gold',
        label: 'しっとり黄金の余韻色（金・銀多め）',
        hint: '黄金・銀・白金などの落ち着いた光がメインの構成です',
        taste: 'golden',
      },
      {
        id: 'cool',
        label: '涼しげな星空の色（青・緑・紫多め）',
        hint: '青・翠・紫などの寒色系がメインの構成です',
        taste: 'starlight',
      },
    ],
  },
  {
    id: 'q2',
    title: 'Q2. 番組全体の「時間配分」は、どのような構成になっていますか？',
    options: [
      {
        id: 'sec100',
        label: '100秒構成（序25・中25・目玉25・終25秒）',
        hint: '4景すべて25秒ずつでテンポ良く展開する構成です',
        rhythm: 'brisk',
        durationSec: 100,
      },
      {
        id: 'sec120',
        label: '120秒構成（序25・中45・目玉25・終25秒）',
        hint: '中盤を45秒に広げて多彩な品目をじっくり味わう構成です',
        rhythm: 'wave',
        durationSec: 120,
      },
      {
        id: 'sec140',
        label: '140秒構成（序25・中45・目玉25・終45秒）',
        hint: '中盤・終盤を45秒ずつに広げ、クライマックスまで堪能する構成です',
        rhythm: 'stately',
        durationSec: 140,
      },
    ],
  },
  {
    id: 'q3',
    title: 'Q3. 今夜の目玉として用意された「特別仕込み玉」はどれですか？',
    options: [
      {
        id: 'mizuhanabi',
        label: '水上花火（川面から半円に咲く目玉）',
        hint: '月渡川の水面で扇状に広がる特別仕込み玉です',
      },
      {
        id: 'senrin',
        label: '千輪（無数の小花が一斉に開く目玉）',
        hint: '親玉のあとに夜空いっぱいの小花が咲く特別仕込み玉です',
      },
      {
        id: 'mangekyo',
        label: '万華鏡（多彩な星が宝石のように瞬く目玉）',
        hint: '色とりどりの星が一玉に詰まった特別仕込み玉です',
      },
    ],
  },
  {
    id: 'q4',
    title: 'Q4. 大会を締めくくる「クライマックス」は、どんな見どころですか？',
    options: [
      {
        id: 'single_grand',
        label: '一発ずつ、大玉でじっくり締める（余韻フィナーレ）',
        hint: '間合いをとって中央に大玉を上げ、最後の1発で静かに余韻を残す構成です',
        climaxLabel: '一発ずつ大玉で締める（余韻フィナーレ）',
      },
      {
        id: 'starmine_rush',
        label: 'だんだん速くなる連発スターマイン（畳みかける勢い）',
        hint: '左右から中央へテンポがどんどん加速し、一気に畳みかける構成です',
        climaxLabel: '加速する連発スターマイン（畳みかけ）',
      },
      {
        id: 'wide_bloom',
        label: '左・中央・右の3発同時一斉打ち（大団円）',
        hint: '3か所同時打ちを繰り返し、最後は5発同時打ちで夜空を埋め尽くす構成です',
        climaxLabel: '3か所同時一斉打ち（大団円）',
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
    label: '赤・桃・橙多め（祭りの灯）',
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
  single_grand: '一発ずつ大玉で締める（余韻フィナーレ）',
  starmine_rush: '加速する連発スターマイン（畳みかけ）',
  wide_bloom: '3か所同時一斉打ち（大団円）',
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
  { id: 'p_busy', name: '急ぐ通勤客', quote: '電車に遅れる！', kind: 'bad', pts: 0, icon: '💼' },
  { id: 'p_tourist', name: '道に迷った旅人', quote: '駅はどっち？', kind: 'bad', pts: 0, icon: '🗺️' },
  { id: 'p_jogger', name: '走る青年', quote: '今タイムを計ってるんだ！', kind: 'bad', pts: 0, icon: '🏃' },
  { id: 'p_music', name: 'ラジオを持った人', quote: '♪〜（聞こえてない）', kind: 'bad', pts: 0, icon: '📻' },
  { id: 'p_phone', name: '公衆電話を探す人', quote: '十円玉どこだ…！', kind: 'bad', pts: 0, icon: '☎️' },
  { id: 'p_delivery', name: '出前の兄ちゃん', quote: '麺がのびちまう！', kind: 'bad', pts: 0, icon: '🍜' },
  { id: 'p_student', name: '寝坊した学生', quote: '朝一の講義に間に合わない！', kind: 'bad', pts: 0, icon: '🎒' },
  { id: 'p_dogwalk', name: '犬に引かれる人', quote: '待てポチ！', kind: 'bad', pts: 0, icon: '🐕' },
  { id: 'p_bus', name: 'バスを追う人', quote: '待て、乗せてくれ！', kind: 'bad', pts: 0, icon: '🚌' },
  { id: 'p_shopping', name: '特売に急ぐ主婦', quote: '卵の特売が！', kind: 'bad', pts: 0, icon: '🛍️' },

  // 邪魔な相手 (-3点 & -3秒) x7
  { id: 'p_auditor', name: '堅物の役員', quote: '予算の無駄は許さん！', kind: 'hazard', pts: -3, icon: '💢' },
  { id: 'p_complainer', name: '花火反対の頑固者', quote: '音がうるさいんだよ！', kind: 'hazard', pts: -3, icon: '⚠️' },
  { id: 'p_advisor', name: '厳格な町内顧問', quote: '前例がない。却下だ！', kind: 'hazard', pts: -3, icon: '📋' },
  { id: 'p_noise', name: '騒音計を持つ人', quote: '騒音を測ってるぞ！', kind: 'hazard', pts: -3, icon: '📢' },
  { id: 'p_paperwork', name: '書類不備を責める係', quote: '印鑑がずれてる！', kind: 'hazard', pts: -3, icon: '📑' },
  { id: 'p_cut', name: '予算を削る議員', quote: '花火より道路修繕だ！', kind: 'hazard', pts: -3, icon: '🏛️' },
  { id: 'p_preacher', name: '説教が長いご隠居', quote: 'わしの若い頃は…', kind: 'hazard', pts: -3, icon: '🗯️' },
];

/* ================= Ch.4 Flash Items (2 flyers + 2 lanterns) ================= */
export const CH4_ITEMS = [
  { id: 'flyer_station', label: '駅前ビラ', badge: 'ビラ・青', icon: '📄', accent: 'blue' },
  { id: 'flyer_shop', label: '商店街ビラ', badge: 'ビラ・紅', icon: '🗞️', accent: 'crimson' },
  { id: 'lantern_round', label: '丸提灯', badge: '提灯・祭', icon: '🏮', accent: 'gold' },
  { id: 'lantern_long', label: '長提灯', badge: '提灯・月', icon: '🪔', accent: 'emerald' },
];
