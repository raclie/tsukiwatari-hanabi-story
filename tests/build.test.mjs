import test from 'node:test';
import assert from 'node:assert/strict';
import { BRIDGE_ANCHOR, injectBridgeIntoHtml } from '../scripts/build.mjs';

const sampleInfo = {
  repository: 'fuma85/Hanabi',
  sourcePath: 'works/hanabi/index.html',
  commitSha: '64a854394813e5f5dc1d59fd589bbe62392f7de1',
  sourceSha256: 'd39f86385f0f19974efb5cd9c5d85b9fbaa057fe802f796e94311a98538c0b56',
  builtAt: '2026-11-27T00:00:00.000Z',
};

test('injectBridgeIntoHtml injects bridge and metadata cleanly on unique anchor', () => {
  const html = `<!doctype html><html><head><title>T</title></head><body><script>(()=>{\n${BRIDGE_ANCHOR}\n</script></body></html>`;
  const out = injectBridgeIntoHtml(html, 'console.log("bridge");', sampleInfo);
  assert.match(out, /hanabi-upstream/);
  assert.match(out, /console\.log\("bridge"\);/);
  assert.match(out, /64a854394813e5f5dc1d59fd589bbe62392f7de1/);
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
