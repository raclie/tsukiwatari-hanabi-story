import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');

export const BRIDGE_ANCHOR = 'requestAnimationFrame(loop);\n})();';
// 軽量版（classic.html）の起動スクリプト末尾。本編と同じく一意であることを確かめてから接続する。
export const CLASSIC_BRIDGE_ANCHOR = 'resize();\n})();';

export function sha256Hex(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function injectBridgeIntoHtml(sourceHtml, bridgeCode, buildInfo, anchor = BRIDGE_ANCHOR) {
  const normalized = sourceHtml.replace(/\r\n/g, '\n');
  const parts = normalized.split(anchor);
  const matchCount = parts.length - 1;

  if (matchCount === 0) {
    throw new Error(
      `[build] 本編HTMLに接続箇所が見つかりませんでした (期待: "${anchor.replace(/\n/g, '\\n')}")。` +
      '本編の起動構造が変更された可能性があります。原本を書き換えたり旧版へフォールバックせず中断しました。'
    );
  }
  if (matchCount > 1) {
    throw new Error(
      `[build] 本編HTMLに接続箇所が複数見つかりました (検出数: ${matchCount})。` +
      '一意に接続できないためビルドを中断しました。'
    );
  }

  const infoJson = JSON.stringify(buildInfo);
  const injectedBlock = [
    '',
    '/* === HANABI MINIGAME PLAYER BRIDGE (GENERATED ARTIFACT ONLY) === */',
    `const __HANABI_UPSTREAM_INFO__ = ${infoJson};`,
    bridgeCode.trim(),
    '/* === END HANABI MINIGAME PLAYER BRIDGE === */',
    anchor,
  ].join('\n');

  const withBridge = parts[0] + injectedBlock + parts[1];

  // Add non-intrusive metadata tag in <head> for easy inspection
  const metaTag = `<meta name="hanabi-upstream" content="${buildInfo.repository}@${buildInfo.commitSha} sha256=${buildInfo.sourceSha256}">`;
  const headIdx = withBridge.indexOf('</head>');
  if (headIdx === -1) {
    throw new Error('[build] 本編HTMLに </head> が見つかりませんでした。');
  }
  return withBridge.slice(0, headIdx) + '  ' + metaTag + '\n' + withBridge.slice(headIdx);
}

export function readUpstreamFromGit({ localRepoPath, commitSha, sourcePath }) {
  if (!fs.existsSync(localRepoPath)) {
    throw new Error(
      `[build] 参照元Gitリポジトリが見つかりません: ${localRepoPath}`
    );
  }
  try {
    // Verify commit object exists
    execFileSync('git', ['-C', localRepoPath, 'cat-file', '-e', `${commitSha}^{commit}`], {
      stdio: 'pipe',
    });
  } catch {
    throw new Error(
      `[build] 指定コミットが見つかりません: ${commitSha} (repo: ${localRepoPath})`
    );
  }

  let rawBuffer;
  try {
    rawBuffer = execFileSync(
      'git',
      ['-C', localRepoPath, 'show', `${commitSha}:${sourcePath}`],
      { maxBuffer: 64 * 1024 * 1024 }
    );
  } catch {
    throw new Error(
      `[build] 指定コミット内にファイルが見つかりません: ${commitSha}:${sourcePath}`
    );
  }
  return rawBuffer;
}

const SKIP_WEB_DIRS = new Set(['audio']);
const SKIP_WEB_FILES = new Set(['title-scenery.jpg', 'summer-day.jpg']);

function copyDirRecursive(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_WEB_DIRS.has(entry.name)) continue;
    if (entry.isFile() && SKIP_WEB_FILES.has(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export function resolveLocalRepoPath(options = {}, lock = {}) {
  if (options.localRepoPath) return options.localRepoPath;
  if (process.env.HANABI_LOCAL_REPO) return process.env.HANABI_LOCAL_REPO;
  const localConfigPath = path.join(ROOT_DIR, '.hanabi-local.json');
  if (fs.existsSync(localConfigPath)) {
    try {
      const localCfg = JSON.parse(fs.readFileSync(localConfigPath, 'utf8'));
      if (localCfg?.localRepoPath) return localCfg.localRepoPath;
    } catch {
      // ignore invalid optional local override
    }
  }
  return lock.localRepoPath || null;
}

export async function readUpstreamSource({ localRepoPath, repository, commitSha, sourcePath }) {
  if (localRepoPath && fs.existsSync(localRepoPath)) {
    try {
      return readUpstreamFromGit({ localRepoPath, commitSha, sourcePath });
    } catch {
      console.log(`[build] ローカル参照元に指定コミットがないため GitHub から取得します (${commitSha.slice(0, 7)})`);
    }
  }
  const rawUrl = `https://raw.githubusercontent.com/${repository}/${commitSha}/${sourcePath}`;
  console.log(`[build] GitHub から上流原本を取得します: ${rawUrl}`);
  const res = await fetch(rawUrl);
  if (!res.ok) {
    throw new Error(
      `[build] GitHubからの取得に失敗しました (${res.status} ${res.statusText}): ${rawUrl}\n` +
      `  ローカルに上流リポジトリがある場合は環境変数 HANABI_LOCAL_REPO または .hanabi-local.json でパスを指定してください。`
    );
  }
  return Buffer.from(await res.arrayBuffer());
}

export async function runBuild(options = {}) {
  const lockPath = options.lockPath || path.join(ROOT_DIR, 'upstream.lock.json');
  const outDir = options.outDir || path.join(ROOT_DIR, 'dist');
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));

  const commitSha = options.commitSha || lock.commitSha;
  const expectedSha256 =
    options.expectedSha256 !== undefined ? options.expectedSha256 : lock.expectedSha256;
  const localRepoPath = resolveLocalRepoPath(options, lock);
  const sourcePath = options.sourcePath || lock.sourcePath;
  const repository = lock.repository;

  const rawSourceBuffer = await readUpstreamSource({
    localRepoPath,
    repository,
    commitSha,
    sourcePath,
  });
  const actualSha256 = sha256Hex(rawSourceBuffer);

  if (expectedSha256 && actualSha256 !== expectedSha256) {
    throw new Error(
      `[build] 原本SHA-256が一致しません。\n` +
      `  expected: ${expectedSha256}\n` +
      `  actual:   ${actualSha256}\n` +
      `  commit:   ${commitSha}`
    );
  }

  // 軽量版（WebGL2 が使えないとき本編が同じフォルダへ切り替える先）も同じコミットから取得・検証する
  const classicSourcePath = options.classicSourcePath || lock.classicSourcePath;
  if (!classicSourcePath) {
    throw new Error('[build] upstream.lock.json に classicSourcePath がありません。');
  }
  const classicExpectedSha256 =
    options.expectedSha256 !== undefined ? options.classicExpectedSha256 : lock.classicExpectedSha256;
  const rawClassicBuffer = await readUpstreamSource({
    localRepoPath,
    repository,
    commitSha,
    sourcePath: classicSourcePath,
  });
  const classicSha256 = sha256Hex(rawClassicBuffer);
  if (classicExpectedSha256 && classicSha256 !== classicExpectedSha256) {
    throw new Error(
      `[build] 軽量版の原本SHA-256が一致しません。\n` +
      `  expected: ${classicExpectedSha256}\n` +
      `  actual:   ${classicSha256}\n` +
      `  commit:   ${commitSha}`
    );
  }

  const bridgePath = path.join(ROOT_DIR, 'src', 'adapter', 'player-bridge.js');
  const bridgeCode = fs.readFileSync(bridgePath, 'utf8');

  const buildInfo = {
    repository,
    sourcePath,
    commitSha,
    sourceSha256: actualSha256,
    classicSourcePath,
    classicSourceSha256: classicSha256,
    builtAt: new Date().toISOString(),
  };

  const playerHtml = injectBridgeIntoHtml(
    rawSourceBuffer.toString('utf8'),
    bridgeCode,
    buildInfo
  );

  const classicBridgeCode = fs.readFileSync(
    path.join(ROOT_DIR, 'src', 'adapter', 'classic-bridge.js'),
    'utf8'
  );
  const playerClassicHtml = injectBridgeIntoHtml(
    rawClassicBuffer.toString('utf8'),
    classicBridgeCode,
    buildInfo,
    CLASSIC_BRIDGE_ANCHOR
  );

  // Prepare output directories
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'watch'), { recursive: true });
  fs.mkdirSync(path.join(outDir, 'player'), { recursive: true });

  // 1. Appreciation mode: 100% unmodified raw bytes of upstream works/hanabi/index.html
  fs.writeFileSync(path.join(outDir, 'watch', 'index.html'), rawSourceBuffer);
  //    + its WebGL2-less fallback target, also unmodified
  fs.writeFileSync(path.join(outDir, 'watch', 'classic.html'), rawClassicBuffer);

  // 2. Minigame player: upstream + dedicated player-bridge.js
  fs.writeFileSync(path.join(outDir, 'player', 'index.html'), playerHtml, 'utf8');
  //    + 2D fallback speaking the same bridge protocol, so the story still plays without WebGL2
  fs.writeFileSync(path.join(outDir, 'player', 'classic.html'), playerClassicHtml, 'utf8');

  // 3. Minigame frontend & pure core modules
  copyDirRecursive(path.join(ROOT_DIR, 'src', 'web'), outDir);
  copyDirRecursive(path.join(ROOT_DIR, 'src', 'core'), path.join(outDir, 'core'));

  // 4. Build manifest (provenance only, zero credentials)
  const manifest = {
    ...buildInfo,
    watchSha256: sha256Hex(fs.readFileSync(path.join(outDir, 'watch', 'index.html'))),
    playerSha256: sha256Hex(fs.readFileSync(path.join(outDir, 'player', 'index.html'))),
    watchClassicSha256: sha256Hex(fs.readFileSync(path.join(outDir, 'watch', 'classic.html'))),
    playerClassicSha256: sha256Hex(fs.readFileSync(path.join(outDir, 'player', 'classic.html'))),
  };
  fs.writeFileSync(
    path.join(outDir, 'build-manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8'
  );

  return manifest;
}

// CLI execution
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--commit' && args[i + 1]) opts.commitSha = args[++i];
    else if (args[i] === '--expected-sha256' && args[i + 1]) opts.expectedSha256 = args[++i];
    else if (args[i] === '--allow-any-sha') opts.expectedSha256 = null;
    else if (args[i] === '--out' && args[i + 1]) opts.outDir = path.resolve(args[++i]);
    else if (args[i] === '--lock' && args[i + 1]) opts.lockPath = path.resolve(args[++i]);
    else if (args[i] === '--local-repo' && args[i + 1]) opts.localRepoPath = path.resolve(args[++i]);
  }
  try {
    const manifest = await runBuild(opts);
    console.log('[build] 完了:', JSON.stringify(manifest, null, 2));
  } catch (err) {
    console.error(err.message || err);
    process.exit(1);
  }
}
