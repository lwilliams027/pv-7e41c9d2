// The 3D flower of the page "How it's made", without any library (WebGL 2). Every petal is the same small grid; the numbers
// of each petal (where it is, how it is turned, how far it is bent and colored) bend that grid into its shape.
// src/making.js decides the numbers. Without WebGL 2 bloom() returns null and the page shows pictures instead.
const bloom = (canvas, most) => {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const GRID = Math.min(screen.width, screen.height) < 700 ? 17 : 26, EACH = 24, FAR = 6, VIEW = .6306; // FAR: from the eye to the paper. VIEW: tangent of the whole view's half, doubled
  const shape = `
in vec2 grid; in vec4 row0, row1, row2, bend, form, look;
uniform mat3 sun; uniform float reach;
// bend: opening angle, bending along the petal, length, width. form: cupping, ruffles, seed, 1 for the golden threads
vec3 petal(float u, float v) {
  float thread = form.w, seed = form.z;
  v = v * (1.5 - .5 * v); // more corners near the rim, where it is round
  float low = smoothstep(0., .62, v), high = max(0., v - .62) / .38;
  float w = mix(mix(.15, 1., low * (1.25 - .25 * low)) * max(.05, pow(1. - pow(high, 2.5), .5)), .3 + .9 * smoothstep(.8, .88, v) * (1. - smoothstep(.95, 1., v)), thread);
  float side = u * w, s = v + v * v * v * (1. - thread) * (.020 * sin(side * 5. + seed) + .009 * sin(side * 13. + seed * 2.3) - .045 * exp(-side * side * 40.));
  float b = abs(bend.y) < .002 ? .002 : bend.y, a = bend.x + b * s, cup = max(.01, form.x);
  float along = bend.z * (sin(a) - sin(bend.x)) / b, out1 = bend.z * (cos(bend.x) - cos(a)) / b;
  float x = sin(side * cup) / cup * bend.w, in1 = (1. - cos(side * cup)) / cup * bend.w;
  in1 += form.y * bend.z * v * v * (.075 * sin(side * 3.8 + seed) + .030 * sin(side * 9. + seed * 1.7) * v);
  return vec3(x, along + in1 * sin(a), out1 - in1 * cos(a));
}
vec3 world(vec3 p) { vec4 q = vec4(p, 1.); return vec3(dot(row0, q), dot(row1, q), dot(row2, q)); }`;
  const eye = `
uniform vec2 lens; // how the view is stretched to the screen
vec4 see(vec3 p) { float d = ${FAR}. - p.z; return vec4(p.xy * lens, d * 1.0202 - .202, d); }`;
  const light = `
uniform highp sampler2DShadow dark; uniform mat3 sun; uniform float reach, soft, night, glow; uniform vec3 heart;
float lit(vec3 p, float bias) {
  vec3 q = sun * p / reach * .5 + .5; float s = 0.;
  float turn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283;
  for (int i = 0; i < TAPS; i++) { float r = sqrt((float(i) + .5) / float(TAPS)) * soft, a = float(i) * 2.39996 + turn; s += texture(dark, vec3(q.xy + r * vec2(cos(a), sin(a)), q.z - bias)); }
  return s / float(TAPS);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 out8(vec3 c) { return pow(max(c, 0.), vec3(1. / 2.2)) + (hash(gl_FragCoord.xy) - .5) / 200.; }`;
  const small = Math.min(screen.width, screen.height) < 700, head = `#version 300 es\nprecision highp float;\n#define TAPS ${small ? 7 : 14}\n`;

  const petals = [head + shape + eye + `
out vec3 at, facing; out vec2 uv; out vec4 how; out float gold, kind;
void main() {
  float u = grid.x, v = grid.y, e = .02;
  vec3 p = petal(u, v), du = petal(u + e, v) - petal(u - e, v), dv = petal(u, min(.985, v + e)) - petal(u, max(0., min(.985, v) - e));
  mat3 m = transpose(mat3(row0.xyz, row1.xyz, row2.xyz));
  at = world(p); facing = m * cross(du, dv); uv = grid; how = look; gold = form.w; kind = form.z;
  gl_Position = see(at);
}`, head + light + `
in vec3 at, facing; in vec2 uv; in vec4 how; in float gold, kind; // how: color, pencil line, place from heart to rim, lifted off the paper
uniform vec3 paper; uniform vec2 heat, round_;
out vec4 color;
void main() {
  vec3 view = normalize(vec3(0., 0., ${FAR}.) - at), n = normalize(facing), l = sun[0] * 0. + normalize(vec3(sun[0].z, sun[1].z, sun[2].z)) * -1.;
  if (dot(n, view) < 0.) n = -n;
  float u = uv.x, v = uv.y;
  // pigment: deep at the heart of the petal, pale at the rim, with fine streaks; it spreads from the base up
  float streak = noise(vec2(u * 26. + kind * 7., v * 2.2)) * .6 + noise(vec2(u * 60. + kind * 3., v * 4.)) * .4, wash = how.x * 1.5 - .25;
  vec3 deep = mix(lin(vec3(.86, .22, .48)), lin(vec3(.60, .07, .33)), how.z), mid = mix(lin(vec3(.97, .60, .74)), lin(vec3(.86, .26, .52)), how.z), rim = mix(lin(vec3(1., .90, .93)), lin(vec3(.97, .66, .79)), how.z);
  float g = clamp(v + (streak - .5) * .38, 0., 1.);
  vec3 pink = mix(mix(deep, mid, smoothstep(.12, .62, g)), rim, smoothstep(.62, 1.02, g + .12 * u * u));
  vec3 white = lin(vec3(1., .985, .96)), skin = mix(white, pink, smoothstep(-.12, .12, wash + (streak - .5) * .3 - v * .98));
  skin = mix(skin, mix(lin(vec3(.80, .46, .08)), lin(vec3(1., .80, .25)), smoothstep(.6, .9, v)), gold);
  float sunlit = lit(at + n * .012, .0016), d = dot(n, l), front = max(d, 0.), through = max(-d, 0.);
  float nest = mix(1., mix(.50, 1., smoothstep(0., .6, v)), smoothstep(.1, 1., how.w - 1.)); // deep inside the flower it is darker
  // light that bounced between petals takes their color, so shade is a deeper pink, never gray
  vec3 shade = skin * mix(pow(skin, vec3(.55)) * 1.04, vec3(1.), gold);
  float open = front * sunlit;
  vec3 day = mix(shade, skin, .35 + .65 * open) * (nest * (.62 + .12 * n.y) * mix(vec3(1.), vec3(1.06, .74, .86), how.x * (1. - gold)) + open * .66 * vec3(1., .97, .92)) + skin * through * .55 * mix(.45, 1., sunlit) * vec3(1., .66, .76);
  day += pow(max(dot(reflect(-l, n), view), 0.), 18.) * sunlit * .05;
  // the lamp in the heart: it shines through the petals, strongest near the base
  float far = distance(at, heart), near = exp(-far * 2.5);
  vec3 lamp = (skin * .75 + .12) * mix(vec3(1., .40, .20), vec3(1., .76, .40), near) * (near * 5.6 + exp(-far * 5.5) * 9.) * (.45 + .55 * (1. - abs(dot(n, view))));
  vec3 c = day * mix(vec3(1.), vec3(.075, .06, .10), night) + lamp * glow;
  float warm = exp(-pow((distance(at.xy, round_.xy) - heat.x) * 3.2, 2.)) * heat.y;
  c = mix(c, c * vec3(1.25, .98, .74) + vec3(.20, .07, .0) * .6, warm);
  float most = max(c.r, max(c.g, c.b)); if (most > .9) c *= (.9 + (most - .9) / (1. + (most - .9) * 2.5)) / most; // very bright parts keep their color
  // still part of the paper: only its pencil line shows
  float flatp = clamp(how.w, 0., 1.), edge = min(min(1. - abs(u), 1. - v), v * 1.4), wide = fwidth(edge) * 1.5, line = 1. - smoothstep(wide * .5, wide * 1.2, edge);
  c = mix(paper, c, flatp);
  c = mix(c, lin(vec3(.45, .06, .13)), line * how.y * (.55 + .45 * noise(uv * 34. + kind)) * (1. - .75 * flatp));
  color = vec4(out8(c), 1.);
}`];

  const shadow = [head + shape + `void main() { vec3 q = sun * world(petal(grid.x, grid.y)) / reach; gl_Position = vec4(q, 1.); }`, head + 'void main() {}'];

  const room = [head + `uniform vec2 lens; out vec3 at; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); at = vec3(p / lens * ${FAR}., 0.); gl_Position = vec4(p, .9999, 1.); }`,
    head.replace(/TAPS \d+/, `TAPS ${small ? 12 : 30}`) + light + `
in vec3 at; uniform vec3 paper; uniform vec2 heat, round_; uniform sampler2D sketch; uniform vec4 page; uniform vec2 drawn; uniform float grain, fall;
out vec4 color;
void main() {
  vec3 c = paper * (1. + grain * (noise(at.xy * 90.) * .6 + noise(at.xy * 34.) * .4 - .5) * .05);
  vec2 q = (at.xy - page.xy) / page.z * .5 + .5;
  // the pencil drawing: it appears along a slanted stroke and is rubbed out again
  if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. && drawn.x > 0. && drawn.y < 1.) {
    float stroke = (q.x * .75 + (1. - q.y) * .65) / 1.4 + (noise(q * 9.) - .5) * .12;
    float a = texture(sketch, vec2(q.x, 1. - q.y)).a * smoothstep(stroke - .04, stroke + .04, drawn.x * 1.2 - .1) * (1. - smoothstep(0., .25, drawn.y * 1.3 - noise(q * 14.) * .9));
    c = mix(c, lin(vec3(.40, .07, .14)), a * .9);
  }
  c = mix(c, c * vec3(.52, .40, .45), (1. - lit(at, .0008)) * fall * (1. - night));
  float far = distance(at.xy, heart.xy * ${FAR}. / (${FAR}. - heart.z));
  c += glow * (vec3(.60, .11, .10) * exp(-far * far * .55) * .42 + vec3(.5, .07, .10) * exp(-far * .9) * .16);
  c += vec3(.30, .11, .0) * .55 * exp(-pow((distance(at.xy, round_.xy) - heat.x) * 2.6, 2.)) * heat.y;
  color = vec4(out8(c), 1.);
}`];

  const program = ([vs, fs]) => {
    const p = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); p.log = (p.log || '') + (gl.getShaderInfoLog(s) || ''); }
    ['grid', 'row0', 'row1', 'row2', 'bend', 'form', 'look'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(p.log || gl.getProgramInfoLog(p)); return null; }
    const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
    return { p, at };
  };
  const P = program(petals), S = program(shadow), B = program(room);
  if (!P || !S || !B) return null;

  // one petal's grid, and room for the numbers of all petals
  const dots = [], tris = [];
  for (let y = 0; y <= GRID; y++) for (let x = 0; x <= GRID; x++) dots.push(x / GRID * 2 - 1, y / GRID);
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) { const a = y * (GRID + 1) + x, b = a + GRID + 1; tris.push(a, a + 1, b, b, a + 1, b + 1); }
  const data = new Float32Array(most * EACH), all = gl.createVertexArray(), none = gl.createVertexArray(), numbers = gl.createBuffer();
  gl.bindVertexArray(all);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dots), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tris), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, numbers); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, EACH * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
  gl.bindVertexArray(null);

  const SIZE = small ? 1024 : 2048, map = gl.createTexture(), off = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SIZE, SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, off); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const sketch = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, sketch); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

  // the light comes from the top left, in front of the paper
  const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const to = unit([-.42, .62, .95]), right = unit(cross([0, 1, 0], to)), above = cross(to, right);
  const sun = new Float32Array([right[0], above[0], -to[0], right[1], above[1], -to[1], right[2], above[2], -to[2]]), lens = [1, 1];

  return {
    data, EACH, FAR, lost: () => gl.isContextLost(),
    // the size of the paper in the flower's own measure
    size(w, h, dpr) {
      const W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      lens[1] = 2 / VIEW; lens[0] = lens[1] * h / w;
      return [2 * FAR / lens[0], 2 * FAR / lens[1]];
    },
    picture(img) {
      gl.bindTexture(gl.TEXTURE_2D, sketch); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    },
    draw(count, s) {
      const reach = s.reach, paper = s.paper.map(c => (c / 255) ** 2.2);
      gl.bindBuffer(gl.ARRAY_BUFFER, numbers); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * EACH);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      const petalsNow = () => { gl.bindVertexArray(all); gl.drawElementsInstanced(gl.TRIANGLES, tris.length, gl.UNSIGNED_SHORT, 0, count); };
      gl.bindFramebuffer(gl.FRAMEBUFFER, off); gl.viewport(0, 0, SIZE, SIZE); gl.clear(gl.DEPTH_BUFFER_BIT);
      if (count && s.night < 1) { gl.useProgram(S.p); gl.uniformMatrix3fv(S.at.sun, false, sun); gl.uniform1f(S.at.reach, reach); petalsNow(); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, map); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sketch); gl.activeTexture(gl.TEXTURE0);
      for (const { p, at } of [B, P]) {
        gl.useProgram(p);
        gl.uniform2fv(at.lens, lens); gl.uniformMatrix3fv(at.sun, false, sun); gl.uniform1f(at.reach, reach); gl.uniform1i(at.dark, 0);
        gl.uniform1f(at.soft, p === P.p ? .0035 : s.soft); gl.uniform1f(at.night, s.night); gl.uniform1f(at.glow, s.glow); gl.uniform3fv(at.heart, s.heart); gl.uniform3fv(at.paper, paper); gl.uniform2fv(at.heat, s.heat); gl.uniform2fv(at.round_, s.ring);
        if (p === B.p) {
          gl.uniform1i(at.sketch, 1); gl.uniform4fv(at.page, s.page); gl.uniform2fv(at.drawn, s.drawn); gl.uniform1f(at.grain, s.grain); gl.uniform1f(at.fall, s.fall);
          gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else if (count) petalsNow();
      }
      gl.bindVertexArray(null);
    },
  };
};
