(function initHanabiClassicBridge() {
  // WebGL2 が使えない端末では、上流の本編が同じフォルダの classic.html（2D軽量版）へ切り替わる。
  // その軽量版でもタイトル背景とストーリーの打ち上げ・終演が成立するよう、本編用ブリッジと同じ
  // メッセージ規約（hanabi-minigame-player）の最小実装を接続する。
  // 本編からの切り替え（classic.html?background=…）では titlebg / minigame の指定が引き継がれないため、
  // 切り替え元のURL（referrer）と、同一オリジンの親が置いた枠のidからも用途を判定する。
  function hostMode() {
    const own = new URLSearchParams(location.search);
    if (own.has('titlebg')) return 'titlebg';
    if (own.has('minigame')) return 'minigame';
    try {
      const from = new URL(document.referrer).searchParams;
      if (from.has('titlebg')) return 'titlebg';
      if (from.has('minigame')) return 'minigame';
    } catch {}
    try {
      const frameId = window.frameElement && window.frameElement.id;
      if (frameId === 'titleBgFrame') return 'titlebg';
      if (frameId === 'playerFrame') return 'minigame';
    } catch {}
    return null;
  }
  const mode = hostMode();
  const isTitleBg = mode === 'titlebg';
  if (!mode) return;

  const hideStyle = document.createElement('style');
  hideStyle.textContent =
    '#ui,#startOverlay{display:none!important;visibility:hidden!important;pointer-events:none!important}';
  document.head.appendChild(hideStyle);
  for (const id of ['ui', 'startOverlay']) {
    const el = document.getElementById(id);
    if (el) {
      el.hidden = true;
      el.inert = true;
      el.setAttribute('aria-hidden', 'true');
    }
  }

  // 開演ボタンを押さずに描画ループだけを始める
  showStarted = true;
  lastTime = performance.now();
  requestAnimationFrame(loop);

  if (isTitleBg) {
    // タイトル背景：無音のまま、軽量版の自動打ち上げに任せる
    soundOn = false;
    return;
  }

  const CHANNEL = 'hanabi-minigame-player';
  const PALETTE_MAP = { pink: 0, gold: 1, yellow: 2, blue: 3, emerald: 4, purple: 5, crimson: 6, silver: 7 };
  const LANE_RATIO = { left: 0.28, center: 0.5, right: 0.72 };
  // 軽量版に無い玉種は、見た目の近い玉種へ読み替える
  const TYPE_MAP = {
    chrysanthemum: 'chrysanthemum',
    peony: 'peony',
    willow: 'willow',
    crossette: 'crossette',
    double: 'double',
    ring: 'ring',
    palm: 'palm',
    kamuro: 'willow',
    hosoYanagi: 'willow',
    toraNoO: 'willow',
    saturn: 'ring',
    shiniri: 'double',
    yaeshin: 'double',
    mangekyo: 'double',
    senrin: 'star',
    hanarai: 'star',
    hachi: 'crossette',
    hiyusei: 'crossette',
    bunpo: 'crossette',
  };

  // 番組で指定された玉だけを上げる（自動打ち上げを止め、枠内タップでの追加も無効にする）
  lastAuto = -Infinity;
  document.addEventListener(
    'click',
    (e) => {
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    true
  );

  let activeSessionId = 0;
  let isMuted = false;
  let timers = [];
  let progressTimer = null;
  let launches = 0;
  let launchedLog = [];

  function postToParent(payload) {
    if (!window.parent || window.parent === window) return;
    const targetOrigin =
      window.location.origin && window.location.origin !== 'null' ? window.location.origin : '*';
    window.parent.postMessage({ channel: CHANNEL, lite: true, ...payload }, targetOrigin);
  }

  function applyMuteState() {
    soundOn = !isMuted;
    if (masterGain) masterGain.gain.value = isMuted ? 0 : 0.6;
  }

  function clearStageAndTimers() {
    activeSessionId += 1;
    for (const id of timers) clearTimeout(id);
    timers = [];
    if (progressTimer) {
      clearInterval(progressTimer);
      progressTimer = null;
    }
    rockets.length = 0;
    launches = 0;
    launchedLog = [];
  }

  function validateIncomingPlan(plan) {
    if (!plan || typeof plan !== 'object') return '番組データが不正です。';
    if (!Number.isInteger(plan.durationMs) || plan.durationMs < 10000 || plan.durationMs > 180000) {
      return `尺(durationMs)が範囲外です: ${plan.durationMs}`;
    }
    if (!Array.isArray(plan.shots) || plan.shots.length === 0 || plan.shots.length > 100) {
      return '打ち上げ予定(shots)は1〜100発である必要があります。';
    }
    for (let i = 0; i < plan.shots.length; i++) {
      const s = plan.shots[i];
      if (!s || !Number.isInteger(s.atMs) || s.atMs < 0 || s.atMs > plan.durationMs) {
        return `shots[${i}].atMs が不正です。`;
      }
    }
    return null;
  }

  function playShow(plan, opts = {}) {
    const err = validateIncomingPlan(plan);
    if (err) {
      postToParent({ type: 'error', code: 'INVALID_PLAN', message: err });
      return;
    }
    clearStageAndTimers();
    const mySession = activeSessionId;
    isMuted = Boolean(opts.muted);
    try {
      if (!audio && (window.AudioContext || window.webkitAudioContext)) initAudio();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    } catch (audioErr) {
      console.warn('[classic-bridge] audio init warning:', audioErr);
    }
    applyMuteState();

    const durationMs = plan.durationMs;
    const startedAt = performance.now();

    plan.shots.forEach((shot, index) => {
      timers.push(
        setTimeout(() => {
          if (mySession !== activeSessionId) return;
          const x = W * (LANE_RATIO[shot.lane] ?? 0.5);
          const go = Number(shot.go) || 5;
          const ty = H * (0.42 - (Math.min(10, Math.max(3, go)) - 3) * 0.036);
          const palette = PALETTES[PALETTE_MAP[shot.palette] ?? 1];
          rockets.push(new Rocket(x, H + 10, x, ty, TYPE_MAP[shot.type] || 'peony', palette));
          playLaunch();
          launches += 1;
          const rec = {
            index,
            atMs: shot.atMs,
            actualSimMs: Math.round(performance.now() - startedAt),
            type: shot.type,
            go: shot.go,
            palette: shot.palette,
            lane: shot.lane,
            totalLaunches: launches,
          };
          launchedLog.push(rec);
          postToParent({ type: 'shot', sessionId: mySession, ...rec });
        }, shot.atMs)
      );
    });

    timers.push(
      setTimeout(() => {
        if (mySession !== activeSessionId) return;
        if (progressTimer) {
          clearInterval(progressTimer);
          progressTimer = null;
        }
        postToParent({
          type: 'ended',
          sessionId: mySession,
          durationMs,
          plannedCount: plan.shots.length,
          actualLaunches: launches,
          actualExplosions: launches,
          launchedLog: launchedLog.slice(),
          upstream: __HANABI_UPSTREAM_INFO__,
        });
      }, durationMs)
    );

    progressTimer = setInterval(() => {
      if (mySession !== activeSessionId) return;
      const elapsedMs = Math.min(durationMs, Math.max(0, Math.round(performance.now() - startedAt)));
      postToParent({
        type: 'progress',
        sessionId: mySession,
        elapsedMs,
        durationMs,
        remainingMs: Math.max(0, durationMs - elapsedMs),
        actualLaunches: launches,
      });
    }, 200);

    postToParent({
      type: 'started',
      sessionId: mySession,
      durationMs,
      plannedCount: plan.shots.length,
      muted: isMuted,
      upstream: __HANABI_UPSTREAM_INFO__,
    });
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
    if (!msg || msg.channel !== CHANNEL) return;

    if (msg.type === 'ping') {
      postToParent({ type: 'ready', upstream: __HANABI_UPSTREAM_INFO__ });
    } else if (msg.type === 'play') {
      playShow(msg.plan, { muted: msg.muted });
    } else if (msg.type === 'stop') {
      clearStageAndTimers();
      postToParent({ type: 'stopped', sessionId: activeSessionId });
    } else if (msg.type === 'setMuted') {
      isMuted = Boolean(msg.muted);
      applyMuteState();
      postToParent({ type: 'mutedChanged', muted: isMuted });
    }
  });

  window.__HANABI_MINIGAME_PLAYER__ = {
    getUpstreamInfo: () => ({ ...__HANABI_UPSTREAM_INFO__ }),
    getState: () => ({ activeSessionId, lite: true, muted: isMuted, launches, launchedLog: launchedLog.slice() }),
  };

  postToParent({ type: 'ready', upstream: __HANABI_UPSTREAM_INFO__ });
})();
