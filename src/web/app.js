import { SURVEY_QUESTIONS, TYPE_META, VARIETY_PROGRESSION } from './core/constants.mjs';
import {
  buildBaselineProgram,
  buildStoryProgram,
  calcCh1Shots,
  calcCh2Varieties,
  calcCh3BigShells,
  calcCh4Crowd,
  calcStoryShotBreakdown,
  createInitialStoryState,
  resolveSurveyOutcome,
} from './core/planner.mjs?v=20261207h';
import { validateShowPlan } from './core/validator.mjs';
import {
  mountCh1SponsorCatch,
  mountCh2Amidakuji,
  mountCh3TenSeconds,
  mountCh4FlashMemory,
  resetStoryRetries,
} from './minigames.js?v=20261207d';
import {
  fadeOutBgm,
  isAudioMuted,
  playVoice,
  setAudioMuted,
  setBgmTheme,
  stopVoice,
  unlockAudio,
} from './audio-manager.js?v=20261207d';
import { createAtmosphereRenderer } from './atmosphere.js?v=20261207b';
import { LANTERN_GARLAND_SVG, STATUS_ICON_SVG, UI_SVG } from './icons.js';
import { applyRubyHtml, tokenizeRubyText, rubyizeTextNodes } from './ruby.js?v=20261206k';
import { sfx } from './sfx.js?v=20261207d';
import {
  SECRET_CATALOG,
  loadMinigameBests,
  loadProgressState,
  loadRecords,
  loadRubyPref,
  recordCompletion,
  saveMinigameBest,
  saveProgressState,
  saveRubyPref,
} from './storage.js';
import {
  TELOP_AFTERGLOW,
  TELOP_FEATURE,
  TELOP_FUNNY,
  TELOP_LIVELY,
  TELOP_PROLOGUE,
  TELOP_QUIET,
  TELOP_SERIOUS,
  TELOP_WARM,
} from './telop-comments.js?v=20261206z3';

const PLAYER_CHANNEL = 'hanabi-minigame-player';
const PLAYER_URL = './player/index.html?minigame=1&background=1970s';

const CHAPTERS = [
  { id: 'prologue', tag: 'プロローグ', scene: 'scene-spring', bgm: 'spring' },
  {
    id: 'ch1',
    tag: '第1話・四月',
    scene: 'scene-market',
    bgm: 'town',
    monthLabel: '四月・桜の商店街',
    eyecatchTitle: '商店街の協賛集め',
    eyecatchSub: '町のみんなに声をかけて、打ち上げ資金を集めよう',
  },
  {
    id: 'ch2',
    tag: '第2話・五月',
    scene: 'scene-factory',
    bgm: 'spring',
    monthLabel: '五月・新緑の煙火店',
    eyecatchTitle: '煙火店の発注ルート',
    eyecatchSub: 'あみだくじでツテを引き当て、花火の種目を広げよう',
  },
  {
    id: 'ch3',
    tag: '第3話・六月',
    scene: 'scene-test',
    bgm: 'eve',
    monthLabel: '六月・蛍の夜',
    eyecatchTitle: '河川敷の試し打ち',
    eyecatchSub: '源さん流・10.00秒の勘だめしで大玉を手に入れよう',
  },
  {
    id: 'ch4',
    tag: '第4話・七月',
    scene: 'scene-summer',
    bgm: 'town',
    monthLabel: '七月・祭りの気配',
    eyecatchTitle: '町じゅうの提灯と広告',
    eyecatchSub: 'ビラと提灯の順番を覚えて、川辺を満員御礼にしよう',
  },
  {
    id: 'ch5',
    tag: '第5話・八月 開会直前',
    scene: 'scene-eve',
    bgm: 'eve',
    monthLabel: '八月・大会当日の夕暮れ',
    eyecatchTitle: '番組インタビュー',
    eyecatchSub: '4つの質問に答えて、今夜の見どころを町へ伝えよう',
  },
  {
    id: 'final',
    tag: '最終話・八月 大会当日',
    scene: 'scene-eve',
    bgm: 'eve',
    monthLabel: '八月・大会当日の夜',
    eyecatchTitle: '月渡川花火大会',
    eyecatchSub: '春から夏へ、想いが夜空に咲く',
  },
];

/* ================= Character Portraits (和風ノベル立ち絵) ================= */
const PORTRAIT_LABELS = {
  senpai: '先輩委員',
  hero: '主人公',
  factory: '煙火店・工場長',
  gensan: '花火師・源さん',
  youth: '商店街の若手',
  minami: '月渡みなみ',
  'minami-casual': '月渡みなみ',
};

function renderPortraitMarkup(charId, extraClass = 'speaking') {
  const safeId = PORTRAIT_LABELS[charId] ? charId : 'senpai';
  const label = PORTRAIT_LABELS[safeId];
  return `<div class="vn-portrait-frame ${extraClass}" data-char="${safeId}">
    <img class="vn-portrait-img" src="./assets/portraits/${safeId}.png" alt="${label}" decoding="async">
  </div>`;
}

function shuffleCopy(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const state = {
  screen: 'entry',
  chapterId: 'prologue',
  hasWatchedPrologue: false,
  story: createInitialStoryState(),
  seed: 1,
  muted: false,
  rubyEnabled: loadRubyPref(),
  playerReady: false,
  playerLoaded: false,
  pendingPlay: null,
  stageLastProgress: null, // 直近の進行（描画が途切れたときに続きから再開するため）
  stageResume: null, // 描画をやり直して続きから再開したときの発数・時間のずれと回数
  playerLoadTimer: null,
  activeShowKind: null, // 'prologue' | 'final'
  activeProgram: null,
  lastRunReport: null,
  activeCleanup: null,
  // VN dialogue runner state
  vnLines: [],
  vnIndex: 0,
  vnTypingTimer: null,
  vnFullText: '',
  vnIsTyping: false,
  vnOnComplete: null,
  vnAuto: false,
  vnAutoTimer: null,
  currentPortraitChar: null,
  portraitCast: [],
  backlog: [],
  eyecatchTimer: null,
  // Telop & stage act presentation timers
  telopTimer: null,
  stageActIndex: -1,
  stageAfterglowTriggered: false,
  stageBannerTimer: null,
  stageAfterglowTimer: null,
};

const $ = (id) => document.getElementById(id);
const atmosphere = createAtmosphereRenderer($('atmosphere-canvas'));

/* ================= Persistence (自動セーブ & 図鑑) ================= */
function saveProgress() {
  saveProgressState({
    chapterId: state.chapterId,
    hasWatchedPrologue: state.hasWatchedPrologue,
    story: state.story,
  });
}

function loadProgress() {
  const saved = loadProgressState(createInitialStoryState);
  if (saved) {
    state.chapterId = saved.chapterId;
    state.hasWatchedPrologue = saved.hasWatchedPrologue;
    state.story = saved.story;
  }
}

const screens = {
  entry: $('screen-entry'),
  story: $('screen-story'),
  finalPrep: $('screen-final-prep'),
  stage: $('screen-stage'),
  ending: $('screen-ending'),
  watch: $('screen-watch'),
};

function clearActiveMinigame() {
  if (typeof state.activeCleanup === 'function') {
    state.activeCleanup();
    state.activeCleanup = null;
  }
  $('vn-game-overlay').hidden = true;
  $('chapter-game-host').innerHTML = '';
  if (state.screen === 'story') {
    const meta = CHAPTERS.find((c) => c.id === state.chapterId);
    if (meta) setBgmTheme(meta.bgm || 'spring');
  }
}

function clearVnAutoTimer() {
  if (state.vnAutoTimer) {
    clearTimeout(state.vnAutoTimer);
    state.vnAutoTimer = null;
  }
}

function clearVnTyping() {
  clearVnAutoTimer();
  if (state.vnTypingTimer) {
    clearInterval(state.vnTypingTimer);
    state.vnTypingTimer = null;
  }
  state.vnIsTyping = false;
}

function stopTelop() {
  if (state.telopTimer) {
    clearInterval(state.telopTimer);
    state.telopTimer = null;
  }
  const lanes = $('telop-lanes');
  if (lanes) lanes.innerHTML = '';
}

function isCompactMobile() {
  return (
    window.innerWidth <= 768 ||
    (Boolean(window.matchMedia?.('(pointer: coarse)')?.matches) && window.innerWidth <= 900)
  );
}

function syncTitleBackground() {
  const entryScreen = screens.entry;
  const tbg = $('titleBgFrame');
  if (isCompactMobile()) {
    entryScreen?.classList.add('title-mobile-still');
    if (tbg) {
      tbg.classList.remove('loaded');
      if (tbg.src && tbg.src !== 'about:blank') tbg.src = 'about:blank';
    }
    atmosphere.setMode('title');
    return;
  }
  entryScreen?.classList.remove('title-mobile-still');
  if (tbg && (!tbg.src || tbg.src === 'about:blank' || !tbg.src.includes('titlebg=1'))) {
    tbg.classList.remove('loaded');
    tbg.src = './player/index.html?titlebg=1&background=1970s';
  }
  atmosphere.setMode('none');
}

function showScreen(name) {
  if (state.screen === 'entry' && name !== 'entry') {
    const tbg = $('titleBgFrame');
    if (tbg) {
      tbg.classList.remove('loaded');
      tbg.src = 'about:blank';
    }
  }
  if (state.screen === 'stage' && name !== 'stage') {
    stopPlayerShow();
    stopTelop();
    clearTimeout(state.stageAfterglowTimer);
    state.stageAfterglowTimer = null;
    clearTimeout(state.stageEndFallbackTimer);
    state.stageEndFallbackTimer = null;
    const pf = $('playerFrame');
    if (pf) pf.src = 'about:blank';
    state.playerLoaded = false;
    state.playerReady = false;
  }
  if (state.screen === 'watch' && name !== 'watch') {
    const wf = $('watchFrame');
    if (wf) wf.src = 'about:blank';
  }
  if (name !== 'ending') {
    const ep = $('ending-plan-overlay');
    if (ep) ep.hidden = true;
  }
  if (name !== 'story') {
    clearActiveMinigame();
    clearVnTyping();
    hideEyecatch();
    hidePrologueIntro(true);
  }
  stopVoice();
  state.screen = name;
  for (const [key, el] of Object.entries(screens)) {
    const active = key === name;
    el.hidden = !active;
    el.classList.toggle('active', active);
  }
  if (name === 'entry') {
    setTitleMenuView('root');
    closeFreeMinigame();
    updateTitleResumeButton();
    syncTitleBackground();
    setBgmTheme('spring');
  } else if (name === 'stage' || name === 'watch') {
    atmosphere.setMode('none');
    setBgmTheme('silent');
  } else if (name === 'finalPrep') {
    atmosphere.setMode('scene-eve');
    setBgmTheme('eve');
  } else if (name === 'ending') {
    atmosphere.setMode('scene-eve');
    setBgmTheme('ending');
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function setTitleMenuView(view = 'root') {
  const root = $('title-menu-root');
  const story = $('title-menu-story');
  const mg = $('title-menu-minigames');
  if (root) root.hidden = view !== 'root';
  if (story) story.hidden = view !== 'story';
  if (mg) mg.hidden = view !== 'minigames';
}

let freeMinigameCleanup = null;

function closeFreeMinigame() {
  if (typeof freeMinigameCleanup === 'function') {
    freeMinigameCleanup();
    freeMinigameCleanup = null;
  }
  const ov = $('title-game-overlay');
  if (ov) ov.hidden = true;
  const host = $('title-game-host');
  if (host) host.innerHTML = '';
  if (state.screen === 'entry') {
    setBgmTheme('spring');
    renderMinigameBests();
  }
}

function renderMinigameBests() {
  const bests = loadMinigameBests();
  const fmt = {
    ch1: bests.ch1 != null ? `ベスト ${bests.ch1}点` : '',
    ch2: bests.ch2 != null ? `ベスト Lv.${bests.ch2}` : '',
    ch3: bests.ch3 != null ? `ベスト ±${bests.ch3.toFixed(2)}秒` : '',
    ch4: bests.ch4 != null ? `ベスト ${bests.ch4}/4問` : '',
  };
  document.querySelectorAll('[data-best-mg]').forEach((el) => {
    const text = fmt[el.dataset.bestMg] || '';
    el.textContent = text;
    el.hidden = !text;
  });
}

function launchFreeMinigame(kind) {
  closeFreeMinigame();
  const ov = $('title-game-overlay');
  const host = $('title-game-host');
  if (!ov || !host) return;
  setBgmTheme('minigame');

  const freeOpts = {
    mode: 'free',
    onRetry: () => {
      sfx.vnClick();
      launchFreeMinigame(kind);
    },
    onBack: () => {
      sfx.vnClick();
      closeFreeMinigame();
    },
  };

  const finishFree = (saveFn) => {
    saveFn();
    setBgmTheme('spring');
    renderMinigameBests();
  };

  if (kind === 'ch1') {
    $('title-game-badge').textContent = 'ミニゲーム・第1話';
    $('title-game-title').textContent = '商店街の協賛集め';
    ov.hidden = false;
    freeMinigameCleanup = mountCh1SponsorCatch(
      host,
      ({ score }) => finishFree(() => saveMinigameBest('ch1', score)),
      freeOpts
    );
  } else if (kind === 'ch2') {
    $('title-game-badge').textContent = 'ミニゲーム・第2話';
    $('title-game-title').textContent = '煙火店の発注あみだ';
    ov.hidden = false;
    freeMinigameCleanup = mountCh2Amidakuji(
      host,
      ({ solved }) => finishFree(() => saveMinigameBest('ch2', solved)),
      freeOpts
    );
  } else if (kind === 'ch3') {
    $('title-game-badge').textContent = 'ミニゲーム・第3話';
    $('title-game-title').textContent = '源さん流・10.00秒の勘だめし';
    ov.hidden = false;
    freeMinigameCleanup = mountCh3TenSeconds(
      host,
      ({ diffSec }) => finishFree(() => saveMinigameBest('ch3', diffSec)),
      freeOpts
    );
  } else if (kind === 'ch4') {
    $('title-game-badge').textContent = 'ミニゲーム・第4話';
    $('title-game-title').textContent = '町じゅう宣伝・フラッシュ記憶';
    ov.hidden = false;
    freeMinigameCleanup = mountCh4FlashMemory(
      host,
      ({ roundsCleared }) => finishFree(() => saveMinigameBest('ch4', roundsCleared)),
      freeOpts
    );
  }
}

function updateTitleResumeButton() {
  const resumeBtn = $('btn-resume-story');
  const sub = $('btn-resume-sub');
  const openBtn = $('btn-open-story');
  const chSel = $('title-chapter-select');
  if (!resumeBtn || !openBtn) return;
  const inProgress = state.chapterId !== 'prologue' || state.hasWatchedPrologue;
  const rec = loadRecords();
  resumeBtn.disabled = !inProgress;
  resumeBtn.classList.toggle('primary', inProgress);
  resumeBtn.classList.toggle('secondary', !inProgress);
  openBtn.classList.toggle('primary', !inProgress);
  const firstTip = $('title-first-tip');
  if (firstTip) {
    firstTip.hidden = inProgress || (rec.playCount || 0) > 0;
  }
  openBtn.classList.toggle('secondary', inProgress);
  if (chSel) {
    const chOrder = ['prologue', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'final'];
    const curRankIdx = Math.max(0, chOrder.indexOf(state.chapterId));
    // 現在の進行で実際に到達済みの話まで（1話〜現在話）のみ選択可能にする
    const maxUnlocked = Math.min(5, curRankIdx);
    chSel.hidden = maxUnlocked < 1;
    chSel.querySelectorAll('[data-jump-ch]').forEach((btn) => {
      const n = Number((btn.dataset.jumpCh || '').replace('ch', '')) || 1;
      const unlocked = n <= maxUnlocked;
      btn.disabled = !unlocked;
      btn.title = unlocked ? `${n}話からやり直す（${n}話以降の進行を初期化）` : `${n}話は未到達です`;
    });
  }
  renderMinigameBests();
  if (inProgress) {
    const meta = CHAPTERS.find((c) => c.id === state.chapterId);
    if (sub) sub.textContent = meta ? `現在の進行：${meta.tag}` : '途中の話から続ける';
  } else {
    if (sub) sub.textContent = 'セーブデータはまだありません';
  }
  rubyizeTextNodes(sub);
}

/* ================= Bottom-Only Resident Comment Telop ================= */
function startTelop(program, kind = 'final') {
  stopTelop();
  const isPrologue = kind === 'prologue';
  const level = isPrologue ? 0 : (program.telopLevel ?? 0);
  const badge = $('telop-audience-badge');
  badge.textContent = isPrologue
    ? '昨年の月渡川 ・ まばらな観覧客'
    : `動員 約${Number(program.audienceCount || 120).toLocaleString('ja-JP')}人 ・ ${program.crowdLabel || '川辺の観覧席'}`;

  const isNarrow = window.innerWidth <= 640;
  const laneCount = isPrologue ? 1 : isNarrow ? (level >= 3 ? 2 : 1) : level >= 4 ? 3 : level >= 2 ? 2 : 1;
  const baseInterval = isPrologue ? 5400 : [4800, 3400, 2300, 1600, 1150][level] || 4800;
  // スマホ幅では1レーンあたりの間隔を十分空け、文字同士が絶対に重ならないようにする
  const intervalMs = isNarrow ? Math.max(baseInterval, laneCount === 2 ? 3200 : 5200) : baseInterval;
  const durationSec = isPrologue
    ? isNarrow
      ? 12
      : 18
    : (isNarrow ? [11.5, 11, 10.5, 10, 9.5][level] : [16.5, 15.5, 14.5, 13.5, 12.5][level]) || 12;

  const lanesWrap = $('telop-lanes');
  lanesWrap.innerHTML = '';
  const laneEls = [];
  for (let i = 0; i < laneCount; i++) {
    const lane = document.createElement('div');
    lane.className = 'telop-lane';
    lanesWrap.appendChild(lane);
    laneEls.push(lane);
  }

  const shots = Number(program.totalShots || 3);
  let rawPool;
  if (isPrologue) {
    rawPool = [...TELOP_PROLOGUE];
  } else if (shots < 25) {
    // 1〜24発：小さな大会らしい静かで温かな反応に限定（大盛況テロップとの矛盾を防ぐ）
    rawPool = [
      ...TELOP_QUIET,
      ...TELOP_SERIOUS.slice(0, 12),
      ...TELOP_FUNNY.slice(0, 10),
      `「${shots}発の小さな大会だけど、今年も上がってくれてよかったね」`,
    ];
  } else if (shots < 50) {
    // 25〜49発：昨年より増えた温かな賑わい
    rawPool = [
      ...TELOP_WARM,
      ...TELOP_FUNNY,
      ...TELOP_SERIOUS,
      ...TELOP_QUIET.slice(0, 10),
      `「昨年よりずっと増えたね、今年は${shots}発だって！」`,
    ];
  } else if (shots < 70) {
    // 50〜69発：地元取材も来る規模の盛り上がり
    rawPool =
      level >= 2
        ? [...TELOP_LIVELY.slice(0, 16), ...TELOP_WARM, ...TELOP_FUNNY, ...TELOP_SERIOUS]
        : [...TELOP_WARM, ...TELOP_FUNNY, ...TELOP_SERIOUS];
    rawPool.push(`「${shots}発だって！地元取材も来てるらしいよ！」`);
  } else {
    // 70発〜：大盛況・フル賑わい
    rawPool =
      level === 0
        ? [...TELOP_WARM, ...TELOP_SERIOUS, ...TELOP_FUNNY]
        : [...TELOP_LIVELY, ...TELOP_WARM, ...TELOP_FUNNY, ...TELOP_SERIOUS];
    rawPool.push(`「すごい！${shots}発も上がるんだって！」`);
  }

  // Add context-aware comments reflecting player's actual achievements
  if (!isPrologue) {
    if (program.bigShellCount >= 6) rawPool.push(`「大玉${program.bigShellCount}発は圧巻だよ！」`);
  }

  const pool = shuffleCopy(rawPool);
  const featurePool =
    !isPrologue && program.secret?.type && TELOP_FEATURE[program.secret.type]
      ? shuffleCopy([
          ...TELOP_FEATURE[program.secret.type],
          `「わあ、${program.secret.name}が上がったよ！」`,
        ])
      : [];
  const afterglowPool = shuffleCopy(TELOP_AFTERGLOW);

  let cursor = 0;
  let featCursor = 0;
  let agCursor = 0;
  // 文字同士が重ならないよう、全コメントを同じ速さ（px/秒）で流し、
  // 直前のコメントの末尾がレーン右端から十分離れるまで、そのレーンには次を出さない。
  const laneFreeAt = laneEls.map(() => 0);
  const TELOP_GAP_PX = 56;
  // 「動きを減らす」設定では流さず、その場に数秒表示して入れ替える
  const telopStatic = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  const TELOP_STATIC_MS = 4200;
  function spawnComment() {
    if (state.screen !== 'stage') return;
    const now = performance.now();
    let laneIdx = -1;
    for (let i = 0; i < laneEls.length; i++) {
      const idx = (cursor + i) % laneEls.length;
      if (laneFreeAt[idx] <= now) {
        laneIdx = idx;
        break;
      }
    }
    if (laneIdx === -1) return; // どのレーンもまだ埋まっている：次の周期まで待つ
    const lane = laneEls[laneIdx];
    let text;
    let isSpecial = false;
    if (!isPrologue && state.stageAfterglowTriggered && afterglowPool.length > 0) {
      text = afterglowPool[agCursor % afterglowPool.length];
      agCursor += 1;
      isSpecial = true;
    } else if (
      !isPrologue &&
      state.stageActIndex === 2 &&
      featurePool.length > 0 &&
      cursor % 3 !== 2
    ) {
      text = featurePool[featCursor % featurePool.length];
      featCursor += 1;
      isSpecial = true;
    } else {
      text = pool[cursor % pool.length];
    }
    cursor += 1;

    const item = document.createElement('span');
    const isCheer = isSpecial || (level >= 3 && (text.includes('！') || cursor % 3 === 0));
    item.className = `telop-item${isCheer ? ' cheer' : ''}`;
    item.textContent = text;
    if (telopStatic) {
      item.classList.add('static');
      lane.appendChild(item);
      laneFreeAt[laneIdx] = now + TELOP_STATIC_MS + 300;
      setTimeout(() => item.remove(), TELOP_STATIC_MS);
      return;
    }
    item.style.animation = 'none'; // 幅を測り終えるまで流し始めない
    lane.appendChild(item);
    // telopFlow は (100vw + 自身の幅の120%) を移動する。速さを一定にするため所要時間を幅から決める。
    const itemWidth = item.offsetWidth || 240;
    const viewportW = window.innerWidth || 360;
    const speedPxPerSec = (viewportW + 360) / durationSec;
    item.style.animation = '';
    item.style.animationDuration = `${((viewportW + itemWidth * 1.2) / speedPxPerSec).toFixed(2)}s`;
    laneFreeAt[laneIdx] = now + ((itemWidth + TELOP_GAP_PX) / speedPxPerSec) * 1000;
    item.addEventListener('animationend', () => item.remove());
  }

  // Immediate first comment so player notices the atmosphere right away
  spawnComment();
  if (level >= 3) {
    setTimeout(spawnComment, 450);
  }
  state.telopTimer = setInterval(spawnComment, intervalMs);
}

/* ================= Player Iframe Controller ================= */
function ensurePlayerFrame(silentPrewarm = false) {
  const frame = $('playerFrame');
  if (!state.playerLoaded) {
    state.playerLoaded = true;
    state.playerReady = false;
    frame.src = PLAYER_URL;
  }
  clearTimeout(state.playerLoadTimer);
  if (!silentPrewarm && !state.playerReady) {
    state.playerLoadTimer = setTimeout(() => {
      if (!state.playerReady && state.screen === 'stage') {
        showStageError(
          '花火描画ステージの読み込みに時間がかかっています。通信環境をご確認のうえ再試行してください。'
        );
      }
    }, 15000);
  }
}

function sendToPlayer(msg) {
  const frame = $('playerFrame');
  if (!frame || !frame.contentWindow) return false;
  const targetOrigin =
    window.location.origin && window.location.origin !== 'null'
      ? window.location.origin
      : '*';
  frame.contentWindow.postMessage({ channel: PLAYER_CHANNEL, ...msg }, targetOrigin);
  return true;
}

function hideStageActBanner() {
  clearTimeout(state.stageBannerTimer);
  state.stageBannerTimer = null;
  const el = $('stage-act-banner');
  if (el) {
    el.classList.remove('visible');
    el.hidden = true;
  }
}

function showStageActBanner(kicker, name) {
  const el = $('stage-act-banner');
  const kEl = $('stage-act-kicker');
  const nEl = $('stage-act-name');
  if (!el || !kEl || !nEl) return;
  clearTimeout(state.stageBannerTimer);
  kEl.textContent = kicker;
  nEl.textContent = name;
  el.hidden = false;
  el.classList.remove('visible');
  void el.offsetWidth;
  el.classList.add('visible');
  sfx.actBanner();
  state.stageBannerTimer = setTimeout(() => {
    el.classList.remove('visible');
    state.stageBannerTimer = setTimeout(() => {
      el.hidden = true;
    }, 520);
  }, 3600);
}

function stopPlayerShow() {
  clearTimeout(state.playerLoadTimer);
  clearTimeout(state.stageAfterglowTimer);
  state.stageAfterglowTimer = null;
  clearTimeout(state.stageEndFallbackTimer);
  state.stageEndFallbackTimer = null;
  state.stageActIndex = -1;
  state.stageAfterglowTriggered = false;
  hideStageActBanner();
  state.pendingPlay = null;
  state.stageLastProgress = null;
  state.stageResume = null;
  if (state.playerLoaded) {
    sendToPlayer({ type: 'stop' });
  }
}

// 描画が途切れたら、同じ花火（WebGL版）を読み込み直して続きから打ち上げる。
// やり直すたびに描画の細かさを一段ずつ下げて負荷を減らす。見た目の違う簡易版には切り替えない。
// 続きから再開できたら true。やり直しの回数を使い切ったら false（「再試行する」の案内を出す）。
const STAGE_RESUME_MAX_DPR = [2, 1.5];

function resumeShowAfterContextLoss() {
  const plan = state.activeProgram?.playbackPlan;
  const attempt = state.stageResume?.count || 0;
  if (!plan || !Array.isArray(plan.shots) || attempt >= STAGE_RESUME_MAX_DPR.length) return false;
  const launched = Math.min(plan.shots.length, state.stageLastProgress?.launches || 0);
  const remaining = plan.shots.slice(launched);
  if (remaining.length === 0) return false;

  const LEAD_MS = 1500;
  const base = Math.max(0, remaining[0].atMs - LEAD_MS);
  const resumePlan = {
    ...plan,
    durationMs: Math.max(10000, Math.round(plan.durationMs - base)),
    shots: remaining.map((shot) => ({ ...shot, atMs: Math.max(0, Math.round(shot.atMs - base)) })),
  };
  state.stageResume = { launchOffset: launched, elapsedOffset: base, durationMs: plan.durationMs, count: attempt + 1 };
  state.pendingPlay = { plan: resumePlan, muted: state.muted, hideBoats: false };

  const frame = $('playerFrame');
  state.playerLoaded = true;
  state.playerReady = false;
  frame.src = `${PLAYER_URL}&maxdpr=${STAGE_RESUME_MAX_DPR[attempt]}&retry=${attempt + 1}`;
  clearTimeout(state.playerLoadTimer);
  state.playerLoadTimer = setTimeout(() => {
    if (!state.playerReady && state.screen === 'stage') {
      showStageError('花火の描画を続けられませんでした。「再試行する」からもう一度打ち上げられます。');
    }
  }, 15000);
  hideStageError();
  showStageActBanner('花火を準備し直しています', '続きから打ち上げます');
  return true;
}

function showStageError(message) {
  $('stage-error-msg').textContent = message;
  $('stage-error').hidden = false;
}

function hideStageError() {
  $('stage-error').hidden = true;
}

function updateMuteButton() {
  const icon = state.muted ? UI_SVG.soundOff : UI_SVG.soundOn;
  const label = state.muted ? '消音中' : '音あり';
  const stageBtn = $('btn-stage-mute');
  if (stageBtn) {
    stageBtn.innerHTML = `${icon}<span>${label}</span>`;
    stageBtn.setAttribute('aria-pressed', String(state.muted));
  }
  document.querySelectorAll('.js-global-mute').forEach((btn) => {
    btn.innerHTML = `${icon}<span>${label}</span>`;
    btn.setAttribute('aria-pressed', String(state.muted));
    btn.classList.toggle('is-off', state.muted);
  });
}

function updateRubyButton() {
  document.body.classList.toggle('ruby-off', !state.rubyEnabled);
  const label = state.rubyEnabled ? 'ふりがな ON' : 'ふりがな OFF';
  document.querySelectorAll('.js-global-ruby').forEach((btn) => {
    btn.innerHTML = `${UI_SVG.ruby}<span>${label}</span>`;
    btn.setAttribute('aria-pressed', String(state.rubyEnabled));
    btn.classList.toggle('is-off', !state.rubyEnabled);
  });
}

function toggleGlobalRuby() {
  state.rubyEnabled = !state.rubyEnabled;
  saveRubyPref(state.rubyEnabled);
  sfx.vnClick();
  updateRubyButton();
}

function hydrateUiIcons() {
  const setBtn = (id, svg, text) => {
    const el = $(id);
    if (el) el.innerHTML = `${svg}<span>${text}</span>`;
  };
  setBtn('btn-story-entry', UI_SVG.back, 'タイトル');
  setBtn('btn-final-entry', UI_SVG.back, 'タイトル');
  setBtn('btn-ending-entry', UI_SVG.back, 'タイトル');
  setBtn('btn-vn-backlog', UI_SVG.history, '履歴');
  setBtn('btn-vn-skip', UI_SVG.skip, '早送り');
  setBtn('btn-game-close', UI_SVG.close, '閉じる');
}

function updateStageShotHud(actualLaunches, program, kind, elapsedMs = 0, durationMs = 0) {
  const remBadge = $('stage-remaining-badge');
  const metaLine = $('stage-meta-line');
  const climaxBadge = $('stage-climax-badge');
  const track = $('stage-progress-track');
  const fill = $('stage-progress-fill');

  if (kind === 'prologue') {
    if (remBadge) remBadge.hidden = true;
    if (climaxBadge) climaxBadge.hidden = true;
    if (track) track.hidden = true;
    if (metaLine) metaLine.textContent = `打ち上げ ${actualLaunches}発`;
    return;
  }

  const totalShots = program?.playbackPlan?.shots?.length || 0;
  const totalDur = durationMs || program?.playbackPlan?.durationMs || 0;
  const remaining = Math.max(0, totalShots - actualLaunches);
  const pct =
    totalDur > 0 && elapsedMs > 0
      ? Math.min(100, Math.round((elapsedMs / totalDur) * 100))
      : totalShots > 0
        ? Math.min(100, Math.round((actualLaunches / totalShots) * 100))
        : 0;
  const climaxStart = Math.max(1, totalShots - (program?.climaxShots || 0));

  if (remBadge) {
    remBadge.hidden = false;
    remBadge.classList.toggle('done', remaining === 0 && totalShots > 0);
    remBadge.innerHTML =
      remaining === 0 && totalShots > 0
        ? '★ 全発打ち上げ完了！'
        : `残り <strong>${remaining}</strong>発`;
  }
  if (metaLine) {
    metaLine.textContent = `打ち上げ ${actualLaunches} / ${totalShots}発`;
  }
  if (climaxBadge) {
    if (remaining === 0 && totalShots > 0) {
      climaxBadge.hidden = false;
      climaxBadge.classList.add('afterglow');
      climaxBadge.textContent = '★ 余韻をお楽しみください…';
    } else if (actualLaunches >= climaxStart && remaining > 0) {
      climaxBadge.hidden = false;
      climaxBadge.classList.remove('afterglow');
      climaxBadge.textContent = '★ クライマックス突入！';
    } else {
      climaxBadge.hidden = true;
      climaxBadge.classList.remove('afterglow');
    }
  }
  if (track) track.hidden = false;
  if (fill) fill.style.width = `${pct}%`;
}

function launchProgramOnStage(program, kind) {
  const check = validateShowPlan(program.playbackPlan);
  if (!check.ok) {
    showScreen('stage');
    showStageError(`番組データの検証に失敗しました: ${check.errors.join(' / ')}`);
    return;
  }

  state.activeShowKind = kind;
  state.activeProgram = program;
  state.lastRunReport = null;
  state.stageLastProgress = null;
  state.stageResume = null;
  state.stageActIndex = -1;
  state.stageAfterglowTriggered = false;
  clearTimeout(state.stageAfterglowTimer);
  state.stageAfterglowTimer = null;
  clearTimeout(state.stageEndFallbackTimer);
  state.stageEndFallbackTimer = null;
  hideStageActBanner();

  $('stage-show-title').textContent = program.title;
  const exitBtn = $('btn-stage-exit');
  if (exitBtn) {
    exitBtn.textContent = kind === 'prologue' ? 'スキップして進む' : '番組表へ戻る';
  }
  updateStageShotHud(0, program, kind);
  updateMuteButton();
  hideStageError();
  showScreen('stage');
  startTelop(program, kind);

  state.pendingPlay = {
    plan: check.plan,
    muted: state.muted,
    hideBoats: kind === 'prologue',
  };

  ensurePlayerFrame();
  if (state.playerReady) {
    const payload = state.pendingPlay;
    state.pendingPlay = null;
    sendToPlayer({
      type: 'play',
      plan: payload.plan,
      muted: state.muted,
      hideBoats: payload.hideBoats,
    });
  } else {
    sendToPlayer({ type: 'ping' });
  }
}

window.addEventListener('message', (event) => {
  if (
    window.location.origin &&
    window.location.origin !== 'null' &&
    event.origin !== window.location.origin
  ) {
    return;
  }
  const msg = event.data;
  if (!msg || msg.channel !== PLAYER_CHANNEL) return;

  if (msg.type === 'ready') {
    state.playerReady = true;
    clearTimeout(state.playerLoadTimer);
    hideStageError();
    if (state.pendingPlay && state.screen === 'stage') {
      const payload = state.pendingPlay;
      state.pendingPlay = null;
      sendToPlayer({
        type: 'play',
        plan: payload.plan,
        muted: state.muted,
        hideBoats: payload.hideBoats,
      });
    }
  } else if (msg.type === 'started') {
    hideStageError();
  } else if (msg.type === 'progress') {
    if (state.screen !== 'stage' || !state.activeProgram) return;
    const prog = state.activeProgram;
    // 続きから再開している間は、切り替え前に上がった発数と経過時間を足して通算で扱う
    const resume = state.stageResume;
    const launchedSoFar = (msg.actualLaunches || 0) + (resume ? resume.launchOffset : 0);
    const elapsedSoFar = (msg.elapsedMs || 0) + (resume ? resume.elapsedOffset : 0);
    const durationAll = resume ? resume.durationMs : msg.durationMs || 0;
    state.stageLastProgress = { launches: launchedSoFar, elapsedMs: elapsedSoFar };
    updateStageShotHud(launchedSoFar, prog, state.activeShowKind, elapsedSoFar, durationAll);

    if (state.activeShowKind === 'final' && Array.isArray(prog.acts) && prog.acts.length === 4) {
      // Detect current act index from cumulative shot counts
      let cum = 0;
      let curAct = 0;
      for (let i = 0; i < prog.acts.length; i++) {
        cum += prog.acts[i].count;
        if (launchedSoFar <= cum || i === prog.acts.length - 1) {
          curAct = i;
          break;
        }
      }
      if (launchedSoFar > 0 && curAct !== state.stageActIndex) {
        state.stageActIndex = curAct;
        const rawName = prog.acts[curAct].name || '';
        const parts = rawName.split('・');
        const kicker = parts[0] || `第${curAct + 1}景`;
        const body = parts.slice(1).join('・') || rawName;
        showStageActBanner(kicker, body);
      }
      // Once final shell has launched, schedule gentle applause + afterglow telops (~5s later when bloom fades)
      if (
        launchedSoFar >= prog.totalShots &&
        !state.stageAfterglowTriggered &&
        !state.stageAfterglowTimer
      ) {
        const exitBtn = $('btn-stage-exit');
        if (exitBtn) exitBtn.textContent = 'エンディングへ進む';
        state.stageAfterglowTimer = setTimeout(() => {
          if (state.screen !== 'stage') return;
          state.stageAfterglowTriggered = true;
          try {
            sfx.afterglowApplause();
          } catch (e) {
            console.warn('[stage] applause warning:', e);
          }
        }, 4800);
        clearTimeout(state.stageEndFallbackTimer);
        state.stageEndFallbackTimer = setTimeout(() => {
          if (state.screen !== 'stage' || state.activeShowKind !== 'final') return;
          stopPlayerShow();
          stopTelop();
          renderEnding();
          showScreen('ending');
        }, 12500);
      }
    }
  } else if (msg.type === 'ended') {
    clearTimeout(state.stageEndFallbackTimer);
    state.stageEndFallbackTimer = null;
    state.lastRunReport = msg;
    stopTelop();
    if (state.activeShowKind === 'prologue') {
      state.hasWatchedPrologue = true;
      openChapter('prologue', true);
    } else if (state.activeShowKind === 'final') {
      renderEnding();
      showScreen('ending');
    }
  } else if (msg.type === 'contextlost') {
    if (state.screen === 'stage' && resumeShowAfterContextLoss()) return;
    // すべての玉を打ち上げ終えたあと（余韻の時間）に描画が途切れた場合は、やり直しを求めず終演として進める
    const plannedShots = state.activeProgram?.playbackPlan?.shots?.length || 0;
    if (state.screen === 'stage' && plannedShots > 0 && (state.stageLastProgress?.launches || 0) >= plannedShots) {
      clearTimeout(state.stageAfterglowTimer);
      state.stageAfterglowTimer = null;
      clearTimeout(state.stageEndFallbackTimer);
      const kind = state.activeShowKind;
      state.stageEndFallbackTimer = setTimeout(() => {
        if (state.screen !== 'stage' || state.activeShowKind !== kind) return;
        stopPlayerShow();
        stopTelop();
        if (kind === 'prologue') {
          state.hasWatchedPrologue = true;
          openChapter('prologue', true);
        } else if (kind === 'final') {
          renderEnding();
          showScreen('ending');
        }
      }, 1500);
      return;
    }
    stopTelop();
    clearTimeout(state.stageAfterglowTimer);
    state.stageAfterglowTimer = null;
    clearTimeout(state.stageEndFallbackTimer);
    state.stageEndFallbackTimer = null;
    showStageError(
      msg.message || '花火の描画処理が一時的に中断されました。「再試行する」からもう一度お試しください。'
    );
  } else if (msg.type === 'error') {
    showStageError(msg.message || '番組の再生中にエラーが発生しました。');
  }
});

// 上部の道具ボタン（音・ふりがな・タイトル など）をマウスやタッチで押したあとにフォーカスが残ると、
// 次の Enter / Space がそのボタンをもう一度押してしまう。キーボードで押した場合（detail が 0）は残す。
document.addEventListener('click', (e) => {
  if (!(e.target instanceof Element) || e.detail === 0) return;
  const btn = e.target.closest('.vn-topbar button, .title-quick-tools button, .vn-box-tools button, .stage-controls button');
  // ボタン側の処理が伝播を止めても届くよう、捕捉の段階で受け取り、ボタン本来の処理が済んでから外す
  if (btn) setTimeout(() => { if (document.activeElement === btn) btn.blur(); }, 0);
}, true);

// 花火鑑賞の「戻る」ボタンは夜空に重なる。数秒たったら薄くして花火の邪魔をしない
// （薄い状態でもそのまま押せる。触れる・フォーカスすると元の濃さに戻る）。
let watchBarFadeTimer = null;
function armWatchReturnBarFade(delayMs = 5000) {
  const bar = document.querySelector('.watch-return-bar');
  if (!bar) return;
  bar.classList.remove('is-idle');
  clearTimeout(watchBarFadeTimer);
  watchBarFadeTimer = setTimeout(() => {
    if (state.screen === 'watch') bar.classList.add('is-idle');
  }, delayMs);
}
{
  const bar = document.querySelector('.watch-return-bar');
  if (bar) {
    for (const type of ['pointerenter', 'pointerdown', 'focusin']) {
      bar.addEventListener(type, () => armWatchReturnBarFade(4000));
    }
  }
}

/* ================= Visual Novel Dialogue Runner ================= */
const MONTH_STEPS = [
  { label: '4月', ids: ['prologue', 'ch1'] },
  { label: '5月', ids: ['ch2'] },
  { label: '6月', ids: ['ch3'] },
  { label: '7月', ids: ['ch4'] },
  { label: '8月', ids: ['ch5', 'final'] },
];

function renderVnDots(currentId) {
  const nav = $('story-timeline');
  const curStepIdx = MONTH_STEPS.findIndex((m) => m.ids.includes(currentId));
  nav.className = 'vn-month-steps';
  nav.innerHTML = MONTH_STEPS.map((m, idx) => {
    const cls = idx < curStepIdx ? 'done' : idx === curStepIdx ? 'current' : '';
    return `<span class="vn-mstep ${cls}">${m.label}</span>`;
  }).join('');
}

function setVnScene(chapterMeta) {
  const stageEl = $('screen-story');
  stageEl.className = `screen vn-stage active ${chapterMeta.scene}`;
  $('vn-chapter-label').textContent = chapterMeta.tag;
  renderVnDots(chapterMeta.id);
  atmosphere.setMode(chapterMeta.scene);
  setBgmTheme(chapterMeta.bgm || 'spring');
}

function setVnPortrait(charId) {
  state.currentPortraitChar = charId;
  const layer = $('vn-character-layer');
  if (!charId) {
    layer.classList.remove('duo');
    layer.innerHTML = '';
    return;
  }
  const cast = state.portraitCast;
  const isDuo = cast.length === 2 && cast.includes(charId);
  const targetIds = isDuo ? cast : [charId];
  const existing = [...layer.querySelectorAll('.vn-portrait-frame')];
  const sameCast =
    existing.length === targetIds.length &&
    existing.every((el, idx) => el.dataset.char === targetIds[idx]);

  layer.classList.toggle('duo', isDuo);
  if (sameCast) {
    existing.forEach((el) => {
      const speaking = el.dataset.char === charId;
      el.classList.toggle('speaking', speaking);
      el.classList.toggle('dimmed', !speaking);
    });
    return;
  }
  layer.innerHTML = targetIds
    .map((id) => renderPortraitMarkup(id, id === charId ? 'speaking' : 'dimmed'))
    .join('');
}

let prologueIntroOnDone = null;
let prologueIntroTimer = null;
let prologueIntroRaf = 0;

function hidePrologueIntro(immediate = false) {
  if (prologueIntroTimer) {
    clearTimeout(prologueIntroTimer);
    prologueIntroTimer = null;
  }
  if (prologueIntroRaf) {
    cancelAnimationFrame(prologueIntroRaf);
    prologueIntroRaf = 0;
  }
  const el = $('vn-prologue-intro');
  // フェード中にもう一度（キー操作などで）呼ばれても続きを必ず一度だけ実行できるよう、
  // コールバックは実行する瞬間まで手放さない。
  const finish = () => {
    const cb = prologueIntroOnDone;
    prologueIntroOnDone = null;
    if (typeof cb === 'function') cb();
  };
  if (!el || el.hidden) {
    finish();
    return;
  }
  if (immediate) {
    el.classList.remove('fading');
    el.hidden = true;
    if (state.screen === 'story') setBgmTheme('spring');
    finish();
  } else {
    el.classList.add('fading');
    fadeOutBgm(1800, state.screen === 'story' ? 'spring' : null);
    prologueIntroTimer = setTimeout(() => {
      el.classList.remove('fading');
      el.hidden = true;
      prologueIntroTimer = setTimeout(() => {
        prologueIntroTimer = null;
        finish();
      }, 1100);
    }, 1850);
  }
}

function showPrologueIntro(onDone) {
  const el = $('vn-prologue-intro');
  if (!el) {
    if (typeof onDone === 'function') onDone();
    return;
  }
  if (prologueIntroTimer) {
    clearTimeout(prologueIntroTimer);
    prologueIntroTimer = null;
  }
  if (prologueIntroRaf) {
    cancelAnimationFrame(prologueIntroRaf);
    prologueIntroRaf = 0;
  }
  prologueIntroOnDone = onDone || null;
  setVnPortrait(null);
  if ($('vn-text')) $('vn-text').innerHTML = '';
  if ($('vn-nameplate')) $('vn-nameplate').textContent = '';
  setBgmTheme('crawl');
  el.classList.remove('fading');
  el.hidden = false;
  const crawl = $('sw-crawl');
  if (crawl) {
    crawl.classList.remove('running');
    void crawl.offsetWidth;
    crawl.classList.add('running');
  }

  // Watch the closing line: let "はじまりの記録である。" rise well past center before gently fading out
  const closingEl = el.querySelector('.pi-closing');
  const startedAt = performance.now();
  function watchCenter() {
    if (el.hidden || el.classList.contains('fading')) return;
    const elapsed = performance.now() - startedAt;
    if (closingEl && elapsed > 4000) {
      const rect = closingEl.getBoundingClientRect();
      if (rect.bottom <= window.innerHeight * 0.14) {
        hidePrologueIntro(false);
        return;
      }
    }
    prologueIntroRaf = requestAnimationFrame(watchCenter);
  }
  prologueIntroRaf = requestAnimationFrame(watchCenter);
  // Safety fallback timer
  prologueIntroTimer = setTimeout(() => hidePrologueIntro(false), 29500);
}

let eyecatchOnDone = null;

function hideEyecatch(immediate = true) {
  if (state.eyecatchTimer) {
    clearTimeout(state.eyecatchTimer);
    state.eyecatchTimer = null;
  }
  const el = $('vn-eyecatch');
  // フェード中に Enter / Space / Escape で再度呼ばれても、章の本編を必ず一度だけ始める
  const finish = () => {
    const cb = eyecatchOnDone;
    eyecatchOnDone = null;
    if (typeof cb === 'function') cb();
  };
  if (!el) {
    finish();
    return;
  }
  if (immediate) {
    el.classList.remove('fading');
    el.hidden = true;
    finish();
  } else {
    el.classList.add('fading');
    state.eyecatchTimer = setTimeout(() => {
      el.classList.remove('fading');
      el.hidden = true;
      state.eyecatchTimer = setTimeout(() => {
        state.eyecatchTimer = null;
        finish();
      }, 550);
    }, 1120);
  }
}

function showEyecatch(meta, onReveal) {
  if (!meta?.eyecatchTitle) {
    if (typeof onReveal === 'function') onReveal();
    return;
  }
  if (state.eyecatchTimer) {
    clearTimeout(state.eyecatchTimer);
    state.eyecatchTimer = null;
  }
  eyecatchOnDone = onReveal || null;
  $('eyecatch-month').innerHTML = applyRubyHtml(meta.monthLabel || '');
  $('eyecatch-title').innerHTML = applyRubyHtml(meta.eyecatchTitle);
  $('eyecatch-sub').innerHTML = applyRubyHtml(meta.eyecatchSub || '');
  const el = $('vn-eyecatch');
  el.classList.remove('fading');
  el.hidden = false;
  // Re-trigger inner card fade animation cleanly while outer curtain is immediately opaque
  const card = el.querySelector('.eyecatch-card');
  if (card) {
    card.classList.remove('anim');
    void card.offsetWidth;
    card.classList.add('anim');
  }
  state.eyecatchTimer = setTimeout(() => hideEyecatch(false), 3800);
}

let backlogReturnFocus = null;
const isBacklogOpen = () => !$('vn-backlog-overlay')?.hidden;

// 開いているモーダルの外へ Tab でフォーカスが抜けないようにする
function keepTabInside(overlay) {
  overlay?.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const items = [...overlay.querySelectorAll('button, a[href], [tabindex="0"]')].filter((el) => el.offsetParent);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !overlay.contains(document.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !overlay.contains(document.activeElement))) {
      e.preventDefault();
      first.focus();
    }
  });
}

function openBacklog() {
  clearVnAutoTimer();
  const list = $('vn-backlog-list');
  if (!list) return;
  if (state.backlog.length === 0) {
    list.innerHTML = '<div class="backlog-row">まだ会話の履歴がありません。</div>';
  } else {
    list.innerHTML = state.backlog
      .map(
        (item) =>
          `<div class="backlog-row"><span class="backlog-sp">${applyRubyHtml(item.speaker)}</span>${applyRubyHtml(item.text)}</div>`
      )
      .join('');
  }
  $('vn-backlog-overlay').hidden = false;
  backlogReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  $('btn-backlog-close')?.focus({ preventScroll: true });
  list.scrollTop = list.scrollHeight;
}

function closeBacklog() {
  if ($('vn-backlog-overlay').hidden) return;
  $('vn-backlog-overlay').hidden = true;
  if (backlogReturnFocus?.isConnected) backlogReturnFocus.focus({ preventScroll: true });
  backlogReturnFocus = null;
  if (state.vnAuto && !state.vnIsTyping) {
    scheduleVnAutoAdvance();
  }
}

function skipVnScript() {
  if (state.screen !== 'story' || !$('vn-game-overlay').hidden || isBacklogOpen()) return;
  if (!state.vnLines || state.vnLines.length === 0) return;
  // すでに最後まで進み、続きの処理も済んでいる（結果発表や選択肢を表示中）なら何もしない
  if (
    typeof state.vnOnComplete !== 'function' &&
    !state.vnIsTyping &&
    state.vnIndex >= state.vnLines.length - 1
  ) {
    return;
  }
  clearVnTyping();
  stopVoice();
  const lastIdx = state.vnLines.length - 1;
  state.vnIndex = lastIdx;
  const lastLine = state.vnLines[lastIdx];
  setVnPortrait(lastLine.char);
  const np = $('vn-nameplate');
  np.dataset.char = lastLine.char || '';
  np.innerHTML = applyRubyHtml(lastLine.speaker);
  $('vn-text').hidden = false;
  $('vn-text').innerHTML = applyRubyHtml(lastLine.text);
  if (typeof state.vnOnComplete === 'function') {
    const cb = state.vnOnComplete;
    state.vnOnComplete = null;
    state.vnWaitTapAfterLast = false;
    cb();
  }
}

function preloadPortraits() {
  for (const id of Object.keys(PORTRAIT_LABELS)) {
    const img = new Image();
    img.src = `./assets/portraits/${id}.png`;
  }
  const endingStill = new Image();
  endingStill.src = './assets/bg/title-keyvisual.jpg';
}

function renderVnChoices(buttons, opts = {}) {
  const box = $('vn-choices');
  box.innerHTML = '';
  box.classList.toggle('stacked', Boolean(opts.stacked));
  $('screen-story')?.classList.toggle('has-stacked-choices', Boolean(opts.stacked));
  buttons.forEach((b, idx) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `vn-action-btn${b.primary ? ' primary' : ''}`;
    el.style.animationDelay = `${idx * 45}ms`;
    el.innerHTML = b.hint
      ? `${applyRubyHtml(b.label)}<span class="choice-hint">（${applyRubyHtml(b.hint)}）</span>`
      : applyRubyHtml(b.label);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.vnClick();
      b.onClick();
    });
    box.appendChild(el);
  });
  box.hidden = false;
  $('vn-next-caret').hidden = true;
}

function showVnResultHighlight(bigText, subText) {
  const box = $('vn-result-highlight');
  box.innerHTML = `<div class="vn-result-big">${applyRubyHtml(bigText)}</div><div class="vn-result-sub">${applyRubyHtml(subText)}</div>`;
  box.hidden = false;
}

function hideVnResultHighlight() {
  $('vn-result-highlight').hidden = true;
  $('vn-result-highlight').innerHTML = '';
}

function playVnScript(lines, onFinish, waitTapAfterLast = false) {
  clearVnTyping();
  hideVnResultHighlight();
  $('vn-text').hidden = false;
  $('vn-choices').hidden = true;
  $('screen-story')?.classList.remove('has-stacked-choices');
  $('vn-choices').innerHTML = '';

  state.vnLines = lines;
  state.vnIndex = 0;
  state.vnOnComplete = onFinish;
  state.vnWaitTapAfterLast = waitTapAfterLast;
  // Detect up to 2 distinct speakers for duo staging
  const cast = [];
  for (const l of lines) {
    if (l.char && !cast.includes(l.char)) cast.push(l.char);
    if (cast.length === 2) break;
  }
  state.portraitCast = cast;
  displayVnLine(0);
}

function playVnScriptThenSummary(lines, { plate, big, sub, choices }) {
  playVnScript(
    lines,
    () => {
      $('vn-text').hidden = true;
      const np = $('vn-nameplate');
      np.dataset.char = '';
      np.innerHTML = applyRubyHtml(plate || '結果発表');
      showVnResultHighlight(big, sub);
      renderVnChoices(choices);
    },
    true
  );
}

function displayVnLine(idx) {
  clearVnTyping();
  stopVoice();
  const line = state.vnLines[idx];
  if (!line) return;

  setVnPortrait(line.char);
  const np = $('vn-nameplate');
  np.dataset.char = line.char || '';
  np.innerHTML = applyRubyHtml(line.speaker);
  if (line.voice) {
    playVoice(line.voice);
  }
  const prevLog = state.backlog[state.backlog.length - 1];
  if (!prevLog || prevLog.text !== line.text || prevLog.speaker !== line.speaker) {
    state.backlog.push({ speaker: line.speaker, text: line.text });
    if (state.backlog.length > 80) state.backlog.shift();
  }
  const tokens = tokenizeRubyText(line.text);
  state.vnTokens = tokens;
  state.vnFullHtml = tokens.join('');
  state.vnIsTyping = true;
  $('vn-text').hidden = false;
  $('vn-text').innerHTML = '';
  $('vn-next-caret').hidden = false;

  let pos = 0;
  state.vnTypingTimer = setInterval(() => {
    pos += 2;
    if (pos >= tokens.length) {
      $('vn-text').innerHTML = state.vnFullHtml;
      clearVnTyping();
      if (
        !state.vnWaitTapAfterLast &&
        state.vnIndex === state.vnLines.length - 1 &&
        typeof state.vnOnComplete === 'function'
      ) {
        const cb = state.vnOnComplete;
        state.vnOnComplete = null;
        cb();
      } else {
        scheduleVnAutoAdvance();
      }
    } else {
      $('vn-text').innerHTML = tokens.slice(0, pos).join('');
    }
  }, 20);
}

function advanceVnLine() {
  if (state.screen !== 'story' || !$('vn-game-overlay').hidden || isBacklogOpen()) return;
  if (state.vnIsTyping) {
    clearVnTyping();
    $('vn-text').innerHTML = state.vnFullHtml;
    if (
      !state.vnWaitTapAfterLast &&
      state.vnIndex === state.vnLines.length - 1 &&
      typeof state.vnOnComplete === 'function'
    ) {
      const cb = state.vnOnComplete;
      state.vnOnComplete = null;
      cb();
    } else {
      // タップで全文を出したあとも、オート進行は止めない
      scheduleVnAutoAdvance();
    }
    return;
  }
  if (state.vnIndex < state.vnLines.length - 1) {
    sfx.vnClick();
    state.vnIndex += 1;
    displayVnLine(state.vnIndex);
  } else if (state.vnWaitTapAfterLast && typeof state.vnOnComplete === 'function') {
    sfx.vnClick();
    const cb = state.vnOnComplete;
    state.vnOnComplete = null;
    state.vnWaitTapAfterLast = false;
    cb();
  }
}

function scheduleVnAutoAdvance() {
  clearVnAutoTimer();
  if (!state.vnAuto || state.screen !== 'story') return;
  if (
    !$('vn-choices').hidden ||
    !$('vn-game-overlay').hidden ||
    !$('vn-status-overlay').hidden ||
    !$('vn-backlog-overlay').hidden
  ) {
    return;
  }
  if (state.vnIndex < state.vnLines.length - 1 || state.vnWaitTapAfterLast) {
    state.vnAutoTimer = setTimeout(() => {
      if (
        state.vnAuto &&
        state.screen === 'story' &&
        $('vn-choices').hidden &&
        $('vn-game-overlay').hidden &&
        $('vn-status-overlay').hidden &&
        $('vn-backlog-overlay').hidden
      ) {
        advanceVnLine();
      }
    }, 1750);
  }
}

function updateVnAutoButton() {
  const btn = $('btn-vn-auto');
  if (!btn) return;
  btn.textContent = state.vnAuto ? 'オート ON' : 'オート OFF';
  btn.setAttribute('aria-pressed', String(state.vnAuto));
  btn.classList.toggle('active', state.vnAuto);
}

function openGameModal(badge, title, mountFn) {
  clearActiveMinigame();
  clearVnAutoTimer();
  setBgmTheme('minigame');
  $('vn-game-badge').textContent = badge;
  $('vn-game-title').textContent = title;
  $('vn-game-overlay').hidden = false;
  state.activeCleanup = mountFn($('chapter-game-host'));
}

/* ================= 6-Month Sequential Story Chapters ================= */
const CHAPTER_RESULT_BOARDS = {
  ch1: { num: 1, next: 'ch2', nextLabel: '第2話（5月・煙火店斡旋）へ進む →', retryLabel: '第1話をやり直す' },
  ch2: { num: 2, next: 'ch3', nextLabel: '第3話（6月・試し打ち）へ進む →', retryLabel: '第2話をやり直す' },
  ch3: { num: 3, next: 'ch4', nextLabel: '第4話（7月・町の広告）へ進む →', retryLabel: '第3話をやり直す' },
  ch4: { num: 4, next: 'ch5', nextLabel: '第5話（8月・番組表づくり）へ進む →', retryLabel: '第4話をやり直す' },
};

// 「つづきから」：その話のミニゲームを終えたあとで中断していた場合は、同じ話を最初から
// やり直させず、結果（開催見込み）の画面から再開する。
function resumeStory() {
  const chapterId = state.chapterId;
  const board = CHAPTER_RESULT_BOARDS[chapterId];
  if (board && state.story[chapterId]?.played) {
    clearActiveMinigame();
    hideChapterStatusBoard();
    const meta = CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
    setVnPortrait(null);
    $('vn-text').innerHTML = '';
    $('vn-choices').hidden = true;
    $('screen-story')?.classList.remove('has-stacked-choices');
    hideVnResultHighlight();
    showScreen('story');
    setVnScene(meta);
    showChapterStatusBoard(board.num, {
      nextLabel: board.nextLabel,
      onNext: () => openChapter(board.next),
      retryLabel: board.retryLabel,
      onRetry: () => openChapter(chapterId),
    });
    return;
  }
  if (chapterId === 'ch5' && state.story.ch5?.played) {
    openChapter('final');
    return;
  }
  openChapter(chapterId, state.hasWatchedPrologue);
}

// その時点までの成績で実際に番組へ入る大玉の数（会話・途中経過・番組表で同じ数を見せる）
function plannedBigShells(upToChapter) {
  const init = createInitialStoryState();
  const s = {
    ch1: state.story.ch1,
    ch2: upToChapter >= 2 ? state.story.ch2 : init.ch2,
    ch3: upToChapter >= 3 ? state.story.ch3 : init.ch3,
    ch4: upToChapter >= 4 ? state.story.ch4 : init.ch4,
    ch5: init.ch5,
  };
  return buildStoryProgram(s, state.seed).bigShellCount;
}

function openChapter(chapterId, afterPrologueWatch = false) {
  clearActiveMinigame();
  hideChapterStatusBoard();
  state.chapterId = chapterId;
  saveProgress();

  if (chapterId === 'final') {
    renderFinalPrep();
    showScreen('finalPrep');
    return;
  }

  let meta = CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
  // 50発未満の大会では直前インタビューが行われない。扉絵もそれに合わせる。
  if (chapterId === 'ch5' && calcStoryShotBreakdown(state.story).totalShots < 50) {
    meta = {
      ...meta,
      eyecatchTitle: '開会を待つ河川敷',
      eyecatchSub: '今ある花火に、春からの想いをすべて込めよう',
    };
  }
  const needsCurtain = Boolean(meta.eyecatchTitle && chapterId !== 'prologue');

  // Show 1970s opening narration before entering the initial April riverbank scene
  if (chapterId === 'prologue' && !afterPrologueWatch) {
    setVnPortrait(null);
    $('vn-text').innerHTML = '';
    $('vn-choices').hidden = true;
  $('screen-story')?.classList.remove('has-stacked-choices');
    hideVnResultHighlight();
    showScreen('story');
    setVnScene(meta);
    showPrologueIntro(() => startChapterBody(chapterId, false));
    return;
  }

  // Put opaque dark curtain UP *before* swapping backdrop/portraits so the new scene never flashes!
  if (needsCurtain) {
    setVnPortrait(null);
    $('vn-text').innerHTML = '';
    $('vn-choices').hidden = true;
  $('screen-story')?.classList.remove('has-stacked-choices');
    hideVnResultHighlight();
    showScreen('story');
    setVnScene(meta);
    showEyecatch(meta, () => startChapterBody(chapterId, afterPrologueWatch));
    return;
  }

  setVnScene(meta);
  showScreen('story');
  startChapterBody(chapterId, afterPrologueWatch);
}

function startChapterBody(chapterId, afterPrologueWatch = false) {

  if (chapterId === 'prologue') {
    if (!afterPrologueWatch) {
      playVnScript(
        [
          {
            char: 'senpai',
            speaker: '先輩委員',
            text: '「まだ川風が冷たいな…。昔はあそこ一面に桟敷席が並んで、100発もの花火が月渡川の夜空を染め上げていたんだ。けれど金も人手も減って、昨年はずいぶん小さくなってしまった。」',
          },
          {
            char: 'senpai',
            speaker: '先輩委員',
            text: '「それでも俺達が毎年欠かさず手続きを続けてきたのは、一度でも止めてしまうと、川の取り決めや人とのつながりが途切れて、もう二度と開けなくなってしまうからなんだ。」',
          },
          {
            char: 'hero',
            speaker: '主人公',
            text: '「そうだったんですね…。先輩たちがずっと町の灯を繋いできてくれたんだ。まずは昨年の大会がどんなものだったのか、この目で確かめさせてください！」',
          },
        ],
        () => {
          renderVnChoices([
            {
              label: '昨年の花火大会を観る',
              primary: true,
              onClick: () => launchProgramOnStage(buildBaselineProgram(), 'prologue'),
            },
            {
              label: '飛ばして第1話（4月）へ →',
              onClick: () => openChapter('ch1'),
            },
          ]);
        }
      );
    } else {
      playVnScript(
        [
          {
            char: 'hero',
            speaker: '主人公',
            text: '（……3発？）',
          },
          {
            char: 'senpai',
            speaker: '先輩委員',
            text: '「ああ。これが、この町の昨年の花火大会の催し——たった3発の花火大会だ。」',
          },
          {
            char: 'hero',
            speaker: '主人公',
            text: '「でも、先輩たちが絶やさず繋いでくれた光だと思うと、胸が熱くなります。……けれど、やっぱり昔みたいな100発の花火と町じゅうの歓声を取り戻したいです！」',
          },
          {
            char: 'senpai',
            speaker: '先輩委員',
            text: '「俺達は人前で頭を下げて回るのも宣伝も不器用でな。裏方の手続きと警備は俺達が全部引き受ける——お前は夏の本番まで町を駆け回って、昔の100発を取り戻してくれ！」',
          },
          {
            char: 'hero',
            speaker: '主人公',
            text: '「はい！昨年の『花火小会』を、今年こそ胸を張れる『花火大会』にしてみせます！」',
          },
          {
            char: 'senpai',
            speaker: '先輩委員',
            text: '「ハハッ！『花火小会』とはうまく言ったな！ ゆるさんぞ！ ……といいたいところだが、その意気だ。役場への届出は俺達に任せろ、お前はまず4月の商店街へ行って協賛主を集めてきてくれ！」',
          },
        ],
        () =>
          showChapterStatusBoard(0, {
            nextLabel: '第1話（4月・協賛集め）へ進む →',
            onNext: () => openChapter('ch1'),
            retryLabel: '昨年の花火をもう一度観る',
            onRetry: () => launchProgramOnStage(buildBaselineProgram(), 'prologue'),
          }),
        { waitTapAfterLast: true }
      );
    }
    return;
  }

  if (chapterId === 'ch1') {
    playVnScript(
      [
        {
          char: 'senpai',
          speaker: '先輩委員',
          text: '「さあ、ここが商店街だ。たくさんの花火を上げるには金がかかるから、まずはお店の人たちに少しずつ応援の金——『協賛』をお願いして回るんだ。」',
        },
        {
          char: 'senpai',
          speaker: '先輩委員',
          text: '「甘味処の女将さんや食堂の大将、老舗呉服店の旦那なんかは昔の花火を今でも懐かしんでいる。ただな、太っ腹な旦那は忙しいからすぐ通り過ぎちまうぞ！ それに、予算に厳しい役員や花火に反対の人も通るから、声をかける相手はよく見極めろよ。」',
        },
        {
          char: 'hero',
          speaker: '主人公',
          text: '「わかりました！どなたが応援してくれそうかよく見極めて、商店街のみなさんに声をかけてきます！」',
        },
      ],
      () => {
        renderVnChoices([
          {
            label: '第1話：協賛集め（30秒）をはじめる',
            primary: true,
            onClick: () => {
              openGameModal('第1話・四月', '商店街の協賛集め', (host) =>
                mountCh1SponsorCatch(host, ({ score }) => {
                  const totalShots = calcCh1Shots(score);
                  saveMinigameBest('ch1', score);
                  resetStoryRetries('ch1'); // 結果を報告したら、やり直しの回数を元に戻す
                  state.story.ch1 = { played: true, score, totalShots };
                  saveProgress(); // 結果を見た直後に閉じても成績が残るように
                  clearActiveMinigame();
                  const senpaiReact =
                    totalShots >= 52
                      ? `「うそだろ…本当に ${totalShots}発 分も集めてきたのか！？ 商店街の旦那衆が『あの子に賭けてみよう』って動いてくれたんだな！ この先の準備でSランクを重ねれば、夢の100発も見えてくるぞ！」`
                      : totalShots >= 35
                        ? `「おお、すごいじゃないか！商店街のみんなが応援してくれて、今年は一気に ${totalShots}発 も上げられるぞ！」`
                        : `「よく頑張ったな！昨年の3発から ${totalShots}発 へ確かに前へ進んだ。ここからの種目や大玉の工夫で、まだまだ立派な大会にできるぞ！」`;
                  playVnScript(
                    [
                      { char: 'senpai', speaker: '先輩委員', text: senpaiReact },
                      {
                        char: 'minami-casual',
                        speaker: '月渡みなみ',
                        text: '「あ、さっき商店街のみなさんと話していた方ですよね？ 私、町内会長の娘のみなみといいます。父から『若い人が花火大会を立て直そうとしてる』って聞いて嬉しくなってしまって……陰ながら応援していますね！」',
                      },
                      {
                        char: 'hero',
                        speaker: '主人公',
                        text:
                          totalShots >= 35
                            ? `「ありがとうございます、みなみさん！${totalShots}発ぶんも集まって、商店街のみなさんの温かい気持ちが伝わってきました。次は5月、花火を作る専門のお店『煙火店』へ行って、いろんな種類の花火をお願いしてきます！」`
                            : totalShots >= 10
                              ? `「ありがとうございます、みなみさん！${totalShots}発ぶんまで集まりました。商店街のみなさんの温かい気持ちが伝わってきます。次は5月、花火を作る専門のお店『煙火店』へ行って、いろんな種類の花火をお願いしてきます！」`
                              : `「ありがとうございます、みなみさん。今回は${totalShots}発ぶんにとどまりましたが、声をかけるたびに商店街のみなさんの温かさは伝わってきました。次は5月、花火を作る専門のお店『煙火店』へ行って、種類で見せ場を作れるようお願いしてきます！」`,
                      },
                    ],
                    () =>
                      showChapterStatusBoard(1, {
                        nextLabel: '第2話（5月・煙火店斡旋）へ進む →',
                        onNext: () => openChapter('ch2'),
                        retryLabel: '第1話をやり直す',
                        onRetry: () => openChapter('ch1'),
                      }),
                    { waitTapAfterLast: true }
                  );
                })
              );
            },
          },
        ]);
      }
    );
    return;
  }

  if (chapterId === 'ch2') {
    const ch1Shots = Math.min(60, state.story.ch1.totalShots || 3);
    playVnScript(
      [
        {
          char: 'factory',
          speaker: '煙火店・工場長',
          text:
            ch1Shots >= 35
              ? `「おう、月渡川の実行委員か！噂は聞いたぞ、商店街で ${ch1Shots}発 分もの協賛を集めてきたんだってな。5月のうちに顔を出すとは本気なんだな。」`
              : ch1Shots >= 10
                ? `「おう、月渡川の実行委員か！噂は聞いたぞ、商店街で ${ch1Shots}発 分の協賛を集めてきたんだってな。5月のうちに顔を出すとは本気なんだな。」`
                : `「おう、月渡川の実行委員か！噂は聞いたぞ、商店街を一軒ずつ回ってるんだってな。集まったのはまだ ${ch1Shots}発 分だそうだが、5月のうちに顔を出すとは本気なんだな。」`,
        },
        {
          char: 'factory',
          speaker: '煙火店・工場長',
          text: '「だがな、もう全国のお祭りから注文が詰まり始めてるんだ。せっかくの大会なのに、基本の丸い花火『菊』と『牡丹』だけじゃちょっと寂しいだろう？」',
        },
        {
          char: 'factory',
          speaker: '煙火店・工場長',
          text: '「うまくツテをたどってくれれば、しだれ光が落ちる『柳』、途中で十字に割れる『クロセット』、金色の長い尾を引く『冠菊』など、いろんな種類の花火を回してやるよ！」',
        },
        {
          char: 'hero',
          speaker: '主人公',
          text: '「ありがとうございます！工場長のツテをしっかりたどって、ひとつでも多くの花火種目を確保してみせます！」',
        },
      ],
      () => {
        renderVnChoices([
          {
            label: '第2話：煙火店の発注あみだ（30秒）をはじめる',
            primary: true,
            onClick: () => {
              openGameModal('第2話・五月', '煙火店の発注あみだ', (host) =>
                mountCh2Amidakuji(host, ({ solved }) => {
                  const varietyCount = calcCh2Varieties(solved);
                  saveMinigameBest('ch2', solved);
                  resetStoryRetries('ch2'); // 結果を報告したら、やり直しの回数を元に戻す
                  state.story.ch2 = { played: true, solved, varietyCount };
                  saveProgress(); // 結果を見た直後に閉じても成績が残るように
                  const names = VARIETY_PROGRESSION.slice(0, varietyCount)
                    .map((id) => TYPE_META[id]?.label || id)
                    .join('・');
                  clearActiveMinigame();
                  const factoryReact =
                    varietyCount >= 10
                      ? `「ガハハ！まさかここまでツテを引き当てるとはな！全 ${varietyCount}品目、今年一番の品ぞろえだ。源さんにも自慢してやれ！」`
                      : varietyCount >= 6
                        ? `「お見事！これだけ押さえたなら上等だ。全 ${varietyCount}品目 あれば、月渡川の夜空がぐっと華やかになるぞ！」`
                        : `「よし、まずは基本の ${varietyCount}品目 をしっかり押さえたな。派手さよりも、1発1発の美しさで勝負だ！」`;
                  playVnScript(
                    [
                      {
                        char: 'factory',
                        speaker: '煙火店・工場長',
                        voice: varietyCount >= 10 ? 'factory' : 'factory-short',
                        text: factoryReact,
                      },
                      {
                        char: 'factory',
                        speaker: '煙火店・工場長',
                        text: '「あとは大玉だな。6月になったら河川敷の試し打ち場へ行ってみな。ベテラン花火師の源さんが、蔵にとっておきを抱えてるぞ。」',
                      },
                      {
                        char: 'hero',
                        speaker: '主人公',
                        text: '「ありがとうございます！6月は河川敷の試し打ち場へ。源さんに、とっておきの大玉を頼みに行ってきます！」',
                      },
                    ],
                    () =>
                      showChapterStatusBoard(2, {
                        nextLabel: '第3話（6月・試し打ち）へ進む →',
                        onNext: () => openChapter('ch3'),
                        retryLabel: '第2話をやり直す',
                        onRetry: () => openChapter('ch2'),
                      }),
                    { waitTapAfterLast: true }
                  );
                })
              );
            },
          },
        ]);
      }
    );
    return;
  }

  if (chapterId === 'ch3') {
    const ch2Vars = state.story.ch2.varietyCount;
    playVnScript(
      [
        {
          char: 'gensan',
          speaker: '花火師・源さん',
          text:
            ch2Vars >= 10
              ? `「ほう、工場長から聞いたよ。もう ${ch2Vars}品目 も揃えたそうだな。だが、大会の迫力を決めるのはやっぱり 8号玉 みたいな『大玉』——そして、その『間合い』の感覚だ。」`
              : ch2Vars >= 6
                ? `「ほう、工場長から聞いたよ。${ch2Vars}品目 を揃えたそうだな。だが、大会の迫力を決めるのはやっぱり 8号玉 みたいな『大玉』——そして、その『間合い』の感覚だ。」`
                : `「ほう、工場長から聞いたよ。品目は今のところ ${ch2Vars}品目 だそうだな。なに、数が少なくても構わん。大会の迫力を決めるのは 8号玉 みたいな『大玉』——そして、その『間合い』の感覚だ。」`,
        },
        {
          char: 'gensan',
          speaker: '花火師・源さん',
          text: '「大玉を美しく見せるには、どんなときでも平常心で刻める正確な胸の鼓動がいる。お前の勘が本物かどうか、ここで一つ試させてもらうぞ。見事やってのけたら、蔵の大玉を預けてやろう！」',
        },
        {
          char: 'hero',
          speaker: '主人公',
          text: '「わかりました！源さんに認めてもらえるよう、胸の鼓動をしっかり刻んで挑みます！」',
        },
      ],
      () => {
        renderVnChoices([
          {
            label: '第3話：源さん流・10.00秒の勘だめしへ挑戦',
            primary: true,
            onClick: () => {
              openGameModal('第3話・六月', '源さん流・10.00秒の勘だめし', (host) =>
                mountCh3TenSeconds(host, ({ stoppedSec, diffSec }) => {
                  const earnedBigShells = calcCh3BigShells(diffSec);
                  saveMinigameBest('ch3', diffSec);
                  resetStoryRetries('ch3'); // 結果を報告したら、やり直しの回数を元に戻す
                  state.story.ch3 = { played: true, stoppedSec, diffSec, bigShellCount: earnedBigShells };
                  saveProgress(); // 結果を見た直後に閉じても成績が残るように
                  const bigShellCount = plannedBigShells(3); // 番組に実際に入る数（会話と番組表を一致させる）
                  clearActiveMinigame();
                  const absD = Math.abs(diffSec);
                  const gensanReact =
                    absD <= 0.50
                      ? `「……おいおい、${stoppedSec.toFixed(2)}秒 だと！？ 何十年も火薬を触ってきた俺でも唸る勘だ。蔵の特選大玉 ${bigShellCount}発、全部お前に預けるよ！」`
                      : absD <= 1.00
                        ? `「ふむ…記録は ${stoppedSec.toFixed(2)}秒 か。悪くない度胸と勘だ。よし、約束どおり本番に大玉を ${bigShellCount}発 回してやろう！」`
                        : `「記録は ${stoppedSec.toFixed(2)}秒 ——ちっとばかりズレたな。だが、逃げずに立ち向かった度胸に免じて、とっておきの大玉を ${bigShellCount}発 分けてやろう！」`;
                  playVnScript(
                    [
                      {
                        char: 'gensan',
                        speaker: '花火師・源さん',
                        voice: absD <= 0.2 ? 'gensan' : 'gensan-short',
                        text: gensanReact,
                      },
                      {
                        char: 'hero',
                        speaker: '主人公',
                        text:
                          bigShellCount >= 6
                            ? `「源さんの大玉が ${bigShellCount}発…！これで夜空の迫力はバッチリです。7月は夏本番、町じゅうに知らせてお客さんを呼び込みましょう！」`
                            : bigShellCount >= 2
                              ? `「源さんの大玉が ${bigShellCount}発…！夜空にしっかり見せ場ができます。7月は夏本番、町じゅうに知らせてお客さんを呼び込みましょう！」`
                              : `「源さんの大玉、${bigShellCount}発…！たった${bigShellCount}発でも、今年の夜空の芯になります。7月は夏本番、町じゅうに知らせてお客さんを呼び込みましょう！」`,
                      },
                    ],
                    () =>
                      showChapterStatusBoard(3, {
                        nextLabel: '第4話（7月・町の広告）へ進む →',
                        onNext: () => openChapter('ch4'),
                        retryLabel: '第3話をやり直す',
                        onRetry: () => openChapter('ch3'),
                      }),
                    { waitTapAfterLast: true }
                  );
                })
              );
            },
          },
        ]);
      }
    );
    return;
  }

  if (chapterId === 'ch4') {
    const ch3Bigs = plannedBigShells(3);
    playVnScript(
      [
        {
          char: 'youth',
          speaker: '商店街の若手',
          text:
            '「やあ、実行委員さん！商店街の若手で、今年の宣伝を手伝わせてもらうよ。' +
            (ch3Bigs >= 6
              ? `もう7月、蝉の声が聞こえ始めたね！あの頑固な源さんが大玉を ${ch3Bigs}発 も出してくれるって噂、もう商店街じゅうに広まってるよ！」`
              : ch3Bigs >= 2
                ? `もう7月、蝉の声が聞こえ始めたね！あの頑固な源さんが大玉を ${ch3Bigs}発 預けてくれたって噂、もう商店街じゅうに広まってるよ！」`
                : `もう7月、蝉の声が聞こえ始めたね！あの頑固な源さんが大玉を預けてくれたって噂、もう商店街じゅうに広まってるよ！」`),
        },
        {
          char: 'youth',
          speaker: '商店街の若手',
          text: '「せっかくの大会だ、たくさんの人に観てもらおう！駅前や商店街のビラ配りに、丸提灯と長提灯の飾りつけ——手分けして町じゅうを盛り上げよう！」',
        },
        {
          char: 'hero',
          speaker: '主人公',
          text: '「はい！町のみんなに『今年の月渡川はすごいぞ』と届けるよう、しっかり回ってきます！」',
        },
      ],
      () => {
        renderVnChoices([
          {
            label: '第4話：町じゅう宣伝・フラッシュ記憶をはじめる',
            primary: true,
            onClick: () => {
              openGameModal('第4話・七月', '町じゅう宣伝・フラッシュ記憶', (host) =>
                mountCh4FlashMemory(host, ({ roundsCleared }) => {
                  const crowd = calcCh4Crowd(roundsCleared);
                  saveMinigameBest('ch4', roundsCleared);
                  resetStoryRetries('ch4'); // 結果を報告したら、やり直しの回数を元に戻す
                  state.story.ch4 = { played: true, roundsCleared, ...crowd };
                  const crowdText = Number(crowd.audienceCount).toLocaleString('ja-JP');
                  saveProgress(); // 結果を見た直後に閉じても成績が残るように
                  clearActiveMinigame();
                  const youthReact =
                    roundsCleared === 4
                      ? `「パーフェクトだ！！町じゅうに提灯が灯って、動員見込みはなんと約 ${crowdText}人！当日は堤防じゅうが満員御礼になるよ！」`
                      : roundsCleared >= 2
                        ? `「おつかれさま！いい感じに町じゅうへ広まって、動員見込みは約 ${crowdText}人 になったよ！本番の川辺が賑やかになりそうだね！」`
                        : `「ちょっと手違いもあったけど、ビラや提灯を見てくれた人たちはきっと来てくれるよ！当日の動員見込みは約 ${crowdText}人 になりそうだ！」`;
                  playVnScript(
                    [
                      {
                        char: 'youth',
                        speaker: '商店街の若手',
                        voice: roundsCleared === 4 ? 'youth' : null,
                        text: youthReact,
                      },
                      {
                        char: 'senpai',
                        speaker: '先輩委員',
                        text: '「よくやってくれたな！役場への許可も当日の警備体制も、俺達のほうで全部整えたぞ。これで今回の花火大会の規模が全部決まったな！」',
                      },
                      {
                        char: 'minami-casual',
                        speaker: '月渡みなみ',
                        text:
                          calcStoryShotBreakdown(state.story).totalShots >= 50
                            ? '「あっ、またお会いしましたね！商店街の提灯、町じゅうで評判になってますよ。……実は八月の大会当日、私、地域レポーターとして開会前の取材を任されたんです。本番の日、改めてよろしくお願いしますね！」'
                            : '「あっ、またお会いしましたね！商店街の提灯、町じゅうで評判になってますよ。……実は私、地域レポーターの見習いをしているんです。今年の規模だと取材の枠は取れなかったんですが、大会当日はひとりの観覧客として、川辺から見守っていますね！」',
                      },
                    ],
                    () =>
                      showChapterStatusBoard(4, {
                        nextLabel: '第5話（8月・番組表づくり）へ進む →',
                        onNext: () => openChapter('ch5'),
                        retryLabel: '第4話をやり直す',
                        onRetry: () => openChapter('ch4'),
                      }),
                    { waitTapAfterLast: true }
                  );
                })
              );
            },
          },
        ]);
      }
    );
    return;
  }

  if (chapterId === 'ch5') {
    const ch1Shots = Math.min(60, state.story.ch1.totalShots || 3);
    const ch4Aud = state.story.ch4.audienceCount;
    const answers = {};

    const minamiReplies = [
      '「わぁ、いいですね！想像しただけで胸が躍ります。では2つ目の質問です！」',
      '「なるほど、リズムへのこだわりが伝わってきますね！続いて3つ目の質問です！」',
      '「素敵なお気持ちです。きっと町の皆さんにも届きますよ！さあ、いよいよ最後の質問です！」',
    ];

    function askSurveyQuestion(qIdx) {
      const q = SURVEY_QUESTIONS[qIdx];
      const lines = [];
      if (qIdx > 0) {
        lines.push({ char: 'minami', speaker: '月渡みなみ', text: minamiReplies[qIdx - 1] });
      }
      lines.push({
        char: 'minami',
        speaker: '月渡みなみ',
        text: `「${q.title.replace(/^Q\d+\.\s*/, '')}」`,
      });

      const CH5_MEMORY_REPLIES = {
        q1: {
          warm: '「四月の商店街で、甘味処の女将さんが『昔は赤い花火がいちばん人気だった』と笑っていたんです。あの賑わいを夜空いっぱいに咲かせます！」',
          gold: '「六月の川辺で源さんが見せてくれた、黄金の余韻が忘れられなくて。静かに胸へ沁みる光を主役にしました！」',
          cool: '「五月の煙火店で工場長が並べてくれた、澄んだ青や緑の玉に惚れ込みました。夏の夜風が涼しく感じる星空にします！」',
        },
        q2: {
          sec100: '「七月に町じゅうへビラを配った若手たちが『最初から最後まで飽きさせない大会にしよう』と張り切ってくれて。テンポ良く駆け抜ける100秒構成です！」',
          sec120: '「五月に必死で集めた多彩な花火を、お客さんに一つずつ味わってほしくて。中盤をたっぷり取った120秒構成にしました！」',
          sec140: '「春からずっと裏方を支えてくれた先輩たちの想いも乗せて、中盤も終盤も惜しみなく見せる140秒構成です！」',
        },
        q3: {
          mizuhanabi: '「昨年の寂しい川面を見て、今年こそ月渡川の水面いっぱいに光の花を咲かせたいと思ったんです。目玉は水上花火です！」',
          senrin: '「商店街の子どもたちが『いっぺんにいっぱい咲くのが見たい！』と目を輝かせていて。夜空じゅうに小花が開く千輪を用意しました！」',
          mangekyo: '「町のみんなの想いが色とりどりに重なり合ってここまで来たから——宝石みたいに多彩な星が瞬く万華鏡を、今夜の目玉にしました！」',
        },
        q4: {
          single_grand: '「六月の試し打ちで源さんから託された大玉を、一発ずつ噛みしめてほしくて。最後は中央の一発で、静かな余韻を残して締めます！」',
          starmine_rush: '「春から夏へ、町のみんなと駆け抜けた勢いをそのまま夜空へ乗せたくて。だんだん速くなる連発スターマインで一気に畳みかけます！」',
          wide_bloom: '「川辺に集まってくれる町の人たち全員の頭上に届くように——左・中央・右の3方向同時打ちで、夜空いっぱいの大団円にします！」',
        },
      };

      playVnScript(lines, () => {
        renderVnChoices(
          q.options.map((opt) => ({
            label: opt.label,
            hint: opt.hint,
            onClick: () => {
              answers[q.id] = opt.id;
              const memLine = CH5_MEMORY_REPLIES[q.id]?.[opt.id];
              const proceed = () => {
                if (qIdx + 1 < SURVEY_QUESTIONS.length) {
                  askSurveyQuestion(qIdx + 1);
                } else {
                  finishSurvey();
                }
              };
              if (memLine) {
                playVnScript([{ char: 'hero', speaker: '主人公', text: memLine }], proceed, {
                  waitTapAfterLast: true,
                });
              } else {
                proceed();
              }
            },
          })),
          { stacked: true }
        );
      });
    }

    function finishSurvey() {
      state.story.ch5 = { played: true, answers };
      saveProgress(); // 結果を見た直後に閉じても成績が残るように
      const outcome = resolveSurveyOutcome(answers);
      const speech = outcome.secret
        ? `「素敵なお話です！『${outcome.tasteLabel}』の彩りに、源さん自慢の特別仕込み玉『${outcome.secret.name}』、そして『${outcome.climaxLabel}』——今夜の月渡川がますます楽しみになりました！」`
        : `「素敵ですね！『${outcome.tasteLabel}』の彩りと『${outcome.rhythmLabel}』、そして『${outcome.climaxLabel}』——今夜の月渡川が楽しみです！」`;
      const summaryLine = `Q1 彩り：${outcome.tasteLabel} ／ Q2 時間配分：${outcome.rhythmLabel} ／ Q3 副題：${outcome.moodSubtitle} ／ Q4 締め：${outcome.climaxLabel}`;
      playVnScriptThenSummary(
        [
          { char: 'minami', speaker: '月渡みなみ', text: speech },
          {
            char: 'hero',
            speaker: '主人公',
            text: `「今夜の大会の副題は『${outcome.moodSubtitle}』です。さあ、いよいよ開会のとき——春から積み上げてきた番組表を確かめましょう！」`,
          },
        ],
        {
          plate: '第5話・直前インタビュー完了',
          big: outcome.secret
            ? `今夜の目玉：特別仕込み玉「${outcome.secret.name}」`
            : `今夜の番組：「${outcome.tasteLabel} — ${outcome.moodSubtitle}」`,
          sub: summaryLine,
          choices: [
            { label: '最終話（8月・総合結果＆番組表）へ →', primary: true, onClick: () => openChapter('final') },
            { label: 'インタビューを答え直す', onClick: () => openChapter('ch5') },
          ],
        }
      );
    }

    const currentShots = calcStoryShotBreakdown(state.story).totalShots;
    if (currentShots < 50) {
      state.story.ch5 = {
        played: true,
        answers: { q1: 'gold', q2: 'sec100', q3: 'mizuhanabi', q4: 'single_grand' },
      };
      saveProgress();
      playVnScript(
        [
          {
            char: 'senpai',
            speaker: '先輩委員',
            text: `「今夜の打ち上げは ${currentShots}発だ。地元の取材が来るほどの規模には、あと一歩届かなかったな……直前インタビューは、また次にお預けだ。」`,
          },
          {
            char: 'hero',
            speaker: '主人公',
            text: `「悔しいですね……。でも、今ある ${currentShots}発に春からの想いを全部込めて、今夜の月渡川を照らしましょう！」`,
          },
        ],
        () => {
          renderVnChoices([
            { label: '最終話（8月・今夜の番組表）へ →', primary: true, onClick: () => openChapter('final') },
            { label: '第1話（4月）からやり直して50発以上を目指す', onClick: () => openChapter('ch1') },
          ]);
        }
      );
      return;
    }
    playVnScript(
      [
        {
          char: 'hero',
          speaker: '主人公',
          text: '「源さん、いよいよ今夜ですね。六月に預けてくださった大玉のおかげで、ここまで来られました。本当にありがとうございます。」',
        },
        {
          char: 'gensan',
          speaker: '花火師・源さん',
          text: '「礼を言うのはまだ早い。花火師は一発の玉に、色と音と光と、水面への返りまで全部込める。お前がこの町に返したい夜空、俺に見せてくれよ。」',
        },
        {
          char: 'hero',
          speaker: '主人公',
          text: '「はい。春から預かってきた町のみんなの想いを、今夜ぜんぶ夜空に返します。」',
        },
        {
          char: 'minami',
          speaker: '月渡みなみ',
          voice: 'minami',
          text: `「お話し中に失礼します——こんばんは！地域レポーターの月渡みなみです。春からずっと見守ってきた月渡川花火大会、ついに ${currentShots}発・観客動員 約${Number(ch4Aud).toLocaleString('ja-JP')}人 までの規模に整いましたね！」`,
        },
        {
          char: 'minami',
          speaker: '月渡みなみ',
          text: '「まもなく日も暮れて本番です。開会前に、今夜のために組まれた番組の『彩り』『時間配分』『特別仕込み玉』『クライマックス』を教えてください！」',
        },
        {
          char: 'hero',
          speaker: '主人公',
          text: '「はい！春からずっと、先輩たちや町のみんなと練り上げてきた今夜の番組、しっかりお伝えします！」',
        },
      ],
      () => askSurveyQuestion(0),
      true
    );
  }
}

/* ================= Final Prep (総合結果発表 & 番組表 + ドラムロール演出) ================= */
let finalRevealCleanup = null;

function stopFinalReveal() {
  if (typeof finalRevealCleanup === 'function') {
    finalRevealCleanup();
    finalRevealCleanup = null;
  }
}

let statusBoardCleanup = null;

function hideChapterStatusBoard() {
  if (typeof statusBoardCleanup === 'function') {
    statusBoardCleanup();
    statusBoardCleanup = null;
  }
  const ov = $('vn-status-overlay');
  if (ov) ov.hidden = true;
}

/**
 * 章（第1話〜第4話）のミニゲーム完了後に挟む「大会規模ステータス確認ボード（1枚絵）」
 * - 何がどう変わったかを章ごとに視覚的に確認
 * - 第4話完了時には大会の総合規模ランク（C/B/A/S）をドラムロール演出で確定
 */
function showChapterStatusBoard(chapterNum, { nextLabel, onNext, retryLabel, onRetry }) {
  hideChapterStatusBoard();
  clearVnAutoTimer();
  const ov = $('vn-status-overlay');
  const card = $('vn-status-card');
  if (!ov || !card) {
    onNext?.();
    return;
  }

  const initS = createInitialStoryState();
  const s = {
    ch1: chapterNum >= 1 ? state.story.ch1 : initS.ch1,
    ch2: chapterNum >= 2 ? state.story.ch2 : initS.ch2,
    ch3: chapterNum >= 3 ? state.story.ch3 : initS.ch3,
    ch4: chapterNum >= 4 ? state.story.ch4 : initS.ch4,
    ch5: chapterNum >= 5 ? state.story.ch5 : initS.ch5,
  };
  const prog = buildStoryProgram(s, state.seed);
  const ev = prog.evaluation;
  const isFinalScale = chapterNum === 4;

  const eyebrowMap = {
    0: '昨年の月渡川花火大会',
    1: '第1話・四月 — 協賛集めの結果',
    2: '第2話・五月 — 煙火店の手配結果',
    3: '第3話・六月 — 試し打ちの結果',
    4: '第4話・七月 — 開催規模 決定！',
  };
  $('sb-eyebrow').innerHTML = applyRubyHtml(eyebrowMap[chapterNum] || '開催見込み');
  $('sb-title').innerHTML = applyRubyHtml(
    chapterNum === 0
      ? '月渡川花火大会・昨年の規模'
      : isFinalScale
        ? '月渡川花火大会・開催規模 決定！'
        : '月渡川花火大会・開催見込み'
  );

  // 4-month progress chips
  const stepMeta = [
    { n: 1, label: '4月 発数' },
    { n: 2, label: '5月 品目' },
    { n: 3, label: '6月 大玉' },
    { n: 4, label: '7月 動員' },
  ];
  $('sb-steps').innerHTML = stepMeta
    .map((st) => {
      const cls = st.n < chapterNum ? 'done' : st.n === chapterNum ? 'current' : 'pending';
      return `<span class="sb-step-chip ${cls}">${applyRubyHtml(st.label)}</span>`;
    })
    .join('');

  const sb = calcStoryShotBreakdown(s);
  const shots = sb.totalShots;
  const varieties = s.ch2.played ? s.ch2.varietyCount : 2;
  const bigs = s.ch3.played ? prog.bigShellCount : 0;
  const audience = s.ch4.played ? s.ch4.audienceCount : 120;

  const bonusParts = [];
  if (sb.ch2Bonus > 0) bonusParts.push('5月S +10発');
  if (sb.ch3Bonus > 0) bonusParts.push('6月S +10発');
  if (sb.ch4Bonus > 0) bonusParts.push('7月S +10発');
  if (sb.allSBonus > 0) bonusParts.push('全S制覇 +10発');
  const shotsBonusSummary = bonusParts.length > 0 ? `（土台 ${sb.ch1Shots}発 ＋ ${bonusParts.join('・')}）` : '';

  const thisChapterShotBonus =
    chapterNum === 2
      ? sb.ch2Bonus
      : chapterNum === 3
        ? sb.ch3Bonus
        : chapterNum === 4
          ? sb.ch4Bonus + sb.allSBonus
          : 0;
  const shotsBeforeThisChapter = chapterNum === 1 ? 3 : Math.max(3, shots - thisChapterShotBonus);
  const shotsDeltaBadge =
    chapterNum === 1
      ? shots > 3
        ? `+${shots - 3}発`
        : '変化なし'
      : chapterNum === 4 && sb.allSBonus > 0
        ? `★ S＋全S制覇 +${thisChapterShotBonus}発`
        : `★ Sランクボーナス +${thisChapterShotBonus}発`;

  const rows = [
    {
      num: 1,
      icon: STATUS_ICON_SVG.shots,
      label: '花火の数',
      before: `${shotsBeforeThisChapter}発`,
      after: `${shots}発`,
      delta: shotsDeltaBadge,
      bonusUpdated: chapterNum > 1 && thisChapterShotBonus > 0,
      sub:
        chapterNum === 1
          ? `協賛スコア ${s.ch1.score}点（土台最大60発 ／ 2〜4話の各S＆全Sで最大100発！）`
          : shotsBonusSummary || '4月・商店街の協賛集めで決定',
      pendingNote: '4月で決定',
      metric: ev.metrics.shots,
      bonusNote: chapterNum > 1 && bonusParts.length > 0 ? shotsBonusSummary : '',
    },
    {
      num: 2,
      icon: STATUS_ICON_SVG.variety,
      label: '花火の品目',
      before: '2品目',
      after: `${varieties}品目`,
      delta: varieties > 2 ? `+${varieties - 2}品目` : '変化なし',
      sub: chapterNum === 2 ? `あみだくじ Lv.${s.ch2.solved} 達成` : '5月・煙火店の発注ルートで決定',
      pendingNote: '5月で決定',
      metric: ev.metrics.variety,
    },
    {
      num: 3,
      icon: STATUS_ICON_SVG.big,
      label: '大玉の数',
      before: '0発',
      after: `${bigs}発`,
      delta: bigs > 0 ? `+${bigs}発` : '変化なし',
      sub:
        chapterNum === 3 && s.ch3.stoppedSec != null
          ? `記録 ${s.ch3.stoppedSec.toFixed(2)}秒（8号玉）`
          : '6月・源さんの試し打ちで決定',
      pendingNote: '6月で決定',
      metric: ev.metrics.big,
    },
    {
      num: 4,
      icon: STATUS_ICON_SVG.crowd,
      label: '観客動員',
      before: '約120人',
      after: `約${audience.toLocaleString('ja-JP')}人`,
      delta: audience > 120 ? `+${(audience - 120).toLocaleString('ja-JP')}人` : '変化なし',
      sub: chapterNum === 4 ? s.ch4.crowdLabel : '7月・町じゅうの広告で決定',
      pendingNote: '7月で決定',
      metric: ev.metrics.crowd,
    },
  ];

  $('sb-rows').innerHTML = rows
    .map((r) => {
      const isBaseline = chapterNum === 0;
      const isUpdated = r.num === chapterNum || Boolean(r.bonusUpdated);
      const isConfirmed = !isUpdated && r.num < chapterNum;
      const rowCls = isBaseline ? 'baseline' : isUpdated ? 'updated' : isConfirmed ? 'confirmed' : 'pending';
      const rankPill =
        isUpdated || isConfirmed
          ? `<span class="rank-pill rank-${r.metric.rank}">${r.metric.rank}</span>`
          : `<span class="sb-pending-pill">${applyRubyHtml(r.pendingNote)}</span>`;
      const valHtml = isUpdated
        ? `<span class="sb-before">${applyRubyHtml(r.before)}</span><span class="sb-arrow" aria-hidden="true">→</span><strong class="sb-after">${applyRubyHtml(r.after)}</strong><span class="sb-delta-badge">${applyRubyHtml(r.delta)}</span>`
        : isConfirmed
          ? `<strong class="sb-value-fixed">${applyRubyHtml(r.after)}</strong>`
          : isBaseline
            ? `<strong class="sb-value-fixed">${applyRubyHtml(r.before)}</strong>`
            : `<span class="sb-value-pending">${applyRubyHtml(r.before)}</span>`;
      return `
        <div class="sb-row ${rowCls}">
          <div class="sb-row-head">
            <span class="sb-row-ico">${r.icon}</span>
            <span class="sb-row-label">${applyRubyHtml(r.label)}</span>
            ${rankPill}
          </div>
          <div class="sb-row-val">${valHtml}</div>
          ${isUpdated ? `<div class="sb-row-sub">${applyRubyHtml(r.sub)}</div>` : r.bonusNote ? `<div class="sb-row-sub">${applyRubyHtml(r.bonusNote)}</div>` : ''}
        </div>
      `;
    })
    .join('');

  // Render buttons
  const actionsEl = $('sb-actions');
  actionsEl.innerHTML = '';
  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'vn-action-btn primary sb-next-btn';
  nextBtn.innerHTML = applyRubyHtml(nextLabel);
  nextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.vnClick();
    hideChapterStatusBoard();
    onNext?.();
  });

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className = 'vn-action-btn sb-retry-btn';
  retryBtn.innerHTML = applyRubyHtml(retryLabel);
  retryBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.vnClick();
    hideChapterStatusBoard();
    onRetry?.();
  });

  actionsEl.appendChild(nextBtn);
  actionsEl.appendChild(retryBtn);

  // Ch.4: Finalize overall tournament scale & run drumroll rank reveal right here!
  const rankBanner = $('sb-rank-banner');
  if (isFinalScale) {
    rankBanner.hidden = false;
    rankBanner.innerHTML = `
      <div id="sb-rank-medal" class="grade-medal spinning">?</div>
      <div class="grade-copy">
        <div class="grade-kicker">${applyRubyHtml('今回の月渡川花火大会・総合規模ランク')}</div>
        <strong id="sb-rank-title" class="grade-title">${applyRubyHtml('大会規模を集計中…')}</strong>
        <p id="sb-rank-comment" class="grade-comment" style="opacity:0;">${applyRubyHtml(ev.overallComment)}</p>
      </div>
    `;

    nextBtn.disabled = true;
    const medalEl = $('sb-rank-medal');
    const titleEl = $('sb-rank-title');
    const commentEl = $('sb-rank-comment');
    const timers = [];
    let spinId = null;
    let settled = false;

    function settleRank() {
      if (settled) return;
      settled = true;
      timers.forEach((t) => clearTimeout(t));
      if (spinId) clearInterval(spinId);
      medalEl.className = `grade-medal rank-${ev.overallRank} landed`;
      medalEl.textContent = ev.overallRank;
      titleEl.innerHTML = applyRubyHtml(ev.overallTitle);
      commentEl.style.opacity = '1';
      nextBtn.disabled = false;
      sfx.rouletteLand(ev.overallRank === 'S' || ev.overallRank === 'A');
    }

    const ranks = ['C', 'B', 'A', 'S'];
    let rIdx = 0;
    timers.push(
      setTimeout(() => {
        if (settled) return;
        spinId = setInterval(() => {
          rIdx = (rIdx + 1) % ranks.length;
          medalEl.textContent = ranks[rIdx];
          sfx.rouletteTick();
        }, 75);
      }, 320)
    );
    timers.push(setTimeout(() => settleRank(), 1380));

    const onSkip = () => settleRank();
    card.addEventListener('click', onSkip, { once: true });
    statusBoardCleanup = () => {
      timers.forEach((t) => clearTimeout(t));
      if (spinId) clearInterval(spinId);
      card.removeEventListener('click', onSkip);
    };
  } else {
    rankBanner.hidden = true;
    rankBanner.innerHTML = '';
    sfx.rouletteLand(true);
  }

  ov.hidden = false;
}

function renderFinalPrep() {
  stopFinalReveal();
  hideChapterStatusBoard();
  const prog = buildStoryProgram(state.story, state.seed);
  state.activeProgram = prog;
  const ev = prog.evaluation;

  // Compact reminder strip of the scale already finalized at the end of Ch.4
  const scaleStrip = $('final-scale-strip');
  if (scaleStrip) {
    scaleStrip.innerHTML = `
      <span class="rank-pill rank-${ev.overallRank}">ランク ${ev.overallRank}</span>
      <span>${prog.totalShots}発</span>
      <span>${prog.varietyCount}品目</span>
      <span>大玉 ${prog.bigShellCount}発</span>
      <span>約${prog.audienceCount.toLocaleString('ja-JP')}人</span>
    `;
  }

  const secBox = $('final-secret-box');
  const displayDurationLabel =
    prog.totalShots < 50
      ? `${Math.round(prog.playbackPlan.durationMs / 1000)}秒（コンパクト構成）`
      : prog.rhythmLabel;
  secBox.innerHTML = `
    <div class="plan-card-title">${applyRubyHtml(`第5話・演出プラン：${prog.moodSubtitle}`)}</div>
    <ul class="plan-detail-list">
      <li><span class="plan-tag">配色</span><span class="plan-val">${applyRubyHtml(prog.tasteLabel)}</span></li>
      <li><span class="plan-tag">時間</span><span class="plan-val">${applyRubyHtml(displayDurationLabel)}</span></li>
      ${prog.secret ? `<li><span class="plan-tag">目玉</span><span class="plan-val plan-val-gold">${applyRubyHtml(`特別仕込み玉「${prog.secret.name}」`)}</span></li>` : ''}
      <li><span class="plan-tag">締め</span><span class="plan-val">${applyRubyHtml(`${prog.climaxLabel}（終景 ${prog.climaxShots}発）`)}</span></li>
    </ul>
  `;
  secBox.hidden = false;

  $('final-acts-list').innerHTML = prog.acts
    .map(
      (a) => `
      <div class="act-row">
        <div class="act-head"><span>${applyRubyHtml(a.name)}</span><span class="act-count">${a.count}発</span></div>
        <div class="act-sub">${applyRubyHtml(a.summary)}</div>
      </div>
    `
    )
    .join('');

  $('schedule-summary-toggle').innerHTML = applyRubyHtml(`全 ${prog.entries.length}発 の打ち上げ一覧を見る`);
  $('final-schedule-tbody').innerHTML = prog.entries
    .map(
      (e) => `
      <tr>
        <td>${e.index}</td>
        <td>${String(e.scene || '').split('・')[0]}</td>
        <td>${e.typeLabel}（${e.go}号）</td>
        <td>${e.paletteLabel}</td>
        <td>${e.laneLabel}</td>
      </tr>
    `
    )
    .join('');

  const startBtn = $('btn-start-final-show');
  if (startBtn) startBtn.disabled = false;
}

/* ================= Ending ================= */
function renderEnding({ record = true } = {}) {
  const base = buildBaselineProgram();
  const cur = state.activeProgram || buildStoryProgram(state.story, state.seed);
  const { isNewSecret } = record ? recordCompletion(cur) : { isNewSecret: false };

  const tab2 = document.querySelector('[data-etab="2"]');
  if (tab2 && record) {
    const oldBadge = tab2.querySelector('.tab-new-badge');
    if (oldBadge) oldBadge.remove();
    if (isNewSecret) {
      const badge = document.createElement('span');
      badge.className = 'tab-new-badge';
      badge.textContent = 'NEW!';
      tab2.appendChild(badge);
    }
  }

  const rank = cur.evaluation?.overallRank || 'C';
  const spotlightEl = $('ending-spotlight');
  if (spotlightEl) {
    const spotlightConfig =
      rank === 'S'
        ? {
            rank: 'S',
            badge: '最高評価 Sランク！',
            speaker: '月渡みなみ',
            avatarHtml: '<img src="./assets/portraits/minami.png" alt="月渡みなみ">',
            quote: `「大成功です！！全${cur.totalShots}発、観客動員約${Number(cur.audienceCount || 120).toLocaleString('ja-JP')}人とは地元新聞やラジオでも大評判ですよ！この夏は、ずっと先まで語り継がれる月渡川の大花火のはじまりですね！」`,
            voice: 'minami-s',
          }
        : rank === 'A'
          ? {
              rank: 'A',
              badge: '大盛況 Aランク！',
              speaker: '先輩委員',
              avatarHtml: '<img src="./assets/portraits/senpai.png" alt="先輩委員">',
              quote: `「安全確認、異常なし！見事な大会だったな…何年も俺達で届出を続けてきて本当によかった。お前が取り戻してくれた${cur.totalShots}発もの夜空、忘れられないな。」`,
              voice: 'senpai-end',
            }
          : rank === 'B'
            ? {
                rank: 'B',
                badge: '健闘 Bランク',
                speaker: '花火師・源さん',
                avatarHtml: '<img src="./assets/portraits/gensan.png" alt="花火師・源さん">',
                quote: `「よし、悪くない夜空だったな！昨年の3発から${cur.totalShots}発までしっかり土台ができた。来年はもっとでかい大玉を打ち上げようぜ！」`,
                voice: 'gensan-short',
              }
            : {
                rank: 'C',
                badge: '辛口評価 Cランク',
                speaker: '花火反対の頑固者',
                avatarHtml: '<img src="./assets/portraits/complainer.jpg" alt="花火反対の頑固者">',
                quote: `「ほら見ろよ！${cur.totalShots}発そこらで得意げな顔しやがって、うちの商店街に花火大会なんて贅沢すぎるんだ！……ま、悔しかったら来年はもうちょっとマシな玉を見せてみろよな！」`,
                voice: 'complainer',
              };

    spotlightEl.className = `ending-spotlight rank-${spotlightConfig.rank}`;
    const stillHtml =
      spotlightConfig.rank === 'S'
        ? '<img class="ending-cg-still" src="./assets/bg/title-keyvisual.jpg" alt="月渡川花火大会 Sランク記念スチル">'
        : '';
    spotlightEl.innerHTML = `
      ${spotlightConfig.rank === 'S' ? '' : `<div class="spotlight-avatar">${spotlightConfig.avatarHtml}</div>`}
      <div class="spotlight-body">
        ${stillHtml}
        <div class="spotlight-head">
          <span class="spotlight-speaker">${applyRubyHtml(spotlightConfig.speaker)}</span>
          <span class="rank-pill rank-${spotlightConfig.rank}">${applyRubyHtml(spotlightConfig.badge)}</span>
        </div>
        <p class="spotlight-quote">${applyRubyHtml(spotlightConfig.quote)}</p>
      </div>
    `;
    if (spotlightConfig.voice) playVoice(spotlightConfig.voice);
  }

  const audCount = Number(cur.audienceCount || 120);
  const audText = audCount.toLocaleString('ja-JP');
  const reactionLines = [
    [
      '先輩委員',
      rank === 'A'
        ? `「打ち上げから片付けまで、事故ゼロ、笑顔満点だ。来年もこの調子でしっかり続けていこう！」`
        : cur.totalShots >= 70
          ? `「安全確認、異常なし！…いやぁ、何年も俺達で届出を続けてきて本当によかった。お前が取り戻してくれた${cur.totalShots}発もの夜空、忘れられないな。」`
          : cur.totalShots >= 50
            ? `「安全確認、異常なし！${cur.totalShots}発まで届いて地元取材まで来てくれたんだ、月渡川に確かな灯が戻ってきたな。よくやった！」`
            : cur.totalShots >= 25
              ? `「安全確認、異常なし！${cur.totalShots}発まで持ち直せたのは大きな一歩だ。次こそ50発の壁を越えてみせよう！」`
              : `「安全確認、異常なし。${cur.totalShots}発とまだ小さな大会だったが、灯を消さずに繋いだことに意味がある。来年こそ大きく立て直そう！」`,
    ],
    [
      '商店街のみんな',
      cur.totalShots >= 70
        ? `「クライマックスの${cur.climaxShots}発連発、鳥肌が立ったよ！全${cur.totalShots}発、本当にありがとう！」`
        : cur.totalShots >= 50
          ? `「昨年の3発から${cur.totalShots}発まで増えたんだね！取材も来てくれて、胸がいっぱいだよ！」`
          : cur.totalShots >= 25
            ? `「${cur.totalShots}発まで増えて、川辺に笑顔が戻ってきたよ。来年こそ50発以上を目指そうね！」`
            : `「まだ${cur.totalShots}発の小さな大会だったけれど、今年も夜空に上がってくれてほっとしたよ。来年こそ商店街みんなで盛り上げようね！」`,
    ],
    [
      '花火師・源さん',
      cur.bigShellCount >= 6
        ? `「大玉${cur.bigShellCount}発、どれも気持ちよく開いたな。お前と組めてよかった。」`
        : cur.bigShellCount >= 1
          ? `「大玉${cur.bigShellCount}発、まずは悪くない手応えだ。来年はもっとでかい玉を任せてやるからな！」`
          : '「今年は大玉までは届かなかったが、火を絶やさなかっただけ上出来だ。次は試し打ちで腕を見せてくれよ！」',
    ],
    [
      '月渡みなみ',
      cur.totalShots < 50
        ? `「今夜は取材ではなく、ひとりの観覧客として川辺から見守っていました。${cur.totalShots}発の光、綺麗でしたよ。来年こそ50発以上で取材させてくださいね！」`
        : audCount >= 900
          ? `「観客動員約${audText}人！会場から大歓声が上がりました！月渡川の忘れられない夏になりました！」`
          : `「観客動員約${audText}人！川辺にたくさんの笑顔と拍手が広がっていましたよ。来年がますます楽しみです！」`,
    ],
  ];

  $('ending-reactions').innerHTML = reactionLines
    .map(
      ([sp, txt]) =>
        `<div class="ending-quote-item"><strong>${applyRubyHtml(sp)}</strong>${applyRubyHtml(txt)}</div>`
    )
    .join('');

  $('ending-compare').innerHTML = `
    <div class="compare-card">
      <h3>昨年の月渡川花火大会</h3>
      <ul class="compare-list">
        <li>総発数: ${base.totalShots}発</li>
        <li>花火種目: 2品目（菊・牡丹）</li>
        <li>大玉: 0発</li>
        <li>観客動員: 約120人（静かな川辺）</li>
      </ul>
    </div>
    <div class="compare-card highlight">
      <h3>今年の月渡川花火大会</h3>
      <ul class="compare-list">
        <li>総発数: <strong>${cur.totalShots}発（終景 ${cur.climaxShots}発集中）</strong></li>
        <li>花火種目: <strong>${cur.varietyCount}品目${cur.secret ? ` ＋ 特別仕込み玉「${cur.secret.name}」` : ''}</strong></li>
        <li>大玉: <strong>${cur.bigShellCount}発</strong></li>
        <li>観客動員: <strong>約${audText}人（${cur.crowdLabel}）</strong></li>
        <li>演出: <strong>${cur.tasteLabel} ／ ${cur.climaxLabel}</strong></li>
      </ul>
    </div>
  `;

  const colBar = $('ending-collection-bar');
  if (colBar) {
    const rec = loadRecords();
    const foundSet = new Set(rec.secrets || []);
    colBar.innerHTML = `
      <span class="ecb-label">${applyRubyHtml(`特別仕込み玉 図鑑：${foundSet.size} / ${SECRET_CATALOG.length} 発見`)}</span>
      <div class="ecb-pills">
        ${SECRET_CATALOG.map((s) => `<span class="tc-badge${foundSet.has(s.id) ? ' found' : ''}">${foundSet.has(s.id) ? s.name : '？ 未発見'}</span>`).join('')}
      </div>
    `;
  }

  const verifyEl = $('ending-verify');
  if (verifyEl) {
    verifyEl.textContent = '';
    verifyEl.hidden = true;
  }

  const quickStats = $('ending-quick-stats');
  if (quickStats) {
    quickStats.innerHTML = `
      <div class="eqs-chip"><span>${applyRubyHtml('総発数')}</span><strong>3発 → ${cur.totalShots}発</strong></div>
      <div class="eqs-chip"><span>${applyRubyHtml('花火種目')}</span><strong>2品目 → ${cur.varietyCount}品目</strong></div>
      <div class="eqs-chip"><span>${applyRubyHtml('大玉')}</span><strong>0発 → ${cur.bigShellCount}発</strong></div>
      <div class="eqs-chip"><span>${applyRubyHtml('観客動員')}</span><strong>約120人 → 約${audText}人</strong></div>
    `;
  }

  setEndingTab(0);
  rubyizeTextNodes($('ending-compare'));
}

let endingTabIndex = 0;

function setEndingTab(idx) {
  const panes = [...document.querySelectorAll('[data-epane]')];
  const tabs = [...document.querySelectorAll('[data-etab]')];
  if (panes.length === 0) return;
  endingTabIndex = (idx + panes.length) % panes.length;
  panes.forEach((p, i) => p.classList.toggle('active', i === endingTabIndex));
  tabs.forEach((t, i) => {
    const active = i === endingTabIndex;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', String(active));
  });
  if (endingTabIndex === 2) {
    const badge = document.querySelector('[data-etab="2"] .tab-new-badge');
    if (badge) badge.remove();
  }
}

/* ================= 1-Screen Plan Switcher & Watch Wrapper ================= */
let endingPlanDraft = null;

function renderEndingPlanForm() {
  const form = $('ep-form');
  if (!form || !endingPlanDraft) return;
  const shortTitles = {
    q1: '配色（メインの色）',
    q2: 'プログラム時間（100・120・140秒）',
    q3: '今夜の目玉（特別仕込み玉）',
    q4: 'クライマックス演出',
  };
  form.innerHTML = SURVEY_QUESTIONS.map((q) => {
    const cur = endingPlanDraft[q.id];
    const btns = q.options
      .map((opt) => {
        const selected = cur === opt.id;
        return `
          <button type="button" class="ep-opt-btn${selected ? ' selected' : ''}" data-qid="${q.id}" data-oid="${opt.id}">
            <span class="ep-opt-main">${applyRubyHtml(opt.label)}</span>
          </button>
        `;
      })
      .join('');
    return `
      <div class="ep-group">
        <div class="ep-group-label">${applyRubyHtml(shortTitles[q.id] || q.title)}</div>
        <div class="ep-options">${btns}</div>
      </div>
    `;
  }).join('');

  form.querySelectorAll('.ep-opt-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.vnClick();
      endingPlanDraft[btn.dataset.qid] = btn.dataset.oid;
      renderEndingPlanForm();
    });
  });
}

function openEndingPlanModal() {
  const ov = $('ending-plan-overlay');
  if (!ov) return;
  endingPlanDraft = {
    ...(state.story.ch5?.answers || { q1: 'gold', q2: 'sec120', q3: 'mizuhanabi', q4: 'wide_bloom' }),
  };
  renderEndingPlanForm();
  ov.hidden = false;
}

function closeEndingPlanModal() {
  const ov = $('ending-plan-overlay');
  if (ov) ov.hidden = true;
}

function commitEndingPlanDraft() {
  if (!endingPlanDraft) return;
  state.story.ch5 = {
    played: true,
    answers: { ...endingPlanDraft },
  };
  saveProgress();
}

let watchBridgeTimer = null;

function hideWatchBridge() {
  if (watchBridgeTimer) {
    clearTimeout(watchBridgeTimer);
    watchBridgeTimer = null;
  }
  const el = $('watch-era-bridge');
  if (!el) return;
  el.classList.add('fading');
  watchBridgeTimer = setTimeout(() => {
    el.hidden = true;
    el.classList.remove('fading');
    watchBridgeTimer = null;
  }, 420);
}

// 鑑賞モードの花火プレイヤー（無改変の上流）にも、こちらの消音設定を引き継ぐ。
// プレイヤー自身の設定UI（本編は「サウンド全体」、軽量版は「音」ボタン）を操作するだけで、中身には手を入れない。
// こちらの都合で消した場合だけ印を残し、消音を解いたあとの次回に元へ戻す。
const WATCH_MUTED_BY_STORY_KEY = 'hanabi_story_watch_muted_by_story';
function syncWatchFrameMute() {
  try {
    const doc = $('watchFrame')?.contentDocument;
    if (!doc) return;
    const setSound = (on) => {
      const box = doc.getElementById('sSound');
      if (box) {
        if (box.checked !== on) {
          box.checked = on;
          box.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        }
        return false;
      }
      const btn = doc.getElementById('classicSound');
      if (btn && (btn.getAttribute('aria-pressed') === 'true') !== on) {
        btn.click();
        return true;
      }
      return false;
    };
    if (state.muted) {
      if (setSound(false)) localStorage.setItem(WATCH_MUTED_BY_STORY_KEY, '1');
    } else if (localStorage.getItem(WATCH_MUTED_BY_STORY_KEY)) {
      localStorage.removeItem(WATCH_MUTED_BY_STORY_KEY);
      setSound(true);
    }
  } catch {
    // 枠の中に触れない環境では、プレイヤー側の設定にそのまま任せる
  }
}

function openWatchMode(from = 'entry') {
  stopPlayerShow();
  stopTelop();
  const toEndingBtn = $('btn-watch-to-ending');
  if (toEndingBtn) toEndingBtn.hidden = from !== 'ending';
  const wf = $('watchFrame');
  if (wf) {
    if (!wf.dataset.muteSyncBound) {
      wf.dataset.muteSyncBound = '1';
      wf.addEventListener('load', syncWatchFrameMute);
    }
    wf.src = './watch/index.html';
  }
  showScreen('watch');
  armWatchReturnBarFade();

  const bridge = $('watch-era-bridge');
  if (bridge) {
    if (watchBridgeTimer) {
      clearTimeout(watchBridgeTimer);
      watchBridgeTimer = null;
    }
    if (from === 'ending') {
      bridge.classList.remove('fading');
      bridge.hidden = false;
      watchBridgeTimer = setTimeout(() => hideWatchBridge(), 2400);
    } else {
      bridge.hidden = true;
      bridge.classList.remove('fading');
    }
  }
}

function downloadCommemorationCard(prog) {
  const w = 1200;
  const h = 630;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep night sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#070d1f');
  sky.addColorStop(0.58, '#101a38');
  sky.addColorStop(1, '#050812');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative fireworks bursts in background
  const drawBurst = (cx, cy, r, color) => {
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24;
      const g = ctx.createLinearGradient(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      g.addColorStop(0, 'rgba(255, 248, 220, 0.32)');
      g.addColorStop(1, color);
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.restore();
  };
  drawBurst(205, 165, 115, 'rgba(245, 211, 140, 0.04)');
  drawBurst(1005, 185, 140, 'rgba(255, 148, 178, 0.05)');
  drawBurst(930, 420, 95, 'rgba(139, 229, 194, 0.04)');

  // Stars
  ctx.fillStyle = 'rgba(255, 246, 220, 0.45)';
  for (let i = 0; i < 65; i++) {
    const sx = ((i * 197 + 43) % (w - 80)) + 40;
    const sy = ((i * 113 + 29) % 360) + 30;
    const sr = (i % 3 === 0 ? 1.8 : 1.1);
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gold double border & corner accents
  ctx.strokeStyle = 'rgba(245, 211, 140, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(28, 28, w - 56, h - 56);
  ctx.strokeStyle = 'rgba(245, 211, 140, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(40, 40, w - 80, h - 80);

  // Header
  const serif = '"BIZ UDPMincho", "Yu Mincho", "Hiragino Mincho ProN", serif';
  const sans = '"BIZ UDPGothic", "Yu Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5d38c';
  ctx.font = `700 22px ${serif}`;
  ctx.fillText('月渡川花火大会　開催記念証', w / 2, 98);

  ctx.fillStyle = '#fff8ea';
  ctx.font = `700 54px ${serif}`;
  ctx.fillText('月渡川花火大会', w / 2, 162);

  ctx.fillStyle = 'rgba(244, 238, 224, 0.84)';
  ctx.font = `400 24px ${serif}`;
  ctx.fillText(prog.moodSubtitle || 'もう一度、この川の夜空に夏を咲かせる。', w / 2, 206);

  // Divider line
  const divGrad = ctx.createLinearGradient(260, 0, w - 260, 0);
  divGrad.addColorStop(0, 'rgba(245, 211, 140, 0)');
  divGrad.addColorStop(0.5, 'rgba(245, 211, 140, 0.75)');
  divGrad.addColorStop(1, 'rgba(245, 211, 140, 0)');
  ctx.strokeStyle = divGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(260, 234);
  ctx.lineTo(w - 260, 234);
  ctx.stroke();

  // Rank seal on left + 4 metrics grid on right
  const rank = prog.evaluation?.overallRank || 'C';
  const rankColors = { S: '#ffd76a', A: '#8be5c2', B: '#89c8ff', C: '#e0a0a8' };
  const sealX = 215;
  const sealY = 368;
  ctx.save();
  ctx.beginPath();
  ctx.arc(sealX, sealY, 86, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12, 18, 38, 0.85)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = rankColors[rank] || '#f5d38c';
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 76, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(244, 238, 224, 0.78)';
  ctx.font = `700 18px ${sans}`;
  ctx.fillText('総合評価', sealX, sealY - 34);
  ctx.fillStyle = rankColors[rank] || '#f5d38c';
  ctx.font = `700 76px ${serif}`;
  ctx.fillText(rank, sealX, sealY + 34);
  ctx.restore();

  const stats = [
    ['総発数', `3発 → ${prog.totalShots}発`],
    ['花火種目', `2品目 → ${prog.varietyCount}品目`],
    ['大玉（8号玉）', `0発 → ${prog.bigShellCount}発`],
    ['観客動員', `約120人 → 約${Number(prog.audienceCount || 120).toLocaleString('ja-JP')}人`],
  ];
  const cardX = 365;
  const cardY = 278;
  const cardW = 365;
  const cardH = 82;
  const gapX = 24;
  const gapY = 18;
  stats.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = cardX + col * (cardW + gapX);
    const y = cardY + row * (cardH + gapY);
    ctx.fillStyle = 'rgba(14, 22, 46, 0.78)';
    ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = 'rgba(245, 211, 140, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, y, cardW, cardH);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(245, 211, 140, 0.86)';
    ctx.font = `700 17px ${sans}`;
    ctx.fillText(label, x + 20, y + 30);
    ctx.fillStyle = '#fff8ea';
    ctx.font = `700 28px ${serif}`;
    ctx.fillText(val, x + 20, y + 65);
  });

  // Special shell + footer line
  ctx.textAlign = 'center';
  const secretName = prog.secret?.name ? `特別仕込み玉「${prog.secret.name}」` : '';
  const footerSummary = [prog.tasteLabel, secretName, prog.climaxLabel].filter(Boolean).join('　／　');
  ctx.fillStyle = '#ffe39b';
  ctx.font = `700 21px ${serif}`;
  ctx.fillText(footerSummary, w / 2, 522);

  ctx.fillStyle = 'rgba(200, 210, 232, 0.64)';
  ctx.font = `400 17px ${sans}`;
  ctx.fillText('月渡川花火大会 — はじまりの夏', w / 2, 558);

  ctx.fillStyle = 'rgba(245, 211, 140, 0.72)';
  ctx.font = `400 15px ${serif}`;
  ctx.fillText('この夜空は、月渡川の人々の意思を形にしたものです。', w / 2, 588);

  // Showa-style vermilion seal stamp at bottom-right
  ctx.save();
  ctx.translate(w - 118, h - 112);
  ctx.rotate(-0.08);
  ctx.strokeStyle = 'rgba(220, 74, 62, 0.88)';
  ctx.fillStyle = 'rgba(220, 74, 62, 0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(235, 92, 78, 0.95)';
  ctx.font = `700 22px ${serif}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${rank}認定`, 0, 1);
  ctx.restore();

  const safeSecret = (prog.secret?.name || '花火大会').replace(/[\\/:*?"<>|\s]/g, '');
  const link = document.createElement('a');
  link.download = `月渡川-${safeSecret}-${rank}-${prog.totalShots}発.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function shareEndingToX(prog) {
  const rank = prog.evaluation?.overallRank || 'C';
  const subtitle = prog.moodSubtitle ? `『${prog.moodSubtitle}』` : '『月渡川花火大会 — はじまりの夏』';
  const secretPart = prog.secret?.name ? `｜目玉は「${prog.secret.name}」` : '';
  const lead =
    rank === 'S'
      ? `${subtitle}——月渡川花火大会、全${prog.totalShots}発の大成功を記念に残します！`
      : rank === 'A'
        ? `${subtitle}——月渡川花火大会、全${prog.totalShots}発の見事な夏の夜でした！`
        : `${subtitle}——月渡川花火大会、全${prog.totalShots}発を打ち上げました！次はさらに大きな夜空へ。`;
  const lines = [
    lead,
    `総合評価【${rank}ランク】｜${prog.varietyCount}品目・大玉${prog.bigShellCount}発・動員約${Number(prog.audienceCount || 120).toLocaleString('ja-JP')}人${secretPart}`,
    `#月渡川花火大会 #デプロイナウ`,
  ];
  const loc = window.location.href;
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(loc);
  const params = new URLSearchParams({ text: lines.join('\n') });
  if (!isLocal && /^https?:\/\//i.test(loc)) {
    params.set('url', loc);
  }
  window.open(`https://twitter.com/intent/tweet?${params.toString()}`, '_blank', 'noopener,noreferrer');
}

/* ================= Event Wiring ================= */
function resetStory() {
  state.story = createInitialStoryState();
  resetStoryRetries();
  state.hasWatchedPrologue = false;
  state.backlog = [];
  saveProgress();
  openChapter('prologue', false);
}

const MUTE_STORAGE_KEY = 'hanabi_story_muted_v1';

function toggleGlobalMute() {
  state.muted = !state.muted;
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, state.muted ? '1' : '0');
  } catch {
    // 保存できない環境では、このページを開いている間だけ有効
  }
  setAudioMuted(state.muted);
  updateMuteButton();
  sendToPlayer({ type: 'setMuted', muted: state.muted });
}

function bindEvents() {
  // Unlock Web Audio BGM & SFX on first interaction
  const onFirstInteract = () => {
    unlockAudio();
    window.removeEventListener('pointerdown', onFirstInteract);
    window.removeEventListener('keydown', onFirstInteract);
  };
  window.addEventListener('pointerdown', onFirstInteract, { passive: true });
  window.addEventListener('keydown', onFirstInteract, { passive: true });

  document.querySelectorAll('.js-global-mute').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleGlobalMute();
    });
  });

  document.querySelectorAll('.js-global-ruby').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleGlobalRuby();
    });
  });

  $('vn-eyecatch')?.addEventListener('click', () => hideEyecatch());
  $('vn-prologue-intro')?.addEventListener('click', () => {
    sfx.vnClick();
    hidePrologueIntro(true);
  });

  $('btn-vn-auto')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isBacklogOpen()) return;
    sfx.vnClick();
    state.vnAuto = !state.vnAuto;
    updateVnAutoButton();
    if (state.vnAuto && !state.vnIsTyping) {
      scheduleVnAutoAdvance();
    } else if (!state.vnAuto) {
      clearVnAutoTimer();
    }
  });

  $('btn-vn-backlog')?.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.vnClick();
    openBacklog();
  });
  $('btn-backlog-close')?.addEventListener('click', () => closeBacklog());
  keepTabInside($('vn-backlog-overlay'));
  $('vn-backlog-overlay')?.addEventListener('click', (e) => {
    if (e.target === $('vn-backlog-overlay')) closeBacklog();
  });

  $('btn-vn-skip')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isBacklogOpen()) return;
    sfx.vnClick();
    skipVnScript();
  });

  $('btn-game-close')?.addEventListener('click', () => {
    sfx.vnClick();
    clearActiveMinigame();
  });

  $('btn-enter-story-menu')?.addEventListener('click', () => {
    sfx.vnClick();
    updateTitleResumeButton();
    setTitleMenuView('story');
  });

  $('btn-story-menu-back')?.addEventListener('click', () => {
    sfx.vnClick();
    setTitleMenuView('root');
  });

  $('btn-open-minigame-menu')?.addEventListener('click', () => {
    sfx.vnClick();
    setTitleMenuView('minigames');
  });

  $('btn-minigame-menu-back')?.addEventListener('click', () => {
    sfx.vnClick();
    setTitleMenuView('story');
  });

  document.querySelectorAll('[data-free-mg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.vnClick();
      launchFreeMinigame(btn.dataset.freeMg);
    });
  });

  // 話セレクト：その話以降の進行（ミニゲームの結果）が消える場合は、もう一度押すまで実行しない
  let jumpArmedBtn = null;
  let jumpArmTimer = null;
  const disarmJump = () => {
    clearTimeout(jumpArmTimer);
    jumpArmTimer = null;
    if (jumpArmedBtn) jumpArmedBtn.classList.remove('confirm-armed');
    jumpArmedBtn = null;
    const hint = $('tcs-confirm-hint');
    if (hint) {
      hint.hidden = true;
      hint.textContent = '';
    }
  };
  $('btn-story-menu-back')?.addEventListener('click', disarmJump);
  document.querySelectorAll('[data-jump-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.vnClick();
      const targetCh = btn.dataset.jumpCh;
      const targetNum = Number((targetCh || '').replace('ch', '')) || 1;
      const order = ['prologue', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'final'];
      const losesProgress =
        order.indexOf(state.chapterId) > targetNum ||
        [1, 2, 3, 4, 5].some((n) => n >= targetNum && state.story[`ch${n}`]?.played);
      if (losesProgress && jumpArmedBtn !== btn) {
        disarmJump();
        jumpArmedBtn = btn;
        btn.classList.add('confirm-armed');
        const hint = $('tcs-confirm-hint');
        if (hint) {
          hint.textContent = `${targetNum}話以降の進行と結果が消えます。もう一度「${targetNum}話」を押すと、${targetNum}話からやり直します。`;
          hint.hidden = false;
        }
        jumpArmTimer = setTimeout(disarmJump, 6000);
        return;
      }
      disarmJump();
      const fresh = createInitialStoryState();
      resetStoryRetries(); // 章を選び直したら、やり直しの回数も最初から
      if (targetNum <= 1) state.story.ch1 = fresh.ch1;
      if (targetNum <= 2) state.story.ch2 = fresh.ch2;
      if (targetNum <= 3) state.story.ch3 = fresh.ch3;
      if (targetNum <= 4) state.story.ch4 = fresh.ch4;
      if (targetNum <= 5) state.story.ch5 = fresh.ch5;
      openChapter(targetCh);
    });
  });

  $('btn-title-game-close')?.addEventListener('click', () => {
    sfx.vnClick();
    closeFreeMinigame();
  });

  $('btn-resume-story')?.addEventListener('click', () => {
    if ($('btn-resume-story')?.disabled) return;
    sfx.vnClick();
    resumeStory();
  });

  let resetConfirmArmed = false;
  let resetConfirmTimer = null;
  function disarmResetConfirm() {
    resetConfirmArmed = false;
    clearTimeout(resetConfirmTimer);
    resetConfirmTimer = null;
    const btn = $('btn-open-story');
    if (!btn) return;
    btn.classList.remove('confirm-armed');
    const titleEl = btn.querySelector('.vn-menu-main');
    const subEl = btn.querySelector('.vn-menu-sub');
    if (titleEl && titleEl.dataset.origHtml) titleEl.innerHTML = titleEl.dataset.origHtml;
    if (subEl && subEl.dataset.origHtml) subEl.innerHTML = subEl.dataset.origHtml;
  }

  $('btn-story-menu-back')?.addEventListener('click', () => disarmResetConfirm());

  $('btn-open-story').addEventListener('click', () => {
    sfx.vnClick();
    const inProgress = state.chapterId !== 'prologue' || state.hasWatchedPrologue;
    if (inProgress && !resetConfirmArmed) {
      resetConfirmArmed = true;
      const btn = $('btn-open-story');
      btn.classList.add('confirm-armed');
      const titleEl = btn.querySelector('.vn-menu-main');
      const subEl = btn.querySelector('.vn-menu-sub');
      if (titleEl) {
        if (!titleEl.dataset.origHtml) titleEl.dataset.origHtml = titleEl.innerHTML;
        titleEl.textContent = '本当に4月からやり直す？（もう一度押す）';
      }
      if (subEl) {
        if (!subEl.dataset.origHtml) subEl.dataset.origHtml = subEl.innerHTML;
        subEl.textContent = '現在の途中セーブはリセットされます';
      }
      clearTimeout(resetConfirmTimer);
      resetConfirmTimer = setTimeout(disarmResetConfirm, 4500);
      return;
    }
    disarmResetConfirm();
    resetStory();
  });

  $('btn-story-entry').addEventListener('click', () => showScreen('entry'));
  $('btn-final-entry').addEventListener('click', () => showScreen('entry'));
  $('btn-ending-entry')?.addEventListener('click', () => showScreen('entry'));

  // Tap/click or Enter/Space on VN dialogue box advances text
  $('vn-textbox').addEventListener('click', () => advanceVnLine());
  window.addEventListener('keydown', (e) => {
    if (!$('ending-plan-overlay')?.hidden) {
      if (e.key === 'Escape') closeEndingPlanModal();
      return;
    }
    if (!$('title-game-overlay')?.hidden) {
      if (e.key === 'Escape') {
        sfx.vnClick();
        closeFreeMinigame();
      }
      return;
    }
    if (!$('vn-backlog-overlay').hidden) {
      if (e.key === 'Escape') closeBacklog();
      return;
    }
    if (!$('vn-status-overlay')?.hidden) {
      return;
    }
    if (!$('vn-game-overlay').hidden) {
      if (e.key === 'Escape') {
        sfx.vnClick();
        clearActiveMinigame();
      }
      return;
    }
    if (!$('vn-prologue-intro').hidden) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        sfx.vnClick();
        hidePrologueIntro(true);
      }
      return;
    }
    if (!$('vn-eyecatch').hidden) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        hideEyecatch();
      }
      return;
    }
    if (state.screen === 'story') {
      if (e.key === 'Enter' || e.key === ' ') {
        if (document.activeElement?.tagName !== 'BUTTON') {
          e.preventDefault();
          advanceVnLine();
        }
      }
    }
  });

  $('btn-start-final-show').addEventListener('click', () => {
    sfx.vnClick();
    playVoice('minami-start');
    const prog = buildStoryProgram(state.story, state.seed);
    launchProgramOnStage(prog, 'final');
  });

  let finalRestartArmed = false;
  let finalRestartTimer = null;
  $('btn-restart-story').addEventListener('click', () => {
    sfx.vnClick();
    const btn = $('btn-restart-story');
    if (!finalRestartArmed) {
      finalRestartArmed = true;
      btn.textContent = '本当に4月からやり直す？';
      btn.classList.add('confirm-armed-pill');
      clearTimeout(finalRestartTimer);
      finalRestartTimer = setTimeout(() => {
        finalRestartArmed = false;
        btn.textContent = '4月からやり直す';
        btn.classList.remove('confirm-armed-pill');
      }, 4500);
      return;
    }
    finalRestartArmed = false;
    clearTimeout(finalRestartTimer);
    btn.textContent = '4月からやり直す';
    btn.classList.remove('confirm-armed-pill');
    resetStory();
  });

  $('btn-redo-ch5-program')?.addEventListener('click', () => {
    sfx.vnClick();
    openChapter('ch5');
  });

  $('btn-stage-mute').addEventListener('click', () => toggleGlobalMute());

  $('btn-stage-exit').addEventListener('click', () => {
    const goEnding =
      state.activeShowKind === 'final' &&
      (state.stageAfterglowTriggered || Boolean(state.stageAfterglowTimer));
    stopPlayerShow();
    stopTelop();
    if (state.activeShowKind === 'prologue') {
      state.hasWatchedPrologue = true;
      openChapter('prologue', true);
    } else if (goEnding) {
      renderEnding();
      showScreen('ending');
    } else {
      renderFinalPrep();
      showScreen('finalPrep');
    }
  });

  $('btn-stage-retry').addEventListener('click', () => {
    hideStageError();
    stopTelop();
    const pf = $('playerFrame');
    if (pf) pf.src = 'about:blank';
    state.playerLoaded = false;
    state.playerReady = false;
    if (state.activeProgram) {
      const prog = state.activeProgram;
      const kind = state.activeShowKind || 'final';
      setTimeout(() => {
        if (state.screen === 'stage') {
          launchProgramOnStage(prog, kind);
        }
      }, 150);
    }
  });

  $('btn-stage-error-back').addEventListener('click', () => {
    stopPlayerShow();
    stopTelop();
    if (state.activeShowKind === 'prologue') openChapter('prologue', state.hasWatchedPrologue);
    else {
      renderFinalPrep();
      showScreen('finalPrep');
    }
  });

  $('btn-ending-replay').addEventListener('click', () => {
    if (state.activeProgram) {
      launchProgramOnStage(state.activeProgram, 'final');
    }
  });

  $('btn-ending-retry-ch5')?.addEventListener('click', () => {
    sfx.vnClick();
    openEndingPlanModal();
  });

  $('btn-ep-close')?.addEventListener('click', () => {
    sfx.vnClick();
    closeEndingPlanModal();
  });

  $('ending-plan-overlay')?.addEventListener('click', (e) => {
    if (e.target === $('ending-plan-overlay')) closeEndingPlanModal();
  });

  $('btn-ep-launch')?.addEventListener('click', () => {
    sfx.vnClick();
    commitEndingPlanDraft();
    closeEndingPlanModal();
    const prog = buildStoryProgram(state.story, state.seed);
    launchProgramOnStage(prog, 'final');
  });

  $('btn-ep-program')?.addEventListener('click', () => {
    sfx.vnClick();
    commitEndingPlanDraft();
    closeEndingPlanModal();
    renderFinalPrep();
    showScreen('finalPrep');
  });

  // Ending tabs, arrows, and horizontal touch/pointer swipe
  document.querySelectorAll('[data-etab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      sfx.vnClick();
      setEndingTab(Number(tab.dataset.etab));
    });
  });
  $('btn-ending-prev')?.addEventListener('click', () => {
    sfx.vnClick();
    setEndingTab(endingTabIndex - 1);
  });
  $('btn-ending-next')?.addEventListener('click', () => {
    sfx.vnClick();
    setEndingTab(endingTabIndex + 1);
  });
  const swipeStage = $('ending-swipe-stage');
  if (swipeStage) {
    let startX = null;
    swipeStage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      startX = e.clientX;
    });
    swipeStage.addEventListener('pointerup', (e) => {
      if (startX == null) return;
      const dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) >= 48) {
        sfx.vnClick();
        setEndingTab(endingTabIndex + (dx < 0 ? 1 : -1));
      }
    });
  }

  // 開いたらフォーカスを中へ移し、閉じたら開いたボタンへ戻す（キーボード・読み上げ利用者向け）
  const closeAbout = () => {
    const ov = $('about-overlay');
    if (!ov || ov.hidden) return;
    ov.hidden = true;
    $('btn-open-about')?.focus({ preventScroll: true });
  };
  $('btn-open-about')?.addEventListener('click', () => {
    sfx.vnClick();
    const ov = $('about-overlay');
    if (ov) {
      ov.hidden = false;
      $('btn-about-close')?.focus({ preventScroll: true });
    }
  });
  $('btn-about-close')?.addEventListener('click', () => {
    sfx.vnClick();
    closeAbout();
  });
  $('about-overlay')?.addEventListener('click', (e) => {
    if (e.target === $('about-overlay')) {
      sfx.vnClick();
      closeAbout();
    }
  });
  // Tab でフォーカスが背後のタイトル画面へ抜けないようにする
  $('about-overlay')?.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const items = [...$('about-overlay').querySelectorAll('button, a[href]')].filter((el) => el.offsetParent);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const ov = $('about-overlay');
      if (ov && !ov.hidden) {
        sfx.vnClick();
        closeAbout();
      }
    }
  });
  $('btn-watch-mode')?.addEventListener('click', () => {
    sfx.vnClick();
    openWatchMode('entry');
  });
  $('watch-era-bridge')?.addEventListener('click', () => hideWatchBridge());
  $('btn-ending-watch')?.addEventListener('click', () => {
    sfx.vnClick();
    openWatchMode('ending');
  });
  $('btn-ending-home')?.addEventListener('click', () => {
    sfx.vnClick();
    showScreen('entry');
  });
  $('btn-ending-save-card')?.addEventListener('click', () => {
    sfx.vnClick();
    const cur = state.activeProgram || buildStoryProgram(state.story, state.seed);
    downloadCommemorationCard(cur);
    const btn = $('btn-ending-save-card');
    if (btn) {
      const orig = btn.textContent;
      btn.textContent = '✓ 保存しました！';
      setTimeout(() => {
        btn.textContent = orig;
      }, 2200);
    }
  });
  $('btn-ending-share-x')?.addEventListener('click', () => {
    sfx.vnClick();
    const cur = state.activeProgram || buildStoryProgram(state.story, state.seed);
    shareEndingToX(cur);
  });
  $('btn-watch-to-title')?.addEventListener('click', () => {
    sfx.vnClick();
    showScreen('entry');
  });
  $('btn-watch-to-ending')?.addEventListener('click', () => {
    sfx.vnClick();
    renderEnding({ record: false });
    showScreen('ending');
  });
}

loadProgress();
// 前回の消音設定を引き継ぐ（音は最初の操作まで鳴らないので、ここで合わせれば間に合う）
try {
  if (localStorage.getItem(MUTE_STORAGE_KEY) === '1') {
    state.muted = true;
    setAudioMuted(true);
  }
} catch {
  // ignore
}
const garlandEl = $('vn-lantern-garland');
if (garlandEl) garlandEl.innerHTML = LANTERN_GARLAND_SVG;
hydrateUiIcons();
bindEvents();
updateTitleResumeButton();
updateMuteButton();
updateRubyButton();
const initTitleBg = $('titleBgFrame');
if (initTitleBg) {
  initTitleBg.addEventListener('load', () => {
    if (initTitleBg.src && initTitleBg.src.includes('titlebg=1')) {
      initTitleBg.classList.add('loaded');
    }
  });
}
syncTitleBackground();
setBgmTheme('spring');
if (isCompactMobile()) {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => preloadPortraits(), { timeout: 2500 });
  } else {
    setTimeout(() => preloadPortraits(), 1800);
  }
} else {
  preloadPortraits();
}

// HTMLに直接書いてある説明文にも、会話文と同じ方針でふりがなを付ける（ボタン名・見出し・表は対象外）
for (const sel of [
  '.title-env-note',
  '#title-menu-root .vn-menu-sub',
  '#title-menu-story .vn-menu-sub',
  '#title-menu-minigames span',
  '.tcs-label',
  '#ending-title',
]) {
  document.querySelectorAll(sel).forEach((el) => rubyizeTextNodes(el));
}
