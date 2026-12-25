// Ties the story (src/process.mjs) to the scroll. Simple parts get ONE paused animation covering the whole story, and
// scrolling sets its time. Parts that depend on the screen (camera, seed, pencil, zoom) are placed in draw() below.
{
  const box = document.querySelector('#story');
  if (box && !matchMedia('(prefers-reduced-motion: reduce)').matches && 'animate' in Element.prototype) {
    box.classList.add('live');
    const END = 8400, all = [], $ = s => [...box.querySelectorAll(s)], one = s => box.querySelector(s);
    const glide = 'cubic-bezier(.37,0,.63,1)', pop = 'cubic-bezier(.3,1.5,.5,1)';
    const LENGTH = .72; // screens of scrolling per 1000 units of story; smaller makes the story pass quicker
    box.style.height = `calc(100lvh * ${END / 1000 * LENGTH + 1})`;

    // keys: [time, {css}, easing toward the next key]
    const move = (target, keys) => {
      for (const el of typeof target === 'string' ? $(target) : [target]) {
        const list = keys.map(([t, css, easing = glide]) => ({ ...css, easing, offset: t / END }));
        if (list[0].offset > 0) list.unshift({ ...list[0], offset: 0 });
        if (list.at(-1).offset < 1) list.push({ ...list.at(-1), offset: 1 });
        const a = el.animate(list, { duration: END, fill: 'both' });
        a.pause();
        all.push([a, keys[0][0], keys.at(-1)[0]]);
      }
    };
    const O = (o, css) => ({ opacity: o, ...css });

    // Words: each step's text glides up and out as the next one glides in
    const up = { opacity: 0, transform: 'translateY(-36px)', visibility: 'hidden' }, on = { opacity: 1, transform: 'none', visibility: 'visible' }, down = { ...up, transform: 'translateY(36px)' };
    for (const li of $('.told li')) { const a = +li.dataset.from, b = +li.dataset.to; move(li, [[a, down], [a + 170, on], [b - 90, on], [b, up]]); }

    // One deep wine room from the hero to the gallery, then light for the artist and the shop
    move('.world', [[6500, { backgroundColor: '#2c0710' }], [7600, { backgroundColor: '#fde6ed' }]]);

    // The pencil study: one long shading stroke uncovers it, then its colors are chosen
    move('.hatch', [[1425, { strokeDasharray: '1 1', strokeDashoffset: 1 }, 'cubic-bezier(.3,0,.5,1)'], [1860, { strokeDasharray: '1 1', strokeDashoffset: 0 }]]);
    $('.notes path').forEach((p, i) => move(p, [[1560 + i * 90, O(0, { strokeDashoffset: 1 })], [1566 + i * 90, O(1, { strokeDashoffset: 1 })], [1780 + i * 90, O(1, { strokeDashoffset: 0 })]]));
    $('.dabs i').forEach((d, i) => move(d, [[1700 + i * 45, O(0, { transform: 'scale(.2)' }), pop], [1790 + i * 45, O(1, { transform: 'none' })]]));

    // The flower's golden center and its leaves, once the petals are back together
    move('.heart', [[3420, { transform: 'scale(0) rotate(-40deg)' }, pop], [3540, { transform: 'scale(1) rotate(0deg)' }]]);
    $('.sprout').forEach((el, i) => move(el, [[3380 + i * 25, { transform: 'scale(0)' }, pop], [3490 + i * 25, { transform: 'scale(1)' }]]));

    // Photos of finished pieces rise over the paper, one after the other, then all give way to the flower tower
    $('.works li').forEach((el, i) => move(el, [[3640 + i * 60, { clipPath: 'inset(100% -5px 0 -5px)' }, 'cubic-bezier(.5,0,.2,1)'], [3900 + i * 60, { clipPath: 'inset(0% -5px 0 -5px)' }]]));
    $('.done').forEach((el, i) => move(el, [[3640 + i * 60, { scale: '1.18' }, 'cubic-bezier(.5,0,.2,1)'], [3900 + i * 60, { scale: '1.04' }], [4640, { scale: '1' }]]));
    move('.works', [[4230, O(1)], [4600, O(0)]]);
    move('.lit', [[4150, O(0, { scale: '1.1' })], [4560, O(1, { scale: '1' })]]);

    // The kind words: paper tags drop in on their strings and swing until they hang still, and are pulled up again
    const hang = (y, r) => ({ transform: `translateY(${y}%) rotate(${r}deg)` });
    $('.praise li').forEach((el, i) => move(el, [[4290 + i * 80, hang(-115, 7)], [4520 + i * 80, hang(3, -4), 'ease-in-out'], [4600 + i * 80, hang(-1, 2.4), 'ease-in-out'], [4690 + i * 80, hang(0, -1), 'ease-in-out'], [4780 + i * 80, hang(0, 0)], [5060 + i * 50, hang(0, 0), 'cubic-bezier(.5,-.3,.7,.4)'], [5420 + i * 50, hang(-115, -5)]]));
    move('.praise>h2', [[4330, O(0, { transform: 'translateY(34px)' })], [4560, O(1, { transform: 'none' })], [5040, O(1, { transform: 'none' })], [5250, O(0, { transform: 'translateY(-34px)' })]]);
    move('.window', [[5060, O(1, { scale: '1' }), 'ease-in'], [5560, O(0, { scale: '1.12' })]]);
    // The gallery around the flying photos: heading from above, the bar of clips from below
    move('.reel', [[5420, { translate: '0 130%' }], [5860, { translate: '0 0' }]]);

    // ---- Placed for this screen on every frame
    const stage = one('.stage'), world = one('.world'), hero = one('.hero'), start = one('.bloom'), say = one('.say'), paper = one('.paper');
    const sceneBox = one('.world>.scenebox'), seed = one('.seed'), shell = one('.shell'), gap = one('.gap');
    const works = one('.works'), low = one('.dusk.low'), view = one('.window'), wall = one('.wall'), praise = one('.praise'), falls = $('.falling i'), past = one('.past');
    const within = (el, root) => { let x = 0, y = 0; for (let e = el; e && e !== root; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };
    const shine = one('.shine'), bits = $('.part'), tools = $('.tool'), hubs = $('.hub'), field = one('.field'), sheets = one('.sheets'), leaves = [...sheets.children], second = one('.paper.two'), page = crumple(one('.ball')), scraps = $('.scrap'), loose = $('.loose');
    const tiles = $('.pics li'), tagged = $('.tag img'), title = one('.wall h2');
    const canvas = one('.mosaic'), framing = one('.framing'), talk = one('.meet>div'), pics = $('.pics img'), meet = one('.meet'), ideas = $('.ideas li'), threads = $('.threads path'), art = mosaic(canvas, one('.meet img'));
    const bar = one('.reel'), films = [...bar.children], filmX = films.map(() => 0), posters = films.map(() => new Image());
    let L, pressed = false, loading = false, painted = '';
    const measure = () => {
      const s = within(sceneBox, world), f = within(start, world), w = stage.offsetWidth, h = stage.offsetHeight;
      // Where the petals lie: eleven and a tool on each of the three sheets (side by side, or one above the other on a phone)
      const spots = leaves.slice(0, 3).map(li => {
        const b = within(li, world), small = w <= 760, cols = small ? 6 : 3, rows = small ? 2 : 4, high = b.h, cell = [b.w * (small ? .94 : .86) / cols, high * .94 / rows];
        return { cols, rows, cell, mid: [b.x + b.w / 2, b.y + high / 2], size: Math.min(cell[0] * .96, cell[1] * .82), at: n => [b.x + b.w / 2 + (n % cols - (cols - 1) / 2) * cell[0], b.y + high / 2 + (Math.floor(n / cols) - (rows - 1) / 2) * cell[1]] };
      });
      pressed = false;
      L = { table: within(leaves[3], world), ideas: ideas.map(li => [li.offsetWidth, li.offsetHeight]), spots, cx: s.x + s.w / 2, cy: s.y + s.h / 2, grow: s.w / 400 * 1.22, w, h, k: s.w / 600, sx: s.x, sy: s.y, fx: f.x + f.w * .5, fy: f.y + f.h * .5, phone: w <= 760 };
      // The portrait stands in the middle first, then beside the words (above them on a phone)
      const phone = L.phone, top = phone ? 64 : 98, crop = phone ? [0, 60, 720, 790] : [0, 24, 720, 1050], shape = crop[2] / crop[3], gut = parseFloat(getComputedStyle(meet).paddingLeft);
      const tall = phone ? Math.min((w - 72) / shape, h - top - 150) : Math.min(h - top - 84, w * .4 / shape), rect = { w: tall * shape, h: tall };
      rect.x = (w - rect.w) / 2; rect.y = top + (h - top - tall) / 2;
      meet.style.setProperty('--portrait', rect.w.toFixed(0) + 'px');
      const small = phone ? Math.min(1, Math.max(120, within(talk, meet).y - top - 72) / tall) : 1;
      L.rect = rect; framing.style.width = rect.w + 'px'; framing.style.height = rect.h + 'px';
      L.rest = [w / 2, rect.y + tall / 2, 1];
      L.side = phone ? [w / 2, top + 30 + tall * small / 2, small] : [w - gut - rect.w / 2 - 10, rect.y + tall / 2, 1];
      // The gallery shrinks this many times and ends up at spot, inside the portrait
      L.far = phone ? 8 : 13; L.spot = [rect.x + rect.w * (phone ? .5 : .46), rect.y + rect.h * .74];
      const pin = el => { const b = within(el, wall); return [el, L.spot[0] + (b.x - w / 2) / L.far, L.spot[1] + (b.y - h / 2) / L.far, b.w / L.far, b.h / L.far]; };
      L.pins = pics.filter(p => p.offsetWidth).map(pin);
      L.films = films.map(f => pin(f.querySelector('video')));
      // The photo on each tag that the gallery also has: [its tile, where it starts]
      L.flights = tiles.map((li, i) => {
        const from = tagged.find(t => t.getAttribute('src') === pics[i].getAttribute('src')), b = within(li, wall);
        if (!b.w) return null;
        if (!from) return { b };
        const a = within(from, praise), s = Math.max(a.w / b.w, a.h / b.h);
        return { b, a, s, from, cut: [(1 - a.h / b.h / s) * 50, (1 - a.w / b.w / s) * 50] };
      });
      const area = within(one('.pics'), wall), below = within(bar, wall);
      const hole = { x: L.spot[0] + (area.x - w / 2) / L.far, y: L.spot[1] + (area.y - h / 2) / L.far, w: area.w / L.far, h: (below.y + below.h - area.y) / L.far };
      const size = [w, h, rect.x, rect.y, tall].map(Math.round).join();
      if (art.ready() && art.size !== size) { art.size = size; painted = ''; art.build({ w, h, phone, rect, crop, spot: L.spot, hole }); }
    };
    // The sketch's page as one picture, for src/crumple.js: the same paper, drawing and dabs of color in the same places
    const study = new Image(), grain = new Image();
    study.src = one('.paper image').getAttribute('href');
    grain.src = getComputedStyle(paper).backgroundImage.slice(5, -2).replace(/\\"/g, '"');
    const press = () => {
      if (pressed || !study.naturalWidth) return;
      pressed = true;
      page.build(L.w, L.h, c => {
        c.fillStyle = getComputedStyle(paper).backgroundColor; c.fillRect(0, 0, L.w, L.h);
        if (grain.naturalWidth) { c.fillStyle = c.createPattern(grain, 'repeat'); c.fillRect(0, 0, L.w, L.h); }
        c.drawImage(study, L.sx, L.sy, L.k * 600, L.k * 600);
        const b = within(one('.notes'), paper), z = b.w / 600;
        c.save(); c.translate(b.x, b.y); c.scale(z, z); c.lineWidth = 1.9; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgb(116 16 34/.75)';
        for (const p of $('.notes path')) c.stroke(new Path2D(p.getAttribute('d')));
        c.restore();
        c.globalCompositeOperation = 'multiply'; c.globalAlpha = .9;
        for (const d of $('.dabs i')) { const b = within(d, paper); c.fillStyle = getComputedStyle(d).backgroundColor; c.beginPath(); c.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, 7); c.fill(); }
      });
    };
    const part = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a))), soft = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
    // the value of a [time, number or numbers] path at time t
    const path = (t, keys, ease = soft) => {
      let i = keys.findIndex(q => q[0] > t);
      if (i === 0) return keys[0][1];
      if (i < 0) return keys.at(-1)[1];
      const [t0, a] = keys[i - 1], [t1, b] = keys[i], k = ease((t - t0) / (t1 - t0));
      return Array.isArray(a) ? a.map((v, j) => mix(v, b[j], k)) : mix(a, b, k);
    };
    const show = (el, yes) => { const v = yes ? 'visible' : 'hidden'; if (el.style.visibility !== v) el.style.visibility = v; };
    const put = (x, y, r = 0, s = 1) => `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(4)})`;

    // Seed: its outline seen from the side turns into a circle seen from the top; its crack opens until only the inside is left
    const side = [0, -120, 26, -84, 74, -30, 74, 22, 74, 66, 42, 100, 0, 100, -42, 100, -74, 66, -74, 22, -74, -30, -26, -84, 0, -120];
    const above = [0, -90, 49.7, -90, 90, -49.7, 90, 0, 90, 49.7, 49.7, 90, 0, 90, -49.7, 90, -90, 49.7, -90, 0, -90, -49.7, -49.7, -90, 0, -90];
    const outline = k => { const p = side.map((v, i) => mix(v, above[i], k).toFixed(1)); return `M${p[0]} ${p[1]}` + [2, 8, 14, 20].map(i => 'C' + p.slice(i, i + 6).join(' ')).join('') + 'Z'; };
    const opening = (length, wide, turned) => {
      const top = mix(-112, -86, turned), bottom = mix(94, 86, turned), N = 72, right = [], left = [];
      for (let i = 0; i <= N * length; i++) {
        const u = (1 - Math.cos(i / N * Math.PI)) / 2, y = mix(top, bottom, u), zig = (Math.abs(i % 12 - 6) - 3) * 2.3 * (u > .04 && u < .96 ? 1 : 0) * (1 - wide), half = 86 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * wide;
        right.push(`${(zig + half + .6).toFixed(1)} ${y.toFixed(1)}`); left.unshift(`${(zig - half - .6).toFixed(1)} ${y.toFixed(1)}`);
      }
      return right.length > 1 ? 'M' + right.concat(left).join('L') + 'Z' : '';
    };

    // ---- The three sheets: scissors, a pastel and warm air sweep along the rows, down the sheet and over again. Petals pop
    // out of the paper, take on color and curl as the tool passes. Then they gather ring by ring, the outer one first.
    const blanks = bits.map(g => g.querySelector('.blank')), waves = one('.waves'), heat = one('.heat'), blades = [...tools[0].querySelectorAll('.blade')];
    const PLACES = { // of the loose petals: on the table, then in the air around the flower
      wide: [[.54, .36], [.61, .7], [.67, .3], [.74, .62], [.8, .34], [.87, .6], [.93, .28]], air: [[.1, .24], [.24, .42], [.36, .2], [.42, .5], [.17, .55]],
      phone: [[.55, .78], [.66, .9], [.8, .72], [.93, .86]], phoneAir: [[.1, .6], [.9, .62], [.6, .93], [.9, .92]] };
    let clock = 0;
    const lay = t => {
      const { cols, rows } = L.spots[0], ROW = cols > 3 ? .85 : .55, WORK = rows * ROW, ROUND = WORK + 1.9, time = clock % ROUND; // seconds
      const ending = part(t, 3050, 3130), calm = 1 - ending;
      const passes = n => { const r = Math.floor(n / cols), c = n % cols; return (r + ((r % 2 ? cols - 1 - c : c) + .5) / cols) * ROW; }; // when the tool is at petal n
      const reach = ROW / cols * .42, fresh = n => part(time, WORK + 1.25 + n * .02, WORK + 1.5 + n * .02); // at the end of the round the sheet starts afresh
      bits.forEach((g, i) => {
        const sheet = i % 3, n = Math.floor(i / 3), { size, at } = L.spots[sheet], [x, y] = at(n), s = size / g.dataset.len, when = passes(n);
        const q = i / bits.length, go = 1 - (1 - part(t, 3080 + q * 190, 3300 + q * 190)) ** 3, turn = +g.dataset.turn, stay = 1 - fresh(n) * calm;
        const c = Math.max(ending, part(time, when - reach, when + reach)), since = time - when;
        const pop = Math.sin(part(since, 0, .34) * Math.PI) * calm, curl = sheet === 2 ? Math.sin(part(since, -.16, .42) * Math.PI) * calm : 0;
        const big = mix(s, L.grow, go) * mix(sheet === 2 ? mix(.9, 1, c * stay) : 1, 1, go) * (1 + (sheet === 0 ? pop * .24 : 0) + curl * .16);
        g.style.transform = `translate(${mix(x, L.cx, go).toFixed(1)}px,${mix(y + size * .5 - (sheet === 0 ? pop * size * .12 : 0), L.cy, go).toFixed(1)}px) rotate(${mix((i * 5 % 13 - 6) * .9, turn > 180 ? turn - 360 : turn, go).toFixed(1)}deg) scale(${(big * (1 - curl * .45)).toFixed(4)},${big.toFixed(4)})`;
        const blank = blanks[i].style, tinted = g.lastElementChild.style;
        if (sheet === 0) {
          const free = Math.max(ending, part(since, -.03, .05) * stay);
          g.firstElementChild.style.opacity = 1 - free; tinted.opacity = Math.min(1, go * 1.6); blank.opacity = go > .7 ? 0 : free;
        } else {
          // color spreads the way the pastel moves
          const rest = ((1 - c) * 100).toFixed(1) + '%', back = Math.floor(n / cols) % 2;
          tinted.clipPath = sheet === 1 && c < 1 ? `inset(-5% ${back ? '-10%' : rest} -5% ${back ? rest : '-10%'})` : 'none';
          tinted.opacity = sheet === 1 ? (c > 0 ? stay : 0) : c * stay;
          blank.opacity = c * stay >= 1 ? 0 : 1;
        }
      });
      const row = Math.min(rows - 1, Math.floor(time / ROW)), along = Math.min(1, time / ROW - row), bend = soft(part(along, .9, 1)) * .5 * (row < rows - 1) - (1 - soft(part(along, 0, .1))) * .5 * (row > 0);
      const u = row % 2 ? 1 - along : along, seen = calm * part(time, 0, .12) * (1 - part(time, WORK, WORK + .2));
      tools.forEach((g, i) => {
        const { size, mid, cell } = L.spots[i], x = mid[0] + (u - .5) * cols * cell[0], y = mid[1] + (row + bend - (rows - 1) / 2) * cell[1], z = size / 62;
        const side = row % 2 ? 180 : 0, face = 90 + side + (row % 2 ? -180 : 180) * bend;
        g.style.transform = i === 0 ? put(x, y, face, z * .95) : i === 1 ? put(x, y + Math.sin(clock * 34) * size * .3, Math.cos(clock * 34) * 7, z * .95) + 'translate(-14px,22px)' : put(x, y + size * .34, 0, z * .85);
        g.style.opacity = seen;
      });
      const snip = Math.abs(Math.sin(clock * 17)) * 16;
      blades.forEach((b, i) => { b.style.transform = `rotate(${i ? snip : -snip}deg)`; });
      waves.style.strokeDasharray = '13 7'; waves.style.strokeDashoffset = (-clock * 46 % 20).toFixed(1);
      heat.style.opacity = .85;
      // Little offcuts drop from the petals that were just cut
      scraps.forEach((g, j) => {
        let n = -1;
        for (let m = 0; m < 11; m++) if (m % 3 === j && time >= passes(m) && (n < 0 || passes(m) > passes(n))) n = m;
        const since = n < 0 ? 9 : time - passes(n);
        g.style.opacity = since < .6 ? calm * (1 - part(since, .35, .6)) : 0;
        if (since >= .6) return;
        const { size, at } = L.spots[0], [x, y] = at(n), z = size / 70;
        g.style.transform = put(x + (j - 1) * since * 60 * z, y + size * .3 + (since * -80 + since * since * 620) * z, since * (j - 1.4) * 500, z * 1.2);
      });
      // A few finished petals drop onto the table beside the words, and later drift around the flower
      const { table, w, h, phone } = L, move = soft(part(t, 3070, 3330));
      loose.forEach((g, j) => {
        const down = (phone ? PLACES.phone : PLACES.wide)[j], air = (phone ? PLACES.phoneAir : PLACES.air)[j], d = part(clock, .35 + j * .22, .95 + j * .22);
        if (!down) { g.style.opacity = 0; return; }
        const x = table.x + down[0] * table.w, y = table.y + down[1] * (table.h - (phone ? 0 : 20)), z = h * (phone ? .05 : .085) / 90, sway = Math.sin(clock * 1.2 + j * 2);
        const [ex, ey] = air ? [air[0] * w, air[1] * h] : [L.cx, L.cy];
        g.style.transform = put(mix(x, ex, move) + (1 - d) * 60 + sway * 9 * move, mix(y - (1 - d * d) * h * .34, ey, move) + Math.cos(clock + j) * 7 * move, j * 67 + (1 - d) * 160 + sway * (2 + 5 * move) + move * 70, z);
        g.style.opacity = part(d, 0, .2) * (1 - part(t, 3580, 3640)) * (air ? 1 : 1 - move);
      });
      for (const g of hubs) g.style.transform = put(L.cx, L.cy, 0, L.grow);
    };
    // The work goes on while the page rests there
    let working = false, beat = 0;
    const toil = stamp => {
      if (!working) return;
      clock += Math.min(.05, Math.max(0, stamp - beat) / 1000); beat = stamp;
      if (!running) lay(now);
      requestAnimationFrame(toil);
    };
    const busy = on => { if (on === working) return; working = on; if (on) { clock = 0; beat = performance.now(); requestAnimationFrame(toil); } };

    const root = document.documentElement, mark = document.querySelector('.mark img');
    let before = NaN;
    const draw = t => {
      const was = before, around = (a, b) => (t > a && t < b) || (was > a && was < b) || was !== was; // is this stretch on screen, or was it a frame ago
      // A part that has not begun, or was already over, looks the same as in the last frame: leave it alone
      all.forEach(([a, from, to], i) => { if (!i || !((t <= from && before <= from) || (t >= to && before >= to))) a.currentTime = t; });
      before = t;
      const { w, h, k, sx, sy } = L;

      // Falling: the camera lets go of the hero and follows the seed
      const fall = part(t, 20, 620) ** 1.25 * 1.25;
      hero.style.transform = put(0, -fall * h);
      show(hero, t < 630);
      if (L.phone) say.style.opacity = 1 - part(t, 20, 150); // there the seed falls past the words
      hero.inert = t > 120;
      const drift = part(t, 60, 1000);
      const rush = part(t, 5000, 5950); // petals again while the photos fly
      if (around(60, 1000) || around(5100, 5950)) for (const i of falls) i.style.transform = rush ? put(Math.sin(rush * 7 + i.dataset.i * 2) * 40, h * (-.15 - i.dataset.i * .08 + rush * 1.5 * i.dataset.v), rush * 400 + i.dataset.i * 50, 1.3) : put(Math.sin(drift * 9 + i.dataset.i * 2) * 26, h * (1.15 - drift * 2.4 * i.dataset.v + i.dataset.i * .09), drift * 300 + i.dataset.i * 50);
      show(falls[0].parentNode, (t > 60 && t < 1000) || (rush > 0 && rush < 1));

      const home = [300, 285], from = [(L.fx - sx) / k, (L.fy - sy) / k], loose = [from[0], from[1] + h * .24 / k];
      const at = path(t, [[40, from], [190, loose], [620, home]]);
      const turned = soft(part(t, 1010, 1260)), wide = part(t, 900, 960) * .07 + soft(part(t, 1060, 1330)) * .93;
      const size = t < 1120 ? path(t, [[40, .1], [190, .2], [620, 1]]) : Math.exp(Math.log(Math.hypot(w, h) * 1.25 / (86 * k)) * part(t, 1120, 1400) ** 1.6);
      const shake = t > 700 && t < 960 ? Math.sin(t * .35) * 2.6 * Math.sin(part(t, 700, 960) * Math.PI) : 0;
      if (around(40, 1410)) seed.style.transform = put(at[0], at[1], path(t, [[40, -30], [620, 14], [1010, 14], [1400, 194]]) + Math.sin(part(t, 190, 620) * 9) * 16 + shake, size);
      show(seed, t > 40 && t < 1410);
      // Little ideas drift in from all sides, feed the seed, and are drawn into it just before it opens
      show(one('.ideas'), t > 440 && t < 1130); show(one('.threads'), t > 440 && t < 1130);
      if (around(440, 1130)) ideas.forEach((li, i) => {
        const spot = li.dataset[L.phone ? 'phone' : 'at'].split(' '), x = spot[0] * w, y = spot[1] * h, cx = sx + home[0] * k, cy = sy + home[1] * k;
        const come = 1 - (1 - part(t, 450 + i * 45, 720 + i * 45)) ** 3, go = part(t, 985 + i * 12, 1065 + i * 12) ** 2, far = 1 + (1 - come) * .8, tilt = +li.dataset.tilt;
        const px = mix(cx + (x - cx) * far, cx, go), py = mix(cy + (y - cy) * far, cy, go);
        li.style.transform = put(px - L.ideas[i][0] / 2, py - L.ideas[i][1] / 2, tilt + (1 - come) * tilt * 5 + go * 120, (.7 + come * .3) * (1 - go * .94));
        li.style.opacity = part(come, 0, .5) * (1 - part(go, .8, 1));
        threads[i].setAttribute('d', `M${px.toFixed(1)} ${py.toFixed(1)}Q${mix(px, cx, .5).toFixed(1)} ${(mix(py, cy, .5) + (i % 2 ? 1 : -1) * Math.abs(px - cx) * .16).toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)}`);
        threads[i].style.opacity = part(come, .6, 1) * (1 - part(go, .5, 1));
      });
      if (t > 40 && t < 1410) { shell.setAttribute('d', outline(turned)); gap.setAttribute('d', opening(part(t, 680, 900), wide, turned)); }
      seed.firstElementChild.style.opacity = path(t, [[700, 0], [940, .9], [1060, .9], [1250, 0]]);
      shine.style.opacity = 1 - turned;

      // The page crumples up where the flower was drawn, hangs for a moment, and tumbles off the next page
      if (t > 1404 && t < 2900) press();
      const real = page.ready(), squeeze = part(t, 2190, 2500), drop = part(t, 2450, 2900);
      show(paper, t > 1404 && t < (real ? 2190 : 2900));
      if (around(2180, 2910)) {
        const y = h * (drop * drop * 1.35 - Math.sin(Math.min(1, drop * 2.4) * Math.PI) * .05), x = -w * .16 * drop;
        if (real) page.draw(t >= 2190 && t < 2900 ? squeeze : null, L.cx, L.cy, x, y, squeeze ** 2 * .5 + drop * 3.4, squeeze ** 2 * .7 + drop * 2.2);
        else if (paper.style.zIndex = t > 2190 ? 1 : '', true) paper.style.transform = put(0, part(t, 2190, 2900) ** 2 * h * 1.2, part(t, 2190, 2900) * -14);
      }
      show(sheets, t >= 2190 && t < 3330);
      second.style.opacity = part(t, 3080, 3300); // the three sheets become one
      show(second, t > 3080 && t < 4040);
      show(field, t >= 2190 && t < 4040);
      if (around(2180, 3650)) lay(t);
      busy(t >= 2190 && t < 3650);
      show(works, t > 3640 && t < 4600);
      low.style.opacity = path(t, [[3700, 0], [3960, 1], [4200, 1], [4560, 0]]);
      show(low, t > 3700 && t < 4560);

      show(view, t > 4150 && t < 5560);
      show(praise, t > 4280 && t < 5540);

      // The photos leave their tags, fly to their places in the gallery and grow; the other pictures rise around them
      if (around(4900, 5950)) {
        const off = t > 5000 ? 'hidden' : '';
        for (const p of tagged) p.style.visibility = L.flights.some(f => f?.from === p) ? off : '';
        tiles.forEach((li, i) => {
          const f = L.flights[i];
          if (!f) return;
          const k = f.a ? soft(part(t, 5000 + i * 35, 5640 + i * 35)) : 1 - (1 - part(t, 5300 + i * 45, 5680 + i * 45)) ** 3;
          li.style.zIndex = f.a && k < 1 ? 1 : '';
          if (k === 1) { li.style.transform = li.style.clipPath = ''; li.style.opacity = 1; return; }
          if (f.a) {
            const bend = Math.sin(k * Math.PI) * h * .07, s = mix(f.s, 1, k);
            li.style.transform = put(mix(f.a.x + f.a.w / 2 - f.b.x - f.b.w / 2, 0, k), mix(f.a.y + f.a.h / 2 - f.b.y - f.b.h / 2, 0, k) - bend, Math.sin(k * Math.PI) * (i % 2 ? 5 : -5), s);
            li.style.clipPath = `inset(${(f.cut[0] * (1 - k)).toFixed(2)}% ${(f.cut[1] * (1 - k)).toFixed(2)}%)`;
            li.style.opacity = t > 5000 ? 1 : 0;
          } else { li.style.transform = put(0, (1 - k) * h * .5, (1 - k) * (i % 2 ? 6 : -6), .8 + k * .2); li.style.opacity = Math.min(1, k * 1.6); }
        });
      }

      // The gallery comes down from above, then shrinks into one spot of the portrait, which is made of hundreds like it
      if (t > 1500) prepare();
      const z = soft(part(t, 6450, 7650)), { far, spot } = L, zoom = far ** (1 - z), e = (far - zoom) / (far - 1);
      const eye = [mix(w / 2, spot[0], e), mix(h / 2, spot[1], e)], ws = zoom / far;
      wall.style.transform = z ? put(eye[0] - ws * w / 2, eye[1] - ws * h / 2, 0, ws) : 'none';
      title.style.opacity = soft(part(t, 5450, 5800)) * (1 - part(t, 6450, 6580));
      title.style.translate = `0 ${((1 - soft(part(t, 5450, 5800))) * -60).toFixed(1)}px`;
      show(wall, t > 5000 && z < .45); // from there on the canvas shows the same pictures in the same places
      film(t > 5700 && z === 0);

      // Without a stop the portrait moves aside and gets clear, the words come in beside it
      const meeting = soft(part(t, 7640, 8250));
      const px = mix(L.rest[0], L.side[0], meeting), py = mix(L.rest[1], L.side[1], meeting), ps = mix(1, L.side[2], meeting);
      const key = [z, meeting, w, h].join();
      if (z && key !== painted) {
        painted = key;
        const strength = soft(part(z, .6, 1)) * .52 + meeting * .46, blend = soft(part(z, .4, .86)), closed = soft(part(z, .2, .5));
        const pins = L.pins.concat(L.films.map(([v, x, ...rest], i) => [v.readyState > 1 ? v : posters[i], x + filmX[i] / far, ...rest]));
        art.draw(z < 1 ? { zoom, c: eye, p: spot, strength, blend, closed, grown: part(z, .015, .64), pins } : { zoom: ps, c: [px, py], p: [L.rect.x + L.rect.w / 2, L.rect.y + L.rect.h / 2], strength, blend: 1, closed: 1, grown: 1, pins });
      }
      show(canvas, z > 0);
      framing.style.opacity = Math.max(.002, part(t, 7580, 7740)); // painted, unseen, while the reviews are read
      framing.style.transform = put(px - L.rect.w / 2, py - L.rect.h / 2, 0, ps);
      show(framing, t > 4640);
      const said = soft(part(t, 7880, 8340));
      meet.style.opacity = said;
      meet.style.transform = put(0, (1 - said) * 40);
      show(meet, said > 0);
      // The header wears the color of the page under it, and its flower turns with the story
      const tone = t < 1330 || (t > 3930 && t < 7050) ? 'wine' : t < 3930 ? 'paper' : 'blush';
      if (root.dataset.bar !== tone) root.dataset.bar = tone;
      mark.style.rotate = (t * .1).toFixed(1) + 'deg';
      past.style.opacity = path(t, [[200, 0], [420, 1], [8220, 1], [8370, 0]]);
      show(past, t > 200 && t < 8370);
    };

    // The bar of clips under the gallery slides by itself while it is on screen, and waits while someone points at it
    // Only the clips that can be seen play, which spares phones a lot of work.
    let rolling = false, slid = 0, last = 0;
    const watched = new Set();
    const watch = (f, yes) => {
      if (watched.has(f) === yes) return;
      const v = f.querySelector('video');
      if (yes) { watched.add(f); v.src ||= v.dataset.reel; v.play().catch(() => {}); } else { watched.delete(f); v.pause(); } // if it may not play, its first picture stays
    };
    const slide = stamp => {
      if (!rolling) return;
      const dt = Math.min(50, stamp - last); last = stamp;
      if (!bar.matches(':hover,:focus-within')) slid += dt * .045;
      const step = films[1].offsetLeft - films[0].offsetLeft, length = step * films.length;
      films.forEach((f, i) => { filmX[i] = (((i + 1) * step - slid) % length + length) % length - step - i * step; const x = filmX[i] + i * step; f.style.transform = `translateX(${filmX[i]}px)`; watch(f, x > -step && x < L.w); });
      requestAnimationFrame(slide);
    };
    function film(on) {
      if (on === rolling) return;
      rolling = on;
      if (!on) films.forEach(f => watch(f, false));
      if (on) { last = performance.now(); requestAnimationFrame(slide); }
    }

    // The pictures further down and the portrait's pieces are made ready while the visitor looks at the hero, one job at a
    // time, so that nothing has to load or be computed in the middle of a scroll
    const idle = job => window.requestIdleCallback ? requestIdleCallback(job, { timeout: 1500 }) : setTimeout(job, 120);
    const prepare = () => {
      if (loading) return;
      loading = true;
      const later = [...$('.done'), one('.lit'), ...tagged, ...pics];
      for (const p of later) p.loading = 'eager';
      posters.forEach((p, i) => { p.src = films[i].querySelector('video').poster; });
      const seen = Promise.allSettled([...later.filter(p => p.offsetWidth), ...posters].map(p => p.decode()));
      art.load(() => seen.then(() => idle(() => {
        measure(); press(); painted = ''; draw(now);
        idle(() => art.warm(L.pins.concat(L.films.map(([, ...rest], i) => [posters[i], ...rest]))));
      })));
    };
    const settle = () => root.classList.contains('intro-on') ? setTimeout(settle, 300) : idle(prepare);
    if (document.readyState === 'complete') settle(); else addEventListener('load', settle);

    // The story eases after the scroll bar instead of snapping to it, in EASE milliseconds. Auto-play is smooth already, so
    // then it is followed closely, with fractions of a pixel.
    const EASE = matchMedia('(pointer: coarse)').matches ? 45 : 85;
    let now = -1, running = false, stamped = 0, top = 0, track = 1, rider = null;
    const goal = () => END * Math.min(1, Math.max(0, ((rider?.y ?? scrollY) - top) / track));
    const tick = stamp => {
      const to = goal(), gap = to - now, dt = Math.min(50, stamp - stamped);
      stamped = stamp;
      now = now < 0 || Math.abs(gap) < .4 ? to : now + gap * (1 - Math.exp(-dt / (rider?.y != null ? 25 : EASE)));
      draw(now);
      running = now !== to;
      if (running) requestAnimationFrame(tick);
    };
    const wake = () => { if (!running && goal() !== now) { running = true; stamped = performance.now() - 8; requestAnimationFrame(tick); } };
    const place = () => { measure(); top = box.getBoundingClientRect().top + scrollY; track = box.offsetHeight - stage.offsetHeight; };
    addEventListener('scroll', wake, { passive: true });
    new ResizeObserver(() => { place(); if (now >= 0) draw(now); wake(); }).observe(stage);
    place();
    now = goal(); draw(now);

    // ---- Auto-play (src/autoplay.js): where it stops
    const shop = document.querySelector('#shop h2');
    // [story time to rest at, seconds to get there]
    const RESTS = [[0, .9], [960, 2.7], [1960, 3.2], [2950, 3.2], [3560, 2.5], [4050, 1.9], [4950, 2.2], [5950, 2], [END, 4.4]];
    const pageY = el => el.getBoundingClientRect().top + scrollY;
    rider = autoplay({ moved: wake, stops: () => { const top = pageY(box); return [...RESTS.map(([t, sec]) => ({ y: top + track * t / END, sec })), { y: pageY(shop) - document.querySelector('header').getBoundingClientRect().bottom - 48, sec: 1.4 }]; } });
    const { jump, lock } = rider;
    // The about words live inside the story, so a link to them goes to that moment of it
    const toAbout = () => { jump(pageY(box) + track); now = goal(); draw(now); };
    const toProcess = () => { jump(pageY(box) + track * 960 / END); now = goal(); draw(now); };
    const landing = () => { if (location.hash === '#about') toAbout(); else if (location.hash === '#process') toProcess(); };
    if (document.readyState === 'complete') landing(); else addEventListener('load', () => requestAnimationFrame(landing));
    addEventListener('hashchange', landing);
    // Links win over a ride. One that points further down this page fades across instead of racing through the story.
    addEventListener('click', ev => {
      const a = ev.target.closest('a');
      if (!a) return;
      rider.stop();
      if (a.pathname !== location.pathname || !a.hash || a.hash === '#main' || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      ev.preventDefault();
      const go = () => { if (a.hash === '#about') toAbout(); else if (a.hash === '#process') toProcess(); else document.querySelector(a.hash)?.scrollIntoView({ behavior: 'instant' }); lock(); };
      document.startViewTransition ? document.startViewTransition(go) : go();
      history.pushState(null, '', a.hash);
    });
  }
}
