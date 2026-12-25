// What lives on every page: petals falling behind the words, different on every visit.
// Visitors who ask for less motion see none.
{
  const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a), pick = list => list[Math.floor(Math.random() * list.length)];
  const story = document.querySelector('#story');

  if (!still) {
    // ---- Falling petals: one shower inside the story (behind its words) and one behind the rest of the page
    const colors = ['#f9cdda,#eeaabf', '#fbdbe4,#f4bccc', '#fff,#f9d5df'];
    const shower = box => { box.innerHTML = Array.from({ length: innerWidth <= 760 ? 7 : 13 }, () => { const s = rand(11, 25), t = rand(9, 19); return `<i style="left:${rand(-2, 100).toFixed(1)}%;width:${s.toFixed(0)}px;height:${(s * 1.3).toFixed(0)}px;--drop:${t.toFixed(1)}s;--wait:${(-rand(0, t)).toFixed(1)}s;--drift:${rand(-14, 14).toFixed(0)}vw;--turn:${rand(300, 900).toFixed(0)}deg;background-image:linear-gradient(150deg,${pick(colors)})"></i>`; }).join(''); };
    const page = document.createElement('div');
    page.className = 'rain page'; page.setAttribute('aria-hidden', 'true');
    document.body.prepend(page);
    shower(page);
    const inner = document.querySelector('.world .rain');
    if (inner) shower(inner);

    // ---- Only the petals that can be seen fall
    let queued = false;
    const turn = () => {
      queued = false;
      if (story) { const { bottom } = story.getBoundingClientRect(); page.hidden = bottom > innerHeight; inner.hidden = bottom < 0; }
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(turn); } }, { passive: true });
    turn();

  }
}
