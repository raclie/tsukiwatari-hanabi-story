import test from 'node:test';
import assert from 'node:assert/strict';
import { BRIDGE_ANCHOR, injectBridgeIntoHtml } from '../scripts/build.mjs';

const sampleInfo = {
  repository: 'raclie/tsukiwatari-hanabi',
  sourcePath: 'works/hanabi/index.html',
  commitSha: '90086ccb247f6837de67fab7a57b26c860244a99',
  sourceSha256: '71a9aaa2d1d51fbb79df21ea6f5bdb17eb89cd2391af6bc3a119fc909d5a96d3',
  builtAt: '2026-12-06T00:00:00.000Z',
};

test('injectBridgeIntoHtml injects bridge and metadata cleanly on unique anchor', () => {
  const html = `<!doctype html><html><head><title>T</title></head><body><script>(()=>{\n${BRIDGE_ANCHOR}\n</script></body></html>`;
  const out = injectBridgeIntoHtml(html, 'console.log("bridge");', sampleInfo);
  assert.match(out, /hanabi-upstream/);
  assert.match(out, /console\.log\("bridge"\);/);
  assert.match(out, /90086ccb247f6837de67fab7a57b26c860244a99/);
});

test('injectBridgeIntoHtml throws descriptive error when anchor is missing', () => {
  const html = `<!doctype html><html><head></head><body><script>boot();</script></body></html>`;
  assert.throws(
    () => injectBridgeIntoHtml(html, 'console.log("bridge");', sampleInfo),
    /接続箇所が見つかりませんでした/
  );
});

test('injectBridgeIntoHtml throws descriptive error when anchor appears multiple times', () => {
  const html = `<!doctype html><html><head></head><body><script>${BRIDGE_ANCHOR}\n${BRIDGE_ANCHOR}</script></body></html>`;
  assert.throws(
    () => injectBridgeIntoHtml(html, 'console.log("bridge");', sampleInfo),
    /接続箇所が複数見つかりました/
  );
});

test('injectBridgeIntoHtml connects the lightweight classic player on its own anchor', async () => {
  const { CLASSIC_BRIDGE_ANCHOR } = await import('../scripts/build.mjs');
  const html = `<!doctype html><html><head></head><body><script>(() => {\n  ${CLASSIC_BRIDGE_ANCHOR}\n</script></body></html>`;
  const out = injectBridgeIntoHtml(html, 'console.log("classic-bridge");', sampleInfo, CLASSIC_BRIDGE_ANCHOR);
  assert.match(out, /console\.log\("classic-bridge"\);\n[^\n]*\n\s*resize\(\);\n\}\)\(\);/);
  assert.throws(
    () => injectBridgeIntoHtml(html, 'x', sampleInfo),
    /接続箇所が見つかりませんでした/
  );
});

test('upstream.lock.json pins the classic fallback the engine redirects to without WebGL2', async () => {
  const fs = await import('node:fs');
  const lock = JSON.parse(fs.readFileSync(new URL('../upstream.lock.json', import.meta.url), 'utf8'));
  assert.equal(lock.classicSourcePath, 'works/hanabi/classic.html');
  assert.match(lock.classicExpectedSha256, /^[0-9a-f]{64}$/);
});

test('runBuild ships classic.html beside both players (needs HANABI_LOCAL_REPO)', { skip: !process.env.HANABI_LOCAL_REPO }, async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { runBuild, sha256Hex } = await import('../scripts/build.mjs');
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hanabi-build-'));
  try {
    const manifest = await runBuild({ outDir });
    const watchClassic = fs.readFileSync(path.join(outDir, 'watch', 'classic.html'));
    assert.equal(sha256Hex(watchClassic), manifest.classicSourceSha256);
    const playerClassic = fs.readFileSync(path.join(outDir, 'player', 'classic.html'), 'utf8');
    assert.match(playerClassic, /initHanabiClassicBridge/);
    // sample clips the watch player's programme sheet opens
    assert.ok(manifest.samples.count > 0);
    assert.ok(fs.existsSync(path.join(outDir, 'watch', 'samples', 'green-kiku.html')));
    // every module import in the shipped app carries a content version
    const app = fs.readFileSync(path.join(outDir, 'app.js'), 'utf8');
    const imports = [...app.matchAll(/from '(\.[^']+)'/g)].map((m) => m[1]);
    assert.ok(imports.length > 5);
    for (const spec of imports) assert.match(spec, /\?v=[0-9a-f]{10}$/, spec);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test('applyCacheBusting versions every relative reference by content and leaves upstream players untouched', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { applyCacheBusting } = await import('../scripts/build.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hanabi-bust-'));
  try {
    fs.mkdirSync(path.join(dir, 'core'));
    fs.mkdirSync(path.join(dir, 'player'));
    fs.mkdirSync(path.join(dir, 'assets'));
    fs.writeFileSync(path.join(dir, 'assets', 'a.png'), 'png-bytes');
    fs.writeFileSync(path.join(dir, 'core', 'leaf.mjs'), 'export const n = 1;\n');
    fs.writeFileSync(path.join(dir, 'core', 'mid.mjs'), "import { n } from './leaf.mjs';\nexport const m = n;\n");
    fs.writeFileSync(
      path.join(dir, 'app.js'),
      "import { m } from './core/mid.mjs?v=handwritten';\nimport { n } from './core/leaf.mjs';\n" +
        "const P = './player/index.html?minigame=1&background=1970s';\nconst missing = './nope.js';\n" +
        "const img = (id) => `./assets/${id}.png`;\n"
    );
    fs.writeFileSync(path.join(dir, 'styles.css'), ".a{background:url('./assets/a.png')}\n");
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      '<link rel="stylesheet" href="./styles.css?v=old"><script type="module" src="./app.js"></script>'
    );
    const upstream = "const classic='./classic.html';\n";
    fs.writeFileSync(path.join(dir, 'player', 'index.html'), upstream);

    applyCacheBusting(dir);
    const app = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');
    const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    assert.match(app, /'\.\/core\/mid\.mjs\?v=[0-9a-f]{10}'/);
    assert.match(app, /'\.\/core\/leaf\.mjs\?v=[0-9a-f]{10}'/);
    assert.doesNotMatch(app, /handwritten/);
    assert.match(app, /'\.\/player\/index\.html\?minigame=1&background=1970s&v=[0-9a-f]{10}'/);
    assert.match(app, /'\.\/nope\.js'/);
    // paths assembled at runtime get the folder's content version
    assert.match(app, /`\.\/assets\/\$\{id\}\.png\?v=[0-9a-f]{10}`/);
    assert.match(fs.readFileSync(path.join(dir, 'styles.css'), 'utf8'), /a\.png\?v=[0-9a-f]{10}/);
    assert.match(html, /styles\.css\?v=[0-9a-f]{10}/);
    assert.equal(fs.readFileSync(path.join(dir, 'player', 'index.html'), 'utf8'), upstream);

    // a change deep in the import graph must change the entry point's version
    const before = html.match(/app\.js\?v=([0-9a-f]{10})/)[1];
    fs.writeFileSync(path.join(dir, 'core', 'leaf.mjs'), 'export const n = 2;\n');
    applyCacheBusting(dir + path.sep); // a trailing separator must not turn the rewrite into a no-op
    const after = fs.readFileSync(path.join(dir, 'index.html'), 'utf8').match(/app\.js\?v=([0-9a-f]{10})/)[1];
    assert.notEqual(before, after);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
