import test from 'node:test';
import assert from 'node:assert/strict';
import { BRIDGE_ANCHOR, injectBridgeIntoHtml } from '../scripts/build.mjs';

const sampleInfo = {
  repository: 'raclie/tsukiwatari-hanabi',
  sourcePath: 'works/hanabi/index.html',
  commitSha: '872853ec2dac41f2e2df6990207faff906f8075c',
  sourceSha256: '687b9a5e74c24a82ac2d037847aba04c8678051f42484ff1132763d322e07e1a',
  builtAt: '2026-12-06T00:00:00.000Z',
};

test('injectBridgeIntoHtml injects bridge and metadata cleanly on unique anchor', () => {
  const html = `<!doctype html><html><head><title>T</title></head><body><script>(()=>{\n${BRIDGE_ANCHOR}\n</script></body></html>`;
  const out = injectBridgeIntoHtml(html, 'console.log("bridge");', sampleInfo);
  assert.match(out, /hanabi-upstream/);
  assert.match(out, /console\.log\("bridge"\);/);
  assert.match(out, /872853ec2dac41f2e2df6990207faff906f8075c/);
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
