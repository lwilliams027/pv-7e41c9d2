// The sketch's page crumples into a ball and tumbles off the screen. The page is drawn once into a picture, which is put
// on a grid of small triangles (WebGL 2); every corner travels from its place on the flat page to its place on the ball.
// Without WebGL 2 ready() stays false and src/process.js lets the flat page drop instead.
const crumple = canvas => {
  const none = { ready: () => false, build() {}, draw() {} };
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return none;
  const COLS = 46, ROWS = 46;
  let good = false, count = 0, W = 1, H = 1, R = 1, empty = true;

  // Smooth random directions, and sharp folds made of them
  const hash = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  const noise = (x, y, s) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) + (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b;
  };
  const vertex = `#version 300 es
in vec2 flat2; in vec3 ball; in vec2 fold;
uniform vec2 size, middle, place; uniform float k, r, lift, shadow; uniform mat3 turn;
out vec2 uv; out vec3 spot;
void main() {
  uv = flat2;
  float mine = smoothstep(0., 1., clamp(k * 1.45 - fold.y * .45, 0., 1.)); // the edges come in first
  vec3 page = vec3(flat2 * size - middle, 0.);
  page.xy *= 1. - .25 * mine;
  page.z = fold.x * r * .5 * sin(min(1., k * 1.5) * 1.5708);
  vec3 p = turn * mix(page, ball * r, mine);
  spot = p;
  vec2 xy = middle + place + p.xy * (1. + p.z / 2600.) + shadow * lift * vec2(.35, .6);
  gl_Position = vec4(xy / size * vec2(2., -2.) + vec2(-1., 1.), shadow > 0. ? .9 : -p.z / 4000., 1.);
}`;
  const fragment = `#version 300 es
precision highp float;
in vec2 uv; in vec3 spot; uniform sampler2D page; uniform highp float shadow, k; out vec4 color;
void main() {
  if (shadow > 0.) { color = vec4(.10, .02, .04, 1.) * .2 * min(1., k * 3.); return; }
  vec3 n = normalize(cross(dFdx(spot), dFdy(spot))); // one flat shade for every triangle, like stiff paper
  if (n.z < 0.) n = -n;
  vec3 sun = normalize(vec3(-.5, -.62, .75));
  float light = dot(n, sun) - sun.z;
  vec3 c = gl_FrontFacing ? texture(page, uv).rgb : vec3(.965, .915, .87);
  color = vec4(light > 0. ? mix(c, vec3(1., .995, .98), min(1., light * 1.1)) : c * mix(vec3(1.), vec3(.80, .64, .57), min(1., -light * .95)), 1.); // shade is warm, never gray
}`;
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return none;
  gl.useProgram(program);
  const at = Object.fromEntries(['size', 'middle', 'place', 'k', 'r', 'lift', 'shadow', 'turn'].map(n => [n, gl.getUniformLocation(program, n)]));
  const data = [], index = [];
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
    const jog = (s, n, last) => n > 0 && n < last ? hash(i, j, s) * .3 : 0; // uneven triangles look like paper
    const u = (i + jog(1, i, COLS)) / COLS, v = (j + jog(2, j, ROWS)) / ROWS;
    const d = [3, 4, 5].map(s => noise(u * 4.2 + 9, v * 4.2 + 5, s) + .42 * noise(u * 11, v * 11, s + 8));
    const long = Math.hypot(...d) || 1, far = .74 + .4 * Math.abs(noise(u * 13 + 3, v * 13, 21));
    const folds = (1 - Math.abs(noise(u * 3.4 + 2, v * 3.4, 31)) * 2.6) * .5 + (1 - Math.abs(noise(u * 8, v * 8, 37)) * 2.6) * .14 + hash(i, j, 41) * .035;
    data.push(u, v, ...d.map(q => q / long * far), folds, 1 - Math.min(1, Math.hypot(u - .5, v - .5) / .7));
  }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const a = j * (COLS + 1) + i, b = a + 1, c = a + COLS + 1, d = c + 1; index.push(...((i + j) % 2 ? [a, c, b, b, c, d] : [a, c, d, a, d, b])); }
  count = index.length;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  let from = 0;
  for (const [name, n] of [['flat2', 2], ['ball', 3], ['fold', 2]]) { const l = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 28, from); from += n * 4; }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.clearColor(0, 0, 0, 0); gl.depthFunc(gl.LESS); gl.enable(gl.DEPTH_TEST);
  canvas.addEventListener('webglcontextlost', () => { good = false; });

  return {
    ready: () => good,
    // paint(context) draws the page, in screen pixels
    build(w, h, paint) {
      const sharp = Math.min(devicePixelRatio || 1, 2, 2600 / Math.max(w, h)), sheet = document.createElement('canvas');
      W = w; H = h; R = Math.min(w * .3, h * .23);
      canvas.width = sheet.width = Math.round(w * sharp); canvas.height = sheet.height = Math.round(h * sharp);
      const c = sheet.getContext('2d');
      c.scale(sharp, sharp); paint(c);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      gl.viewport(0, 0, canvas.width, canvas.height);
      good = !gl.isContextLost(); empty = true;
    },
    // k: 0 flat page, 1 ball, null nothing. mx, my: where it gathers. x, y: how far it has moved. a, b: how far it has turned
    draw(k, mx, my, x, y, a, b) {
      if (k === null && empty) return;
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      empty = k === null;
      if (empty) return;
      const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
      gl.uniform2f(at.size, W, H); gl.uniform2f(at.middle, mx, my); gl.uniform2f(at.place, x, y);
      gl.uniform1f(at.k, k); gl.uniform1f(at.r, R); gl.uniform1f(at.lift, R * .3 * Math.min(1, k * 2));
      gl.uniformMatrix3fv(at.turn, false, [cb, sa * sb, -ca * sb, 0, ca, sa, sb, -sa * cb, ca * cb]);
      for (const s of k > 0 ? [1, 0] : [0]) { gl.uniform1f(at.shadow, s); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0); }
    },
  };
};
