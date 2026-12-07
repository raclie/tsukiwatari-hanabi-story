/**
 * ローカル保存（ストーリー進行・記録・特別仕込み玉図鑑・ふりがな設定）
 */
const STORAGE_SAVE_KEY = 'hanabi_story_save_v1';
const STORAGE_RECORDS_KEY = 'hanabi_story_records_v1';
const STORAGE_RUBY_KEY = 'tsukiwatari.ruby.v1';

export const SECRET_CATALOG = [
  { id: 'mizuhanabi', name: '水上花火' },
  { id: 'senrin', name: '千輪' },
  { id: 'mangekyo', name: '万華鏡' },
];

export function saveProgressState({ chapterId, hasWatchedPrologue, story }) {
  try {
    localStorage.setItem(
      STORAGE_SAVE_KEY,
      JSON.stringify({ chapterId, hasWatchedPrologue, story })
    );
  } catch {
    // ignore private browsing quota errors
  }
}

export function loadProgressState(createInitialStoryState) {
  try {
    const raw = localStorage.getItem(STORAGE_SAVE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (saved && saved.story && typeof saved.chapterId === 'string') {
      const defaults = createInitialStoryState();
      const s = saved.story;
      const merged = {
        ch1: { ...defaults.ch1, ...(s.ch1 || {}) },
        ch2: { ...defaults.ch2, ...(s.ch2 || {}) },
        ch3: { ...defaults.ch3, ...(s.ch3 || {}) },
        ch4: { ...defaults.ch4, ...(s.ch4 || {}) },
        ch5: {
          ...defaults.ch5,
          ...(s.ch5 || {}),
          answers: { ...defaults.ch5.answers, ...(s.ch5?.answers || {}) },
        },
      };
      // Migrate older saves where Ch.1 alone could hold up to 100 shots (now Ch.1 base max is 60)
      if (Number.isFinite(merged.ch1.totalShots)) {
        merged.ch1.totalShots = Math.max(3, Math.min(60, Math.round(merged.ch1.totalShots)));
      } else {
        merged.ch1.totalShots = defaults.ch1.totalShots;
      }
      return {
        chapterId: saved.chapterId,
        hasWatchedPrologue: Boolean(saved.hasWatchedPrologue),
        story: merged,
      };
    }
  } catch {
    // ignore corrupt storage
  }
  return null;
}

export function loadRecords() {
  const fresh = { playCount: 0, bestShots: 0, bestRank: '', secrets: [] };
  try {
    const raw = localStorage.getItem(STORAGE_RECORDS_KEY);
    if (!raw) return fresh;
    const rec = JSON.parse(raw);
    // 欠けた・壊れた記録でも終演やタイトルの処理を止めないよう、形を必ずそろえて返す
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return fresh;
    return {
      ...rec,
      playCount: Number.isFinite(rec.playCount) ? rec.playCount : 0,
      bestShots: Number.isFinite(rec.bestShots) ? rec.bestShots : 0,
      bestRank: typeof rec.bestRank === 'string' ? rec.bestRank : '',
      secrets: Array.isArray(rec.secrets) ? rec.secrets.filter((id) => typeof id === 'string') : [],
    };
  } catch {
    // ignore
  }
  return fresh;
}

export function recordCompletion(prog) {
  const rec = loadRecords();
  rec.playCount = (rec.playCount || 0) + 1;
  rec.bestShots = Math.max(rec.bestShots || 0, prog.totalShots || 0);
  const rankOrder = { S: 4, A: 3, B: 2, C: 1 };
  const curRank = prog.evaluation?.overallRank || 'C';
  if ((rankOrder[curRank] || 0) > (rankOrder[rec.bestRank] || 0)) {
    rec.bestRank = curRank;
  }
  const secretId = prog.secret?.type || prog.secret?.id;
  let isNewSecret = false;
  if (secretId && !rec.secrets.includes(secretId)) {
    rec.secrets.push(secretId);
    isNewSecret = true;
  }
  try {
    localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(rec));
  } catch {
    // ignore
  }
  return { isNewSecret };
}

export function loadRubyPref() {
  try {
    const saved = localStorage.getItem(STORAGE_RUBY_KEY);
    return saved == null ? true : saved === '1';
  } catch {
    return true;
  }
}

export function saveRubyPref(enabled) {
  try {
    localStorage.setItem(STORAGE_RUBY_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

const STORAGE_MG_BEST_KEY = 'tsukiwatari.mg_bests.v1';

export function loadMinigameBests() {
  try {
    const raw = localStorage.getItem(STORAGE_MG_BEST_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { ch1: null, ch2: null, ch3: null, ch4: null };
}

export function saveMinigameBest(kind, val) {
  const cur = loadMinigameBests();
  if (kind === 'ch3') {
    // Lower abs diff is better
    const abs = Math.abs(Number(val));
    if (cur.ch3 == null || abs < cur.ch3) cur.ch3 = Number(abs.toFixed(2));
  } else {
    const n = Number(val) || 0;
    if (cur[kind] == null || n > cur[kind]) cur[kind] = n;
  }
  try {
    localStorage.setItem(STORAGE_MG_BEST_KEY, JSON.stringify(cur));
  } catch {
    // ignore
  }
  return cur;
}
