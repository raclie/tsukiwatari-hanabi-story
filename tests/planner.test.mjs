import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBaselineProgram,
  buildStoryProgram,
  calcCh1Shots,
  calcCh2BonusShots,
  calcCh2Varieties,
  calcCh3BigShells,
  calcCh3BonusShots,
  calcCh4BonusShots,
  calcCh4Crowd,
  calcStoryShotBreakdown,
  createInitialStoryState,
  resolveSurveyOutcome,
} from '../src/core/planner.mjs';
import { validateShowPlan } from '../src/core/validator.mjs';

test('baseline prologue program is 15s with 3 shots', () => {
  const base = buildBaselineProgram();
  assert.equal(base.durationSec, 15);
  assert.equal(base.totalShots, 3);
  assert.equal(base.playbackPlan.shots.length, 3);
  assert.equal(validateShowPlan(base.playbackPlan).ok, true);
});

test('Ch.1..Ch.4 calculators map scores cleanly to base shots(3..60), S-rank bonuses(+10 each +10 All-S -> 100), varieties(2..18), big shells, and crowd', () => {
  assert.equal(calcCh1Shots(0), 3);
  assert.equal(calcCh1Shots(33), 32);
  assert.equal(calcCh1Shots(65), 60);
  assert.equal(calcCh1Shots(99), 60);

  assert.equal(calcCh2Varieties(0), 2);
  assert.equal(calcCh2Varieties(7), 18);
  assert.equal(calcCh2Varieties(99), 18);
  assert.equal(calcCh2BonusShots(17), 0);
  assert.equal(calcCh2BonusShots(18), 10);

  assert.equal(calcCh3BigShells(0.48), 12);
  assert.equal(calcCh3BigShells(0.70), 10);
  assert.equal(calcCh3BigShells(1.20), 8);
  assert.equal(calcCh3BigShells(3.20), 1);
  assert.equal(calcCh3BonusShots(10), 0);
  assert.equal(calcCh3BonusShots(12), 10);

  assert.equal(calcCh4Crowd(0).telopLevel, 0);
  assert.equal(calcCh4Crowd(0).audienceCount, 120);
  assert.equal(calcCh4Crowd(4).telopLevel, 4);
  assert.equal(calcCh4Crowd(4).audienceCount, 1200);
  assert.equal(calcCh4BonusShots(3), 0);
  assert.equal(calcCh4BonusShots(4), 10);

  const partial = calcStoryShotBreakdown({
    ch1: { played: true, totalShots: 60 },
    ch2: { played: true, varietyCount: 18 },
    ch3: { played: true, bigShellCount: 8 },
    ch4: { played: true, telopLevel: 4 },
  });
  assert.equal(partial.allS, false);
  assert.equal(partial.totalShots, 80); // 60 + 10(Ch2) + 0(Ch3) + 10(Ch4) + 0(All-S)

  const perfect = calcStoryShotBreakdown({
    ch1: { played: true, totalShots: 60 },
    ch2: { played: true, varietyCount: 18 },
    ch3: { played: true, bigShellCount: 12 },
    ch4: { played: true, telopLevel: 4 },
  });
  assert.equal(perfect.allS, true);
  assert.equal(perfect.allSBonus, 10);
  assert.equal(perfect.totalShots, 100); // 60 + 10 + 10 + 10 + 10
});

test('MAX 100-shot story program uses 15/25/25/35 split, 1:3 8-go big shells in mid/climax, all 4 mangekyo styles, and 10s wait after Act 4', () => {
  const story = {
    ch1: { played: true, score: 65, totalShots: 60 },
    ch2: { played: true, solved: 7, varietyCount: 18 },
    ch3: { played: true, stoppedSec: 10.04, diffSec: 0.04, bigShellCount: 12 },
    ch4: { played: true, roundsCleared: 4, telopLevel: 4, audienceCount: 1200, crowdLabel: '満員御礼・大熱狂！' },
    ch5: {
      played: true,
      answers: { q1: 'gold', q2: 'sec140', q3: 'mangekyo', q4: 'wide_bloom' },
    },
  };

  const prog = buildStoryProgram(story, 42);
  assert.equal(prog.durationSec, 140);
  assert.equal(prog.durationMs, 156000); // 25+45+25+45=140s acts + 16s tail (~6s bloom + 10s quiet wait)
  assert.equal(prog.totalShots, 100);
  assert.equal(prog.acts.length, 4);
  // Exact 15% / 25% / 25% / 35% split across the 4 acts!
  assert.deepEqual(
    prog.acts.map((a) => a.count),
    [15, 25, 25, 35]
  );
  assert.equal(prog.validationOk, true);
  assert.equal(prog.bigShellCount, 12);
  // Big shells are 8号玉 distributed 1:3 between Act 2 (3 shells) and Act 4 (9 shells)!
  const midBigs = prog.playbackPlan.shots.slice(15, 40).filter((s) => s.go === 8).length;
  const climaxBigs = prog.playbackPlan.shots.slice(65, 100).filter((s) => s.go === 8).length;
  assert.equal(midBigs, 3);
  assert.equal(climaxBigs, 9);
  assert.equal(prog.telopLevel, 4);
  assert.equal(prog.audienceCount, 1200);
  assert.equal(prog.secret?.type, 'mangekyo');
  // Act 3 (目玉・25秒: 60s..85s for 140s course) showcases ALL 4 Mangekyo styles!
  const act3Shots = prog.playbackPlan.shots.slice(40, 65);
  assert.ok(act3Shots.length === 25 && act3Shots.every((s) => s.type === 'mangekyo'));
  const stylesUsed = new Set(act3Shots.map((s) => s.mangeStyle));
  assert.deepEqual([...stylesUsed].sort(), ['bouquet', 'layered', 'mosaic', 'petal']);
  // Final shot leaves >= 16s before durationMs (~6s final bloom + 10s quiet wait)
  assert.ok(prog.durationMs - prog.playbackPlan.shots.at(-1).atMs >= 16000);
});

test('Ch.5 Q2 sets 100/120/140s courses, Q3 directly picks special shell, and Q4 changes climax layout', () => {
  const s1 = resolveSurveyOutcome({ q1: 'warm', q2: 'sec100', q3: 'senrin', q4: 'starmine_rush' });
  const s2 = resolveSurveyOutcome({ q1: 'gold', q2: 'sec120', q3: 'mangekyo', q4: 'single_grand' });
  const s3 = resolveSurveyOutcome({ q1: 'cool', q2: 'sec140', q3: 'mizuhanabi', q4: 'wide_bloom' });

  assert.equal(s1.durationSec, 100);
  assert.deepEqual([s1.act1Sec, s1.act2Sec, s1.act3Sec, s1.act4Sec], [25, 25, 25, 25]);
  assert.equal(s2.durationSec, 120);
  assert.deepEqual([s2.act1Sec, s2.act2Sec, s2.act3Sec, s2.act4Sec], [25, 45, 25, 25]);
  assert.equal(s3.durationSec, 140);
  assert.deepEqual([s3.act1Sec, s3.act2Sec, s3.act3Sec, s3.act4Sec], [25, 45, 25, 45]);
  assert.equal(s1.secret?.type, 'senrin');
  assert.equal(s2.secret?.type, 'mangekyo');
  assert.equal(s3.secret?.type, 'mizuhanabi');

  const baseStory = createInitialStoryState();
  baseStory.ch1.totalShots = 24;
  baseStory.ch2.varietyCount = 6;
  baseStory.ch3.bigShellCount = 4;

  const pRush = buildStoryProgram({ ...baseStory, ch5: { played: true, answers: { q1: 'warm', q2: 'sec100', q3: 'senrin', q4: 'starmine_rush' } } }, 7);
  const pWide = buildStoryProgram({ ...baseStory, ch5: { played: true, answers: { q1: 'warm', q2: 'sec100', q3: 'senrin', q4: 'wide_bloom' } } }, 7);
  assert.notDeepEqual(pRush.playbackPlan.shots, pWide.playbackPlan.shots);
});

test('planner is pure and deterministic for identical story state and seed', () => {
  const story = createInitialStoryState();
  story.ch1.totalShots = 45;
  story.ch2.varietyCount = 8;
  story.ch3.bigShellCount = 6;
  const a = buildStoryProgram(story, 123);
  const b = buildStoryProgram(story, 123);
  assert.deepEqual(a, b);
});

test('validator rejects >100 shots and invalid inputs, returning 3-shot 15s fallback', () => {
  const tooMany = {
    schemaVersion: 1,
    durationMs: 60000,
    shots: Array.from({ length: 101 }, (_, i) => ({
      atMs: 500 + i * 400,
      type: 'peony',
      go: 3,
      palette: 'gold',
      lane: 'center',
    })),
  };
  const res = validateShowPlan(tooMany);
  assert.equal(res.ok, false);
  assert.equal(res.fallbackPlan.durationMs, 15000);
  assert.equal(res.fallbackPlan.shots.length, 3);
  assert.equal(validateShowPlan(res.fallbackPlan).ok, true);
});

test('every earned big shell is placed (up to the total), so dialogue, status board and programme agree', () => {
  let checked = 0;
  for (const score of [0, 3, 8, 15, 30, 65]) {
    for (const big of [0, 1, 2, 4, 6, 8, 10, 12]) {
      for (const q3 of ['mizuhanabi', 'senrin', 'mangekyo']) {
        const story = createInitialStoryState();
        story.ch1 = { played: true, score, totalShots: calcCh1Shots(score) };
        story.ch3 = { played: true, stoppedSec: 10, diffSec: 0, bigShellCount: big };
        story.ch5 = { played: true, answers: { q1: 'gold', q2: 'sec120', q3, q4: 'wide_bloom' } };
        const prog = buildStoryProgram(story, 7);
        assert.equal(
          prog.bigShellCount,
          Math.min(big, prog.totalShots),
          `score=${score} big=${big} q3=${q3} total=${prog.totalShots}`
        );
        assert.equal(prog.entries.length, prog.totalShots);
        checked++;
      }
    }
  }
  assert.ok(checked > 100);
});
