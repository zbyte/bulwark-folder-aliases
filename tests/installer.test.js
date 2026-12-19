import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import JSZip from 'jszip';
import { field } from '../src/dictionary.js';

const manifest = JSON.parse(await readFile('manifest.json', 'utf8'));
const filename = `Folder-Aliases-${manifest.version}.zip`;
const bytes = await readFile('artifacts/' + filename);
const zip = await JSZip.loadAsync(bytes, { checkCRC32: true });
const code = await zip.file('index.js').async('string');

test('installer matches the source manifest, dist files and checksum', async () => {
  assert.deepEqual(Object.keys(zip.files).sort(), ['index.js', 'manifest.json']);
  for (const file of Object.keys(zip.files)) {
    assert.deepEqual(await zip.file(file).async('nodebuffer'), await readFile('dist/' + file));
  }
  assert.deepEqual(JSON.parse(await zip.file('manifest.json').async('string')), manifest);
  assert.deepEqual(manifest.permissions, ['admin:config']);
  assert.deepEqual(Object.keys(manifest.configSchema), ['mailboxDisplayNamesV1']);
  const digest = createHash('sha256').update(bytes).digest('hex');
  assert.equal(await readFile('artifacts/SHA256SUMS.txt', 'utf8'), digest + '  ' + filename + '\n');
});

// Exercise the distributed bundle with a small stand-in for the host and React.
// Only the initial effect runs. Each render reads the state left by handlers.
async function mount(initial) {
  const config = { raw: initial, writes: 0 };
  const host = {
    i18n: { locale: 'en' },
    admin: {
      async getConfig(key) { assert.equal(key, field); return config.raw; },
      async setConfig(key, raw) {
        assert.equal(key, field);
        config.raw = raw;
        config.writes++;
      },
    },
  };
  const state = [];
  let cursor, mounted = false;
  const react = {
    useState(value) {
      const i = cursor++;
      if (!mounted) state[i] = value;
      return [state[i], next => { state[i] = next; }];
    },
    useEffect(effect) { if (!mounted) effect(); },
  };
  const jsx = (type, props) => ({ type, props });
  const deps = { react, 'react/jsx-runtime': { jsx, jsxs: jsx }, '@plugin-host': host };
  const module = { exports: {} };
  runInNewContext(code, { module, require(name) {
    assert.ok(Object.hasOwn(deps, name), name);
    return deps[name];
  } });
  const { slots, activate } = module.exports;
  assert.equal(typeof activate, 'function');
  assert.deepEqual(Object.keys(slots), ['admin-plugin-page']);
  function render() {
    cursor = 0;
    const elements = [];
    function visit(node) {
      if (Array.isArray(node)) node.forEach(visit);
      else if (node?.props) {
        elements.push(node);
        visit(node.props.children);
      }
    }
    visit(slots['admin-plugin-page'].component());
    mounted = true;
    return elements;
  }
  render();
  await new Promise(resolve => setImmediate(resolve));
  function find(type, match) {
    const node = render().find(n => n.type === type && match(n.props));
    assert.ok(node, 'Expected a ' + type);
    return node.props;
  }
  return {
    config,
    save: () => find('button', p => p.children === 'Save translations'),
    add: value => find('select', p => p['aria-label'] === '+ Add language').onChange({ target: { value } }),
    edit: value => find('input', p => p.placeholder === 'Bills').onChange({ target: { value } }),
    alert: () => render().find(n => n.props.role === 'alert')?.props.children,
    confirm: () => find('input', p => p.type === 'checkbox').onChange({ target: { checked: true } }),
  };
}

test('adding a language keeps existing labels in the saved dictionary', async () => {
  const editor = await mount('{"de":{"Bills":"Rechnungen"}}');
  editor.add('it');
  editor.edit('Fatture');
  assert.equal(editor.save().disabled, false);
  await editor.save().onClick();
  assert.equal(editor.config.writes, 1);
  assert.deepEqual(JSON.parse(editor.config.raw), { de: { Bills: 'Rechnungen' }, it: { Bills: 'Fatture' } });
  assert.equal(editor.save().disabled, true);
});

test('a concurrent edit prevents a stale write', async () => {
  const editor = await mount('{"fr":{"Bills":"Factures"}}');
  editor.edit('A');
  editor.config.raw = '{}';
  await editor.save().onClick();
  assert.match(editor.alert(), /changed in another window/);
  assert.equal(editor.config.writes, 0);
});

test('first save needs confirmation and invalid labels still block it', async () => {
  const editor = await mount(null);
  editor.edit('New');
  assert.equal(editor.save().disabled, true);
  editor.confirm();
  assert.equal(editor.save().disabled, false);
  editor.edit('X/Y');
  assert.equal(editor.save().disabled, true);
  assert.equal(editor.config.writes, 0);
});
