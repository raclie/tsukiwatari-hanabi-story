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
  // 物語に埋め込むとき、本編の操作UI（設定ボタン等）は接続コードが動く前から隠しておく。
  // 接続コードは本編スクリプトの末尾で動くため、それまでの一瞬だけ見えてしまうのを防ぐ。
  const embedGuard =
    '<script>if(/[?&](minigame|titlebg)(=|&|$)/.test(location.search))document.documentElement.classList.add("story-embed")</script>' +
    '<style>.story-embed #ui,.story-embed #setBtn,.story-embed #setPanel,.story-embed #capBar,.story-embed #sceneTitle,.story-embed #cards,.story-embed #startOverlay,.story-embed #dbg,.story-embed #programmeDoor,.story-embed #programmePanel,.story-embed #billPreview,.story-embed #openingChoices{display:none!important}</style>';
  return withBridge.slice(0, headIdx) + '  ' + metaTag + '\n  ' + embedGuard + '\n' + withBridge.slice(headIdx);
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

export async function readUpstreamSource({ localRepoPath, repository, commitSha, sourcePath, quiet = false }) {
  if (localRepoPath && fs.existsSync(localRepoPath)) {
    try {
      return readUpstreamFromGit({ localRepoPath, commitSha, sourcePath });
    } catch {
      if (!quiet) {
        console.log(`[build] ローカル参照元に指定コミットがないため GitHub から取得します (${commitSha.slice(0, 7)})`);
      }
    }
  }
  const rawUrl = `https://raw.githubusercontent.com/${repository}/${commitSha}/${sourcePath}`;
  if (!quiet) console.log(`[build] GitHub から上流原本を取得します: ${rawUrl}`);
  const res = await fetch(rawUrl);
  if (!res.ok) {
    throw new Error(
      `[build] GitHubからの取得に失敗しました (${res.status} ${res.statusText}): ${rawUrl}\n` +
      `  ローカルに上流リポジトリがある場合は環境変数 HANABI_LOCAL_REPO または .hanabi-local.json でパスを指定してください。`
    );
  }
  return Buffer.from(await res.arrayBuffer());
}

/**
 * 鑑賞モードの番組表が開く見本映像（works/hanabi/samples/）を、固定コミットの player.json に
 * 載っているサイズ・SHA-256 と照合しながら dist/watch/samples/ へ複製する。
 */
export async function copyUpstreamSamples({ localRepoPath, repository, commitSha, playerDir, outDir }) {
  const manifestBuf = await readUpstreamSource({
    localRepoPath,
    repository,
    commitSha,
    sourcePath: 'player.json',
    quiet: true,
  });
  const files = JSON.parse(manifestBuf.toString('utf8')).files || {};
  const prefix = `${playerDir}/samples/`;
  const entries = Object.entries(files).filter(([name]) => name.startsWith(prefix));
  let bytes = 0;
  const queue = entries.slice();
  async function worker() {
    for (;;) {
      const next = queue.shift();
      if (!next) return;
      const [name, meta] = next;
      const rel = name.slice(playerDir.length + 1);
      if (rel.split('/').some((part) => part === '..' || part === '')) {
        throw new Error(`[build] 見本映像のパスが不正です: ${name}`);
      }
      const buf = await readUpstreamSource({ localRepoPath, repository, commitSha, sourcePath: name, quiet: true });
      if (buf.length !== meta.bytes || sha256Hex(buf) !== meta.sha256) {
        throw new Error(`[build] 見本映像が player.json と一致しません: ${name}`);
      }
      const dest = path.join(outDir, 'watch', rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
      bytes += buf.length;
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  return { count: entries.length, bytes };
}

const TEXT_EXTS = new Set(['.html', '.js', '.mjs', '.css']);
const REF_PATTERN =
  /(['"(])(\.{1,2}\/[A-Za-z0-9_.\/-]+\.(?:m?js|css|html|png|jpe?g|webp|svg))(\?[^'")\s]*)?(?=['")])/g;

/**
 * 配信側は .js / .css / 画像を長期キャッシュするため、dist 内の相対参照すべてに
 * 参照先の内容ハッシュ（?v=…）を付ける。手書きの ?v= は上書きされ、付け忘れや
 * 同じモジュールの二重読み込み（版あり・版なしの混在）が起きない。
 * 上流の花火プレイヤー（watch/ と player/）の中身は書き換えない。
 */
export function applyCacheBusting(outDirInput) {
  const outDir = path.resolve(outDirInput);
  const root = outDir;
  const isUpstream = (file) => {
    const rel = path.relative(outDir, file).split(path.sep)[0];
    return rel === 'watch' || rel === 'player';
  };
  const finalContent = new Map();
  const versions = new Map();
  const visiting = new Set();

  function versionOf(file) {
    if (versions.has(file)) return versions.get(file);
    let buf;
    if (TEXT_EXTS.has(path.extname(file)) && !isUpstream(file) && !visiting.has(file)) {
      buf = Buffer.from(rewrite(file), 'utf8');
    } else {
      buf = fs.readFileSync(file);
    }
    const v = sha256Hex(buf).slice(0, 10);
    if (!visiting.has(file)) versions.set(file, v);
    return v;
  }

  function rewrite(file) {
    if (finalContent.has(file)) return finalContent.get(file);
    visiting.add(file);
    const dir = path.dirname(file);
    const text = fs.readFileSync(file, 'utf8').replace(REF_PATTERN, (match, open, ref, query = '') => {
      const target = path.resolve(dir, ref);
      if (!target.startsWith(outDir + path.sep) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
        return match;
      }
      const params = query
        .replace(/^\?/, '')
        .split('&')
        .filter((kv) => kv && !/^v=/.test(kv));
      params.push(`v=${versionOf(target)}`);
      return `${open}${ref}?${params.join('&')}`;
    });
    visiting.delete(file);
    const withTemplates = rewriteTemplates(file, text);
    finalContent.set(file, withTemplates);
    return withTemplates;
  }

  // `./assets/portraits/${id}.png` のように実行時に組み立てるパスは個別に追えないので、
  // そのフォルダ全体の内容ハッシュを付ける（どれか1枚でも差し替われば版が変わる）。
  const dirVersions = new Map();
  const dirVersionOf = (dir) => {
    if (dirVersions.has(dir)) return dirVersions.get(dir);
    const parts = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => e.name)
      .sort()
      .map((name) => `${name}:${sha256Hex(fs.readFileSync(path.join(dir, name)))}`);
    const v = sha256Hex(Buffer.from(parts.join('\n'))).slice(0, 10);
    dirVersions.set(dir, v);
    return v;
  };
  const TEMPLATE_REF = /(`)(\.\/[A-Za-z0-9_.\/-]+\/)(\$\{[^}`]+\}\.(?:png|jpe?g|webp|svg))(?:\?v=[0-9a-f]+)?(?=`)/g;
  const rewriteTemplates = (file, text) =>
    text.replace(TEMPLATE_REF, (match, open, dirRef, rest) => {
      const dir = path.resolve(path.dirname(file), dirRef);
      if (!dir.startsWith(root + path.sep) || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return match;
      return `${open}${dirRef}${rest}?v=${dirVersionOf(dir)}`;
    });

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (TEXT_EXTS.has(path.extname(full)) && !isUpstream(full)) rewrite(full);
    }
  };
  walk(outDir);
  for (const [file, text] of finalContent) fs.writeFileSync(file, text, 'utf8');
  return finalContent.size;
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
  // 軽量版のハッシュ確認は、固定コミットをそのまま使う限り必ず行う。
  // 別のコミットを指定したときだけ、明示された値（なければ未検証）を使い、その旨を知らせる。
  let classicExpectedSha256 = lock.classicExpectedSha256;
  if (options.classicExpectedSha256 !== undefined) {
    classicExpectedSha256 = options.classicExpectedSha256;
  } else if (commitSha !== lock.commitSha) {
    classicExpectedSha256 = undefined;
    console.warn(`[build] 固定コミット以外（${commitSha.slice(0, 7)}）のため、軽量版 classic.html のハッシュは照合しません。`);
  }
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

  // 4. Sample clips the unmodified watch player opens from its programme sheet
  const skipSamples = options.skipSamples ?? process.env.HANABI_SKIP_SAMPLES === '1';
  let samples = null;
  if (!skipSamples) {
    samples = await copyUpstreamSamples({
      localRepoPath,
      repository,
      commitSha,
      playerDir: path.posix.dirname(sourcePath),
      outDir,
    });
    console.log(`[build] 見本映像 ${samples.count} 件（${(samples.bytes / 1e6).toFixed(1)} MB）を検証して複製しました`);
  }

  // 5. Content-hash every relative reference so long-lived caches never serve a stale mix
  applyCacheBusting(outDir);

  // 6. Build manifest (provenance only, zero credentials)
  const manifest = {
    ...buildInfo,
    samples: samples ? { count: samples.count, bytes: samples.bytes } : null,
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
