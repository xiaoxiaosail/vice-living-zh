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
// (catalog, results, clothes, pets, modshop; requests to append to). No phone-kit, no copies, no other way round.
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
        if (r.seq === seq) { toast(r.text); away = /^请?收起手机/.test(r.text); gone = act === 'sell' && /^正在出售/.test(r.text); break; }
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
}

// Rearrange House starts once the phone is put away: back to the phone's home screen, where B (R) puts it away.
async function startRearrange() {
  await ask('homes', 'rearrange', 'x', '正在开始');
  phone.close();
}

let toastTimer = 0;
function toast(t) {
  const el = $('#toast');
  el.textContent = t;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 3500);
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
function row(href, title, right) {
  return `<a class="row" href="${href}"><span class="grow">${esc(title)}</span><span class="r">${esc(right ?? '')}</span><span class="chev">›</span></a>`;
}
function btn(label, onclick, cls = '') {
  return `<button class="sv-button sv-block ${cls}" onclick="${onclick}">${esc(label)}</button>`;
}
// B back to a list puts the highlight on the item you opened from it, not on the list's first item (2026-12-18): the item
// highlighted last on each page is kept, and marked autofocus when the page is drawn again (the SDK focuses that).
const lastFocus = {};
phone.on('focus', (el) => { const h = el && el.getAttribute && el.getAttribute('href'); if (h) lastFocus[location.hash] = h; });
function page(title, body, sub) {
  $('#app').innerHTML = `<header class="hd"><h1>${esc(title)}</h1>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</header>${body}`;
  const want = lastFocus[location.hash];
  const back = want ? [...document.querySelectorAll('#app [href]')].find((e) => e.getAttribute('href') === want) : null;
  if (back) back.setAttribute('autofocus', '');
  const first = back || $('#app a, #app button');
  if (first) first.focus();
  window.scrollTo(0, 0);
  if (back) back.scrollIntoView({ block: 'center' });
}
function bank() {
  if (!C || !(C.bank >= 0)) return '';
  return 'BuckMe ' + money(C.bank) + (C.leonida >= 0 ? ' \u00b7 银行 ' + money(C.leonida) : '');  // Leonida Account, when it's in
}
function groups(list, key) {
  const m = new Map();
  for (const x of list) { const k = x[key] || '其他'; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return m;
}
function hero(photo, title) {
  return `<div class="hero">${photo ? `<img src="${esc(photo)}" onerror="this.remove()">` : ''}<span>${esc((title || '?')[0])}</span></div>`;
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
      if (e) { document.querySelectorAll('#app [autofocus]').forEach((x) => x.removeAttribute('autofocus')); e.setAttribute('autofocus', ''); window.scrollTo(0, y); }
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
function homeCard(x) {
  return card({ href: '#home/' + x.id, photo: APP.photos + x.id + '.jpg', title: x.name,
    price: x.owned ? (x.rented ? '已拥有 · 出租中，每天 ' + money(x.rent) : '已拥有') : money(x.price), line: `${x.kind}，${x.rooms} 间房，${x.m2} m² · ${x.area}` });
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
        '<div class="note">停进来的车会连同喷漆和配件一起保存，不占游戏世界，直到你把它们取出来。</div>';
    }
    return page(x.name, b, bank());
  }
  if (h[0] === 'mygar') return page('我的车库', all.filter((x) => x.owned).map(garageCard).join('') || '<div class="empty">还没有。</div>', bank());
  if (h[0] === 'garea') {
    const list = all.filter((x) => !x.owned && !x.home && (h[1] === '*' || x.region === h[1])).sort((a, b) => a.price - b.price);
    return page(h[1] === '*' ? '全部车库' : h[1], list.map(garageCard).join(''), `${list.length} 处出售，价格从低到高`);
  }
  const mine = all.filter((x) => x.owned).length, sale = all.filter((x) => !x.owned && !x.home);
  const reg = groups(sale, 'region');
  page('车库', row('#mygar', '我的车库', mine) + row('#garea/*', '全部车库', sale.length) +
    '<div class="sec">按区域</div>' + [...reg].map(([k, v]) => row('#garea/' + encodeURIComponent(k), k, v.length)).join(''), bank());
}
const VIEWS = {
  realestate(h) {
    const homes = C.homes || [];
    if (['garages', 'gar', 'mygar', 'garea'].includes(h[0])) return garagesView(h);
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
        b += `<div class="price">已拥有${x.repair < 100 ? ` · 已修缮 ${x.repair}%` : ''}${x.rented ? ' · 出租中' : ''}</div>`;
        if (x.rented) {  // renting out (v1.13): tenants live there, so no going in
          b += `<div class="note">租客每个游戏日午夜支付 ${money(x.rent)}。</div>` +
            btn('走到屋外', `ask('homes','go',${id},'正在走到屋外')`) +
            btn('停止出租', `confirm2(this, () => ask('homes','unrent',${id},'正在请租客搬走'), '再按一次：租客将搬走')`, 'sv-outline');
        } else {
          b += btn('回家', `ask('homes','enter',${id},'正在回家')`) + btn('走到屋外', `ask('homes','go',${id},'正在走到屋外')`, 'sv-outline');
          if (!x.story) b += btn('出租 · 每天 ' + money(x.rent), `confirm2(this, () => ask('homes','rent',${id},'正在寻找租客'), '再按一次：出租期间不能进入')`, 'sv-outline');
        }
        b += btn(x.sells ? '出售 · 得 ' + money(x.sells) : '出售 · 得 70%', `confirm2(this, () => ask('homes','sell',${id},'正在出售'))`, 'sv-destructive');
      } else {
        b += `<div class="price">${money(x.price)}</div>` +
          btn('购买 · ' + money(x.price), `confirm2(this, () => ask('homes','buy',${id},'正在购买'), '再按一次确认购买')`) +
          btn('买下（待翻修）· ' + money(x.fixer), `confirm2(this, () => ask('homes','fixer',${id},'正在购买'), '再按一次确认购买')`, 'sv-outline') +
          btn('看看内部', `ask('homes','look',${id},'正在进入')`, 'sv-outline') +
          btn('前往那里', `ask('homes','go',${id},'正在前往')`, 'sv-outline');
      }
      return page(x.name, b, bank());
    }
    if (h[0] === 'mine') return page('我的住宅', homes.filter((x) => x.owned).map(homeCard).join('') || '<div class="empty">还没有。</div>', bank());
    if (h[0] === 'area') {
      const list = homes.filter((x) => !x.owned && (h[1] === '*' || x.region === h[1])).sort((a, b) => a.price - b.price);
      return page(h[1] === '*' ? '全部房源' : h[1], list.map(homeCard).join(''), `${list.length} 处出售，价格从低到高`);
    }
    const mine = homes.filter((x) => x.owned).length;
    const reg = groups(homes.filter((x) => !x.owned), 'region');
    let b = row('#mine', '我的住宅', mine) + row('#area/*', '全部房源', homes.length - mine) +
      row('#garages', '车库', (C.garages || []).filter((g) => !g.owned && !g.home).length);
    b += '<div class="sec">按区域</div>' + [...reg].map(([k, v]) => row('#area/' + encodeURIComponent(k), k, v.length)).join('');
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
    if (h[0] === 'mycar') {
      const x = mine[Number(h[1])];
      if (!x) return page('已失效', '<div class="empty">这辆车已被移除。</div>');
      if (x.wrecked)  // insurance (v1.9): a wreck comes back only through a claim
        return page(x.name, hero(photo(x.key), x.name) + `<div class="line">${esc(x.model)}</div><div class="price">已损毁</div>` +
          btn('申请理赔 · ' + money(x.claim), `confirm2(this, () => ask('garage','claim','${x.i}:${x.key}','正在申请理赔'), '再按一次确认理赔')`) +
          '<div class="note">修好后送到你身边，保留喷漆和配件。理赔费用为原价的 5%。</div>', bank());
      const kept = x.in ? (C.garages || []).find((g) => g.id === x.in) : null;
      const car = `${x.i}:${x.key}`;
      return page(x.name, hero(photo(x.key), x.name) + `<div class="line">${esc(x.model)}</div><div class="price">${esc(x.where)}</div>` +
        (x.near ? btn('改装店', `openShop('${car}')`) : '') +
        (kept ? btn('前往 ' + kept.name, `ask('garages','go',${JSON.stringify(kept.id).replace(/"/g, '&quot;')},'正在前往')`) : '') +
        (x.far ? btn('前往那里', `ask('garage','go','${car}','正在前往')`, x.near || kept ? 'sv-outline' : '') : '') +
        btn('召回车辆', `ask('garage','bring','${car}','正在召回')`, kept || x.near || x.far ? 'sv-outline' : '') +
        btn('出售 · 得 ' + money(x.sells), `confirm2(this, () => ask('garage','sell','${x.i}:${x.key}','正在出售'), '再按一次确认出售')`, 'sv-outline') +
        `<div class="note">${x.near ? '' : '上车或站到车旁才能打开改装店。'}${x.kind === 1 ? '“召回车辆”会把它放到你附近的开阔水域。' : ''}` +
        `${x.papers ? '出售可得购入价的 60%。' : '街头顺来的车，没有手续：出售只得车价的 10%。'}</div>`, bank());
    }
    if (h[0] === 'cat') {
      const list = dealer.filter((x) => x.cat === h[1]).sort((a, b) => a.price - b.price);
      return page(h[1], list.map((x) => card({ href: '#car/' + x.id, photo: photo(x.id), title: x.name, price: money(x.price), line: x.cat })).join(''), `${list.length} 款车型`);
    }
    if (h[0] === 'garage')
      return page('我的车库', mine.map((x) => card({ href: '#mycar/' + x.i, photo: photo(x.key), title: x.name, price: x.where, line: x.model })).join('') ||
        '<div class="empty">还没有保存的车辆。</div>', bank());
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
    const all = C.furniture || [];
    const where = C.inHome ? `存入储物：${C.inHome}` : '进入你名下的住宅后才能购买';
    if (h[0] === 'item') {
      const x = all.find((y) => y.id === h[1]);
      if (!x) return page('已失效', '');
      page(x.name, hero(APP.photos + x.id + '.jpg', x.name) + `<div class="line">${esc(x.cat)}</div><div class="price">${money(x.price)}</div>` +
        (C.inHome ? btn('购买 · ' + money(x.price), `confirm2(this, () => ask('homes','furn','${x.id}','正在购买'), '再按一次确认购买')`) : '<div class="note">请先进入你名下的一处住宅：家具会存入这处住宅的储物。</div>'), where);
      if (C.inHome) $('#app').insertAdjacentHTML('beforeend', '<div class="note">家具会存入储物。打开 <b>布置房屋</b> 即可把它摆到想要的位置。</div>');
      const use = furnUse(x);
      if (use) $('#app').insertAdjacentHTML('beforeend', '<div class="note">' + use + '</div>');
      return;
    }
    if (h[0] === 'cat') {
      const list = all.filter((x) => x.cat === h[1]).sort((a, b) => a.price - b.price);
      return page(h[1], list.map((x) => card({ href: '#item/' + x.id, photo: APP.photos + x.id + '.jpg', title: x.name, price: money(x.price), line: x.cat })).join(''), where);
    }
    const cats = groups(all, 'cat');
    page('家具', [...cats].map(([k, v]) => row('#cat/' + encodeURIComponent(k), k, v.length)).join(''), where);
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
    const bc = (x) => card({ href: '#place/' + x.id, photo: APP.photos + x.id + '.jpg', title: x.name,
      price: x.owned ? '已拥有 · 每天 ' + money(x.income) + (x.shift ? ' · 上班中' : x.run ? ' · 补货中' : x.boost ? ' · 已补货' : '') : money(x.price), line: `${x.cat} · ${x.area}` });
    if (h[0] === 'place') {
      const x = all.find((y) => y.id === h[1]);
      if (!x) return page('已失效', '');
      const id = JSON.stringify(x.id).replace(/"/g, '&quot;');
      let b = hero(APP.photos + x.id + '.jpg', x.name) + `<div class="line">${esc(x.cat)} · ${esc(x.area)}</div>` +
        `<div class="price">${x.owned ? '已拥有' : money(x.price)}</div><div class="note">每个游戏日午夜向 BuckMe 存入 ${money(x.income)}。</div>`;
      if (x.owned) {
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
        b += x.mgr ? `<div class="line">经理：负责补货，抽取 25% 收入</div>` + btn('辞退经理', `confirm2(this, () => ask('biz','fire',${id},'正在辞退'), '再按一次确认辞退')`, 'sv-outline')
                   : btn('聘请经理 · 自动补货 · 抽成 25%', `confirm2(this, () => ask('biz','hire',${id},'正在聘请'), '再按一次确认聘请')`, 'sv-outline');
        if (x.up) b += btn('升级 · ' + money(x.up) + ' · 收入 +20%', `confirm2(this, () => ask('biz','upgrade',${id},'正在升级'), '再按一次确认升级')`, 'sv-outline');
        b += btn('出售 · 得 70%', `confirm2(this, () => ask('biz','sell',${id},'正在出售'))`, 'sv-destructive');
      } else {
        b += btn('购买 · ' + money(x.price), `confirm2(this, () => ask('biz','buy',${id},'正在购买'), '再按一次确认购买')`) + btn('前往那里', `ask('biz','go',${id},'正在前往')`, 'sv-outline');
      }
      return page(x.name, b, bank());
    }
    if (h[0] === 'mine') return page('我的产业', all.filter((x) => x.owned).map(bc).join('') || '<div class="empty">还没有。</div>', `每天 ${money(C.bizIncome || 0)}`);
    if (h[0] === 'cat') {
      const list = all.filter((x) => !x.owned && x.cat === h[1]).sort((a, b) => a.price - b.price);
      return page(h[1], list.map(bc).join(''), `${list.length} 处出售`);
    }
    const cats = groups(all.filter((x) => !x.owned), 'cat');
    page('产业', row('#mine', '我的产业', all.filter((x) => x.owned).length) + `<div class="sec">待售</div>` +
      [...cats].map(([k, v]) => row('#cat/' + encodeURIComponent(k), k, v.length)).join(''), `每天收入 ${money(C.bizIncome || 0)} · ${bank()}`);
  },
};

// ---- Boutique: the game's whole wardrobe catalogue, the pieces no store sells too, into the wardrobe of the lead you play ----
let CL = null;  // clothes.json, read once: [{i item, n name, c category, w 'M' or 'F', p price}]
async function loadClothes() {
  try { CL = JSON.parse(await readData('clothes')); } catch (e) { CL = []; phone.log('clothes: ' + e); }
  render();
}
const LEAD = { M: '杰森', F: '露西娅' };
VIEWS.boutique = function (h) {
  if (!CL) { page('精品服饰', '<div class="empty">正在打开衣柜…</div>'); loadClothes(); return; }
  const who = C.clothesWho || '';
  const playing = who ? `当前角色：${LEAD[who]}` : '用杰森或露西娅游玩时才能购买';
  if (h[0] === 'piece') {
    const x = CL.find((y) => y.i === h[1]);
    if (!x) return page('已失效', '');
    const mine = x.w === who;
    page(x.n, hero(APP.photos + x.i + '.jpg', x.n) + `<div class="line">${esc(x.c)} · 适用：${LEAD[x.w]}</div><div class="price">${money(x.p)}</div>` +
      (mine ? btn('购买 · ' + money(x.p), `confirm2(this, () => ask('clothes','buy','${x.i}','正在购买'), '再按一次确认购买')`)
            : `<div class="note">这是${LEAD[x.w]}的衣物。请换成${LEAD[x.w]}再购买。</div>`) +
      '<div class="note">购买后直接进入衣柜。在自己家里对着衣柜或五斗柜，它会排在最前面（E / 十字键右）；服装店的试衣间里也能换。</div>', bank());
    return;
  }
  if (h[0] === 'cat') {
    const list = CL.filter((x) => x.w === h[1] && x.c === h[2]).sort((a, b) => a.n.localeCompare(b.n));
    return page(h[2], list.map((x) => card({ href: '#piece/' + x.i, photo: APP.photos + x.i + '.jpg', title: x.n, price: money(x.p) })).join(''), `${LEAD[h[1]]} · ${list.length} 件 · ${bank()}`);
  }
  if (h[0] === 'who') {
    const cats = groups(CL.filter((x) => x.w === h[1]), 'c');
    return page(LEAD[h[1]] + '的衣物', [...cats].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => row('#cat/' + h[1] + '/' + encodeURIComponent(k), k, v.length)).join(''), playing);
  }
  const order = who === 'F' ? ['F', 'M'] : ['M', 'F'];
  page('精品服饰', order.map((w) => row('#who/' + w, LEAD[w] + '的衣物', CL.filter((x) => x.w === w).length)).join('') +
    '<div class="note">收录游戏衣柜里的全部单品，商店买不到的也在内。买下的单品直接进入你当前角色的衣柜。</div>', playing + ' · ' + bank());
};

// ---- Pets (2026-12-20): animals for your homes, shared by Jason and Lucia ----
let PL = null;  // pets.json, read once: [{m model, n name, c category, p price, f fights}]
async function loadPets() {
  try { PL = JSON.parse(await readData('pets')); } catch (e) { PL = []; phone.log('pets: ' + e); }
  render();
}
const PET_CATS = ['狗', '猫', '鸟类', '小型宠物', '爬行动物', '农场动物'];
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
  if (key.startsWith('pet:')) { ask('pets', 'rename', key.slice(4) + ':' + name, name ? '正在取名：' + name : '正在选名字'); location.hash = '#pet/' + key.slice(4); }
  else location.hash = '#kind/' + key.slice(4);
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
  if (h[0] === 'pet') {
    const x = mine.find((y) => String(y.i) === h[1]);
    if (!x) return page('已失效', '');
    let b = hero(photo(x.m), x.n) + `<div class="line">${esc(x.k)}</div>` +
      `<div class="price">${x.a ? '跟着你' : '在 ' + esc(x.h)}</div>` +
      (x.f ? '<div class="note">会帮你打架，但不会受伤。</div>' : '');
    b += x.a ? (x.h ? btn('送 ' + x.n + ' 回家', `ask('pets','home','${x.i}','正在送回家')`) : '<div class="note">它还没有家：买一处住宅，' + esc(x.n) + ' 就会住在那里。</div>')
             : btn('把 ' + x.n + ' 叫过来', `ask('pets','along','${x.i}','正在呼唤')`);
    if (C.inHome && C.inHome !== x.h) b += btn('住进 ' + C.inHome, `ask('pets','movehere','${x.i}','正在搬家')`, 'sv-outline');
    b += btn('给 ' + x.n + ' 改名', `PET_DRAFT['pet:${x.i}']=undefined;location.hash='#name/pet/${x.i}'`, 'sv-outline');
    b += btn('送人', `confirm2(this, () => ask('pets','rehome','${x.i}','正在送走'), '再按一次确认送人')`, 'sv-destructive');
    b += '<div class="note">靠近宠物时按 E / 十字键右可以抚摸它。长按可以送它回家或让它跟着你（最多同时带 3 只）。</div>';
    return page(x.n, b, bank());
  }
  if (h[0] === 'mine') {
    return page('我的宠物', mine.map((x) => card({ href: '#pet/' + x.i, photo: photo(x.m), title: x.n, price: x.a ? '跟着你' : '在 ' + x.h, line: x.k })).join('') ||
      '<div class="empty">还没有宠物。</div>', `共 ${mine.length} 只`);
  }
  if (h[0] === 'kind') {
    const x = PL.find((y) => y.m === h[1]);
    if (!x) return page('已失效', '');
    const named = PET_DRAFT['buy:' + x.m] || '';
    return page(x.n, hero(photo(x.m), x.n) + `<div class="line">${esc(x.c)}</div><div class="price">${money(x.p)}</div>` +
      btn(named ? '名字：' + named : '选个名字', `location.hash='#name/buy/${x.m}'`, 'sv-outline') +
      btn('购买 · ' + money(x.p), `confirm2(this, () => { ask('pets','buy','${x.m}:' + (PET_DRAFT['buy:${x.m}'] || ''),'正在购买'); PET_DRAFT['buy:${x.m}'] = ''; }, '再按一次确认购买')`) +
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
  if (el.dataset.armed) { fn(); return; }
  const was = el.textContent;
  el.dataset.armed = '1';
  el.textContent = text ? text + ' · ' + was.replace(/^购买 · |^买下（待翻修）· /, '') : '再按一次确认出售';
  setTimeout(() => { delete el.dataset.armed; el.textContent = was; }, 4000);
}

load();
// A change in the game (money, a car moved) draws the page again: the highlight stays where it was, on a link by where it
// goes, on a button by its place on the page (buttons have no href: it used to jump to the first one).
setInterval(() => {
  if (busy) return;
  readData('catalog').then((t) => {
    if (C && t === catText) return;
    C = JSON.parse(t); catText = t;
    const a = document.activeElement, f = a && a.getAttribute && a.getAttribute('href');
    const all = () => [...document.querySelectorAll('#app a, #app button')];
    const at = a ? all().indexOf(a) : -1, y = window.scrollY;
    render();
    const e = f ? document.querySelector(`#app [href="${f}"]`) : at >= 0 ? all()[at] : null;
    // The page kit moves its highlight to [autofocus] once it sees its old element gone (its MutationObserver): e.focus()
    // alone doesn't reach it.
    if (e) { document.querySelectorAll('#app [autofocus]').forEach((x) => x.removeAttribute('autofocus')); e.setAttribute('autofocus', ''); if (!f) window.scrollTo(0, y); }
  }).catch(() => {});
}, 6000);
