import { rubyizeTextNodes } from './ruby.js';
import { CH1_PEOPLE, CH4_ITEMS } from './core/constants.mjs';
import {
  calcCh1Shots,
  calcCh2BonusShots,
  calcCh2Varieties,
  calcCh3BigShells,
  calcCh3BonusShots,
  calcCh4BonusShots,
  calcCh4Crowd,
} from './core/planner.mjs';
import { CH1_KIND_SVG, CH4_ITEM_SVG, CH4_THEME_CLASS } from './icons.js';
import { sfx } from './sfx.js?v=20261207d';

/**
 * 共通の3枚構成ループ型「あそびかた」カルーセル（5.2秒ごとに横スライドで自動ループ／◀▶やドットで手動切替も可）
 */
function mountGuideCarousel(container, slides, registerCleanup) {
  let idx = 0;
  let timerId = null;
  const SLIDE_MS = 5200;

  container.innerHTML = `
    <div class="guide-carousel">
      <div class="gc-topbar">
        <span class="gc-step-pill" id="gc-pill"></span>
        <div class="gc-controls">
          <button type="button" class="gc-nav-btn" id="gc-prev" aria-label="前の説明">◀</button>
          <div class="gc-dots" id="gc-dots">
            ${slides.map((_, i) => `<button type="button" class="gc-dot${i === 0 ? ' active' : ''}" data-slide="${i}" aria-label="説明${i + 1}"></button>`).join('')}
          </div>
          <button type="button" class="gc-nav-btn" id="gc-next" aria-label="次の説明">▶</button>
        </div>
      </div>
      <div class="gc-viewport">
        <div class="gc-track" id="gc-track">
          ${slides.map((s) => `<div class="gc-slide">${s.html}</div>`).join('')}
        </div>
      </div>
      <div class="gc-progress-wrap" aria-hidden="true"><i class="gc-progress-bar" id="gc-progress"></i></div>
    </div>
  `;

  const pillEl = container.querySelector('#gc-pill');
  const trackEl = container.querySelector('#gc-track');
  const progEl = container.querySelector('#gc-progress');
  const dotEls = [...container.querySelectorAll('.gc-dot')];

  let paused = false;

  // 見出しは説明ごとに行数が違う。切り替えのたびに下のボタンが上下しないよう、
  // いちばん行数の多い見出しの高さを先に測って確保しておく。
  const reservePillHeight = () => {
    if (!pillEl || !pillEl.isConnected) return;
    const shown = pillEl.textContent;
    pillEl.style.minHeight = '';
    let maxH = 0;
    slides.forEach((s, i) => {
      pillEl.textContent = `${s.tag}（${i + 1} / ${slides.length}）`;
      maxH = Math.max(maxH, pillEl.offsetHeight);
    });
    pillEl.textContent = shown;
    if (maxH > 0) pillEl.style.minHeight = `${maxH}px`;
  };

  function restartProgressBar() {
    if (!progEl) return;
    progEl.classList.remove('filling');
    void progEl.offsetWidth;
    progEl.style.animationDuration = `${SLIDE_MS}ms`;
    progEl.style.animationPlayState = paused ? 'paused' : 'running';
    progEl.classList.add('filling');
  }

  function renderSlide(nextIdx) {
    idx = (nextIdx + slides.length) % slides.length;
    const s = slides[idx];
    pillEl.textContent = `${s.tag}（${idx + 1} / ${slides.length}）`;
    trackEl.style.transform = `translateX(-${idx * 100}%)`;
    dotEls.forEach((d, i) => d.classList.toggle('active', i === idx));
    restartProgressBar();
  }

  function resetLoop() {
    if (timerId) clearInterval(timerId);
    if (paused) return;
    timerId = setInterval(() => {
      if (!paused) renderSlide(idx + 1);
    }, SLIDE_MS);
  }

  const setPaused = (next) => {
    paused = next;
    if (progEl) progEl.style.animationPlayState = paused ? 'paused' : 'running';
    if (paused) {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    } else {
      resetLoop();
    }
  };

  const wrapEl = container.querySelector('.guide-carousel');
  // マウスを載せている間と、キーボードでフォーカスしている間だけ自動送りを止める。
  // タッチ操作では「離れた」合図が来ないため、止めたままにならないよう対象から外す。
  wrapEl?.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') setPaused(true);
  });
  wrapEl?.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') setPaused(false);
  });
  wrapEl?.addEventListener('focusin', (e) => {
    if (e.target instanceof Element && e.target.matches(':focus-visible')) setPaused(true);
  });
  wrapEl?.addEventListener('focusout', () => setPaused(false));

  const onGuideKey = (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      renderSlide(idx - 1);
      resetLoop();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      renderSlide(idx + 1);
      resetLoop();
    }
  };
  window.addEventListener('keydown', onGuideKey);

  container.querySelector('#gc-prev').addEventListener('click', () => {
    renderSlide(idx - 1);
    resetLoop();
  });
  container.querySelector('#gc-next').addEventListener('click', () => {
    renderSlide(idx + 1);
    resetLoop();
  });
  dotEls.forEach((d) => {
    d.addEventListener('click', () => {
      renderSlide(Number(d.dataset.slide));
      resetLoop();
    });
  });

  // 手書きのふりがなが抜けている語にも、辞書と学年の方針で付ける
  rubyizeTextNodes(trackEl);
  renderSlide(0);
  reservePillHeight();
  window.addEventListener('resize', reservePillHeight);
  if (document.fonts?.ready) document.fonts.ready.then(reservePillHeight).catch(() => {});
  if (registerCleanup) registerCleanup(() => window.removeEventListener('resize', reservePillHeight));
  resetLoop();
  if (registerCleanup) {
    registerCleanup(() => {
      clearInterval(timerId);
      window.removeEventListener('keydown', onGuideKey);
    });
  }
}

/**
 * 共通の 3 → 2 → 1 → スタート！ カウントダウン演出
 */
function runCountdown(host, subtitle, goWord, onGo, registerCleanup) {
  const steps = ['3', '2', '1', goWord];
  let idx = 0;

  host.innerHTML = `
    <div class="countdown-stage" aria-live="polite">
      <div class="countdown-sub">${subtitle}</div>
      <div class="countdown-num" id="cd-num">3</div>
    </div>
  `;
  const numEl = host.querySelector('#cd-num');

  function showStep() {
    if (!numEl) return;
    numEl.textContent = steps[idx];
    numEl.classList.remove('pop');
    // Force reflow for crisp animation replay
    void numEl.offsetWidth;
    numEl.classList.add('pop');
    if (idx === steps.length - 1) {
      numEl.classList.add('go');
      sfx.countdown(true);
    } else {
      sfx.countdown(false);
    }
  }

  showStep();
  const id = setInterval(() => {
    idx += 1;
    if (idx >= steps.length) {
      clearInterval(id);
      onGo();
      return;
    }
    showStep();
  }, 750);

  if (registerCleanup) registerCleanup(() => clearInterval(id));
}

/**
 * 共通のルーレット／ドラムロール結果発表演出
 */
function showRouletteResult(host, opts, registerCleanup) {
  const {
    heading,
    label,
    fromText,
    fromVal,
    toVal,
    unit,
    maxVal,
    subText,
    buttonLabel,
    onCommit,
    secondaryButtonLabel,
    onSecondary,
    onSettled,
  } = opts;

  const isMax = maxVal != null && toVal >= maxVal;

  host.innerHTML = `
    <div class="roulette-card" id="roulette-card">
      <div class="roulette-heading">${heading}</div>
      <div class="roulette-row">
        <span class="roulette-label">${label}</span>
        <span class="roulette-from">${fromText}</span>
        <span class="roulette-arrow">→</span>
        <span class="roulette-reel spinning" id="roulette-reel">
          <span id="roulette-num">${fromVal}</span><small>${unit}</small>
        </span>
      </div>
      ${isMax ? '<div class="roulette-max-stamp" id="roulette-max-stamp" style="visibility:hidden;">★ MAX達成！ ★</div>' : ''}
      <div class="roulette-sub" id="roulette-sub" style="opacity:0;">${subText}</div>
    </div>
    <div class="action-row" style="justify-content:center;">
      <button type="button" class="btn-primary btn-lg" id="btn-roulette-commit" disabled>${buttonLabel}</button>
      ${secondaryButtonLabel ? `<button type="button" class="btn-secondary" id="btn-roulette-secondary" disabled>${secondaryButtonLabel}</button>` : ''}
    </div>
  `;

  const card = host.querySelector('#roulette-card');
  const reel = host.querySelector('#roulette-reel');
  const numEl = host.querySelector('#roulette-num');
  const subEl = host.querySelector('#roulette-sub');
  const stampEl = host.querySelector('#roulette-max-stamp');
  const commitBtn = host.querySelector('#btn-roulette-commit');
  const secondaryBtn = host.querySelector('#btn-roulette-secondary');

  let settled = false;
  let rafId = 0;
  let lastTickSoundAt = 0;
  const startAt = performance.now();
  const durationMs = 1550;
  const spinRangeMax = Math.max(maxVal || toVal, toVal, fromVal + 10);
  // 回っている間に桁数が変わっても枠の幅が変わらないよう、いちばん長い数字の幅を先に確保する
  numEl.style.display = 'inline-block';
  numEl.style.textAlign = 'right';
  numEl.style.minWidth = `${spinRangeMax.toLocaleString('ja-JP').length * 0.62}em`;

  function settle() {
    if (settled) return;
    settled = true;
    cancelAnimationFrame(rafId);
    numEl.textContent = toVal.toLocaleString('ja-JP');
    reel.classList.remove('spinning');
    reel.classList.add('landed');
    card.classList.add('landed');
    if (stampEl) stampEl.style.visibility = 'visible';
    subEl.style.opacity = '1';
    commitBtn.disabled = false;
    if (secondaryBtn) secondaryBtn.disabled = false;
    sfx.rouletteLand(isMax);
    if (typeof onSettled === 'function') onSettled();
  }

  function tick(now) {
    if (settled) return;
    const t = Math.min(1, (now - startAt) / durationMs);
    if (t >= 1) {
      settle();
      return;
    }
    const tickGap = t < 0.62 ? 65 : 120;
    if (now - lastTickSoundAt >= tickGap) {
      lastTickSoundAt = now;
      sfx.rouletteTick();
    }
    let displayVal;
    if (t < 0.62) {
      // Fast roulette spin
      displayVal = Math.floor(fromVal + Math.random() * (spinRangeMax - fromVal + 1));
    } else {
      // Dramatic ease-out deceleration into final value
      const k = (t - 0.62) / 0.38;
      const eased = 1 - Math.pow(1 - k, 3);
      const jitter = Math.round((1 - eased) * Math.max(2, (toVal - fromVal) * 0.25) * (Math.random() - 0.5));
      displayVal = Math.max(fromVal, Math.round(fromVal + (toVal - fromVal) * eased) + jitter);
    }
    numEl.textContent = displayVal.toLocaleString('ja-JP');
    rafId = requestAnimationFrame(tick);
  }

  card.addEventListener('click', () => settle());
  commitBtn.addEventListener('click', () => onCommit?.());
  if (secondaryBtn) secondaryBtn.addEventListener('click', () => onSecondary?.());
  const onRouletteKey = (e) => {
    if (e.repeat) return;
    if (e.key === 'Enter' || e.code === 'Space') {
      // 結果画面が片づけられたあと（やり直しのカウントダウン中など）は何もしない
      if (!commitBtn.isConnected) {
        window.removeEventListener('keydown', onRouletteKey);
        return;
      }
      // 「やり直す」など別のボタンにフォーカスがあるときは、そのボタン本来の動作に任せる
      const focused = document.activeElement;
      if (settled && focused instanceof HTMLButtonElement && focused !== commitBtn && focused.isConnected) return;
      if (performance.now() - startAt < 250) return;
      e.preventDefault();
      e.stopPropagation();
      if (!settled) settle();
      else if (!commitBtn.disabled) commitBtn.click();
    }
  };
  window.addEventListener('keydown', onRouletteKey);
  rafId = requestAnimationFrame(tick);
  if (registerCleanup) {
    registerCleanup(() => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onRouletteKey);
      // ルーレットが止まる前に閉じられても、結果（自己ベストなど）は確定させる
      if (!settled) {
        settled = true;
        if (typeof onSettled === 'function') onSettled();
      }
    });
  }
}

// 物語中の「やり直す」の残り回数。ミニゲームを閉じて開き直したり、ページを読み込み直したり
// しても回数が元に戻らないよう、章ごとに覚えておく（結果を報告して先へ進んだら元に戻す）。
const STORY_RETRY_KEY = 'hanabi_story_retries_v1';
const STORY_RETRY_MAX = 3;
function readStoryRetries() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORY_RETRY_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}
function getStoryRetries(chapter) {
  const v = readStoryRetries()[chapter];
  return Number.isInteger(v) && v >= 0 && v <= STORY_RETRY_MAX ? v : STORY_RETRY_MAX;
}
function setStoryRetries(chapter, value) {
  try {
    const all = readStoryRetries();
    all[chapter] = value;
    sessionStorage.setItem(STORY_RETRY_KEY, JSON.stringify(all));
  } catch {}
}
export function resetStoryRetries(chapter) {
  try {
    if (!chapter) {
      sessionStorage.removeItem(STORY_RETRY_KEY);
      return;
    }
    const all = readStoryRetries();
    delete all[chapter];
    sessionStorage.setItem(STORY_RETRY_KEY, JSON.stringify(all));
  } catch {}
}

/**
 * 第1話（3月・協賛集め）：協賛金を出してくれる人をタップして捕まえるゲーム（30秒）
 * 正解 +1点 / 大正解 +2点 / 不正解 -1秒（じっくりモード対応）
 */
export function mountCh1SponsorCatch(host, onComplete, opts = {}) {
  const isFree = opts.mode === 'free';
  let retriesLeft = isFree ? STORY_RETRY_MAX : getStoryRetries('ch1');
  let cleanups = [];
  const cleanupAll = () => {
    cleanups.forEach((fn) => fn());
    cleanups = [];
  };

  let practiceMode = false;

  function renderIntro() {
    cleanupAll();
    host.innerHTML = `
      <div id="ch1-guide-host"></div>
      <div class="action-row" style="justify-content:center;">
        <button type="button" class="btn-primary btn-lg" id="btn-ch1-start">本番（30秒）をはじめる！</button>
        <button type="button" class="btn-secondary" id="btn-ch1-practice">練習モード（お<ruby>試<rt>ため</rt></ruby>し）</button>
      </div>
    `;
    mountGuideCarousel(
      host.querySelector('#ch1-guide-host'),
      [
        {
          tag: '① 協賛の人をタップしよう',
          html: `
            <p class="guide-lead">6つの通り道に次々あらわれる人のうち、<strong>緑（＋1点）</strong>と<strong>金色（＋2点）</strong>だけをタップ！</p>
            <div class="guide-legend">
              <div class="legend-chip good"><span class="lg-ico">${CH1_KIND_SVG.good}</span><strong><ruby>協賛<rt>きょうさん</rt></ruby>の人（＋1点）</strong><span>町のお店の人たち</span></div>
              <div class="legend-chip great"><span class="lg-ico">${CH1_KIND_SVG.great}</span><strong><ruby>特別協賛<rt>とくべつきょうさん</rt></ruby>（＋2点）</strong><span>すぐ通り<ruby>過<rt>す</rt></ruby>ぎる大チャンス！</span></div>
            </div>
          `,
        },
        {
          tag: '② 赤い枠は絶対に押さない！',
          html: `
            <p class="guide-lead"><strong>通行人</strong>や<strong><ruby>邪魔<rt>じゃま</rt></ruby>な相手</strong>を押すと、<ruby>残<rt>のこ</rt></ruby>り時間やスコアが<ruby>減<rt>へ</rt></ruby>ってしまうので見送ろう！</p>
            <div class="guide-legend">
              <div class="legend-chip bad"><span class="lg-ico">${CH1_KIND_SVG.bad}</span><strong>通行人</strong><span><ruby>残<rt>のこ</rt></ruby>り時間 −1秒</span></div>
              <div class="legend-chip hazard"><span class="lg-ico">${CH1_KIND_SVG.hazard}</span><strong><ruby>邪魔<rt>じゃま</rt></ruby>な相手</strong><span>−3点 ＆ −3秒の大<ruby>痛手<rt>いたで</rt></ruby>！</span></div>
            </div>
          `,
        },
        {
          tag: '③ 目標：満点の60発でSランク',
          html: `
            <p class="guide-lead">カードの下の<ruby>時間表示<rt>じかんひょうじ</rt></ruby>が消える前にタップ！<br><strong>金色の<ruby>特別協賛<rt>とくべつきょうさん</rt></ruby>（＋2点）を<ruby>最優先<rt>さいゆうせん</rt></ruby></strong>で<ruby>狙<rt>ねら</rt></ruby>うとぐんと<ruby>伸<rt>の</rt></ruby>びるよ！<br>ミスなく<strong>5回<ruby>連続<rt>れんぞく</rt></ruby>で当てるたびに＋1点</strong>のボーナス！</p>
            <div class="guide-goal">★ 65<ruby>点以上<rt>てんいじょう</rt></ruby>でMAX 60<ruby>発<rt>ぱつ</rt></ruby>！（2〜4話の各S＋全Sで<ruby>最大<rt>さいだい</rt></ruby>100<ruby>発<rt>ぱつ</rt></ruby>へ！）</div>
          `,
        },
      ],
      (fn) => cleanups.push(fn)
    );
    host.querySelector('#btn-ch1-start').addEventListener('click', () => {
      practiceMode = false;
      runCountdown(host, '本番 30秒', 'スタート！', startPlay, (fn) => cleanups.push(fn));
    });
    host.querySelector('#btn-ch1-practice').addEventListener('click', () => {
      practiceMode = true;
      runCountdown(host, '練習 15秒', 'スタート！', startPlay, (fn) => cleanups.push(fn));
    });
  }

    function startPlay() {
    cleanupAll();
    let score = 0;
    let combo = 0;
    const totalTimeMs = practiceMode ? 15000 : 30000;
    let timeLeftMs = totalTimeMs;
    let ended = false;
    // Each slot holds { person, expiresAt, durationMs } or null
    const slots = new Array(6).fill(null);

    host.innerHTML = `
      <div class="game-hud">
        <span class="hud-stat" id="ch1-time-hud">${practiceMode ? '【練習】残り <strong>15.0秒</strong>' : '残り <strong>30.0秒</strong>'}</span>
        <span class="hud-stat">スコア <strong id="ch1-score">0点</strong></span>
        <span id="ch1-combo" class="combo-pill">0 連続！</span>
        ${practiceMode ? '<button type="button" class="btn-ghost" id="btn-ch1-end-practice" style="min-height:32px;padding:4px 10px;">練習を終えて本番へ</button>' : ''}
      </div>
      <div class="mg-timebar" aria-hidden="true"><i id="ch1-timebar-fill" style="width:100%;"></i></div>
      <div id="ch1-feedback" class="feedback-line">特別協賛（+2）はすぐ消える！次々と入れ替わる通行人に注意！</div>
      <div id="ch1-grid" class="catch-grid"></div>
    `;

    if (practiceMode) {
      host.querySelector('#btn-ch1-end-practice').addEventListener('click', () => {
        ended = true;
        cleanupAll();
        renderIntro();
      });
    }

    const grid = host.querySelector('#ch1-grid');
    const scoreEl = host.querySelector('#ch1-score');
    const timeEl = host.querySelector('#ch1-time-hud');
    const timeBarFill = host.querySelector('#ch1-timebar-fill');
    const fbEl = host.querySelector('#ch1-feedback');

    function pickPerson(forceKind = null) {
      const isFever = !practiceMode && timeLeftMs <= 5500;
      const kind =
        forceKind ||
        (() => {
          const r = Math.random();
          if (r < (isFever ? 0.28 : 0.20)) return 'great';
          if (r < (isFever ? 0.72 : 0.64)) return 'good';
          if (r < 0.86) return 'bad';
          return 'hazard';
        })();
      const activeIds = new Set(slots.filter(Boolean).map((s) => s.person.id));
      const allKind = CH1_PEOPLE.filter((p) => p.kind === kind);
      const fresh = allKind.filter((p) => !activeIds.has(p.id));
      const pool = fresh.length > 0 ? fresh : allKind;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function lifetimeFor(kind) {
      // Higher-point people vanish much faster!
      if (kind === 'great') return 720 + Math.random() * 180;   // ~0.72-0.90s
      if (kind === 'good') return 1200 + Math.random() * 320;   // ~1.20-1.52s
      if (kind === 'hazard') return 2000 + Math.random() * 500; // ~2.00-2.50s
      return 2100 + Math.random() * 500;                        // ~2.10-2.60s
    }

    function spawnInSlot(idx, now, forceKind = null) {
      const person = pickPerson(forceKind);
      const durationMs = lifetimeFor(person.kind);
      slots[idx] = { person, expiresAt: now + durationMs, durationMs };
    }

    function fillInitial() {
      const now = performance.now();
      for (let i = 0; i < 6; i++) {
        if (Math.random() < 0.65) spawnInSlot(i, now);
        else slots[i] = null;
      }
      if (!slots.some((s) => s && s.person.kind !== 'bad')) {
        spawnInSlot(Math.floor(Math.random() * 6), now, 'good');
      }
      drawGrid(now);
    }

    // Create the 6 stable slot buttons ONCE so clicks/taps are never dropped by DOM recreation
    const slotEls = [];
    grid.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'catch-slot';
      btn.dataset.slot = String(i);
      btn.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        handleTap(i);
      });
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleTap(i);
        }
      });
      grid.appendChild(btn);
      slotEls.push(btn);
    }

    function drawGrid(now = performance.now()) {
      for (let i = 0; i < 6; i++) {
        const btn = slotEls[i];
        const entry = slots[i];

        if (btn._entryRef !== entry) {
          btn._entryRef = entry;
          if (!entry) {
            btn.className = 'catch-slot empty';
            btn.disabled = true;
            btn.innerHTML = `<span class="slot-keycap">${i + 1}</span><span class="catch-empty-dot" aria-hidden="true"></span>`;
            btn._lifeBar = null;
          } else {
            const p = entry.person;
            const shortBadge =
              p.kind === 'great'
                ? '★ +2'
                : p.kind === 'good'
                  ? '¥ +1'
                  : p.kind === 'hazard'
                    ? '！ 危険 -3'
                    : '✕ -1秒';
            btn.className = `catch-slot ${p.kind}`;
            btn.disabled = false;
            btn.innerHTML = `
              <span class="slot-keycap">${i + 1}</span>
              <span class="catch-corner-badge ${p.kind}">${shortBadge}</span>
              <span class="catch-icon">${CH1_KIND_SVG[p.kind] || p.icon}</span>
              <span class="catch-name">${p.name}</span>
              <span class="catch-quote">「${p.quote}」</span>
              <span class="catch-life"><i></i></span>
            `;
            btn._lifeBar = btn.querySelector('.catch-life i');
          }
        }

        if (entry && btn._lifeBar) {
          const lifePct = Math.max(0, Math.min(100, Math.round(((entry.expiresAt - now) / entry.durationMs) * 100)));
          btn._lifeBar.style.width = `${lifePct}%`;
        }
      }
    }

    function finish() {
      if (ended) return;
      ended = true;
      cleanupAll();
      if (practiceMode) {
        host.innerHTML = `
          <p class="panel-text"><strong>練習終了！</strong>（お試しスコア：${score}点 ※本番には記録されません）</p>
          <div class="action-row">
            <button type="button" class="btn-primary btn-lg" id="btn-ch1-go-real">本番（30秒）に挑戦する！</button>
            <button type="button" class="btn-secondary" id="btn-ch1-more-practice">もう一度練習する</button>
          </div>
        `;
        host.querySelector('#btn-ch1-go-real').addEventListener('click', () => {
          practiceMode = false;
          runCountdown(host, '本番 30秒', 'スタート！', startPlay, (fn) => cleanups.push(fn));
        });
        host.querySelector('#btn-ch1-more-practice').addEventListener('click', () => {
          practiceMode = true;
          runCountdown(host, '練習 15秒', 'スタート！', startPlay, (fn) => cleanups.push(fn));
        });
        return;
      }
      const totalShots = calcCh1Shots(score);
      showRouletteResult(
        host,
        {
          heading: isFree ? '挑戦結果' : '結果発表',
          label: '総発数',
          fromText: '3発',
          fromVal: 3,
          toVal: totalShots,
          unit: '発',
          maxVal: 60,
          subText: `獲得スコア：${score}点${totalShots >= 60 ? ' ／ ★ Sランク達成！' : ''}`,
          buttonLabel: isFree ? 'もう一度遊ぶ' : '結果を持って先輩へ報告する →',
          onCommit: isFree ? () => opts.onRetry?.() : () => onComplete({ score }),
          secondaryButtonLabel: isFree
            ? 'ミニゲーム一覧へ戻る'
            : retriesLeft > 0
              ? `やり直す（残り${retriesLeft}回）`
              : undefined,
          onSecondary: isFree
            ? () => opts.onBack?.()
            : retriesLeft > 0
              ? () => {
                  retriesLeft -= 1;
                  setStoryRetries('ch1', retriesLeft);
                  practiceMode = false;
                  runCountdown(host, '本番 30秒', 'スタート！', startPlay, (fn) => cleanups.push(fn));
                }
              : undefined,
          onSettled: isFree ? () => onComplete({ score }) : undefined,
        },
        (fn) => cleanups.push(fn)
      );
    }

    function spawnPop(idx, text, cls) {
      const btn = slotEls[idx];
      if (!btn || !grid) return;
      const pop = document.createElement('span');
      pop.className = `float-pop ${cls}`;
      pop.textContent = text;
      pop.style.left = `${btn.offsetLeft + btn.offsetWidth / 2}px`;
      pop.style.top = `${btn.offsetTop + btn.offsetHeight * 0.36}px`;
      grid.appendChild(pop);
      pop.addEventListener('animationend', () => pop.remove());
    }

    function handleTap(idx) {
      if (ended) return;
      const entry = slots[idx];
      if (!entry) return;
      const p = entry.person;
      slots[idx] = null;

      let popText = '';
      let comboBonus = false;
      if (p.kind === 'great') {
        score = Math.min(99, score + 2);
        combo += 1;
        if (combo % 5 === 0) {
          score = Math.min(99, score + 1);
          comboBonus = true;
        }
        popText = comboBonus ? '+2 & 5連続+1!' : '+2!';
        sfx.tapGreat();
        fbEl.className = 'feedback-line';
        fbEl.textContent = comboBonus
          ? `★ ${combo}連続ボーナス（+1点）！${p.name}から特別協賛（+2点）`
          : `よく見つけたな！${p.name}から特別協賛（+2点）`;
      } else if (p.kind === 'good') {
        score = Math.min(99, score + 1);
        combo += 1;
        if (combo % 5 === 0) {
          score = Math.min(99, score + 1);
          comboBonus = true;
        }
        popText = comboBonus ? '+1 & 5連続+1!' : '+1';
        sfx.tapGood();
        fbEl.className = 'feedback-line';
        fbEl.textContent = comboBonus
          ? `★ ${combo}連続ボーナス（+1点）！${p.name}から協賛（+1点）`
          : `よし！${p.name}から協賛（+1点）`;
      } else if (p.kind === 'hazard') {
        score = Math.max(0, score - 3);
        timeLeftMs = Math.max(0, timeLeftMs - 3000);
        combo = 0;
        popText = '-3点!';
        sfx.tapHazard();
        grid.classList.remove('ui-shake', 'ui-shake-heavy');
        void grid.offsetWidth;
        grid.classList.add('ui-shake-heavy');
        fbEl.className = 'feedback-line bad';
        fbEl.textContent = `大失敗だ！${p.name}に捕まってしまった（−3点、−3秒）`;
      } else {
        timeLeftMs = Math.max(0, timeLeftMs - 1000);
        combo = 0;
        popText = '-1秒';
        sfx.tapBad();
        grid.classList.remove('ui-shake', 'ui-shake-heavy');
        void grid.offsetWidth;
        grid.classList.add('ui-shake');
        fbEl.className = 'feedback-line bad';
        fbEl.textContent = `しまった！${p.name}を引いてしまった（−1秒）`;
      }

      const comboEl = host.querySelector('#ch1-combo');
      if (comboEl) {
        comboEl.classList.toggle('is-visible', combo >= 3);
        if (combo >= 3) comboEl.textContent = `${combo} 連続！`;
      }

      scoreEl.textContent = `${score}点`;
      drawGrid(performance.now());
      spawnPop(idx, popText, p.kind);
      if (timeLeftMs <= 0) finish();
    }

    const onKey = (e) => {
      if (e.key >= '1' && e.key <= '6') {
        e.preventDefault();
        handleTap(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    cleanups.push(() => window.removeEventListener('keydown', onKey));

    fillInitial();

    let lastTick = performance.now();
    let nextSpawnAt = lastTick + 450;

    const tickId = setInterval(() => {
      if (ended) return;
      const now = performance.now();
      // 別のタブや別のアプリに切り替えている間は時間を止める（戻ってきたら、その分だけ出現中の人の期限も延ばす）
      if (document.hidden) return;
      const away = now - lastTick;
      if (away > 600) {
        for (const entry of slots) if (entry) entry.expiresAt += away;
        nextSpawnAt += away;
        lastTick = now;
        return;
      }
      const dt = Math.min(250, Math.max(0, away));
      timeLeftMs = Math.max(0, timeLeftMs - dt);
      lastTick = now;
      const isFeverNow = !practiceMode && timeLeftMs <= 5500;
      timeEl.classList.toggle('fever', isFeverNow);
      grid.classList.toggle('fever-grid', isFeverNow);
      if (timeBarFill) {
        timeBarFill.style.width = `${Math.max(0, (timeLeftMs / totalTimeMs) * 100)}%`;
        timeBarFill.classList.toggle('fever', isFeverNow);
      }
      timeEl.innerHTML = practiceMode
        ? `【練習】残り <strong>${(timeLeftMs / 1000).toFixed(1)}秒</strong>`
        : isFeverNow
          ? `★ 残り <strong>${(timeLeftMs / 1000).toFixed(1)}秒</strong>`
          : `残り <strong>${(timeLeftMs / 1000).toFixed(1)}秒</strong>`;
      if (timeLeftMs <= 0) {
        finish();
        return;
      }

      for (let i = 0; i < 6; i++) {
        const entry = slots[i];
        if (entry && now >= entry.expiresAt) {
          const wasGreat = entry.person.kind === 'great';
          if (wasGreat && Math.random() < 0.6) {
            spawnInSlot(i, now, Math.random() < 0.45 ? 'hazard' : 'bad');
          } else {
            slots[i] = null;
          }
        }
      }

      const activeCount = slots.filter(Boolean).length;
      const targetCount = slots.filter((s) => s && (s.person.kind === 'good' || s.person.kind === 'great')).length;
      if (now >= nextSpawnAt || activeCount < 2 || targetCount < 1) {
        const emptyIndices = slots.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0);
        if (emptyIndices.length > 0 && activeCount < 5) {
          const pickIdx = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
          const forceSponsor = targetCount < 1 ? (Math.random() < 0.25 ? 'great' : 'good') : null;
          spawnInSlot(pickIdx, now, forceSponsor);
        }
        nextSpawnAt = now + 460 + Math.random() * 200;
      }

      drawGrid(now);
    }, 90);
    cleanups.push(() => clearInterval(tickId));
  }

  renderIntro();
  return cleanupAll;
}

/**
 * 第2話（4月・煙火店斡旋）：あみだくじ早当てゲーム（30秒）
 */
const CH2_MISS_PENALTY_MS = 2000;
// 盤面の横棒は19本が上限。結果の表示も同じ上限にそろえる
const rungsForLevel = (level) => Math.min(19, 1 + level * 2);

export function mountCh2Amidakuji(host, onComplete, opts = {}) {
  const isFree = opts.mode === 'free';
  let retriesLeft = isFree ? STORY_RETRY_MAX : getStoryRetries('ch2');
  let cleanups = [];
  const cleanupAll = () => {
    cleanups.forEach((fn) => fn());
    cleanups = [];
  };
  let practiceMode = false;

  function renderIntro() {
    cleanupAll();
    host.innerHTML = `
      <div id="ch2-guide-host"></div>
      <div class="action-row" style="justify-content:center;">
        <button type="button" class="btn-primary btn-lg" id="btn-ch2-start">本番（30秒）をはじめる！</button>
        <button type="button" class="btn-secondary" id="btn-ch2-practice">練習モード（お<ruby>試<rt>ため</rt></ruby>し）</button>
      </div>
    `;
    mountGuideCarousel(
      host.querySelector('#ch2-guide-host'),
      [
        {
          tag: '① 「★」の花火につながる入口を選ぼう',
          html: `
            <p class="guide-lead">上のボタン（1〜4）から、下の<strong>「★ <ruby>柳<rt>やなぎ</rt></ruby>」のように★がついた花火にたどり着く入口</strong>を当てよう！ほかの3つは「<ruby>満枠<rt>まんわく</rt></ruby>」でハズレ。</p>
            <div class="guide-diagram">
              <svg viewBox="0 0 260 76" width="236" height="68" aria-hidden="true">
                <line x1="35" y1="16" x2="35" y2="58" stroke="rgba(162, 184, 224, 0.72)" stroke-width="2.5" stroke-linecap="round"/>
                <line x1="95" y1="16" x2="95" y2="58" stroke="rgba(162, 184, 224, 0.72)" stroke-width="2.5" stroke-linecap="round"/>
                <line x1="155" y1="16" x2="155" y2="58" stroke="rgba(162, 184, 224, 0.72)" stroke-width="2.5" stroke-linecap="round"/>
                <line x1="215" y1="16" x2="215" y2="58" stroke="rgba(162, 184, 224, 0.72)" stroke-width="2.5" stroke-linecap="round"/>
                <line x1="35" y1="29" x2="95" y2="29" stroke="rgba(162, 184, 224, 0.72)" stroke-width="2.5" stroke-linecap="round"/>
                <line x1="95" y1="44" x2="155" y2="44" stroke="rgba(162, 184, 224, 0.72)" stroke-width="2.5" stroke-linecap="round"/>
                <path d="M 35 16 L 35 29 L 95 29 L 95 44 L 155 44 L 155 58" fill="none" stroke="#ffd97d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
                <text x="35" y="11" fill="#ffe39b" font-size="11" font-weight="bold" text-anchor="middle">1</text>
                <text x="95" y="11" fill="rgba(194,200,216,0.7)" font-size="10" text-anchor="middle">2</text>
                <text x="155" y="11" fill="rgba(194,200,216,0.7)" font-size="10" text-anchor="middle">3</text>
                <text x="215" y="11" fill="rgba(194,200,216,0.7)" font-size="10" text-anchor="middle">4</text>
                <text x="35" y="72" fill="rgba(194,200,216,0.6)" font-size="9.5" text-anchor="middle">満枠</text>
                <text x="95" y="72" fill="rgba(194,200,216,0.6)" font-size="9.5" text-anchor="middle">満枠</text>
                <text x="155" y="72" fill="#8be5c2" font-size="10.5" font-weight="bold" text-anchor="middle">★ 柳</text>
                <text x="215" y="72" fill="rgba(194,200,216,0.6)" font-size="9.5" text-anchor="middle">満枠</text>
              </svg>
            </div>
          `,
        },
        {
          tag: '② 下から逆向きにたどるのがコツ！',
          html: `
            <p class="guide-lead"><ruby>正解<rt>せいかい</rt></ruby>するたびに<strong><ruby>横棒<rt>よこぼう</rt></ruby>が2本ずつふえて</strong>レベルアップ！<br>下の<strong>「★」の花火から<ruby>逆<rt>ぎゃく</rt></ruby>に上へたどる</strong>と<ruby>一瞬<rt>いっしゅん</rt></ruby>で見つかるよ！</p>
            <div class="guide-goal">※ キーボードの 1〜4 キーでも<ruby>選<rt>えら</rt></ruby>べるよ！ まちがえると<ruby>残<rt>のこ</rt></ruby>り時間が2秒へるので、たどってから<ruby>選<rt>えら</rt></ruby>ぼう。</div>
          `,
        },
        {
          tag: '③ 目標：18品目',
          html: `
            <p class="guide-lead"><ruby>制限時間<rt>せいげんじかん</rt></ruby>30秒！<ruby>解<rt>と</rt></ruby>いたレベルに応じて、<ruby>柳<rt>やなぎ</rt></ruby>・クロセット・<ruby>冠菊<rt>かむろぎく</rt></ruby>など花火の<ruby>種類<rt>しゅるい</rt></ruby>がどんどん<ruby>増<rt>ふ</rt></ruby>えるよ！</p>
            <div class="guide-goal">★ Lv.7（<ruby>横棒<rt>よこぼう</rt></ruby>15本）クリアで MAX 18品目！</div>
          `,
        },
      ],
      (fn) => cleanups.push(fn)
    );
    host.querySelector('#btn-ch2-start').addEventListener('click', () => {
      practiceMode = false;
      runCountdown(host, '本番 30秒', 'スタート！', startPlay, (fn) => cleanups.push(fn));
    });
    host.querySelector('#btn-ch2-practice').addEventListener('click', () => {
      practiceMode = true;
      runCountdown(host, '練習 15秒', 'スタート！', startPlay, (fn) => cleanups.push(fn));
    });
  }

  function generatePuzzle(cols, rungsCount) {
    // Generate horizontal rungs at distinct y rows, avoiding immediate duplicate-column backtracks
    const rungs = [];
    const rows = rungsCount + 2;
    let prevCol = -1;
    for (let r = 0; r < rungsCount; r++) {
      let col = Math.floor(Math.random() * (cols - 1));
      if (col === prevCol && cols > 2) {
        col = (col + 1 + Math.floor(Math.random() * (cols - 2))) % (cols - 1);
      }
      prevCol = col;
      const yNorm = (r + 1) / rows;
      rungs.push({ col, yNorm });
    }
    const goalCol = Math.floor(Math.random() * cols);

    function trace(startCol) {
      let c = startCol;
      const pts = [{ col: c, yNorm: 0 }];
      for (const rung of rungs) {
        if (rung.col === c) {
          pts.push({ col: c, yNorm: rung.yNorm });
          c = c + 1;
          pts.push({ col: c, yNorm: rung.yNorm });
        } else if (rung.col === c - 1) {
          pts.push({ col: c, yNorm: rung.yNorm });
          c = c - 1;
          pts.push({ col: c, yNorm: rung.yNorm });
        }
      }
      pts.push({ col: c, yNorm: 1 });
      return { endCol: c, pts };
    }

    let answerStart = 0;
    for (let s = 0; s < cols; s++) {
      if (trace(s).endCol === goalCol) {
        answerStart = s;
        break;
      }
    }
    return { cols, rungs, goalCol, answerStart, trace };
  }

  function startPlay() {
    cleanupAll();
    let solved = 0;
    const totalTimeMs = practiceMode ? 15000 : 30000;
    let timeLeftMs = totalTimeMs;
    let ended = false;
    // 第2話で実際に解禁される VARIETY_PROGRESSION（18品目）の代表玉（第5話の源さん特別仕込み玉3種とは別枠で完全整合）
    const CH2_LEVEL_SHELLS = [
      '柳',
      '冠菊',
      '輪',
      '椰子',
      '八重芯菊',
      '飛遊星',
      '虎の尾',
    ];
    // 全18品目がそろった後（Lv.8以降）は「追加の仕入れ」として品目を順に巡る（虎の尾ばかりにしない）
    const CH2_EXTRA_SHELLS = ['菊', '牡丹', '糸柳', '蜂', '花雷', '二段咲', 'ダリア', '分砲'];
    const shellForLevel = (lv) =>
      lv <= CH2_LEVEL_SHELLS.length
        ? CH2_LEVEL_SHELLS[lv - 1]
        : CH2_EXTRA_SHELLS[(lv - CH2_LEVEL_SHELLS.length - 1) % CH2_EXTRA_SHELLS.length];

    let locked = false;
    let puzzle = null;

    host.innerHTML = `
      <div class="game-hud">
        <span class="hud-stat" id="ch2-time-hud">${practiceMode ? '【練習】残り <strong>15.0秒</strong>' : '残り <strong>30.0秒</strong>'}</span>
        <span class="hud-stat">現在 <strong id="ch2-solved">Lv.1（横棒3本）</strong></span>
        ${practiceMode ? '<button type="button" class="btn-ghost" id="btn-ch2-end-practice" style="min-height:32px;padding:4px 10px;">練習を終えて本番へ</button>' : ''}
      </div>
      <div class="mg-timebar" aria-hidden="true"><i id="ch2-timebar-fill" style="width:100%;"></i></div>
      <div id="ch2-feedback" class="feedback-line">「★ 柳」を仕入れられる煙火店の入口を選ぼう！</div>
      <div id="ch2-board" class="amida-wrap"></div>
    `;

    if (practiceMode) {
      host.querySelector('#btn-ch2-end-practice').addEventListener('click', () => {
        ended = true;
        cleanupAll();
        renderIntro();
      });
    }

    const timeEl = host.querySelector('#ch2-time-hud');
    const timeBarFill = host.querySelector('#ch2-timebar-fill');
    const solvedEl = host.querySelector('#ch2-solved');
    const fbEl = host.querySelector('#ch2-feedback');
    const board = host.querySelector('#ch2-board');

    function finish() {
      if (ended) return;
      ended = true;
      cleanupAll();
      if (practiceMode) {
        const maxRungs = solved > 0 ? rungsForLevel(solved) : 0;
        host.innerHTML = `
          <p class="panel-text"><strong>練習終了！</strong>（達成：Lv.${solved}${maxRungs ? `／横棒${maxRungs}本` : '／未クリア'} ※本番には記録されません）</p>
          <div class="action-row">
            <button type="button" class="btn-primary btn-lg" id="btn-ch2-go-real">本番（30秒）に挑戦する！</button>
            <button type="button" class="btn-secondary" id="btn-ch2-more-practice">もう一度練習する</button>
          </div>
        `;
        host.querySelector('#btn-ch2-go-real').addEventListener('click', () => {
          practiceMode = false;
          runCountdown(host, '本番 30秒', 'スタート！', startPlay, (fn) => cleanups.push(fn));
        });
        host.querySelector('#btn-ch2-more-practice').addEventListener('click', () => {
          practiceMode = true;
          runCountdown(host, '練習 15秒', 'スタート！', startPlay, (fn) => cleanups.push(fn));
        });
        return;
      }
      const varieties = calcCh2Varieties(solved);
      const maxRungsCleared = solved > 0 ? rungsForLevel(solved) : 0;
      showRouletteResult(
        host,
        {
          heading: isFree ? '挑戦結果' : '結果発表',
          label: '花火種目',
          fromText: '2品目',
          fromVal: 2,
          toVal: varieties,
          unit: '品目',
          maxVal: 18,
          subText: `達成あみだくじ：Lv.${solved}${maxRungsCleared ? `（横棒${maxRungsCleared}本クリア）` : '（未クリア）'}${calcCh2BonusShots(varieties) > 0 ? ' ／ ★ Sランクボーナス：花火＋10発！' : ''}`,
          buttonLabel: isFree ? 'もう一度遊ぶ' : '結果を持って工場長へ報告する →',
          onCommit: isFree ? () => opts.onRetry?.() : () => onComplete({ solved, maxRungsCleared }),
          secondaryButtonLabel: isFree
            ? 'ミニゲーム一覧へ戻る'
            : retriesLeft > 0
              ? `やり直す（残り${retriesLeft}回）`
              : undefined,
          onSecondary: isFree
            ? () => opts.onBack?.()
            : retriesLeft > 0
              ? () => {
                  retriesLeft -= 1;
                  setStoryRetries('ch2', retriesLeft);
                  practiceMode = false;
                  runCountdown(host, '本番 30秒', 'スタート！', startPlay, (fn) => cleanups.push(fn));
                }
              : undefined,
          onSettled: isFree ? () => onComplete({ solved, maxRungsCleared }) : undefined,
        },
        (fn) => cleanups.push(fn)
      );
    }

    function nextPuzzle() {
      // Always 4 choices (①..④); horizontal branches increase +2 each level!
      const level = solved + 1;
      const cols = 4;
      const rungs = rungsForLevel(level); // Lv.1=3, Lv.2=5, Lv.3=7, Lv.4=9, Lv.5=11...
      solvedEl.textContent = `Lv.${level}（横棒${rungs}本）`;
      puzzle = generatePuzzle(cols, rungs);
      locked = false;
      renderBoard(null);
    }

    function renderBoard(highlightTrace) {
      const { cols, rungs, goalCol } = puzzle;
      const svgW = Math.max(320, Math.round(board.clientWidth - 28 || 520));
      const svgH = 190;
      const xFor = (c) => ((c + 0.5) / cols) * svgW;
      const yFor = (yn) => (yn <= 0 ? 6 : yn >= 1 ? svgH - 6 : 10 + yn * (svgH - 20));

      const vLines = Array.from({ length: cols }, (_, c) => {
        const x = xFor(c);
        return `<line x1="${x}" y1="6" x2="${x}" y2="${svgH - 6}" stroke="rgba(162, 184, 224, 0.72)" stroke-width="3" stroke-linecap="round"/>`;
      }).join('');

      const hLines = rungs
        .map((r) => {
          const y = yFor(r.yNorm);
          return `<line x1="${xFor(r.col)}" y1="${y}" x2="${xFor(r.col + 1)}" y2="${y}" stroke="rgba(162, 184, 224, 0.72)" stroke-width="3" stroke-linecap="round"/>`;
        })
        .join('');

      let traceSvg = '';
      if (highlightTrace) {
        const d = highlightTrace.pts
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(p.col)} ${yFor(p.yNorm)}`)
          .join(' ');
        traceSvg = `<path class="amida-trace-path" d="${d}" fill="none" stroke="${highlightTrace.ok ? '#ffd97d' : '#ff8293'}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
      }

      board.innerHTML = `
        <div class="amida-top-btns" style="grid-template-columns: repeat(${cols}, 1fr);">
          ${Array.from(
            { length: cols },
            (_, c) => {
              const pickedCls =
                highlightTrace && highlightTrace.entryCol === c
                  ? highlightTrace.ok
                    ? ' picked-ok'
                    : ' picked-ng'
                  : '';
              return `<button type="button" class="amida-kifuda${pickedCls}" data-entry="${c}">${c + 1}</button>`;
            }
          ).join('')}
        </div>
        <svg class="amida-svg" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="none" aria-hidden="true">
          ${vLines}
          ${hLines}
          ${traceSvg}
        </svg>
        <div class="amida-bottom-labels" style="grid-template-columns: repeat(${cols}, 1fr);">
          ${Array.from({ length: cols }, (_, c) => {
            const reached =
              highlightTrace && highlightTrace.endCol === c
                ? highlightTrace.ok
                  ? ' reached-ok'
                  : ' reached-ng'
                : '';
            const targetShell = shellForLevel(solved + 1);
            return c === goalCol
              ? `<span class="amida-goal-ok${reached}">★ ${targetShell}</span>`
              : `<span class="amida-goal-ng${reached}">満枠</span>`;
          }).join('')}
        </div>
      `;

      const traceEl = board.querySelector('.amida-trace-path');
      if (traceEl && typeof traceEl.getTotalLength === 'function') {
        const len = Math.ceil(traceEl.getTotalLength()) + 2;
        traceEl.style.strokeDasharray = `${len}`;
        traceEl.style.strokeDashoffset = `${len}`;
        void traceEl.getBoundingClientRect();
        traceEl.classList.add('is-tracing');
      }

      board.querySelectorAll('[data-entry]').forEach((btn) => {
        btn.addEventListener('click', () => handlePick(Number(btn.dataset.entry)));
      });
    }

    const onCh2Key = (e) => {
      if (e.repeat) return; // 押しっぱなしでの連続回答は受け付けない
      if (ended || locked) return;
      if (e.key >= '1' && e.key <= '4') {
        e.preventDefault();
        handlePick(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onCh2Key);
    cleanups.push(() => window.removeEventListener('keydown', onCh2Key));

    function handlePick(entryCol) {
      if (ended || locked) return;
      locked = true;
      const traced = puzzle.trace(entryCol);
      const ok = traced.endCol === puzzle.goalCol;
      renderBoard({ pts: traced.pts, ok, entryCol, endCol: traced.endCol });

      if (ok) {
        const acquiredShell = shellForLevel(solved + 1);
        solved += 1;
        const nextShell = shellForLevel(solved + 1);
        const nowVarieties = calcCh2Varieties(solved);
        sfx.amidaOk();
        fbEl.className = 'feedback-line';
        const hype =
          solved < 6
            ? `よし！「${acquiredShell}」を確保（計${nowVarieties}品目）！次は「★ ${nextShell}」だ！`
            : solved === 6
              ? `お見事！「${acquiredShell}」を確保（計${nowVarieties}品目）！次は最後の「★ 虎の尾」だ！`
              : solved === 7
                ? `やった！「虎の尾」まで全18品目を確保！追加で「★ ${nextShell}」も仕入れよう！`
                : `見事だ！Lv.${solved}突破！追加で「★ ${nextShell}」も仕入れよう！`;
        fbEl.textContent = hype;
      } else {
        sfx.amidaNg();
        board.classList.remove('ui-shake');
        void board.offsetWidth;
        board.classList.add('ui-shake');
        fbEl.className = 'feedback-line bad';
        // お手つきは残り時間が減る（当てずっぽうの連打より、たどって当てるほうが必ず得になる）
        timeLeftMs = Math.max(0, timeLeftMs - CH2_MISS_PENALTY_MS);
        fbEl.textContent = `惜しい！この煙火店は満枠でした（お手つき −${CH2_MISS_PENALTY_MS / 1000}秒）。「★ ${shellForLevel(solved + 1)}」へ再挑戦！`;
      }

      const timer = setTimeout(() => {
        if (ended) return;
        nextPuzzle();
      }, 540);
      cleanups.push(() => clearTimeout(timer));
    }

    nextPuzzle();

    let lastTick = performance.now();
    const tickId = setInterval(() => {
      const now = performance.now();
      // 別のタブや別のアプリに切り替えている間は時間を止める
      if (document.hidden) return;
      if (now - lastTick > 600) {
        lastTick = now;
        return;
      }
      const dt = Math.min(250, Math.max(0, now - lastTick));
      timeLeftMs = Math.max(0, timeLeftMs - dt);
      lastTick = now;
      const isFeverNow = !practiceMode && timeLeftMs <= 5500;
      timeEl.classList.toggle('fever', isFeverNow);
      board.classList.toggle('fever-grid', isFeverNow);
      if (timeBarFill) {
        timeBarFill.style.width = `${Math.max(0, (timeLeftMs / totalTimeMs) * 100)}%`;
        timeBarFill.classList.toggle('fever', isFeverNow);
      }
      timeEl.innerHTML = practiceMode
        ? `【練習】残り <strong>${(timeLeftMs / 1000).toFixed(1)}秒</strong>`
        : isFeverNow
          ? `★ 残り <strong>${(timeLeftMs / 1000).toFixed(1)}秒</strong>`
          : `残り <strong>${(timeLeftMs / 1000).toFixed(1)}秒</strong>`;
      if (timeLeftMs <= 0) finish();
    }, 100);
    cleanups.push(() => clearInterval(tickId));
  }

  renderIntro();
  return cleanupAll;
}

/**
 * 第3話（5〜6月・花火師への技術供与）：打ち上げモーションと同時にカウント開始 → 10.00秒ピッタリを狙う
 */
export function mountCh3TenSeconds(host, onComplete, opts = {}) {
  const isFree = opts.mode === 'free';
  let cleanups = [];
  const cleanupAll = () => {
    cleanups.forEach((fn) => fn());
    cleanups = [];
  };
  let retriesLeft = isFree ? STORY_RETRY_MAX : getStoryRetries('ch3');

  function renderIntro() {
    cleanupAll();
    host.innerHTML = `
      <div id="ch3-guide-host"></div>
      <div class="action-row" style="justify-content:center;">
        <button type="button" class="btn-primary btn-lg" id="btn-ch3-start">本番に<ruby>挑戦<rt>ちょうせん</rt></ruby>する！</button>
        <button type="button" class="btn-secondary" id="btn-ch3-practice">練習モード（お<ruby>試<rt>ため</rt></ruby>し）</button>
      </div>
    `;
    mountGuideCarousel(
      host.querySelector('#ch3-guide-host'),
      [
        {
          tag: '① 10.00秒ピッタリで開花！',
          html: `
            <p class="guide-lead">ボタンを押すと花火の玉が夜空へ<ruby>昇<rt>のぼ</rt></ruby>りはじめるよ！<br><ruby>胸<rt>むね</rt></ruby>の<ruby>鼓動<rt>こどう</rt></ruby>で<strong>10.00秒ピッタリ</strong>をねらって<ruby>押<rt>お</rt></ruby>そう！</p>
            <div class="guide-steps">
              <div class="g-step"><span>1</span>0.00秒で打ち上げ</div>
              <div class="g-step"><span>2</span>3.00秒で数字が<ruby>隠<rt>かく</rt></ruby>れる</div>
              <div class="g-step"><span>3</span>10.00秒で<ruby>開花<rt>かいか</rt></ruby>！</div>
            </div>
          `,
        },
        {
          tag: '② 3秒から先は自分のリズムで',
          html: `
            <p class="guide-lead"><strong>3.00秒をすぎると<ruby>表示<rt>ひょうじ</rt></ruby>が「??.??」に消える</strong>よ！<br>「4…5…6…」と<ruby>平常心<rt>へいじょうしん</rt></ruby>の<ruby>胸<rt>むね</rt></ruby>の<ruby>鼓動<rt>こどう</rt></ruby>でリズムを<ruby>刻<rt>きざ</rt></ruby>み<ruby>続<rt>つづ</rt></ruby>けよう！</p>
            <div class="guide-goal">※ まずは練習モードで感覚をつかめるよ（本番も3回までやり直しOK）</div>
          `,
        },
        {
          tag: '③ 目標：大玉12発',
          html: `
            <p class="guide-lead">10.00秒との<ruby>誤差<rt>ごさ</rt></ruby>が小さいほど、<br><ruby>源<rt>げん</rt></ruby>さんが<ruby>特選<rt>とくせん</rt></ruby>の8<ruby>号玉<rt>ごうだま</rt></ruby>をたくさん<ruby>預<rt>あず</rt></ruby>けてくれるよ！</p>
            <div class="guide-goal">★ <ruby>誤差<rt>ごさ</rt></ruby> ±0.50<ruby>秒以内<rt>びょういない</rt></ruby>で MAX <ruby>大玉<rt>おおだま</rt></ruby>12発！（0.5秒ごとに段階評価）</div>
          `,
        },
      ],
      (fn) => cleanups.push(fn)
    );
    host.querySelector('#btn-ch3-start').addEventListener('click', () => renderView(false));
    host.querySelector('#btn-ch3-practice').addEventListener('click', () => renderView(true));
  }

  function renderView(isPractice = false) {
    cleanupAll();
    host.innerHTML = `
      <div class="game-hud">
        <span class="hud-stat">${isPractice ? '【練習】秒数表示あり' : '【本番】3秒で表示が消えます'}</span>
        <span class="hud-stat">目標 <strong>10.00秒</strong>（±0.50秒でMAX）</span>
      </div>
      <div class="ten-stage" id="ten-stage">
        <canvas class="ten-canvas" id="ten-canvas" width="640" height="220" aria-hidden="true"></canvas>
        <div class="ten-timer" id="ten-timer">0.00 秒</div>
        <div class="ten-hint" id="ten-hint">${isPractice ? '秒数を見ながら10秒の感覚をつかもう' : '※ 3秒で表示が消えます！ボタン（またはSpaceキー）で打ち上げ開始！'}</div>
      </div>
      <div class="action-row" id="ten-actions" style="justify-content:center;">
        <button type="button" class="btn-primary btn-lg" id="btn-ten-action">${isPractice ? '練習の打ち上げを開始！' : '打ち上げ開始！'}</button>
        ${isPractice ? '<button type="button" class="btn-secondary" id="btn-ten-switch">本番へ切り替え</button>' : '<button type="button" class="btn-secondary" id="btn-ten-switch">練習する</button>'}
      </div>
    `;

    const canvas = host.querySelector('#ten-canvas');
    const ctx = canvas.getContext('2d');
    const timerEl = host.querySelector('#ten-timer');
    const hintEl = host.querySelector('#ten-hint');
    const actionBtn = host.querySelector('#btn-ten-action');
    const switchBtn = host.querySelector('#btn-ten-switch');

    switchBtn.addEventListener('click', () => renderView(!isPractice));

    let phase = 'idle'; // idle | countdown | running | done
    let startAt = 0;
    let lastFrameAt = performance.now();
    let rafId = 0;
    let flashAlpha = 0;
    let cw = 640;
    let ch = 210;

    function resizeTenCanvas() {
      const rect = canvas.getBoundingClientRect();
      cw = Math.max(240, Math.round(rect.width || 640));
      ch = Math.max(140, Math.round(rect.height || 210));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeTenCanvas();
    window.addEventListener('resize', resizeTenCanvas);
    cleanups.push(() => window.removeEventListener('resize', resizeTenCanvas));

    // Scrolling starry sky & wind streaks (keeps shell fixed at center so 10s cannot be eyeballed by frame edge!)
    const bgStars = Array.from({ length: 46 }, () => ({
      x: Math.random() * cw,
      y: Math.random() * ch,
      r: 0.7 + Math.random() * 1.6,
      speed: 40 + Math.random() * 130,
      alpha: 0.25 + Math.random() * 0.6,
    }));
    const tailSparks = [];
    const burstParticles = [];

    function spawnFireworkBurst(absDiff) {
      const cx = cw * 0.5;
      const cy = ch * 0.48;
      flashAlpha = 0.85;
      const quality = absDiff <= 0.35 ? 1.25 : absDiff <= 0.8 ? 1.0 : 0.72;
      const outerCount = Math.round(78 * quality);
      const outerColors = ['#ffe28a', '#ffb347', '#fff4cc', '#ff8fb1'];

      for (let i = 0; i < outerCount; i++) {
        const angle = (Math.PI * 2 * i) / outerCount + (Math.random() - 0.5) * 0.08;
        const speed = (115 + Math.random() * 70) * quality;
        burstParticles.push({
          x: cx,
          y: cy,
          px: cx,
          py: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1.0,
          decay: 0.52 + Math.random() * 0.28,
          color: outerColors[i % outerColors.length],
          size: 2.0 + Math.random() * 1.4,
        });
      }

      // Inner core ring for close-to-10s precision shots!
      if (absDiff <= 0.75) {
        const innerCount = 36;
        const innerColor = absDiff <= 0.25 ? '#7ce8b8' : '#7ac4ff';
        for (let i = 0; i < innerCount; i++) {
          const angle = (Math.PI * 2 * i) / innerCount;
          const speed = (62 + Math.random() * 24) * quality;
          burstParticles.push({
            x: cx,
            y: cy,
            px: cx,
            py: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1.0,
            decay: 0.65 + Math.random() * 0.25,
            color: innerColor,
            size: 1.8,
          });
        }
      }
    }

    function renderCanvas(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameAt) / 1000));
      lastFrameAt = now;
      const w = cw;
      const h = ch;
      const cx = w * 0.5;
      const cy = h * 0.52;

      // Slight trail fade when bursting, crisp night sky otherwise
      ctx.fillStyle = phase === 'done' ? 'rgba(5, 9, 20, 0.22)' : 'rgba(5, 9, 20, 0.85)';
      ctx.fillRect(0, 0, w, h);

      // Background stars scroll downward while rising
      const scrollMul = phase === 'running' ? 1.8 : phase === 'countdown' ? 0.35 : 0.12;
      for (const s of bgStars) {
        s.y += s.speed * scrollMul * dt;
        if (s.y > h) {
          s.y = -4;
          s.x = Math.random() * w;
        }
        ctx.fillStyle = `rgba(220, 232, 255, ${s.alpha})`;
        if (phase === 'running') {
          ctx.fillRect(s.x, s.y, s.r, s.r + s.speed * 0.045);
        } else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Shell fixed in center while rising + golden sparks streaming downward
      if (phase === 'running') {
        for (let k = 0; k < 3; k++) {
          tailSparks.push({
            x: cx + (Math.random() - 0.5) * 6,
            y: cy + 6,
            vx: (Math.random() - 0.5) * 24,
            vy: 120 + Math.random() * 90,
            life: 1.0,
          });
        }
      }

      for (let i = tailSparks.length - 1; i >= 0; i--) {
        const sp = tailSparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt * 2.4;
        if (sp.life <= 0) {
          tailSparks.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(255, 214, 130, ${sp.life * 0.85})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 1.8 * sp.life + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      if (phase === 'running' || phase === 'countdown') {
        const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 18);
        glow.addColorStop(0, 'rgba(255, 250, 224, 1)');
        glow.addColorStop(0.35, 'rgba(255, 210, 122, 0.75)');
        glow.addColorStop(1, 'rgba(255, 210, 122, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flash + real firework radial burst particles
      if (flashAlpha > 0.01) {
        const fg = ctx.createRadialGradient(cx, h * 0.48, 2, cx, h * 0.48, 120);
        fg.addColorStop(0, `rgba(255, 250, 230, ${flashAlpha})`);
        fg.addColorStop(1, 'rgba(255, 210, 122, 0)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, w, h);
        flashAlpha *= Math.pow(0.06, dt);
      }

      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const p = burstParticles[i];
        p.px = p.x;
        p.py = p.y;
        p.vx *= Math.pow(0.28, dt);
        p.vy = p.vy * Math.pow(0.28, dt) + 52 * dt; // air drag + gentle gravity droop
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= p.decay * dt;
        if (p.life <= 0) {
          burstParticles.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.lineWidth = p.size * (0.5 + 0.5 * p.life);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (phase === 'running') {
        const elapsedSec = (now - startAt) / 1000;
        if (!isPractice && elapsedSec >= 3.0) {
          timerEl.textContent = '??.?? 秒';
          hintEl.textContent = '心の中で数えて、10.00秒ピッタリで押そう！';
        } else {
          timerEl.textContent = `${elapsedSec.toFixed(2)} 秒`;
          hintEl.textContent = isPractice ? '【練習】上昇中… 10.00秒の感覚をつかもう！' : '上昇中… 10.00秒を狙って！';
        }
        if (elapsedSec >= 15.0) {
          stopNow(15.0);
        }
      }

      rafId = requestAnimationFrame(renderCanvas);
    }

    rafId = requestAnimationFrame(renderCanvas);
    cleanups.push(() => cancelAnimationFrame(rafId));

    function stopNow(forcedSec) {
      if (phase !== 'running') return;
      phase = 'done';
      const stoppedSec = forcedSec ?? (performance.now() - startAt) / 1000;
      const diffSec = Number((stoppedSec - 10.0).toFixed(2));
      const absDiff = Math.abs(diffSec);
      const rankLabel =
        absDiff <= 0.50
          ? '★ 神業！揺るがぬ平常心の鼓動！'
          : absDiff <= 1.00
            ? '◎ 見事！抜群の間合い感覚！'
            : absDiff <= 1.50
              ? '○ 上出来！いいタイミング！'
              : absDiff <= 2.00
                ? '△ まずまずの勘だめし！'
                : '惜しい！少しズレた！';

      spawnFireworkBurst(absDiff);
      sfx.burst();
      timerEl.textContent = `${stoppedSec.toFixed(2)} 秒`;
      hintEl.innerHTML = isPractice
        ? `<strong>${rankLabel}</strong>（10.00秒との誤差 ${diffSec >= 0 ? '+' : ''}${diffSec.toFixed(2)}秒）`
        : `<strong>${rankLabel}</strong>`;

      const stageBox = host.querySelector('#ten-stage');
      if (stageBox) {
        const oldStamp = stageBox.querySelector('.gensan-stamp');
        if (oldStamp) oldStamp.remove();
        const stampText =
          absDiff <= 0.50 ? '神業！' : absDiff <= 1.00 ? '見事' : absDiff <= 1.50 ? '上出来' : '惜しい';
        const stamp = document.createElement('div');
        stamp.className = 'gensan-stamp';
        stamp.textContent = stampText;
        stageBox.appendChild(stamp);
      }

      const actions = host.querySelector('#ten-actions');
      if (isPractice) {
        actions.innerHTML = `
          <button type="button" class="btn-primary btn-lg" id="btn-ten-go-real">本番に挑戦する！</button>
          <button type="button" class="btn-secondary" id="btn-ten-more-practice">もう一度練習する</button>
        `;
        actions.querySelector('#btn-ten-go-real').addEventListener('click', () => renderView(false));
        actions.querySelector('#btn-ten-more-practice').addEventListener('click', () => renderView(true));
        return;
      }

      const hudEl = host.querySelector('.game-hud');
      if (hudEl) hudEl.hidden = true;
      const stageEl = host.querySelector('#ten-stage');
      if (stageEl) stageEl.classList.add('result-compact');

      const bigShells = calcCh3BigShells(diffSec);
      actions.style.display = 'block';
      showRouletteResult(
        actions,
        {
          heading: isFree ? '挑戦結果' : '結果発表',
          label: '大玉（8号玉）',
          fromText: '0発',
          fromVal: 0,
          toVal: bigShells,
          unit: '発',
          maxVal: 12,
          subText: `記録 ${stoppedSec.toFixed(2)}秒（誤差 ${diffSec >= 0 ? '+' : ''}${diffSec.toFixed(2)}秒）${calcCh3BonusShots(bigShells) > 0 ? ' ／ ★ Sランクボーナス：花火＋10発！' : ''}`,
          buttonLabel: isFree ? 'もう一度遊ぶ' : '結果を持って源さんへ報告する →',
          onCommit: isFree
            ? () => opts.onRetry?.()
            : () => onComplete({ stoppedSec: Number(stoppedSec.toFixed(2)), diffSec }),
          secondaryButtonLabel: isFree
            ? 'ミニゲーム一覧へ戻る'
            : retriesLeft > 0
              ? `やり直す（残り${retriesLeft}回）`
              : undefined,
          onSecondary: isFree
            ? () => opts.onBack?.()
            : retriesLeft > 0
              ? () => {
                  retriesLeft -= 1;
                  setStoryRetries('ch3', retriesLeft);
                  renderView(false);
                }
              : undefined,
          onSettled: isFree
            ? () => onComplete({ stoppedSec: Number(stoppedSec.toFixed(2)), diffSec })
            : undefined,
        },
        (fn) => cleanups.push(fn)
      );
    }

    const onCh3Key = (e) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.key === 'Enter') {
        // 「練習する」「閉じる」など別のボタンにフォーカスがあるときは、そのボタンの動作に任せる
        const focused = document.activeElement;
        if (phase === 'idle' && focused instanceof HTMLButtonElement && focused !== actionBtn && focused.isConnected) return;
        if (phase === 'idle' || phase === 'running') {
          e.preventDefault();
          e.stopPropagation();
          actionBtn.blur();
          actionBtn.click();
        }
      }
    };
    window.addEventListener('keydown', onCh3Key);
    cleanups.push(() => window.removeEventListener('keydown', onCh3Key));

    // 止めるのは「押した瞬間」。click は指やボタンを離したときに届くため、その分だけ記録が遅れる。
    actionBtn.addEventListener('pointerdown', (e) => {
      if (phase !== 'running' || actionBtn.disabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      stopNow();
    });
    actionBtn.addEventListener('click', () => {
      actionBtn.blur();
      if (phase === 'idle') {
        phase = 'countdown';
        actionBtn.disabled = true;
        switchBtn.disabled = true;
        let cd = 3;
        timerEl.textContent = `${cd}`;
        hintEl.textContent = 'まもなく打ち上げ…';
        sfx.countdown(false);
        const cdId = setInterval(() => {
          cd -= 1;
          if (cd > 0) {
            timerEl.textContent = `${cd}`;
            sfx.countdown(false);
          } else {
            clearInterval(cdId);
            sfx.countdown(true);
            flashAlpha = 0.55;
            phase = 'running';
            startAt = performance.now();
            actionBtn.disabled = false;
            actionBtn.textContent = '今だ！（10.00秒で開花）';
          }
        }, 750);
        cleanups.push(() => clearInterval(cdId));
      } else if (phase === 'running') {
        stopNow();
      }
    });
  }

  renderIntro();
  return cleanupAll;
}

/**
 * 第4話（7月・広告）：フラッシュ選択ゲーム
 * ビラ2種類＋提灯2種類。1回目3個 → 2回目4個 → 3回目5個 → 4回目6個
 */
export function mountCh4FlashMemory(host, onComplete, opts = {}) {
  const isFree = opts.mode === 'free';
  let retriesLeft = isFree ? STORY_RETRY_MAX : getStoryRetries('ch4');
  let cleanups = [];
  const cleanupAll = () => {
    cleanups.forEach((fn) => fn());
    cleanups = [];
  };

  const ROUND_LENGTHS = [3, 4, 5, 6];
  let roundIdx = 0;
  let roundsCleared = 0;
  let sequence = [];
  let userStep = 0;
  let accepting = false;

  function renderIntro() {
    cleanupAll();
    host.innerHTML = `
      <div id="ch4-guide-host"></div>
      <div class="action-row" style="justify-content:center;">
        <button type="button" class="btn-primary btn-lg" id="btn-ch4-start">フラッシュ<ruby>宣伝<rt>せんでん</rt></ruby>をはじめる！</button>
      </div>
    `;
    mountGuideCarousel(
      host.querySelector('#ch4-guide-host'),
      [
        {
          tag: '① 光る順番と音階を覚えよう',
          html: `
            <p class="guide-lead">4つのビラと<ruby>提灯<rt>ちょうちん</rt></ruby>が<ruby>順番<rt>じゅんばん</rt></ruby>にぴかっと光るよ！<br>光るときの<strong>ド・ミ・ソ・高いドの音</strong>も<ruby>覚<rt>おぼ</rt></ruby>えるヒントになるよ！</p>
          `,
        },
        {
          tag: '② 同じ順番でタップしよう',
          html: `
            <p class="guide-lead">光り終わったら、<strong>同じ<ruby>順番<rt>じゅんばん</rt></ruby>どおりにタップ</strong>して町じゅうへ知らせよう！<br><strong>まちがえるとそのラウンドは<ruby>失敗<rt>しっぱい</rt></ruby></strong>で、次のラウンドへ進むよ。「もう一度見る」はラウンドごとに1回だけ。</p>
            <div class="guide-legend four-col">
              <div class="legend-chip theme-blue"><span class="lg-ico">${CH4_ITEM_SVG['station-flyer']}</span><strong>駅前ビラ</strong><span>1・青</span></div>
              <div class="legend-chip theme-crimson"><span class="lg-ico">${CH4_ITEM_SVG['market-flyer']}</span><strong><ruby>商店街<rt>しょうてんがい</rt></ruby>ビラ</strong><span>2・<ruby>紅<rt>べに</rt></ruby></span></div>
              <div class="legend-chip theme-vermilion"><span class="lg-ico">${CH4_ITEM_SVG['round-lantern']}</span><strong><ruby>丸提灯<rt>まるちょうちん</rt></ruby></strong><span>3・祭り</span></div>
              <div class="legend-chip theme-gold"><span class="lg-ico">${CH4_ITEM_SVG['long-lantern']}</span><strong><ruby>長提灯<rt>ながちょうちん</rt></ruby></strong><span>4・月</span></div>
            </div>
          `,
        },
        {
          tag: '③ 目標：動員1,200人',
          html: `
            <p class="guide-lead">1問ごとに <strong>3<ruby>個<rt>こ</rt></ruby> → 4<ruby>個<rt>こ</rt></ruby> → 5<ruby>個<rt>こ</rt></ruby> → 6<ruby>個<rt>こ</rt></ruby></strong> と長くなる全4ラウンド！<br>クリアするほど本番の<ruby>観客<rt>かんきゃく</rt></ruby>も、画面の<ruby>声援<rt>せいえん</rt></ruby>も<ruby>大賑<rt>おおにぎ</rt></ruby>わいになるよ！</p>
            <div class="guide-goal">★ 全4ラウンド制覇で MAX <ruby>観客動員<rt>かんきゃくどういん</rt></ruby>1,200人！</div>
          `,
        },
      ],
      (fn) => cleanups.push(fn)
    );
    host.querySelector('#btn-ch4-start').addEventListener('click', () => {
      roundIdx = 0;
      roundsCleared = 0;
      runCountdown(host, '全4ラウンド', 'スタート！', startRound, (fn) => cleanups.push(fn));
    });
  }

  function startRound() {
    cleanupAll();
    const len = ROUND_LENGTHS[roundIdx];
    sequence = Array.from({ length: len }, () => Math.floor(Math.random() * CH4_ITEMS.length));
    userStep = 0;
    accepting = false;
    let replaysLeft = 1;

    host.innerHTML = `
      <div class="game-hud">
        <span class="hud-stat">ラウンド <strong>${roundIdx + 1} / 4</strong>（${len}個記憶）</span>
        <span class="hud-stat">クリア <strong>${roundsCleared}問</strong></span>
      </div>
      <div id="ch4-feedback" class="feedback-line">光る順番をよく見て覚えてね…</div>
      <div id="ch4-dots" class="ch4-dots" aria-label="入力進捗">
        ${Array.from({ length: len }, () => '<span class="ch4-dot"></span>').join('')}
      </div>
      <div id="ch4-grid" class="flash-grid">
        ${CH4_ITEMS.map(
          (item, i) => `
          <button type="button" class="flash-card ${CH4_THEME_CLASS[item.id] || ''}" data-item="${i}" disabled>
            <span class="flash-num">${i + 1}</span>
            <span class="flash-icon">${CH4_ITEM_SVG[item.id] || item.icon}</span>
            <span class="flash-label">${item.label}</span>
            <span class="flash-badge">${item.badge}</span>
          </button>
        `
        ).join('')}
      </div>
      <div class="action-row">
        <button type="button" class="btn-ghost" id="btn-ch4-replay" disabled>もう一度光り方を見る（ゆっくり・あと1回）</button>
      </div>
    `;

    const cards = [...host.querySelectorAll('.flash-card')];
    const dotEls = [...host.querySelectorAll('.ch4-dot')];
    const fbEl = host.querySelector('#ch4-feedback');
    const replayBtn = host.querySelector('#btn-ch4-replay');

    function syncCh4Dots() {
      dotEls.forEach((d, idx) => {
        d.classList.toggle('done', idx < userStep);
        d.classList.toggle('cur', accepting && idx === userStep);
      });
    }

    function playFlash(stepMs = 620) {
      accepting = false;
      syncCh4Dots();
      cards.forEach((c) => {
        c.disabled = true;
        c.classList.remove('lit');
      });
      replayBtn.disabled = true;
      fbEl.className = 'feedback-line';
      fbEl.textContent = `順番を覚えてね…（全${len}回）`;

      sequence.forEach((itemIdx, pos) => {
        const tOn = setTimeout(() => {
          cards[itemIdx].classList.add('lit');
          dotEls.forEach((d, idx) => d.classList.toggle('demo-lit', idx === pos));
          sfx.flashNote(itemIdx);
        }, 350 + pos * stepMs);
        const tOff = setTimeout(() => {
          cards[itemIdx].classList.remove('lit');
          dotEls[pos]?.classList.remove('demo-lit');
        }, 350 + pos * stepMs + Math.round(stepMs * 0.62));
        cleanups.push(() => clearTimeout(tOn));
        cleanups.push(() => clearTimeout(tOff));
      });

      const tDone = setTimeout(() => {
        accepting = true;
        dotEls.forEach((d) => d.classList.remove('demo-lit'));
        cards.forEach((c) => (c.disabled = false));
        replayBtn.disabled = replaysLeft <= 0;
        replayBtn.textContent =
          replaysLeft > 0
            ? `もう一度光り方を見る（ゆっくり・あと${replaysLeft}回）`
            : 'もう一度見る（使用済み）';
        syncCh4Dots();
        fbEl.textContent = `出た順に選ぼう！（1 / ${len}・キー 1〜4 でもOK）`;
      }, 450 + sequence.length * stepMs);
      cleanups.push(() => clearTimeout(tDone));
    }

    replayBtn.addEventListener('click', () => {
      if (replaysLeft <= 0) return;
      replaysLeft -= 1;
      userStep = 0;
      playFlash(820);
    });

    const onCh4Key = (e) => {
      if (!accepting) return;
      if (e.key >= '1' && e.key <= '4') {
        e.preventDefault();
        cards[Number(e.key) - 1]?.click();
      }
    };
    window.addEventListener('keydown', onCh4Key);
    cleanups.push(() => window.removeEventListener('keydown', onCh4Key));

    cards.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!accepting) return;
        const picked = Number(btn.dataset.item);
        btn.classList.add('lit');
        sfx.flashNote(picked);
        const tOff = setTimeout(() => btn.classList.remove('lit'), 180);
        cleanups.push(() => clearTimeout(tOff));

        if (picked === sequence[userStep]) {
          userStep += 1;
          syncCh4Dots();
          if (userStep >= sequence.length) {
            accepting = false;
            roundsCleared += 1;
            const tSfx = setTimeout(() => sfx.amidaOk(), 120);
            cleanups.push(() => clearTimeout(tSfx));
            fbEl.className = 'feedback-line';
            fbEl.textContent = `ラウンド${roundIdx + 1} クリア！町にポスターと提灯が広がりました！`;
            const tNext = setTimeout(() => {
              roundIdx += 1;
              if (roundIdx < ROUND_LENGTHS.length) startRound();
              else showCh4Result();
            }, 650);
            cleanups.push(() => clearTimeout(tNext));
          } else {
            fbEl.textContent = `正解！つぎを選んでね（${userStep + 1} / ${len}）`;
          }
        } else {
          accepting = false;
          syncCh4Dots();
          sfx.amidaNg();
          const correctIdx = sequence[userStep];
          const correctItem = CH4_ITEMS[correctIdx];
          cards[correctIdx]?.classList.add('reveal-correct');
          const ch4Grid = host.querySelector('#ch4-grid');
          if (ch4Grid) {
            ch4Grid.classList.remove('ui-shake');
            void ch4Grid.offsetWidth;
            ch4Grid.classList.add('ui-shake');
          }
          fbEl.className = 'feedback-line bad';
          fbEl.textContent = `惜しい！正解は「${correctItem?.label || ''}」でした（ラウンド${roundIdx + 1}終了）`;
          const tEnd = setTimeout(() => {
            roundIdx += 1;
            if (roundIdx < ROUND_LENGTHS.length) startRound();
            else showCh4Result();
          }, 1050);
          cleanups.push(() => clearTimeout(tEnd));
        }
      });
    });

    function showCh4Result() {
      cleanupAll();
      const crowd = calcCh4Crowd(roundsCleared);
      showRouletteResult(
        host,
        {
          heading: isFree ? '挑戦結果' : '結果発表',
          label: '観客動員',
          fromText: '約120人',
          fromVal: 120,
          toVal: crowd.audienceCount,
          unit: '人',
          maxVal: 1200,
          subText: `フラッシュ記憶 ${roundsCleared} / 4 クリア（${crowd.crowdLabel}）${calcCh4BonusShots(crowd.telopLevel) > 0 ? ' ／ ★ Sランクボーナス：花火＋10発！' : ''}`,
          buttonLabel: isFree ? 'もう一度遊ぶ' : '結果を持って商店街の若手へ報告する →',
          onCommit: isFree ? () => opts.onRetry?.() : () => onComplete({ roundsCleared }),
          secondaryButtonLabel: isFree
            ? 'ミニゲーム一覧へ戻る'
            : retriesLeft > 0
              ? `やり直す（残り${retriesLeft}回）`
              : undefined,
          onSecondary: isFree
            ? () => opts.onBack?.()
            : retriesLeft > 0
              ? () => {
                  retriesLeft -= 1;
                  setStoryRetries('ch4', retriesLeft);
                  roundIdx = 0;
                  roundsCleared = 0;
                  runCountdown(host, '全4ラウンド', 'スタート！', startRound, (fn) => cleanups.push(fn));
                }
              : undefined,
          onSettled: isFree ? () => onComplete({ roundsCleared }) : undefined,
        },
        (fn) => cleanups.push(fn)
      );
    }

    playFlash(620);
  }

  renderIntro();
  return cleanupAll;
}
