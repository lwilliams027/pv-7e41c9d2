// Auto-play, for the story on the home page and the page "How it's made": one scroll, swipe or arrow key plays on to the next
// stop by itself. Scroll more while it plays and it speeds up, the more the faster: every notch of a wheel and every bit of a
// swipe counts. Keep scrolling and it flows on through the next stops, then eases into one when you stop.
// Below the last stop the page scrolls normally.
// stops(): [{ y: place on the page, sec: seconds to get there }], from the top down. moved(): called after every bit of the way.
const autoplay = ({ stops: measure, moved }) => {
  const root = document.documentElement;
  const CRUISE = 1.25, SPEEDUP = 5, BOOST = 9, BRAKE = 6, RECENT = 450;
  const PUSH = .16, FASTEST = 6; // how much one more notch adds to the speed, and the most it can be multiplied by
  let ride = null;
  let known = null, asOf = -1e9; // measured at most twice a second: measuring in every frame would slow phones down
  const stops = () => {
    if (performance.now() - asOf < 500) return known;
    asOf = performance.now();
    return known = measure().map(s => ({ ...s, y: Math.round(s.y) }));
  };
  const inside = () => scrollY <= stops().at(-1).y + 2;
  const jump = y => scrollTo({ top: y, behavior: 'instant' });
  const next = (y, dir, list) => dir > 0 ? list.find(s => s.y > y + 24) : list.findLast(s => s.y < y - 24);
  const lock = () => root.classList.toggle('playing', Boolean(ride) || inside());

  let seen = -1e9, seenDir = 0;
  // add the stretch from one place to the next stop; going back is a little quicker
  const add = (from, stop, list) => {
    const i = list.indexOf(stop), sec = ride.dir > 0 ? stop.sec : list[i + 1].sec * .75;
    const gap = Math.abs(stop.y - (list[i - ride.dir]?.y ?? from)) || 1;
    ride.parts.push({ from, to: stop.y, t0: ride.total, sec: Math.max(.3, sec * Math.min(1, Math.abs(stop.y - from) / gap)) });
    ride.total += ride.parts.at(-1).sec;
    ride.goal = stop.y;
  };
  const roll = stamp => {
    if (!ride) return;
    const r = ride, dt = Math.min(.05, Math.max(0, stamp - r.last) / 1000);
    r.last = stamp;
    if (r.more >= 2 && performance.now() - seen < RECENT && seenDir === r.dir) {
      for (let i = 0; i < 3 && r.total - r.at < r.speed ** 2 / (2 * BRAKE) + .15; i++) { const list = stops(), s = next(r.goal, r.dir, list); if (!s) break; add(r.goal, s, list); }
    } else if (performance.now() - seen > 250) { r.max = Math.max(CRUISE, r.max - 2.5 * dt); r.more = Math.min(r.more, (r.max / CRUISE - 1) / PUSH); }
    const want = Math.min(r.max, Math.sqrt(2 * BRAKE * Math.max(0, r.total - r.at)));
    r.speed = r.speed < want ? Math.min(want, r.speed + (r.speed < CRUISE ? SPEEDUP : BOOST) * dt) : want;
    r.at = Math.min(r.total, r.at + Math.max(.12, r.speed) * dt);
    const p = r.parts.find(q => r.at <= q.t0 + q.sec) || r.parts.at(-1);
    r.y = p.from + (p.to - p.from) * Math.min(1, (r.at - p.t0) / p.sec);
    jump(r.y); moved();
    if (r.at >= r.total) { ride = null; lock(); } else requestAnimationFrame(roll);
  };
  const push = notches => { ride.more += notches; ride.max = Math.max(ride.max, CRUISE * Math.min(FASTEST, 1 + PUSH * ride.more)); };
  const play = dir => {
    if (ride?.dir === dir) return;
    const list = stops(), going = Boolean(ride);
    let stop = next(scrollY, dir, list);
    if (!stop && dir < 0) return;
    ride = { dir, parts: [], total: 0, at: 0, speed: 0, max: CRUISE, more: 0, last: performance.now() };
    if (stop) add(scrollY, stop, list);
    else { ride.goal = scrollY + innerHeight * .55; ride.total = .8; ride.parts.push({ from: scrollY, to: ride.goal, t0: 0, sec: .8 }); } // past the last stop: hand the page back
    ride.y = scrollY;
    if (!going) requestAnimationFrame(roll);
  };

  // One gesture is one step. Whatever is scrolled while that step plays pushes it on; the fading tail of a trackpad
  // flick must not. notches: how far this bit of scrolling went, 1 being one notch of a mouse wheel.
  let began = 0, peak = 0, latest = -1e9;
  const gesture = (dir, notches, fresh) => {
    const t = performance.now();
    fresh ||= t - latest > 180 || dir !== seenDir;
    latest = t;
    const tail = !fresh && notches < peak * .6;
    if (fresh) { began = t; peak = notches; } else peak = Math.max(peak * .995, notches);
    if (tail) return;
    seen = t; seenDir = dir;
    if (root.classList.contains('intro-on') || !(ride || inside())) return;
    if (ride?.dir === dir) push(Math.min(3, notches));
    else if (fresh || t - began > 700) play(dir);
  };
  addEventListener('wheel', ev => {
    if (ev.ctrlKey || Math.abs(ev.deltaY) <= Math.abs(ev.deltaX)) return;
    const ours = ride || inside();
    if (ours && ev.cancelable) ev.preventDefault();
    gesture(Math.sign(ev.deltaY), Math.abs(ev.deltaY) * (ev.deltaMode ? 33 : 1) / 100, false);
  }, { passive: false });
  let y0 = null, fresh = true, first = false;
  addEventListener('touchstart', ev => { y0 = ev.touches.length === 1 ? ev.touches[0].clientY : null; fresh = true; first = !ride; began = performance.now(); }, { passive: true });
  addEventListener('touchmove', ev => {
    if (y0 === null || ev.touches.length > 1) { y0 = null; return; }
    if ((ride || inside()) && ev.cancelable) ev.preventDefault();
    const dy = y0 - ev.touches[0].clientY;
    if (Math.abs(dy) < (fresh ? 12 : 4)) return;
    y0 = ev.touches[0].clientY;
    // the swipe that starts a step only starts it, unless the finger keeps going
    if (!fresh && first && performance.now() - began < 350) { seen = performance.now(); return; }
    peak = 0;
    gesture(Math.sign(dy), Math.abs(dy) / 130, fresh);
    fresh = false;
  }, { passive: false });
  addEventListener('keydown', ev => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.closest('input,select,textarea,button') || !(ride || inside())) return;
    const dir = ev.key === 'ArrowDown' || ev.key === 'PageDown' || (ev.key === ' ' && !ev.shiftKey) ? 1 : ev.key === 'ArrowUp' || ev.key === 'PageUp' || ev.key === ' ' ? -1 : 0;
    if (!dir) { if (ev.key === 'Home' || ev.key === 'End') ride = null; return; }
    ev.preventDefault();
    if (!root.classList.contains('intro-on')) { seen = performance.now(); seenDir = dir; if (ride?.dir === dir) push(1); else play(dir); }
  });
  // Scrolling up from further down rests at the last stop first, instead of rushing back through the story
  let was = scrollY;
  addEventListener('scroll', () => {
    const end = stops().at(-1).y;
    if (!ride && was > end + 2 && scrollY < end && seenDir < 0 && performance.now() - seen < 2000) jump(end);
    was = scrollY;
    lock();
  }, { passive: true });
  addEventListener('resize', () => { asOf = -1e9; lock(); });
  lock();
  return { get y() { return ride ? ride.y : null; }, jump, lock, stop() { ride = null; seen = -1e9; } };
};
