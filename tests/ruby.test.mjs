import test from 'node:test';
import assert from 'node:assert/strict';
import { EASY_KANJI, KEEP_RUBY, needsRuby } from '../src/web/kanji-grades.js';
import { applyRubyHtml } from '../src/web/ruby.js';

const plain = (html) => html.replace(/<ruby>([^<]*)<rt>([^<]*)<\/rt><\/ruby>/g, '$1[$2]');

test('the easy-kanji set is the grade 1-3 allocation (80 + 160 + 200 characters)', () => {
  assert.equal(EASY_KANJI.size, 440);
  for (const ch of '一花火町見上発秒祭') assert.ok(EASY_KANJI.has(ch), ch);
  for (const ch of '協賛極輪源渡') assert.ok(!EASY_KANJI.has(ch), ch);
});

test('words made only of grade 1-3 kanji carry no furigana', () => {
  assert.equal(plain(applyRubyHtml('花火大会を開会する')), '花火大会を開会する');
  assert.equal(plain(applyRubyHtml('120人、第1話、12発')), '120人、第1話、12発');
  assert.equal(plain(applyRubyHtml('大会当日の本番')), '大会当日の本番');
});

test('a word with any grade 4+ (or unlisted) kanji is annotated as a whole', () => {
  assert.equal(plain(applyRubyHtml('商店街')), '商店街[しょうてんがい]');
  assert.equal(plain(applyRubyHtml('見極めて')), '見極[みきわ]めて');
  assert.equal(plain(applyRubyHtml('源さん')), '源[げん]さん');
});

test('fireworks terms and irregular readings keep furigana even with easy kanji', () => {
  assert.equal(plain(applyRubyHtml('大玉と8号玉')), '大玉[おおだま]と8号玉[ごうだま]');
  assert.equal(plain(applyRubyHtml('水上花火と土星')), '水上花火[すいじょうはなび]と土星[どせい]');
  assert.equal(plain(applyRubyHtml('今年の水面')), '今年[ことし]の水面[みなも]');
  assert.equal(plain(applyRubyHtml('100発')), '100発[ぱつ]');
  for (const entry of KEEP_RUBY) {
    const [base, reading] = entry.split('|');
    assert.ok(needsRuby(base, reading), entry);
    assert.ok(reading, entry);
  }
});
