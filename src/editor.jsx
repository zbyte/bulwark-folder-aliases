import { useState, useEffect } from 'react';
import { field, languages, readTable, serialize, valid } from './dictionary.js';
import { configSchema } from '../manifest.json';

const defaults = configSchema[field].default;
const api = require('@plugin-host');
const text = {
  ru: {
    title: 'Переводы папок', language: 'Язык перевода', add: '+ Добавить язык', folder: 'Имя на сервере',
    alias: 'Перевод', addFolder: 'Добавить папку', save: 'Сохранить переводы', cancel: 'Отменить правки',
    note: 'Пустое поле оставляет исходное имя. Для регионального варианта сначала используется перевод базового языка.',
    empty: 'Сохранённый словарь не найден. Проверьте поле JSON выше перед первой записью.',
    saved: 'Сохранено. Обновите страницу веб-почты.', loading: 'Загрузка…', retry: 'Загрузить заново',
    invalid: 'Проверьте имена и переводы. Не более 128 символов, без крайних пробелов, косых черт и управляющих символов.',
    size: 'Лимит словаря — 256 переводов и 16 384 символа.', duplicate: 'Такая папка уже есть.',
    changed: 'Настройки изменились в другом окне. Обновите страницу перед сохранением.',
    failed: 'Не удалось прочитать или сохранить словарь. Проверьте JSON и вход в почту и админку.',
    confirm: 'Подтверждаю первую запись словаря', count: 'Переводов', view: 'Показать JSON',
  },
  en: {
    title: 'Folder translations', language: 'Translation language', add: '+ Add language', folder: 'Server name',
    alias: 'Translation', addFolder: 'Add folder', save: 'Save translations', cancel: 'Discard changes',
    note: 'Blank labels use the original name. Regional variants fall back to the base language first.',
    empty: 'No saved dictionary was returned. Check the JSON field above before the first save.',
    saved: 'Saved. Reload webmail to apply.', loading: 'Loading…', retry: 'Reload',
    invalid: 'Check the names and labels. Use up to 128 characters without surrounding spaces, slashes or control characters.',
    size: 'Limit of 256 translations and 16,384 characters.', duplicate: 'Folder already listed.',
    changed: 'The configuration changed in another window. Reload the page before saving.',
    failed: 'Cannot read or save translations. Check the JSON and sign in to both webmail and the admin console.',
    confirm: 'Confirm first save of the dictionary', count: 'Translations', view: 'Show JSON',
  },
};
const css = `
.fa-editor {font:14px/1.45 system-ui,sans-serif;color:inherit;max-width:760px;padding:4px 2px 12px}
.fa-editor h3 {margin:0;font:600 17px/1.4 system-ui}
.fa-editor p {margin:8px 0;opacity:.82}
.fa-editor .row {display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:12px 0}
.fa-editor .pair {display:grid;align-items:center;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:10px;margin:8px 0;overflow-wrap:anywhere}
.fa-editor input:not([type=checkbox]),.fa-editor select,.fa-editor button,.fa-editor textarea {box-sizing:border-box;font:inherit;color:inherit;border:1px solid color-mix(in srgb,currentColor 28%,transparent);border-radius:8px;background:transparent;padding:8px 10px;max-width:100%;min-height:38px}
.fa-editor select option {color:CanvasText;background:Canvas}
.fa-editor .pair input,.fa-editor textarea {width:100%;min-width:0}
.fa-editor .new {flex:1;min-width:120px}
.fa-editor button,.fa-editor summary,.fa-editor select {cursor:pointer}
.fa-editor .primary {background:#2456bc;color:white;border:1px solid #2456bc;font-weight:600}
.fa-editor button:disabled {opacity:.5;cursor:default}
.fa-editor .count {font-size:12px;opacity:.8;margin-inline-start:auto}
.fa-editor .name {font:13px/1.5 ui-monospace,monospace}
.fa-editor .head {font-size:12px;font-weight:600;opacity:.8}
.fa-editor details {margin-top:12px}
.fa-editor textarea {margin-top:8px;font:12px/1.45 ui-monospace,monospace}
.fa-editor [role=alert]{border-inline-start:3px solid #e19123;padding-inline-start:10px}
@media(max-width:450px){.fa-editor .row select{flex:1 1 100%}.fa-editor input:not([type=checkbox]),.fa-editor select,.fa-editor button{min-height:44px}}
`;
function Editor() {
  const ui = api.i18n.locale || 'en';
  const t = text[ui.split('-')[0]] || text.en;
  const [base,setBase] = useState(undefined);
  const [table,setTable] = useState({});
  const [tag,setTag] = useState('');
  const [folder,setFolder] = useState('');
  const [extra,setExtra] = useState([]);
  const [status,setStatus] = useState('loading');
  const [confirmed,setConfirmed] = useState(false);
  const [round,setRound] = useState(0);
  function reset(raw) {
    const data = readTable(raw ?? defaults);
    const active = Object.keys(data).find(x => x.toLowerCase() === ui.toLowerCase()) || Object.keys(data)[0] || ui;
    setTag(active);
    setTable({ ...data, [active]: data[active] ?? {} });
    setExtra([]); setFolder(''); setStatus(''); setConfirmed(false);
    setBase(raw);
  }
  useEffect(() => {
    let current = true;
    api.admin.getConfig(field).then(raw => { if (current) reset(raw ?? null); })
      .catch(() => { if (current) setStatus('failed'); });
    return () => { current = false; };
  },[round]);
  if (base === undefined) return status === 'failed'
    ? <div role="alert">{t.failed} <button onClick={()=>{setStatus('loading');setRound(round+1);}}>{t.retry}</button></div>
    : <p>{t.loading}</p>;

  const tags = Object.keys(table);
  const names = [...new Set([...Object.values(table).flatMap(Object.keys),...extra])];
  const count = Object.values(table).flatMap(Object.values).filter(Boolean).length;
  const options = languages.filter(code => !tags.some(x => code.toLowerCase() === x.toLowerCase()));
  function language(code) {
    try { return new Intl.DisplayNames([ui],{type:'language'}).of(code) + ' (' + code + ')'; }
    catch { return code; }
  }
  const busy = status === 'loading';
  let raw, problem;
  try { raw = serialize(table); } catch (e) { problem = e.message === 'size' ? 'size' : 'invalid'; }
  const dirty = raw !== serialize(readTable(base ?? defaults));
  function add() {
    if (!valid(folder)) return setStatus('invalid');
    if (names.includes(folder)) return setStatus('duplicate');
    setExtra([...extra,folder]);setFolder('');setStatus('');
  }
  async function save() {
    if (!raw || busy || (base === null && !confirmed)) return;
    setStatus('loading');
    try {
      if ((await api.admin.getConfig(field) ?? null) !== base) return setStatus('changed');
      await api.admin.setConfig(field,raw);
      if (await api.admin.getConfig(field) !== raw) return setStatus('failed');
      setBase(raw);setStatus('saved');setConfirmed(false);
    } catch { setStatus('failed'); }
  }
  const message = problem || status;
  return <section className="fa-editor">
    <style>{css}</style>
    <div className="row"><h3>{t.title}</h3><span className="count">{t.count} {count} / 256</span></div>
    <div className="row">
      <select aria-label={t.language} value={tag} disabled={busy} onChange={e=>setTag(e.target.value)}>
        {tags.map(code=><option key={code} value={code}>{language(code)}</option>)}
      </select>
      {!!options.length && <select aria-label={t.add} value="" disabled={busy} onChange={e=>{
        const code=e.target.value;
        if (code) {setTable({...table,[code]:{}});setTag(code);setStatus('');}
      }}>
        <option value="" disabled>{t.add}</option>
        {options.map(code=><option key={code} value={code}>{language(code)}</option>)}
      </select>}
    </div>
    <div className="pair head"><span>{t.folder}</span><span>{t.alias} · {tag}</span></div>
    {names.map(name=><label key={name} className="pair">
      <span className="name" dir="auto">{name}</span>
      <input dir="auto" lang={tag} disabled={busy} placeholder={name}
        value={Object.hasOwn(table[tag],name)?table[tag][name]:''}
        onChange={e=>{setTable({...table,[tag]:{...table[tag],[name]:e.target.value}});setStatus('');}}/>
    </label>)}
    <form className="row" onSubmit={e=>{e.preventDefault();add();}}>
      <input className="new" placeholder={t.folder} aria-label={t.folder} dir="auto" value={folder}
        disabled={busy} onChange={e=>{setFolder(e.target.value);setStatus('');}}/>
      <button disabled={!folder || busy} type="submit">{t.addFolder}</button>
    </form>
    <p>{t.note}</p>
    {base === null && <div><p>{t.empty}</p><label><input type="checkbox" checked={confirmed} disabled={busy}
      onChange={e=>setConfirmed(e.target.checked)}/> {t.confirm}</label></div>}
    <div className="row">
      <button className="primary" disabled={busy || !!problem || !dirty || (base===null&&!confirmed)} onClick={save}>{t.save}</button>
      <button disabled={busy} onClick={()=>reset(base)}>{t.cancel}</button>
    </div>
    {message && <p role={['saved','loading'].includes(message)?'status':'alert'}>{t[message]}</p>}
    {raw && <details><summary>{t.view}</summary><textarea readOnly rows={7} aria-label="JSON" dir="ltr"
      onFocus={e=>e.target.select()} value={raw}/></details>}
  </section>;
}
export const slots = {'admin-plugin-page': {component:Editor}};
export function activate() {}
