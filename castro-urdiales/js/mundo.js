// La villa real: volúmenes del Catastro, terreno del IGN, costa de OpenStreetMap.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { U, std, GLSL } from './comun.js';

// Coordenadas locales: x = este, y = altura, z = -norte (m). Origen UTM30 (482616, 4803559).
const azar = s => { let a = s * 7919 + 13; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
const b64 = (s, A) => new A(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
const col = h => new THREE.Color(h);

class Malla {                       // acumulador de triángulos con atributos propios
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.s = []; this.id = []; }
  tri(a, b, c, k, fa, fb, fc, s, id) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
    this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.n.push(...n); this.c.push(k.r, k.g, k.b); this.s.push(...s); }
    this.f.push(...fa, ...fb, ...fc); this.id.push(id);
  }
  geo() {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('color', F(this.c, 3));
    g.setAttribute('aF', F(this.f, 4)); g.setAttribute('aS', F(this.s, 3)); g.userData.id = this.id; return g;
  }
}
const recorta = (q, s) => {         // mitad del polígono a un lado de la cumbrera (v>=0 o v<=0)
  const o = []; for (let i = 0; i < q.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length], da = a[2] * s, db = b[2] * s;
    if (da >= 0) o.push(a); if (da * db < 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0]); }
  } return o;
};
const FACH = ['#e9e2d2', '#f0ead9', '#dcc9a3', '#e3b98a', '#d99a78', '#c9d3cf', '#e8d9b0', '#b9685a', '#d8d2c6', '#cfae7c', '#e6c7ae', '#a9bcc4'].map(col);
const MODER = ['#d9d3c7', '#b98a6b', '#a8694f', '#e4ddcf', '#c7bfb2', '#c99e78'].map(col);
const TEJA = ['#a5502f', '#9a4a2b', '#b05c36', '#8c4630'].map(col);

function villa(D) {
  const losa = new Map(), info = [];                 // losetas de 170 m: solo se dibujan las que caben en la vista
  D.volumenes.forEach((q, i) => {
    const [bi, pl, zmin, zmed, gab, vx, vy, cc, hw, ring, holes] = q, r = azar(i + 1), sd = r();
    const b = D.edificios[bi], ano = b ? +b[2] || 0 : 0, h = 3.4 + (pl - 1) * 2.95 + .35;
    const k = (ano > 1962 ? MODER : FACH)[(r() * (ano > 1962 ? 6 : 12)) | 0].clone().multiplyScalar(.82 + r() * .2), kt = TEJA[(r() * 4) | 0];
    const kl = `${Math.floor(ring[0] / 1700)},${Math.floor(ring[1] / 1700)}`; if (!losa.has(kl)) losa.set(kl, [new Malla(), new Malla()]); const [W, R] = losa.get(kl);
    const base = zmed, top = base + h, pend = .36; info.push({ bi, pl });
    const P = []; for (let j = 0; j < ring.length; j += 2) { const x = ring[j] / 10, y = ring[j + 1] / 10; P.push([x, y, x * vx + y * vy - cc]); }
    const alza = v => gab ? pend * Math.max(0, hw - Math.abs(v)) : 0;
    const pared = (A, B) => {
      const w = Math.hypot(B[0] - A[0], B[1] - A[1]); if (w < .05) return;
      const cor = [[A, 0]]; if (gab && A[2] * B[2] < 0) { const t = A[2] / (A[2] - B[2]); cor.push([[A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, 0], w * t]); } cor.push([B, w]);
      for (let c = 0; c < cor.length - 1; c++) {
        const [a, ua] = cor[c], [e, ue] = cor[c + 1], y0 = zmin - 1.5, ya = top + alza(a[2]), ye = top + alza(e[2]);
        const a0 = [a[0], y0, -a[1]], e0 = [e[0], y0, -e[1]], a1 = [a[0], ya, -a[1]], e1 = [e[0], ye, -e[1]], s = [sd, pl, i];
        const F = (u, y) => [u, y - base, w, h];
        W.tri(a0, e0, e1, k, F(ua, y0), F(ue, y0), F(ue, ye), s, i); W.tri(a0, e1, a1, k, F(ua, y0), F(ue, ye), F(ua, ya), s, i);
      }
    };
    P.forEach((a, j) => pared(a, P[(j + 1) % P.length]));
    const H = holes.map(o => { const l = []; for (let j = 0; j < o.length; j += 2) l.push([o[j] / 10, o[j + 1] / 10, 0]); if (THREE.ShapeUtils.area(l.map(p => new THREE.Vector2(p[0], p[1]))) > 0) l.reverse(); return l; });
    H.forEach(l => l.forEach((a, j) => pared(a, l[(j + 1) % l.length])));
    const tapa = (poly, hs, kk) => {
      const v2 = poly.map(p => new THREE.Vector2(p[0], p[1])), hv = hs.map(l => l.map(p => new THREE.Vector2(p[0], p[1]))), all = poly.concat(...hs);
      if (poly.length < 3) return;
      for (const t of THREE.ShapeUtils.triangulateShape(v2, hv)) {
        let [a, b2, c] = t.map(j => all[j]); if ((b2[0] - a[0]) * (c[1] - a[1]) - (b2[1] - a[1]) * (c[0] - a[0]) < 0) [b2, c] = [c, b2];
        const V = p => [p[0], top + alza(p[2]), -p[1]], F = p => [-p[0] * vy + p[1] * vx, p[2], 0, 0];
        R.tri(V(a), V(b2), V(c), kk, F(a), F(b2), F(c), [sd, pl, i], i);
      }
    };
    if (gab) { tapa(recorta(P, 1), [], kt); tapa(recorta(P, -1), [], kt); }
    else tapa(P, H, pl > 1 && r() > .35 && ano < 1990 ? kt : col('#8b8278'));
  });
  const g = new THREE.Group();
  const aw = std({ roughness: .9 }, { modo: 'muro', tex: 'plaster', media: [.433, .391, .336], esc: 3, moja: .86 }), ar = std({ roughness: .9 }, { modo: 'teja', tex: 'roof', media: [.305, .085, .027], esc: 3.2, moja: .78 });
  for (const [W, R] of losa.values()) for (const m of [new THREE.Mesh(W.geo(), aw), new THREE.Mesh(R.geo(), ar)]) { m.name = 'villa'; g.add(m); }
  g.userData.info = info; return g;
}

function terreno(D) {
  const v = b64(D.v, Int16Array), t = b64(D.t, Uint16Array), n = D.nv, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { p[i * 3] = v[i * 3] / 20; p[i * 3 + 1] = v[i * 3 + 2] / 20; p[i * 3 + 2] = -v[i * 3 + 1] / 20; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(t, 1)); g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  const suelo = new THREE.Mesh(g, std({ roughness: .95 }, { modo: 'suelo', tex: 'stone', media: [.101, .094, .075], moja: .72 }));
  // Muros de muelle (piedra) y acantilado (roca), siguiendo la línea de costa real
  const Q = new Malla(), C = new Malla(), r = azar(5);
  for (const [s, k] of D.w) for (let i = 0; i < k; i++) {
    const a = s + i, b = s + (i + 1) % k, A = [p[a * 3], p[a * 3 + 1], p[a * 3 + 2]], B = [p[b * 3], p[b * 3 + 1], p[b * 3 + 2]];
    if (Math.hypot(A[0] - B[0], A[2] - B[2]) > 40) continue;
    const muelle = A[2] > 62 && A[0] > -330, M = muelle ? Q : C, c = muelle ? col('#8f877a') : col('#77695a');
    const A0 = [A[0], -4, A[2]], B0 = [B[0], -4, B[2]], z = [0, 0, 0, 0], ss = [0, 0, 0];
    const cw = 1; M.tri(A0, B0, B, c, z, z, z, ss, 0); M.tri(A0, B, A, c, z, z, z, ss, 0);
  }
  const lim = g => { g.deleteAttribute('aF'); g.deleteAttribute('aS'); return g; };
  const mq = new THREE.Mesh(lim(Q.geo()), std({ side: 2 }, { tex: 'stone', media: [.101, .094, .075], esc: 4, moja: .62, tinta: .5 }));
  const mc = new THREE.Mesh(lim(C.geo()), std({ side: 2 }, { tex: 'rock', media: [.21, .09, .033], esc: 8, moja: .6, tinta: .3, rel: 1.6 }));
  const G = new THREE.Group(); G.add(suelo, mq, mc); G.userData = { p, t }; return G;
}

const pinta = (g, c) => { c = c.isColor ? c : col(c); g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
export { pinta };
const extruye = (ring, y0, y1, c, holesInset) => {          // ring en m [x, norte]
  const s = new THREE.Shape(ring.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return pinta(g, c);
};
const caja = (x0, x1, n0, n1, y0, y1, c) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, n1 - n0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, -(n0 + n1) / 2); return pinta(g, c); };
const aAnillo = a => { const o = []; for (let i = 0; i < a.length - 2; i += 2) o.push([a[i] / 10, a[i + 1] / 10]); return o; };
const cubierta = (x0, x1, n0, n1, y, h, c) => {             // tejado a dos aguas con cumbrera este-oeste
  const m = (n0 + n1) / 2, V = [[x0, y, -n0], [x1, y, -n0], [x1, y + h, -m], [x0, y + h, -m], [x1, y, -n1], [x0, y, -n1]], I = [0, 1, 2, 0, 2, 3, 4, 5, 3, 4, 3, 2, 0, 3, 5, 1, 4, 2];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(I.flatMap(i => V[i]), 3)); g.computeVertexNormals(); return pinta(g, c);
};

// Castillo-faro de Santa Ana: planta catastral exacta (cuatro cubos), foco a 49 m.
export const FARO = new THREE.Vector3(-5.7, 49, 15.6);
function castillo(D) {
  const P = [], M = [], pie = '#b3a68f', A = aAnillo(D.castillo);
  P.push(extruye(A, 14, 34.5, pie));
  for (const [x, n, r, h] of [[-22.6, 7, 2.55, 35.6], [-9.9, 9, 2.7, 35.6], [-18.3, -17.7, 2.55, 36.8], [-5.7, -15.5, 2.55, 36.4]]) {
    const g = new THREE.CylinderGeometry(r, r + .25, h - 14, 28); g.translate(x, (h + 14) / 2, -n); P.push(pinta(g, pie));
  }
  // antepecho y muro bajo del recinto
  for (let i = 0; i < 9; i++) P.push(caja(-3 + i * 1.9, -1.9 + i * 1.9, -21.6 - i * .5, -20.6 - i * .5, 15, 23.5 - i * .35, pie));
  P.push(caja(-3, 9, -26, -20.8, 14, 20.6, '#a79b85'));
  const t = (r1, r2, y0, y1, c, s = 24) => { const g = new THREE.CylinderGeometry(r2, r1, y1 - y0, s); g.translate(FARO.x, (y0 + y1) / 2, FARO.z); return pinta(g, c); };
  const B = [t(2.15, 1.75, 34, 46.2, '#f2efe6'), t(2.35, 2.35, 46.2, 46.6, '#e9e5da'), t(2.3, 2.3, 34.3, 34.9, '#d8d3c6')];
  M.push(t(1.35, 1.35, 46.6, 47.6, '#7d8488', 12), t(1.5, .15, 50.4, 51.8, '#6d767b', 12), t(.12, .12, 51.7, 52.9, '#555', 6));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, g = new THREE.CylinderGeometry(.045, .045, 2.9, 5); g.translate(FARO.x + 1.3 * Math.cos(a), 49, FARO.z + 1.3 * Math.sin(a)); M.push(pinta(g, '#555d60')); }
  for (const y of [47.1, 47.6]) { const g = new THREE.TorusGeometry(2.25, .05, 5, 28); g.rotateX(Math.PI / 2); g.translate(FARO.x, y, FARO.z); M.push(pinta(g, '#555d60')); }
  const G = new THREE.Group();
  G.add(new THREE.Mesh(mergeGeometries(P), std({}, { tex: 'stone', media: [.101, .094, .075], esc: 5, moja: .8, foco: 1.35, tinta: .3, rel: 1.5 })),
    new THREE.Mesh(mergeGeometries(B), std({}, { tex: 'plaster', media: [.433, .391, .336], esc: 3, moja: .85, foco: .9, oxido: .35 })),
    new THREE.Mesh(mergeGeometries(M), std({ metalness: .4, roughness: .5 }, { tex: 'rust', media: [.412, .286, .132], esc: 2, foco: .5, tinta: .5 })));
  G.children[0].userData.hito = 'castillo'; G.children.forEach(m => m.userData.hito = 'castillo'); return G;
}

// Santa María de la Asunción: naves laterales sobre la planta catastral; nave alta, torres y arbotantes modelados.
function iglesia(D) {
  const p = '#c2a67e', P = [], R = [], A = aAnillo(D.iglesia), V = [];
  P.push(extruye(A, 13, 26.5, p));
  P.push(caja(-102, -72, -15.4, -5.2, 26, 39.5, p));                              // nave central
  const ab = [[-72, -15.4], [-68, -14], [-65.6, -10.3], [-68, -6.6], [-72, -5.2]]; P.push(extruye(ab, 26, 38.6, p));
  R.push(cubierta(-102, -72, -16, -4.6, 39.5, 3.6, '#a5502f'));
  { const g = new THREE.ConeGeometry(6.2, 3.2, 10); g.translate(-71.6, 40.2, 10.3); R.push(pinta(g, '#a5502f')); }
  P.push(caja(-109.6, -101.4, -25.6, -16.4, 13, 45.5, p), caja(-109, -102, -5.5, 0, 13, 37.5, p));   // torres oeste
  P.push(caja(-109.9, -101.1, -25.9, -16.1, 44.2, 45, '#cdb48d'), caja(-109.9, -101.1, -25.9, -16.1, 35.4, 35.9, '#cdb48d'));
  R.push(cubierta(-109.6, -101.4, -25.4, -16.6, 45.5, 2.2, '#9a4a2b'), cubierta(-109, -102, -5.5, 0, 37.5, 1.8, '#9a4a2b'));
  R.push(cubierta(-101, -73, -20, -15.4, 26.5, 1.5, '#a5502f'), cubierta(-101, -73, -5.2, -.6, 26.5, 1.5, '#a5502f'), cubierta(-99, -81, -29, -20, 26.5, 2.2, '#a5502f'));
  for (let i = 0; i < 7; i++) {                                                   // contrafuertes, arbotantes y pináculos
    const x = -100 + i * 4.6;
    for (const [n, q, s] of [[-20.4, -15.4, 1], [0, -5.2, -1]]) {
      P.push(caja(x - .55, x + .55, n - .8, n + .8, 14, 34, p), caja(x - .5, x + .5, q - .4, q + .4, 26, 40.6, p));
      const a = new THREE.ConeGeometry(.6, 2.6, 4); a.translate(x, 35.2, -n); P.push(pinta(a, p));
      const c = new THREE.ConeGeometry(.45, 2, 4); c.translate(x, 41.5, -q); P.push(pinta(c, p));
      const L = Math.hypot(q - n, 5), g = new THREE.BoxGeometry(.6, .7, L); g.rotateX(-s * Math.atan2(5, Math.abs(q - n))); g.translate(x, 34.8, -(n + q) / 2); P.push(pinta(g, p));
    }
    if (i < 6) for (const n of [-15.46, -5.14]) V.push([x + 2.3, 34.6, n, 1.3, 5.2]);
    if (i < 6) V.push([x + 2.3, 21, -20.2, 1, 4]);
  }
  V.push([-105.5, 40, -25.68, 1.9, 5], [-105.5, 31, -25.68, 1.2, 4], [-101.34, 40, -21, 0, 5, 1.9], [-70, 32.5, -14.8, 1.1, 5], [-66.8, 32.5, -12.3, 1.1, 5]);
  const vg = V.map(([x, y, n, w, h, d]) => caja(x - (w || .1) / 2, x + (w || .1) / 2, n - (d || .16) / 2, n + (d || .16) / 2, y - h / 2, y + h / 2, '#1c1a1a'));
  const G = new THREE.Group();
  G.add(new THREE.Mesh(mergeGeometries(P), std({}, { tex: 'stone', media: [.101, .094, .075], esc: 5, moja: .8, foco: 1.5, tinta: .3, rel: 1.4 })),
    new THREE.Mesh(mergeGeometries(R), std({}, { tex: 'roof', media: [.305, .085, .027], esc: 3.2, moja: .75, foco: .25 })));
  const mv = new THREE.MeshBasicMaterial({ color: 0xffffff }); mv.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <color_fragment>', 'diffuseColor.rgb=uCapa>3.5?mix(vec3(.02),vec3(.42,.13,.03),uLuzP):vec3(.035,.04,.06);'); };
  G.add(new THREE.Mesh(mergeGeometries(vg), mv)); G.children.forEach(m => m.userData.hito = 'iglesia'); return G;
}

// Mapa cenital: R luz de farolas, G suelo/64, B cubiertas/64, A cercanía de costa.
function mapaCenital(D, ter, farolas) {
  const W = 1280, H = 1007, [x0, z0, w, h] = U.uCaja.value.toArray(), X = x => (x - x0) / w * W, Y = z => (z - z0) / h * H;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); return g; };
  const gr = v => { v = Math.max(0, Math.min(255, Math.round(v))); return `rgb(${v},${v},${v})`; };
  const g1 = mk(), { p, t } = ter; g1.lineWidth = 1;
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3; g1.fillStyle = g1.strokeStyle = gr((p[a + 1] + p[b + 1] + p[c + 1]) / 3 * 4);
    g1.beginPath(); g1.moveTo(X(p[a]), Y(p[a + 2])); g1.lineTo(X(p[b]), Y(p[b + 2])); g1.lineTo(X(p[c]), Y(p[c + 2])); g1.closePath(); g1.fill(); g1.stroke();
  }
  const suelo = g1.getImageData(0, 0, W, H).data, g2 = mk(); g2.drawImage(g1.canvas, 0, 0);
  const poly = (r, z) => { g2.fillStyle = gr(z * 4); g2.beginPath(); for (let j = 0; j < r.length; j += 2) g2.lineTo(X(r[j] / 10), Y(-r[j + 1] / 10)); g2.fill(); };
  D.volumenes.forEach(q => poly(q[9], q[3] + 4 + q[1] * 2.95)); poly(D.iglesia, 38); poly(D.castillo, 35);
  const cub = g2.getImageData(0, 0, W, H).data;
  if (!farolas) return { suelo, cub, W, H, X, Y };
  const g3 = mk(); g3.globalCompositeOperation = 'lighter';
  for (const f of farolas) { const r = 17 / w * W, a = g3.createRadialGradient(X(f[0]), Y(f[2]), 0, X(f[0]), Y(f[2]), r); a.addColorStop(0, 'rgb(210,210,210)'); a.addColorStop(.25, 'rgb(105,105,105)'); a.addColorStop(.6, 'rgb(24,24,24)'); a.addColorStop(1, 'rgb(0,0,0)'); g3.fillStyle = a; g3.fillRect(X(f[0]) - r, Y(f[2]) - r, 2 * r, 2 * r); }
  const luz = g3.getImageData(0, 0, W, H).data, g4 = mk(); g4.filter = 'blur(4px)'; g4.drawImage(g1.canvas, 0, 0);
  const cost = g4.getImageData(0, 0, W, H).data, o = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { o[i * 4] = luz[i * 4]; o[i * 4 + 1] = suelo[i * 4]; o[i * 4 + 2] = cub[i * 4]; o[i * 4 + 3] = Math.min(255, cost[i * 4] * 12); }
  const tx = new THREE.DataTexture(o, W, H); tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true; return tx;
}

// Puntos de luz con halo (bombillas, farolas, balizas). grupo: 0 barco, 1 puerto, 2 faro
export function puntosLuz(L) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap(l => l.p), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(L.flatMap(l => l.c), 3));
  g.setAttribute('aD', new THREE.Float32BufferAttribute(L.flatMap(l => [l.r, l.g, l.per || 0, l.fase ?? Math.random()]), 4));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uAlto: puntosLuz.alto },
    vertexShader: `attribute vec3 color; attribute vec4 aD; varying vec3 vC; varying float vN; uniform float uAlto; ${GLSL}
    void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; float d=-mv.z;
      float on=aD.y<.5?uLuzB:aD.y<1.5?uLuzP:uLuzF; if(uCapa<3.5) on=(aD.y<.5?.35:.3)*step(.5,uCapa);
      if(aD.z>0.) on*=smoothstep(.0,.06,fract(uT/aD.z+aD.w))*smoothstep(.42,.32,fract(uT/aD.z+aD.w));
      on*=clamp(on*3.-aD.w*2.*step(on,.999),0.,1.);
      vN=uCapa>4.5?1.:0.; float R=aD.x*(uCapa>4.5?5.:uCapa>3.5?2.2:1.);
      float px=R*projectionMatrix[1][1]*uAlto/d; vC=color*on*min(1.,px*px/9.+.25); gl_PointSize=clamp(px,2.5,uAlto*.22);
      if(on<=0.) gl_Position=vec4(2.); }`,
    fragmentShader: `varying vec3 vC; varying float vN; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard;
      float k=vN>.5?.11:.26; float nuc=smoothstep(k,k*.4,r)*3.; float hal=pow(1.-r,3.)*(vN>.5?.15:.5); gl_FragColor=vec4(vC*(nuc+hal),1.); }`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
}
puntosLuz.alto = { value: 1000 };

export async function creaMundo(D, TJ) {
  const G = new THREE.Group(), ter = terreno(TJ), vil = villa(D); G.add(ter, vil, castillo(D), iglesia(D));
  const m0 = mapaCenital(D, ter.userData), r = azar(77), F = [];
  const en = (x, z) => { const i = ((m0.Y(z) | 0) * m0.W + (m0.X(x) | 0)) * 4; return [m0.suelo[i] / 4, m0.cub[i] / 4]; };
  // Farolas: paseo y muelles siguiendo la costa, rompeolas, y calles (huecos entre edificios)
  const { p } = ter.userData;
  let ult = [1e9, 0]; for (const [s, k] of TJ.w) for (let i = 0; i < k; i++) {
    const a = s + i, b = s + (i + 1) % k, x = p[a * 3], z = p[a * 3 + 2]; if (z < 60 || x < -320 || Math.hypot(x - ult[0], z - ult[1]) < 19) continue;
    let dx = p[b * 3] - x, dz = p[b * 3 + 2] - z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    for (const sg of [1, -1]) { const X = x + sg * dz * 3.2, Z = z - sg * dx * 3.2, [y, c] = en(X, Z); if (y > 1.5 && c < y + 1) { F.push([X, y + 4.6, Z, 1]); ult = [x, z]; break; } }
  }
  for (let x = -720; x < 25; x += 24) for (let z = -170; z < 800; z += 24) { const X = x + r() * 15, Z = z + r() * 15, [y, c] = en(X, Z); if (y > 3 && c < y + .8 && (X < -110 || Z > 45)) F.push([X, y + 4.8, Z, 0]); }
  U.uMapa.value = mapaCenital(D, ter.userData, F);
  const post = new THREE.InstancedMesh(pinta(new THREE.CylinderGeometry(.05, .09, 4.6, 5).translate(0, -2.35, 0), '#2c3230'), std({ roughness: .6 }, { foco: -1 }), F.length);
  F.forEach((f, i) => post.setMatrixAt(i, new THREE.Matrix4().setPosition(f[0], f[1], f[2]))); G.add(post);
  const cal = [1, .6, .26];
  const L = F.map(f => ({ p: [f[0], f[1], f[2]], c: cal.map(v => v * (.8 + r() * .4)), r: f[3] ? 1.25 : .95, g: 1 }));
  // Balizas reales de la bocana y la dársena (carta náutica en OSM), con sus colores y periodos
  const bal = [[453.8, 14, 400.4, [.1, 1, .35], 3], [248.1, 10, 626.7, [1, .08, .05], 6], [-163.3, 8, 183.1, [.1, 1, .35], 0], [-185, 8, 174.1, [1, .08, .05], 0]];
  const torres = bal.map(([x, y, z, c]) => { const g = new THREE.CylinderGeometry(.7, 1, y - 4, 12); g.translate(x, y / 2 + 1.6, z); return pinta(g, c[0] > .5 ? '#b5281f' : '#1f7a48'); });
  L.push({ p: FARO.toArray(), c: [2.2, 2, 1.6], r: 2.6, g: 2, fase: 0 });
  bal.forEach(b => L.push({ p: [b[0], b[1], b[2]], c: b[3].map(v => v * 1.6), r: 2, g: 1, per: b[4], fase: 0 }));
  // Espaldón del rompeolas norte
  const e = [[38, 72], [427, 383]], le = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]), ge = new THREE.BoxGeometry(le, 4.6, 1.6); ge.rotateY(-Math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0])); ge.translate((e[0][0] + e[1][0]) / 2 + .8, 5.4, (e[0][1] + e[1][1]) / 2 + .2);
  G.add(new THREE.Mesh(mergeGeometries([pinta(ge, '#9b948a')]), std({}, { tex: 'stone', media: [.101, .094, .075], esc: 5, moja: .65, tinta: .3 })), new THREE.Mesh(mergeGeometries(torres), std({}, { tex: 'plaster', media: [.433, .391, .336], esc: 2, oxido: .8 })));
  // Barcas fondeadas en la dársena y junto a ella
  const dar = [[-182, 171], [-169, 182], [-153, 150], [-126, 112], [-190, 91], [-228, 101], [-259, 162], [-272, 201], [-262, 224]];
  const dentro = (x, z, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
  const hull = new THREE.CylinderGeometry(1, .62, .95, 10, 1); { const a = hull.attributes.position; for (let i = 0; i < a.count; i++) { const z = a.getZ(i); a.setZ(i, z * 2.9 * (z < 0 ? 1.15 : .85)); if (z > .4) a.setX(i, a.getX(i) * 1.5); } hull.computeVertexNormals(); }
  const barca = mergeGeometries([pinta(hull, '#ffffff'), pinta(new THREE.BoxGeometry(1.1, .85, 1.5).translate(0, .85, -.3), '#e8e6df'), pinta(new THREE.BoxGeometry(1.14, .3, 1.1).translate(0, .95, -.3), '#1b2733')]);
  const canal = (x, z) => { const u = Math.max(0, Math.min(1, ((x + 60) * 130 + (z - 140) * 150) / 39400)); return Math.hypot(x + 60 - 130 * u, z - 140 - 150 * u); };   // paso libre hasta la lonja
  const pos = []; for (let k = 0; k < 900 && pos.length < 74; k++) { const dd = pos.length < 40, x = dd ? -272 + r() * 146 : -125 + r() * 135, z = dd ? 91 + r() * 133 : 120 + r() * 130; if (dd ? !dentro(x, z, dar) : en(x, z)[0] > .1 || z < 118 + (x + 125) * .1) continue; if (en(x + 5, z)[0] > .1 || en(x - 5, z)[0] > .1 || en(x, z + 5)[0] > .1 || en(x, z - 5)[0] > .1) continue; if (canal(x, z) > 24 && pos.every(q => Math.hypot(q[0] - x, q[1] - z) > 7.5)) pos.push([x, z, .5 + r() * .5, .8 + r() * .7, r() * 6]); }
  const fl = new THREE.InstancedMesh(barca, std({ roughness: .5 }, { tex: 'paint', media: [.22, .194, .139], esc: 2, moja: .7, tinta: .2 }), pos.length), cb = ['#f1efe8', '#f1efe8', '#2f5f9e', '#b8352b', '#2f7d5b', '#e0b23c'];
  pos.forEach((q, i) => fl.setColorAt(i, col(cb[(r() * 6) | 0]))); fl.frustumCulled = false; G.add(fl);
  pos.forEach((q, i) => { if (i % 5 === 0) L.push({ p: [q[0], 2.6, q[1]], c: [1, .75, .45], r: .55, g: 1 }); });
  const luces = puntosLuz(L); G.add(luces);
  const M = new THREE.Matrix4(), E = new THREE.Euler(), qn = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    grupo: G, villa: vil, info: vil.userData.info, farolas: F.length, fondeados: pos, suelo: en, mapa0: m0, ter: ter.userData, D,
    mueve(t, olas) { pos.forEach((q, i) => { const c = olas > .5 ? 1 : 0; E.set(Math.sin(t * 1.1 + q[4]) * .05 * c, q[2] + Math.sin(t * .2 + q[4]) * .1 * c, Math.sin(t * 1.5 + q[4] * 2) * .08 * c); M.compose(v.set(q[0], .28 + Math.sin(t * 1.3 + q[4]) * .16 * c, q[1]), qn.setFromEuler(E), s.setScalar(q[3])); fl.setMatrixAt(i, M); }); fl.instanceMatrix.needsUpdate = true; },
  };
}
