// Live low-poly busts. One hidden WebGL canvas draws them all, small, and each portrait copies its own picture out.
// 'codec' is the PlayStation: whole-pixel vertices, textures that swim, 15-bit colour with a dither.
// 'cartridge' is the other one: steady vertices, tiny textures and the famous three-point smear.
const VS = `attribute vec3 p; attribute vec2 t; attribute vec3 n; uniform vec3 rot, brot; uniform vec4 cam; uniform vec2 res; uniform float hc, body, snap; varying vec2 uv; varying vec3 lit; varying float rim;
mat3 R(vec3 a) { float cy = cos(a.x), sy = sin(a.x), cx = cos(a.y), sx = sin(a.y), cz = cos(a.z), sz = sin(a.z); return mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx) * mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy); }
void main() {
  float k = body > .5 ? 0. : smoothstep(-1.85, -1.15, p.y); vec3 a = mix(brot, rot, k); vec3 o = vec3(0., -1.25, hc); vec3 q = R(a) * (p - o) + o; vec3 m = R(a) * n;
  vec3 L = normalize(vec3(-.55, .55, .62)); float d = max(0., dot(m, L)); lit = vec3(.50, .52, .60) + d * vec3(.80, .73, .62); lit += pow(1. - abs(m.z), 2.) * max(0., dot(m, normalize(vec3(.9, .2, -.35)))) * vec3(.25, .5, 1.0);
  float D = 9.; float w = (D - (q.z - hc)) / D; vec2 s = (q.xy - cam.xy) * cam.z / w; s.x *= res.y / res.x;
  if (snap > .5) { s = floor(s * res * .5 + .5) / (res * .5); gl_Position = vec4(s, (w - 1.) * .9, 1.); } else gl_Position = vec4(s * w, (w - 1.) * .9 * w, w);
  uv = t; }`
const FS = `precision mediump float; uniform sampler2D tx; uniform vec2 ts; uniform float n64, dith; varying vec2 uv; varying vec3 lit; 
float B(vec2 c) { vec2 m = mod(floor(c), 4.); float a = mod(m.x, 2.), b = mod(m.y, 2.), e = floor(m.x / 2.), f = floor(m.y / 2.); float lo = a + b * 2. - 4. * a * b * .0; float q = mod(a + b, 2.) * 2. + b; float r = mod(e + f, 2.) * 2. + f; return (q * 4. + r) / 16. - .47; }
void main() { vec4 c;
  if (n64 > .5) { vec2 u = uv * ts - .5, f = fract(u), i = (floor(u) + .5) / ts, e = 1. / ts; if (f.x + f.y < 1.) { vec4 a = texture2D(tx, i), x = texture2D(tx, i + vec2(e.x, 0.)), y = texture2D(tx, i + vec2(0., e.y)); c = a + f.x * (x - a) + f.y * (y - a); } else { vec4 a = texture2D(tx, i + e), x = texture2D(tx, i + vec2(0., e.y)), y = texture2D(tx, i + vec2(e.x, 0.)); c = a + (1. - f.x) * (x - a) + (1. - f.y) * (y - a); } }
  else c = texture2D(tx, uv);
  vec3 o = c.rgb * lit; if (dith > .5) o = floor(o * 31. + .5 + B(gl_FragCoord.xy)) / 31.; gl_FragColor = vec4(o, 1.); }`
let gl, cv, pr, U = {}, A = {}, ready
const models = {}
async function start(url) {
  cv = document.createElement('canvas'); gl = cv.getContext('webgl', { antialias: false, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: true }); if (!gl) throw new Error('No WebGL here')
  pr = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(pr, h) }
  gl.linkProgram(pr); gl.useProgram(pr); for (const n of ['rot', 'brot', 'cam', 'res', 'hc', 'body', 'snap', 'tx', 'ts', 'n64', 'dith']) U[n] = gl.getUniformLocation(pr, n); for (const n of ['p', 't', 'n']) { A[n] = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(A[n]) }
  const D = await (await fetch(url)).json(), buf = a => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return b }
  const tex = async u => { const i = new Image(); i.src = u; await i.decode(); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); const pot = !(i.width & (i.width - 1)) && !(i.height & (i.height - 1)); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, pot ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return { t, w: i.width, h: i.height } }
  for (const [k, m] of Object.entries(D)) {
    const T = {}; for (const [n, u] of Object.entries(m.tex)) T[n] = typeof u === 'string' ? await tex(u) : Object.fromEntries(await Promise.all(Object.entries(u).map(async ([q, v]) => [q, await tex(v)])))
    models[k] = { hc: m.hc, tris: m.tris, tex: T, parts: m.parts.map(p => { const face = !Array.isArray(p.pos), pick = o => face ? Object.fromEntries(Object.entries(o).map(([q, v]) => [q, buf(v)])) : buf(o), ys = face ? null : p.pos.filter((_, i) => i % 3 === 1); return { tex: p.tex, face, two: p.two, n: (face ? p.pos.rest : p.pos).length / 3, p: pick(p.pos), t: pick(p.uv), nn: pick(p.nrm), body: !face && ys.reduce((a, b) => a + b, 0) / ys.length < -1.5 } }) }
  }
}
export const load = (url = 'lowpoly.json') => ready ||= start(url)
export const count = k => models[k]?.tris
// pose: { yaw, pitch, roll } in radians, mouth 'rest' | 'half' | 'open', shut: eyes closed
export function paint(ctx, name, pose, view = {}) {
  const m = models[name]; if (!m) return; const w = ctx.canvas.width, h = ctx.canvas.height, ps = name.startsWith('codec'); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.cullFace(gl.BACK)
  gl.uniform3f(U.rot, pose.yaw, pose.pitch, pose.roll || 0); gl.uniform3f(U.brot, pose.yaw * .3 + (pose.turn || 0), 0, 0); gl.uniform4f(U.cam, view.x || 0, view.y ?? -.35, view.zoom || .62, 0); gl.uniform2f(U.res, w, h); gl.uniform1f(U.hc, m.hc); gl.uniform1f(U.snap, ps ? 1 : 0); gl.uniform1f(U.n64, ps ? 0 : 1); gl.uniform1f(U.dith, ps ? 1 : 0); gl.uniform1i(U.tx, 0)
  const at = (a, b, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(a, n, gl.FLOAT, false, 0, 0) }
  for (const p of m.parts) {
    const k = pose.mouth || 'rest', T = p.face ? m.tex.skin[k + (pose.shut ? '-shut' : '')] : m.tex[p.tex]; p.two ? gl.disable(gl.CULL_FACE) : gl.enable(gl.CULL_FACE)
    at(A.p, p.face ? p.p[k] : p.p, 3); at(A.t, p.face ? p.t[k] : p.t, 2); at(A.n, p.face ? p.nn[k] : p.nn, 3); gl.uniform1f(U.body, p.body ? 1 : 0); gl.uniform2f(U.ts, T.w, T.h); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.drawArrays(gl.TRIANGLES, 0, p.n)
  }
  ctx.clearRect(0, 0, w, h); ctx.drawImage(cv, 0, 0)
}
