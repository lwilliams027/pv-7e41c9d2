// The page "How it's made": a pencil drawing becomes flat petals, the petals get their color, curl in the heat, whirl
// together into a flower and start to glow. Scrolling sets the time t, one unit for each step; src/bloom.js draws it.
{
  const box = document.querySelector('#grow'), root = document.documentElement;
  const RINGS = [5, 8, 12, 15, 18], PETALS = 58, THREADS = 54, view = box && !matchMedia('(prefers-reduced-motion: reduce)').matches && bloom(box.querySelector('canvas'), PETALS + THREADS);
  if (view) {
    const LAST = 5, SCREENS = .95; // the last step, and screens of scrolling for each step
    box.classList.add('live'); box.style.height = `calc(100lvh * ${LAST * SCREENS + 1})`;
    const scene = box.querySelector('.scene'), lines = [...box.querySelectorAll('.lines>li')];
    const clamp = x => Math.min(1, Math.max(0, x)), ease = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
    const spring = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; // a little too far, then back
    const blend = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
    let seed = 7; const rand = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); }; // the same flower on every visit

    // turns, as quaternions
    const turn = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
    const times = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g];
    const between = (a, b, k) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((x, i) => mix(x, b[i] * s, k)), l = Math.hypot(...q); return q.map(x => x / l); };

    // f: 0 at the heart of the flower, 1 at its rim
    const petals = Array.from({ length: PETALS }, (_, i) => {
      const f = i / (PETALS - 1), long = mix(.50, 1.2, f ** .8) * rand(.94, 1.06);
      return { f, around: i * 2.39996 + rand(-.12, .12), open: mix(.42, 1.44, f ** .8) + rand(-.06, .06), bend: mix(-.55, .12, f) + rand(-.1, .1), long, wide: long * mix(.50, .52, f) * rand(.93, 1.07),
        cup: mix(1.15, .62, f), ruffle: mix(1.1, 1.5, f) * rand(.8, 1.2), seed: rand(0, 40), root: mix(.05, .17, f), low: -.2 * f, spin: rand(-.5, .5), tip: [rand(-.75, .75), rand(-.8, .8)], drift: rand(0, 6.28) };
    });
    const threads = Array.from({ length: THREADS }, (_, i) => { const f = Math.sqrt((i + .5) / THREADS); return { f, around: i * 2.39996, open: f * .62 + rand(-.07, .07), bend: rand(-.1, .5), long: rand(.36, .46), seed: rand(0, 40) }; });

    // Where things lie, for the size of the screen: the petals in rings on the paper, like a flower taken apart, and the flower
    let detail = 1, slow = 0, W = 1, H = 1, phone = false, spots = [], S = {};
    const measure = () => {
      const w = scene.clientWidth, h = scene.clientHeight;
      phone = w < 761 || w < h;
      [W, H] = view.size(w, h, Math.min(devicePixelRatio || 1, phone ? 1.75 : 2) * detail);
      const mid = phone ? [0, H * .13] : [W * .19, -.13], far = Math.min(H * (phone ? .3 : .4), W * (phone ? .49 : .3));
      let n = 0;
      spots = RINGS.flatMap((many, r) => Array.from({ length: many }, (_, k) => {
        const a = (k + (r % 2) * .5) / many * Math.PI * 2 + rand(-.03, .03), step = far / (RINGS.length + .28);
        return { a, r: step * (r + .28 + .42), way: r % 2 ? 1 : -1, ring: r / (RINGS.length - 1), around: k / many, size: step * mix(1., 1.12, r / 4) * rand(.96, 1.04), n: n++ };
      }));
      S = { size: phone ? Math.min(.62, W * .315) : Math.min(.86, W * .16), mid: phone ? [0, H * .115, 1.1] : [W * .165, -.06, 1.25], ring: mid, far, page: [...mid, far * (phone ? .96 : 1)], reach: Math.max(W, H) * .62 };
    };

    // what the hand does: the flower follows the pointer a little and can be turned; loose petals shy away from it
    const hand = { x: 0, y: 0, tx: 0, ty: 0, near: null, spin: 0, speed: 0, held: null };
    scene.addEventListener('pointermove', ev => {
      const r = scene.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * 2 - 1, y = 1 - (ev.clientY - r.top) / r.height * 2;
      if (ev.pointerType === 'mouse') { hand.tx = x; hand.ty = y; }
      hand.near = [x * W / 2, y * H / 2];
      if (hand.held !== null) { hand.speed = (ev.clientX - hand.held) * .0075; hand.spin += hand.speed; hand.held = ev.clientX; }
    });
    scene.addEventListener('pointerdown', ev => { if (!ev.target.closest('a')) { hand.held = ev.clientX; scene.classList.add('held'); } });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { hand.held = null; scene.classList.remove('held'); });
    scene.addEventListener('pointerleave', () => { hand.near = null; hand.tx = hand.ty = 0; });

    const put = (n, q, size, x, y, z, rest) => {
      const [a, b, c, d] = q, o = n * view.EACH, D = view.data;
      D[o] = (1 - 2 * (b * b + c * c)) * size; D[o + 1] = 2 * (a * b - c * d) * size; D[o + 2] = 2 * (a * c + b * d) * size; D[o + 3] = x;
      D[o + 4] = 2 * (a * b + c * d) * size; D[o + 5] = (1 - 2 * (a * a + c * c)) * size; D[o + 6] = 2 * (b * c - a * d) * size; D[o + 7] = y;
      D[o + 8] = 2 * (a * c - b * d) * size; D[o + 9] = 2 * (b * c + a * d) * size; D[o + 10] = (1 - 2 * (a * a + b * b)) * size; D[o + 11] = z;
      D.set(rest, o + 12);
    };
    const CREAM = [250, 241, 232], BLUSH = [253, 230, 237], WINE = [30, 5, 12];
    let turned = 0, drew = 0;

    const draw = (t, clock, dt) => {
      hand.x += (hand.tx - hand.x) * Math.min(1, dt * 4); hand.y += (hand.ty - hand.y) * Math.min(1, dt * 4);
      if (hand.held === null) { hand.spin += hand.speed; hand.speed *= Math.exp(-dt * 3); }
      turned += dt * .16; drew = Math.min(1, drew + dt / 1.9);
      const night = ease(4.2, 4.75, t), glow = ease(4.3, 4.95, t) * (1 + .05 * Math.sin(clock * 1.7) + .03 * Math.sin(clock * 4.1));
      const opened = mix(.58, 1, spring(clamp((t - 3.62) / .4))) + .05 * night, size = S.size * mix(1, 1.1, ease(3.9, 5, t)), [cx, cy, cz] = S.mid;
      const lean = times(turn(0, 1, 0, hand.x * .28), times(turn(1, 0, 0, mix(1.02, .86, ease(4, 5, t)) - hand.y * .18), turn(0, 1, 0, turned + hand.spin + (1 - ease(3, 4, t)) * 2.4)));
      const place = ([x, y, z]) => { // a point of the flower, turned like the flower
        const [a, b, c, d] = lean, ix = d * x + b * z - c * y, iy = d * y + c * x - a * z, iz = d * z + a * y - b * x, iw = -a * x - b * y - c * z;
        return [ix * d - iw * a - iy * c + iz * b, iy * d - iw * b - iz * a + ix * c, iz * d - iw * c - ix * b + iy * a];
      };
      const bob = Math.sin(clock * .8) * .025;
      let n = 0;
      const wheel = clock * .035 * ease(.9, 1.3, t) + ease(1, 3, t) * .5; // the rings turn slowly against each other
      petals.forEach((p, k) => {
        const s = spots[k], wave = s.ring * .8 + s.around * .2, where = s.a + wheel * s.way;
        s.x = S.ring[0] + Math.sin(where) * s.r; s.y = S.ring[1] + Math.cos(where) * s.r;
        const line = ease(.12 + wave * .32, .3 + wave * .32, t);
        if (!line) return;
        const cut = clamp((t - .5 - wave * .3) / .2), up = spring(cut), dye = ease(1.12 + wave * .5, 1.45 + wave * .5, t), warm = ease(2.16 + s.ring * .5, 2.42 + s.ring * .5, t), go = ease(3.02 + p.f * .42, 3.5 + p.f * .42, t);
        const curl = spring(warm), loose = up * (1 - go);
        // loose on the paper: a little above it, turned by chance, rising as the color and the heat reach it
        let shy = 0;
        if (hand.near) shy = Math.exp(-((s.x - hand.near[0]) ** 2 + (s.y - hand.near[1]) ** 2) * 5) * loose;
        const hop = Math.sin(Math.PI * dye) * .12, z0 = .003 + up * .07 + hop + warm * .34 + shy * .25 + Math.sin(clock * 1.1 + p.drift) * .022 * loose * (1 + warm);
        let q = turn(0, 0, 1, -where + p.spin * .22 * up + Math.sin(clock * .7 + p.drift) * .05 * loose + Math.sin(Math.PI * dye) * .2);
        q = times(times(turn(1, 0, 0, p.tip[0] * warm - .1 * warm + shy * .5 + Math.sin(clock * .9 + p.drift) * .1 * warm * loose), turn(0, 1, 0, p.tip[1] * warm + Math.sin(clock * .6 + p.drift * 2) * .16 * warm * loose)), q);
        const small = s.size / p.long * mix(.94, 1, up), half = .5 * s.size; // s.x, s.y is the middle of the petal
        const x0 = s.x - Math.sin(where) * half, y0 = s.y - Math.cos(where) * half;
        // on its way: in a spiral toward the flower, inner petals first
        const home = place([Math.sin(p.around) * p.root, p.low, Math.cos(p.around) * p.root]), a = go * 2.7, dx = (x0 - cx) * (1 - go), dy = (y0 - cy) * (1 - go), swell = Math.sin(Math.PI * go);
        const x = cx + dx * Math.cos(a) - dy * Math.sin(a) + home[0] * size * go, y = cy + dx * Math.sin(a) + dy * Math.cos(a) + (home[1] * size + bob) * go, z = mix(z0, cz + home[2] * size, go) + swell * (.35 + .5 * (1 - p.f));
        const set = times(lean, turn(0, 1, 0, p.around)), full = between(q, set, go), tumble = swell * 1.6;
        put(n++, tumble ? times(full, turn(0, 1, 0, tumble * Math.sign(p.tip[1]))) : full, mix(small, size, go) * (1 - .12 * swell), x, y, z,
          [mix(0, p.open * opened, go), mix(curl * (.55 + Math.abs(p.bend)), p.bend, go), p.long, p.wide * mix(.86, 1, go), mix(curl * .75, p.cup, go), mix(curl * .9, p.ruffle, go), p.seed, 0, dye, line, p.f, Math.min(1, cut * 1.6) + go]);
      });
      const gold = ease(3.0, 3.3, t);
      if (gold) for (const p of threads) {
        const home = place([Math.sin(p.around) * p.f * .05, .03, Math.cos(p.around) * p.f * .05]);
        put(n++, times(lean, turn(0, 1, 0, p.around)), size * spring(gold), cx + home[0] * size, cy + home[1] * size + bob, cz + home[2] * size, [p.open * mix(.7, 1, opened), p.bend, p.long, .016, .5, 0, p.seed, 1, 1, 0, p.f, 1.2]);
      }
      const heart = place([0, .16, 0]), sweep = clamp((t - 2.08) / .84);
      view.draw(n, {
        paper: blend(blend(CREAM, BLUSH, ease(1.1, 1.9, t)), WINE, night), night, glow, heart: [cx + heart[0] * size, cy + heart[1] * size + bob, cz + heart[2] * size],
        ring: S.ring, heat: [mix(-.2, S.far * 1.25, sweep), Math.sin(Math.PI * sweep) ** .5 || 0], soft: mix(.0025, .03, ease(2.2, 3.6, t)), fall: mix(1, .5, ease(2.6, 3.8, t)), grain: 1 - ease(1.1, 1.9, t),
        page: [...S.page, 0], drawn: [drew, ease(.04, .5, t)], reach: S.reach,
      });
    };

    // Words, and the header's colors
    let shown = -1;
    const words = t => {
      const at = Math.min(LAST, Math.floor(t + .72));
      if (at !== shown) lines.forEach((li, i) => { li.classList.toggle('on', i === at); li.classList.toggle('gone', i < at); li.inert = i !== at; });
      shown = at;
      const over = box.getBoundingClientRect().bottom > 90, bar = !over ? '' : t > 4.5 ? 'wine' : t < 1.5 ? 'paper' : '';
      if (root.dataset.bar !== bar) root.dataset.bar = bar;
      box.classList.toggle('lit', t > 4.5);
    };

    // The time follows the scroll bar softly; the picture itself never stands still while it can be seen
    const EASE = matchMedia('(pointer: coarse)').matches ? 45 : 85;
    let now = -1, top = 0, track = 1, last = 0, clock = 0, rider = null, running = false, seen = true;
    const goal = () => LAST * clamp(((rider?.y ?? scrollY) - top) / track);
    const frame = stamp => {
      if (!seen || document.hidden || view.lost()) { running = false; return; }
      const dt = Math.min(50, Math.max(0, stamp - last)), to = goal(); last = stamp; clock += dt / 1000;
      now = now < 0 || Math.abs(to - now) < .0004 ? to : now + (to - now) * (1 - Math.exp(-dt / (rider?.y != null ? 25 : EASE)));
      draw(now, clock, dt / 1000); words(now);
      // a device that cannot keep up gets a picture with fewer dots
      slow = clock < 1 ? 0 : slow * .97 + (dt > 26 ? .03 : 0);
      if (slow > .6 && detail > .5) { detail *= .75; slow = 0; seed = 99; measure(); }
      requestAnimationFrame(frame);
    };
    const wake = () => { if (!running && seen) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
    const pageY = el => el.getBoundingClientRect().top + scrollY;
    new ResizeObserver(() => { seed = 99; measure(); top = pageY(box); track = box.offsetHeight - scene.offsetHeight; if (now >= 0) draw(now, clock, 0); }).observe(scene);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; words(Math.max(0, now)); wake(); }).observe(scene);
    document.addEventListener('visibilitychange', wake);
    box.querySelector('canvas').addEventListener('webglcontextlost', () => { box.classList.remove('live', 'lit'); box.style.height = ''; lines.forEach(li => { li.inert = false; }); rider?.stop(); });
    const img = new Image(); img.onload = () => { view.picture(img); drew = 0; }; img.src = '../media/img/sketch.webp';

    // One scroll plays one step, like on the home page
    const ways = document.querySelector('#ways');
    rider = autoplay({ moved() {}, stops: () => [...[.9, 2.6, 2.3, 2.6, 3.4, 2.6].map((sec, t) => ({ y: pageY(box) + track * t / LAST, sec })), { y: pageY(ways) - document.querySelector('header').getBoundingClientRect().bottom + 1, sec: 1.4 }] });
    addEventListener('click', ev => {
      const a = ev.target.closest('a');
      if (!a) return;
      rider.stop();
      if (a.hash === '#ways' && a.pathname === location.pathname) { ev.preventDefault(); const go = () => { rider.jump(pageY(ways) - 75); rider.lock(); }; document.startViewTransition ? document.startViewTransition(go) : go(); }
    });
  }
}
