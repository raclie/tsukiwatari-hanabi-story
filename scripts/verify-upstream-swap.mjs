import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR, resolveLocalRepoPath, runBuild } from './build.mjs';

// 公開リポジトリ raclie/tsukiwatari-hanabi に存在するコミットだけを使う
const PRIMARY_COMMIT = lockCommit();
const SECONDARY_COMMIT = '90086ccb247f6837de67fab7a57b26c860244a99';

function lockCommit() {
  return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'upstream.lock.json'), 'utf8')).commitSha;
}

const lock = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'upstream.lock.json'), 'utf8'));
const repo = resolveLocalRepoPath({}, lock);
if (!repo) {
  throw new Error('ローカルの上流リポジトリパスが設定されていません（HANABI_LOCAL_REPO または .hanabi-local.json を指定してください）。');
}

function gitStatusSnapshot() {
  return execFileSync('git', ['-C', repo, 'status', '--porcelain'], { encoding: 'utf8' });
}

const statusBefore = gitStatusSnapshot();

console.log(`1) 固定版 (${PRIMARY_COMMIT.slice(0, 8)}) でビルド...`);
const m1 = await runBuild({ commitSha: PRIMARY_COMMIT, expectedSha256: null, skipSamples: true, outDir: path.join(ROOT_DIR, 'dist-verify-v1') });

console.log(`2) 比較用旧版 (${SECONDARY_COMMIT.slice(0, 8)}) へ参照のみ差し替えてビルド...`);
const m2 = await runBuild({ commitSha: SECONDARY_COMMIT, expectedSha256: null, skipSamples: true, outDir: path.join(ROOT_DIR, 'dist-verify-v2') });

if (m1.sourceSha256 === m2.sourceSha256) {
  throw new Error('2つの版の原本SHA-256が同一のため更新検証になりません。');
}

if (m1.watchSha256 !== m1.sourceSha256 || m2.watchSha256 !== m2.sourceSha256) {
  throw new Error('鑑賞用HTMLが原本とバイト単位で一致していません。');
}

console.log(`3) 元の固定版 (${PRIMARY_COMMIT.slice(0, 8)}) へ戻して標準 dist/ を再ビルド...`);
const mRestored = await runBuild();

if (mRestored.sourceSha256 !== m1.sourceSha256) {
  throw new Error('元の版へ戻した再ビルドのSHA-256が一致しません。');
}

const statusAfter = gitStatusSnapshot();
if (statusBefore !== statusAfter) {
  throw new Error('参照元リポジトリの作業ツリーに変化が検出されました！');
}

// Clean temporary verify dirs
fs.rmSync(path.join(ROOT_DIR, 'dist-verify-v1'), { recursive: true, force: true });
fs.rmSync(path.join(ROOT_DIR, 'dist-verify-v2'), { recursive: true, force: true });

console.log('\n=== 本編差し替え・独立性検証 成功 ===');
console.log(JSON.stringify({
  primaryCommit: m1.commitSha,
  primarySourceSha256: m1.sourceSha256,
  secondaryCommit: m2.commitSha,
  secondarySourceSha256: m2.sourceSha256,
  restoredCommit: mRestored.commitSha,
  restoredWatchMatchesSource: mRestored.watchSha256 === mRestored.sourceSha256,
  upstreamWorkingTreeUnchanged: statusBefore === statusAfter,
}, null, 2));
