import test from 'node:test';
import assert from 'node:assert/strict';
import { en, id, translate } from '../src/lib/i18n';
import { zh } from '../src/lib/zh';
import { detectLang, formatMoney } from '../src/lib/money';
import { THEMES, THEME_IDS, migrateTheme, themeOf } from '../src/lib/themes';

test('every language has every key', () => {
  const keys = Object.keys(en).sort();
  assert.deepEqual(Object.keys(id).sort(), keys);
  assert.deepEqual(Object.keys(zh).sort(), keys);
  for (const k of keys) assert.ok(zh[k as keyof typeof zh].length > 0, k);
});
test('placeholders match across languages', () => {
  const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const k of Object.keys(en) as (keyof typeof en)[]) { assert.equal(ph(id[k]), ph(en[k]), 'id ' + k); assert.equal(ph(zh[k]), ph(en[k]), 'zh ' + k); }
});
test('detectLang and zh money', () => {
  assert.equal(detectLang('id-ID'), 'id'); assert.equal(detectLang('zh-CN'), 'zh'); assert.equal(detectLang('fr'), 'en'); assert.equal(detectLang(''), 'en');
  assert.equal(formatMoney(15250000, 'zh'), formatMoney(15250000, 'id'));
  assert.match(formatMoney(15250000, 'zh'), /Rp/);
});
test('themes: default penguin, overrides apply per language', () => {
  assert.equal(themeOf(undefined).id, 'penguin'); assert.equal(themeOf('nope').id, 'penguin');
  assert.equal(translate('zh', 'home.tip', undefined, THEMES.duck.copy.zh['home.tip']), '小鸭小贴士');
  for (const th of Object.values(THEMES)) for (const l of ['en', 'id', 'zh'] as const) if (th.id !== 'penguin') assert.ok(Object.keys(th.copy[l]).length === Object.keys(th.copy.en).length, th.id + l);
});
test('Basic splits into Light / Dark; the old saved \'basic\' migrates to basic-light', () => {
  assert.deepEqual(THEME_IDS, ['basic-light', 'basic-dark', 'penguin', 'duck']);
  assert.equal(migrateTheme('basic'), 'basic-light'); assert.equal(themeOf('basic').id, 'basic-light'); assert.equal(migrateTheme('nope'), undefined); assert.equal(migrateTheme('duck'), 'duck');
  assert.deepEqual([THEMES['basic-light'].scheme, THEMES['basic-dark'].scheme, THEMES['basic-dark'].metaColor, THEMES['basic-light'].mascot], ['light', 'dark', '#0B0D10', 'none']);
  for (const k of ['theme.basic-light', 'theme.basic-dark', 'theme.basic-dark.d'] as const) for (const l of [en, id, zh]) assert.ok(l[k]);
});
