// Vice Living 手机应用（phone-kit）。四个应用共用这一个脚本；APP（index.html）指明当前是哪个。
// Vice Living 写入 {game}/mods/ViceLiving/phone/catalog.json；购买请求会追加一行到 requests.txt，
// Vice Living 在游戏里按菜单流程执行，并把结果写入 results.json。
// —— 本文件为简体中文汉化版（与 ViceLiving.asi 汉化版配套：结果文案与后端 phoneAct 保持一致）。
const $ = (s) => document.querySelector(s);
const money = (n) => '$' + Math.round(Number(n)).toLocaleString('en-US');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let C = null;           // 目录数据
let catText = '';       // 上次读取的目录文本：任何变化都重绘
let busy = false;
let lastErr = '';

// 文件读取：phone-kit 会按 app.json 提供文件；若读取失败（如游戏目录直接在盘符根下），
// 则退回读取 Vice Living 放在 scripts\phone_kit\vice-living\ 的副本，并通过在 phone-kit 日志里写一行来发送请求。
let viaKit = false;
const noFiles = (e) => /no file|folder does not exist/.test(String(e && (e.message || e)));
async function readData(name) {
  if (!viaKit) {
    try { return await phone.call('file.read', name); } catch (e) {
      if (!noFiles(e)) throw e;
      viaKit = true;
      phone.log('phone-kit gave no files (' + String(e && (e.message || e)) + '): reading scripts/phone_kit/vice-living/ instead');
    }
  }
  const r = await fetch('/vice-living/' + name + '.json?' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error(name + '.json not there yet: is ViceLiving.asi running? (' + r.status + ')');
  return r.text();
}
async function sendRequest(line) {
  if (!viaKit) {
    try { await phone.call('file.append', 'requests', line + '\n'); return; } catch (e) {
      if (!noFiles(e)) throw e;
      viaKit = true;
    }
  }
  phone.log('VL-REQ ' + line);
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
  const seq = Date.now();
  // 传送类操作（进屋查看、回家、出门、前往）会等手机收起后才执行，所以应用直接退回手机主屏：
  // 在有大图的页面上，phone-kit 的文件读取可能很慢。
  const trip = (what === 'homes' && (act === 'look' || act === 'enter' || act === 'go')) || ((what === 'biz' || what === 'garages') && act === 'go');
  let away = false;
  toast(label + '…');
  try {
    await sendRequest(`${seq}|${what}|${act}|${id}`);
    if (trip) { busy = false; phone.close(); return; }
    for (let k = 0; k < 30; k++) {
      await new Promise((r) => setTimeout(r, 200));
      try {
        const r = JSON.parse(await readData('results'));
        if (r.seq === seq) { toast(r.text); away = /^请收起手机/.test(r.text); break; }
      } catch (e) {}
    }
  } catch (e) {
    toast('Vice Living 没有响应：mods 文件夹里是否有 ViceLiving.asi？');
  }
  busy = false;
  // 进屋查看 / 前往会等手机收起后再执行：回到手机主屏，按 B（R）收起手机即开始。
  if (away) { phone.close(); return; }
  setTimeout(load, 3000);
}

// 布置房屋：收起手机后才开始，所以回到手机主屏，按 B（R）收起手机即可。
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

// 在应用首页按 B 退出应用。
window.addEventListener('phone-back', (e) => {
  if ((!location.hash || location.hash === '#') && !document.querySelector('dialog[open]')) { e.preventDefault(); phone.close(); }
});

// ---- 视图：hash 表示在应用中的位置，按 B（返回）即回到上一页 ----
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
// 返回列表时，高亮停在刚才打开的那一项上。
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
function bank() { return C && C.bank >= 0 ? 'BuckMe ' + money(C.bank) : ''; }
function groups(list, key) {
  const m = new Map();
  for (const x of list) { const k = x[key] || '其他'; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return m;
}
function hero(photo, title) {
  return `<div class="hero">${photo ? `<img src="${esc(photo)}" onerror="this.remove()">` : ''}<span>${esc((title || '?')[0])}</span></div>`;
}

function render() {
  if (!C) { page(APP.title, '<div class="empty">正在等待 Vice Living 数据……<br><br>Vice Living 会在游戏启动几秒后写入本应用的列表。<br><br><small>' + esc(lastErr) + '</small></div>'); return; }
  const h = decodeURIComponent(location.hash.slice(1)).split('/');
  VIEWS[APP.id](h);
}

// ---- 房产 ----
function homeCard(x) {
  return card({ href: '#home/' + x.id, photo: 'photos/' + x.id + '.jpg', title: x.name,
    price: x.owned ? '已拥有' : money(x.price), line: `${x.kind} · ${x.rooms} 室 · ${x.m2} ㎡ · ${x.area}` });
}
function garageCard(x) {
  return card({ href: '#gar/' + x.id, photo: 'photos/' + x.id + '.jpg', title: x.name,
    price: x.owned ? `已拥有 · 已用 ${x.cars.length}/${x.spaces} 车位` : x.home ? '随住宅附送' : money(x.price), line: `车库 · ${x.spaces} 个车位 · ${x.area}` });
}
// 车库：游戏里没有用到的独立车库，可在这里购买，在车库门口按 E / 十字键右使用。
function garagesView(h) {
  const all = C.garages || [];
  if (h[0] === 'gar') {
    const x = all.find((y) => y.id === h[1]);
    if (!x) return page('已下架', '<div class="empty">这间车库已不在列表中。</div>');
    const id = JSON.stringify(x.id).replace(/"/g, '&quot;');
    let b = hero('photos/' + x.id + '.jpg', x.name) +
      `<div class="facts"><div><b>${x.spaces}</b> 个车位</div><div><b>车库</b></div></div>
       <div class="line">${esc(x.area)}, ${esc(x.region)}</div>`;
    if (x.owned) {
      b += `<div class="price">已拥有 · 已用 ${x.cars.length} / ${x.spaces} 个车位</div>` +
        (x.cars.length ? '<div class="sec">停放于此</div>' + x.cars.map((c) => `<div class="line">${esc(c)}</div>`).join('') : '') +
        btn('前往此处', `ask('garages','go',${id},'正在前往')`) +
        (x.home ? `<div class="note">这间车库属于 ${esc(x.with)}：随住宅一并出售，里面的车辆会回到你的车辆列表。</div>`
        : x.cars.length ? '<div class="note">出售前请先取走里面的车辆。</div>'
          : btn('出售 · ' + money(x.sells), `confirm2(this, () => ask('garages','sell',${id},'正在出售'))`, 'sv-destructive')) +
        '<div class="note">把车开到车库门口，按 E / 十字键右 即可停放。步行到门口按 E 取出车辆；长按 E 切换下一辆。</div>';
    } else if (x.home) {
      b += `<div class="price">随 ${esc(x.with)} 附送</div>` +
        btn('查看住宅', `location.hash = '#home/' + ${JSON.stringify(x.home).replace(/"/g, '&quot;')}`) +
        btn('前往此处', `ask('garages','go',${id},'正在前往')`, 'sv-outline') +
        '<div class="note">建在该住宅的地块上：买下住宅后它就归你。</div>';
    } else {
      b += `<div class="price">${money(x.price)}</div>` +
        btn('购买 · ' + money(x.price), `confirm2(this, () => ask('garages','buy',${id},'正在购买'), '再按一次确认购买')`) +
        btn('前往此处', `ask('garages','go',${id},'正在前往')`, 'sv-outline') +
        '<div class="note">停进来的车辆会连同涂装和改装件一起保存（移出世界），直到你取出。</div>';
    }
    return page(x.name, b, bank());
  }
  if (h[0] === 'mygar') return page('我的车库', all.filter((x) => x.owned).map(garageCard).join('') || '<div class="empty">暂无。</div>', bank());
  if (h[0] === 'garea') {
    const list = all.filter((x) => !x.owned && !x.home && (h[1] === '*' || x.region === h[1])).sort((a, b) => a.price - b.price);
    return page(h[1] === '*' ? '全部车库' : h[1], list.map(garageCard).join(''), `共 ${list.length} 处待售 · 价格从低到高`);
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
      if (!x) return page('已下架', '<div class="empty">这处住宅已不在列表中。</div>');
      const id = JSON.stringify(x.id).replace(/"/g, '&quot;'), n = esc(x.name).replace(/'/g, '');
      let b = hero('photos/' + x.id + '.jpg', x.name) +
        `<div class="facts"><div><b>${x.rooms}</b> 室</div><div><b>${x.m2}</b> ㎡</div><div><b>${esc(x.kind)}</b></div></div>
         <div class="line">${esc(x.area)}, ${esc(x.region)}</div>`;
      const gar = (C.garages || []).filter((g) => g.home === x.id);
      if (gar.length) b += gar.map((g) => `<a class="line" href="#gar/${encodeURIComponent(g.id)}">附带 ${g.spaces} 车位车库${g.owned && g.cars.length ? ` · 已停 ${g.cars.length} 辆` : ''} ›</a>`).join('');
      if (x.owned) {
        b += `<div class="price">已拥有${x.repair < 100 ? ` · 已翻修 ${x.repair}%` : ''}</div>` +
          btn('回家', `ask('homes','enter',${id},'正在回家')`) + btn('出门', `ask('homes','go',${id},'正在出门')`, 'sv-outline') +
          btn(x.sells ? '出售 · ' + money(x.sells) : '出售（70%）', `confirm2(this, () => ask('homes','sell',${id},'正在出售'))`, 'sv-destructive');
      } else {
        b += `<div class="price">${money(x.price)}</div>` +
          btn('购买 · ' + money(x.price), `confirm2(this, () => ask('homes','buy',${id},'正在购买'), '再按一次确认购买')`) +
          btn('按待修房购买 · ' + money(x.fixer), `confirm2(this, () => ask('homes','fixer',${id},'正在购买'), '再按一次确认购买')`, 'sv-outline') +
          btn('进屋查看', `ask('homes','look',${id},'正在进入')`, 'sv-outline') +
          btn('前往此处', `ask('homes','go',${id},'正在前往')`, 'sv-outline');
      }
      return page(x.name, b, bank());
    }
    if (h[0] === 'mine') return page('我的住宅', homes.filter((x) => x.owned).map(homeCard).join('') || '<div class="empty">暂无。</div>', bank());
    if (h[0] === 'area') {
      const list = homes.filter((x) => !x.owned && (h[1] === '*' || x.region === h[1])).sort((a, b) => a.price - b.price);
      return page(h[1] === '*' ? '全部房源' : h[1], list.map(homeCard).join(''), `共 ${list.length} 处待售 · 价格从低到高`);
    }
    const mine = homes.filter((x) => x.owned).length;
    const reg = groups(homes.filter((x) => !x.owned), 'region');
    let b = row('#mine', '我的住宅', mine) + row('#area/*', '全部房源', homes.length - mine) +
      row('#garages', '车库', (C.garages || []).filter((g) => !g.owned && !g.home).length);
    b += '<div class="sec">按区域</div>' + [...reg].map(([k, v]) => row('#area/' + encodeURIComponent(k), k, v.length)).join('');
    page('房产', b, bank());
  },

  // ---- 汽车 ----
  cars(h) {
    const dealer = C.dealer || [], mine = C.cars || [];
    const photo = (key) => 'photos/' + key + '.jpg';
    if (h[0] === 'car') {
      const x = dealer.find((y) => y.id === h[1]);
      if (!x) return page('已下架', '<div class="empty">已停售。</div>');
      return page(x.name, hero(photo(x.id), x.name) + `<div class="line">${esc(x.cat)}</div><div class="price">${money(x.price)}</div>` +
        btn('购买 · ' + money(x.price), `confirm2(this, () => ask('garage','buy','${x.id}','正在购买'), '再按一次确认购买')`) +
        '<div class="note">送到你身边并存入车库，保留涂装与改装件。</div>', bank());
    }
    if (h[0] === 'mycar') {
      const x = mine[Number(h[1])];
      if (!x) return page('已下架', '<div class="empty">这辆车已被移除。</div>');
      if (x.wrecked)  // 保险：损毁的车只能通过理赔找回
        return page(x.name, hero(photo(x.key), x.name) + `<div class="line">${esc(x.model)}</div><div class="price">已损毁</div>` +
          btn('保险理赔 · ' + money(x.claim), `confirm2(this, () => ask('garage','claim','${x.i}','正在理赔'), '再按一次确认理赔')`) +
          '<div class="note">修好后送到你身边，保留涂装与改装件。理赔费为购车价的 5%。</div>', bank());
      const kept = x.in ? (C.garages || []).find((g) => g.id === x.in) : null;
      return page(x.name, hero(photo(x.key), x.name) + `<div class="line">${esc(x.model)}</div><div class="price">${esc(x.where)}</div>` +
        (kept ? btn('前往 ' + kept.name, `ask('garages','go',${JSON.stringify(kept.id).replace(/"/g, '&quot;')},'正在前往')`) : '') +
        btn('召回此处', `ask('garage','bring','${x.i}','正在召回')`, kept ? 'sv-outline' : '') +
        btn('出售 · ' + money(x.sells), `confirm2(this, () => ask('garage','sell','${x.i}','正在出售'), '再按一次确认出售')`, 'sv-outline') +
        `<div class="note">${x.papers ? '可卖回购车价的 60%。' : '路边顺手牵来的车，没有手续：只能卖车价的 10%。'}</div>`, bank());
    }
    if (h[0] === 'cat') {
      const list = dealer.filter((x) => x.cat === h[1]).sort((a, b) => a.price - b.price);
      return page(h[1], list.map((x) => card({ href: '#car/' + x.id, photo: photo(x.id), title: x.name, price: money(x.price), line: x.cat })).join(''), `共 ${list.length} 款`);
    }
    if (h[0] === 'garage')
      return page('我的车库', mine.map((x) => card({ href: '#mycar/' + x.i, photo: photo(x.key), title: x.name, price: x.where, line: x.model })).join('') ||
        '<div class="empty">还没有保存的车辆。</div>', bank());
    const cats = groups(dealer, 'cat');
    page('汽车', row('#garage', '我的车库', mine.length) + '<div class="sec">经销商</div>' +
      [...cats].map(([k, v]) => row('#cat/' + encodeURIComponent(k), k, v.length)).join(''), bank());
  },

  // ---- 家具 ----
  furniture(h) {
    // 家具摆好后有什么用（对应 mod 自身规则：homes.cpp 的 isBedModel、seatWord、wardrobeWord）
    const furnUse = (x) => {
      const m = (x.id + ' ' + x.name).toLowerCase();
      if (x.id.includes('_bed_') && !x.id.includes('dog_bed') && !x.id.includes('crib')) return '床：可以一觉睡到早上，白天可小睡（E / 十字键右）。';
      if (!/wardrobe|drawers_unit|cabinet_drawers|dresser|closet|armoire|drawer_/.test(x.id) || /tool_drawer|rob_drawers|rub_drawers|plastic/.test(x.id)) {
        if (x.cat === '椅子' || x.cat === '沙发' || (/sofa|chair|stool|bench|couch|seat|settee|lounger/.test(m) && !/wheelchair|chairlift|highchair|massage/.test(m)))
          return '座椅：可以坐下（E / 十字键右）。';
        return '';
      }
      return '衣柜：在这里换上已保存的穿搭，长按可保存当前穿着（E / 十字键右）。';
    };
    const all = C.furniture || [];
    const where = C.inHome ? `会存入 ${C.inHome} 的储物间` : '进入你名下的一处住宅后即可购买';
    if (h[0] === 'item') {
      const x = all.find((y) => y.id === h[1]);
      if (!x) return page('已下架', '');
      page(x.name, hero('photos/' + x.id + '.jpg', x.name) + `<div class="line">${esc(x.cat)}</div><div class="price">${money(x.price)}</div>` +
        (C.inHome ? btn('购买 · ' + money(x.price), `confirm2(this, () => ask('homes','furn','${x.id}','正在购买'), '再按一次确认购买')`) : '<div class="note">请先进入你名下的住宅：物品会存入那处住宅的储物间。</div>'), where);
      if (C.inHome) $('#app').insertAdjacentHTML('beforeend', '<div class="note">会放入储物间。打开 <b>布置房屋</b> 即可摆放到想要的位置。</div>');
      const use = furnUse(x);
      if (use) $('#app').insertAdjacentHTML('beforeend', '<div class="note">' + use + '</div>');
      return;
    }
    if (h[0] === 'cat') {
      const list = all.filter((x) => x.cat === h[1]).sort((a, b) => a.price - b.price);
      return page(h[1], list.map((x) => card({ href: '#item/' + x.id, photo: 'photos/' + x.id + '.jpg', title: x.name, price: money(x.price), line: x.cat })).join(''), where);
    }
    const cats = groups(all, 'cat');
    page('家具', [...cats].map(([k, v]) => row('#cat/' + encodeURIComponent(k), k, v.length)).join(''), where);
  },

  // ---- 布置房屋：启动自由镜头（其余由游戏完成）----
  rearrange(h) {
    if (!C.inHome) return page('布置房屋', '<div class="empty">请先进入你名下的一处住宅。</div>');
    const st = C.storage || [];
    page('布置房屋',
      btn('开始布置', `startRearrange()`) +
      `<div class="note">手机会回到主屏幕：收起手机（B 键，或键盘 R 键）后进入房屋上方的自由镜头，可以移动、旋转、收走屋里任何东西（包括房屋自带的家具），并摆放你买来的家具。</div>` +
      `<div class="sec">储物间 · ${st.length}</div>` +
      (st.map((x) => `<div class="row"><span class="grow">${esc(x.name)}</span><span class="r">${x.house ? '房屋自带' : '已购买'}</span></div>`).join('') ||
        '<div class="empty">储物间是空的。买来的家具会先放在这里。</div>') +
      `<div class="sec">操作说明</div><div class="note">` +
      '飞行：左摇杆（WASD）。上升 / 下降：RT / LT（空格 / Q）。视角：右摇杆（鼠标）。<br>' +
      'A（回车、点击）：拿起，再放下。LB / RB（Z / X）：旋转。<br>' +
      'X（Delete）：收入储物间。Y（Tab）：储物间。B（Esc）：放回原处，或结束。</div>', C.inHome);
  },

  // ---- 产业 ----
  biz(h) {
    const all = C.biz || [];
    const bc = (x) => card({ href: '#place/' + x.id, photo: 'photos/' + x.id + '.jpg', title: x.name,
      price: x.owned ? '已拥有 · 每日 ' + money(x.income) : money(x.price), line: `${x.cat} · ${x.area}` });
    if (h[0] === 'place') {
      const x = all.find((y) => y.id === h[1]);
      if (!x) return page('已下架', '');
      const id = JSON.stringify(x.id).replace(/"/g, '&quot;');
      let b = hero('photos/' + x.id + '.jpg', x.name) + `<div class="line">${esc(x.cat)} · ${esc(x.area)}</div>` +
        `<div class="price">${x.owned ? '已拥有' : money(x.price)}</div><div class="note">每个游戏日午夜结算 ${money(x.income)}，存入 BuckMe。</div>`;
      b += x.owned ? btn('前往此处', `ask('biz','go',${id},'正在前往')`) + btn('出售（70%）', `confirm2(this, () => ask('biz','sell',${id},'正在出售'))`, 'sv-destructive')
                   : btn('购买 · ' + money(x.price), `confirm2(this, () => ask('biz','buy',${id},'正在购买'), '再按一次确认购买')`) + btn('前往此处', `ask('biz','go',${id},'正在前往')`, 'sv-outline');
      return page(x.name, b, bank());
    }
    if (h[0] === 'mine') return page('我的产业', all.filter((x) => x.owned).map(bc).join('') || '<div class="empty">暂无。</div>', `每日 ${money(C.bizIncome || 0)}`);
    if (h[0] === 'cat') {
      const list = all.filter((x) => !x.owned && x.cat === h[1]).sort((a, b) => a.price - b.price);
      return page(h[1], list.map(bc).join(''), `共 ${list.length} 处待售`);
    }
    const cats = groups(all.filter((x) => !x.owned), 'cat');
    page('产业', row('#mine', '我的产业', all.filter((x) => x.owned).length) + `<div class="sec">待售</div>` +
      [...cats].map(([k, v]) => row('#cat/' + encodeURIComponent(k), k, v.length)).join(''), `每日收入 ${money(C.bizIncome || 0)} · ${bank()}`);
  },
};

// ---- 精品服饰：收录游戏衣柜目录里的全部单品（包括商店买不到的），直接进入当前主角的衣柜 ----
let CL = null;  // clothes.json：[{i 商品, n 名称, c 分类, w 'M' 或 'F', p 价格}]
async function loadClothes() {
  try { CL = JSON.parse(await readData('clothes')); } catch (e) { CL = []; phone.log('clothes: ' + e); }
  render();
}
const LEAD = { M: '杰森', F: '露西娅' };
VIEWS.boutique = function (h) {
  if (!CL) { page('精品服饰', '<div class="empty">正在打开衣架……</div>'); loadClothes(); return; }
  const who = C.clothesWho || '';
  const playing = who ? `当前购物角色：${LEAD[who]}` : '使用杰森或露西娅才能购买';
  if (h[0] === 'piece') {
    const x = CL.find((y) => y.i === h[1]);
    if (!x) return page('已下架', '');
    const mine = x.w === who;
    page(x.n, hero('', x.n) + `<div class="line">${esc(x.c)} · ${LEAD[x.w]}专属</div><div class="price">${money(x.p)}</div>` +
      (mine ? btn('购买 · ' + money(x.p), `confirm2(this, () => ask('clothes','buy','${x.i}','正在购买'), '再按一次确认购买')`)
            : `<div class="note">这是${LEAD[x.w]}的衣物，请使用${LEAD[x.w]}购买。</div>`) +
      '<div class="note">购买后直接放入衣柜。在家里，衣柜或五斗柜会优先显示新衣服（E / 十字键右）；服装店的试衣间同样可以换装。</div>', bank());
    return;
  }
  if (h[0] === 'cat') {
    const list = CL.filter((x) => x.w === h[1] && x.c === h[2]).sort((a, b) => a.n.localeCompare(b.n));
    return page(h[2], list.map((x) => row('#piece/' + x.i, x.n, money(x.p))).join(''), `${LEAD[h[1]]} · ${list.length} 件 · ${bank()}`);
  }
  if (h[0] === 'who') {
    const cats = groups(CL.filter((x) => x.w === h[1]), 'c');
    return page(LEAD[h[1]] + '的衣物', [...cats].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => row('#cat/' + h[1] + '/' + encodeURIComponent(k), k, v.length)).join(''), playing);
  }
  const order = who === 'F' ? ['F', 'M'] : ['M', 'F'];
  page('精品服饰', order.map((w) => row('#who/' + w, LEAD[w] + '的衣物', CL.filter((x) => x.w === w).length)).join('') +
    '<div class="note">收录游戏衣柜里的全部单品，包括商店买不到的款式。购买后直接进入当前主角的衣柜。</div>', playing + ' · ' + bank());
};

// 出售 / 购买都要按两次：详情页打开时第一个按钮已被选中，多按一次就会花掉真实的 BuckMe 余额。
// 4 秒内未再按，按钮恢复原样，且高亮停在原处。
function confirm2(el, fn, text) {
  if (el.dataset.armed) { fn(); return; }
  const was = el.textContent;
  el.dataset.armed = '1';
  el.textContent = text ? text + ' · ' + was.replace(/^[^·]*· /, '') : '再按一次确认出售';
  setTimeout(() => { delete el.dataset.armed; el.textContent = was; }, 4000);
}

load();
// 游戏里数据变化（余额、车辆移动）时重绘页面，高亮停留在原处。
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
    if (e) { document.querySelectorAll('#app [autofocus]').forEach((x) => x.removeAttribute('autofocus')); e.setAttribute('autofocus', ''); if (!f) window.scrollTo(0, y); }
  }).catch(() => {});
}, 6000);