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
