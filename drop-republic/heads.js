// The people in the dialogs: low-polygon busts drawn live, the way a 1997 cartridge would have.
// Steady corners, tiny textures and the three-point smear. The head moves; the face does not.
// One hidden WebGL canvas draws, the portrait copies the picture out. Without WebGL the still sprites stay up.
const VS = `attribute vec3 p; attribute vec2 t; attribute vec3 n; uniform vec3 rot, trunk, cam; uniform vec4 hinge; uniform vec2 res; uniform float hc, body; varying vec2 uv; varying vec3 lit;
mat3 R(vec3 a) { float cy = cos(a.x), sy = sin(a.x), cx = cos(a.y), sx = sin(a.y), cz = cos(a.z), sz = sin(a.z); return mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx) * mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy); }
void main() {
  float c = cos(hinge.w), s = sin(hinge.w); vec3 v = p - vec3(hinge.xyz); v = vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z) + hinge.xyz;
  vec3 a = mix(trunk, rot, body > .5 ? 0. : smoothstep(-1.85, -1.15, p.y)), o = vec3(0., -1.25, hc), q = R(a) * (v - o) + o, m = R(a) * n;
  lit = vec3(.50, .52, .60) + max(0., dot(m, normalize(vec3(-.55, .55, .62)))) * vec3(.80, .73, .62) + pow(1. - abs(m.z), 2.) * max(0., dot(m, normalize(vec3(.9, .2, -.35)))) * vec3(.25, .5, 1.);
  float w = 1. - (q.z - hc) / 9.; vec2 f = (q.xy - cam.xy) * cam.z / w; f.x *= res.y / res.x; gl_Position = vec4(f * w, (w - 1.) * .9 * w, w); uv = t; }`
const FS = `precision mediump float; uniform sampler2D tx; uniform vec2 ts; varying vec2 uv; varying vec3 lit;
void main() { vec2 u = uv * ts - .5, f = fract(u), i = (floor(u) + .5) / ts, e = 1. / ts; vec4 x = texture2D(tx, i + vec2(e.x, 0.)), y = texture2D(tx, i + vec2(0., e.y)), c;
  if (f.x + f.y < 1.) { vec4 a = texture2D(tx, i); c = a + f.x * (x - a) + f.y * (y - a); } else { vec4 a = texture2D(tx, i + e); c = a + (1. - f.x) * (y - a) + (1. - f.y) * (x - a); }
  gl_FragColor = vec4(c.rgb * lit, 1.); }`
const BUGS = ['vermilion', 'ochre', 'viridian']
// How much of each one to show above the chin. Tall hats may lose their tops: it is the face that matters.
const TOP = { marshal: 1.5, sergeant: 1.42, anchor: 1.2, boffin: 1.12, ballot: 1.3, carthage: 1.18, quiet: 1.36, vermilion: 1.56, ochre: 1.5, viridian: 1.56 }, CHIN = -1.3
const U = {}, A = {}
let gl, cv, models, data
function setup() {
  const pr = gl.createProgram()
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(pr, h) }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('heads: ' + gl.getProgramInfoLog(pr))
  gl.useProgram(pr); for (const n of ['rot', 'trunk', 'cam', 'hinge', 'res', 'hc', 'body', 'tx', 'ts']) U[n] = gl.getUniformLocation(pr, n)
  for (const n of ['p', 't', 'n']) { A[n] = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(A[n]) }
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0)
}
async function texture(u) {
  const i = new Image(); i.src = u; await i.decode(); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i)
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  return { t, w: i.width, h: i.height }
}
const buffer = (kind, a) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, a, gl.STATIC_DRAW); return b }
async function upload() {
  setup(); const out = {}
  await Promise.all(Object.entries(data).map(async ([who, m]) => {
    const T = Object.fromEntries(await Promise.all(Object.entries(m.tex).map(async ([k, u]) => [k, await texture(u)])))
    out[who] = { hc: m.hc, parts: m.parts.map(p => ({ ...p, T: T[p.tex], vb: buffer(gl.ARRAY_BUFFER, new Float32Array(p.v)), ib: buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(p.i)) })) }
  }))
  models = out
}
export async function load(url = new URL('./art/heads.json', import.meta.url)) {
  cv = document.createElement('canvas'); gl = cv.getContext('webgl', { antialias: false, preserveDrawingBuffer: true }); if (!gl) return
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); models = null }); cv.addEventListener('webglcontextrestored', () => upload().catch(() => {}))
  data = await (await fetch(url)).json(); await upload()
}
// pose: { yaw, pitch, roll } of the head and { turn, jaw }; view: { top, foot } in model units, fitted to the canvas less `under` rows at the bottom.
export function paint(ctx, who, pose, view = {}) {
  const m = models?.[who], w = ctx.canvas.width, h = ctx.canvas.height; if (!m) return false
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
  const top = view.top ?? TOP[who], foot = view.foot ?? CHIN, room = h - (view.under || 0), k = Math.min(room / (top - foot), w / (view.wide || 3)), y = (top + foot) / 2 - (h - room) / 2 / k
  gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  gl.uniform3f(U.rot, pose.yaw, pose.pitch || 0, pose.roll || 0); gl.uniform3f(U.trunk, pose.yaw * .3, 0, 0); gl.uniform3f(U.cam, 0, y, 2 * k / h); gl.uniform2f(U.res, w, h); gl.uniform1f(U.hc, m.hc)
  for (const p of m.parts) {
    p.two ? gl.disable(gl.CULL_FACE) : gl.enable(gl.CULL_FACE); gl.bindBuffer(gl.ARRAY_BUFFER, p.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ib)
    gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(A.t, 2, gl.FLOAT, false, 32, 12); gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, 32, 20)
    const q = p.hinge; q ? gl.uniform4f(U.hinge, q[0], q[1], q[2], q[3] * (pose.jaw || 0)) : gl.uniform4f(U.hinge, 0, 0, 0, 0)
    gl.uniform1f(U.body, p.body ? 1 : 0); gl.uniform2f(U.ts, p.T.w, p.T.h); gl.bindTexture(gl.TEXTURE_2D, p.T.t); gl.drawElements(gl.TRIANGLES, p.i.length, gl.UNSIGNED_SHORT, 0)
  }
  ctx.clearRect(0, 0, w, h); ctx.drawImage(cv, 0, 0); return !gl.isContextLost()
}
const sin = Math.sin
function pose(who, t, talk, bad) {
  if (BUGS.includes(who)) { const j = sin(Math.floor(t * 1.7) * 12.9), snap = Math.min(1, (t * 1.7 % 1) * 7); return { yaw: .12 + .16 * sin(t * .8) + .12 * j * snap, pitch: .04 * sin(t * 1.9), roll: .08 * j * snap, jaw: .10 + .16 * Math.max(0, sin(t * 9)) * (sin(t * .9) > -.2) } }
  const e = talk ? 1 : .22
  return { yaw: .24 + .10 * sin(t * .7) + e * .06 * sin(t * 2.3) + (bad ? e * .10 * sin(t * 4.1) : 0), pitch: .02 + e * .07 * sin(t * 5.3) * (.6 + .4 * sin(t * 1.7)), roll: .025 * sin(t * .9) + e * .02 * sin(t * 3.1) }
}
let live = null
// Brings a dialog's portrait to life. `text` sets how long they talk.
export function show(box, text = '') {
  live = null; const who = box?.dataset.face; if (!models?.[who]) return
  const c = document.createElement('canvas'), dpr = window.devicePixelRatio || 1, q = Math.max(1, Math.round(dpr)) / dpr, x = c.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, bug = box.querySelector('.bug'), me = live = {}, from = performance.now()
  let last = 0; c.className = 'px bust'; c.setAttribute('aria-hidden', 'true')
  const frame = ms => {
    if (live !== me || !box.isConnected || last && !c.isConnected) return
    if (box.clientWidth && box.clientHeight && (ms - last > 45 || !last)) {
      const W = Math.ceil(box.clientWidth / q), H = Math.ceil(box.clientHeight / q); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; c.style.width = W * q + 'px'; c.style.height = H * q + 'px' }
      const t = still ? 0 : (ms - from) / 1000 + .4; if (!paint(x, who, pose(who, t, t < 1 + text.length / 24, box.classList.contains('bad')), { under: bug ? bug.offsetHeight / q : 0 })) { if (c.isConnected) c.remove(); box.classList.remove('live3d'); return }
      if (!last) { box.prepend(c); box.classList.add('live3d') } last = ms || 1
    }
    requestAnimationFrame(frame)
  }
  frame(from)
}
