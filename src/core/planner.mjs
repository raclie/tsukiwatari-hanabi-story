import {
  BASE_SHOTS,
  CLIMAX_LABELS,
  LANE_LABELS,
  MAX_SHOTS,
  PALETTE_LABELS,
  SCHEMA_VERSION,
  SECRET_RULES,
  TASTES,
  TYPE_META,
  VARIETY_PROGRESSION,
} from './constants.mjs';
import { validateShowPlan } from './validator.mjs';

export function createInitialStoryState() {
  return {
    ch1: { played: false, score: 0, totalShots: BASE_SHOTS },
    ch2: { played: false, solved: 0, varietyCount: 2 },
    ch3: { played: false, stoppedSec: null, diffSec: null, bigShellCount: 0 },
    ch4: { played: false, roundsCleared: 0, telopLevel: 0, audienceCount: 120, crowdLabel: '静かな川辺' },
    ch5: {
      played: false,
      answers: { q1: 'gold', q2: 'sec120', q3: 'mizuhanabi', q4: 'wide_bloom' },
    },
  };
}

/**
 * Ch.1 score -> base shots (3 .. 60)
 * 65 points reaches MAX 60 base shots.
 * Ch.2..Ch.4 each grant +10 shots on S-rank, and All-S (all 4 chapters S) grants +10 more -> MAX 100!
 */
export function calcCh1Shots(score) {
  const s = Math.max(0, Math.floor(Number(score) || 0));
  if (s === 0) return BASE_SHOTS;
  return Math.min(60, Math.max(BASE_SHOTS, Math.round(BASE_SHOTS + (s * 57) / 65)));
}

/**
 * Ch.2 solved amidakuji -> firework variety count (2 .. 18)
 * Reaches MAX 18 varieties at Lv.7 (15 horizontal rungs).
 */
export function calcCh2Varieties(solved) {
  const n = Math.max(0, Math.floor(Number(solved) || 0));
  return Math.min(VARIETY_PROGRESSION.length, Math.round(2 + (n * 16) / 7));
}

/**
 * Ch.2 S-rank bonus shots (+10 only at the full 18 varieties, else 0)
 */
export function calcCh2BonusShots(varietyCount) {
  return Number(varietyCount) >= VARIETY_PROGRESSION.length ? 10 : 0;
}

/**
 * Ch.3 10.00s stop diff -> big shell count (1 .. 12)
 * Within ±0.50s -> MAX 12 big shells; decreases in 0.50s steps (10, 8, 6, 4, 2, 1).
 */
export function calcCh3BigShells(diffSec) {
  if (diffSec == null || !Number.isFinite(diffSec)) return 0;
  const d = Math.abs(diffSec);
  if (d <= 0.50) return 12;
  const steps = Math.ceil((d - 0.50) / 0.50);
  return Math.max(1, 12 - steps * 2);
}

/**
 * Ch.3 S-rank bonus shots (+10 only at the full 12 big shells, i.e. within ±0.50s, else 0)
 */
export function calcCh3BonusShots(bigShellCount) {
  return Number(bigShellCount) >= 12 ? 10 : 0;
}

/**
 * Ch.4 flash rounds cleared (0..4) -> audience count & resident comment telop liveliness level
 */
export function calcCh4Crowd(roundsCleared) {
  const r = Math.max(0, Math.min(4, Math.floor(Number(roundsCleared) || 0)));
  const table = [
    { telopLevel: 0, audienceCount: 120, crowdLabel: '静かな川辺（まばら）' },
    { telopLevel: 1, audienceCount: 360, crowdLabel: 'ほどよい賑わい' },
    { telopLevel: 2, audienceCount: 640, crowdLabel: '川岸に広がる歓声' },
    { telopLevel: 3, audienceCount: 920, crowdLabel: '商店街総出の大盛況' },
    { telopLevel: 4, audienceCount: 1200, crowdLabel: '満員御礼・大熱狂！' },
  ];
  return table[r];
}

/**
 * Ch.4 S-rank bonus shots (+10 when roundsCleared >= 4 / telopLevel >= 4, else 0)
 */
export function calcCh4BonusShots(telopLevel) {
  return Number(telopLevel) >= 4 ? 10 : 0;
}

/**
 * Compute progressive shot breakdown across Ch.1 (3..60) + Ch.2..Ch.4 S-rank (+10 each) + All-S (+10) -> MAX 100
 */
export function calcStoryShotBreakdown(storyState = {}) {
  const ch1Shots = clampInt(storyState.ch1?.totalShots ?? BASE_SHOTS, BASE_SHOTS, 60);
  const varietyCount = clampInt(storyState.ch2?.varietyCount ?? 2, 2, VARIETY_PROGRESSION.length);
  const bigShellCount = clampInt(storyState.ch3?.bigShellCount ?? 0, 0, 20);
  const telopLevel = clampInt(storyState.ch4?.telopLevel ?? 0, 0, 4);

  const ch1IsS = ch1Shots >= 60; // Sランクは満点のみ
  const ch2Bonus = calcCh2BonusShots(varietyCount);
  const ch3Bonus = calcCh3BonusShots(bigShellCount);
  const ch4Bonus = calcCh4BonusShots(telopLevel);
  const subtotalShots = Math.min(90, ch1Shots + ch2Bonus + ch3Bonus + ch4Bonus);

  const allS = Boolean(ch1IsS && ch2Bonus > 0 && ch3Bonus > 0 && ch4Bonus > 0);
  const allSBonus = allS ? 10 : 0;
  const totalShots = Math.min(MAX_SHOTS, subtotalShots + allSBonus);

  return {
    ch1Shots,
    ch1IsS,
    ch2Bonus,
    ch3Bonus,
    ch4Bonus,
    subtotalShots,
    allS,
    allSBonus,
    totalShots,
  };
}

const Q2_DURATION_MAP = {
  sec100: { durationSec: 100, act1Sec: 25, act2Sec: 25, act3Sec: 25, act4Sec: 25, rhythm: 'brisk', label: '100秒構成（序25・中25・目玉25・終25秒）' },
  sec120: { durationSec: 120, act1Sec: 25, act2Sec: 45, act3Sec: 25, act4Sec: 25, rhythm: 'wave', label: '120秒構成（序25・中45・目玉25・終25秒）' },
  sec140: { durationSec: 140, act1Sec: 25, act2Sec: 45, act3Sec: 25, act4Sec: 45, rhythm: 'stately', label: '140秒構成（序25・中45・目玉25・終45秒）' },
  // Backwards compatibility with earlier saves
  sec60: { durationSec: 100, act1Sec: 25, act2Sec: 25, act3Sec: 25, act4Sec: 25, rhythm: 'brisk', label: '100秒構成（序25・中25・目玉25・終25秒）' },
  sec70: { durationSec: 120, act1Sec: 25, act2Sec: 45, act3Sec: 25, act4Sec: 25, rhythm: 'wave', label: '120秒構成（序25・中45・目玉25・終25秒）' },
  sec80: { durationSec: 140, act1Sec: 25, act2Sec: 45, act3Sec: 25, act4Sec: 45, rhythm: 'stately', label: '140秒構成（序25・中45・目玉25・終45秒）' },
  sec30: { durationSec: 100, act1Sec: 25, act2Sec: 25, act3Sec: 25, act4Sec: 25, rhythm: 'brisk', label: '100秒構成（序25・中25・目玉25・終25秒）' },
  sec40: { durationSec: 120, act1Sec: 25, act2Sec: 45, act3Sec: 25, act4Sec: 25, rhythm: 'wave', label: '120秒構成（序25・中45・目玉25・終25秒）' },
  sec50: { durationSec: 140, act1Sec: 25, act2Sec: 45, act3Sec: 25, act4Sec: 45, rhythm: 'stately', label: '140秒構成（序25・中45・目玉25・終45秒）' },
  brisk: { durationSec: 100, act1Sec: 25, act2Sec: 25, act3Sec: 25, act4Sec: 25, rhythm: 'brisk', label: '100秒構成（序25・中25・目玉25・終25秒）' },
  wave: { durationSec: 120, act1Sec: 25, act2Sec: 45, act3Sec: 25, act4Sec: 25, rhythm: 'wave', label: '120秒構成（序25・中45・目玉25・終25秒）' },
  stately: { durationSec: 140, act1Sec: 25, act2Sec: 45, act3Sec: 25, act4Sec: 45, rhythm: 'stately', label: '140秒構成（序25・中45・目玉25・終45秒）' },
};

const MOOD_SUBTITLES = {
  mizuhanabi: '川面に咲く水上花火の夜',
  senrin: '無数の小花が開く千輪の夜',
  mangekyo: '多彩な星が瞬く万華鏡の夜',
  joy: '笑顔がはじける夏の夜',
  nostalgia: '故郷の夏を思い出す夜',
  dream: '日常を忘れる幻想の夜',
};

const LEGACY_Q3_TO_SECRET = {
  joy: 'senrin',
  nostalgia: 'mangekyo',
  dream: 'mizuhanabi',
};

/**
 * Ch.5 survey answers -> 4 clear, visible show direction outputs (color, duration 100/120/140s, special shell, climax)
 */
export function resolveSurveyOutcome(answers = {}) {
  const q1 = answers.q1 || 'gold';
  const q2Raw = answers.q2 || 'sec120';
  const q3Raw = answers.q3 || 'mizuhanabi';
  const q4 = answers.q4 || 'wide_bloom';

  const tasteId = q1 === 'warm' ? 'festival' : q1 === 'cool' ? 'starlight' : 'golden';
  const taste = TASTES[tasteId];

  const q2Conf = Q2_DURATION_MAP[q2Raw] || Q2_DURATION_MAP.sec120;
  const q3Key = LEGACY_Q3_TO_SECRET[q3Raw] || q3Raw;

  let secret = null;
  for (const rule of SECRET_RULES) {
    if (rule.type === q3Key) {
      secret = { type: rule.type, name: rule.name, reason: rule.reason };
      break;
    }
  }
  if (!secret && SECRET_RULES.length > 0) {
    const first = SECRET_RULES[0];
    secret = { type: first.type, name: first.name, reason: first.reason };
  }

  return {
    tasteId,
    tasteLabel: taste.label,
    durationSec: q2Conf.durationSec,
    act1Sec: q2Conf.act1Sec,
    act2Sec: q2Conf.act2Sec,
    act3Sec: q2Conf.act3Sec,
    act4Sec: q2Conf.act4Sec,
    midSec: q2Conf.act2Sec,
    rhythm: q2Conf.rhythm,
    rhythmLabel: q2Conf.label,
    mood: q3Key,
    moodSubtitle: MOOD_SUBTITLES[q3Key] || MOOD_SUBTITLES.mizuhanabi,
    climaxId: CLIMAX_LABELS[q4] ? q4 : 'wide_bloom',
    climaxLabel: CLIMAX_LABELS[q4] || CLIMAX_LABELS.wide_bloom,
    secret,
  };
}

function clampInt(val, min, max) {
  const n = Math.floor(Number(val) || 0);
  return Math.max(min, Math.min(max, n));
}

function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickDurationSec(totalShots) {
  // Continuous formula: 3 shots -> 15s, 100 shots -> 60s
  const raw = 15 + ((totalShots - BASE_SHOTS) * 45) / (MAX_SHOTS - BASE_SHOTS);
  return clampInt(Math.round(raw), 15, 60);
}

export function buildBaselineProgram() {
  const shots = [
    { atMs: 500, type: 'chrysanthemum', go: 3, palette: 'silver', lane: 'center' },
    { atMs: 2500, type: 'peony', go: 4, palette: 'blue', lane: 'left' },
    { atMs: 2500, type: 'chrysanthemum', go: 5, palette: 'gold', lane: 'right' },
  ];
  const playbackPlan = {
    schemaVersion: SCHEMA_VERSION,
    durationMs: 15000,
    shots,
  };
  return {
    title: '昨年の月渡川花火大会',
    durationSec: 15,
    durationMs: 15000,
    totalShots: 3,
    climaxShots: 2,
    varietyCount: 2,
    unlockedTypes: ['chrysanthemum', 'peony'],
    bigShellCount: 0,
    telopLevel: 0,
    audienceCount: 120,
    crowdLabel: '静かな川辺（昨年）',
    tasteLabel: '静かな川辺（昨年）',
    climaxLabel: '二発同時打ちの小さな締め',
    secret: null,
    acts: [
      { name: '開幕〜締め', count: 3, summary: '菊・牡丹の3発構成（最後は2発同時打ち）' },
    ],
    entries: shots.map((s, i) => toEntry(s, i, [1, 3])),
    playbackPlan,
    validationOk: true,
  };
}

function toEntry(shot, idx, boundaries, sceneLabels = null) {
  let scene;
  if (Array.isArray(sceneLabels) && sceneLabels.length === boundaries.length) {
    const bIdx = boundaries.findIndex((b) => idx < b);
    scene = sceneLabels[bIdx === -1 ? sceneLabels.length - 1 : bIdx];
  } else if (boundaries.length === 2) {
    scene = idx < boundaries[0] ? '第一景・幕開け' : '終景・クライマックス';
  } else if (boundaries.length === 3) {
    scene =
      idx < boundaries[0]
        ? '第一景・開幕の挨拶'
        : idx < boundaries[1]
          ? '第二景・彩りの競演'
          : '終景・クライマックス';
  } else {
    scene =
      idx < boundaries[0]
        ? '第一景・序盤（15秒）'
        : idx < boundaries[1]
          ? '第二景・中盤'
          : idx < boundaries[2]
            ? '第三景・目玉（15秒）'
            : '終景・終盤 クライマックス（15秒）';
  }
  return {
    index: idx + 1,
    scene,
    atMs: shot.atMs,
    timeLabel: `${(shot.atMs / 1000).toFixed(1)}秒`,
    type: shot.type,
    typeLabel: TYPE_META[shot.type]?.label || shot.type,
    go: shot.go,
    palette: shot.palette,
    paletteLabel: PALETTE_LABELS[shot.palette] || shot.palette,
    lane: shot.lane,
    laneLabel: LANE_LABELS[shot.lane] || shot.lane,
  };
}

function computeActBoundaries(totalShots, mainCount) {
  if (totalShots <= 6) {
    // At least 2 shots in Act 1 if total >= 3
    const act1 = Math.max(2, mainCount);
    return [Math.min(totalShots - 1, act1), totalShots];
  }
  if (totalShots <= 24) {
    const act1 = Math.max(3, Math.round(mainCount * 0.42));
    return [Math.min(mainCount - 1, act1), mainCount, totalShots];
  }
  // 25..100 shots: 4 well-balanced acts (e.g., 15 / 17 / 16 / 52)
  const act1 = Math.max(4, Math.round(mainCount * 0.31));
  const act2 = Math.max(act1 + 4, Math.round(mainCount * 0.66));
  return [act1, Math.min(mainCount - 2, act2), mainCount, totalShots];
}

function gradeMetric(value, thresholds) {
  // thresholds: [sMin, aMin, bMin]
  if (value >= thresholds[0]) return { rank: 'S', label: '最高評価' };
  if (value >= thresholds[1]) return { rank: 'A', label: '大成功' };
  if (value >= thresholds[2]) return { rank: 'B', label: '良好' };
  return { rank: 'C', label: '伸びしろあり' };
}

export function evaluateProgram(prog) {
  const gShots = prog.shotBreakdown
    ? gradeMetric(prog.shotBreakdown.ch1Shots, [60, 38, 18])
    : gradeMetric(prog.totalShots, [78, 52, 24]);
  const gVar = gradeMetric(prog.varietyCount, [18, 12, 6]);
  const gBig = gradeMetric(prog.bigShellCount, [12, 6, 3]);
  const gCrowd = gradeMetric(prog.telopLevel, [4, 3, 1]);

  const pts = { S: 4, A: 3, B: 2, C: 1 };
  const totalPts =
    pts[gShots.rank] + pts[gVar.rank] + pts[gBig.rank] + pts[gCrowd.rank] + (prog.secret ? 1 : 0);

  let overallRank = 'C';
  let overallTitle = '再起の一歩・小さな夏大会';
  let overallComment = 'まだまだ伸びしろたっぷり！各月の準備を伸ばすと大会が一気に化けます。';

  if (totalPts >= 15) {
    overallRank = 'S';
    overallTitle = '町じゅうが誇る月渡川大花火';
    overallComment = '発数・種目・大玉・動員のすべてが揃った圧巻の出来栄え！町の誇りになる夜空です。';
  } else if (totalPts >= 11) {
    overallRank = 'A';
    overallTitle = '町じゅうが沸く大盛況大会';
    overallComment = '見応え十分の素晴らしい構成！昨年の3発から見違える大会へ育ちました。';
  } else if (totalPts >= 7) {
    overallRank = 'B';
    overallTitle = '心に残る地域の夏祭り';
    overallComment = '温かな手応えのある大会です。低いランクの月を伸ばすとさらに大迫力になります。';
  }

  return {
    overallRank,
    overallTitle,
    overallComment,
    metrics: {
      shots: gShots,
      variety: gVar,
      big: gBig,
      crowd: gCrowd,
    },
  };
}

/**
 * Pure deterministic 6-month story program planner (3..100 shots, 15..60s).
 * Concentrates ~45-55% of all shots into a breathtaking climax barrage!
 */
export function buildStoryProgram(storyState = createInitialStoryState(), seed = 1) {
  const rng = mulberry32(seed);

  const shotBreakdown = calcStoryShotBreakdown(storyState);
  const totalShots = clampInt(shotBreakdown.totalShots, BASE_SHOTS, MAX_SHOTS);
  const varietyCount = clampInt(storyState.ch2?.varietyCount ?? 2, 2, VARIETY_PROGRESSION.length);
  const unlockedTypes = VARIETY_PROGRESSION.slice(0, varietyCount);
  const requestedBig = clampInt(storyState.ch3?.bigShellCount ?? 0, 0, 20);
  const bigShellCount = Math.min(requestedBig, totalShots);

  const telopLevel = clampInt(storyState.ch4?.telopLevel ?? 0, 0, 4);
  const audienceCount = Math.max(120, Math.floor(Number(storyState.ch4?.audienceCount) || 120));
  const crowdLabel = storyState.ch4?.crowdLabel || '静かな川辺';

  const survey = resolveSurveyOutcome(storyState.ch5?.answers);
  const taste = TASTES[survey.tasteId];

  // 4-Act structure:
  //   50+ shots: full 100s / 120s / 140s survey courses (+16s afterglow wait)
  //   <50 shots: proportionally compact duration so modest shows never leave long empty black sky
  let act1Sec = survey.act1Sec || 25;
  let act2Sec = survey.act2Sec || 35;
  let act3Sec = survey.act3Sec || 25;
  let act4Sec = survey.act4Sec || 25;
  let durationSec = survey.durationSec || (act1Sec + act2Sec + act3Sec + act4Sec);
  if (totalShots < 50) {
    durationSec = clampInt(Math.round(10 + totalShots * 1.3), 12, 76);
    act1Sec = Math.max(3, Math.round(durationSec * 0.22));
    act2Sec = Math.max(3, Math.round(durationSec * 0.26));
    act3Sec = Math.max(3, Math.round(durationSec * 0.26));
    act4Sec = Math.max(3, durationSec - act1Sec - act2Sec - act3Sec);
  }
  const actsTotalMs = (act1Sec + act2Sec + act3Sec + act4Sec) * 1000;
  // Wait 10 full seconds after the last shell finishes (~6s rise+fade + 10s quiet wait = +16s for 50+ shots)
  const AFTERGLOW_EXTRA_MS = totalShots < 50 ? 10000 : 16000;
  const durationMs = actsTotalMs + AFTERGLOW_EXTRA_MS;

  const act1EndMs = act1Sec * 1000;
  const act2EndMs = (act1Sec + act2Sec) * 1000;
  const act3EndMs = (act1Sec + act2Sec + act3Sec) * 1000;

  const isMangekyoFeature = survey.secret?.type === 'mangekyo';
  const MANGE_ALL_STYLES = ['mosaic', 'bouquet', 'petal', 'layered'];

  // Exact shot distribution across the 4 acts:
  //   Act 1 (序): 15% | Act 2 (中): 25% | Act 3 (目玉): 25% | Act 4 (終盤): 35%
  let act1Count;
  let act2Count;
  let act3Count;
  let climaxCount;

  if (totalShots <= 4) {
    act1Count = 1;
    act2Count = Math.max(0, totalShots - 3);
    act3Count = 1;
    climaxCount = Math.max(1, totalShots - act1Count - act2Count - act3Count);
  } else {
    act1Count = Math.max(1, Math.round(totalShots * 0.15));
    act2Count = Math.max(1, Math.round(totalShots * 0.25));
    act3Count = Math.max(1, Math.round(totalShots * 0.25));
    climaxCount = Math.max(1, totalShots - act1Count - act2Count - act3Count);
  }

  const mainCount = act1Count + act2Count + act3Count;
  const act1Boundary = act1Count;
  const act2Boundary = act1Count + act2Count;
  const act3Boundary = mainCount;

  const times = [];

  // 1. Act 1 (序盤・25秒): 600ms .. act1EndMs - 1600ms
  const act1Start = 600;
  const act1Stop = act1EndMs - 1600;
  for (let i = 0; i < act1Count; i++) {
    const tNorm = act1Count <= 1 ? 0.25 : i / (act1Count - 1);
    let atMs = act1Start + Math.round((act1Stop - act1Start) * tNorm);
    atMs += Math.round((rng() - 0.5) * 120);
    times.push(Math.max(act1Start, Math.min(act1Stop, atMs)));
  }

  // 2. Act 2 (中盤・25/35秒): act1EndMs + 200ms .. act2EndMs - 1800ms
  const act2Start = act1EndMs + 200;
  const act2Stop = act2EndMs - 1800;
  for (let i = 0; i < act2Count; i++) {
    const tNorm = act2Count <= 1 ? 0.5 : i / (act2Count - 1);
    let atMs = act2Start + Math.round((act2Stop - act2Start) * tNorm);
    if (survey.rhythm === 'wave' && act2Count >= 6) {
      atMs += Math.round(Math.sin(tNorm * Math.PI * 3) * 360);
    } else if (survey.rhythm === 'brisk' && act2Count >= 6 && i % 2 === 1) {
      atMs -= 180;
    }
    atMs += Math.round((rng() - 0.5) * 120);
    times.push(Math.max(act2Start, Math.min(act2Stop, atMs)));
  }

  // 3. Act 3 (目玉・25秒固定):
  //    - For Mangekyo: 4 sky-wide waves (mosaic -> bouquet -> petal -> layered) across 25s (~6.8s per wave!)
  //    - For others: evenly spaced unhurried showcase across the 25s window.
  const isSenrinFeature = survey.secret?.type === 'senrin';
  const act3Start = act2EndMs + 400;
  const act3Stop = isSenrinFeature
    ? Math.max(act3Start + 600, act3EndMs - 3800)
    : act3EndMs - 2400;
  const mangeStyleByIndex = new Map();
  if (isMangekyoFeature && act3Count >= 4) {
    const waves = MANGE_ALL_STYLES.length;
    for (let i = 0; i < act3Count; i++) {
      const waveIdx = Math.min(waves - 1, Math.floor((i * waves) / act3Count));
      const frac = waves <= 1 ? 0 : waveIdx / (waves - 1);
      const atMs = act3Start + Math.round((act3Stop - act3Start) * frac);
      times.push(Math.max(act3Start, Math.min(act3Stop, atMs)));
      mangeStyleByIndex.set(act2Boundary + i, MANGE_ALL_STYLES[waveIdx]);
    }
  } else {
    for (let i = 0; i < act3Count; i++) {
      const tNorm = act3Count <= 1 ? 0.4 : i / (act3Count - 1);
      const atMs = act3Start + Math.round((act3Stop - act3Start) * tNorm);
      times.push(Math.max(act3Start, Math.min(act3Stop, atMs)));
      if (isMangekyoFeature) {
        mangeStyleByIndex.set(act2Boundary + i, MANGE_ALL_STYLES[i % MANGE_ALL_STYLES.length]);
      }
    }
  }

  // 4. Act 4 (終盤・25/35秒): act3EndMs + 200ms .. actsTotalMs - 1000ms
  //    For Senrin, add a short breathing gap before Climax so child bursts settle and mobile GPU peaks don't collide.
  const climaxStartAt = act3EndMs + (isSenrinFeature ? 1400 : 200);
  const finaleEndAt = actsTotalMs - 1000;
  const finalSalvoCount =
    survey.climaxId === 'single_grand'
      ? 1
      : survey.climaxId === 'starmine_rush'
        ? Math.min(climaxCount, totalShots >= 12 ? 3 : 2)
        : Math.min(climaxCount, totalShots >= 20 ? 5 : totalShots >= 6 ? 3 : 2);
  const preSalvoCount = Math.max(0, climaxCount - finalSalvoCount);

  for (let j = 0; j < climaxCount; j++) {
    if (j >= preSalvoCount) {
      if (survey.climaxId === 'starmine_rush') {
        const offsetFromEnd = climaxCount - 1 - j;
        times.push(Math.max(climaxStartAt, finaleEndAt - offsetFromEnd * 220));
      } else {
        times.push(finaleEndAt);
      }
      continue;
    }
    if (survey.climaxId === 'single_grand') {
      const swellEnd = Math.max(climaxStartAt + 400, finaleEndAt - 2200);
      const frac = preSalvoCount <= 1 ? 0 : j / (preSalvoCount - 1);
      times.push(climaxStartAt + Math.round((swellEnd - climaxStartAt) * frac));
    } else if (survey.climaxId === 'wide_bloom') {
      const waveIdx = Math.floor(j / 3);
      const waveCount = Math.max(1, Math.ceil(preSalvoCount / 3));
      const swellEnd = Math.max(climaxStartAt + 400, finaleEndAt - 1400);
      const frac = waveCount <= 1 ? 1 : waveIdx / (waveCount - 1);
      times.push(climaxStartAt + Math.round((swellEnd - climaxStartAt) * frac));
    } else {
      const swellEnd = Math.max(climaxStartAt + 400, finaleEndAt - 700);
      const frac = preSalvoCount <= 1 ? 0 : j / (preSalvoCount - 1);
      const curved = 1 - Math.pow(1 - frac, 2.2);
      times.push(climaxStartAt + Math.round((swellEnd - climaxStartAt) * curved));
    }
  }

  // Enforce monotonic non-decreasing and bounds
  const maxAllowed = durationMs - 3800;
  times.sort((a, b) => a - b);
  for (let i = 0; i < times.length; i++) {
    times[i] = Math.min(maxAllowed, Math.max(400, Math.round(times[i])));
    if (i > 0 && times[i] < times[i - 1]) times[i] = times[i - 1];
  }

  // Distribute Big Shells (8号玉) strictly between Act 2 (中盤) and Act 4 (終盤) in a 1 : 3 ratio!
  const bigIndices = new Set();
  if (bigShellCount > 0) {
    const midBigTarget = Math.min(act2Count, Math.round(bigShellCount * 0.25));
    const climaxBigTarget = Math.min(climaxCount, Math.max(1, bigShellCount - midBigTarget));

    // Act 4 (終盤): 3 parts (always includes final shell)
    bigIndices.add(totalShots - 1);
    for (let k = 1; k < climaxBigTarget; k++) {
      const idx = Math.max(
        mainCount,
        totalShots - 1 - Math.round(((climaxCount - 1) * k) / climaxBigTarget)
      );
      let chosen = idx;
      while (bigIndices.has(chosen) && chosen > mainCount) chosen--;
      bigIndices.add(chosen);
    }

    // Act 2 (中盤): 1 part
    for (let k = 1; k <= midBigTarget; k++) {
      const pos = act1Boundary + Math.min(act2Count - 1, Math.floor((act2Count * k) / (midBigTarget + 1)));
      let chosen = pos;
      while (bigIndices.has(chosen) && chosen < act2Boundary - 1) chosen++;
      bigIndices.add(chosen);
    }
  }

  // Place the chosen Special Shell prominently throughout Act 3 (目玉・15秒) + 1 encore in climax!
  const secretIndices = new Set();
  if (survey.secret) {
    for (let idx = act2Boundary; idx < act3Boundary; idx++) {
      secretIndices.add(idx);
    }
    if (climaxCount >= 4) {
      secretIndices.add(mainCount + Math.floor(climaxCount * 0.45));
    }
  }

  // 小さな番組では幕ごとの上限で大玉が入り切らないことがある。約束した数（総発数まで）は
  // 必ず上げるよう、特別仕込み玉の枠を避けながら終盤から前へ順に埋める。
  for (const avoidSecret of [true, false]) {
    for (let idx = totalShots - 1; idx >= 0 && bigIndices.size < bigShellCount; idx--) {
      if (avoidSecret && secretIndices.has(idx)) continue;
      bigIndices.add(idx);
    }
  }

  const shots = [];
  let actualBigShells = 0;
  for (let i = 0; i < totalShots; i++) {
    const isFeature = i >= act2Boundary && i < act3Boundary;
    const isClimax = i >= mainCount;
    const isFinal = i === totalShots - 1;
    const isBig = bigIndices.has(i);
    const isSecret = secretIndices.has(i) && Boolean(survey.secret);

    let go;
    if (isBig) {
      go = 8;
      actualBigShells++;
    } else if (isSecret) {
      const sMeta = TYPE_META[survey.secret.type];
      go = sMeta?.maxGo ? Math.min(sMeta.maxGo, 5) : Math.max(sMeta?.minGo || 5, 5);
    } else if (isClimax) {
      go = i % 3 === 0 ? 5 : 4;
    } else {
      go = i % 3 === 0 ? 5 : i % 2 === 0 ? 4 : 3;
    }

    let type;
    if (isSecret) {
      type = survey.secret.type;
    } else if (isFinal) {
      if (unlockedTypes.includes('kamuro')) type = 'kamuro';
      else if (unlockedTypes.includes('yaeshin')) type = 'yaeshin';
      else type = unlockedTypes[unlockedTypes.length - 1];
    } else {
      type = unlockedTypes[i % unlockedTypes.length];
    }

    const meta = TYPE_META[type];
    if (meta?.minGo && go < meta.minGo) {
      if (isBig || isSecret) go = Math.max(go, meta.minGo);
      else type = i % 2 === 0 ? 'chrysanthemum' : 'peony';
    }
    if (meta?.maxGo && go > meta.maxGo) {
      if (isBig) {
        type = unlockedTypes.includes('kamuro') ? 'kamuro' : 'chrysanthemum';
      } else {
        go = meta.maxGo;
      }
    }

    if (!isBig && TYPE_META[type]?.showGo) go = TYPE_META[type].showGo;

    const palette = isFinal
      ? (type === 'kamuro' ? 'gold' : taste.finalePalette)
      : taste.palettes[i % taste.palettes.length];

    let lane;
    if (i >= totalShots - finalSalvoCount) {
      if (survey.climaxId === 'single_grand') {
        lane = 'center';
      } else {
        const salvoLanes = ['left', 'center', 'right', 'left', 'right'];
        lane = salvoLanes[(i - (totalShots - finalSalvoCount)) % salvoLanes.length];
      }
    } else if (isFeature) {
      // Spread Act 3 special shells wide across left / center / right so each wave fills the sky!
      const featLanes = isMangekyoFeature ? ['left', 'center', 'right'] : ['center', 'left', 'right', 'center'];
      lane = featLanes[(i - act2Boundary) % featLanes.length];
    } else if (isClimax && survey.climaxId === 'single_grand') {
      lane = isBig ? 'center' : ['center', 'left', 'right'][(i - mainCount) % 3];
    } else if (isClimax && survey.climaxId === 'wide_bloom') {
      lane = ['left', 'center', 'right'][(i - mainCount) % 3];
    } else if (isClimax) {
      const rushSeq = ['left', 'right', 'center', 'left', 'right'];
      lane = rushSeq[(i - mainCount) % rushSeq.length];
    } else {
      lane = taste.lanes[i % taste.lanes.length];
    }

    const shotObj = { atMs: times[i], type, go, palette, lane };
    if (mangeStyleByIndex.has(i)) {
      shotObj.mangeStyle = mangeStyleByIndex.get(i);
    }
    shots.push(shotObj);
  }

  const rawPlan = {
    schemaVersion: SCHEMA_VERSION,
    durationMs,
    shots,
  };
  const validation = validateShowPlan(rawPlan);
  const playbackPlan = validation.ok ? validation.plan : validation.fallbackPlan;
  const boundaries = [act1Boundary, act2Boundary, act3Boundary, playbackPlan.shots.length];
  const featureName = survey.secret ? `第三景・目玉「${survey.secret.name}」（${act3Sec}秒）` : `第三景・目玉（${act3Sec}秒）`;
  const sceneLabels = [
    `第一景・序盤（${act1Sec}秒）`,
    `第二景・中盤（${act2Sec}秒）`,
    featureName,
    `終景・終盤 クライマックス（${act4Sec}秒）`,
  ];
  const entries = playbackPlan.shots.map((s, idx) => toEntry(s, idx, boundaries, sceneLabels));
  const acts = summarizeActs(entries, survey);

  const result = {
    title: `月渡川 特別大会「${taste.label} — ${survey.moodSubtitle}」`,
    durationSec,
    durationMs: playbackPlan.durationMs,
    totalShots: playbackPlan.shots.length,
    shotBreakdown,
    climaxShots: climaxCount,
    varietyCount,
    unlockedTypes,
    bigShellCount: actualBigShells,
    telopLevel,
    audienceCount,
    crowdLabel,
    tasteId: survey.tasteId,
    tasteLabel: survey.tasteLabel,
    rhythmLabel: survey.rhythmLabel,
    moodSubtitle: survey.moodSubtitle,
    climaxId: survey.climaxId,
    climaxLabel: survey.climaxLabel,
    secret: survey.secret,
    acts,
    entries,
    playbackPlan,
    validationOk: validation.ok,
  };
  result.evaluation = evaluateProgram(result);
  return result;
}

function summarizeActs(entries, survey) {
  const groups = new Map();
  for (const e of entries) {
    if (!groups.has(e.scene)) groups.set(e.scene, []);
    groups.get(e.scene).push(e);
  }
  const acts = [];
  for (const [name, list] of groups.entries()) {
    const types = [...new Set(list.map((x) => x.typeLabel))].slice(0, 4).join('・');
    const bigs = list.filter((x) => x.go >= 8).length;
    const extra = bigs > 0 ? `（うち大玉${bigs}発）` : '';
    acts.push({
      name,
      timeRange: `${list[0].timeLabel}〜${list[list.length - 1].timeLabel}`,
      count: list.length,
      summary: `${types}${extra}${name.includes('クライマックス') ? ` ／ ${survey.climaxLabel}` : ''}`,
    });
  }
  return acts;
}
