// "My account" on the website (account/index.html): a client signs up or in, then manages everything in one place:
// overview, orders (each with its own page and a printable invoice/receipt), payments, profile and address, security,
// plus a messages bubble in the corner (only one person to talk to, so no Messages page).
// Talks to Supabase (supabase/schema.sql): my_account(), my_orders(), my_payments(), my_order_events(), update_my_account(),
// the messages table and mark_read(). Classes start with "am-" so they never clash with the rest of the site.
import { SB, h, authForm, kindly } from './auth-form.js';

const box = document.querySelector('#acct');
const meta = document.querySelector('meta[name=bd-db]');
const money = n => (Number(n) < 0 ? '−$' : '$') + Math.abs(Number(n || 0)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const short = n => '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const asDate = d => new Date(String(d).length === 10 ? d + 'T12:00' : d);
const day = d => asDate(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const longDay = d => asDate(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const time = d => { const t = new Date(d), now = new Date(); return t.toDateString() === now.toDateString() ? t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
const ago = d => { const s = (Date.now() - asDate(d)) / 1000; return s < 60 ? 'Just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : s < 7 * 86400 ? Math.floor(s / 86400) + ' d ago' : day(d); };
const root = document.querySelector('link[rel=icon]').getAttribute('href').replace('icon.svg', '');
const artist = box.dataset.artist;
const BRAND = 'Breathtaking Decorz';
const num = id => String(id).padStart(4, '0');
// a phone or tablet: no keyboard focus jumps, and Return makes a new line in messages
const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;

// the five steps of an order, as the customer sees them
const STEPS = [['new', 'Received'], ['talking', 'Quote'], ['making', 'Being made'], ['ready', 'Ready'], ['done', 'Completed']];
const LABEL = { new: 'Received', talking: 'Quote & details', making: 'Being made', ready: 'Ready', done: 'Completed', cancelled: 'Cancelled' };
const NEXT = {
  new: `${artist} has your request and will reply in Messages with a private quote and a date.`,
  talking: 'Your quote and the details are being worked out. Check Messages for any questions.',
  making: 'Your flowers are being made by hand right now.',
  ready: 'Your order is ready. You will get a message about handing it over.',
  done: 'This order is complete. Thank you for your order!',
  cancelled: 'This order was cancelled.',
};
const WAYS = { pickup: 'Pickup in Flint', delivery: 'Local delivery', shipping: 'Shipping' };
const PREFS = [['messages', 'Messages on this site'], ['email', 'Email'], ['text', 'Text message'], ['call', 'Phone call']];
const owed = o => o.status === 'cancelled' || !o.price ? 0 : Math.max(0, o.price - (o.paid || 0));
const isOpen = o => !['done', 'cancelled'].includes(o.status);
const depositDue = o => o.deposit && (o.paid || 0) < o.deposit && ['new', 'talking'].includes(o.status);
// what the studio's order history means to a customer (my_order_events only returns these kinds)
const said = w => w === 'Request came in from the website' || w === 'Order added' ? 'Order placed'
  : w.startsWith('Moved to ') ? ({ New: 'Received', Talking: 'Quote & details', Making: 'Being made', Ready: 'Ready', Delivered: 'Completed', Cancelled: 'Cancelled' }[w.slice(9)] || w.slice(9))
  : w.startsWith('Price set to $') ? 'Quote: ' + short(w.slice(14)) : w.startsWith('Deposit set to $') ? 'Deposit requested: ' + short(w.slice(16)) : w;

const ICONS = {
  overview: '<path d="M4 11.5 12 4l8 7.5V20H14v-5h-4v5H4z"/>',
  orders: '<path d="M6 3.5h12v17l-3-1.8-3 1.8-3-1.8-3 1.8zM9.5 8.5h5M9.5 12h5"/>',
  messages: '<path d="M4 5h16v11H9l-5 4z"/>',
  payments: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 14.5h3"/>',
  profile: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4"/>',
  security: '<path d="M12 3.5 5 6v5.5c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6z"/><path d="m9.2 12 2 2 3.8-3.8"/>',
  out: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  print: '<path d="M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z"/>',
  back: '<path d="m14 6-6 6 6 6"/>',
  go: '<path d="m10 6 6 6-6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4"/>',
};
const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'am-i'); s.innerHTML = ICONS[k]; return s; };
const chip = s => h('span', { class: 'am-chip s-' + s }, LABEL[s] || s);
const card = (title, extra, ...kids) => h('section', { class: 'am-card' }, title ? h('div', { class: 'am-card-h' }, h('h2', {}, title), extra || null) : null, ...kids);
const row = (k, v, cls) => h('div', { class: 'am-kv' + (cls ? ' ' + cls : '') }, h('dt', {}, k), h('dd', {}, v));
const field = (label, input, hint) => h('div', { class: 'am-f' }, h('label', { for: input.id }, label), input, hint ? h('small', {}, hint) : null);
const addrLines = a => a?.line1 ? [a.line1, a.line2, [a.city, a.state].filter(Boolean).join(', ') + (a.zip ? ' ' + a.zip : '')].filter(x => x && x.trim()) : [];

if (!meta) box.replaceChildren(h('div', { class: 'acct-off' }, h('h1', {}, 'Accounts are coming soon'), h('p', {}, 'For now, send your order from the order page.'), h('a', { class: 'btn', href: root + 'order/' }, 'Go to the order page')));
else {
  const db = JSON.parse(meta.content);
  const { createClient } = await import(SB);
  const sb = createClient(db.url, db.key);
  let channel = null;

  // ---------- signed out: sign in or make an account ----------
  const door = (mode = 'in', note = '') => {
    if (channel) { sb.removeChannel(channel); channel = null; }
    document.body.classList.remove('am-on');
    const form = authForm(sb, { mode, done: async session => {
      // a Studio login goes straight to the Studio; customers stay here
      const staff = (await sb.from('profiles').select('id').eq('id', session.user.id).maybeSingle()).data;
      if (staff) return location.assign(root + 'studio/');
      if (!/^#(order|receipt)\//.test(location.hash)) history.replaceState(null, '', '#overview'); home(); } });
    if (note) form.querySelector('.auth-err').textContent = note;
    box.replaceChildren(h('div', { class: 'order acct-door' },
      h('aside', { class: 'hi' }, h('img', { src: root + 'media/img/lamp-1.jpg', alt: '', style: 'object-position:50% 30%' }),
        h('div', {}, h('p', { class: 'kick' }, 'Your account'), h('h1', {}, 'Your flowers, all in one place'),
          h('ul', { class: 'perks' }, h('li', {}, 'Track every order, step by step'), h('li', {}, 'Invoices, receipts and payments'), h('li', {}, `Message ${artist} directly`)))),
      h('div', { class: 'door-side' }, form)));
  };

  // ---------- signed in ----------
  const home = async () => {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return door(/^#(new|signup)$/.test(location.hash) ? 'up' : 'in');
    const user = session.user;
    const [acc, cidR] = await Promise.all([sb.rpc('my_account'), sb.rpc('my_client')]);
    const me = acc.data?.[0];
    const staff = (await sb.from('profiles').select('role').eq('id', user.id).maybeSingle()).data;
    if (!me) {
      // a Studio login without a customer card: stay signed in (the Studio shares this sign-in) and point the way
      document.body.classList.remove('am-on');
      return box.replaceChildren(h('div', { class: 'acct-off' }, h('h1', {}, 'You are signed in to the Studio'), h('p', {}, 'This login has no customer account, so there are no orders to show here.'),
        h('div', { class: 'am-actions' }, h('a', { class: 'btn', href: root + 'studio/' }, 'Open the Studio'), h('button', { class: 'btn ghost', type: 'button', onclick: () => sb.auth.signOut() }, 'Sign out'))));
    }
    const cid = cidR.data;
    me.address ||= {};

    // everything the account shows; load() refreshes it when the customer comes back to the tab
    let orders = [], pays = [], events = [], rows = [];
    const load = async () => {
      const [o, p, e] = await Promise.all([sb.rpc('my_orders'), sb.rpc('my_payments'), sb.rpc('my_order_events')]);
      orders = o.data || []; pays = p.data || []; events = e.data || [];
    };
    await load();
    rows = (await sb.from('messages').select('*').eq('client_id', cid).order('created_at')).data || [];
    const unread = () => rows.filter(m => m.from_studio && !m.read_at).length;
    const paysOf = o => pays.filter(p => p.order_id === o.id);
    // payments the studio recorded before it kept separate payment lines
    const earlier = o => Math.max(0, (o.paid || 0) - paysOf(o).reduce((s, p) => s + Number(p.amount), 0));
    const initials = () => me.name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const first = () => me.name.trim().split(' ')[0];
    const orderName = id => { const o = orders.find(x => x.id === id); return `#${id}` + (o?.title ? ' · ' + o.title : ''); };

    // ----- the frame: sidebar + main -----
    const VIEWS = [['overview', 'Overview'], ['orders', 'Orders'], ['payments', 'Payments'], ['profile', 'Profile'], ['security', 'Security']];
    const side = h('aside', { class: 'am-side' });
    const main = h('div', { class: 'am-main', id: 'am-main', tabindex: '-1' });
    const route = () => {
      const m = location.hash.match(/^#(order|receipt)\/(\d+)$/);
      if (m) return { view: m[1], id: Number(m[2]) };
      const k = location.hash.slice(1);
      return { view: k === 'details' ? 'profile' : VIEWS.some(([v]) => v === k) ? k : 'overview' };
    };
    const drawSide = here => {
      fabBadge();
      const active = orders.filter(isOpen).length, n = unread();
      side.replaceChildren(
        h('div', { class: 'am-who' }, h('span', { class: 'am-av', 'aria-hidden': 'true' }, initials()),
          h('div', {}, h('b', {}, me.name), h('small', { title: me.email }, me.email.split('@')[0], h('wbr'), me.email.includes('@') ? '@' + me.email.split('@').slice(1).join('@') : ''), h('small', { class: 'am-since' }, 'Client since ' + new Date(me.created_at || user.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })))),
        h('nav', { class: 'am-nav', 'aria-label': 'Account' }, VIEWS.map(([v, t]) => {
          const on = here === v || (v === 'orders' && (here === 'order' || here === 'receipt'));
          const badge = v === 'orders' && active ? h('em', { class: 'am-count' }, active) : null;
          return h('a', { href: '#' + v, 'aria-current': on ? 'page' : null, 'data-also': v === 'profile' && here === 'security' ? '' : null }, icon(v), h('span', {}, t), badge);
        })),
        h('div', { class: 'am-side-foot' },
          h('a', { class: 'btn am-new', href: root + 'order/' }, icon('plus'), 'New order'),
          staff ? h('a', { class: 'am-out', href: root + 'studio/' }, icon('security'), 'Open the Studio') : null));
    };
    const head = (title, sub, ...actions) => h('div', { class: 'am-head' }, h('div', {}, h('h1', {}, title), sub ? h('p', {}, sub) : null), actions.filter(Boolean).length ? h('div', { class: 'am-actions' }, ...actions) : null);
    const payBtn = (o, small) => o.pay_link && owed(o) && o.status !== 'cancelled'
      ? h('a', { class: 'btn' + (small ? ' am-sm' : ''), href: o.pay_link, target: '_blank', rel: 'noopener' }, depositDue(o) ? `Pay deposit ${short(o.deposit - (o.paid || 0))}` : `Pay ${short(owed(o))}`) : null;
    const ask = o => { popUp(true); text.value = `About order #${o.id} (${o.title || 'my order'}): `; text.focus(); };
    // phones: Profile and Security share one tab in the bottom bar, with this switch on top (Sign out lives in the menu)
    const pair = here => h('div', { class: 'am-pair' },
      h('div', { class: 'am-seg', role: 'tablist' }, [['profile', 'Profile'], ['security', 'Security']].map(([v, t]) => h('a', { href: '#' + v, role: 'tab', 'aria-selected': String(v === here) }, t))));
    const empty = (t, p, btn) => h('div', { class: 'am-empty' }, h('h3', {}, t), h('p', {}, p), btn || null);
    const bar = o => { const at = STEPS.findIndex(([k]) => k === o.status); return h('span', { class: 'am-bar', role: 'img', 'aria-label': `Step ${at + 1} of 5` }, STEPS.map((_, i) => h('i', { class: i <= at ? 'on' : '' }))); };
    const stat = (n, t, href, cls) => h('a', { class: 'am-stat ' + (cls || ''), href }, h('strong', {}, n), h('span', {}, t));
    const crumb = (more = []) => h('nav', { class: 'am-crumb', 'aria-label': 'Breadcrumb' }, h('a', { href: '#orders' }, icon('back'), 'Orders'), ...more.map(t => h('span', {}, t)));

    // ----- Overview -----
    const overview = () => {
      const open = orders.filter(isOpen);
      const todo = [];
      for (const o of open) {
        if (depositDue(o)) todo.push(['warn', `Deposit of ${short(o.deposit)} to start order #${o.id}`, o.title, payBtn(o, true) || h('a', { class: 'am-link', href: '#order/' + o.id }, 'View order')]);
        else if (owed(o) && o.pay_link) todo.push(['warn', `Balance of ${short(owed(o))} due on order #${o.id}`, o.title, payBtn(o, true)]);
        else if (o.status === 'talking' && o.price) todo.push(['', `Your quote is ready: ${short(o.price)}`, `Order #${o.id} · ${o.title}`, h('a', { class: 'am-link', href: '#order/' + o.id }, 'Review')]);
        if (o.status === 'ready') todo.push(['ok', o.delivery === 'pickup' ? `Order #${o.id} is ready for pickup` : `Order #${o.id} is ready`, o.title, h('a', { class: 'am-link', href: '#order/' + o.id }, 'Details')]);
        if (['delivery', 'shipping'].includes(o.delivery) && !me.address.line1) todo.push(['', 'Add your delivery address', `Needed for order #${o.id}`, h('a', { class: 'am-link', href: '#profile' }, 'Add address')]);
      }
      if (unread()) todo.push(['', `${unread()} new message${unread() > 1 ? 's' : ''} from ${artist}`, rows.filter(m => m.from_studio && !m.read_at).at(-1).body.slice(0, 90), h('a', { class: 'am-link', href: '#messages' }, 'Read')]);
      const spent = orders.reduce((s, o) => s + (o.status === 'cancelled' ? 0 : Number(o.paid || 0)), 0);
      const balance = orders.reduce((s, o) => s + owed(o), 0);
      const feed = [
        ...events.map(e => ({ at: e.at, t: said(e.what), s: orderName(e.order_id), href: '#order/' + e.order_id })),
        ...pays.map(p => ({ at: p.paid_on, t: (p.amount < 0 ? 'Refund ' : 'Payment received ') + short(Math.abs(p.amount)), s: [orderName(p.order_id), p.method].filter(Boolean).join(' · '), href: '#order/' + p.order_id })),
        ...rows.filter(m => m.from_studio).map(m => ({ at: m.created_at, t: `Message from ${artist}`, s: m.body.slice(0, 70), href: '#messages' })),
      ].sort((a, b) => asDate(b.at) - asDate(a.at)).slice(0, 7);
      return [
        head(`Welcome back, ${first()}`, 'Here is everything on your account.'),
        h('div', { class: 'am-stats' },
          stat(open.length, 'Active orders', '#orders'), stat(short(balance), 'Balance due', '#payments', balance ? 'due' : ''),
          stat(orders.filter(o => o.status === 'done').length, 'Completed', '#orders'), stat(short(spent), 'Paid to date', '#payments')),
        card('Needs your attention', null, todo.length
          ? h('ul', { class: 'am-todo' }, todo.map(([tone, t, s, act]) => h('li', { class: tone }, h('span', { class: 'am-dot' }, icon(tone === 'ok' ? 'check' : 'bell')), h('div', {}, h('b', {}, t), s ? h('small', {}, s) : null), act)))
          : h('p', { class: 'am-clear' }, icon('check'), 'You are all caught up.')),
        h('div', { class: 'am-two' },
          card('Active orders', h('a', { class: 'am-link', href: '#orders' }, 'All orders'), open.length
            ? h('ul', { class: 'am-mini' }, open.map(o => h('li', {}, h('a', { href: '#order/' + o.id }, h('div', {}, h('b', {}, o.title || 'Your order'), h('small', {}, `#${o.id}` + (o.needed_by ? ' · needed ' + day(o.needed_by) : ''))), h('div', { class: 'am-mini-r' }, chip(o.status), bar(o))))))
            : empty('No active orders', 'Start an order and follow it here.', h('a', { class: 'btn am-sm', href: root + 'order/' }, 'Start an order'))),
          card('Recent activity', null, feed.length
            ? h('ol', { class: 'am-feed' }, feed.map(f => h('li', {}, h('a', { href: f.href }, h('b', {}, f.t), h('small', {}, f.s)), h('time', {}, ago(f.at)))))
            : h('p', { class: 'am-muted' }, 'Nothing yet.'))),
      ];
    };

    // ----- Orders -----
    let ordFilter = 'all', ordFind = '';
    const ordersView = () => {
      const counts = { all: orders.length, active: orders.filter(isOpen).length, done: orders.filter(o => o.status === 'done').length, cancelled: orders.filter(o => o.status === 'cancelled').length };
      const list = h('div', { class: 'am-table-wrap' });
      const go = id => { location.hash = '#order/' + id; };
      const draw = () => {
        const f = ordFind.trim().toLowerCase().replace(/^#/, '');
        const shown = orders.filter(o => ordFilter === 'all' || (ordFilter === 'active' ? isOpen(o) : o.status === ordFilter))
          .filter(o => !f || String(o.id) === f || (o.title + ' ' + o.details).toLowerCase().includes(f));
        list.replaceChildren(shown.length ? h('table', { class: 'am-table' },
          h('thead', {}, h('tr', {}, ['Order', 'Item', 'Placed', 'Status', 'Total', 'Balance', ''].map((t, i) => h('th', { scope: 'col', class: i > 3 && i < 6 ? 'am-num' : '' }, t)))),
          h('tbody', {}, shown.map(o => h('tr', { class: 'am-click', onclick: ev => { if (!ev.target.closest('a')) go(o.id); } },
            h('td', { class: 'am-oid' }, h('a', { href: '#order/' + o.id }, '#' + o.id)),
            h('td', { class: 'am-item' }, o.title || 'Your order'),
            h('td', { 'data-l': 'Placed' }, day(o.created_at)),
            h('td', { class: 'am-st' }, chip(o.status)),
            h('td', { 'data-l': 'Total', class: 'am-num' }, o.price ? short(o.price) : h('span', { class: 'am-muted' }, 'Quote pending')),
            h('td', { 'data-l': 'Balance', class: 'am-num' }, owed(o) ? h('b', { class: 'am-due' }, short(owed(o))) : o.price && o.status !== 'cancelled' ? h('span', { class: 'am-paid' }, 'Paid') : '—'),
            h('td', { class: 'am-go' }, icon('go'))))))
          : empty(orders.length ? 'No orders match' : 'No orders yet', orders.length ? 'Try another filter or search.' : 'Your orders show up here as soon as you send one.', orders.length ? null : h('a', { class: 'btn am-sm', href: root + 'order/' }, 'Start an order')));
      };
      const tabs = h('div', { class: 'am-seg', role: 'tablist', 'aria-label': 'Filter orders' }, [['all', 'All'], ['active', 'Active'], ['done', 'Completed'], ['cancelled', 'Cancelled']].filter(([k]) => k !== 'cancelled' || counts.cancelled).map(([k, t]) =>
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(ordFilter === k), onclick: ev => { ordFilter = k; tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b === ev.currentTarget))); draw(); } }, t, h('em', {}, counts[k]))));
      draw();
      return [head('Orders', 'Every order you have placed, with its status and balance.', h('a', { class: 'btn', href: root + 'order/' }, icon('plus'), 'New order')),
        card(null, null, h('div', { class: 'am-tools' }, tabs, h('input', { type: 'search', class: 'am-search', placeholder: 'Search orders', 'aria-label': 'Search orders', value: ordFind, oninput: ev => { ordFind = ev.target.value; draw(); } })), list)];
    };

    // ----- One order -----
    const orderView = id => {
      const o = orders.find(x => x.id === id);
      if (!o) return [crumb(), empty('Order not found', 'This order is not on your account.', h('a', { class: 'btn am-sm', href: '#orders' }, 'Back to orders'))];
      const ev = events.filter(e => e.order_id === o.id);
      const reached = { new: o.created_at }; // when each step was reached
      for (const e of ev) { const m = e.what.match(/^Moved to (\w+)/); const k = m && { New: 'new', Talking: 'talking', Making: 'making', Ready: 'ready', Delivered: 'done' }[m[1]]; if (k) reached[k] = e.at; }
      const at = STEPS.findIndex(([k]) => k === o.status), off = o.status === 'cancelled';
      const ps = paysOf(o), before = earlier(o), addr = addrLines(me.address);
      const history = [
        ...ev.map(e => ({ at: e.at, t: said(e.what) })),
        ...ps.map(p => ({ at: p.paid_on, t: (p.amount < 0 ? 'Refund ' : 'Payment received ') + short(Math.abs(p.amount)) + (p.method ? ' · ' + p.method : '') })),
      ].sort((a, b) => asDate(b.at) - asDate(a.at));
      return [
        crumb(['Order #' + o.id]),
        head(o.title || 'Your order', `Order #${o.id} · Placed ${longDay(o.created_at)}`,
          payBtn(o), h('button', { type: 'button', class: 'btn ghost', onclick: () => ask(o) }, icon('messages'), 'Message'), o.price ? h('a', { class: 'btn ghost', href: '#receipt/' + o.id }, icon('print'), owed(o) ? 'Invoice' : 'Receipt') : null),
        off ? h('div', { class: 'am-banner' }, 'This order was cancelled.') : h('ol', { class: 'am-track', 'aria-label': 'Progress' }, STEPS.map(([k, t], i) => h('li', { class: i < at ? 'past' : i === at ? 'now' : '', 'aria-current': i === at ? 'step' : null },
          h('span', { class: 'am-node' }, i < at ? icon('check') : String(i + 1)), h('b', {}, t), h('small', {}, reached[k] && i <= at ? day(reached[k]) : '')))),
        h('div', { class: 'am-split' },
          h('div', { class: 'am-col' },
            off ? null : card('Status', chip(o.status), h('p', { class: 'am-lead' }, NEXT[o.status])),
            card('Your request', null, h('p', { class: 'am-pre' }, o.details || o.title || '—'),
              o.pieces?.length ? h('p', { class: 'am-muted' }, 'Inspired by: ', o.pieces.map((p, i) => [i ? ', ' : '', h('a', { class: 'am-link', href: root + 'shop/' + p + '/' }, p.replace(/-/g, ' '))])) : null),
            card('Delivery', null, h('dl', { class: 'am-dl' },
              row('Method', WAYS[o.delivery] || 'To be decided'),
              row('Needed by', o.needed_by ? longDay(o.needed_by) : 'No date given'),
              ['delivery', 'shipping'].includes(o.delivery) ? row('Address', addr.length ? h('span', {}, addr.map((l, i) => [i ? h('br') : '', l])) : h('a', { class: 'am-link', href: '#profile' }, 'Add your address')) : null)),
            card('Order history', null, history.length ? h('ol', { class: 'am-hist' }, history.map(x => h('li', {}, h('b', {}, x.t), h('time', {}, day(x.at))))) : h('p', { class: 'am-muted' }, 'Nothing yet.'))),
          h('div', { class: 'am-col am-aside' },
            card('Summary', null, o.price ? h('dl', { class: 'am-dl am-sum' },
              row('Order total', short(o.price)),
              o.deposit ? row('Deposit', short(o.deposit)) : null,
              row('Paid', short(o.paid || 0)),
              row('Balance due', owed(o) ? short(owed(o)) : off ? '—' : 'Paid in full', 'am-total' + (owed(o) ? ' due' : ''))) : h('p', { class: 'am-muted' }, off ? 'Nothing to pay.' : `Your private quote is on its way. ${artist} sends it in Messages.`),
              depositDue(o) ? h('p', { class: 'am-note' }, `A ${short(o.deposit)} deposit starts your order.`) : null,
              payBtn(o) ? h('div', { class: 'am-paybox' }, payBtn(o), h('small', {}, 'Opens a secure checkout. Your card details never touch this site.'))
                : owed(o) ? h('p', { class: 'am-muted' }, 'A payment link appears here when it is time to pay.') : null),
            ps.length || before ? card('Payments', null, h('ul', { class: 'am-plist' },
              before ? h('li', {}, h('div', {}, h('b', {}, 'Earlier payment'), h('small', {}, 'Recorded by the studio')), h('span', {}, short(before))) : null,
              ps.map(p => h('li', {}, h('div', {}, h('b', {}, p.amount < 0 ? 'Refund' : 'Payment'), h('small', {}, [day(p.paid_on), p.method].filter(Boolean).join(' · '))), h('span', { class: p.amount < 0 ? 'am-neg' : '' }, (p.amount < 0 ? '−' : '') + short(Math.abs(p.amount))))))) : null,
            card('Need help?', null, h('p', { class: 'am-muted' }, `Questions about colors, size or timing? ${artist} usually answers within a day.`), h('button', { type: 'button', class: 'btn ghost am-sm', onclick: () => ask(o) }, 'Message about this order')))),
      ];
    };

    // ----- Invoice / receipt (printable) -----
    const receiptView = id => {
      const o = orders.find(x => x.id === id);
      if (!o || !o.price) return [crumb(), empty('Not available yet', 'An invoice is ready once your order has a price.', h('a', { class: 'btn am-sm', href: '#orders' }, 'Back to orders'))];
      const ps = paysOf(o), before = earlier(o), due = owed(o);
      const kind = due ? 'Invoice' : 'Receipt';
      const billTo = [me.email, me.phone, ...addrLines(me.address)].filter(Boolean);
      return [
        h('div', { class: 'am-rhead' }, crumb(['Order #' + o.id, kind]), h('button', { type: 'button', class: 'btn', onclick: () => print() }, icon('print'), 'Print or save PDF')),
        h('article', { class: 'am-doc' },
          h('div', { class: 'am-doc-h' }, h('div', { class: 'am-brand' }, h('img', { src: root + 'icon.svg', alt: '', width: 44, height: 44 }), h('div', {}, h('b', {}, BRAND), h('small', {}, 'Handmade flowers · Flint, Michigan'))),
            h('div', { class: 'am-doc-t' }, h('h2', {}, kind), h('small', {}, 'No. BD-' + num(o.id)), h('small', {}, 'Issued ' + longDay(new Date())))),
          h('div', { class: 'am-doc-meta' },
            h('div', {}, h('small', {}, 'Billed to'), h('b', {}, me.name), ...billTo.map(x => h('span', {}, x))),
            h('div', {}, h('small', {}, 'Order'), h('b', {}, '#' + o.id), h('span', {}, 'Placed ' + longDay(o.created_at)), WAYS[o.delivery] ? h('span', {}, WAYS[o.delivery]) : null, o.needed_by ? h('span', {}, 'Needed by ' + longDay(o.needed_by)) : null),
            h('div', { class: 'am-doc-due' }, h('small', {}, due ? 'Amount due' : 'Status'), h('strong', {}, due ? money(due) : 'Paid in full'))),
          h('table', { class: 'am-lines' },
            h('thead', {}, h('tr', {}, h('th', {}, 'Description'), h('th', { class: 'am-num' }, 'Amount'))),
            h('tbody', {},
              h('tr', {}, h('td', {}, h('b', {}, o.title || 'Custom order'), h('small', {}, 'Handmade to order')), h('td', { class: 'am-num' }, money(o.price))),
              before ? h('tr', { class: 'pay' }, h('td', {}, 'Payment received'), h('td', { class: 'am-num' }, money(-before))) : null,
              ps.map(p => h('tr', { class: 'pay' }, h('td', {}, (p.amount < 0 ? 'Refund' : 'Payment received') + ' · ' + day(p.paid_on) + (p.method ? ' · ' + p.method : '')), h('td', { class: 'am-num' }, money(-p.amount))))),
            h('tfoot', {}, h('tr', {}, h('td', {}, due ? 'Balance due' : 'Balance'), h('td', { class: 'am-num' }, money(due))))),
          h('div', { class: 'am-doc-f' }, h('p', {}, due && o.pay_link ? 'Pay online from your account at any time.' : due ? 'A payment link is sent when it is time to pay.' : 'Thank you for your order!'), h('small', {}, `${BRAND} · Questions? Message us from your account.`))),
      ];
    };

    // ----- Payments -----
    const paymentsView = () => {
      const live = orders.filter(o => o.status !== 'cancelled');
      const billed = live.reduce((s, o) => s + Number(o.price || 0), 0);
      const paid = live.reduce((s, o) => s + Number(o.paid || 0), 0);
      const due = orders.reduce((s, o) => s + owed(o), 0);
      const lines = [...pays, ...orders.filter(earlier).map(o => ({ id: 'e' + o.id, order_id: o.id, amount: earlier(o), paid_on: null, method: 'Recorded by the studio' }))]
        .sort((a, b) => (b.paid_on ? asDate(b.paid_on) : 0) - (a.paid_on ? asDate(a.paid_on) : 0));
      const billedOrders = live.filter(o => o.price), dueOrders = orders.filter(o => owed(o));
      return [
        head('Payments', 'Your balance, invoices and every payment on your account.'),
        h('div', { class: 'am-stats three' }, stat(short(billed), 'Total billed', '#payments'), stat(short(paid), 'Paid', '#payments'), stat(short(due), 'Balance due', '#payments', due ? 'due' : '')),
        dueOrders.length ? card('Due now', null, h('ul', { class: 'am-plist' }, dueOrders.map(o => h('li', {},
          h('div', {}, h('b', {}, `#${o.id} · ${o.title || 'Your order'}`), h('small', {}, depositDue(o) ? `Deposit of ${short(o.deposit)} to start` : `${short(owed(o))} left of ${short(o.price)}`)),
          payBtn(o, true) || h('small', { class: 'am-muted' }, 'Payment link coming soon'))))) : null,
        card('Invoices & receipts', null, billedOrders.length ? h('ul', { class: 'am-plist' }, billedOrders.map(o => h('li', {},
          h('div', {}, h('b', {}, `${owed(o) ? 'Invoice' : 'Receipt'} BD-${num(o.id)}`), h('small', {}, `${o.title || 'Your order'} · ${short(o.price)}`)),
          h('span', { class: 'am-pl-r' }, owed(o) ? h('em', { class: 'am-chip s-due' }, 'Due') : h('em', { class: 'am-chip s-done' }, 'Paid'), h('a', { class: 'am-link', href: '#receipt/' + o.id }, 'View'))))) : h('p', { class: 'am-muted' }, 'Invoices appear here once an order has a price.')),
        card('Payment history', null, lines.length ? h('div', { class: 'am-table-wrap' }, h('table', { class: 'am-table plain' },
          h('thead', {}, h('tr', {}, ['Date', 'Order', 'Method', 'Amount'].map((t, i) => h('th', { scope: 'col', class: i === 3 ? 'am-num' : '' }, t)))),
          h('tbody', {}, lines.map(p => h('tr', {},
            h('td', { 'data-l': 'Date' }, p.paid_on ? day(p.paid_on) : '—'),
            h('td', { 'data-l': 'Order' }, h('a', { class: 'am-link', href: '#order/' + p.order_id }, orderName(p.order_id))),
            h('td', { 'data-l': 'Method' }, p.method || '—'),
            h('td', { 'data-l': 'Amount', class: 'am-num' + (p.amount < 0 ? ' am-neg' : '') }, p.amount < 0 ? 'Refund ' + money(p.amount) : money(p.amount)))))))
          : h('p', { class: 'am-muted' }, 'No payments yet.'),
          h('p', { class: 'am-fine' }, 'Pay links open a secure checkout. Your card details never touch this site.')),
      ];
    };

    // ----- Messages (built once so the chat keeps its place) -----
    const thread = h('ol', { class: 'thread', 'aria-live': 'polite' });
    const seen = new Set();
    const bubble = m => { if (seen.has(m.id)) return; seen.add(m.id); thread.querySelector('.empty-chat')?.remove(); thread.append(h('li', { class: m.from_studio ? 'them' : 'me', 'data-id': m.id }, h('p', {}, m.body), h('small', {}, time(m.created_at)))); };
    const ticks = () => { const mine = rows.filter(m => !m.from_studio).at(-1); thread.querySelectorAll('.seen').forEach(x => x.remove()); if (mine?.read_at && rows.at(-1) === mine) thread.querySelector(`[data-id="${mine.id}"]`)?.append(h('small', { class: 'seen' }, 'Seen')); };
    if (!rows.length) thread.append(h('li', { class: 'empty-chat' }, `Ask anything: colors, sizes, dates. ${artist} answers here.`));
    rows.forEach(bubble); ticks();
    const down = () => { thread.scrollTop = thread.scrollHeight; };
    const text = h('textarea', { rows: 2, maxlength: 4000, placeholder: `Write to ${artist}…`, 'aria-label': 'Your message', onkeydown: ev => { if (ev.key === 'Enter' && !ev.shiftKey && !touch) { ev.preventDefault(); send.requestSubmit(); } } });
    const sendErr = h('p', { class: 'auth-err', role: 'alert' });
    const send = h('form', { class: 'compose', onsubmit: async ev => {
      ev.preventDefault(); const body = text.value.trim(); if (!body) return; sendErr.textContent = '';
      text.value = ''; const { data, error } = await sb.from('messages').insert({ client_id: cid, body }).select().single();
      if (error) { text.value = body; sendErr.textContent = /rate/.test(error.message) ? 'That was a lot of messages at once. Please wait a few minutes.' : 'Your message did not go through. Please try again.'; return; }
      if (!rows.some(x => x.id === data.id)) rows.push(data); bubble(data); ticks(); down();
    } }, text, h('button', { class: 'btn', type: 'submit' }, 'Send'));
    const chat = h('section', { class: 'chat am-chat', 'aria-label': 'Messages' }, h('div', { class: 'chat-top' }, h('span', { class: 'av' }, artist[0]), h('div', {}, h('b', {}, artist), h('small', {}, 'Usually answers within a day'))), thread, send, sendErr);
    // the chat bubble in the corner (like the Studio's): opens the same conversation in a pop-up on every page of the account
    const badge = h('b', { hidden: true });
    const fab = h('button', { class: 'am-fab', type: 'button', 'aria-label': 'Messages', 'aria-expanded': 'false', onclick: () => popUp(pop.hidden) });
    fab.append(icon('messages'), badge);
    const pop = h('div', { class: 'am-pop', role: 'dialog', 'aria-label': 'Messages with ' + artist, hidden: true, onkeydown: ev => { if (ev.key === 'Escape') { popUp(false); fab.focus(); } } },
      h('button', { class: 'am-pop-x', type: 'button', 'aria-label': 'Close messages', onclick: () => popUp(false) }, '×'));
    const popUp = open => {
      pop.hidden = !open; fab.setAttribute('aria-expanded', String(open)); fab.classList.toggle('on', open);
      if (!open) return;
      pop.append(chat); requestAnimationFrame(down);
      if (unread()) markRead();
      if (!touch) text.focus({ preventScroll: true });
    };
    const fabBadge = () => { const n = unread(); badge.hidden = !n; badge.textContent = n; fab.setAttribute('aria-label', n ? `Messages, ${n} new` : 'Messages'); };
    const markRead = () => sb.rpc('mark_read', { p_client: cid }).then(() => { rows.forEach(m => { if (m.from_studio) m.read_at ||= new Date().toISOString(); }); drawSide(route().view); });
    channel = sb.channel('mine-' + cid).on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `client_id=eq.${cid}` }, ({ eventType, new: m }) => {
      if (eventType === 'INSERT' && !rows.some(x => x.id === m.id)) { rows.push(m); bubble(m); down(); if (m.from_studio) { if (!pop.hidden && !document.hidden) markRead(); else drawSide(route().view); } }
      if (eventType === 'UPDATE') { const r = rows.find(x => x.id === m.id); if (r) Object.assign(r, m); }
      ticks();
    }).subscribe();
    clearInterval(window.bdSeen);
    window.bdSeen = setInterval(async () => {
      if (!thread.isConnected) return;
      const mine = rows.filter(m => !m.from_studio && !m.read_at); if (!mine.length) return;
      const { data } = await sb.from('messages').select('id,read_at').in('id', mine.map(m => m.id)).not('read_at', 'is', null);
      if (data?.length) { for (const d of data) Object.assign(rows.find(m => m.id === d.id), d); ticks(); }
    }, 20000);

    // ----- Profile: personal information + address -----
    const status = () => h('p', { class: 'am-status', role: 'status' });
    const saveAll = async (patch, out, btn) => {
      out.className = 'am-status'; out.textContent = ''; btn.disabled = true;
      const next = { ...me, ...patch };
      const r = await sb.rpc('update_my_account', { p_name: next.name, p_phone: next.phone || '', p_address: next.address || {}, p_pref: next.contact_pref || '' });
      btn.disabled = false;
      if (r.error) { out.className = 'am-status err'; out.textContent = /bad_request/.test(r.error.message) ? 'Please check the fields and try again.' : kindly(r.error.message); return; }
      Object.assign(me, patch); out.className = 'am-status ok'; out.textContent = 'Saved.'; drawSide(route().view);
      setTimeout(() => { if (out.textContent === 'Saved.') out.textContent = ''; }, 3000);
    };
    const profileView = () => {
      const nm = h('input', { id: 'p-name', value: me.name, maxlength: 80, autocomplete: 'name' });
      const ph = h('input', { id: 'p-phone', type: 'tel', value: me.phone || '', maxlength: 40, autocomplete: 'tel', placeholder: '(810) 555-0100' });
      const em = h('input', { id: 'p-email', value: me.email, readonly: 'readonly', 'aria-describedby': 'p-email-h' });
      const pref = h('select', { id: 'p-pref' }, PREFS.map(([v, t]) => { const op = h('option', { value: v }, t); if ((me.contact_pref || 'messages') === v) op.selected = true; return op; }));
      const o1 = status(), b1 = h('button', { class: 'btn', type: 'submit' }, 'Save changes');
      const A = me.address;
      const a = Object.fromEntries([['line1', 'address-line1'], ['line2', 'address-line2'], ['city', 'address-level2'], ['state', 'address-level1'], ['zip', 'postal-code']]
        .map(([k, ac]) => [k, h('input', { id: 'a-' + k, value: A[k] || '', maxlength: k === 'zip' ? 10 : k === 'state' ? 20 : 120, autocomplete: ac, placeholder: k === 'state' ? 'MI' : null })]));
      const o2 = status(), b2 = h('button', { class: 'btn', type: 'submit' }, 'Save address');
      return [pair('profile'), head('Profile', 'Your contact details and delivery address.'),
        h('div', { class: 'am-forms' },
          card('Personal information', null, h('form', { class: 'am-form', onsubmit: ev => { ev.preventDefault(); if (!nm.value.trim()) { o1.className = 'am-status err'; o1.textContent = 'Please enter your name.'; return; } saveAll({ name: nm.value.trim(), phone: ph.value.trim(), contact_pref: pref.value }, o1, b1); } },
            field('Full name', nm), h('div', { class: 'am-grid2' }, field('Phone', ph), field('Preferred contact', pref)),
            h('div', { class: 'am-f' }, h('label', { for: 'p-email' }, 'Email'), em, h('small', { id: 'p-email-h' }, 'This is your sign-in email. To change it, send a message.')),
            h('div', { class: 'am-formfoot' }, o1, b1))),
          card('Delivery address', null, h('form', { class: 'am-form', onsubmit: ev => { ev.preventDefault();
            const v = Object.fromEntries(Object.entries(a).map(([k, i]) => [k, i.value.trim()]).filter(([, x]) => x));
            if (Object.keys(v).length && !(v.line1 && v.city)) { o2.className = 'am-status err'; o2.textContent = 'Please add at least the street and city.'; return; }
            saveAll({ address: v }, o2, b2); } },
            h('p', { class: 'am-muted' }, 'Used for local delivery and shipping. Pickup orders do not need it.'),
            field('Street address', a.line1), field('Apartment, suite, etc. (optional)', a.line2),
            h('div', { class: 'am-grid3' }, field('City', a.city), field('State', a.state), field('ZIP code', a.zip)),
            h('div', { class: 'am-formfoot' }, o2, b2)))),
      ];
    };

    // ----- Security -----
    const securityView = () => {
      const cur = h('input', { id: 's-cur', type: 'password', autocomplete: 'current-password' });
      const npw = h('input', { id: 's-new', type: 'password', autocomplete: 'new-password' });
      const rep = h('input', { id: 's-rep', type: 'password', autocomplete: 'new-password' });
      const o1 = status(), b1 = h('button', { class: 'btn', type: 'submit' }, 'Update password');
      const o2 = status(), o3 = status();
      return [pair('security'), head('Security', 'Your password, sign-in and account.'),
        h('div', { class: 'am-forms' },
          card('Password', null, h('form', { class: 'am-form', onsubmit: async ev => {
            ev.preventDefault(); o1.className = 'am-status err';
            if (!cur.value) return (o1.textContent = 'Enter your current password.');
            if (npw.value.length < 10) return (o1.textContent = 'Use a new password of at least 10 characters.');
            if (npw.value !== rep.value) return (o1.textContent = 'The new passwords do not match.');
            b1.disabled = true; o1.textContent = '';
            try {
              if ((await sb.auth.signInWithPassword({ email: me.email, password: cur.value })).error) throw new Error('Your current password is not right.');
              const u = await sb.auth.updateUser({ password: npw.value }); if (u.error) throw u.error;
              cur.value = npw.value = rep.value = ''; o1.className = 'am-status ok'; o1.textContent = 'Password updated.';
            } catch (er) { o1.textContent = kindly(er.message || String(er)); }
            b1.disabled = false;
          } }, field('Current password', cur), h('div', { class: 'am-grid2' }, field('New password', npw, 'At least 10 characters'), field('Confirm new password', rep)), h('div', { class: 'am-formfoot' }, o1, b1))),
          card('Sign-in', null, h('dl', { class: 'am-dl' },
            row('Sign-in email', me.email),
            row('Last sign-in', user.last_sign_in_at ? time(user.last_sign_in_at) : '—'),
            row('Account created', longDay(user.created_at))),
            h('div', { class: 'am-formfoot' }, o2, h('button', { type: 'button', class: 'btn ghost', onclick: async () => {
              if (!confirm('Sign out on every phone and computer, including this one?')) return;
              const r = await sb.auth.signOut({ scope: 'global' }); if (r.error) { o2.className = 'am-status err'; o2.textContent = kindly(r.error.message); }
            } }, 'Sign out of all devices'))),
          card('Close account', null, h('p', { class: 'am-muted' }, `Want your account and details removed? ${artist} confirms by message and finishes any open orders first.`),
            h('div', { class: 'am-formfoot' }, o3, h('button', { type: 'button', class: 'btn danger', onclick: async ev => {
              const b = ev.currentTarget;
              if (!confirm('Send a request to close your account?')) return;
              b.disabled = true;
              const { data, error } = await sb.from('messages').insert({ client_id: cid, body: 'Please close my account and remove my details.' }).select().single();
              if (error) { b.disabled = false; o3.className = 'am-status err'; o3.textContent = 'The request did not go through. Please try again.'; return; }
              if (!rows.some(x => x.id === data.id)) rows.push(data); bubble(data); ticks();
              o3.className = 'am-status ok'; o3.textContent = `Request sent. ${artist} will reply in Messages.`;
            } }, 'Request account closure')))),
      ];
    };

    // ----- draw the current view -----
    const VIEW = { overview, orders: ordersView, order: r => orderView(r.id), receipt: r => receiptView(r.id), payments: paymentsView, profile: profileView, security: securityView };
    // there is no Messages page: a link to #messages (overview, order page, old bookmarks) opens the corner pop-up instead
    let here = '#overview';
    const render = focus => {
      if (location.hash === '#messages') { history.replaceState(null, '', here); popUp(true); if (main.childElementCount) return; }
      here = location.hash || '#overview';
      const r = route();
      drawSide(r.view);
      main.replaceChildren(...[VIEW[r.view](r)].flat(Infinity).filter(Boolean));
      main.dataset.view = r.view;
      const o = orders.find(x => x.id === r.id);
      document.title = (r.view === 'order' ? 'Order #' + r.id : r.view === 'receipt' ? (o && owed(o) ? 'Invoice' : 'Receipt') + ' BD-' + num(r.id) : VIEWS.find(([v]) => v === r.view)[1]) + ' | ' + BRAND;
      if (focus) { main.focus({ preventScroll: true }); scrollTo({ top: 0 }); }
    };
    addEventListener('hashchange', () => { if (box.contains(main)) render(true); });
    // back on the tab: fresh orders and payments (unless they are typing in a form)
    document.addEventListener('visibilitychange', async () => {
      if (document.hidden || !box.contains(main)) return;
      if (main.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      await load(); render();
    });

    document.body.classList.add('am-on');
    box.replaceChildren(h('div', { class: 'am' }, side, main), fab, pop);
    render();
  };

  sb.auth.onAuthStateChange(ev => { dispatchEvent(new Event('bd-auth')); if (ev === 'SIGNED_OUT') { history.replaceState(null, '', location.pathname); door(); } });
  // "Sign up" in the menu while the sign-in form is showing: switch the form over
  addEventListener('hashchange', () => { if (box.querySelector('.acct-door') && /^#(new|signup)$/.test(location.hash)) door('up'); });
  home().catch(er => box.replaceChildren(h('p', { class: 'auth-err' }, 'Your account could not open: ' + er.message)));
}
