/**
 * 季節ごとの動く環境エフェクト（Canvas軽量パーティクル）
 * - title: 夜空の星屑＋遠くで上がる小さな花火
 * - scene-spring: 舞い散る桜の花びら
 * - scene-market / scene-factory: 穏やかな光の粒
 * - scene-test: 川辺の蛍と星屑
 * - scene-summer: 真夏の陽射し・光の粒
 * - scene-eve: お祭り提灯の温かな光のゆらぎ
 */
export function createAtmosphereRenderer(canvas) {
  if (!canvas) return { setMode() {}, stop() {} };
  const ctx = canvas.getContext('2d');
  if (!ctx) return { setMode() {}, stop() {} };

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  let mode = 'none';
  let rafId = 0;
  let particles = [];
  let miniBursts = [];
  let width = 0;
  let height = 0;
  let lastFrame = 0;
  let nextTitleBurstAt = 0;

  function resize() {
    const mobile = window.innerWidth <= 768;
    const dpr = mobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seedParticles() {
    particles = [];
    miniBursts = [];
    const baseCount =
      mode === 'scene-spring'
        ? 28
        : mode === 'scene-test'
          ? 24
          : mode === 'scene-eve'
            ? 26
            : mode === 'title'
              ? 34
              : 18;
    const count = window.innerWidth <= 768 ? Math.max(10, Math.round(baseCount * 0.5)) : baseCount;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * (width || 1000),
        y: Math.random() * (height || 640),
        vx: (Math.random() - 0.5) * 0.6,
        vy: 0.25 + Math.random() * 0.7,
        r: 2 + Math.random() * 3.5,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.04,
      });
    }
  }

  function spawnMiniFirework() {
    const cx = width * (0.14 + Math.random() * 0.72);
    const cy = height * (0.12 + Math.random() * 0.34);
    const palette = ['#ffe29a', '#ff9eb5', '#9ee8ff', '#a8f0c6', '#ffd27d'];
    const color = palette[Math.floor(Math.random() * palette.length)];
    const sparks = [];
    const n = 22;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.14;
      const sp = 0.8 + Math.random() * 1.4;
      sparks.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, alpha: 1 });
    }
    miniBursts.push({ color, sparks });
  }

  function frame(now) {
    if (mode === 'none' || document.hidden) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(frame);
    const minInterval = window.innerWidth <= 768 ? 33 : 24;
    if (now - lastFrame < minInterval) return;
    lastFrame = now;

    ctx.clearRect(0, 0, width, height);

    if (mode === 'title') {
      // Twinkling stars
      for (const p of particles) {
        p.phase += 0.03;
        const a = 0.22 + 0.52 * (0.5 + 0.5 * Math.sin(p.phase));
        ctx.fillStyle = `rgba(255, 245, 214, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y * 0.68, p.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      // Distant mini fireworks
      if (now > nextTitleBurstAt) {
        spawnMiniFirework();
        nextTitleBurstAt = now + 2200 + Math.random() * 2400;
      }
      for (let i = miniBursts.length - 1; i >= 0; i--) {
        const b = miniBursts[i];
        let alive = false;
        ctx.fillStyle = b.color;
        for (const s of b.sparks) {
          s.x += s.vx;
          s.y += s.vy;
          s.vy += 0.018;
          s.vx *= 0.985;
          s.vy *= 0.985;
          s.alpha -= 0.014;
          if (s.alpha > 0.02) {
            alive = true;
            ctx.globalAlpha = s.alpha;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 1.7, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
        if (!alive) miniBursts.splice(i, 1);
      }
      return;
    }

    if (mode === 'scene-spring') {
      // Drifting sakura petals
      for (const p of particles) {
        p.phase += 0.028;
        p.rot += p.vrot;
        p.x += 0.55 + Math.sin(p.phase) * 0.55;
        p.y += p.vy * 0.95;
        if (p.y > height + 16) { p.y = -12; p.x = Math.random() * width; }
        if (p.x > width + 16) p.x = -12;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(255, 206, 222, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.4, p.r * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    if (mode === 'scene-test') {
      // Glowing fireflies
      for (const p of particles) {
        p.phase += 0.04;
        p.x += Math.sin(p.phase * 0.7) * 0.45;
        p.y -= 0.18 + Math.cos(p.phase) * 0.22;
        if (p.y < -10) p.y = height + 10;
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;
        const glow = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(p.phase));
        const grad = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r * 3.2);
        grad.addColorStop(0, `rgba(218, 255, 160, ${glow.toFixed(2)})`);
        grad.addColorStop(1, 'rgba(218, 255, 160, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // scene-eve / scene-market / scene-factory / scene-summer: warm floating light orbs
    const color =
      mode === 'scene-eve'
        ? '255, 198, 120'
        : mode === 'scene-summer'
          ? '255, 240, 185'
          : '255, 232, 186';
    for (const p of particles) {
      p.phase += 0.025;
      p.x += Math.sin(p.phase) * 0.28;
      p.y -= 0.22 + (p.r * 0.05);
      if (p.y < -20) { p.y = height + 16; p.x = Math.random() * width; }
      const a = (mode === 'scene-eve' ? 0.34 : 0.22) * (0.55 + 0.45 * Math.sin(p.phase));
      const grad = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r * 2.8);
      grad.addColorStop(0, `rgba(${color}, ${a.toFixed(2)})`);
      grad.addColorStop(1, `rgba(${color}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (mode !== 'none' && !rafId) {
      rafId = requestAnimationFrame(frame);
    }
  });

  return {
    setMode(nextMode) {
      mode = reduced ? 'none' : nextMode || 'none';
      if (mode === 'none') {
        cancelAnimationFrame(rafId);
        rafId = 0;
        ctx.clearRect(0, 0, width, height);
        return;
      }
      resize();
      seedParticles();
      if (!rafId && !document.hidden) rafId = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(rafId);
      rafId = 0;
    },
  };
}
