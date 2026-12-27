// The phone page's texts, for the translators: node --expose-internals tools/texts-page.js > page.txt
// Reads app.js as a program: joined strings become one text with {0}, {1}... where something changes; tags split texts.
const fs = require('fs'), path = require('path');
const acorn = require('internal/deps/acorn/acorn/dist/acorn');
const src = fs.readFileSync(path.join(__dirname, '../phone-apps/app/app.js'), 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script' });
const COLORS = /^(light|ash|deep|dark|warm|golden|neon|blood|hot|dusty|pale|bright|emerald|forest|gray) [a-z ]+$/;  // the dyes' names are part of the furniture's
const out = new Map(), HOLE = '\u0001';
function flat(n) {  // the text an expression builds, with a hole for each part that isn't fixed
  if (n.type === 'Literal') return typeof n.value === 'string' ? n.value : n.value == null || n.regex ? HOLE : String(n.value);
  if (n.type === 'TemplateLiteral') return n.quasis.map((q, i) => q.value.cooked + (i < n.expressions.length ? flat(n.expressions[i]) : '')).join('');
  if (n.type === 'BinaryExpression' && n.operator === '+') return flat(n.left) + flat(n.right);
  visit(n, true);
  return HOLE;
}
function keep(s, at) {
  const ask = /^ask(?:Back)?\(.*,'([^']*)'\)$/.exec(s.trim());
  if (ask) return keep(ask[1], at);  // what the page says while it's being done
  if (/^\w+\(.*\)$/.test(s.trim())) return;
  for (let p of s.split(/<[^>]*>/)) {
    p = p.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
    for (let q of p.split(' \u00b7 ')) {
      q = q.trim();
      let k = 0;
      q = q.replace(/\u0001+/g, () => `{${k++}}`);
      const w = q.replace(/\{\d\}/g, '');
      if (!/[A-Za-z]{2}/.test(w) || /[<>={}\\]|^\W*[a-z]+\W*$|^[#./]|^[a-z-]+:[^ ]|https?:|\.(jpg|json|txt|png)|^(sv-|class|style|px\b|ms\b)/.test(w)) continue;
      if (!/ /.test(q) && !/^[A-Z][a-z]/.test(q)) continue;
      if (!out.has(q)) out.set(q, at);
    }
  }
}
function visit(n, inside) {
  if (!n || typeof n.type !== 'string') return;
  if (n.type === 'Literal' && typeof n.value === 'string' || n.type === 'TemplateLiteral' || (n.type === 'BinaryExpression' && n.operator === '+')) { keep(flat(n), n.start); return; }
  for (const [k, v] of Object.entries(n)) {
    if (k === 'type' || k === 'start' || k === 'end') continue;
    if (n.type === 'MemberExpression' && k === 'property' && n.computed === false) continue;
    if (n.type === 'Property' && k === 'key') { if (v.type === 'Literal') visit(v); continue; }
    if (n.type === 'CallExpression' && k === 'arguments' && n.callee.property && ['log', 'querySelector', 'querySelectorAll', 'getAttribute', 'startsWith', 'addEventListener'].includes(n.callee.property.name)) continue;
    if (Array.isArray(v)) v.forEach((x) => visit(x)); else if (v && typeof v === 'object') visit(v);
  }
}
visit(ast);
for (const q of out.keys()) if (!COLORS.test(q)) console.log(q);
