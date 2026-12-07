(function initHanabiMinigameBridge() {
  // スマホでは描画解像度を抑える。上流は画面の画素密度どおり（最大3倍）に描くため、
  // 中位機種だと終盤の連発でGPUが追いつかず、描画そのものが失われることがある。
  // 花火は細かい光の粒なので、1.5倍までに抑えても見た目の差は小さい。
  try {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      const upstreamCalcDPR = calcDPR;
      calcDPR = () => Math.min(upstreamCalcDPR(), 1.5);
      resize();
    }
  } catch (e) {
    console.warn('[minigame-bridge] resolution cap warning:', e);
  }

  // Silent live-fireworks background mode for the Title screen (?titlebg=1)
  if (PARAMS.has('titlebg')) {
    hideOverlay();
    S.soundOn = false;
    S.showCards = false;
    S.showTitles = false;
    S.auto = true;
    paused = false;
    started = true;
    const hideIds = [
      'ui',
      'setBtn',
      'setPanel',
      'capBar',
      'sceneTitle',
      'cards',
      'startOverlay',
      'dbg',
      'programmeDoor',
      'programmePanel',
      'billPreview',
      'openingChoices',
    ];
    const hideStyle = document.createElement('style');
    hideStyle.textContent =
      '#ui,#setBtn,#setPanel,#capBar,#sceneTitle,#cards,#startOverlay,#dbg,#programmeDoor,#programmePanel,#billPreview,#openingChoices{display:none!important;visibility:hidden!important;pointer-events:none!important}';
    document.head.appendChild(hideStyle);
    for (const id of hideIds) {
      const el = document.getElementById(id);
      if (el) {
        el.hidden = true;
        el.inert = true;
        el.style.setProperty('display', 'none', 'important');
        el.setAttribute('aria-hidden', 'true');
      }
    }
    // Kick off a gentle opening burst right away so the title sky is immediately alive
    setTimeout(() => {
      try {
        launch(W * 0.28, null, 'chrysanthemum', 5, { palIdx: 1, fromX: W * 0.28 });
        setTimeout(() => {
          try {
            launch(W * 0.72, null, 'peony', 5, { palIdx: 6, fromX: W * 0.72 });
          } catch {}
        }, 700);
      } catch {}
    }, 250);
    return;
  }

  if (!PARAMS.has('minigame')) return;

  const CHANNEL = 'hanabi-minigame-player';
  const PALETTE_MAP = {
    pink: 0,
    gold: 1,
    yellow: 2,
    blue: 3,
    emerald: 4,
    purple: 5,
    crimson: 6,
    silver: 7,
  };
  const LANE_RATIO = {
    left: 0.28,
    center: 0.50,
    right: 0.72,
  };
  const ALLOWED_TYPES = new Set([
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
    'mangekyo',
    'senrin',
    'saturn',
    'mizuhanabi',
  ]);
  const ALLOWED_GO = new Set([3, 4, 5, 6, 7, 8, 10]);

  // Hide upstream overlay & HUD chrome so minigame UI owns program controls cleanly
  hideOverlay();
  S.auto = false;
  S.showCards = false;
  S.showTitles = false;
  started = false;

  const hideIds = [
    'ui',
    'setBtn',
    'setPanel',
    'capBar',
    'sceneTitle',
    'cards',
    'startOverlay',
    'dbg',
    'programmeDoor',
    'programmePanel',
    'billPreview',
    'openingChoices',
  ];
  const hideStyle = document.createElement('style');
  hideStyle.textContent =
    '#ui,#setBtn,#setPanel,#capBar,#sceneTitle,#cards,#startOverlay,#dbg,#programmeDoor,#programmePanel,#billPreview,#openingChoices{display:none!important;visibility:hidden!important;pointer-events:none!important}';
  document.head.appendChild(hideStyle);
  for (const id of hideIds) {
    const el = document.getElementById(id);
    if (el) {
      el.hidden = true;
      el.inert = true;
      el.style.setProperty('display', 'none', 'important');
      el.setAttribute('aria-hidden', 'true');
    }
  }

  // Prevent stray clicks on the player iframe from firing unscheduled shells
  document.addEventListener(
    'click',
    (e) => {
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    true
  );

  // 上流のキーボード操作（Space で一時停止、S で設定保存 など）がこの枠で効くと、
  // 番組が止まったまま終演が来なくなる。枠にフォーカスが入っても反応させない。
  for (const type of ['keydown', 'keyup', 'keypress']) {
    document.addEventListener(type, (e) => e.stopImmediatePropagation(), true);
  }

  // 万華鏡の柄は上流が「開く瞬間」に参照する。打ち上げ時に設定すると、玉が飛んでいる間に
  // 次の玉の指定で上書きされるため、玉ごとに覚えておき、開く直前に当てる。
  const upstreamExplode = explode;
  explode = function (x, y, rk) {
    if (rk && rk.__storyMangeStyle) mangeStyle = rk.__storyMangeStyle;
    return upstreamExplode(x, y, rk);
  };

  let activeSessionId = 0;
  let isMuted = false;
  let progressTimer = null;
  let showStartSimTime = 0;
  let launchedLog = [];
  let boatsHidden = false;

  function applyBoatsVisibility(hide) {
    try {
      if (hide) {
        boatsHidden = true;
        if (Array.isArray(boats)) boats.length = 0;
        if (Array.isArray(lanternStreaks)) lanternStreaks.length = 0;
        if (Array.isArray(lanternPools)) lanternPools.length = 0;
        if (typeof waterOccs !== 'undefined' && typeof waterOccN !== 'undefined') {
          waterOccN = 0;
          const addOcc = (x0, y0, x1, y1) => {
            if (waterOccN >= 10) return;
            waterOccs[waterOccN * 4] = x0 / W;
            waterOccs[waterOccN * 4 + 1] = 1 - y1 / H;
            waterOccs[waterOccN * 4 + 2] = x1 / W;
            waterOccs[waterOccN * 4 + 3] = 1 - y0 / H;
            waterOccN++;
          };
          if (smallBoat) {
            addOcc(
              smallBoat.x - 14 * smallBoat.k,
              smallBoat.y - 6 * smallBoat.k,
              smallBoat.x + 14 * smallBoat.k,
              smallBoat.y + 2 * smallBoat.k
            );
          }
          if (typeof rockingOccN !== 'undefined') rockingOccN = waterOccN;
          if (Array.isArray(barges)) {
            for (const bg of barges) {
              addOcc(bg.x - bg.w / 2, bg.y0 - 9 * bg.k, bg.x + bg.w / 2, bg.y0 + 4 * bg.k);
            }
          }
          if (typeof industry !== 'undefined' && industry && industry.pier) {
            const pjx = industry.x + industry.w * industry.pier.dx;
            addOcc(pjx - 2, WATER_Y, pjx + industry.pier.len + 4, WATER_Y + 10);
          }
        }
        withVirtualFrame(() => {
          drawSky();
          drawMask();
        });
        uploadSky();
        uploadMask();
        buildSolidMask();
      } else if (boatsHidden) {
        boatsHidden = false;
        rebuildStatic();
      }
    } catch (e) {
      console.warn('[minigame-bridge] boats visibility warning:', e);
    }
  }

  function postToParent(payload) {
    if (!window.parent || window.parent === window) return;
    const targetOrigin =
      window.location.origin && window.location.origin !== 'null'
        ? window.location.origin
        : '*';
    window.parent.postMessage({ channel: CHANNEL, ...payload }, targetOrigin);
  }

  function applyMuteState() {
    S.soundOn = !isMuted;
    if (audio && masterGain) {
      const target = isMuted ? 0 : 0.85 * (S.volume || 0.7);
      try {
        masterGain.gain.cancelScheduledValues(audio.currentTime);
        masterGain.gain.setValueAtTime(target, audio.currentTime);
      } catch {
        masterGain.gain.value = target;
      }
    }
  }

  function clearStageAndTimers() {
    activeSessionId += 1;
    if (progressTimer) {
      clearInterval(progressTimer);
      progressTimer = null;
    }
    events.length = 0;
    rockets.length = 0;
    movers.length = 0;
    cursor = 0;
    used = 0;
    S.auto = false;
    started = false;
    paused = false;
    launchedLog = [];
    if (audio && masterGain) {
      try {
        masterGain.gain.cancelScheduledValues(audio.currentTime);
        masterGain.gain.setValueAtTime(0, audio.currentTime);
      } catch {
        masterGain.gain.value = 0;
      }
    }
  }

  function validateIncomingPlan(plan) {
    if (!plan || typeof plan !== 'object') return '番組データが不正です。';
    if (plan.schemaVersion !== 1) return `未対応のschemaVersion: ${plan.schemaVersion}`;
    if (
      typeof plan.durationMs !== 'number' ||
      !Number.isInteger(plan.durationMs) ||
      plan.durationMs < 10000 ||
      plan.durationMs > 180000
    ) {
      return `尺(durationMs)が範囲外です: ${plan.durationMs}`;
    }
    if (!Array.isArray(plan.shots) || plan.shots.length === 0 || plan.shots.length > 100) {
      return '打ち上げ予定(shots)は1〜100発である必要があります。';
    }
    let prev = -1;
    for (let i = 0; i < plan.shots.length; i++) {
      const s = plan.shots[i];
      if (!s || typeof s !== 'object') return `shots[${i}]が不正です。`;
      if (typeof s.atMs !== 'number' || !Number.isInteger(s.atMs) || s.atMs < 0) {
        return `shots[${i}].atMs が不正です: ${s.atMs}`;
      }
      if (s.atMs < prev) return `shots[${i}].atMs の順序が不正です。`;
      if (s.atMs > plan.durationMs - 3500) {
        return `shots[${i}].atMs が終演時刻に近すぎます: ${s.atMs}`;
      }
      prev = s.atMs;
      if (!ALLOWED_TYPES.has(s.type)) return `未対応の玉種です: ${s.type}`;
      if (!ALLOWED_GO.has(s.go)) return `未対応の号数です: ${s.go}`;
      if (!(s.palette in PALETTE_MAP)) return `未対応の配色です: ${s.palette}`;
      if (!(s.lane in LANE_RATIO)) return `未対応の配置です: ${s.lane}`;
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
    applyBoatsVisibility(Boolean(opts.hideBoats) || plan.shots.length <= 5);
    const mySession = activeSessionId;
    isMuted = Boolean(opts.muted);

    // Initialize Web Audio inside play flow (triggered by user click in parent)
    try {
      if (!audio) initAudio();
      if (audio && audio.state === 'suspended') {
        audio.resume().catch(() => {});
      }
    } catch (audioErr) {
      // Audio failure must not break visual playback
      console.warn('[minigame-bridge] audio init warning:', audioErr);
    }
    applyMuteState();

    DBG.launches = 0;
    DBG.explosions = 0;
    S.auto = false;
    started = true;
    paused = false;
    showStartSimTime = simTime;
    launchedLog = [];

    const durationMs = plan.durationMs;

    // Schedule each shot on upstream simulation clock (after / simTime)
    plan.shots.forEach((shot, index) => {
      after(shot.atMs / 1000, () => {
        if (mySession !== activeSessionId) return;
        const rx = LANE_RATIO[shot.lane] ?? 0.5;
        const tx = W * rx;
        const palIdx = PALETTE_MAP[shot.palette] ?? 1;
        if (
          shot.mangeStyle &&
          (shot.mangeStyle === 'mosaic' ||
            shot.mangeStyle === 'bouquet' ||
            shot.mangeStyle === 'petal' ||
            shot.mangeStyle === 'layered')
        ) {
          mangeStyle = shot.mangeStyle;
        }
        const rocketsBefore = rockets.length;
        launch(tx, null, shot.type, shot.go, {
          palIdx,
          fromX: tx,
        });
        if (shot.type === 'mangekyo' && shot.mangeStyle && rockets.length > rocketsBefore) {
          rockets[rockets.length - 1].__storyMangeStyle = shot.mangeStyle;
        }
        const actualSimMs = Math.round((simTime - showStartSimTime) * 1000);
        const rec = {
          index,
          atMs: shot.atMs,
          actualSimMs,
          type: shot.type,
          go: shot.go,
          palette: shot.palette,
          lane: shot.lane,
          totalLaunches: DBG.launches,
        };
        launchedLog.push(rec);
        postToParent({
          type: 'shot',
          sessionId: mySession,
          ...rec,
        });
      });
    });

    // Schedule show end on upstream simulation clock
    after(durationMs / 1000, () => {
      if (mySession !== activeSessionId) return;
      if (progressTimer) {
        clearInterval(progressTimer);
        progressTimer = null;
      }
      started = false;
      postToParent({
        type: 'ended',
        sessionId: mySession,
        durationMs,
        plannedCount: plan.shots.length,
        actualLaunches: DBG.launches,
        actualExplosions: DBG.explosions,
        launchedLog: launchedLog.slice(),
        upstream: __HANABI_UPSTREAM_INFO__,
      });
    });

    progressTimer = setInterval(() => {
      if (mySession !== activeSessionId) return;
      const elapsedMs = Math.min(durationMs, Math.max(0, Math.round((simTime - showStartSimTime) * 1000)));
      postToParent({
        type: 'progress',
        sessionId: mySession,
        elapsedMs,
        durationMs,
        remainingMs: Math.max(0, durationMs - elapsedMs),
        actualLaunches: DBG.launches,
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
      playShow(msg.plan, { muted: msg.muted, hideBoats: Boolean(msg.hideBoats) });
    } else if (msg.type === 'stop') {
      clearStageAndTimers();
      postToParent({ type: 'stopped', sessionId: activeSessionId });
    } else if (msg.type === 'setMuted') {
      isMuted = Boolean(msg.muted);
      applyMuteState();
      postToParent({ type: 'mutedChanged', muted: isMuted });
    }
  });

  // Expose read-only inspection handle for same-origin verification
  window.__HANABI_MINIGAME_PLAYER__ = {
    getUpstreamInfo: () => ({ ...__HANABI_UPSTREAM_INFO__ }),
    getState: () => ({
      activeSessionId,
      started,
      auto: S.auto,
      muted: isMuted,
      launches: DBG.launches,
      explosions: DBG.explosions,
      launchedLog: launchedLog.slice(),
    }),
  };

  // Graceful recovery hook if mobile GPU drops WebGL2 context mid-show
  if (typeof glCanvas !== 'undefined' && glCanvas) {
    glCanvas.addEventListener('webglcontextlost', () => {
      clearStageAndTimers();
      try {
        if (typeof recovery !== 'undefined' && recovery && recovery.open) {
          recovery.close();
        }
      } catch {}
      postToParent({
        type: 'contextlost',
        message: '花火の描画処理が一時的に中断されました。「再試行する」からもう一度打ち上げられます。',
      });
    });
  }

  postToParent({ type: 'ready', upstream: __HANABI_UPSTREAM_INFO__ });
})();
