// The artist's portrait made of tiny photos of the work: small pieces where the picture has detail, larger ones elsewhere.
// Every piece is the photo whose color fits best. The gallery's own pictures ("pins") keep their place in it, and the
// other pieces fade in around them. Seen from far away every piece, pins included, takes on the colors of the portrait.
window.mosaic = (canvas, photo) => {
  const g = canvas.getContext('2d'), sheet = new Image(), ACROSS = 8, SIZE = 160;
  const layer = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return x; };
  const luck = (a, b) => { let n = Math.imul(a + 11, 374761393) + Math.imul(b + 7, 668265263) | 0; n = Math.imul(n ^ n >>> 15, 2246822519); n = Math.imul(n ^ n >>> 13, 3266489917); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  let M = null, colors = null;

  const load = done => {
    photo.loading = 'eager';
    sheet.src = photo.dataset.tiles;
    Promise.all([photo.decode(), sheet.decode()]).then(done, () => {}); // without the pictures the words still show
  };
  const ready = () => photo.naturalWidth && sheet.naturalWidth;

  // rect: where the finished portrait stands; crop: which part of the photo it shows; spot: where in it the gallery ends up;
  // hole: the gallery's own area, which needs no pieces
  const build = ({ w, h, phone, rect, crop, spot, hole }) => {
    const q = Math.min(devicePixelRatio || 1, phone ? 2 : 1.5), unit = phone ? 7 : Math.min(15, Math.max(9, Math.round(rect.h / 70)));
    const cols = Math.ceil(rect.w / unit), rows = Math.ceil(rect.h / unit);
    const small = layer(cols, rows);
    small.drawImage(photo, ...crop, 0, 0, rect.w / unit, rect.h / unit);
    const px = small.getImageData(0, 0, cols, rows).data;
    if (!colors) {
      const c = layer(64, 64); c.drawImage(sheet, 0, 0, 64, 64);
      const d = c.getImageData(0, 0, 64, 64).data;
      colors = Array.from({ length: 64 }, (_, t) => [0, 1, 2].map(k => { let sum = 0; for (let i = 0; i < 64; i++) sum += d[(((t >> 3) * 8 + (i >> 3)) * 64 + (t % 8) * 8 + i % 8) * 4 + k]; return sum / 64; }));
    }
    const cells = [], recent = [];
    const place = (cx, cy, n) => {
      if (cx >= cols || cy >= rows) return;
      const rgb = [0, 0, 0]; let count = 0, low = 255, high = 0;
      for (let j = cy; j < Math.min(rows, cy + n); j++) for (let i = cx; i < Math.min(cols, cx + n); i++) {
        const o = (j * cols + i) * 4, l = px[o] * .3 + px[o + 1] * .6 + px[o + 2] * .1;
        count++; for (let k = 0; k < 3; k++) rgb[k] += px[o + k];
        low = Math.min(low, l); high = Math.max(high, l);
      }
      const x = rect.x + cx * unit, y = rect.y + cy * unit, s = n * unit;
      const over = x + s > rect.x + rect.w + 1 || y + s > rect.y + rect.h + 1;
      if (n > 1 && (high - low > (n === 4 ? 26 : 18) || over || luck(cx, cy) < .12)) {
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) place(cx + i * n / 2, cy + j * n / 2, n / 2);
        return;
      }
      let best = 0, least = Infinity;
      for (let t = 0; t < 64; t++) {
        const score = colors[t].reduce((sum, c, k) => sum + (c - rgb[k] / count) ** 2, 0) + luck(cx * 64 + t, cy) * 1100 + (recent.includes(t) ? 5000 : 0);
        if (score < least) { least = score; best = t; }
      }
      recent.push(best); if (recent.length > 9) recent.shift();
      const touch = x < hole.x + hole.w && y < hole.y + hole.h && x + s > hole.x && y + s > hole.y, inside = touch && x >= hole.x && y >= hole.y && x + s <= hole.x + hole.w && y + s <= hole.y + hole.h;
      cells.push([x, y, s, best, Math.hypot(x + s / 2 - spot[0], (y + s / 2 - spot[1]) * 1.5), touch, inside]);
    };
    for (let j = 0; j < rows; j += 4) for (let i = 0; i < cols; i += 4) place(i, j, 4);
    const piece = (to, [cx, cy, n, t], gap, k = 1) => { const off = n * (1 - k) / 2; to.drawImage(sheet, t % ACROSS * SIZE + 1, (t >> 3) * SIZE + 1, SIZE - 2, SIZE - 2, cx + off, cy + off, n * k + gap, n * k + gap); };
    const whole = layer(rect.w * 2, rect.h * 2); // the finished picture, so that many pieces cost no more than one
    whole.scale(2, 2); whole.translate(-rect.x, -rect.y);
    for (const c of cells) piece(whole, c, .3);
    canvas.width = Math.round(w * q); canvas.height = Math.round(h * q);
    g.imageSmoothingQuality = 'medium';
    M = { w, h, q, rect, crop, hole, cells, piece, whole: whole.canvas, unit, cols, rows, px, matched: null, near: hole.w / 2, far: Math.max(...cells.map(c => c[4])) / .6 };
  };

  const pin = (to, [pic, x, y, pw, ph]) => {
    const iw = pic.videoWidth || pic.naturalWidth, ih = pic.videoHeight || pic.naturalHeight;
    if (!iw) return;
    const cut = Math.max(pw / iw, ph / ih), sw = pw / cut, sh = ph / cut;
    to.drawImage(pic, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, pw, ph);
  };
  // The finished picture once more, pins included, with every small square shifted to the color the portrait has there.
  // The shift runs smoothly from square to square, so the photos keep their detail and no edges show.
  const match = pins => {
    const { rect, unit, cols, rows, px, whole } = M, all = layer(whole.width, whole.height);
    all.drawImage(whole, 0, 0);
    all.save(); all.scale(2, 2); all.translate(-rect.x, -rect.y);
    for (const p of pins) pin(all, p);
    all.restore();
    const W = cols * unit * 2, H = rows * unit * 2, tiny = layer(cols, rows);
    tiny.drawImage(all.canvas, 0, 0, whole.width / unit / 2, whole.height / unit / 2);
    const have = tiny.getImageData(0, 0, cols, rows), less = new ImageData(cols, rows), more = new ImageData(cols, rows);
    for (let i = 0; i < cols * rows * 4; i++) {
      if (i % 4 === 3) { less.data[i] = more.data[i] = 255; continue; }
      const a = have.data[i], b = px[i];
      less.data[i] = b < a ? 255 * b / Math.max(1, a) : 255;
      more.data[i] = Math.max(0, b - a);
    }
    for (const [data, mode] of [[less, 'multiply'], [more, 'lighter']]) {
      tiny.putImageData(data, 0, 0);
      all.globalCompositeOperation = mode;
      all.drawImage(tiny.canvas, 0, 0, W, H);
    }
    M.matched = all.canvas;
  };

  // Point p of the picture lands on point c of the screen, enlarged by zoom. grown 0..1: how far the pieces have filled in;
  // closed 0..1: the gaps between the pins; blend 0..1: the portrait's colors; strength: the photo itself on top.
  const draw = ({ zoom, c, p, strength, grown, closed, blend, pins }) => {
    if (!M) return;
    if (!M.matched) match(pins);
    const { w, h, q, rect } = M, left = p[0] - c[0] / zoom, top = p[1] - c[1] / zoom;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(q * zoom, 0, 0, q * zoom, -q * zoom * left, -q * zoom * top);
    g.save(); g.beginPath(); g.rect(rect.x, rect.y, rect.w, rect.h); g.clip();
    if (blend < 1) {
      if (zoom < 2 && grown >= 1 && closed >= 1) g.drawImage(M.whole, rect.x, rect.y, rect.w, rect.h);
      else {
        const reach = M.near * (M.far / M.near) ** grown, { hole } = M;
        const pieces = list => {
          for (const cell of list) {
            if (cell[0] > left + w / zoom || cell[0] + cell[2] < left || cell[1] > top + h / zoom || cell[1] + cell[2] < top) continue;
            const k = grown >= 1 ? 1 : Math.min(1, (reach - cell[4]) / (reach * .5));
            if (cell[6] || k > 0) { g.globalAlpha = cell[6] ? closed : k * k * (3 - 2 * k) * (cell[5] ? closed : 1); M.piece(g, cell, .6 / zoom); }
          }
        };
        pieces(closed ? M.cells : M.cells.filter(cell => !cell[5]));
        if (closed < 1) { // beside the gallery the pieces are there before the gaps inside it close
          g.globalAlpha = 1;
          g.save(); g.beginPath(); g.rect(rect.x, rect.y, rect.w, rect.h); g.rect(hole.x, hole.y, hole.w, hole.h); g.clip('evenodd');
          const keep = closed; closed = Math.min(1, grown / .3); pieces(M.cells.filter(cell => cell[5] && !cell[6])); closed = keep;
          g.restore();
        }
        g.globalAlpha = 1;
      }
      for (const p of pins) pin(g, p);
    }
    if (blend > 0) { g.globalAlpha = blend; g.drawImage(M.matched, rect.x, rect.y, rect.w, rect.h); g.globalAlpha = 1; }
    if (strength > 0) { g.globalAlpha = strength; g.drawImage(photo, ...M.crop, rect.x, rect.y, rect.w, rect.h); }
    g.restore();
  };
  const warm = pins => { if (M && !M.matched) match(pins); }; // the slow part of the first draw, done early
  return { load, ready, build, draw, warm };
};
