// The page in another language (v1.23). lang/<code>.txt has a line for each text, "English = translation"; {0}, {1}... stand for
// what changes in it (a price, a name). The mod reads the same file for what it shows in the world (src/lang.cpp). The page is written in English and translated as it is drawn, so nothing in app.js has to
// know: a text without a translation stays English. The names of clothes, cars and furniture are the game's own and stay as they are.
const LANG = { code: '', exact: new Map(), shapes: [], done: new WeakMap(), own: new Set() };  // own: names the player typed
function langText(s, depth = 0) {
  const m = /^((?:\s|\u00b7)*)([\s\S]*?)((?:\s|\u00b7)*)$/.exec(s), t = m[2];
  if (!t || !/[A-Za-z]{2}/.test(t) || LANG.own.has(t)) return s;
  if (!LANG.exact.has(t) && t.includes(' \u00b7 ')) return m[1] + t.split(' \u00b7 ').map((x) => langText(x, depth)).join(' \u00b7 ') + m[3];
  const e = LANG.exact.get(t);
  if (e !== undefined) return m[1] + e + m[3];
  for (const x of LANG.shapes) {
    const g = t.length >= x.min && x.re.exec(t);
    if (g) return m[1] + x.to.replace(/\{(\d)\}/g, (_, k) => { const v = g[x.at.indexOf(k) + 1] ?? ''; return depth > 2 ? v : langText(v, depth + 1); }) + m[3];
  }
  if (depth && /, | and /.test(t)) {  // a list inside a sentence ("engine, paint and interior"): word by word, if every word is known
    const p = t.split(/(, | and )/), and = LANG.exact.get('and');
    if (and && p.every((x, k) => k % 2 || LANG.exact.has(x))) return m[1] + p.map((x, k) => k % 2 ? (x === ', ' ? x : ' ' + and + ' ') : LANG.exact.get(x)).join('') + m[3];
  }
  if (!depth && LANG.missing) LANG.missing.add(t);  // (tests: which texts have no translation yet)
  return s;
}
function langNode(n) {
  if (n.nodeType === 3) {
    if (LANG.done.get(n) === n.data) return;
    const t = langText(n.data);
    LANG.done.set(n, t);
    if (t !== n.data) n.data = t;
  } else if (n.nodeType === 1 && n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE') {
    for (const a of ['placeholder', 'title', 'aria-label']) if (n.hasAttribute(a)) { const v = n.getAttribute(a), t = langText(v); if (t !== v) n.setAttribute(a, t); }
    for (const c of n.childNodes) langNode(c);
  }
}
const langWatch = new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') langNode(m.target); else for (const n of m.addedNodes) langNode(n); } });
// Called with the catalogue's language each time it is read; a change of language draws the page again, from English.
function langSet(code) {
  code = /^[a-z]{2}-[A-Z]{2}$/.test(code || '') && code !== 'en-US' ? code : '';
  if (code === LANG.code) return false;
  LANG.code = code, LANG.exact = new Map(), LANG.shapes = [], LANG.done = new WeakMap();
  langWatch.disconnect();
  if (!code) return document.documentElement.lang = 'en', true;
  let list = '';
  try { const x = new XMLHttpRequest(); x.open('GET', 'lang/' + code + '.txt', false); x.send(); if (x.status < 400) list = x.responseText; } catch (e) { phone.log('language ' + code + ': ' + e); }
  for (const l of list.split(/\r?\n/)) {
    const k = l.indexOf(' = '), en = l.slice(0, k).trim(), to = l.slice(k + 3).trim();
    if (k < 1 || l[0] === '#' || !to) continue;
    if (!/\{\d#?\}/.test(en)) { LANG.exact.set(en, to); continue; }
    const at = [];
    const re = en.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\d)(#?)\}/g, (_, n, num) => (at.push(n), num ? '([$+-]?\\d[\\d.,]*)' : '([\\s\\S]*?)'));
    LANG.shapes.push({ re: new RegExp('^' + re + '$'), to, at, min: en.replace(/\{\d#?\}/g, '').length });
  }
  LANG.shapes.sort((a, b) => b.min - a.min);  // the longest first: "{0} homes for sale" before "{0} homes"
  document.documentElement.lang = code;
  langWatch.observe(document.body, { childList: true, characterData: true, subtree: true });
  return true;
}
