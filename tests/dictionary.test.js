import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { field, languages, readTable, serialize, valid } from '../src/dictionary.js';

const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));

test('four sample dictionaries round-trip and can be extended', () => {
  const data = readTable(manifest.configSchema[field].default);
  assert.deepEqual(Object.keys(data), ['ru', 'de', 'fr', 'es']);
  assert.equal(data.ru.Bills, 'Счета');
  assert.equal(data.de.Bills, 'Rechnungen');
  assert.equal(languages.length, 34);
  assert.equal(new Set(languages).size, languages.length);
  for (const tag of languages) assert.ok(readTable(JSON.stringify({ [tag]: {} })));
  data.it = { Bills: 'Fatture' };
  data['pt-BR'] = { Bills: 'Contas' };
  assert.deepEqual(readTable(serialize(data)), data);
});

test('clearing one translation keeps other languages and removes empty rows', () => {
  const table = { en: { Bills: '' }, fr: { Bills: 'Factures', Receipts: '' }, de: {} };
  assert.deepEqual(readTable(serialize(table)), { fr: { Bills: 'Factures' } });
  assert.equal(serialize({ en: { Bills: '' } }), '{}');
});

test('reject invalid JSON, structures and duplicate locale variants', () => {
  for (const raw of [null, '{', '[]', 'null', '{"de":1}', '{"ru":[]}', '{"en_uk":{}}',
    '{"zh-TW":{},"zh-tw":{}}', '{"en":{"Bills":""}}', '{"fr":{"Bills":1}}']) {
    assert.throws(() => readTable(raw));
  }
});

test('names and translations must be safe single folder names', () => {
  assert.ok(valid('A'.repeat(128)));
  assert.ok(valid('Public services'));
  for (const value of [' Bills', 'Bills ', 'X/Y', 'X\\Y', 'a\nb', 'a\u202eb', 'A'.repeat(129)]) {
    assert.equal(valid(value), false);
    assert.throws(() => serialize({ ru: { [value]: 'X' } }), /invalid/);
    assert.throws(() => serialize({ ru: { X: value } }), /invalid/);
  }
});

test('enforce total pair and JSON length limits at their boundaries', () => {
  const de = Object.fromEntries(Array.from({ length: 256 }, (_, i) => [String(i), 'X']));
  assert.deepEqual(readTable(serialize({ de })), { de });
  assert.throws(() => serialize({ de, en: { A: 'B' } }), /size/);
  assert.deepEqual(readTable('{}'.padEnd(16384)), {});
  assert.throws(() => readTable('{}'.padEnd(16385)), /size/);
});
