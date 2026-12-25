// The Studio: where the artist keeps her pieces, clients and orders. Page: studio/index.html (build.mjs).
// With data/site.json "db" set it talks to Supabase (supabase/schema.sql); without it, it is a demo kept in this browser.
const BD = window.BD;
const $ = (s, el = document) => el.querySelector(s);
const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'selected' || k === 'disabled' || k === 'required' || k === 'hidden') el[k] = Boolean(v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
};
const put = (el, ...k) => el.append(...k.flat().filter(x => x !== null && x !== undefined && x !== false));
const money = n => (Number(n) < 0 ? '−$' : '$') + Math.abs(Number(n || 0)).toLocaleString('en-US', { minimumFractionDigits: Math.abs(Number(n)) % 1 ? 2 : 0, maximumFractionDigits: 2 });
const num = v => v === '' || v === null || v === undefined ? null : Number(v);
const day = d => d ? new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date()); // her own day, not UTC
const daysTo = d => Math.round((new Date(d + 'T12:00') - new Date(today() + 'T12:00')) / 864e5);
const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60) || 'piece';
const photo = src => !src ? '' : /^(https?:|data:)/.test(src) ? src : '../' + src + '.jpg';

const STEPS = [['new', 'New'], ['talking', 'Talking'], ['making', 'Making'], ['ready', 'Ready'], ['done', 'Delivered'], ['cancelled', 'Cancelled']];
const STEP = Object.fromEntries(STEPS);
const STATUS = { 'available': 'Ready to go', 'made-to-order': 'Made to order', 'sold': 'Sold' };
const WAYS = { '': 'Not decided', pickup: 'Pickup', delivery: 'Local delivery', shipping: 'Shipping' };
const FROM = { studio: 'Added here', website: 'Website', instagram: 'Instagram', facebook: 'Facebook', 'in-person': 'In person' };
const open = o => !['done', 'cancelled'].includes(o.status);
const owed = o => o.status === 'cancelled' ? 0 : Math.max(0, (o.price || 0) - (o.paid || 0));
// Stock: materials on an open order are Needed, Set aside (held for it) or Used (taken out of the inventory)
const qtyText = n => String(Math.round((n || 0) * 100) / 100);
const setAsideOf = id => data.orders.filter(open).reduce((s, o) => s + (o.materials || []).filter(m => m.id === id && m.state === 'set').reduce((a, m) => a + (m.qty || 0), 0), 0);
const freeOf = r => (r.quantity || 0) - setAsideOf(r.id);
const isLow = r => !!r.item && (r.low_at !== null && r.low_at !== undefined ? freeOf(r) <= r.low_at : freeOf(r) <= 0);
const lowItems = () => data.supplies.filter(isLow);
const lowWarn = r => { if (isLow(r)) toast(freeOf(r) <= 0 ? `${r.item}: none left free in your inventory` : `${r.item} is running low: ${qtyText(freeOf(r))} free`, true); };
async function changeStock(r, by) { const q = Math.max(0, Math.round(((r.quantity || 0) + by) * 100) / 100); await db.save('supplies', { id: r.id, quantity: q }); r.quantity = q; }
// the little counts on the tabs: new requests, and items running low
function dots() {
  for (const [k, n] of [['orders', data.orders.filter(o => o.status === 'new').length], ['inventory', lowItems().length]]) {
    const a = document.querySelector(`.tabs a[href="#${k}"]`); if (!a) continue;
    let b = a.querySelector('.dot'); if (!n) { b?.remove(); continue; }
    if (!b) a.append(b = h('b', { class: 'dot' + (k === 'inventory' ? ' warn' : ''), title: k === 'inventory' ? 'Running low' : 'New requests' }));
    b.textContent = n;
  }
}

// ---------- where the data lives ----------
function demoDb() {
  const KEY = 'bd-studio-demo';
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!d?.pieces) d = {
    pieces: BD.pieces.map((p, i) => ({ slug: p.slug, name: p.name, kind: p.kind, line: p.line, about: p.about, facts: p.facts, status: p.status, price: p.price, starting_at: p.startingAt, pay_link: p.payLink, stock: null, show: true, focus: p.focus, photos: p.images.map(([n, alt]) => ({ src: 'media/img/' + n, alt })), sort: i })),
    clients: [], orders: [], supplies: [], messages: [], payments: [], next: 1,
  };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} };
  const key = t => t === 'pieces' ? 'slug' : 'id';
  return {
    demo: true,
    async session() { return sessionStorage.getItem('bd-demo-in') ? { email: 'demo' } : null; },
    async signIn() { sessionStorage.setItem('bd-demo-in', '1'); },
    async signOut() { sessionStorage.removeItem('bd-demo-in'); },
    async me() { return { name: '', email: 'Demo', role: 'owner', must_change: false }; },
    async logins() { return []; },
    async myCard() { return null; },
    async changePassword() {},
    async rename() {},
    async list(t) { return structuredClone(d[t] || []); },
    async save(t, row, isNew) {
      row = structuredClone(row);
      const now = new Date().toISOString();
      if (isNew) {
        if (['clients', 'supplies', 'payments'].includes(t)) row.id = crypto.randomUUID();
        if (t === 'orders') row.id = d.next++;
        if (t === 'pieces' && d.pieces.some(p => p.slug === row.slug)) throw new Error('A piece with that name already exists.');
        row.created_at = now; row.updated_at = now;
        (d[t] ||= []).push(row);
      } else {
        const i = d[t].findIndex(x => x[key(t)] === row[key(t)]);
        row.updated_at = now; d[t][i] = { ...d[t][i], ...row };
      }
      keep(); return row;
    },
    async remove(t, id) { d[t] = d[t].filter(x => x[key(t)] !== id); if (t === 'clients') { d.orders.forEach(o => { if (o.client_id === id) o.client_id = null; }); d.messages = d.messages.filter(m => m.client_id !== id); } if (t === 'orders') d.payments = (d.payments || []).filter(p => p.order_id !== id); keep(); },
    async events() { return []; },
    async merge(k, x) { const a = d.clients.find(c => c.id === k), b = d.clients.find(c => c.id === x); d.orders.forEach(o => { if (o.client_id === x) o.client_id = k; }); d.messages.forEach(m => { if (m.client_id === x) m.client_id = k; }); for (const f of ['instagram', 'phone', 'email', 'place']) a[f] ||= b[f]; a.notes = [a.notes, b.notes].filter(Boolean).join('\n'); d.clients = d.clients.filter(c => c.id !== x); keep(); },
    async upload(blob) { return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }); },
    async send(client_id, body) { d.messages ||= []; const m = { id: d.next++, client_id, from_studio: true, body, created_at: new Date().toISOString(), read_at: null }; d.messages.push(m); keep(); return m; },
    async markRead(cid) { for (const m of d.messages || []) if (m.client_id === cid && !m.from_studio) m.read_at ||= new Date().toISOString(); keep(); },
    listen() {},
  };
}

async function supaDb({ url, key }) {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
  const sb = createClient(url, key);
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const id = t => t === 'pieces' ? 'slug' : 'id';
  return {
    demo: false,
    async session() { return (await sb.auth.getSession()).data.session; },
    async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
    async signOut() { await sb.auth.signOut(); },
    async me() { const u = (await sb.auth.getUser()).data.user; return ok(await sb.from('profiles').select('*').eq('id', u.id).maybeSingle()); },
    async logins() { return ok(await sb.from('profiles').select('email,name,role').order('created_at')); },
    async myCard() { return ok(await sb.rpc('my_client')); },
    async changePassword(password, current) {
      if (current !== undefined) { const u = (await sb.auth.getUser()).data.user; if ((await sb.auth.signInWithPassword({ email: u.email, password: current })).error) throw new Error('Your password now is not right.'); }
      ok(await sb.auth.updateUser({ password }));
      const u = (await sb.auth.getUser()).data.user;
      ok(await sb.from('profiles').update({ must_change: false }).eq('id', u.id));
    },
    async rename(name) { const u = (await sb.auth.getUser()).data.user; ok(await sb.from('profiles').update({ name }).eq('id', u.id)); },
    async list(t) { return ok(await sb.from(t).select('*').order(['pieces', 'supplies'].includes(t) ? 'sort' : 'created_at', { ascending: ['pieces', 'supplies'].includes(t) })); },
    async save(t, row, isNew) {
      const r = { ...row }; delete r.created_at; delete r.updated_at;
      if (isNew) { if (t !== 'pieces') delete r.id; return ok(await sb.from(t).insert(r).select().single()); }
      const k = id(t), v = r[k]; delete r[k];
      return ok(await sb.from(t).update(r).eq(k, v).select().single());
    },
    async remove(t, v) { ok(await sb.from(t).delete().eq(id(t), v)); },
    async send(client_id, body) { return ok(await sb.from('messages').insert({ client_id, body }).select().single()); },
    async markRead(cid) { ok(await sb.rpc('mark_read', { p_client: cid })); },
    listen(fn) { const ch = sb.channel('studio-live'); for (const t of ['messages', 'orders']) ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, ({ eventType, new: m, old }) => fn(t, eventType, m, old)); ch.subscribe(); },
    async events(id) { return ok(await sb.from('order_events').select('what,at').eq('order_id', id).order('at')); },
    async merge(keep, drop) { ok(await sb.rpc('merge_clients', { p_keep: keep, p_drop: drop })); },
    async upload(blob) {
      const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      ok(await sb.storage.from('photos').upload(name, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }));
      return sb.storage.from('photos').getPublicUrl(name).data.publicUrl;
    },
  };
}

// A photo from the phone is made smaller before it goes up: 1600 pixels at most, JPEG
const shrink = file => new Promise((resolve, reject) => {
  const im = new Image();
  im.onload = () => {
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
    const c = h('canvas', { width: Math.round(im.naturalWidth * k), height: Math.round(im.naturalHeight * k) });
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(im.src);
    c.toBlob(b => b ? resolve(b) : reject(new Error('That photo could not be read.')), 'image/jpeg', .86);
  };
  im.onerror = () => reject(new Error('That file is not a photo this browser can open.'));
  im.src = URL.createObjectURL(file);
});

// ---------- the app ----------
let db, me, data = { pieces: [], clients: [], orders: [], supplies: [], messages: [], payments: [] };
const app = $('#app');
const toast = (msg, bad) => { const t = h('div', { class: 'toast' + (bad ? ' bad' : ''), role: 'status' }, msg); document.body.append(t); setTimeout(() => t.remove(), 3200); };
const busy = async (btn, fn) => { btn.disabled = true; try { await fn(); } catch (er) { toast(er.message || String(er), true); } finally { btn.disabled = false; } };
const load = async () => { [data.pieces, data.clients, data.orders, data.supplies, data.messages, data.payments] = await Promise.all(['pieces', 'clients', 'orders', 'supplies', 'messages', 'payments'].map(t => db.list(t))); data.messages.sort((a, b) => a.created_at.localeCompare(b.created_at)); };
const client = id => data.clients.find(c => c.id === id);
const pieceName = s => data.pieces.find(p => p.slug === s)?.name || s;
const firstName = () => (me?.name || BD.artist).split(' ')[0];

const mark = `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><g fill="#e48aa4">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="20" cy="11" rx="7" ry="10" transform="rotate(${a} 20 20)"/>`).join('')}</g><circle cx="20" cy="20" r="5" fill="#f4c64e"/></svg>`;

// A username without @ is a login made with tools/add-login.mjs as NAME@breathtaking-decorz.test
const login = v => (v = v.trim().toLowerCase()).includes('@') ? v : v + '@breathtaking-decorz.test';

function signInView(note) {
  const err = h('p', { class: 'err', role: 'alert' }, note || '');
  const email = h('input', { type: 'text', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true, id: 'em' });
  const pw = h('input', { type: 'password', autocomplete: 'current-password', required: true, id: 'pw' });
  const btn = h('button', { class: 'btn', type: 'submit' }, db.demo ? 'Open the demo' : 'Sign in');
  const form = h('form', { class: 'door', onsubmit: ev => { ev.preventDefault(); busy(btn, async () => { await db.signIn(login(email.value), pw.value); await start(); }).catch(() => {}); } },
    h('div', { class: 'brand' }), h('h1', {}, 'Studio'), h('p', { class: 'sub' }, BD.name),
    db.demo ? h('p', { class: 'demo-note' }, 'Demo: no database is connected yet, so everything you do here stays in this browser.') : [h('label', { for: 'em' }, 'Email or username'), email, h('label', { for: 'pw' }, 'Password'), pw],
    err, btn);
  form.querySelector('.brand').innerHTML = mark;
  app.replaceChildren(h('main', { class: 'doorway' }, form));
  (db.demo ? btn : email).focus();
}

function newPasswordView() {
  const a = h('input', { type: 'password', autocomplete: 'new-password', minlength: 10, required: true, id: 'np' });
  const b = h('input', { type: 'password', autocomplete: 'new-password', minlength: 10, required: true, id: 'np2' });
  const btn = h('button', { class: 'btn', type: 'submit' }, 'Save my password');
  app.replaceChildren(h('main', { class: 'doorway' }, h('form', { class: 'door', onsubmit: ev => { ev.preventDefault(); if (a.value !== b.value) return toast('The two passwords are not the same.', true); busy(btn, async () => { await db.changePassword(a.value); me.must_change = false; await start(); }); } },
    h('h1', {}, 'Welcome'), h('p', { class: 'sub' }, 'Choose your own password. At least 10 characters.'),
    h('label', { for: 'np' }, 'New password'), a, h('label', { for: 'np2' }, 'The same again'), b, btn)));
  a.focus();
}

const TABS = [['home', 'Home', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z'], ['orders', 'Orders', 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6'], ['clients', 'Clients', 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6'], ['inventory', 'Inventory', 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14'], ['shop', 'Shop', 'M12 3c3 3 3 6 0 9-3-3-3-6 0-9zM12 12c3-3 6-3 9 0-3 3-6 3-9 0zM12 12c-3-3-6-3-9 0 3 3 6 3 9 0zM12 12v9'], ['settings', 'Settings', 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-1-3-2 .2-1.3-1.3L17 5l-3-1-1 2h-2L10 4 7 5l.3 2-1.3 1.3L4 8 3 11l2 1v0l-2 1 1 3 2-.2 1.3 1.3L7 19l3 1 1-2h2l1 2 3-1-.3-2 1.3-1.3 2 .2 1-3z']];
const icon = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>`; return s; };

function shell() {
  const [here, arg] = (location.hash.slice(1) || 'home').split('/'), tab = here === 'order' ? 'orders' : here;
  const nav = h('nav', { class: 'tabs', 'aria-label': 'Studio' }, TABS.map(([k, t, d]) => h('a', { href: '#' + k, 'aria-current': k === tab ? 'page' : null }, icon(d), h('span', {}, t))));
  const side = h('aside', { class: 'side' }, h('a', { class: 'logo', href: '#home' }), nav,
    h('div', { class: 'side-end' }, h('a', { href: '../', target: '_blank', rel: 'noopener' }, 'Open the website ↗'), me?.card ? h('a', { href: '../account/' }, 'My customer account') : null, h('button', { type: 'button', onclick: signOut }, 'Sign out')));
  side.querySelector('.logo').innerHTML = mark + '<span>Studio</span>';
  const body = h('main', { class: 'view', id: 'view' }, db.demo ? h('p', { class: 'banner' }, 'Demo: nothing here is saved online.') : null);
  app.replaceChildren(h('div', { class: 'frame' }, side, body));
  dots();
  ({ home, orders: x => orders(x, arg), clients, inventory, shop, settings, order: x => orderPage(x, Number(arg)) }[here] || home)(body);
  scrollTo(0, 0);
  body.focus({ preventScroll: true });
}
// Edits waiting to be saved go out before leaving a page, and when the app is closed or put away
let pendingFlush = null;
const flushNow = () => { const f = pendingFlush; pendingFlush = null; return f?.(); };
addEventListener('hashchange', () => { flushNow(); if (me) shell(); });
addEventListener('pagehide', () => { flushNow(); });
// Fresh data when she comes back to the app, and when an order changes somewhere else (website, another phone)
let refreshT = null;
async function refresh() {
  if (!me) return;
  try { await load(); } catch { return; }
  redraw();
  const busyHere = document.activeElement?.matches?.('input,textarea,select') || document.querySelector('dialog[open]') || location.hash.startsWith('#order/');
  if (busyHere) return;
  const y = scrollY; const f = pendingFlush; shell(); pendingFlush = f; scrollTo(0, y);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); else if (me) refresh(); });
function orderChanged(kind, m) {
  if (kind === 'INSERT' && m?.source === 'website' && !data.orders.some(o => o.id === m.id)) toast('New request from the website');
  clearTimeout(refreshT); refreshT = setTimeout(refresh, 500);
}
async function signOut() { await db.signOut(); me = null; bubbleBtn?.remove(); panel?.remove(); bubbleBtn = panel = null; signInView(); }

const head = (title, ...extra) => h('div', { class: 'head' }, h('h1', {}, title), h('div', { class: 'acts' }, extra));
const empty = (msg, btn) => h('div', { class: 'empty' }, h('p', {}, msg), btn);

// ---------- Home ----------
function home(v) {
  const hour = new Date().getHours();
  const hi = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const count = k => data.orders.filter(o => o.status === k).length;
  const stat = (n, label, to) => h('a', { class: 'stat', href: to }, h('strong', {}, n), h('span', {}, label));
  // what is due: late, this week, next week
  const due = data.orders.filter(o => open(o) && o.needed_by && daysTo(o.needed_by) <= 13).sort((a, b) => a.needed_by.localeCompare(b.needed_by));
  const groups = [['Late', o => daysTo(o.needed_by) < 0], ['This week', o => daysTo(o.needed_by) >= 0 && daysTo(o.needed_by) <= 6], ['Next week', o => daysTo(o.needed_by) >= 7]];
  const fresh = data.orders.filter(o => o.status === 'new');
  // money: what came in (payment lines) and who still owes
  const month = (back = 0) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - back); return iso(d).slice(0, 7); };
  const inMonth = m => data.payments.filter(p => p.paid_on.startsWith(m)).reduce((s, p) => s + Number(p.amount), 0);
  const owing = Object.entries(data.orders.reduce((a, o) => { if (owed(o) && o.client_id) a[o.client_id] = (a[o.client_id] || 0) + owed(o); return a; }, {})).sort((a, b) => b[1] - a[1]);
  const toPay = data.orders.reduce((s, o) => s + owed(o), 0);
  const low = data.pieces.filter(p => p.show && p.status === 'available' && p.stock === 0);
  const outOf = lowItems();
  const box = (n, t, cls) => h('div', { class: cls || '' }, h('strong', {}, n), h('span', {}, t));
  put(v,
    head(`${hi}, ${firstName()}`, h('button', { class: 'btn', onclick: () => orderSheet() }, '+ New order')),
    h('div', { class: 'stats' }, stat(count('new'), count('new') === 1 ? 'new request' : 'new requests', '#orders/new'), stat(count('talking'), 'talking it over', '#orders/talking'), stat(count('making'), 'being made', '#orders/making'), stat(count('ready'), 'ready to hand over', '#orders/ready')),
    h('div', { class: 'two' },
      h('section', { class: 'card' }, h('h2', {}, 'What’s due'), due.length ? groups.map(([t, f]) => { const l = due.filter(f); return l.length ? [h('h3', { class: 'sub' + (t === 'Late' ? ' late' : '') }, t), h('ul', { class: 'rows' }, l.map(orderRow))] : null; }) : h('p', { class: 'quiet' }, 'Nothing due in the next two weeks.')),
      h('section', { class: 'card' }, h('h2', {}, 'New requests'), fresh.length ? h('ul', { class: 'rows' }, fresh.slice(0, 6).map(orderRow)) : h('p', { class: 'quiet' }, 'No new requests. Orders from the website land here.'))),
    h('section', { class: 'card' }, h('h2', {}, 'Money'),
      h('div', { class: 'mini-stats three' }, box(money(inMonth(month())), 'came in this month'), box(money(inMonth(month(1))), 'last month'), box(money(toPay), 'still owed', toPay ? 'late' : '')),
      owing.length ? h('ul', { class: 'rows' }, owing.slice(0, 5).map(([cid, n]) => h('li', {}, h('a', { class: 'row', href: '#clients', onclick: () => { openClient = cid; } }, h('span', {}, client(cid)?.name || 'Client'), h('small', { class: 'late' }, money(n) + ' owed'))))) : null,
      h('p', { class: 'quiet small' }, 'Money that came in counts the payments you record on each order.')),
    outOf.length ? h('section', { class: 'card lowcard' }, h('h2', {}, 'Running low'), h('ul', { class: 'rows' }, outOf.map(r => h('li', { class: 'row' }, h('span', {}, r.item, h('small', { class: 'late' }, ` · ${qtyText(freeOf(r))} free`)), r.order_url ? h('a', { class: 'order-btn', href: r.order_url, target: '_blank', rel: 'noopener' }, 'Order ↗') : h('a', { class: 'text', href: '#inventory' }, 'Inventory'))))) : null,
    low.length ? h('section', { class: 'card' }, h('h2', {}, 'Sold out on the website'), h('ul', { class: 'rows' }, low.map(p => h('li', {}, h('button', { class: 'row', onclick: () => pieceSheet(p) }, h('span', {}, p.name), h('small', {}, 'None left'))))) ) : null);
}
const orderRow = o => {
  const c = client(o.client_id), d = o.needed_by && daysTo(o.needed_by);
  return h('li', {}, h('button', { class: 'row', onclick: () => goOrder(o) },
    h('span', {}, h('b', {}, c?.name || 'No client'), ' ', o.title || (o.details || '').split('\n')[0] || 'Order #' + o.id),
    h('small', { class: d !== '' && d < 0 && open(o) ? 'late' : '' }, o.needed_by ? (d < 0 ? `${-d} days late` : d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : day(o.needed_by)) : STEP[o.status])));
};

// ---------- Orders ----------
// One step at a time: tabs with counts across the top, a calm list underneath. Steps change inside the order.
let orderTab = null, orderFind = '', orderFilter = '';
const FILTERS = { '': 'All', late: 'Late', unpaid: 'Money owed', week: 'Due in 7 days', website: 'From the website' };
const passes = (o, f) => f === 'late' ? open(o) && !!o.needed_by && daysTo(o.needed_by) < 0
  : f === 'unpaid' ? owed(o) > 0 : f === 'week' ? open(o) && !!o.needed_by && daysTo(o.needed_by) >= 0 && daysTo(o.needed_by) <= 7
  : f === 'website' ? o.source === 'website' : true;
function orders(v, arg) {
  if (arg && STEP[arg]) { orderTab = arg; orderFilter = ''; orderFind = ''; }
  const count = k => data.orders.filter(o => o.status === k).length;
  orderTab ||= STEPS.find(([k]) => count(k))?.[0] || 'new';
  const find = h('input', { type: 'search', placeholder: 'Search name, #number, phone…', value: orderFind, 'aria-label': 'Search orders', oninput: ev => { orderFind = ev.target.value; draw(); } });
  const filt = h('select', { class: 'filter', 'aria-label': 'Show', onchange: ev => { orderFilter = ev.target.value; draw(); } }, Object.entries(FILTERS).map(([k, t]) => h('option', { value: k, selected: k === orderFilter }, k ? t : 'All orders')));
  const tabs = h('div', { class: 'steptabs', role: 'tablist' });
  const note = h('p', { class: 'quiet lead' });
  const list = h('ul', { class: 'olist' });
  const draw = () => {
    const f = orderFind.trim().toLowerCase().replace(/^#/, ''), across = !!(f || orderFilter);
    const hit = o => !f || String(o.id) === f || [o.title, o.details, o.notes, ...o.pieces.map(pieceName), ...(c => c ? [c.name, c.phone, c.email, c.instagram] : [])(client(o.client_id))].join(' ').toLowerCase().includes(f);
    tabs.replaceChildren(...STEPS.filter(([k]) => k !== 'cancelled' || count(k)).map(([k, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(!across && k === orderTab), onclick: () => { orderTab = k; orderFind = find.value = ''; orderFilter = filt.value = ''; draw(); } }, t, h('span', {}, count(k)))));
    const rows = data.orders.filter(o => across ? hit(o) && passes(o, orderFilter) && (f || o.status !== 'cancelled') : o.status === orderTab)
      .sort((a, b) => (a.needed_by || '9').localeCompare(b.needed_by || '9') || b.id - a.id);
    note.hidden = !across; note.textContent = `${rows.length} ${rows.length === 1 ? 'order' : 'orders'}${orderFilter ? ' · ' + FILTERS[orderFilter] : ''}${f ? ' · matching “' + orderFind.trim() + '”' : ''}`;
    list.replaceChildren(...rows.map(orderLine));
    if (!rows.length) list.append(h('li', {}, empty(across ? 'No order matches that.' : orderTab === 'new' ? 'No new requests. Orders from the website arrive here.' : `Nothing in ${STEP[orderTab]} right now.`)));
  };
  put(v, head('Orders', find, filt, h('button', { class: 'btn', onclick: () => orderSheet() }, '+ New order')), tabs, note, list);
  draw();
}
const orderLine = o => {
  const c = client(o.client_id), d = o.needed_by && daysTo(o.needed_by);
  return h('li', {}, h('button', { class: 'oline', onclick: () => goOrder(o) },
    h('span', { class: 'av', 'aria-hidden': 'true' }, (c?.name || '?').trim()[0]?.toUpperCase() || '?'),
    h('span', { class: 'what' }, h('b', {}, c?.name || 'No client', o.source === 'website' ? h('em', { class: 'tagw' }, 'Website') : null), h('span', {}, orderTitle(o), o.todo?.length ? ` · ${o.todo.filter(t => t.done).length}/${o.todo.length} done` : '')),
    h('span', { class: 'when' + (d !== '' && d < 0 && open(o) ? ' late' : '') }, o.needed_by ? (d < 0 && open(o) ? `${-d}d late` : day(o.needed_by)) : ''),
    h('span', { class: 'amt' }, o.price ? money(o.price) : '', o.price ? h('small', { class: owed(o) ? '' : 'ok' }, owed(o) ? money(owed(o)) + ' due' : 'Paid') : null)));
};


// ---------- One order, on its own page: everything about it in one place, saved as you type ----------
const goOrder = o => { location.hash = '#order/' + o.id; };
const orderTitle = o => o.title || (o.details || '').split('\n')[0] || 'Order #' + o.id;
const saveOrder = (o, patch) => db.save('orders', { id: o.id, ...patch }).then(r => { o.updated_at = r.updated_at; return r; });

// What still needs doing: tick it off, or type a new step and press Enter
function todoList(o) {
  o.todo ||= [];
  const ul = h('ul', { class: 'todo' });
  const keep = () => saveOrder(o, { todo: o.todo }).catch(er => toast('Not saved: ' + er.message, true));
  const draw = () => {
    ul.replaceChildren(...o.todo.map((t, i) => h('li', { class: t.done ? 'done' : '' },
      h('label', {}, h('input', { type: 'checkbox', checked: t.done, onchange: ev => { t.done = ev.target.checked; draw(); keep(); } }), h('span', {}, t.text)),
      h('button', { type: 'button', class: 'del', 'aria-label': 'Remove ' + t.text, title: 'Remove', onclick: () => { o.todo.splice(i, 1); draw(); keep(); } }, '×'))));
    const n = o.todo.filter(t => t.done).length;
    bar.hidden = !o.todo.length; bar.firstChild.style.width = (o.todo.length ? n / o.todo.length * 100 : 0) + '%'; count.textContent = o.todo.length ? `${n} of ${o.todo.length} done` : '';
  };
  const add = h('input', { class: 'add', maxlength: 200, placeholder: 'Add a step and press Enter', 'aria-label': 'Add a step', onkeydown: ev => {
    if (ev.key !== 'Enter') return; ev.preventDefault(); const t = add.value.trim(); if (!t) return;
    o.todo.push({ text: t, done: false }); add.value = ''; draw(); keep(); } });
  const bar = h('div', { class: 'prog' }, h('i', {})), count = h('small', { class: 'quiet' });
  draw();
  return h('div', { class: 'todobox' }, h('div', { class: 'progrow' }, bar, count), ul, add);
}

// Photos while it is made; only the Studio sees them
function photoStrip(o, canRemove = true) {
  o.photos ||= [];
  const ul = h('ul', { class: 'photos' });
  const keep = () => saveOrder(o, { photos: o.photos }).catch(er => toast('Not saved: ' + er.message, true));
  const draw = () => ul.replaceChildren(...o.photos.map((ph, i) => h('li', {}, h('a', { href: photo(ph.src), target: '_blank', rel: 'noopener', 'aria-label': 'Open photo' }, h('img', { src: photo(ph.src), alt: '', loading: 'lazy' })),
      canRemove ? h('button', { type: 'button', class: 'mini rm', title: 'Remove', 'aria-label': 'Remove this photo', onclick: () => { if (confirm('Remove this photo?')) { o.photos.splice(i, 1); draw(); keep(); } } }, '×') : null)),
    h('li', { class: 'add' }, h('label', {}, h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: async ev => {
      const files = [...ev.target.files]; ev.target.value = '';
      for (const f of files) { try { toast('Adding photo…'); o.photos.push({ src: await db.upload(await shrink(f)) }); draw(); await keep(); } catch (er) { toast(er.message, true); } }
    } }), h('span', {}, '+ Photo'))));
  draw();
  return ul;
}

function orderPage(v, id) {
  const o = data.orders.find(x => x.id === id);
  if (!o) return put(v, h('a', { class: 'back', href: '#orders' }, '‹ Orders'), empty('That order is not here any more.'));
  o.todo ||= []; o.photos ||= []; o.materials ||= [];
  const c = client(o.client_id);
  const state = h('span', { class: 'state quiet', role: 'status' });
  // Typing saves by itself a moment after you stop, and right away when you leave the page or the app
  let timer, waiting = {};
  const flush = () => { clearTimeout(timer); if (!Object.keys(waiting).length) return Promise.resolve(); const all = waiting; waiting = {};
    return saveOrder(o, all).then(() => { state.textContent = 'Saved'; }, er => { state.textContent = 'Not saved'; toast('Not saved: ' + er.message, true); }); };
  const later = patch => { Object.assign(o, patch); Object.assign(waiting, patch); clearTimeout(timer); state.textContent = 'Saving…'; timer = setTimeout(flush, 600); };
  pendingFlush = flush;
  const inp = (k, props = {}, conv = x => x) => h(props.rows ? 'textarea' : 'input', { value: o[k] ?? '', ...props, oninput: ev => later({ [k]: conv(ev.target.value) }) });

  // the step bar: tap to move it along
  const bar = h('div', { class: 'stepbar big', role: 'group', 'aria-label': 'Step' });
  const paint = () => { const i = STEPS.findIndex(([k]) => k === o.status); bar.classList.toggle('off', o.status === 'cancelled');
    bar.replaceChildren(...STEPS.slice(0, 5).map(([k, t], j) => h('button', { type: 'button', class: j <= i && o.status !== 'cancelled' ? 'on' : '', 'aria-pressed': String(k === o.status), onclick: () => move(k) }, h('i', {}), h('span', {}, t))));
    if (o.status === 'cancelled') bar.append(h('p', { class: 'quiet' }, 'Cancelled. Tap a step to bring it back.')); };
  const move = async k => { if (k === o.status) return; await flush(); const was = o.status; o.status = k; paint();
    try { await saveOrder(o, { status: k }); toast(k === 'making' && c ? `Moved to Making. It is on ${c.name.split(' ')[0]}’s client page too.` : k === 'cancelled' ? 'Order cancelled' : 'Moved to ' + STEP[k]); loadHistory(); }
    catch (er) { o.status = was; paint(); toast(er.message, true); } };
  paint();

  const picks = h('div', { class: 'picks' }, data.pieces.map(p => h('label', {}, h('input', { type: 'checkbox', value: p.slug, checked: o.pieces.includes(p.slug), onchange: () => later({ pieces: [...picks.querySelectorAll(':checked')].map(x => x.value) }) }), h('span', {}, p.name))));
  const way = h('select', { onchange: ev => later({ delivery: ev.target.value }) }, Object.entries(WAYS).map(([k, t]) => h('option', { value: k, selected: k === o.delivery }, t)));
  const from = h('select', { onchange: ev => later({ source: ev.target.value }) }, Object.entries(FROM).map(([k, t]) => h('option', { value: k, selected: k === o.source }, t)));
  const who = h('select', { 'aria-label': 'Client', onchange: async ev => { await flush(); try { await saveOrder(o, { client_id: ev.target.value || null }); o.client_id = ev.target.value || null; shell(); } catch (er) { toast(er.message, true); } } },
    h('option', { value: '' }, 'No client'), [...data.clients].sort((a, b) => a.name.localeCompare(b.name)).map(x => h('option', { value: x.id, selected: x.id === o.client_id }, x.name)));

  // ----- payment: price, deposit, and every payment as its own line -----
  const pays = () => data.payments.filter(p => p.order_id === o.id).sort((a, b) => a.paid_on.localeCompare(b.paid_on) || a.created_at.localeCompare(b.created_at));
  const sumLine = h('div', { class: 'paysum' }), payList = h('ul', { class: 'rows pays' });
  const drawPay = () => {
    const left = owed(o), warn = [];
    if (o.price && o.paid > o.price) warn.push('Paid is more than the price.');
    if (o.deposit && open(o) && (o.paid || 0) < o.deposit) warn.push(`Deposit of ${money(o.deposit)} not paid yet.`);
    sumLine.replaceChildren(h('div', {}, h('span', {}, 'Paid'), h('b', {}, money(o.paid || 0))), h('div', {}, h('span', {}, 'Left to pay'), h('b', { class: o.price && !left ? 'ok' : left ? 'late' : '' }, o.price ? (left ? money(left) : 'Paid in full') : 'No price yet')),
      ...warn.map(w => h('p', { class: 'warn' }, w)));
    payList.replaceChildren(...pays().map(p => h('li', { class: 'row' }, h('span', {}, h('b', {}, money(p.amount)), ' ', h('small', {}, [day(p.paid_on), p.method, p.note].filter(Boolean).join(' · '))),
      h('button', { type: 'button', class: 'del show', 'aria-label': 'Remove this payment', title: 'Remove', onclick: () => { if (confirm(`Remove the payment of ${money(p.amount)}?`)) busy(payList, async () => { await db.remove('payments', p.id); data.payments = data.payments.filter(x => x.id !== p.id); await setPaid(); }); } }, '×'))));
  };
  const setPaid = async () => { o.paid = Math.round(pays().reduce((s, p) => s + Number(p.amount), 0) * 100) / 100; drawPay(); await saveOrder(o, { paid: o.paid }); loadHistory(); };
  const amt = h('input', { type: 'number', step: '0.01', inputmode: 'decimal', placeholder: 'Amount', 'aria-label': 'Amount' });
  const when = h('input', { type: 'date', value: today(), 'aria-label': 'Date' });
  const how = h('select', { 'aria-label': 'How they paid' }, ['Cash', 'Card', 'Venmo', 'Zelle', 'Cash App', 'PayPal', 'Other'].map(x => h('option', {}, x)));
  const rec = h('button', { class: 'btn ghost', type: 'button', onclick: () => busy(rec, async () => {
    const a = num(amt.value); if (!a) throw new Error('Write how much they paid.');
    if (!pays().length && o.paid) data.payments.push(await db.save('payments', { order_id: o.id, amount: o.paid, paid_on: (o.created_at || today()).slice(0, 10), method: '', note: 'Paid before' }, true));
    data.payments.push(await db.save('payments', { order_id: o.id, amount: a, paid_on: when.value || today(), method: how.value, note: '' }, true));
    amt.value = ''; await setPaid(); toast(a < 0 ? 'Refund recorded' : 'Payment recorded');
  }) }, 'Record');
  const money$ = k => inp(k, { type: 'number', min: 0, step: '0.01', inputmode: 'decimal', placeholder: '0' }, x => { const n = num(x); setTimeout(() => { drawPay(); costs(); }); return n; });
  const pay = h('input', { type: 'url', value: o.pay_link || '', placeholder: 'https://…', oninput: ev => { const u = ev.target.value.trim(), good = !u || /^https:\/\//.test(u); payHint.classList.toggle('late', !good); if (good) later({ pay_link: u || null }); } });
  const payHint = h('small', {}, 'Starts with https://. Their account shows a Pay button while something is left.');
  drawPay();

  // ----- materials: Needed → Set aside → Used. Used ones come off the inventory; Undo puts them back -----
  const matList = h('ul', { class: 'rows mats' }), costLine = h('p', { class: 'costline' }), asGoNote = h('p', { class: 'quiet' });
  const sup = id => data.supplies.find(x => x.id === id);
  const matCost = () => o.materials.reduce((s, m) => s + (sup(m.id)?.my_cost || 0) * (m.qty || 0), 0);
  const costs = () => { const mc = matCost();
    matList.querySelectorAll('.mc').forEach(el => { const m = o.materials[el.dataset.i]; el.textContent = m ? money((sup(m.id)?.my_cost || 0) * (m.qty || 0)) : ''; });
    costLine.replaceChildren(h('span', {}, 'Materials ', h('b', {}, money(mc))), o.price ? h('span', {}, 'Profit ', h('b', { class: o.price - mc < 0 ? 'late' : 'ok' }, money(o.price - mc))) : h('span', { class: 'quiet' }, 'Add a price to see the profit')); };
  const keepMats = async () => { await flush(); try { await saveOrder(o, { materials: o.materials }); } catch (er) { toast('Not saved: ' + er.message, true); } dots(); };
  const setMat = async (m, st) => { const r = sup(m.id);
    if (st === 'set' && r && freeOf(r) < m.qty && !confirm(`Only ${qtyText(freeOf(r))} ${r.item} free in your inventory. Set aside ${qtyText(m.qty)} anyway?`)) return;
    m.state = st; drawMats(); await keepMats(); if (r && st === 'set') lowWarn(r); };
  const use = async m => { const r = sup(m.id);
    if (r && (r.quantity || 0) < m.qty && !confirm(`Your inventory has ${qtyText(r.quantity)} ${r.item}. Use ${qtyText(m.qty)} anyway? It goes down to 0.`)) return;
    try { if (r) await changeStock(r, -(m.qty || 0)); } catch (er) { return toast('Not changed: ' + er.message, true); }
    m.state = 'used'; m.used_on = today(); drawMats(); await keepMats();
    if (r) { if (isLow(r)) lowWarn(r); else toast(`${qtyText(m.qty)} ${r.item} taken from inventory`); } };
  const unuse = async m => { const r = sup(m.id);
    try { if (r) await changeStock(r, m.qty || 0); } catch (er) { return toast('Not changed: ' + er.message, true); }
    m.state = 'set'; delete m.used_on; drawMats(); await keepMats(); toast('Put back in inventory'); };
  const pick = h('select', { 'aria-label': 'Add a material' });
  const drawMats = () => {
    matList.replaceChildren(...o.materials.map((m, i) => { m.state ||= 'planned'; const r = sup(m.id);
      const acts = m.state === 'planned' ? [h('button', { type: 'button', class: 'pill', onclick: () => setMat(m, 'set') }, 'Set aside'), h('button', { type: 'button', class: 'pill go', onclick: () => use(m) }, 'Used')]
        : m.state === 'set' ? [h('button', { type: 'button', class: 'pill go', onclick: () => use(m) }, 'Used'), h('button', { type: 'button', class: 'text tiny', onclick: () => setMat(m, 'planned') }, 'Release')]
        : [h('span', { class: 'pill done' }, 'Used ✓'), h('button', { type: 'button', class: 'text tiny', onclick: () => unuse(m) }, 'Undo')];
      return h('li', { class: 'mrow mat-' + m.state },
        h('span', { class: 'mname' }, h('b', {}, r?.item || 'Removed from inventory'), h('small', { class: r && m.state === 'planned' && freeOf(r) < m.qty ? 'late' : '' }, !r ? '' : m.state === 'used' ? `Taken from inventory${m.used_on ? ' ' + day(m.used_on) : ''}` : m.state === 'set' ? `Set aside · ${qtyText(r.quantity)} in stock` : `Needed · ${qtyText(freeOf(r))} free`)),
        h('input', { type: 'number', class: 'mq', min: 0, step: 'any', inputmode: 'decimal', value: m.qty, disabled: m.state !== 'planned', 'aria-label': 'How many', oninput: ev => { m.qty = num(ev.target.value) || 0; later({ materials: o.materials }); costs(); } }),
        h('small', { class: 'mc', 'data-i': i }), h('span', { class: 'macts' }, acts),
        m.state === 'planned' ? h('button', { type: 'button', class: 'del show', 'aria-label': 'Remove', title: 'Remove', onclick: () => { o.materials.splice(i, 1); drawMats(); keepMats(); } }, '×') : h('span', {})); }));
    asGoNote.hidden = !(o.pick_as_go && !o.materials.length); asGoNote.textContent = 'Picking materials as you go. Add each one here when you use it.';
    const left = data.supplies.filter(s => s.item && !o.materials.some(m => m.id === s.id));
    pick.replaceChildren(h('option', { value: '' }, data.supplies.some(s => s.item) ? '+ Add a material from your inventory' : 'Your inventory is empty'), ...left.map(s => h('option', { value: s.id }, `${s.item} (${qtyText(freeOf(s))} free)`)));
    pick.disabled = !left.length; costs();
  };
  pick.addEventListener('change', () => { if (!pick.value) return; o.materials.push({ id: pick.value, qty: 1, state: 'planned' }); drawMats(); keepMats(); });
  drawMats();

  // ----- history -----
  const hist = h('ol', { class: 'hist' });
  const loadHistory = () => db.events(o.id).then(ev => hist.replaceChildren(...(ev.length ? ev.map(e => h('li', {}, h('span', {}, e.what), h('small', {}, stamp(e.at)))) : [h('li', { class: 'quiet' }, 'Nothing yet.')])), () => hist.replaceChildren(h('li', { class: 'quiet' }, 'The history could not load.')));
  loadHistory();

  const end = o.status === 'cancelled'
    ? h('button', { class: 'text danger', type: 'button', onclick: () => { if (confirm('Delete this order for good? Its payments and history go with it.')) busy(end, async () => { pendingFlush = null; await db.remove('orders', o.id); data.orders = data.orders.filter(x => x.id !== o.id); data.payments = data.payments.filter(x => x.order_id !== o.id); toast('Order deleted'); location.hash = '#orders'; }); } }, 'Delete for good')
    : h('button', { class: 'text quietbtn', type: 'button', onclick: async () => { if (confirm('Cancel this order?')) { await move('cancelled'); shell(); } } }, 'Cancel order');

  put(v,
    h('a', { class: 'back', href: '#orders' }, '‹ Orders'),
    h('div', { class: 'head' }, h('div', {}, h('p', { class: 'eyebrow' }, `#${o.id} · ${FROM[o.source] || ''} · ${new Date(o.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`), h('h1', {}, orderTitle(o))), h('div', { class: 'acts' }, state)),
    bar,
    h('div', { class: 'opage' },
      h('div', { class: 'col-main' },
        h('section', { class: 'card' }, h('h2', {}, 'The request'), field('What is it?', inp('title', { maxlength: 80 })), field('Details', inp('details', { rows: 4, maxlength: 1500 }), o.source === 'website' ? 'Written by the customer on the website.' : null),
          h('details', { class: 'fold', open: o.pieces.length > 0 }, h('summary', {}, 'From the shop'), picks),
          h('div', { class: 'grid2' }, field('Needed by', inp('needed_by', { type: 'date' }, x => x || null)), field('How it reaches them', way))),
        h('section', { class: 'card' }, h('h2', {}, 'To do'), todoList(o)),
        h('section', { class: 'card' }, h('h2', {}, 'Photos'), h('p', { class: 'quiet' }, 'Progress photos for you. They are not shown on the website or in the client’s account.'), photoStrip(o)),
        h('section', { class: 'card' }, h('h2', {}, 'Materials'), asGoNote, matList, pick, costLine)),
      h('div', { class: 'col-side' },
        h('section', { class: 'card' }, h('div', { class: 'who-card' }, h('span', { class: 'av', 'aria-hidden': 'true' }, (c?.name || '?').trim()[0]?.toUpperCase()), h('div', { class: 'who' }, h('b', {}, c?.name || 'No client'), h('small', {}, c ? [c.instagram && '@' + c.instagram.replace(/^@/, ''), c.phone, c.email].filter(Boolean).join(' · ') || 'No contact saved' : ''))),
          c ? h('a', { class: 'text', href: '#clients', onclick: () => { openClient = c.id; } }, 'Client page →') : null,
          h('details', { class: 'fold' }, h('summary', {}, 'Change client or where it came from'), h('div', { class: 'stack' }, field('Client', who), field('Where it came from', from)))),
        h('section', { class: 'card' }, h('h2', {}, 'Payment'), h('div', { class: 'grid2' }, field('Price', money$('price')), field('Deposit to start', money$('deposit'), 'Optional')), sumLine, payList,
          h('details', { class: 'fold' }, h('summary', {}, '+ Record a payment'), h('div', { class: 'payform' }, amt, when, how, rec), h('small', { class: 'quiet' }, 'A minus amount records a refund.')),
          field('Payment link', pay, payHint)),
        c && (c.user_id || data.messages.some(m => m.client_id === c.id)) ? h('section', { class: 'card' }, h('h2', {}, 'Messages'), chatThread(c.id)) : null,
        h('section', { class: 'card' }, h('h2', {}, 'Private notes'), inp('notes', { rows: 4, maxlength: 3000, placeholder: 'Only you see these', 'aria-label': 'Private notes' })),
        h('details', { class: 'card fold hist-card' }, h('summary', {}, 'History'), hist),
        h('div', {}, end))));
}

// ---------- the sheet (editor that slides in) ----------
function sheet(title, body, foot) {
  const d = h('dialog', { class: 'sheet', 'aria-label': title }, h('div', { class: 'top' }, h('h2', {}, title), h('button', { class: 'x', type: 'button', 'aria-label': 'Close', onclick: () => d.close() }, '×')), h('div', { class: 'body' }, body), h('div', { class: 'foot' }, foot));
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', ev => { if (ev.target === d) d.close(); });
  document.body.append(d); d.showModal();
  return d;
}
const field = (label, input, hint) => h('label', { class: 'field' }, h('span', {}, label), input, hint ? h('small', {}, hint) : null);

// A new order needs only three things; everything else is filled in on its own page
function orderSheet(_, forClient) {
  const who = h('select', {}, h('option', { value: '' }, 'Choose a client'), h('option', { value: '+' }, '+ New client'), [...data.clients].sort((a, b) => a.name.localeCompare(b.name)).map(c => h('option', { value: c.id, selected: c.id === forClient?.id }, c.name)));
  const newName = h('input', { placeholder: 'Their name', hidden: true, maxlength: 120 });
  who.addEventListener('change', () => { newName.hidden = who.value !== '+'; if (!newName.hidden) newName.focus(); });
  const title = h('input', { maxlength: 80, placeholder: 'Blush peony for Mom’s birthday' });
  const need = h('input', { type: 'date' });
  const from = h('select', {}, Object.entries(FROM).filter(([k]) => k !== 'website').map(([k, t]) => h('option', { value: k }, t)));
  // What it will need from the inventory, or decide while making it
  let mats = [], asGo = false;
  const hold = h('input', { type: 'checkbox', checked: true });
  const matBox = h('div', { class: 'stack' });
  const drawNew = () => {
    const left = data.supplies.filter(s => s.item && !mats.some(m => m.id === s.id));
    matBox.replaceChildren(
      h('div', { class: 'seg2', role: 'group', 'aria-label': 'Materials' }, h('button', { type: 'button', 'aria-pressed': String(!asGo), onclick: () => { asGo = false; drawNew(); } }, 'Choose now'), h('button', { type: 'button', 'aria-pressed': String(asGo), onclick: () => { asGo = true; drawNew(); } }, 'Pick as I go')),
      ...(asGo ? [h('p', { class: 'quiet' }, 'Add materials on the order as you use them.')] : [
        h('ul', { class: 'rows mats' }, mats.map((m, i) => { const r = data.supplies.find(x => x.id === m.id), short = r && freeOf(r) < m.qty;
          return h('li', { class: 'mrow new' }, h('span', { class: 'mname' }, h('b', {}, r?.item), h('small', { class: short ? 'late' : '' }, `${qtyText(r ? freeOf(r) : 0)} free${short ? ' · not enough' : ''}`)),
            h('input', { type: 'number', class: 'mq', min: 0, step: 'any', inputmode: 'decimal', value: m.qty, 'aria-label': 'How many ' + (r?.item || ''), onchange: ev => { m.qty = num(ev.target.value) || 0; drawNew(); } }),
            h('button', { type: 'button', class: 'del show', 'aria-label': 'Remove', onclick: () => { mats.splice(i, 1); drawNew(); } }, '×')); })),
        h('select', { 'aria-label': 'Add a material', disabled: !left.length, onchange: ev => { if (ev.target.value) { mats.push({ id: ev.target.value, qty: 1 }); drawNew(); } } },
          h('option', { value: '' }, data.supplies.some(s => s.item) ? '+ Add what it needs' : 'Your inventory is empty'), ...left.map(s => h('option', { value: s.id }, `${s.item} (${qtyText(freeOf(s))} free)`))),
        mats.length ? h('label', { class: 'switch' }, hold, h('span', {}, 'Set them aside now')) : null]).filter(Boolean));
  };
  drawNew();
  const save = h('button', { class: 'btn', type: 'button', onclick: () => busy(save, async () => {
    if (!title.value.trim()) throw new Error('Say what the order is.');
    let cid = who.value === '+' ? null : who.value || null;
    if (who.value === '+') {
      if (!newName.value.trim()) throw new Error('Write the new client’s name.');
      const c = await db.save('clients', { name: newName.value.trim(), instagram: '', phone: '', email: '', place: '', notes: '' }, true);
      data.clients.push(c); cid = c.id;
    }
    const r = await db.save('orders', { client_id: cid, title: title.value.trim(), details: '', pieces: [], needed_by: need.value || null, delivery: '', price: null, deposit: null, paid: 0, status: 'new', source: from.value, notes: '', todo: [], photos: [], materials: asGo ? [] : mats.filter(m => m.qty > 0).map(m => ({ id: m.id, qty: m.qty, state: hold.checked ? 'set' : 'planned' })), pick_as_go: asGo }, true);
    data.orders.push(r); d.close(); toast('Order added'); goOrder(r);
    if (!asGo && hold.checked) for (const m of mats) { const x = data.supplies.find(y => y.id === m.id); if (x && isLow(x)) lowWarn(x); }
  }) }, 'Add order');
  const d = sheet('New order', [field('Client', h('div', { class: 'stack' }, who, newName)), field('What is it?', title), h('div', { class: 'grid2' }, field('Needed by', need, 'Optional'), field('Where it came from', from)), h('fieldset', { class: 'field' }, h('legend', {}, 'Materials it will need'), matBox)], [null, save]);
  title.focus();
}

// ---------- Clients ----------
// Each client opens like a drawer: numbers at a glance, what is being made (steps to do, photos), and the rest of their orders
let clientFind = '', openClient = null;
const busyWith = c => data.orders.filter(o => o.client_id === c.id && ['making', 'ready'].includes(o.status));
function clients(v) {
  const list = h('ul', { class: 'clist' });
  const draw = () => {
    const f = clientFind.trim().toLowerCase();
    const rows = data.clients.filter(c => !f || [c.name, c.instagram, c.phone, c.email, c.place].join(' ').toLowerCase().includes(f))
      .sort((a, b) => (busyWith(b).length > 0) - (busyWith(a).length > 0) || a.name.localeCompare(b.name));
    list.replaceChildren(...rows.map(c => {
      const os = data.orders.filter(o => o.client_id === c.id), due = os.reduce((s, o) => s + owed(o), 0), wip = busyWith(c).length, isOpen = openClient === c.id;
      return h('li', { class: isOpen ? 'open' : '' }, h('button', { class: 'crow', 'aria-expanded': String(isOpen), onclick: () => { openClient = isOpen ? null : c.id; draw(); } }, h('span', { class: 'av', 'aria-hidden': 'true' }, c.name.trim()[0]?.toUpperCase() || '?'),
        h('span', { class: 'who' }, h('b', {}, c.name, wip ? h('em', { class: 'wipb' }, wip + ' being made') : null, c.user_id ? h('em', { class: 'acc', title: 'Has an account on the website' }, 'Account') : null, unread(c.id) ? h('em', { class: 'unread' }, unread(c.id) + ' new') : null), h('small', {}, [c.instagram && '@' + c.instagram.replace(/^@/, ''), c.phone, c.email].filter(Boolean).join(' · ') || 'No contact saved')),
        h('span', { class: 'num' }, os.length + (os.length === 1 ? ' order' : ' orders'), due ? h('small', { class: 'late' }, money(due) + ' due') : null), h('span', { class: 'chev', 'aria-hidden': 'true' })),
        isOpen ? clientPanel(c) : null);
    }));
    if (!rows.length) list.replaceChildren(h('li', {}, empty(data.clients.length ? 'Nobody by that name.' : 'No clients yet. People who order on the website are added by themselves.')));
    list.querySelector('li.open')?.scrollIntoView({ block: 'nearest' });
  };
  put(v, head('Clients', h('input', { type: 'search', placeholder: 'Search', value: clientFind, 'aria-label': 'Search clients', oninput: ev => { clientFind = ev.target.value; draw(); } }), h('button', { class: 'btn', onclick: () => clientSheet() }, '+ New client')), list);
  draw();
}
function clientPanel(c) {
  const os = data.orders.filter(o => o.client_id === c.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const wip = busyWith(c), asks = os.filter(o => ['new', 'talking'].includes(o.status)), past = os.filter(o => !open(o));
  const spent = os.reduce((s, o) => s + (o.status === 'cancelled' ? 0 : o.paid || 0), 0), due = os.reduce((s, o) => s + owed(o), 0);
  const stat = (n, t, cls) => h('div', { class: cls || '' }, h('strong', {}, n), h('span', {}, t));
  const line = o => h('li', {}, h('a', { class: 'row', href: '#order/' + o.id }, h('span', {}, orderTitle(o)), h('small', {}, STEP[o.status] + (o.price ? ' · ' + money(o.price) : ''))));
  const talks = c.user_id || data.messages.some(m => m.client_id === c.id);
  return h('div', { class: 'cpanel' },
    h('div', { class: 'mini-stats' }, stat(os.length, os.length === 1 ? 'order' : 'orders'), stat(wip.length, 'being made'), stat(money(spent), 'paid so far'), stat(money(due), 'still owed', due ? 'late' : '')),
    h('h3', {}, 'Being made'),
    wip.length ? h('div', { class: 'wips' }, wip.map(o => { const d = o.needed_by && daysTo(o.needed_by);
      return h('article', { class: 'wip' }, h('div', { class: 'gh' }, h('div', {}, h('b', {}, orderTitle(o)), h('small', { class: 'quiet' + (d !== '' && d < 0 ? ' late' : '') }, ' · ' + STEP[o.status] + (o.needed_by ? ' · needed ' + day(o.needed_by) : ''))), h('a', { class: 'text', href: '#order/' + o.id }, 'Open order →')),
        todoList(o), photoStrip(o, false)); }))
      : h('p', { class: 'quiet' }, 'Nothing being made for ' + c.name.split(' ')[0] + ' right now. Orders show here once they move to Making.'),
    asks.length ? [h('h3', {}, 'Requests'), h('ul', { class: 'rows' }, asks.map(line))] : null,
    past.length ? h('details', { class: 'fold' }, h('summary', {}, `Past orders (${past.length})`), h('ul', { class: 'rows' }, past.map(line))) : null,
    c.address?.line1 || c.contact_pref ? h('p', { class: 'quiet' }, [c.address?.line1 && 'Address: ' + [c.address.line1, c.address.line2, [c.address.city, c.address.state].filter(Boolean).join(', ') + (c.address.zip ? ' ' + c.address.zip : '')].filter(Boolean).join(', '), c.contact_pref && 'Likes to be reached by ' + { messages: 'messages on the website', email: 'email', text: 'text message', call: 'phone call' }[c.contact_pref]].filter(Boolean).join(' · ')) : null,
    c.notes ? h('p', { class: 'cnote' }, c.notes) : null,
    h('div', { class: 'cacts' }, talks ? h('button', { class: 'text', type: 'button', onclick: () => { panel.hidden = false; panelClient = c.id; drawPanel(); } }, 'Message') : null,
      h('button', { class: 'text', type: 'button', onclick: () => orderSheet(null, c) }, '+ New order'), h('button', { class: 'text', type: 'button', onclick: () => clientSheet(c) }, 'Edit details')));
}
function clientSheet(c) {
  const isNew = !c;
  c = c ? structuredClone(c) : { name: '', instagram: '', phone: '', email: '', place: '', notes: '' };
  const f = Object.fromEntries(['name', 'instagram', 'phone', 'email', 'place'].map(k => [k, h('input', { value: c[k], maxlength: 120, type: k === 'email' ? 'email' : k === 'phone' ? 'tel' : 'text', placeholder: { instagram: 'their.handle', place: 'Flint' }[k] || '' })]));
  const notes = h('textarea', { rows: 4, value: c.notes, maxlength: 3000, placeholder: 'Favorite colors, sizes, birthdays…' });
  const save = h('button', { class: 'btn', type: 'button', onclick: () => busy(save, async () => {
    const row = { ...(isNew ? {} : { id: c.id }), name: f.name.value.trim(), instagram: f.instagram.value.trim().replace(/^@/, ''), phone: f.phone.value.trim(), email: f.email.value.trim(), place: f.place.value.trim(), notes: notes.value.trim() };
    if (!row.name) throw new Error('Write their name.');
    const r = await db.save('clients', row, isNew);
    if (isNew) data.clients.push(r); else Object.assign(data.clients.find(x => x.id === c.id), r);
    openClient = r.id; d.close(); toast(isNew ? 'Client added' : 'Saved'); shell();
  }) }, isNew ? 'Add client' : 'Save');
  // A card with a website account stays (deleting it would lock them out); duplicates are merged instead
  const del = isNew ? null : h('button', { class: 'text danger', type: 'button', onclick: () => {
    if (c.user_id) return toast(`${c.name} has an account on the website, so this card stays. Merge it instead if it is a duplicate.`, true);
    if (confirm(`Delete ${c.name}? Their orders are kept, but your messages with them are deleted.`)) busy(del, async () => { await db.remove('clients', c.id); data.clients = data.clients.filter(x => x.id !== c.id); data.orders.forEach(o => { if (o.client_id === c.id) o.client_id = null; }); data.messages = data.messages.filter(m => m.client_id !== c.id); d.close(); toast('Client deleted'); shell(); });
  } }, 'Delete');
  const others = isNew ? [] : data.clients.filter(x => x.id !== c.id).sort((a, b) => a.name.localeCompare(b.name));
  const into = h('select', { 'aria-label': 'Keep this card' }, h('option', { value: '' }, 'Choose the card to keep'), others.map(x => h('option', { value: x.id }, x.name + ([x.email, x.phone].filter(Boolean).length ? ' · ' + [x.email, x.phone].filter(Boolean)[0] : ''))));
  const mergeBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => busy(mergeBtn, async () => {
    const k = client(into.value); if (!k) throw new Error('Choose the card to keep.');
    if (!confirm(`Move ${c.name}’s orders, messages and details into ${k.name}? This card is then removed.`)) return;
    await db.merge(k.id, c.id); await load(); openClient = k.id; d.close(); toast(`Merged into ${k.name}`); shell();
  }) }, 'Merge');
  const d = sheet(isNew ? 'New client' : c.name, [
    field('Name', f.name), h('div', { class: 'grid2' }, field('Instagram', f.instagram, c.instagram ? h('a', { href: 'https://ig.me/m/' + encodeURIComponent(c.instagram), target: '_blank', rel: 'noopener' }, 'Message on Instagram ↗') : null), field('Phone', f.phone)),
    h('div', { class: 'grid2' }, field('Email', f.email), field('Town', f.place)), field('Notes', notes),
    others.length ? h('details', { class: 'fold' }, h('summary', {}, 'Same person twice? Merge cards'), h('p', { class: 'quiet' }, 'Moves everything from this card into the one you choose, then removes this card.'), h('div', { class: 'payform' }, into, mergeBtn)) : null],
    [del, save]);
}

// ---------- Messages: on each client, and the chat bubble in the corner ----------
const unread = cid => data.messages.filter(m => m.client_id === cid && !m.from_studio && !m.read_at).length;
const live = new Set(); // threads on screen, redrawn when a message comes or goes
const stamp = d => { const t = new Date(d), now = new Date(); return (t.toDateString() === now.toDateString() ? '' : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ') + t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
function chatThread(cid) {
  const list = h('ol', { class: 'thread' });
  const draw = () => {
    const ms = data.messages.filter(m => m.client_id === cid);
    list.replaceChildren(...ms.map(m => h('li', { class: m.from_studio ? 'me' : 'them' }, h('p', {}, m.body), h('small', {}, stamp(m.created_at)))),
      ...(ms.length ? [] : [h('li', { class: 'none' }, 'No messages yet. Write the first one.')]));
    const last = ms.filter(m => m.from_studio).at(-1);
    if (last?.read_at && ms.at(-1) === last) list.lastElementChild.append(h('small', { class: 'seen' }, 'Seen'));
    list.scrollTop = list.scrollHeight;
    if (unread(cid) && list.isConnected) db.markRead(cid).then(() => { data.messages.forEach(m => { if (m.client_id === cid && !m.from_studio) m.read_at ||= new Date().toISOString(); }); badge(); }).catch(() => {});
  };
  const text = h('textarea', { rows: 2, maxlength: 4000, placeholder: 'Write a message…', 'aria-label': 'Message', onkeydown: ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); form.requestSubmit(); } } });
  const form = h('form', { class: 'compose', onsubmit: ev => { ev.preventDefault(); const body = text.value.trim(); if (!body) return; text.value = '';
    db.send(cid, body).then(m => { if (!data.messages.some(x => x.id === m.id)) data.messages.push(m); redraw(); }).catch(er => { text.value = body; toast('Not sent: ' + er.message, true); }); } },
    text, h('button', { class: 'btn', type: 'submit' }, 'Send'));
  const box = h('div', { class: 'talkbox' }, list, form);
  const entry = { box, draw };
  live.add(entry);
  requestAnimationFrame(draw);
  return box;
}
const redraw = () => { for (const t of [...live]) t.box.isConnected ? t.draw() : live.delete(t); badge(); };

let bubbleBtn, panel, panelClient = null;
function badge() {
  if (!bubbleBtn) return;
  const n = data.clients.reduce((s, c) => s + unread(c.id), 0);
  const b = bubbleBtn.querySelector('b'); b.hidden = !n; b.textContent = n;
  bubbleBtn.setAttribute('aria-label', n ? `Messages, ${n} new` : 'Messages');
  if (panel && !panel.hidden && !panelClient) drawPanel();
}
function drawPanel() {
  const last = cid => data.messages.filter(m => m.client_id === cid).at(-1);
  if (panelClient) {
    const c = client(panelClient);
    panel.replaceChildren(h('div', { class: 'p-top' }, h('button', { class: 'x', type: 'button', 'aria-label': 'Back', onclick: () => { panelClient = null; drawPanel(); } }, '‹'), h('b', {}, c?.name || 'Client'), h('button', { class: 'text', type: 'button', onclick: () => { panel.hidden = true; openClient = c.id; if (location.hash === '#clients') shell(); else location.hash = '#clients'; } }, 'Client page')), chatThread(panelClient));
    return;
  }
  const people = data.clients.filter(c => c.user_id || last(c.id)).sort((a, b) => (last(b.id)?.created_at || b.created_at).localeCompare(last(a.id)?.created_at || a.created_at));
  panel.replaceChildren(h('div', { class: 'p-top' }, h('b', {}, 'Messages'), h('button', { class: 'x', type: 'button', 'aria-label': 'Close', onclick: () => { panel.hidden = true; } }, '×')),
    people.length ? h('ul', { class: 'convos' }, people.map(c => { const m = last(c.id), n = unread(c.id);
      return h('li', {}, h('button', { type: 'button', class: n ? 'new' : '', onclick: () => { panelClient = c.id; drawPanel(); } }, h('span', { class: 'av', 'aria-hidden': 'true' }, c.name.trim()[0]?.toUpperCase() || '?'),
        h('span', { class: 'who' }, h('b', {}, c.name), h('small', {}, m ? (m.from_studio ? 'You: ' : '') + m.body.slice(0, 70) : 'Has an account, no messages yet')), n ? h('em', { class: 'unread' }, n) : null)); }))
      : h('p', { class: 'quiet pad' }, 'When clients make an account on the website, you can talk with them here.'));
}
function chatBubble() {
  bubbleBtn = h('button', { class: 'bubble', type: 'button', onclick: () => { panel.hidden = !panel.hidden; if (!panel.hidden) drawPanel(); } }, icon('M4 5h16v11H9l-5 4z'), h('b', { hidden: true }));
  panel = h('div', { class: 'bubble-panel', hidden: true, role: 'dialog', 'aria-label': 'Messages' });
  document.body.append(panel, bubbleBtn);
  badge();
  db.listen(async (table, kind, m, old) => {
    if (table === 'orders') return orderChanged(kind, m);
    if (kind === 'INSERT' && !data.messages.some(x => x.id === m.id)) {
      data.messages.push(m);
      if (!client(m.client_id)) data.clients = await db.list('clients'); // someone new made an account
      if (!m.from_studio) toast(`New message from ${client(m.client_id)?.name || 'a client'}`);
    } else if (kind === 'UPDATE') { const x = data.messages.find(y => y.id === m.id); if (x) Object.assign(x, m); }
    else if (kind === 'DELETE') data.messages = data.messages.filter(y => y.id !== (old?.id ?? m?.id));
    redraw();
  });
}

// ---------- Shop: the pieces on the website ----------
function shop(v) {
  const grid = h('ul', { class: 'inv' }, data.pieces.map(p => h('li', {}, h('button', { class: 'pcard' + (p.show ? '' : ' off'), onclick: () => pieceSheet(p) },
    h('span', { class: 'ph' }, p.photos[0] ? h('img', { src: photo(p.photos[0].src), alt: '', loading: 'lazy', style: `object-position:${p.focus}` }) : h('i', {}, 'No photo'), p.show ? null : h('em', { class: 'hid' }, 'Hidden')),
    h('b', {}, p.name), h('span', { class: 'price' }, priceText(p), p.stock !== null && p.status !== 'sold' ? h('span', { class: p.stock ? '' : 'late' }, ` · ${p.stock} left`) : null)))));
  put(v, head('Shop', h('button', { class: 'btn', onclick: () => pieceSheet() }, '+ Add a piece')), h('p', { class: 'quiet lead' }, 'The flowers on your website. Tap one to change its price, photos or words.'), grid);
}
const priceText = p => p.status === 'sold' ? 'Sold' : p.price ? money(p.price) : p.starting_at ? 'Starting at ' + money(p.starting_at) : 'Price on request';

function pieceSheet(p) {
  const isNew = !p;
  p = p ? structuredClone(p) : { slug: '', name: '', kind: 'vase', line: '', about: '', facts: [], status: 'made-to-order', price: null, starting_at: null, pay_link: null, stock: null, show: true, focus: '50% 50%', photos: [], sort: data.pieces.length };
  let photos = [...p.photos];
  const strip = h('ul', { class: 'photos' });
  // Tap a photo to make it the cover; the × shows when the pointer is over it
  const drawPhotos = () => strip.replaceChildren(...photos.map((ph, i) => h('li', {}, i ? h('button', { type: 'button', class: 'pick', title: 'Make this the cover', 'aria-label': 'Make this photo the cover', onclick: () => { photos.unshift(...photos.splice(i, 1)); drawPhotos(); } }, h('img', { src: photo(ph.src), alt: '' })) : [h('img', { src: photo(ph.src), alt: '' }), h('span', { class: 'cover' }, 'Cover')], h('button', { type: 'button', class: 'mini rm', title: 'Remove', 'aria-label': 'Remove this photo', onclick: () => { photos.splice(i, 1); drawPhotos(); } }, '×'))),
    h('li', { class: 'add' }, h('label', {}, h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: async ev => {
      const files = [...ev.target.files]; ev.target.value = '';
      for (const f of files) { try { toast('Adding photo…'); photos.push({ src: await db.upload(await shrink(f)), alt: '' }); drawPhotos(); } catch (er) { toast(er.message, true); } }
    } }), h('span', {}, '+ Add photos'))));
  drawPhotos();
  const name = h('input', { value: p.name, maxlength: 80, required: true });
  const kinds = h('div', { class: 'picks' }, Object.entries(BD.kinds).map(([k, t]) => h('label', {}, h('input', { type: 'checkbox', value: k, checked: p.kind.split(' ').includes(k) }), h('span', {}, t))));
  const line = h('input', { value: p.line, maxlength: 140, placeholder: 'One sentence under the name' });
  const about = h('textarea', { rows: 4, value: p.about, maxlength: 2000 });
  const facts = h('textarea', { rows: 3, value: p.facts.join('\n'), placeholder: 'One per line, like: Hangs on the wall' });
  const status = h('select', {}, Object.entries(STATUS).map(([k, t]) => h('option', { value: k, selected: k === p.status }, t)));
  const price = h('input', { type: 'number', min: 0, step: '0.01', inputmode: 'decimal', value: p.price ?? '' });
  const from = h('input', { type: 'number', min: 0, step: '0.01', inputmode: 'decimal', value: p.starting_at ?? '' });
  const stock = h('input', { type: 'number', min: 0, step: 1, inputmode: 'numeric', value: p.stock ?? '', placeholder: 'Not counted' });
  const show = h('input', { type: 'checkbox', checked: p.show });
  const pay = h('input', { type: 'url', value: p.pay_link || '', placeholder: 'https://buy.stripe.com/…' });
  const save = h('button', { class: 'btn', type: 'button', onclick: () => busy(save, async () => {
    const row = { slug: p.slug, name: name.value.trim(), kind: [...kinds.querySelectorAll(':checked')].map(x => x.value).join(' ') || 'vase', line: line.value.trim(), about: about.value.trim(), facts: facts.value.split('\n').map(s => s.trim()).filter(Boolean), status: status.value, price: num(price.value) || null, starting_at: num(from.value) || null, pay_link: pay.value.trim() || null, stock: num(stock.value), show: show.checked, focus: p.focus, photos, sort: p.sort };
    if (!row.name) throw new Error('Give the piece a name.');
    if (row.pay_link && !/^https:\/\/buy\.stripe\.com\//.test(row.pay_link)) throw new Error('The payment link must start with https://buy.stripe.com/');
    if (row.pay_link && !row.price) throw new Error('A payment link needs a price next to it.');
    if (isNew) { let s = slugify(row.name), n = 2; while (data.pieces.some(x => x.slug === s)) s = slugify(row.name) + '-' + n++; row.slug = s; }
    const r = await db.save('pieces', row, isNew);
    if (isNew) data.pieces.push(r); else Object.assign(data.pieces.find(x => x.slug === p.slug), r);
    d.close(); toast(isNew ? 'Piece added' : 'Saved'); shell();
  }) }, isNew ? 'Add piece' : 'Save');
  const del = isNew ? null : h('button', { class: 'text danger', type: 'button', onclick: () => { const used = data.orders.filter(o => o.pieces.includes(p.slug)).length; if (confirm(`Delete ${p.name} for good?${used ? ` ${used} ${used === 1 ? 'order mentions' : 'orders mention'} it.` : ''} To take it off the website for now, untick “Show on the website” instead.`)) busy(del, async () => { await db.remove('pieces', p.slug); data.pieces = data.pieces.filter(x => x.slug !== p.slug); d.close(); toast('Piece deleted'); shell(); }); } }, 'Delete');
  const d = sheet(isNew ? 'New piece' : p.name, [
    strip, field('Name', name), h('label', { class: 'switch' }, show, h('span', {}, 'Show on the website')),
    h('section', { class: 'group' }, h('h3', {}, 'Price'), h('div', { class: 'grid2' }, field('Price', price, 'For a fixed price'), field('Starting at', from, 'If it depends')), h('div', { class: 'grid2' }, field('Status', status), field('How many ready', stock, 'Empty if you don’t count'))),
    h('details', { class: 'fold' }, h('summary', {}, 'Words on the website'), h('div', { class: 'stack' }, field('Short line', line), field('About it', about), field('Little facts', facts),
      h('fieldset', { class: 'field' }, h('legend', {}, 'Where it shows in the shop'), kinds))),
    h('details', { class: 'fold' }, h('summary', {}, 'Online payment (Stripe)'), field('Payment link', pay, 'Optional. Shows a “Buy now” button for a fixed price.'))], [del, save]);
}

// ---------- Inventory: a sheet like Excel ----------
// Every cell is typed into directly and saved on its own. Quantity has − and + next to it.
function inventory(v) {
  const rows = data.supplies;
  const saveRow = async (r, patch) => { try { const back = await db.save('supplies', { id: r.id, ...patch }); r.updated_at = back.updated_at; } catch (er) { toast('Not saved: ' + er.message, true); } };
  const timers = new Map(), waiting = new Map(); // changes typed close together are saved together
  const later = (r, patch, ms = 600) => { clearTimeout(timers.get(r.id)); Object.assign(r, patch); totals(); waiting.set(r.id, { ...waiting.get(r.id), ...patch });
    timers.set(r.id, setTimeout(() => { const all = waiting.get(r.id); waiting.delete(r.id); saveRow(r, all); }, ms)); };
  pendingFlush = () => { for (const [id, all] of waiting) { clearTimeout(timers.get(id)); db.save('supplies', { id, ...all }).catch(er => toast('Not saved: ' + er.message, true)); } waiting.clear(); };
  const cell = (r, k, type, extra = {}) => h('input', { class: 'cell ' + k, type, value: r[k] ?? '', 'aria-label': COLS[k], ...extra,
    oninput: ev => later(r, { [k]: type === 'number' ? num(ev.target.value) ?? (k === 'quantity' ? 0 : null) : ev.target.value }),
    onkeydown: ev => { if (ev.key === 'Enter') { ev.preventDefault(); const tr = ev.target.closest('tr'), i = [...tr.querySelectorAll('.cell')].indexOf(ev.target); (tr.nextElementSibling?.querySelectorAll('.cell')[i] || addBtn).focus(); } } });
  const COLS = { item: 'Item', quantity: 'Quantity', low_at: 'Low at', my_cost: 'My cost', client_cost: 'Client cost', order_url: 'Where to order' };
  const lowBar = h('div', { class: 'lowbar', role: 'status' });
  const body = h('tbody');
  const foot = h('tfoot');
  const totals = () => {
    const mine = rows.reduce((s, r) => s + (r.quantity || 0) * (r.my_cost || 0), 0), theirs = rows.reduce((s, r) => s + (r.quantity || 0) * (r.client_cost || 0), 0);
    foot.replaceChildren(h('tr', {}, h('th', { scope: 'row' }, `${rows.length} ${rows.length === 1 ? 'item' : 'items'}`), h('td', {}), h('td', {}), h('td', {}), h('td', {}, money(mine), h('small', {}, 'all I have, at my cost')), h('td', {}, money(theirs), h('small', {}, 'at client cost')), h('td', { colspan: 3 })));
    for (const tr of body.children) { const r = rows.find(x => x.id === tr.dataset.id); if (!r) continue; const p = (r.client_cost ?? 0) - (r.my_cost ?? 0); const o = tr.querySelector('.profit'); o.textContent = r.client_cost !== null && r.my_cost !== null ? money(p) : ''; o.classList.toggle('late', p < 0); tr.classList.toggle('out', isLow(r)); const sa = setAsideOf(r.id); tr.querySelector('.aside').textContent = sa ? qtyText(sa) : '—'; }
    const low = lowItems();
    lowBar.hidden = !low.length;
    lowBar.replaceChildren(h('b', {}, 'Running low'), h('ul', {}, low.map(r => h('li', {}, `${r.item}: ${qtyText(freeOf(r))} free`, r.order_url ? h('a', { href: r.order_url, target: '_blank', rel: 'noopener' }, 'Order ↗') : null))));
    dots();
  };
  const row = r => {
    const qty = cell(r, 'quantity', 'number', { step: 'any', min: 0, inputmode: 'decimal' });
    const url = cell(r, 'order_url', 'url', { placeholder: 'Paste a link' });
    const go = h('a', { class: 'order-btn', target: '_blank', rel: 'noopener', href: r.order_url || null, hidden: !r.order_url }, 'Order ↗');
    url.addEventListener('input', () => { const u = url.value.trim(); if (/^https?:\/\//i.test(u)) { go.href = u; go.hidden = false; } else { go.removeAttribute('href'); go.hidden = true; } });
    url.addEventListener('change', () => { const u = url.value.trim(); if (u && !/^https?:\/\//i.test(u)) { url.value = 'https://' + u; url.dispatchEvent(new Event('input')); } });
    return h('tr', { 'data-id': r.id },
      h('th', { scope: 'row' }, cell(r, 'item', 'text', { placeholder: 'New item', maxlength: 120 })),
      h('td', { class: 'q' }, qty),
      h('td', { class: 'aside', title: 'Held for orders' }),
      h('td', { class: 'q' }, cell(r, 'low_at', 'number', { step: 'any', min: 0, inputmode: 'decimal', placeholder: '—' })),
      h('td', {}, h('span', { class: 'cur' }, cell(r, 'my_cost', 'number', { step: '0.01', min: 0, inputmode: 'decimal', placeholder: '0.00' }))),
      h('td', {}, h('span', { class: 'cur' }, cell(r, 'client_cost', 'number', { step: '0.01', min: 0, inputmode: 'decimal', placeholder: '0.00' }))),
      h('td', { class: 'profit' }),
      h('td', { class: 'link' }, url, go),
      h('td', {}, h('button', { class: 'del', type: 'button', 'aria-label': 'Delete this row', title: 'Delete row', onclick: ev => { if (!r.item || confirm(`Delete “${r.item}”?`)) busy(ev.currentTarget, async () => { await db.remove('supplies', r.id); rows.splice(rows.indexOf(r), 1); tr().remove(); totals(); }); } }, '×')));
    function tr() { return body.querySelector(`tr[data-id="${r.id}"]`); }
  };
  const addBtn = h('button', { class: 'addrow', type: 'button', onclick: () => busy(addBtn, async () => {
    const r = await db.save('supplies', { item: '', quantity: 0, low_at: null, my_cost: null, client_cost: null, order_url: '', notes: '', sort: rows.length ? Math.max(...rows.map(x => x.sort)) + 1 : 0 }, true);
    rows.push(r); body.append(row(r)); totals(); body.lastElementChild.querySelector('.cell').focus();
  }) }, '+ Add a row');
  body.append(...rows.map(row));
  put(v, head('Inventory'),
    h('p', { class: 'quiet lead' }, 'Click any box to type. Everything saves by itself. “Low at” warns you when that many or fewer are left free.'),
    lowBar,
    h('div', { class: 'sheet-wrap' }, h('table', { class: 'xl' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Item'), h('th', { scope: 'col' }, 'Quantity'), h('th', { scope: 'col' }, 'Set aside'), h('th', { scope: 'col' }, 'Low at'), h('th', { scope: 'col' }, 'My cost'), h('th', { scope: 'col' }, 'Client cost'), h('th', { scope: 'col' }, 'Profit'), h('th', { scope: 'col' }, 'Where to order'), h('th', { scope: 'col' }, h('span', { class: 'sr' }, 'Delete')))), body, foot)),
    addBtn);
  totals();
  if (!rows.length) v.querySelector('.sheet-wrap').before(h('p', { class: 'quiet' }, 'Nothing here yet. Add your first item, like a pack of petal sheets, with what it costs you.'));
}

// ---------- Settings ----------
async function settings(v) {
  const name = h('input', { value: me.name || '', maxlength: 80 });
  const cur = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Your password now' });
  const pw = h('input', { type: 'password', autocomplete: 'new-password', minlength: 10, placeholder: 'At least 10 characters' });
  const s1 = h('button', { class: 'btn', type: 'button', onclick: () => busy(s1, async () => {
    if (pw.value && pw.value.length < 10) throw new Error('Use at least 10 characters for the new password.');
    if (pw.value && !cur.value) throw new Error('Write your password now first.');
    if (name.value.trim() !== (me.name || '')) { await db.rename(name.value.trim()); me.name = name.value.trim(); }
    if (pw.value) { await db.changePassword(pw.value, cur.value); pw.value = cur.value = ''; }
    toast('Saved');
  }) }, 'Save');
  // Everything in one file, kept on her own computer or phone
  const back = h('button', { class: 'btn ghost', type: 'button', onclick: () => busy(back, async () => {
    await load();
    const file = (name, body, type) => { const a = h('a', { href: URL.createObjectURL(new Blob([body], { type })), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
    file(`breathtaking-decorz-studio-${today()}.json`, JSON.stringify({ made: new Date().toISOString(), ...data }, null, 2), 'application/json');
    toast('Backup downloaded');
  }) }, 'Download a backup');
  const csv = h('button', { class: 'text', type: 'button', onclick: () => {
    const q = x => { const s = x === null || x === undefined ? '' : String(x); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const rows = [['Number', 'Client', 'What', 'Step', 'Needed by', 'Price', 'Deposit', 'Paid', 'Left', 'Came from', 'Added'], ...data.orders.map(o => [o.id, client(o.client_id)?.name || '', orderTitle(o), STEP[o.status], o.needed_by || '', o.price ?? '', o.deposit ?? '', o.paid || 0, owed(o), FROM[o.source] || o.source, (o.created_at || '').slice(0, 10)])];
    const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })), download: `orders-${today()}.csv` }); document.body.append(a); a.click(); setTimeout(() => a.remove(), 1000);
  } }, 'Orders as a spreadsheet (CSV)');
  const people = h('ul', { class: 'rows' });
  put(v, head('Settings'),
    h('section', { class: 'card narrow' }, h('h2', {}, 'You'), h('p', { class: 'quiet' }, me.email), field('Your name', name),
      db.demo ? null : h('details', { class: 'fold' }, h('summary', {}, 'Change password'), h('div', { class: 'stack' }, field('Password now', cur), field('New password', pw))), h('div', {}, s1)),
    h('section', { class: 'card narrow' }, h('h2', {}, 'Backup'), h('p', { class: 'quiet' }, 'Every order, client, payment, message and inventory row in one file. Keep a copy now and then.'), h('div', { class: 'cacts' }, back, csv)),
    db.demo ? null : h('section', { class: 'card narrow' }, h('h2', {}, 'Who can sign in'), people, h('p', { class: 'quiet' }, 'Ask Williams System L.L.C. to add or remove a login.')),
    h('button', { class: 'btn ghost phone-only', type: 'button', onclick: signOut }, 'Sign out'));
  if (!db.demo) for (const p of await db.logins()) people.append(h('li', { class: 'row' }, h('span', {}, p.name || p.email), h('small', {}, p.role === 'owner' ? 'Owner' : 'Helper')));
}

// ---------- start ----------
async function start() {
  if (!(await db.session())) return signInView();
  me = await db.me();
  if (!me) return signInView('You are signed in to the website, but that login has no Studio access. Sign in with a Studio login.');
  if (me.must_change) return newPasswordView();
  try { me.card = await db.myCard(); } catch { me.card = null; }
  app.replaceChildren(h('p', { class: 'loading' }, 'Opening your studio…'));
  await load();
  shell();
  if (!bubbleBtn) chatBubble();
}
(async () => {
  try { db = BD.db ? await supaDb(BD.db) : demoDb(); await start(); }
  catch (er) { app.replaceChildren(h('main', { class: 'doorway' }, h('div', { class: 'door' }, h('h1', {}, 'Studio'), h('p', { class: 'err' }, 'The Studio could not open: ' + (er.message || er)), h('button', { class: 'btn', onclick: () => location.reload() }, 'Try again')))); }
})();
