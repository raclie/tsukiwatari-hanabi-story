import {
  ALLOWED_GO,
  ALLOWED_LANES,
  ALLOWED_PALETTES,
  ALLOWED_TYPES,
  MAX_SHOTS,
  SCHEMA_VERSION,
} from './constants.mjs';

export const MIN_DURATION_MS = 10000;
export const MAX_DURATION_MS = 180000;
export const TAIL_MARGIN_MS = 3500;

export function createSafeFallbackPlan() {
  return {
    schemaVersion: SCHEMA_VERSION,
    durationMs: 15000,
    shots: [
      { atMs: 700, type: 'chrysanthemum', go: 3, palette: 'silver', lane: 'left' },
      { atMs: 3200, type: 'peony', go: 4, palette: 'blue', lane: 'right' },
      { atMs: 5800, type: 'chrysanthemum', go: 5, palette: 'gold', lane: 'center' },
    ],
  };
}

export function validateShowPlan(plan) {
  const errors = [];

  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
    return {
      ok: false,
      errors: ['番組データがオブジェクトではありません。'],
      fallbackPlan: createSafeFallbackPlan(),
    };
  }

  if (plan.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`未対応のschemaVersionです: ${String(plan.schemaVersion)}`);
  }

  if (
    typeof plan.durationMs !== 'number' ||
    !Number.isFinite(plan.durationMs) ||
    !Number.isInteger(plan.durationMs) ||
    plan.durationMs < MIN_DURATION_MS ||
    plan.durationMs > MAX_DURATION_MS
  ) {
    errors.push(
      `durationMs は ${MIN_DURATION_MS}〜${MAX_DURATION_MS} の整数である必要があります: ${String(plan.durationMs)}`
    );
  }

  if (!Array.isArray(plan.shots) || plan.shots.length === 0 || plan.shots.length > MAX_SHOTS) {
    errors.push(`shots は 1〜${MAX_SHOTS} 発の配列である必要があります。`);
  } else {
    let prevAt = -1;
    const maxShotAt =
      typeof plan.durationMs === 'number' && Number.isFinite(plan.durationMs)
        ? plan.durationMs - TAIL_MARGIN_MS
        : MAX_DURATION_MS - TAIL_MARGIN_MS;

    plan.shots.forEach((shot, idx) => {
      if (!shot || typeof shot !== 'object' || Array.isArray(shot)) {
        errors.push(`shots[${idx}] が不正なオブジェクトです。`);
        return;
      }

      if (
        typeof shot.atMs !== 'number' ||
        !Number.isFinite(shot.atMs) ||
        !Number.isInteger(shot.atMs) ||
        shot.atMs < 0
      ) {
        errors.push(`shots[${idx}].atMs は0以上の整数である必要があります: ${String(shot.atMs)}`);
      } else {
        if (shot.atMs < prevAt) {
          errors.push(
            `shots[${idx}].atMs (${shot.atMs}) が前の発射時刻 (${prevAt}) より前になっています。`
          );
        }
        if (shot.atMs > maxShotAt) {
          errors.push(
            `shots[${idx}].atMs (${shot.atMs}) が終演前の余韻確保上限 (${maxShotAt}ms) を超えています。`
          );
        }
        prevAt = shot.atMs;
      }

      if (!ALLOWED_TYPES.includes(shot.type)) {
        errors.push(`shots[${idx}].type は未対応の玉種です: ${String(shot.type)}`);
      }

      if (!ALLOWED_GO.includes(shot.go)) {
        errors.push(`shots[${idx}].go は未対応の号数です: ${String(shot.go)}`);
      }

      if (!ALLOWED_PALETTES.includes(shot.palette)) {
        errors.push(`shots[${idx}].palette は未対応の配色です: ${String(shot.palette)}`);
      }

      if (!ALLOWED_LANES.includes(shot.lane)) {
        errors.push(`shots[${idx}].lane は未対応の配置です: ${String(shot.lane)}`);
      }
    });
  }

  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      fallbackPlan: createSafeFallbackPlan(),
    };
  }

  return {
    ok: true,
    errors: [],
    plan: {
      schemaVersion: SCHEMA_VERSION,
      durationMs: plan.durationMs,
      shots: plan.shots.map((s) => {
        const out = {
          atMs: s.atMs,
          type: s.type,
          go: s.go,
          palette: s.palette,
          lane: s.lane,
        };
        if (s.mangeStyle) out.mangeStyle = s.mangeStyle;
        return out;
      }),
    },
  };
}
