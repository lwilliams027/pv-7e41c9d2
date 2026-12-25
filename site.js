{
  // Clips load and play only while on screen; with reduced motion they get controls instead.
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seen = new IntersectionObserver(list => {
    for (const { target: v, isIntersecting } of list) {
      if (!isIntersecting) { v.pause(); continue; }
      if (!v.src) v.src = v.dataset.src;
      if (!still) v.play().catch(err => { if (err.name === 'NotAllowedError') v.controls = true; });
    }
  }, { rootMargin: '120px' });
  for (const v of document.querySelectorAll('video[data-src]')) { if (still) v.controls = true; seen.observe(v); }

  // The opening plays by itself (style.css). A tap, key or scroll fast-forwards it. ?intro replays it forever.
  const root = document.documentElement, bloom = document.querySelector('.bloom');
  if (bloom && root.classList.contains('intro-on')) {
    const loop = /[?&]intro\b/.test(location.search), kinds = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
    const hurry = () => { for (const a of document.getAnimations()) a.updatePlaybackRate(9); };
    if (!loop) for (const k of kinds) addEventListener(k, hurry, { passive: true });
    document.addEventListener('animationend', ev => {
      if (ev.animationName !== 'ready') return;
      root.classList.remove('intro-on');
      for (const k of kinds) removeEventListener(k, hurry);
      if (loop) setTimeout(() => root.classList.add('intro-on'), 1500);
    });
  }

  // Phones: the menu button
  const menu = document.querySelector('.menu'), open = on => menu.setAttribute('aria-expanded', on);
  const isOpen = () => menu.getAttribute('aria-expanded') === 'true';
  menu.addEventListener('click', () => open(!isOpen()));
  document.addEventListener('click', ev => { if (isOpen() && !ev.target.closest('.menu')) open(false); });
  addEventListener('keydown', ev => { if (ev.key === 'Escape' && isOpen()) { open(false); menu.focus(); } });

  // The order list: piece slugs kept on this device until the customer sends the message.
  const KEY = 'bd-order';
  let list = [];
  try { const v = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(v)) list = v.filter(x => typeof x === 'string'); } catch {}
  const show = () => {
    const c = document.querySelector('#count');
    c.hidden = !list.length;
    c.textContent = list.length;
    for (const b of document.querySelectorAll('[data-add]')) {
      const on = list.includes(b.dataset.add);
      b.setAttribute('aria-pressed', on);
      b.textContent = on ? 'Added to order' : 'Add to order';
    }
  };
  const keep = next => { list = next; try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} show(); };
  const toggle = id => keep(list.includes(id) ? list.filter(x => x !== id) : [...list, id]);

  // A card's photos: moving the pointer across shows one after the other, a swipe does the same on a phone
  for (const roll of document.querySelectorAll('.roll')) {
    const dots = [...roll.nextElementSibling.children], width = () => roll.clientWidth;
    roll.parentNode.addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') { const r = roll.getBoundingClientRect(); roll.scrollLeft = width() * Math.min(dots.length - 1, Math.max(0, Math.floor((ev.clientX - r.left) / r.width * dots.length))); } });
    roll.parentNode.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') roll.scrollLeft = 0; });
    roll.addEventListener('scroll', () => { const at = Math.round(roll.scrollLeft / width()); dots.forEach((d, i) => d.classList.toggle('on', i === at)); }, { passive: true });
  }

  // Category tabs above the collection
  const only = kind => {
    for (const li of document.querySelectorAll('.shop li')) li.hidden = Boolean(kind) && !li.dataset.kind.split(' ').includes(kind);
    for (const b of document.querySelectorAll('.filter button')) b.setAttribute('aria-pressed', b.dataset.show === kind);
  };
  document.addEventListener('click', ev => {
    const a = ev.target.closest('[data-add]'), k = ev.target.closest('[data-show]');
    if (a) toggle(a.dataset.add);
    if (k) only(k.dataset.show);
  });
  // Pages with photos at the top: the header is wine over them and blush after them
  const top = document.querySelector('.lead'), page = document.documentElement;
  if (top && !document.body.classList.contains('dark')) {
    const tone = () => { const t = top.getBoundingClientRect().bottom > 90 ? 'wine' : ''; if (page.dataset.bar !== t) page.dataset.bar = t; };
    addEventListener('scroll', tone, { passive: true }); tone();
  }
  // The light switch on the page "Glowing": the lights come on by themselves at first
  const lamp = document.querySelector('.switch');
  if (lamp) {
    const light = on => { top.classList.toggle('lit', on); lamp.setAttribute('aria-pressed', on); lamp.textContent = on ? 'Lights off' : 'Lights on'; };
    lamp.addEventListener('click', () => light(!top.classList.contains('lit')));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { light(false); const first = setTimeout(() => light(true), 1100); lamp.addEventListener('click', () => clearTimeout(first)); }
  }

  const form = document.querySelector('#order');
  if (form) {
    const $ = id => form.querySelector('#' + id), ask = new URLSearchParams(location.search);
    const names = JSON.parse(form.dataset.names), live = document.querySelector('meta[name=bd-db]');
    const good = x => x in names || (live && /^[a-z0-9-]{1,60}$/.test(x)); // pieces added in the Studio are known once the shop list arrives
    list = list.filter(good);
    const want = ask.get('piece');
    if (want && good(want) && !list.includes(want)) list.push(want);
    // Signed in on "My account": the order goes on their own card, and their name is already known
    let signed = (() => { try { const db = JSON.parse(live.content), ref = new URL(db.url).hostname.split('.')[0]; const t = JSON.parse(localStorage.getItem(`sb-${ref}-auth-token`)); return t?.access_token && t.expires_at * 1000 > Date.now() + 60000 && t.user?.user_metadata?.kind === 'client' ? t : null; } catch { return null; } })();
    if (signed) {
      if (!$('name').value) $('name').value = signed.user.user_metadata.name || '';
      const hint = form.querySelector('#acct-hint'); if (hint) hint.textContent = 'You are signed in, so this order goes straight into your account.';
    }
    addEventListener('bd-pieces', ev => { Object.assign(names, ev.detail); keep(list.filter(x => x in names)); saved(); write(); });
    keep(list);
    // Pieces saved from the shop, each with a button to take it off again
    const saved = () => {
      $('picked').hidden = !list.length;
      $('picked').querySelector('ul').replaceChildren(...list.map(x => {
        const li = document.createElement('li'), b = document.createElement('button');
        li.textContent = names[x] || x.replace(/-/g, ' ');
        Object.assign(b, { type: 'button', textContent: '×', title: 'Remove' });
        b.setAttribute('aria-label', 'Remove ' + names[x]);
        b.addEventListener('click', () => { toggle(x); saved(); write(); });
        li.append(b); return li;
      }));
    };
    const d = new Date(), two = n => String(n).padStart(2, '0');
    $('date').min = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
    // The words that go to Instagram when no Studio is connected
    let msg = '';
    const write = () => {
      const name = $('name').value.trim(), note = $('note').value.trim();
      const when = $('date').value && new Date($('date').value + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      msg = [
        `Hi Sveta! ${name ? `I'm ${name}. ` : ''}${list.length ? "I'd love:" : 'Here is what I have in mind:'}`,
        ...list.map(x => '- ' + (names[x] || x.replace(/-/g, ' '))),
        list.length && note && 'What I have in mind:',
        note || (list.length ? '' : '(describe your flower above)'),
        when && `Needed by: ${when}`,
        'Could you tell me the price and when it could be ready?',
      ].filter(Boolean).join('\n');
    };
    saved();
    form.addEventListener('input', write);
    write();
    const said = $('said'), btn = form.querySelector('.send .btn');
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      write();
      // A box people never see: only robots fill it, and they get a quiet nothing
      if ($('hp')?.value) { said.textContent = 'Thank you!'; return; }
      // With the Studio connected, the order goes straight to it
      if (live) {
        const db = JSON.parse(live.content);
        // Not signed in: a pop-up makes their account (or signs them in) first
        if (!signed) {
          if (!window.bdAccount) { said.textContent = 'One moment, then press Send order again.'; return; }
          const s = await window.bdAccount($('name').value.trim());
          if (!s) { said.textContent = 'Make a free account or sign in to send your order.'; return; }
          signed = s;
          if (s.user?.user_metadata?.name && !$('name').value.trim()) $('name').value = s.user.user_metadata.name;
        }
        btn.disabled = true; said.textContent = 'Sending…';
        try {
          const r = await fetch(db.url + '/rest/v1/rpc/submit_request', { method: 'POST', headers: { apikey: db.key, Authorization: 'Bearer ' + (signed?.access_token || db.key), 'Content-Type': 'application/json' },
            body: JSON.stringify({ p_name: $('name').value.trim(), p_details: $('note').value.trim(), p_pieces: list, p_needed: $('date').value || null, p_contact: '' }) });
          if (!r.ok) throw new Error((await r.text()).includes('rate_limited') ? 'busy' : 'bad');
          const newId = await r.json().catch(() => null);
          keep([]);
          const done = document.createElement('div'), first = $('name').value.trim().split(' ')[0];
          done.className = 'sent'; done.setAttribute('role', 'status'); done.tabIndex = -1;
          done.innerHTML = '<p class="kick">Order sent</p><h2></h2><p></p><a class="btn"></a>';
          done.querySelector('h2').textContent = `Thank you${first ? ', ' + first : ''}!`;
          done.querySelector('p:not(.kick)').textContent = 'I will write back soon with a price and a date. Follow it and message me in your account.';
          Object.assign(done.querySelector('a'), { href: '../account/' + (Number.isInteger(newId) ? '#order/' + newId : '#orders'), textContent: 'View my order' });
          form.replaceWith(done); done.focus({ preventScroll: true }); scrollTo({ top: 0, behavior: 'smooth' });
        } catch (er) {
          said.textContent = er.message === 'busy' ? 'Lots of orders right now. Please try again in a little while.' : 'That did not send. Please check your words and try again.';
        } finally { btn.disabled = false; }
        return;
      }
      // Without the Studio: copy the words and open Instagram. Until the site is live, nothing may reach the artist's real inbox.
      if (!form.dataset.ig) { said.textContent = 'Private preview: nothing was sent.'; return; }
      let copied = true;
      try { await navigator.clipboard.writeText(msg); } catch { copied = false; }
      said.textContent = copied ? 'Your order is copied. Paste it into the Instagram chat and send. ' : 'Instagram is opening. Tell me what you wrote above. ';
      const a = Object.assign(document.createElement('a'), { href: 'https://ig.me/m/' + form.dataset.ig, target: '_blank', rel: 'noopener', textContent: 'Open Instagram' });
      said.append(a);
      a.click();
    });
  }
  show();
}

// With the Studio connected (data/site.json "db"), prices, what is sold or hidden, and new pieces come from it
(() => {
  const meta = document.querySelector('meta[name=bd-db]');
  if (!meta) return;
  const db = JSON.parse(meta.content);
  const money = n => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0 });
  const priceText = p => p.status === 'sold' ? 'Sold' : p.price ? money(p.price) : p.starting_at ? 'Starting at ' + money(p.starting_at) : 'Price on request';
  const STATUS = { 'available': 'Available', 'made-to-order': 'Made to order', 'sold': 'Sold' };
  const root = document.querySelector('link[rel=icon]').getAttribute('href').replace('icon.svg', '');
  const src = s => /^https?:/.test(s) ? s : root + s + '.jpg';
  fetch(db.url + '/rest/v1/pieces?select=slug,name,kind,line,status,price,starting_at,stock,focus,photos&order=sort', { headers: { apikey: db.key, Authorization: 'Bearer ' + db.key } })
    .then(r => r.ok ? r.json() : Promise.reject()).then(rows => {
      const by = Object.fromEntries(rows.map(p => [p.slug, p]));
      dispatchEvent(new CustomEvent('bd-pieces', { detail: Object.fromEntries(rows.map(p => [p.slug, p.name])) }));
      // cards anywhere on the site
      for (const li of document.querySelectorAll('.shop>li[data-slug]')) {
        const p = by[li.dataset.slug];
        if (!p) { li.hidden = true; continue; }
        const pp = li.querySelector('.pp'); if (pp) pp.textContent = priceText(p);
        const b = li.querySelector('[data-add]');
        if (b && p.status === 'sold') b.replaceWith(Object.assign(document.createElement('a'), { className: 'btn', href: root + 'order/?piece=' + p.slug, textContent: 'Ask for one like it' }));
      }
      // a piece's own page
      const art = document.querySelector('article.piece[data-slug]');
      if (art && by[art.dataset.slug]) {
        const p = by[art.dataset.slug], pr = art.querySelector('.price');
        if (pr) { pr.firstChild.textContent = p.status === 'sold' ? '' : priceText(p) + ' '; pr.querySelector('span').textContent = STATUS[p.status]; }
      }
      // the shop page shows pieces added in the Studio too
      const shop = document.querySelector('.shop'), here = document.querySelector('nav [aria-current=page]');
      if (shop && here?.getAttribute('href').endsWith('shop/')) {
        const known = new Set([...shop.children].map(li => li.dataset.slug));
        for (const p of rows.filter(p => !known.has(p.slug) && p.photos.length)) {
          const li = document.createElement('li'); li.dataset.kind = p.kind; li.dataset.slug = p.slug;
          const a = document.createElement('a'); a.href = root + 'order/?piece=' + p.slug;
          const roll = document.createElement('span'); roll.className = 'roll';
          const im = new Image(); im.src = src(p.photos[0].src); im.alt = p.photos[0].alt || ''; im.loading = 'lazy'; im.style.objectPosition = p.focus; roll.append(im);
          const line = document.createElement('span'); line.className = 'line';
          const nm = document.createElement('strong'); nm.textContent = p.name;
          const pp = document.createElement('span'); pp.className = 'pp'; pp.textContent = priceText(p); line.append(nm, pp);
          const what = document.createElement('span'); what.className = 'what'; what.textContent = p.line;
          a.append(roll, line, what);
          const go = Object.assign(document.createElement('a'), { className: 'btn', href: a.href, textContent: p.status === 'sold' ? 'Ask for one like it' : 'Order now' });
          li.append(a, go); shop.append(li);
        }
      }
    }).catch(() => {}); // without the Studio the built pages stay as they are
})();
{
  // The account link reads "Sign up" until someone signs in on this browser (the sign-in is kept under sb-…-auth-token).
  // Signed in: "Sign out" sits in the phone menu, and on a computer the little person opens a drop-down (My account / Sign out).
  const key = () => { try { return Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)); } catch { return null; } };
  const nav = document.querySelector('#nav'), me = document.querySelector('a.me');
  const out = Object.assign(document.createElement('button'), { type: 'button', className: 'nav-out', textContent: 'Sign out' });
  const drop = Object.assign(document.createElement('div'), { className: 'me-menu', hidden: true, id: 'me-menu' });
  const signOut = async () => {
    const k = key(); if (!k) return;
    try { // end the sign-in on the server too, then forget it here
      const db = JSON.parse(document.querySelector('meta[name=bd-db]').content), t = JSON.parse(localStorage.getItem(k))?.access_token;
      if (t) await fetch(db.url + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: db.key, Authorization: 'Bearer ' + t } });
    } catch {}
    try { localStorage.removeItem(k); } catch {}
    dispatchEvent(new Event('bd-auth'));
    if (/\/(account|order)\/$/.test(location.pathname)) location.replace(location.pathname);
  };
  out.addEventListener('click', signOut);
  if (me) {
    const acct = Object.assign(document.createElement('a'), { href: me.href.split('#')[0], textContent: 'My account' });
    const bye = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Sign out' });
    bye.addEventListener('click', () => { show(false); signOut(); });
    drop.append(acct, bye); me.after(drop);
    const show = on => { if (on) drop.style.right = Math.max(8, document.documentElement.clientWidth - me.getBoundingClientRect().right) + 'px'; drop.hidden = !on; me.setAttribute('aria-expanded', String(on)); };
    me.addEventListener('click', ev => { if (me.classList.contains('me-up')) return; ev.preventDefault(); show(drop.hidden); });
    document.addEventListener('click', ev => { if (!drop.hidden && !ev.target.closest('.me, .me-menu')) show(false); });
    addEventListener('keydown', ev => { if (ev.key === 'Escape' && !drop.hidden) { show(false); me.focus(); } });
  }
  const label = () => {
    const on = !!key(), words = on ? 'My account' : 'Sign up';
    for (const a of document.querySelectorAll('a.nav-me, a.me')) {
      a.href = a.href.split('#')[0] + (on ? '' : '#signup');
      a.classList.toggle('me-up', !on);
      if (a.classList.contains('nav-me')) a.textContent = words; else { a.setAttribute('aria-label', words); a.title = words; }
    }
    if (me) { if (on) { me.setAttribute('aria-haspopup', 'menu'); me.setAttribute('aria-controls', 'me-menu'); } else { me.removeAttribute('aria-haspopup'); drop.hidden = true; } }
    if (nav && on && !out.isConnected) nav.append(out); else if (!on) out.remove();
  };
  label(); addEventListener('storage', label); addEventListener('bd-auth', label);
}
