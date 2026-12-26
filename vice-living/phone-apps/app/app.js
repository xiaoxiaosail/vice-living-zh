// Vice Living's apps for the game's own phone (Vice Living's own phone host, v1.16). One script for the seven apps; APP
// (index.html, from apps.json and the page's ?app=) says which.
// Vice Living writes {game}/mods/ViceLiving/phone/catalog.json; a purchase is a line appended to requests.txt, which Vice Living
// carries out in the game the way its menus do, and answers in results.json.
const $ = (s) => document.querySelector(s);
const money = (n) => '$' + Math.round(Number(n)).toLocaleString('en-US');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let C = null;           // the catalogue
let catText = '';       // its text as last read: a change of any kind redraws (2026-12-18: only a change of length did,
                        // so a new BuckMe balance with as many digits never showed until the app was opened again)
let busy = false;
let lastErr = '';

// Files (v1.16): Vice Living's own phone host reads and appends to the files in Vice Living's phone folder itself
// (catalog, results, furniture, clothes, pets, modshop; requests to append to). No phone-kit, no copies, no other way round.
async function readData(name) {
  const t = await phone.call('file.read', name);
  if (t == null) throw new Error(name + '.json 还没生成');
  return t;
}
async function sendRequest(line) {
  await phone.call('file.append', 'requests', line + '\n');
}

async function load() {
  try {
    catText = await readData('catalog');
    C = JSON.parse(catText);
    lastErr = '';
  } catch (e) {
    C = null;
    lastErr = String(e && (e.message || e));
    phone.log('catalog: ' + lastErr);
  }
  render();
}

// Asks, and goes back a page; while the last request is still under way it stays here and says so (it went back as if it had been done).
function askBack(what, act, id, label) {
  if (busy) return toast('稍等：上一个请求还在处理中');
  ask(what, act, id, label);
  history.back();
}
async function ask(what, act, id, label) {
  if (busy) return;
  busy = true;
  const seq = shopSeq = Math.max(Date.now(), shopSeq + 1);  // one count for every request: Vice Living drops a number it has seen
  // A trip (Look Inside, Go Home, Go Outside, Go There) waits in Vice Living until the phone is put away, so the app goes
  // back to the home screen for it without waiting for the answer: file reads can lag on a page with a big photo.
  const trip = (what === 'homes' && (act === 'look' || act === 'enter' || act === 'go')) || ((what === 'biz' || what === 'garages' || what === 'garage') && act === 'go');
  let away = false, gone = false;
  toast(label + '…');
  try {
    await sendRequest(`${seq}|${what}|${act}|${id}`);
    if (trip) { busy = false; phone.close(); return; }
    for (let k = 0; k < 30; k++) {
      await new Promise((r) => setTimeout(r, 200));
      try {
        const r = JSON.parse(await readData('results'));
        if (r.seq === seq) { toast(r.text, 5000); away = /^请?收起手机/.test(r.text); gone = act === 'sell' && /^正在出售/.test(r.text); break; }
      } catch (e) {}
    }
  } catch (e) {
    toast('Vice Living 没有回应：ViceLiving.asi 在运行吗？（见 README 的 If the apps don\'t work 一节）');
  }
  busy = false;
  // Look Inside / Go There wait until the phone is put away (a teleport with it in your hand leaves it stuck on screen,
  // issue #2): back to the phone's home screen, where B (R) puts it away and the trip starts.
  if (away) { phone.close(); return; }
  // A sale takes the thing off its list: back to the list (2026-12-19). A car's page is its place in the garage list, so
  // staying showed "Gone", or with more cars the next one, its Sell button under the cursor.
  if (gone && location.hash) history.back();
  setTimeout(load, 3000);
  follow(seq);
}
// What came of it ("Bought Primo: it's out on the road") is there a little later than the answer ("Buying Primo")
function follow(seq) {
  let n = 0;
  const t = setInterval(async () => {
    if (shopSeq !== seq || ++n > 30) { clearInterval(t); return; }
    try {
      const r = JSON.parse(await readData('results'));
      if (r.seq !== seq || !r.more || shopSeq !== seq) return;
      clearInterval(t);
      if (r.more !== r.text) toast(r.more, 7000);
      load();
    } catch (e) {}
  }, 500);
}

// Rearrange House starts once the phone is put away: back to the phone's home screen, where B (R) puts it away.
// furniture.json, written once when the game starts: every piece of the shop (v1.21: a file of its own, not in the catalogue)
let FURN = null;
async function loadFurniture() {
  try { FURN = JSON.parse(await readData('furniture')).map((x) => ({ id: x.i, name: x.n, cat: x.c, kind: x.k, design: x.d, price: x.p })); }
  catch (e) { FURN = []; phone.log('furniture: ' + e); }
  render();
}
// The picture on a department's or kind's tile, picked by eye; the others show the middle piece of their list.
const FRONTS = {
  'Sun Loungers': 'prop_am_lounger_bed_01a', 'Salon & Special Seats': 'prop_am_chair_barber_01a', 'Patio Tables': 'prop_am_table_picnic_02a',
  'Tubs & Showers': 'prop_am_bathtub_nm16_apt1b_01a', 'Wall Lamps': 'prop_am_light_sconce_shade_01a', 'Floor Lamps': 'prop_am_light_floor_arc_01a',
  'Ceiling Lights': 'prop_am_light_chandelier_semiflush_01a', 'Curtains & Blinds': 'prop_am_curtain_ky35_hse_01b',
  'Garden Ornaments': 'prop_am_garden_ornament_flamingo_01a', 'Computers & Phones': 'prop_am_laptop_02a', 'Fans & Heating': 'prop_am_fan_stand_01a',
  Sculptures: 'prop_am_statue_lion_01a', Ornaments: 'prop_am_lucky_cat_01a', Party: 'prop_am_balloon_cluster_01a', 'For Pets': 'prop_am_dog_bed_01a',
  'Neon Signs': 'prop_am_sign_neon_fish_01a', 'Racks & Stands': 'mint_garage_shelf_01a', 'Stoves & Hoods': 'prop_am_cooker_01a',
  Tables: 'prop_am_table_15a', Bedroom: 'prop_am_bed_king_02a', Kitchen: 'prop_am_cooker_01a', Bathroom: 'prop_am_bathtub_nm16_apt1b_01a',
  Lighting: 'prop_am_light_floor_arc_01a', 'Wall Art': 'mint_painting_low_02a', Decor: 'prop_am_statue_lion_01a', Electronics: 'prop_am_tv_03b',
  'Gym & Games': 'prop_am_desktop_arcade_01a', 'Pets & Plants': 'prop_am_dog_bed_01a', 'Garage & Shop': 'prop_am_tool_drawer_01e',
  Appliances: 'prop_am_vacuum_01a', Chairs: 'prop_am_chair_wicker_09a',
};
const WALL_OF = new Set(['Framed Pictures', 'Paintings', 'Photo Frames', 'Posters', 'Books & Magazines', 'Neon Signs', 'Rugs', 'Door & Bath Mats']);
async function seeInRoom(id) {
  await ask('homes', 'seefurn', id, '稍等');
  phone.close();
}
async function tryOn(id) {  // the fitting room: on you, before you pay
  await ask('clothes', 'try', id, '稍等');
  phone.close();
}
async function startRearrange() {
  await ask('homes', 'rearrange', 'x', '正在开始');
  phone.close();
}

let toastTimer = 0;
function toast(t, ms) {
  const el = $('#toast');
  el.textContent = t;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), ms || 3500);
}

// B on an app's first page leaves the app (issue #1). phone-kit's own B goes back in history until the page it saw first,
// but it remembers that page once for every app (sessionStorage is shared), so after switching apps B on the second app's
// first page went back into the first app's page, a dead one: the phone stayed blank until the game was restarted.
window.addEventListener('phone-back', (e) => {
  if ((!location.hash || location.hash === '#') && !document.querySelector('dialog[open]')) { e.preventDefault(); phone.close(); }
});

// ---- views: the hash is the place in the app, so B (history back) goes back a page ----
function go(h) { location.hash = h; }
window.addEventListener('hashchange', render);

function card(o) {
  // o: {href, photo, title, price, line, badge}
  return `<a class="card" href="${o.href}">
    <div class="ph">${o.photo ? `<img loading="lazy" src="${esc(o.photo)}" onerror="this.remove()">` : ''}<span>${esc((o.title || '?')[0])}</span></div>
    <div class="tx"><div class="t">${esc(o.title)}</div>${o.price ? `<div class="p">${esc(o.price)}</div>` : ''}<div class="l">${esc(o.line || '')}</div></div>
    ${o.badge ? `<span class="bd">${esc(o.badge)}</span>` : ''}</a>`;
}
// A tile (v1.21): the picture first, then a name and a line. Two across, or three for things you know by their picture.
function tile(o) {
  return `<a class="tile${o.on ? ' on' : ''}" href="${o.href}"${o.act ? ` onclick="${o.act}"` : ''}><div class="ph">${o.photo ? `<img loading="lazy" src="${esc(o.photo)}" onerror="this.remove()">` : ''}<span>${esc(o.mark || (o.title || '?')[0])}</span></div>` +
    (o.title && !o.bare ? `<div class="t">${esc(o.title)}</div>` : '') + (o.line ? `<div class="l">${o.price ? `<b>${esc(o.price)}</b> ` : ''}${esc(o.line)}</div>` : o.price ? `<div class="l"><b>${esc(o.price)}</b></div>` : '') + '</a>';
}
// A piece's colours, on its page: choosing one shows that piece in this page's place (Back still goes to the list). The one on
// show is marked, and keeps the highlight after a choice; opened from a list, the page starts on its main button.
let picked = '';
const swatches = (list, on, id, label) => tiles(list.map((y) => tile({ href: '#' + id(y), act: `event.preventDefault(); picked = '#${id(y)}'; location.replace(picked)`, photo: APP.photos + (y.i || y.id) + '.jpg', title: label(y), bare: true, on: y === on })), 'swatches');
const tiles = (list, cls = '') => `<div class="tiles ${cls}">${list.join('')}</div>`;
// A list of yours with nothing in it: what comes here, and the way to it
const none = (text, go) => `<div class="empty">${text}</div>` + btn(go || '看看在售的房产', 'history.back()');
function row(href, title, right) {
  return `<a class="row" href="${href}"><span class="grow">${esc(title)}</span><span class="r">${esc(right ?? '')}</span><span class="chev">›</span></a>`;
}
function btn(label, onclick, cls = '') {
  return `<button class="sv-button sv-block ${cls}" onclick="${onclick}">${esc(label)}</button>`;
}
// B back to a list puts the highlight on the item you opened from it, not on the list's first item (2026-12-18): the item
// highlighted last on each page is kept, and marked autofocus when the page is drawn again (the SDK focuses that).
const lastFocus = {};
// A button that only changes a setting draws the page again: the highlight stays on it (2026-12-23). For this visit to the
// page only, so opening a page again never starts on its Sell button.
let lastBtn = null;
// Some buttons turn into their opposite once pressed (Hire a manager / Let the manager go) or give way to their neighbour
// (Set prices high / Set prices normal): the highlight goes to that one, not to the top of the page (v1.21).
const TURNS = { hire: 'fire', fire: 'hire', rent: 'unrent', unrent: 'rent', party: 'partyend', partyend: 'party', livein: 'liveout', liveout: 'livein', along: 'home', home: 'along', restock: 'cancelrun',
  cancelrun: 'restock', hpusual: 'hpup', svusual: 'svup', price0: 'price\\d', price1: 'price\\d', price2: 'price\\d', ask0: 'ask\\d', ask1: 'ask\\d', ask2: 'ask\\d' };
function sameButton(act) {
  const all = [...document.querySelectorAll('#app button[onclick]')], same = all.find((e) => e.getAttribute('onclick') === act);
  const m = same ? null : /ask\('(\w+)','(\w+)'/.exec(act || '');
  if (!m || !TURNS[m[2]]) return same || null;
  const re = new RegExp(`ask\\('${m[1]}','${TURNS[m[2]]}'`);
  return all.find((e) => re.test(e.getAttribute('onclick'))) || null;
}
phone.on('focus', (el) => {
  const get = (a) => el && el.getAttribute && el.getAttribute(a);
  const h = get('href');
  if (h) lastFocus[location.hash] = h;
  lastBtn = !h && get('onclick') ? { hash: location.hash, act: get('onclick') } : null;
});
function page(title, body, sub) {
  const press = lastBtn && lastBtn.hash === location.hash ? lastBtn.act : '';
  $('#app').innerHTML = `<header class="hd"><h1>${esc(title)}</h1>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</header>${body}`;
  const want = lastFocus[location.hash];
  const same = press ? sameButton(press) : null;
  const back = same || !want ? same : [...document.querySelectorAll('#app [href]')].find((e) => e.getAttribute('href') === want);
  const sw = picked === location.hash ? $('#app .swatches .on') : !back && $('#app .swatches') ? $('#app .sv-button') : null;
  picked = '';
  const at = sw || back;
  if (at) at.setAttribute('autofocus', '');
  const first = at || $('#app a, #app button');
  if (first) first.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (at) at.scrollIntoView({ block: at === back ? 'center' : 'nearest' });
}
function bank() {
  if (!C || !(C.bank >= 0)) return '';
  return (C.cash >= 0 ? '现金 ' + money(C.cash) + ' \u00b7 ' : '') + 'BuckMe ' + money(C.bank) + (C.leonida >= 0 ? ' \u00b7 Bank ' + money(C.leonida) : '') +  // Leonida Account, when it's in
    (C.savings > 0 ? ' \u00b7 Savings ' + money(C.savings) : '');
}
function groups(list, key) {
  const m = new Map();
  for (const x of list) { const k = x[key] || '其他'; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return m;
}
// ---- the economy (v1.19): what an area's prices do, loans, the books ----
const eco = () => C.eco || { mode: 0, loans: [], books: [], market: {}, overdue: 0 };
const signed = (n) => (n < 0 ? '-' : '+') + money(Math.abs(n));
const days = (n) => `${n} day${n === 1 ? '' : 's'}`;
function market(area) {  // "Prices here: 8% above usual, up 2% this week"
  const m = (eco().market || {})[area];
  if (!m) return '';
  const off = m[0] - 100, wk = m[1];
  return `<div class="line">Prices in ${esc(area)}: ${off === 0 ? 'as usual' : `${Math.abs(off)}% ${off > 0 ? 'above' : 'below'} usual`}` +
    `${wk ? `, ${wk > 0 ? 'up' : 'down'} ${Math.abs(wk)}% in a week` : ''}</div>`;
}
function loanBtn(kind, act, x, id) {  // a fifth now, the rest a day at a time
  if (!x.down || (eco().loans || []).length >= 3) return '';
  return btn(`Buy with a loan · ${money(x.down)} now · ${money(x.daily)} a day`, `confirm2(this, () => ask('${kind}','${act}',${id},'正在办理贷款'), '再按一次确认借款')`, 'sv-outline');
}
function owesLine(kind, x) {
  const l = (eco().loans || []).find((y) => y.kind === kind && y.id === x.id);
  return l ? `<a class="line" href="#books/loans">Loan: ${money(l.left)} left · ${money(l.daily)} a day ›</a>` : '';
}
function booksRow() {
  const e = eco(), last = (e.books || [])[e.books.length - 1];
  return row('#books', '账本与贷款', e.overdue > 0 ? money(e.overdue) + ' overdue' : last ? signed(net(last)) + ' 昨晚' : '');
}
const net = (b) => b[1] - b[2] + b[3] - b[4] - b[5] - b[6];  // [day, takings, costs, rent, bills, loans, fees]
// Books and Loans: a short menu, one page for each part (one long page was mostly text with its buttons at the end).
function booksView(h) {
  const e = eco(), books = [...(e.books || [])].reverse(), loans = e.loans || [];
  const areas = Object.entries(e.market || {}).sort((x, y) => y[1][1] - x[1][1] || y[1][0] - x[1][0]);
  const MODES = [['轻松', '物价固定，没有账单，也没有运营成本。'], ['普通', '物价会浮动，住宅有账单，产业有运营成本。'],
    ['困难', '收入更少，成本和账单更高。']];
  const pct = (v) => `${v[0]}%${v[1] ? ` ${v[1] > 0 ? '▲' : '▼'} ${Math.abs(v[1])}%` : ''}`;
  let b = '';
  if (h[1] === 'nights') {
    if (!books.length) return page('昨晚', '<div class="empty">还没有记录。拥有住宅或产业后，账本会在午夜结算。</div>');
    const t = books[0], part = [['产业进账', t[1]], ['运营成本', -t[2]], ['房租收入', t[3]], ['住宅账单', -t[4]], ['贷款还款', -t[5]], ['维修与意外', -t[6]]];
    b += `<div class="price${net(t) < 0 ? ' owed' : ''}">${signed(net(t))}</div>` + part.filter((p) => p[1]).map((p) => `<div class="line sum"><span>${p[0]}</span><b>${signed(p[1])}</b></div>`).join('');
    const week = books.slice(0, 7);  // how the last nights add up
    if (week.length > 1) b += `<div class="line sum"><span>Last ${days(week.length)} together</span><b>${signed(week.reduce((n, d) => n + net(d), 0))}</b></div>`;
    if (books.length > 1) b += '<div class="sec">更早的日子</div>' + books.slice(1, 8).map((d, i) => `<div class="line sum"><span>${i ? days(i + 1) + ' before' : 'The night before'}</span><b>${signed(net(d))}</b></div>`).join('');
    return page('昨晚', b);
  }
  if (h[1] === 'savings') return page('储蓄', `<div class="price">${money(C.savings || 0)}</div>` +
    `<div class="note">BuckMe 装不下的钱会先放在这里。买住宅和产业也可以用这里的钱。</div>` +
    (C.savings > 0 ? btn('转到你的账户', `ask('eco','withdraw','','正在转出')`) : ''), bank());
  if (h[1] === 'loans') {
    const arg = (l, more) => JSON.stringify(l.kind + '/' + l.id + (more ? '/' + more : '')).replace(/"/g, '&quot;');
    // Paying extra keeps the days and lowers each day's payment.
    const extra = (l) => [10000, 50000, 250000].filter((n) => n < l.left).slice(-2).map((n) =>
      btn('提前还款 · ' + money(n), `confirm2(this, () => ask('eco','payextra',${arg(l, n)},'正在提前还款'), '再按一次确认付款')`, 'sv-outline')).join('');
    b += loans.map((l) => `<div class="sec">${esc(l.name)}</div><div class="line">${money(l.left)} left · ${money(l.daily)} a day · ${days(l.days)}</div>` +
      btn('还清 · ' + money(l.left), `confirm2(this, () => ask('eco','payoff',${arg(l)},'正在还清'), '再按一次确认付款')`, 'sv-outline') + extra(l)).join('');
    b += `<div class="note">${!e.canLoan ? 'New loans are switched off in economy.ini.' : loans.length >= 3 ? 'Three loans is the most you can have.' :
      'Homes and businesses can be bought with a fifth down: "Buy with a loan" is on their page. Three loans at most.'}</div>`;
    return page('贷款', b, bank());
  }
  const re = APP.id === 'realestate', forSale = ((re ? C.homes : C.biz) || []).filter((x) => !x.owned);
  if (h[1] === 'prices') {  // only the areas with something to buy, with how many
    const n = {};
    for (const x of forSale) n[x.area] = (n[x.area] || 0) + 1;
    return page('各区物价', '<div class="note">100% 是平常价格，箭头表示一周内的变化。</div>' +
      areas.filter(([k]) => n[k]).map(([k, v]) => row('#books/area/' + encodeURIComponent(k), `${k} (${n[k]})`, pct(v))).join(''));
  }
  if (h[1] === 'area') {
    const area = h.slice(2).join('/'), list = forSale.filter((x) => x.area === area);
    return page(area, market(area) + (list.map(re ? homeCard : bizCard).join('') || `<div class="empty">No ${re ? 'homes' : 'businesses'} for sale here.</div>`));
  }
  if (h[1] === 'mode') return page('经济', `<div class="price">${MODES[e.mode][0]}</div><div class="line">${MODES[e.mode][1]}</div><div class="sec">Change it</div>` +
    [0, 1, 2].filter((k) => k !== e.mode).map((k) => `<div class="note">${MODES[k][1]}</div>` +
      btn('Switch to ' + MODES[k][0], `confirm2(this, () => ask('eco','mode${k}','','Changing the economy'), 'Press again to switch')`, 'sv-outline')).join(''));
  // What homes cost and sell for (v1.21): ten at a time, or back to the usual.
  if (h[1] === 'homeprices') {
    const set = (name, v, usual, lo, hi, k, text) => `<div class="sec">${name}</div><div class="price">${v}%</div><div class="line">${text}</div>` +
      (v < hi ? btn('提高 10%', `ask('eco','${k}up','','Setting it')`, 'sv-outline') : '') + (v > lo ? btn('降低 10%', `ask('eco','${k}down','','Setting it')`, 'sv-outline') : '') +
      (v !== usual ? btn(`Back to the usual ${usual}%`, `ask('eco','${k}usual','','Setting it')`, 'sv-outline') : '');
    return page('房价设置', set('购房价', e.homePrices, 100, 10, 500, 'hp', '今后购买的住宅按平常价格的这个比例计价；已拥有的住宅保持购入价。') +
      set('卖房回收', e.homeSale, 80, 0, 100, 'sv', '按今日房价的这个比例退回给你。'));
  }
  if (e.overdue > 0) b += `<div class="price owed">${money(e.overdue)} overdue</div><div class="note">It grows 5% a day for a week. It comes off your next day's income by itself.</div>` +
    btn('Pay ' + money(e.overdue) + ' now', `confirm2(this, () => ask('eco','paybills','','Paying'), '再按一次确认付款')`);
  b += row('#books/nights', '昨晚', books.length ? signed(net(books[0])) : '暂无记录') +
    row('#books/loans', '贷款', loans.length ? money(loans.reduce((n, l) => n + l.left, 0)) + ' left' : '无');
  if (C.savings > 0) b += row('#books/savings', '储蓄', money(C.savings));
  if (areas.length) b += row('#books/prices', '各区物价', '');
  if (APP.id === 'realestate' && e.homePrices) b += row('#books/homeprices', '房价设置', e.homePrices + '%');
  b += row('#books/mode', '经济', MODES[e.mode][0]);
  return page('账本与贷款', b, bank());
}
function hero(photo, title, plain) {
  const other = plain && plain !== photo ? `if (!this.dataset.p) { this.dataset.p = 1; this.src = '${esc(plain)}'; } else this.remove()` : 'this.remove()';
  return `<div class="hero">${photo ? `<img src="${esc(photo)}" onerror="${other}">` : ''}<span>${esc((title || '?')[0])}</span></div>`;
}

function render() {
  if (!C) {
    page(APP.title, '<div class="empty">正在等待 Vice Living…<br><br>游戏启动几秒后，Vice Living 就会写入本应用的列表。' +
      '<br><br>如果一直停在这里，说明 ViceLiving.asi 没有运行：请查看 Vice Living 的 README 中 If the apps don\'t work 一节。<br><br><small>' + esc(lastErr) + '</small></div>');
    return;
  }
  const h = decodeURIComponent(location.hash.slice(1)).split('/');
  VIEWS[APP.id](h);
}

// ---- Mod Shop (v1.16): the Cars app's pages for one vehicle of yours. Vice Living writes modshop.json when it opens; a
// highlighted part goes on the vehicle to see ("try"; on foot you're turned to face it), Enter twice buys it, leaving the kind's page takes off what wasn't
// bought ("untry"), leaving the shop closes it (the camera goes back). The phone put away closes it in the game too.
let SHOP = null, shopSeq = 0, tryTimer = 0;
let shopAt = '';  // the part row highlighted on a kind's page: kept through any redraw (a bank refresh, a purchase)
let shopNoTry = '';  // after Take It Off the highlight lands on the first part: that landing doesn't put it on
const KIND_WORDS = ['', 'boat', 'helicopter', 'plane'];
function shopSay(act, id) {  // no answer waited for
  shopSeq = Math.max(Date.now(), shopSeq + 1);
  sendRequest(`${shopSeq}|shop|${act}|${id ?? 'x'}`).catch(() => {});
}
async function loadShop() {
  try { SHOP = JSON.parse(await readData('modshop')); } catch (e) { SHOP = null; }
}
async function waitAnswer(seq) {
  for (let k = 0; k < 30; k++) {
    await new Promise((r) => setTimeout(r, 200));
    try { const r = JSON.parse(await readData('results')); if (r.seq === seq) return r.text; } catch (e) {}
  }
  return '';
}
async function openShop(id) {
  if (busy) return;
  busy = true;
  toast('正在打开改装店…');
  const seq = shopSeq = Math.max(Date.now(), shopSeq + 1);
  let text = '';
  try { await sendRequest(`${seq}|shop|open|${id}`); text = await waitAnswer(seq); } catch (e) {}
  busy = false;
  if (!/^改装店/.test(text)) { toast(text || 'Vice Living 没有回应：ViceLiving.asi 在 mods 或 plugins 文件夹里吗？'); return; }
  await loadShop();
  if (!SHOP || SHOP.car !== id) { toast('改装店的清单没有传过来：请重试'); return; }
  go('#shop');
}
// Bought or taken off: the list again once Vice Living has written it (its seq goes up), the highlight where it was.
// Redrawn when the shop's answer is in; the highlight stays on the part (by id: document.activeElement is not always the
// row the d-pad is on), else the row it was on.
async function shopRefresh(was, part) {
  for (let k = 0; k < 40; k++) {
    await new Promise((r) => setTimeout(r, 250));
    let s = null;
    try { s = JSON.parse(await readData('modshop')); } catch (e) {}
    if (s && s.seq !== was) {
      SHOP = s;
      const a = document.activeElement, at = a ? [...document.querySelectorAll('#app a, #app button')].indexOf(a) : -1, y = window.scrollY;
      render();
      const e = (part && document.querySelector(`#app [data-part="${part}"]`)) || (at >= 0 ? [...document.querySelectorAll('#app a, #app button')][at] : null);
      if (e) { document.querySelectorAll('#app [autofocus]').forEach((x) => x.removeAttribute('autofocus')); e.setAttribute('autofocus', 'keep'); }
      window.scrollTo(0, y);
      return;
    }
  }
}
function shopBuy(el, id) {
  const k = SHOP && SHOP.kinds[Number(el.dataset.kind)];
  if (!k) return;
  const p = k.parts.find((x) => x[0] === id);
  if (p && p[2]) { toast('当前已装在车上'); return; }
  confirm2(el, () => { const was = SHOP.seq; ask('shop', 'buy', id, '正在购买').then(() => shopRefresh(was, id)); }, '再按一次确认购买 · ' + money(k.price));
}
function shopOff(el, i) {
  confirm2(el, () => { const was = SHOP.seq; ask('shop', 'off', String(i), '正在拆下').then(() => { shopNoTry = (SHOP.kinds[i].parts[0] || [])[0] || ''; shopAt = shopNoTry; shopRefresh(was, shopNoTry); }); }, '再按一次确认拆下');
}
// A part highlighted a moment goes on the vehicle (not on every row scrolled past).
phone.on('focus', (el) => {
  const id = el && el.dataset && el.dataset.part;
  clearTimeout(tryTimer);
  if (location.hash.startsWith('#shopk/')) shopAt = id || '';
  if (id && id === shopNoTry) { shopNoTry = ''; return; }
  shopNoTry = '';
  if (id && SHOP) tryTimer = setTimeout(() => shopSay('try', id), 180);
});
function shopView(h) {
  if (!SHOP) return page('改装店', '<div class="empty">请从“我的车库”里的车辆页面打开。</div>');
  const kinds = SHOP.kinds || [];
  if (h[0] === 'shopk') {
    const i = Number(h[1]), k = kinds[i];
    if (!k) return page('已失效', '<div class="empty">这辆车上没有该项。</div>');
    let b = `<div class="line">${esc(k.g)} · 每件 ${money(k.price)}</div>`;
    if (k.on && k.off) b += btn('拆下 · 免费', `shopOff(this, ${i})`, 'sv-outline');
    b += k.parts.map((p) => `<button class="row part" data-part="${p[0]}" data-kind="${i}"${p[0] === shopAt ? ' autofocus' : ''} onclick="shopBuy(this, '${p[0]}')"><span class="grow">${esc(p[1])}</span><span class="r">${p[2] ? '已装' : ''}</span></button>`).join('');
    b += '<div class="note">高亮一项即可在车上预览效果。连按两次购买。返回会拆下未购买的部件。</div>';
    return page(k.k, b, SHOP.name + ' · ' + bank());
  }
  if (h[0] === 'shopg') {
    const list = kinds.map((k, i) => [k, i]).filter(([k]) => k.g === h[1]);
    return page(h[1], list.map(([k, i]) => row('#shopk/' + i, k.k, k.on || '')).join(''), SHOP.name);
  }
  const grp = groups(kinds, 'g');
  page('改装店', [...grp].map(([g, v]) => row('#shopg/' + encodeURIComponent(g), g, v.length)).join('') +
    '<div class="note">离车几步远能看清变化（坐在车内也能从座位上看到）。价格随车辆价值而定；买下的部件会一直留在车上。</div>', SHOP.name + ' · ' + bank());
}
// Into a kind's page: the vehicle as bought. Out of it: what wasn't bought comes off. Out of the
// shop: it closes.
let lastHash = location.hash;
window.addEventListener('hashchange', () => {
  const was = decodeURIComponent(lastHash.slice(1)).split('/'), now = decodeURIComponent(location.hash.slice(1)).split('/');
  lastHash = location.hash;
  if (APP.id !== 'cars') return;
  const inShop = (x) => x[0] === 'shop' || x[0] === 'shopg' || x[0] === 'shopk';
  clearTimeout(tryTimer);
  if (now[0] === 'shopk' && !(was[0] === 'shopk' && was[1] === now[1])) { shopAt = ''; shopSay('kind', now[1]); }
  else if (was[0] === 'shopk' && inShop(now)) shopSay('untry');
  else if (inShop(was) && !inShop(now)) shopSay('close');
});

// ---- Real Estate ----
const attrId = (id) => JSON.stringify(id).replace(/"/g, '&quot;');
// Homes you can go to at once: yours, not rented out, not the one you're in (v1.21, Go Home on the first page)
const goHomes = (homes) => homes.filter((x) => x.owned && !x.rented && x.name !== C.inHome);
function homeCard(x) {
  return card({ href: '#home/' + x.id, photo: APP.photos + x.id + '.jpg', title: x.name,
    price: x.owned ? (x.rented ? '已拥有 · 出租中，每天 ' + money(x.rent) : '已拥有') : money(x.price), line: `${x.kind}，${x.rooms} 间房，${x.m2} m² · ${x.area}` });
}
function bizCard(x) {
  return card({ href: '#place/' + x.id, photo: APP.photos + x.id + '.jpg', title: x.name,
    price: x.owned ? '已拥有 · 每天 ' + money(x.income) + (x.shift ? ' · 上班中' : x.run ? ' · 补货中' : x.boost ? ' · 已补货' : '') : money(x.price), line: `${x.cat} · ${x.area}` });
}
function garageCard(x) {
  return card({ href: '#gar/' + x.id, photo: APP.photos + x.id + '.jpg', title: x.name,
    price: x.owned ? `已拥有 · 已用 ${x.cars.length} / ${x.spaces}` : x.home ? '随住宅附赠' : money(x.price), line: `车库，${x.spaces} 个车位 · ${x.area}` });
}
// Garages (2026-12-17): the house garages nothing in the game uses. Bought here; used at their door (E / D-pad right).
function garagesView(h) {
  const all = C.garages || [];
  if (h[0] === 'gar') {
    const x = all.find((y) => y.id === h[1]);
    if (!x) return page('已失效', '<div class="empty">这间车库已不在列表中。</div>');
    const id = JSON.stringify(x.id).replace(/"/g, '&quot;');
    let b = hero(APP.photos + x.id + '.jpg', x.name) +
      `<div class="facts"><div><b>${x.spaces}</b> 个车位</div><div><b>车库</b></div></div>
       <div class="line">${esc(x.area)}, ${esc(x.region)}</div>`;
    if (x.owned) {
      b += `<div class="price">已拥有 · 已用 ${x.cars.length} / ${x.spaces} 个车位</div>` +
        (x.cars.length ? '<div class="sec">停放于此</div>' + x.cars.map((c) => `<div class="line">${esc(c)}</div>`).join('') : '') +
        btn('前往那里', `ask('garages','go',${id},'正在前往')`) +
        (x.home ? `<div class="note">它属于 ${esc(x.with)}：随住宅一并出售，里面停放的车会回到你的车辆列表。</div>`
        : x.cars.length ? '<div class="note">出售前请先把车取出来。</div>'
          : btn('出售 · 得 ' + money(x.sells), `confirm2(this, () => ask('garages','sell',${id},'正在出售'))`, 'sv-destructive')) +
        '<div class="note">把车开到车库门口，按 E / 十字键右即可停放。步行到门口按 E 取出一辆车；按住 E 切换下一辆。</div>';
    } else if (x.home) {
      b += `<div class="price">随 ${esc(x.with)} 附赠</div>` +
        btn('查看该住宅', `location.hash = '#home/' + ${JSON.stringify(x.home).replace(/"/g, '&quot;')}`) +
        btn('前往那里', `ask('garages','go',${id},'正在前往')`, 'sv-outline') +
        '<div class="note">建在那处住宅的地块上：买下住宅，它就归你。</div>';
    } else {
      b += `<div class="price">${money(x.price)}</div>` +
        btn('购买 · ' + money(x.price), `confirm2(this, () => ask('garages','buy',${id},'正在购买'), '再按一次确认购买')`) +
        btn('前往那里', `ask('garages','go',${id},'正在前往')`, 'sv-outline') +
        btn(x.map ? '从地图上移除' : '在地图上标出', `ask('garages','map',${id},'正在标记')`, 'sv-outline') +
        '<div class="note">停进来的车会连同喷漆和配件一起保存，不占游戏世界，直到你把它们取出来。</div>';
    }
    return page(x.name, b, bank());
  }
  if (h[0] === 'mygar') return page('我的车库', all.filter((x) => x.owned).map(garageCard).join('') || none('车库能在大街和驾驶之间保管你的车。你的车库列在这里。'), bank());
  if (h[0] === 'garea') {
    const list = all.filter((x) => !x.owned && !x.home && (h[1] === '*' || x.region === h[1])).sort((a, b) => a.price - b.price);
    return page(h[1] === '*' ? '全部车库' : h[1], list.map(garageCard).join(''), `${list.length} 处出售，价格从低到高`);
  }
  const mine = all.filter((x) => x.owned).length, sale = all.filter((x) => !x.owned && !x.home);
  const reg = groups(sale, 'region');
  page('车库', row('#mygar', '我的车库', mine) + row('#garea/*', '全部车库', sale.length) +
    '<div class="sec">按区域</div>' + [...reg].map(([k, v]) => row('#garea/' + encodeURIComponent(k), k, v.length)).join(''), bank());
}
// Motels (v1.21): rooms by the night or the week. Checked in at the room's own door; here to find one, stay on or leave early.
function motelCard(x) {
  return card({ href: '#motel/' + x.id, photo: APP.photos + x.id + '.jpg', title: x.name, price: x.till ? 'Yours ' + x.till : money(x.night) + ' a night', line: `Motel room, ${x.m2} m² · ${x.area}` });
}
function motelsView(h) {
  const all = [...(C.motels || [])].sort((a, b) => !!b.till - !!a.till || a.night - b.night);
  if (h[0] !== 'motel') return page('汽车旅馆', all.map(motelCard).join('') || '<div class="empty">没有汽车旅馆的房间。</div>', bank());
  const x = all.find((y) => y.id === h[1]);
  if (!x) return page('已失效', '<div class="empty">这个房间已不在列表里。</div>');
  const id = JSON.stringify(x.id).replace(/"/g, '&quot;');
  let b = hero(APP.photos + x.id + '.jpg', x.name) + `<div class="line">${esc(x.area)}, ${esc(x.region)}</div>`;
  if (x.till) b += `<div class="price">Yours ${esc(x.till)}</div>` + btn('前往那里', `ask('homes','go',${id},'正在前往')`) +
    btn('One more night · ' + money(x.night), `confirm2(this, () => ask('homes','more',${id},'正在前台付款'), '再按一次确认付款')`, 'sv-outline') +
    btn('退房', `confirm2(this, () => ask('homes','checkout',${id},'正在退房'), '再按一次确认退房（不退款）')`, 'sv-destructive');
  else b += `<div class="price">${money(x.night)} a night</div><div class="line">${money(x.week)} a week</div>` +
    '<div class="note">到房门口办理入住，退房时间是 11:00。</div>' + btn('前往那里', `ask('homes','go',${id},'正在前往')`);
  return page(x.name, b + btn(x.map ? '从地图上移除' : '在地图上标出', `ask('homes','map',${id},'正在标记')`, 'sv-outline'), bank());
}
const VIEWS = {
  realestate(h) {
    const homes = C.homes || [];
    if (h[0] === 'motel' || h[0] === 'motels') return motelsView(h);
    if (['garages', 'gar', 'mygar', 'garea'].includes(h[0])) return garagesView(h);
    if (h[0] === 'books') return booksView(h);
    if (h[0] === 'home') {
      const x = homes.find((y) => y.id === h[1]);
      if (!x) return page('已失效', '<div class="empty">这处住宅已不在列表中。</div>');
      const id = JSON.stringify(x.id).replace(/"/g, '&quot;'), n = esc(x.name).replace(/'/g, '');
      let b = hero(APP.photos + x.id + '.jpg', x.name) +
        `<div class="facts"><div><b>${x.rooms}</b> 间房</div><div><b>${x.m2}</b> m²</div><div><b>${esc(x.kind)}</b></div></div>
         <div class="line">${esc(x.area)}, ${esc(x.region)}</div>`;
      const gar = (C.garages || []).filter((g) => g.home === x.id);
      if (gar.length) b += gar.map((g) => `<a class="line" href="#gar/${encodeURIComponent(g.id)}">带 ${g.spaces} 车位车库${g.owned && g.cars.length ? ` · 已停 ${g.cars.length} 辆` : ''} ›</a>`).join('');
      if (x.owned) {
        b += `<div class="price">已拥有${x.repair < 100 ? ` · 已修缮 ${x.repair}%` : ''}${x.rented ? ' · 出租中' : ''}</div>` + market(x.area) + owesLine('home', x) +
          (eco().mode && !x.story && x.repair >= 100 ? `<div class="line">${x.extra ? `Furnished: ${money(x.extra)} a day more rent` : 'Furniture you put in it raises the rent'}</div>` : '');
        if (x.gas) b += '<div class="note"><b>Full of poison gas:</b> this is the game\'s Fumigation House, and it was a mistake to sell it. Sell it and you get back all you paid.</div>';
        if (x.rented) {  // renting out (v1.13): tenants live there, so no going in
          b += (x.empty ? `<div class="note">Empty: no tenants for ${days(x.empty)} yet. A lower rent finds them sooner.</div>`
                        : `<div class="note">租客每个游戏日午夜支付 ${money(x.rent)}。</div>`) +
            btn('走到屋外', `ask('homes','go',${id},'正在走到屋外')`) +
            (x.asks ? [0, 1, 2].filter((k) => k !== x.ask).map((k) => btn(`请 ${['low', 'normal', 'high'][k]} rent · ${money(x.asks[k])} a day${[' · they stay longest', '', ' · they leave sooner'][k]}`, `ask('homes','ask${k}',${id},'正在调整租金')`, 'sv-outline')).join('') : '') +
            btn('停止出租', `confirm2(this, () => ask('homes','unrent',${id},'正在请租客搬走'), '再按一次：租客将搬走')`, 'sv-outline');
        } else {
          if (x.bills) b += `<div class="line">Bills: ${money(x.bills)} a day</div>`;
          b += btn('回家', `ask('homes','enter',${id},'正在回家')`) + btn('走到屋外', `ask('homes','go',${id},'正在走到屋外')`, 'sv-outline');
          if (!x.story && x.repair >= 100) b += C.partyAt === x.id ? btn('让大家都回家', `ask('homes','partyend',${id},'正在结束派对')`, 'sv-outline')
            : C.partyEnding === x.id ? '<div class="note">大家正在离开</div>'
            : btn('Throw a party · $250', `confirm2(this, () => ask('homes','party',${id},'Calling your friends'), '再按一次确认付款')`, 'sv-outline');
          if (!x.story && x.repair >= 100) b += C.liveAt === x.id
            ? `<div class="line">${esc(C.liveName)} lives here${C.liveNow ? ` · ${esc(C.liveNow)}` : ''}</div>` +
              btn('约在家里见面', `ask('homes','meetup',${id},'Texting ${esc(C.liveName)}')`, 'sv-outline') +
              btn(`请 ${esc(C.liveName)} 搬走`, `confirm2(this, () => ask('homes','liveout',${id},'正在收拾'), '再按一次确认搬走')`, 'sv-outline')
            : btn(`请 ${esc(C.liveName || 'your partner')} 搬进来`, `ask('homes','livein',${id},'正在询问')`, 'sv-outline');
          if (!x.story) b += btn('出租 · 每天 ' + money(x.rent), `confirm2(this, () => ask('homes','rent',${id},'正在寻找租客'), '再按一次：出租期间不能进入')`, 'sv-outline');
        }
        b += btn('Sell for ' + money(x.sells || 0), `confirm2(this, () => ask('homes','sell',${id},'正在出售'))`, 'sv-destructive');
      } else {
        b += `<div class="price">${money(x.price)}</div>` + market(x.area) + (x.bills ? `<div class="line">Bills: ${money(x.bills)} a day · Rents for ${money(x.rent)}</div>` : '') +
          btn('购买 · ' + money(x.price), `confirm2(this, () => ask('homes','buy',${id},'正在购买'), '再按一次确认购买')`) +
          loanBtn('homes', 'loan', x, id) +
          (x.fixer ? btn('买下（待翻修）· ' + money(x.fixer), `confirm2(this, () => ask('homes','fixer',${id},'正在购买'), '再按一次确认购买')`, 'sv-outline') : '') +
          btn('看看内部', `ask('homes','look',${id},'正在进入')`, 'sv-outline') +
          btn('前往那里', `ask('homes','go',${id},'正在前往')`, 'sv-outline') +
          btn(x.map ? '从地图上移除' : '在地图上标出', `ask('homes','map',${id},'正在标记')`, 'sv-outline');
      }
      return page(x.name, b, bank());
    }
    if (h[0] === 'warp') return page('回家', goHomes(homes).map((x) => btn(x.name, `ask('homes','enter',${attrId(x.id)},'正在回家'))`, 'sv-outline')).join('') +
      '<div class="note">收起手机，你就到了。</div>', '');
    if (h[0] === 'mine') return page('我的住宅', homes.filter((x) => x.owned).map(homeCard).join('') || none('你买下的住宅会列在这里：可以进去、修缮、布置、出租或出售。'), bank());
    if (h[0] === 'area') {
      const list = homes.filter((x) => !x.owned && (h[1] === '*' || x.region === h[1])).sort((a, b) => a.price - b.price);
      return page(h[1] === '*' ? '全部房源' : h[1], list.map(homeCard).join(''), `${list.length} 处出售，价格从低到高`);
    }
    const mine = homes.filter((x) => x.owned).length;
    const reg = groups(homes.filter((x) => !x.owned), 'region');
    const go = goHomes(homes);
          b += btn('回家', `ask('homes','enter',${id},'正在回家')`) + btn('走到屋外', `ask('homes','go',${id},'正在走到屋外')`, 'sv-outline');
      row('#area/*', '全部房源', homes.length - mine) +
      row('#garages', 'Garages', (C.garages || []).filter((g) => !g.owned && !g.home).length) +
      ((C.motels || []).length ? row('#motels', '汽车旅馆', C.motels.some((x) => x.till) ? '入住中' : C.motels.length) : '') + booksRow() +
      '<div class="note">汽车、家具、产业、布置房屋、精品服饰和宠物都有各自的 App。主屏幕上看不到？往下按过最后一行，或者打开“下一页”。</div>';
    b += '<div class="sec">By Area</div>' + [...reg].map(([k, v]) => row('#area/' + encodeURIComponent(k), k, v.length)).join('');
    b += btn(C.saleMap ? '在地图上隐藏待售住宅' : '在地图上显示全部待售住宅', `ask('homes','salemap','','正在标记')`, 'sv-outline') +
      btn(C.fixers ? '不出售待翻修房' : '也出售待翻修房', `ask('homes','fixers','','正在更改房源设置')`, 'sv-outline') +
      btn(C.needs ? '关闭需求系统' : '开启需求系统', `ask('homes','needs','','正在更换')`, 'sv-outline') +
      (C.needs ? `<div class="note">Food, sleep, hygiene and fun run down with the clock. Your homes fill them up, and shifts pay 10% more while you feel great.${C.feel ? ' ' + esc(C.feel) + '.' : ''}</div>` : '');
    page('房产', b, bank());
  },

  // ---- Cars ----
  cars(h) {
    const dealer = C.dealer || [], mine = C.cars || [];
    const photo = (key) => APP.photos + key + '.jpg';
    if (h[0] === 'shop' || h[0] === 'shopg' || h[0] === 'shopk') return shopView(h);
    if (h[0] === 'car') {
      const x = dealer.find((y) => y.id === h[1]);
      if (!x) return page('已失效', '<div class="empty">已停售。</div>');
      return page(x.name, hero(photo(x.id), x.name) + `<div class="line">${esc(x.cat)}</div><div class="price">${money(x.price)}</div>` +
        btn('购买 · ' + money(x.price), `confirm2(this, () => ask('garage','buy','${x.id}','正在购买'), '再按一次确认购买')`) +
        `<div class="note">${{ '船只': '送到你附近的开阔水域（附近没有就送到码头），连同喷漆和配件一起保存。',
          '直升机': '送到你附近露天的平地（附近没有就送到机场停机坪）。',
          '固定翼飞机': '送到能滑行推出的地方：你附近平坦开阔的地面，附近没有就送到机场。' }[x.cat] ||
          '送到你身边，连同喷漆和配件一起存进车库。'}</div>`, bank());
    }
    if (h[0] === 'tune') {  // the workshop (v1.21): engine, brakes, tires, body
      const x = mine[Number(h[1])];
      if (!x || !x.tune) return page('已失效', '<div class="empty">这辆车已被移除。</div>');
      const ok = x.near || x.in;
      return page('改装车间', `<div class="price">${esc(x.name)}</div>` + (C.tunes || []).map((t, k) => {
        const now = x.tune[k], next = t.steps[now];
        return `<div class="sec">${esc(t.name)}${t.steps.length > 1 ? ` · ${now} of ${t.steps.length}` : now ? ' · Fitted' : ''}</div>` + (now ? `<div class="line">${esc(t.steps[now - 1][1])}</div>` : '') +
          (next && ok ? btn(`${esc(next[1])} · ${money(next[0])}`, `confirm2(this, () => ask('garage','tune','${x.i}:${x.key}:${t.id}','Working on it'), 'Press again to pay')`, 'sv-outline') : next ? `<div class="line">Next: ${esc(next[1])}, ${money(next[0])}</div>` : '');
      }).join('') + (ok ? '' : '<div class="note">要改装，请站到车旁，或把车停进你的车库。</div>'), bank());
    }
    if (h[0] === 'mycar') {
      const x = mine[Number(h[1])];
      if (!x) return page('已失效', '<div class="empty">这辆车已被移除。</div>');
      if (x.wrecked)  // insurance (v1.9): a wreck comes back only through a claim
        return page(x.name, hero(photo(x.key), x.name) + `<div class="line">${esc(x.model)}</div><div class="price">已损毁</div>` +
          btn('申请理赔 · ' + money(x.claim), `confirm2(this, () => ask('garage','claim','${x.i}:${x.key}','正在申请理赔'), '再按一次确认理赔')`) +
          '<div class="note">理赔后车会修好并送到你身边，保留喷漆和配件。理赔金为车价的 5%，最低 $500。</div>', bank());
      const kept = x.in ? (C.garages || []).find((g) => g.id === x.in) : null;
      const car = `${x.i}:${x.key}`;
      return page(x.name, hero(photo(x.key), x.name) + (x.model === x.name ? '' : `<div class="line">${esc(x.model)}</div>`) + `<div class="price">${esc(x.where)}</div>` +
        (x.near ? btn('改装店', `openShop('${car}')`) : '') +
        (x.tune && (x.near || x.in) ? row('#tune/' + x.i, '改装车间', x.tune.some((v) => v) ? '已改装' : '引擎、刹车、轮胎、车身') : '') +
        (kept ? btn('前往 ' + kept.name, `ask('garages','go',${JSON.stringify(kept.id).replace(/"/g, '&quot;')},'正在前往')`) : '') +
        (x.far ? btn('前往那里', `ask('garage','go','${car}','正在前往')`, x.near || kept ? 'sv-outline' : '') : '') +
        btn('召回车辆', `ask('garage','bring','${car}','正在召回')`, kept || x.near || x.far ? 'sv-outline' : '') +
        (!x.papers && x.papersFee > 0 ? btn('办理手续 · ' + money(x.papersFee), `confirm2(this, () => ask('garage','papers','${car}','Getting papers'), 'Press again to pay')`, 'sv-outline') : '') +
        btn('出售 · ' + money(x.sells), `confirm2(this, () => ask('garage','sell','${x.i}:${x.key}','正在出售'), '再按一次确认出售')`, 'sv-outline') +
        `<div class="note">${x.near ? '' : '上车或站到车旁才能打开改装店。'}${x.kind === 1 ? '“召回车辆”会把它放到你附近的开阔水域。' : ''}` +
        `${x.papers ? 'Sells for 60% of what you paid, or a little more if you got it cheap.' : 'Taken off the street, no papers: it counts as stolen, and sells for 10% of its price, $100,000 at most.' + (x.papersFee > 0 ? ' Papers make it legally yours.' : '')}</div>`, bank());
    }
    if (h[0] === 'cat') {
      const list = dealer.filter((x) => x.cat === h[1]).sort((a, b) => a.price - b.price);
      return page(h[1], list.map((x) => card({ href: '#car/' + x.id, photo: photo(x.id), title: x.name, price: money(x.price), line: x.cat })).join(''), `${list.length} 款车型`);
    }
    if (h[0] === 'garage')
      return page('我的车库', mine.map((x) => card({ href: '#mycar/' + x.i, photo: photo(x.key), title: x.name, price: x.where, line: x.model === x.name ? '' : x.model })).join('') ||
        none('你买下的车都会列在这里，不管停在哪儿。按一下就能把车召到身边。', '去看看车行'), bank());
    const cats = groups(dealer, 'cat');
    page('汽车', row('#garage', '我的车库', mine.length) + '<div class="sec">车行</div>' +
      [...cats].map(([k, v]) => row('#cat/' + encodeURIComponent(k), k, v.length)).join(''), bank());
  },

  // ---- Furniture ----
  furniture(h) {
    // What a piece is for once it's placed (the mod's own rules: homes.cpp isBedModel, seatWord, wardrobeWord)
    const furnUse = (x) => {
      const m = (x.id + ' ' + x.name).toLowerCase();
      if (x.id.includes('_bed_') && !x.id.includes('dog_bed') && !x.id.includes('crib')) return '床：可以一觉睡到天亮，白天也能小睡（E / 十字键右）。';
      if (!/wardrobe|drawers_unit|cabinet_drawers|dresser|closet|armoire|drawer_/.test(x.id) || /tool_drawer|rob_drawers|rub_drawers|plastic/.test(x.id)) {
        if (x.cat === '椅子' || x.cat === '沙发' || (/sofa|chair|stool|bench|couch|seat|settee|lounger/.test(m) && !/wheelchair|chairlift|highchair|massage/.test(m)))
          return '座椅：可以坐下（E / 十字键右）。';
        return '';
      }
      return '衣柜：在这里换上已保存的套装，长按可保存当前穿着（E / 十字键右）。';
    };
    if (!FURN) { page('家具', '<div class="empty">正在打开展厅…</div>'); loadFurniture(); return; }
    const all = FURN;
    const where = C.inHome ? `Shopping for ${C.inHome}` : '请进入你自己的住宅后再购买';
    const pic = (x) => APP.photos + x.id + '.jpg';
    const enc = encodeURIComponent;
    // one tile a design: its first colour's picture, what it costs, how many colours
    const designs = (list) => [...groups(list, 'design').values()];
    const name = (v) => v.length > 1 ? v[0].name.replace(/, [^,]*$/, '') || v[0].name : v[0].name;
    if (h[0] === 'item') {
      const x = all.find((y) => y.id === h[1]);
      if (!x) return page('已失效', '');
      const same = all.filter((y) => y.design === x.design && y.kind === x.kind);
      let b = hero(pic(x), x.name) + `<div class="line">${esc(x.kind)}</div><div class="price">${money(x.price)}</div>`;
      b += C.inHome
        ? btn('在房间里看看', `seeInRoom('${x.id}')`) + btn('Buy · ' + money(x.price), `confirm2(this, () => ask('homes','furn','${x.id}','正在购买'), '再按一次确认购买')`, 'sv-outline')
        : '<div class="note">请先进入你自己的住宅：可以在房间里看过再买。</div>';
      if (same.length > 1) b += `<div class="sec">${same.length} looks</div>` + swatches(same, x, (y) => 'item/' + y.id, (y) => y.name);
      if (C.inHome) b += '<div class="note">先到房间里看看摆放效果，再在那里购买。在这里买的会先收进储物间，用<b>布置房屋</b>把它摆到位置上。</div>';
      const use = furnUse(x);
      if (use) b += '<div class="note">' + use + '</div>';
      page(x.name, b, where);
      return;
    }
    if (h[0] === 'kind') {
      const list = designs(all.filter((x) => x.cat === h[1] && x.kind === h[2]));
      const wall = WALL_OF.has(h[2]);  // pictures, posters, books: known by how they look, three across
      return page(h[2], tiles(list.map((v) => tile({ href: '#item/' + v[0].id, photo: pic(v[0]), title: wall ? '' : name(v), price: money(v[0].price), line: v.length > 1 ? `${v.length} looks` : '' })), wall ? 'three' : ''),
        `${list.length} design${list.length === 1 ? '' : 's'} · ${where}`);
    }
    const front = (v, k) => v.find((x) => x.id === FRONTS[k]) || v[Math.floor(v.length / 2)];
    if (h[0] === 'cat') {
      const kinds = groups(all.filter((x) => x.cat === h[1]), 'kind');
      return page(h[1], tiles([...kinds].map(([k, v]) => tile({ href: `#kind/${enc(h[1])}/${enc(k)}`, photo: pic(front(v, k)), title: k, line: `${designs(v).length} design${designs(v).length === 1 ? '' : 's'}` }))), where);
    }
    const cats = groups(all, 'cat');
    page('家具', tiles([...cats].map(([k, v]) => tile({ href: '#cat/' + enc(k), photo: pic(front(v, k)), title: k, line: `${v.length} pieces` }))), `${all.length.toLocaleString('en-US')} pieces · ${where}`);
  },

  // ---- Rearrange House: starts the free camera (the game does the rest) ----
  rearrange(h) {
    if (!C.inHome) return page('布置房屋', '<div class="empty">请先进入你名下的一处住宅。</div>');
    const st = C.storage || [];
    page('布置房屋',
      btn('开始布置', `startRearrange()`) +
      `<div class="note">手机会退回主屏幕：收起手机（按 B，键盘按 R）即可开始。之后你获得一个俯瞰住宅的自由镜头：可以移动、旋转和收起屋里任何东西（包括房屋自带的家具），也可以摆放你买的家具。</div>` +
      `<div class="sec">储物中 · ${st.length}</div>` +
      (st.map((x) => `<div class="row"><span class="grow">${esc(x.name)}</span><span class="r">${x.house ? '房屋自带' : '已购买'}</span></div>`).join('') ||
        '<div class="empty">储物里空空如也。你买的家具会先放在这里。</div>') +
      `<div class="sec">操作说明</div><div class="note">` +
      '飞行：左摇杆（WASD）。上升/下降：RT / LT（空格 / Q）。视角：右摇杆（鼠标）。<br>' +
      'A（回车、鼠标左键）：拾起，再按下放下。LB / RB（Z / X）：旋转。<br>' +
      'X（Delete）：收进储物。Y（Tab）：打开储物。B（Esc）：放回去，或结束布置。</div>', C.inHome);
  },

  // ---- Businesses ----
  biz(h) {
    const all = C.biz || [];
    if (h[0] === 'books') return booksView(h);
    if (h[0] === 'place') {
      const x = all.find((y) => y.id === h[1]);
      if (!x) return page('已失效', '');
      const id = JSON.stringify(x.id).replace(/"/g, '&quot;');
      let b = hero(APP.photos + x.id + '.jpg', x.name) + `<div class="line">${esc(x.cat)} · ${esc(x.area)}</div>` +
        `<div class="price">${x.owned ? 'Yours' : money(x.price)}</div><div class="note">Makes about ${money(x.income)} an in-game day, at midnight, into BuckMe${eco().mode ? ', after its running costs. Weekends and luck move it' : ''}.</div>` + market(x.area);
      if (x.owned) {
        if (x.costs) b += `<div class="line">Takes ${money(x.takes)} · costs ${money(x.costs)} a day</div>`;
        b += owesLine('biz', x);
        // more to do (v1.13): upgrades, restock runs
        b += `<div class="line">等级 ${x.lvl || 0} / 3${x.boost ? ` · 已补货，剩余 ${x.boost} 天` : ''}</div>`;
        // v1.17: rating and delivery shifts (worked at the business's door, not here)
        const rep = x.rep == null ? 30 : x.rep, pct = rep - 30;
        b += `<div class="line">评分 ${'★'.repeat(Math.floor(rep / 10))}${rep % 10 >= 5 ? '½' : ''} ${(rep / 10).toFixed(1)} / 5 · 收入 ${pct >= 0 ? '+' : ''}${pct}%</div>`;
        const pr = x.prices == null ? 1 : x.prices;
        b += `<div class="line">定价：${['低价', '正常', '高价'][pr]}${pr === 0 ? ' · 便宜 15%，顾客喜欢（每天 +0.1 星）' : pr === 2 ? ' · 贵 20%，顾客有怨言（每天 -0.1 星）' : ''}</div>`;
        if (x.shift) b += `<div class="note">送货班次：${esc(x.shift)}。跟着地图上的标记走。</div>`;
        else b += `<div class="note">上送货班次：在该产业的一扇门前按住 E（手柄按十字键右）。准时送达会提高评分，收入也随之上涨。</div>`;
        if (x.run) b += `<div class="note">补货之旅：${esc(x.run)}。跟着地图上的粉色货车走。</div>`;
        b += btn('前往那里', `ask('biz','go',${id},'正在前往')`);
        if (x.run) b += btn('取消补货之旅', `confirm2(this, () => ask('biz','cancelrun',${id},'正在取消'), '再按一次确认取消')`, 'sv-outline');
        else if (!x.boost && !x.mgr) b += btn('补货之旅 · 3 天收入 +50%', `ask('biz','restock',${id},'正在开始')`, 'sv-outline');
        b += [0, 1, 2].filter((k) => k !== pr).map((k) => btn(`调价为${['低价', '正常', '高价'][k]}`, `ask('biz','price${k}',${id},'正在调价')`, 'sv-outline')).join('');
        b += x.mgr ? `<div class="line">Manager: keeps it stocked, ${x.wage ? `paid ${money(x.wage)} a day` : '抽成收入的 25%'}</div>` + btn('辞退经理', `confirm2(this, () => ask('biz','fire',${id},'正在辞退'), '再按一次确认辞退')`, 'sv-outline')
                   : btn('Hire a manager · keeps it stocked · ' + (x.wage ? money(x.wage) + ' a day' : '25%'), `confirm2(this, () => ask('biz','hire',${id},'正在聘请'), 'Press again to hire')`, 'sv-outline');
        if (x.up) b += btn('升级 · ' + money(x.up) + ' · 收入 +20%', `confirm2(this, () => ask('biz','upgrade',${id},'正在升级'), '再按一次确认升级')`, 'sv-outline');
        b += btn('Sell for ' + money(x.sells || 0), `confirm2(this, () => ask('biz','sell',${id},'正在出售'))`, 'sv-destructive');
      } else {
        b += btn('Buy · ' + money(x.price), `confirm2(this, () => ask('biz','buy',${id},'正在购买'), '再按一次确认购买')`) + loanBtn('biz', 'loan', x, id) + btn('前往那里', `ask('biz','go',${id},'正在前往')`, 'sv-outline') +
          btn(x.map ? '从地图上移除' : '在地图上标出', `ask('biz','map',${id},'正在标记')`, 'sv-outline');
      }
      return page(x.name, b, bank());
    }
    if (h[0] === 'mine') return page('我的产业', all.filter((x) => x.owned).map(bizCard).join('') || none('你买下的产业会列在这里：定价、升级、经理、送货。'), `${money(C.bizIncome || 0)} a day`);
    if (h[0] === 'cat') {
      const list = all.filter((x) => !x.owned && x.cat === h[1]).sort((a, b) => a.price - b.price);
      return page(h[1], list.map(bizCard).join(''), `${list.length} for sale`);
    }
    const cats = groups(all.filter((x) => !x.owned), 'cat');
    page('产业', row('#mine', '我的产业', all.filter((x) => x.owned).length) + booksRow() + `<div class="sec">For Sale</div>` +
      [...cats].map(([k, v]) => row('#cat/' + encodeURIComponent(k), k, v.length)).join(''), `每天收入 ${money(C.bizIncome || 0)} · ${bank()}`);
  },
};

// ---- Boutique: the game's whole wardrobe catalogue, the pieces no store sells too, into the wardrobe of the lead you play ----
let CL = null;  // clothes.json, read once: [{i item, n name, c category, w 'M' or 'F', p price}]
async function loadClothes() {
  try { CL = JSON.parse(await readData('clothes')); } catch (e) { CL = []; phone.log('clothes: ' + e); }
  // "Bucket Hat (Black Woven)": the piece, and its colour (v1.21: one tile a piece, its colours on its page)
  for (const x of CL) { const m = /^(.*\S)\s*\(([^()]*)\)$/.exec(x.n); x.b = m ? m[1] : x.n; x.col = m ? m[2] : ''; }
  render();
}
const LEAD = { M: '杰森', F: '露西娅' };
const RACKS = ['T-Shirts & Tops', 'Shirts', 'Dresses', 'Jackets & Coats', 'Hoodies', 'Sweatshirts', 'Vests & Gilets', 'Sports Tops', 'Pants', 'Shorts', 'Skirts', 'Leggings', 'Shoes', 'Socks', 'Swimsuits', 'Bras & Bikini Tops',
  'Bikini Bottoms & Leggings', 'Leggings & Briefs', 'Unitards & Suits', 'Hats & Caps', 'Glasses', 'Watches', 'Necklaces & Chains', 'Earrings & Piercings', 'Bracelets', 'Rings', 'Grills', 'Gloves', 'Headphones & Earbuds', 'Masks', 'Helmets', 'Body Armor'];
VIEWS.boutique = function (h) {
  if (!CL) { page('精品服饰', '<div class="empty">正在打开衣柜…</div>'); loadClothes(); return; }
  const who = C.clothesWho || '';
  const playing = who ? `当前角色：${LEAD[who]}` : '用杰森或露西娅游玩时才能购买';
  if (h[0] === 'piece') {
    const x = CL.find((y) => y.i === h[1]);
    if (!x) return page('已失效', '');
    const mine = x.w === who;
    if (x.o) {  // from a clothes pack: Vice Living keeps it, so it's put on and taken off here
      const got = (C.clothesMine || []).includes(x.i), on = (C.clothesOn || []).includes(x.i);
      return page(x.n, hero(APP.photos + x.i + '.jpg', x.n) + `<div class="line">${esc(x.c)} · for ${LEAD[x.w]}</div>` +
        (got ? `<div class="price">${on ? 'Wearing it' : 'Yours'}</div>` : `<div class="price">${money(x.p)}</div>`) + (x.d ? `<div class="line">${esc(x.d)}</div>` : '') +
        (!mine ? `<div class="note">This is ${LEAD[x.w]}'s. Play as ${LEAD[x.w]} to ${got ? 'wear' : 'buy'} it.</div>`
          : !got ? btn('试穿', `tryOn('${x.i}')`) + btn('Buy · ' + money(x.p), `confirm2(this, () => ask('clothes','buy','${x.i}','正在购买'), '再按一次确认购买')`, 'sv-outline')
          : on ? btn('脱下', `ask('clothes','takeoff','${x.i}','Changing')`, 'sv-outline') : btn('穿上', `ask('clothes','wear','${x.i}','Changing')`)) +
        '<div class="note">自创款：商店里买不到，也没有改动游戏本体。读档或切换角色后仍会穿着。</div>', bank());
    }
    const same = CL.filter((y) => !y.o && y.w === x.w && y.c === x.c && y.b === x.b);
    const got = (C.clothesMine || []).includes(x.i), worn = same.filter((y) => (C.clothesMine || []).includes(y.i));
    page(x.b, hero(APP.photos + x.i + '.jpg', x.n) + `<div class="line">${x.col ? `<b>${esc(x.col)}</b> \u00b7 ` : ''}${esc(x.c)} \u00b7 for ${LEAD[x.w]}</div><div class="price">${got ? 'Yours' : money(x.p)}</div>` +
      (!mine ? `<div class="note">This is ${LEAD[x.w]}'s. Play as ${LEAD[x.w]} to buy it.</div>`
        : got ? btn('穿上', `ask('clothes','wear','${x.i}','Changing')`)
        : btn('试穿', `tryOn('${x.i}')`) + btn('Buy \u00b7 ' + money(x.p), `confirm2(this, () => ask('clothes','buy','${x.i}','正在购买'), '再按一次确认购买')`, 'sv-outline')) +
      (same.length > 1 ? `<div class="sec">${same.length} colors${worn.length && mine ? ` \u00b7 ${worn.length} yours` : ''}</div>` + swatches(same, x, (y) => 'piece/' + y.i, (y) => y.col || y.n) : '') +
      '<div class="note">试穿可以先穿上再付款；离开时你自己的衣服会自动换回来。买下后会进入衣柜：在这里、家里的衣柜或服装店里都能换上。</div>', bank());
    return;
  }
  if (h[0] === 'cat') {
    const list = [...groups(CL.filter((x) => x.w === h[1] && x.c === h[2] && !x.o), 'b')].sort((a, b) => a[0].localeCompare(b[0]));
    return page(h[2], tiles(list.map(([b, v]) => tile({ href: '#piece/' + v[0].i, photo: APP.photos + v[0].i + '.jpg', title: b, price: money(v[0].p), line: v.length > 1 ? `${v.length} colors` : '' }))),
      `${LEAD[h[1]]} · ${list.length} 件 · ${bank()}`);
  }
  if (h[0] === 'own') {
    const tag = (x) => (C.clothesOn || []).includes(x.i) ? '正在穿着' : (C.clothesMine || []).includes(x.i) ? '已有' : money(x.p);
    const list = CL.filter((x) => x.o && x.w === h[1]);
    return page('自创款', tiles(list.map((x) => tile({ href: '#piece/' + x.i, photo: APP.photos + x.i + '.jpg', title: x.n, price: tag(x) }))), `${LEAD[h[1]]} · ${bank()}`);
  }
  if (h[0] === 'who') {
    const cats = groups(CL.filter((x) => x.w === h[1] && !x.o), 'c'), at = (k) => (RACKS.indexOf(k) + 1) || 99;
    return page(LEAD[h[1]] + "'s Clothes", tiles([...cats].sort((a, b) => at(a[0]) - at(b[0]) || a[0].localeCompare(b[0])).map(([k, v]) =>
      tile({ href: '#cat/' + h[1] + '/' + encodeURIComponent(k), photo: APP.photos + v[Math.floor(v.length / 2)].i + '.jpg', title: k, line: v.length === 1 ? '1 piece' : `${v.length} pieces` }))), playing);
  }
  const order = who === 'F' ? ['F', 'M'] : ['M', 'F'];
  const own = order.map((w) => [w, CL.filter((x) => x.o && x.w === w).length]).filter(([, n]) => n);
  page('精品服饰', (own.length ? '<div class="sec">自创款</div>' + own.map(([w, n]) => row('#own/' + w, LEAD[w] + ' 的自创款', n)).join('') + '<div class="sec">全部衣柜</div>' : '') + order.map((w) => row('#who/' + w, LEAD[w] + "'s Clothes", CL.filter((x) => x.w === w).length)).join('') +
    '<div class="note">收录游戏衣柜里的全部单品，商店买不到的也在内。买下的单品直接进入你当前角色的衣柜。</div>', playing + ' · ' + bank());
};

// ---- Pets (2026-12-20): animals for your homes, shared by Jason and Lucia ----
let PL = null;  // pets.json, read once: [{m model, n name, c category, p price, f fights}]
async function loadPets() {
  try { PL = JSON.parse(await readData('pets')); } catch (e) { PL = []; phone.log('pets: ' + e); }
  render();
}
const PET_CATS = ['狗', '猫', '鸟', '小型宠物', '爬行动物', '农场动物'];
// Naming (asked 2026-12-20): before buying, or any time after. The name page has a text box (a keyboard types into it once
// it's pressed) and a letter grid for the D-pad / controller, plus ready names to pick from.
let PET_DRAFT = {};  // 'buy:<model>' or 'pet:<i>' -> the name being made
const PET_IDEAS = ['Max', 'Luna', 'Rocky', 'Bella', 'Duke', 'Daisy', 'Bruno', 'Coco', 'Zeus', 'Roxy', 'Tank', 'Lola', 'Biscuit', 'Peanut', 'Mango', 'Kiwi', 'Buddy', 'Scout', 'Pepper', 'Mochi', 'Ziggy', 'Clover', 'Sunny', 'Pickles'];
const petClean = (v) => String(v || '').replace(/[^A-Za-z0-9 '\-]/g, '').replace(/ {2,}/g, ' ').replace(/^ /, '').slice(0, 16);
function petSet(key, v) { PET_DRAFT[key] = petClean(v); const n = document.getElementById('pet-name'); if (n) n.textContent = PET_DRAFT[key] || '—'; const t = document.getElementById('pet-type'); if (t && t.value !== PET_DRAFT[key]) t.value = PET_DRAFT[key]; }
function petKey(key, ch) {
  const v = PET_DRAFT[key] || '';
  if (ch === '<') return petSet(key, v.slice(0, -1));
  if (ch === '_') return petSet(key, v + ' ');
  // the first letter, and the first after a space, in capitals
  petSet(key, v + (v === '' || v.endsWith(' ') ? ch.toUpperCase() : ch.toLowerCase()));
}
function petDone(key) {
  const name = (PET_DRAFT[key] || '').trim();
  if (key.startsWith('pet:')) return askBack('pets', 'rename', key.slice(4) + ':' + name, name ? 'Naming ' + name : 'Picking a name');
  history.back();  // to the page it was opened from: a step forward made Back come here again
}
VIEWS.pets = function (h) {
  if (!PL) { page('宠物', '<div class="empty">正在打开宠物店…</div>'); loadPets(); return; }
  const mine = C.pets || [];
  const photo = (m) => APP.photos + m + '.jpg';
  if (h[0] === 'name') {  // name/<buy|pet>/<model|i>
    const key = h[1] + ':' + h[2];
    if (PET_DRAFT[key] === undefined) PET_DRAFT[key] = h[1] === 'pet' ? ((mine.find((y) => String(y.i) === h[2]) || {}).n || '') : '';
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    let b = `<div class="hero-name" id="pet-name" style="font-size:28px;font-weight:700;text-align:center;margin:8px 0 4px">${esc(PET_DRAFT[key] || '—')}</div>` +
      `<input id="pet-type" maxlength="16" value="${esc(PET_DRAFT[key] || '')}" placeholder="输入名字（键盘）" style="width:100%;font-size:18px;padding:8px;margin-bottom:8px" oninput="petSet('${key}', this.value)">` +
      '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">' +
      letters.map((c) => `<button class="sv-outline" style="padding:8px 0;font-size:18px" onclick="petKey('${key}','${c}')">${c}</button>`).join('') +
      `<button class="sv-outline" style="padding:8px 0;font-size:14px" onclick="petKey('${key}','_')">空格</button>` +
      `<button class="sv-outline" style="padding:8px 0;font-size:14px;grid-column:span 2" onclick="petKey('${key}','<')">⌫ 删除</button></div>` +
      btn('完成', `petDone('${key}')`) +
      '<div class="sec">或选一个</div>' + PET_IDEAS.map((n) => btn(n, `petSet('${key}','${n}');petDone('${key}')`, 'sv-outline')).join('') +
      '<div class="note">留空的话会帮你随机取一个名字。</div>';
    return page('取名', b);
  }
  // Coats (v1.21): each kind's own looks, as pictures. A photo that isn't there falls back to its number.
  const coats = (m, n, on, href) => tiles([...Array(n).keys()].map((k) => tile({ href: href(k), act: `event.preventDefault(); picked = '${href(k)}'; location.replace(picked)`,
    photo: photo(m + '.' + k), title: '毛色 ' + (k + 1), mark: String(k + 1), bare: true, on: k === on })), 'swatches');
  if (h[0] === 'groom') {  // groom/<i>/<coat>
    const x = mine.find((y) => String(y.i) === h[1]), k = x && PL.find((y) => y.m === x.m);
    if (!k) return page('已失效', '');
    const on = h[2] === undefined ? Math.max(0, x.o) : Number(h[2]);
    return page('宠物美容师', hero(photo(x.m + '.' + on), x.n, photo(x.m)) + `<div class="price">Coat ${on + 1}</div>` +
      (on === x.o ? '<div class="note">What ' + esc(x.n) + ' has now.</div>' : btn('换上这种毛色 · $120', `confirm2(this, () => ask('pets','coat','${x.i}:${on}','Off to the groomer'), 'Press again to pay')`)) +
      `<div class="sec">${k.o} coats</div>` + coats(x.m, k.o, on, (c) => `#groom/${x.i}/${c}`), bank());
  }
  if (h[0] === 'move') {  // move/<i>: any home of yours
    const x = mine.find((y) => String(y.i) === h[1]);
    if (!x) return page('已失效', '');
    return page('Move ' + x.n, (C.petHomes || []).filter((y) => y[1] !== x.h).map((y) => btn(y[1], `askBack('pets','moveto','${x.i}:${esc(y[0])}','Moving')`, 'sv-outline')).join('') ||
      '<div class="empty">你没有别的住宅可以让宠物住。</div>', x.h ? 'Lives at ' + x.h : '');
  }
  if (h[0] === 'pet') {
    const x = mine.find((y) => String(y.i) === h[1]);
    if (!x) return page('已失效', '');
    const kind = PL.find((y) => y.m === x.m) || {};
    let b = hero(photo(kind.o > 1 && x.o >= 0 ? x.m + '.' + x.o : x.m), x.n, photo(x.m)) + `<div class="line">${esc(x.k)}</div>` +
      `<div class="price">${x.a ? '跟着你' : '在 ' + esc(x.h)}</div>` +
      (x.f ? '<div class="note">会帮你打架，但不会受伤。</div>' : '');
    b += x.a ? (x.h ? btn('送 ' + x.n + ' 回家', `ask('pets','home','${x.i}','正在送回家')`) : '<div class="note">它还没有家：买一处住宅，' + esc(x.n) + ' 就会住在那里。</div>')
             : btn('把 ' + x.n + ' 叫过来', `ask('pets','along','${x.i}','正在呼唤')`);
    if (C.inHome && C.inHome !== x.h) b += btn('住进 ' + C.inHome, `ask('pets','movehere','${x.i}','正在搬家')`, 'sv-outline');
    if (kind.o > 1) b += row('#groom/' + x.i, '毛色', x.o >= 0 ? `${x.o + 1} of ${kind.o}` : kind.o + ' to choose from');
    if ((C.petHomes || []).some((y) => y[1] !== x.h)) b += row('#move/' + x.i, '搬到另一处住宅', '');
    b += btn('给 ' + x.n + ' 改名', `PET_DRAFT['pet:${x.i}']=undefined;location.hash='#name/pet/${x.i}'`, 'sv-outline');
    b += btn('送人', `confirm2(this, () => ask('pets','rehome','${x.i}','正在送走'), '再按一次确认送人')`, 'sv-destructive');
    b += '<div class="note">靠近宠物时按 E / 十字键右可以抚摸它。长按可以送它回家或让它跟着你（最多同时带 3 只）。</div>';
    return page(x.n, b, bank());
  }
  if (h[0] === 'mine') {
    return page('我的宠物', mine.map((x) => card({ href: '#pet/' + x.i, photo: photo(x.m), title: x.n, price: x.a ? '跟着你' : 'At ' + x.h, line: x.k })).join('') ||
      none('你的宠物列在这里：可以改名、送回家或带在身边。', '去宠物店'), `${mine.length} pet${mine.length === 1 ? '' : 's'}`);
  }
  if (h[0] === 'kind') {
    const x = PL.find((y) => y.m === h[1]);
    if (!x) return page('已失效', '');
    const named = PET_DRAFT['buy:' + x.m] || '', coat = x.o > 1 ? Number(h[2] || 0) : '';
    return page(x.n, hero(photo(x.o > 1 ? x.m + '.' + coat : x.m), x.n, photo(x.m)) + `<div class="line">${esc(x.c)}</div><div class="price">${money(x.p)}</div>` +
      btn(named ? '名字：' + named : '选个名字', `location.hash='#name/buy/${x.m}'`, 'sv-outline') +
      btn('Buy · ' + money(x.p), `confirm2(this, () => { ask('pets','buy','${x.m}:' + (PET_DRAFT['buy:${x.m}'] || '') + ':${coat}','正在购买'); PET_DRAFT['buy:${x.m}'] = ''; }, '再按一次确认购买')`) +
      (x.o > 1 ? `<div class="sec">${x.o} coats</div>` + coats(x.m, x.o, coat, (c) => `#kind/${x.m}/${c}`) : '') +
      `<div class="note">${x.f ? '会站在你这边帮你打架。' : ''}它不会受伤，也不会跑丢。` +
      (C.inHome ? `它住在 ${esc(C.inHome)}，现在先跟着你。` : '它现在先跟着你，之后会住进你的第一处住宅。') + '</div>', bank());
  }
  if (h[0] === 'cat') {
    const list = PL.filter((x) => x.c === h[1]).sort((a, b) => a.p - b.p || a.n.localeCompare(b.n));
    return page(h[1], list.map((x) => card({ href: '#kind/' + x.m, photo: photo(x.m), title: x.n, price: money(x.p), line: x.f ? '会帮你打架' : '' })).join(''), `${list.length} 只出售 · ${bank()}`);
  }
  const cats = groups(PL, 'c');
  page('宠物', row('#mine', '我的宠物', mine.length) + '<div class="sec">宠物店</div>' +
    PET_CATS.filter((k) => cats.has(k)).map((k) => row('#cat/' + encodeURIComponent(k), k, cats.get(k).length)).join('') +
    '<div class="note">宠物同时属于杰森和露西娅。它可以住在你的住宅里，也可以跟着你、坐你的车，而且永远不会受伤。</div>', bank());
};

// Selling: press twice.
// Buying and selling take two presses: a detail page opens with its first button chosen, so one press too many
// would otherwise spend real BuckMe money.
// After 4 s unpressed the button goes back to what it said, where it is: the whole page used to be drawn again, which
// moved the highlight off it to the page's first button (2026-12-18).
function confirm2(el, fn, text) {
  // The second press has to be a press of its own: not a bounce, nor one press told twice.
  if (el.dataset.armed) { if (Date.now() - Number(el.dataset.armed) >= 300) fn(); return; }
  const was = el.textContent;
  el.dataset.armed = String(Date.now());
  // What comes after the button's first "·" (the price) stays; a button without one says only the new text.
  const price = was.replace(/^Sell for /, '· ').split('· ').slice(1).join('· ');
  el.textContent = (text || '再按一次确认出售') + (price ? ' · ' + price : '');
  setTimeout(() => { delete el.dataset.armed; el.textContent = was; }, 6000);
}

load();
// A change in the game (money, a car moved) draws the page again: the highlight stays where it was, on a link by where it
// goes, on a button by its place on the page (buttons have no href: it used to jump to the first one).
setInterval(() => {
  if (busy) return;
  readData('catalog').then((t) => {
    if (C && t === catText) return;
    C = JSON.parse(t); catText = t;
    const a = document.activeElement, f = a && a.getAttribute && a.getAttribute('href'), act = a && a.getAttribute && a.getAttribute('onclick');
    const all = () => [...document.querySelectorAll('#app a, #app button')];
    const on = a ? all().includes(a) : false, y = window.scrollY;
    render();
    // The same button when it's still there. Otherwise the page's first one: after buying a home, the button in the old
    // one's place was "Rent it out" (v1.21).
    const e = f ? document.querySelector(`#app [href="${f}"]`) : on ? sameButton(act) || all()[0] : null;
    // The page kit moves its highlight to [autofocus] once it sees its old element gone (its MutationObserver): e.focus()
    // alone doesn't reach it.
    if (e) { document.querySelectorAll('#app [autofocus]').forEach((x) => x.removeAttribute('autofocus')); e.setAttribute('autofocus', 'keep'); }
    window.scrollTo(0, y);
  }).catch(() => {});
}, 6000);
