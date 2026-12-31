// El pesquero. Ejes locales: x = estribor, y = arriba, -z = proa.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { U, std } from './comun.js';
import { pinta, puntosLuz } from './mundo.js';

const NOMBRE = 'NUEVO URDIALES', PUERTO = 'CASTRO URDIALES';
const lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const POPA = 5, PROA = -6.4;
const manga = s => 1.98 * (1 - Math.pow(Math.max(0, (s - .42) / .58), 2.3)) * lerp(.9, 1, sst(0, .3, s));
const regala = s => 1.42 + 1.25 * Math.pow(s, 2.6) + .12 * (1 - s);
const seccion = (s, q) => { const b = manga(s), y = lerp(-.95 + .5 * sst(.7, 1, s), regala(s), q); return [b * Math.pow(q, lerp(.36, .8, sst(.45, 1, s))) * lerp(.93, 1.04, q), y, lerp(POPA, PROA, s) - 1.15 * Math.pow(s, 4) * q + (1 - s) * .25 * q]; };

function casco() {
  const N = 40, Q = 22, pos = [], aq = [], ix = [];
  for (const sg of [1, -1]) for (let i = 0; i <= N; i++) for (let j = 0; j <= Q; j++) { const [x, y, z] = seccion(i / N, j / Q); pos.push(x * sg, y, z); aq.push(j / Q); }
  const h = (N + 1) * (Q + 1);
  for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) for (let j = 0; j < Q; j++) { const a = k * h + i * (Q + 1) + j, b = a + Q + 1; k ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1); }
  // espejo de popa (vértices propios para que la arista quede viva)
  const t0 = pos.length / 3; for (let j = 0; j <= Q; j++) { const [x, y, z] = seccion(0, j / Q); pos.push(x, y, z, -x, y, z); aq.push(j / Q, j / Q); }
  for (let j = 0; j < Q; j++) { const a = t0 + j * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(aq, 1)); g.setIndex(ix); g.computeVertexNormals();
  const c = new Float32Array(pos.length), k = new THREE.Color('#1c6a55'); for (let i = 0; i < pos.length / 3; i++) c.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const caja = (x, y, z, w, h, d, c, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return pinta(g, c); };
const tubo = (a, b, r, c, r2 = r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(...A.add(B).multiplyScalar(.5).toArray()); return pinta(g, c); };
const toro = (x, y, z, R, r, c, eje = 'y') => { const g = new THREE.TorusGeometry(R, r, 8, 20); if (eje === 'y') g.rotateX(Math.PI / 2); if (eje === 'x') g.rotateY(Math.PI / 2); g.translate(x, y, z); return pinta(g, c); };
const bola = (x, y, z, r, c, sy = 1) => { const g = new THREE.SphereGeometry(r, 14, 10); g.scale(1, sy, 1); g.translate(x, y, z); return pinta(g, c); };

function rotulo() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.textAlign = 'center'; g.fillStyle = '#f3ecd9'; g.font = '700 104px Georgia, "Times New Roman", serif'; g.fillText(NOMBRE, 512, 112, 980); g.font = '600 62px Georgia, "Times New Roman", serif'; g.fillText(PUERTO, 512, 206, 760);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function creaBarco() {
  const G = new THREE.Group(), J = new THREE.Group(), D = new THREE.Group(), JC = new THREE.Group(), C = new THREE.Group(); G.add(J, D); J.add(JC); D.add(C);
  // ---- Capa 0: el juguete
  const L = (g, c, d = J) => { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c })); d.add(m); return m; };
  const s = new THREE.Shape([[-1.8, 5], [1.8, 5], [1.95, -1.5], [0, -6.6], [-1.95, -1.5]].map(p => new THREE.Vector2(p[0], -p[1])));
  const ex = (h, y, c, k = 1) => { const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.scale(k, 1, k); g.translate(0, y, 0); L(g, c); };
  ex(1.1, -.6, '#b5281f', .96); ex(.9, .5, '#1c6a55'); ex(.16, 1.4, '#efe9da', 1.03);
  L(new THREE.BoxGeometry(2.2, 2.1, 2.5).translate(0, 2.5, -1.2), '#efe9da', JC); L(new THREE.BoxGeometry(2.7, .18, 3).translate(0, 3.6, -1.2), '#2f6fae', JC);
  L(new THREE.BoxGeometry(.6, .6, .06).translate(.55, 2.85, .08), '#ffd873', JC).material.emissive.set('#c08a20'); L(new THREE.BoxGeometry(.65, 1.5, .06).translate(-.5, 2.25, .08), '#8a4b2a', JC);
  L(new THREE.CylinderGeometry(.07, .07, 3.4).translate(0, 5.3, -1.4), '#e4e0d4'); L(new THREE.BoxGeometry(1.7, .08, .08).translate(0, 6, -1.4), '#e4e0d4'); L(new THREE.SphereGeometry(.17).translate(0, 7.1, -1.4), '#fff3c0').material.emissive.set('#fff3c0');
  L(new THREE.BoxGeometry(1.9, .5, 1.1).translate(0, 1.75, 3), '#2f9c84'); for (const x of [-1.55, 1.55]) L(new THREE.SphereGeometry(.34).translate(x, 1.2, 5.2), '#e8791f');

  // ---- Capas 1 a 6: el barco con detalle
  const mCasco = std({ side: 2, roughness: .55 }, { modo: 'casco', tex: 'paint', media: [.22, .194, .139], esc: 1.7, moja: .62 });
  const hull = new THREE.Mesh(casco(), mCasco); D.add(hull);
  const mad = [], pin = [], met = [], tel = [], cab = [];
  // cubierta
  const N = 30, pv = [], pi = []; for (let i = 0; i <= N; i++) { const q = i / N * .985, [x, , z] = seccion(q, .74), y = regala(q) - .62; pv.push(-x * .98, y, z, x * .98, y, z); if (i < N) { const a = i * 2; pi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3)); g.setIndex(pi); g.computeVertexNormals(); mad.push(pinta(g, '#8d6b48')); }
  // regala, verduguillo y barraganetes
  for (const sg of [1, -1]) {
    const c1 = [], c2 = []; for (let i = 0; i <= 24; i++) { const [x, y, z] = seccion(i / 24, 1); c1.push(new THREE.Vector3(x * sg, y + .03, z)); const [a, b, c] = seccion(i / 24, .72); c2.push(new THREE.Vector3((a + .03) * sg, b, c)); }
    const t1 = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c1), 50, .085, 7), t2 = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c2), 50, .06, 6); mad.push(pinta(t1, '#a9713c'), pinta(t2, '#d9d2c0'));
    for (let i = 1; i < 9; i++) { const [x, y, z] = seccion(i / 13, .9); mad.push(caja(x * sg * .95, y - .22, z, .09, .55, .12, '#b98a5a')); }
  }
  { const [x, y, z] = seccion(0, 1); mad.push(caja(0, y + .04, z, x * 2, .13, .2, '#a9713c')); }
  // puente
  const y0 = 1, zc = -1.3; cab.push(caja(0, y0 + 1.1, zc, 2.2, 2.2, 2.5, '#e9e3d3'), caja(0, y0 + 2.28, zc, 2.75, .14, 3.15, '#2a5f9a'), caja(0, y0 + 2.18, zc, 2.6, .08, 3, '#e9e3d3'), caja(0, y0 + .25, zc, 2.26, .5, 2.56, '#2a5f9a'));
  const za = zc + 1.26; cab.push(caja(-.5, y0 + .98, za, .8, 1.86, .06, '#7a4a28'), caja(-.5, y0 + .95, za + .03, .62, 1.62, .05, '#955f35'));
  cab.push(caja(.52, y0 + 1.38, za, .86, .86, .07, '#2a5f9a'));
  for (const sg of [1, -1]) for (const z of [-.75, .35]) cab.push(caja(sg * 1.105, y0 + 1.45, zc + z, .06, .74, .8, '#2a5f9a'));
  const vid = [caja(.52, y0 + 1.38, za + .03, .68, .68, .05, '#fff'), caja(-.5, y0 + 1.4, za + .06, .34, .4, .03, '#fff')]; for (const sg of [1, -1]) for (const z of [-.75, .35]) vid.push(caja(sg * 1.13, y0 + 1.45, zc + z, .04, .58, .64, '#fff')); for (const x of [-.7, 0, .7]) vid.push(caja(x, y0 + 1.5, zc - 1.27, .56, .6, .04, '#fff'));
  cab.push(caja(.52, y0 + 1.38, za + .06, .045, .68, .03, '#2a5f9a'), caja(.52, y0 + 1.38, za + .06, .68, .045, .03, '#2a5f9a'));
  const mV = new THREE.MeshStandardMaterial({ color: '#1a1410', roughness: .15, emissive: '#ffb765' }); C.add(new THREE.Mesh(mergeGeometries(vid), mV));
  cab.push(toro(1.28, y0 + .95, zc + .95, .27, .075, '#e4571c', 'x'), toro(-1.28, y0 + .95, zc + .95, .27, .075, '#e4571c', 'x'));
  // palo, antenas, radar
  const mz = zc - .1, top = 7.3; met.push(tubo([0, y0 + 2.62, mz], [0, top, mz], .085, '#d8d2c4', .05), tubo([-.95, 5.7, mz], [.95, 5.7, mz], .04, '#d8d2c4'), tubo([.6, y0 + 2.62, mz - .7], [.6, 6.6, mz - .7], .018, '#cfcfcf'), tubo([-.7, y0 + 2.62, mz - .5], [-.7, 6.1, mz - .5], .018, '#cfcfcf'), tubo([0, 4.9, mz], [0, 4.9, mz + .5], .04, '#d8d2c4'), caja(0, 5.02, mz + .5, 1.15, .12, .17, '#e7e7e2', .5));
  // pórtico de popa, pasteca y maquinilla
  const zp = 4.05, hp = 3.9; for (const sg of [1, -1]) met.push(tubo([sg * 1.62, 1, zp], [sg * 1.35, hp, zp + .1], .075, '#c9a13a'), tubo([sg * 1.35, hp, zp + .1], [sg * 1.05, y0 + 2.2, za], .035, '#c9a13a'));
  met.push(tubo([-1.42, hp, zp + .1], [1.42, hp, zp + .1], .08, '#c9a13a'), toro(-.45, hp - .3, zp + .1, .11, .045, '#6b6b66', 'z'), tubo([-.45, hp, zp + .1], [-.45, hp - .22, zp + .1], .02, '#777'));
  met.push(tubo([-.85, 1.5, .75], [.85, 1.5, .75], .26, '#58685f'), toro(-.62, 1.5, .75, .36, .05, '#c9a13a', 'x'), toro(.62, 1.5, .75, .36, .05, '#c9a13a', 'x'), caja(0, 1.12, .75, 1.9, .2, .6, '#4c5851'));
  // barandilla de proa, ancla, cornamusas
  for (const sg of [1, -1]) { let pr; for (let i = 0; i < 6; i++) { const [x, y, z] = seccion(.66 + i * .062, 1), a = [x * sg, y, z], b = [x * sg * .96, y + .62, z]; met.push(tubo(a, b, .02, '#dadad4')); if (pr) met.push(tubo(pr, b, .022, '#dadad4')); pr = b; } met.push(caja(sg * 1.6, 1.62, 4.4, .1, .1, .42, '#8a8a84')); }
  // red, cajas, boyas, defensas, cabos
  const rr = (() => { let a = 9; return () => (a = a * 16807 % 2147483647) / 2147483647; })();
  { const g = new THREE.SphereGeometry(1, 56, 30); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + .09 * Math.sin(x * 5 + z * 4) + .06 * Math.sin(z * 8 - x * 6) + .035 * Math.sin(y * 13 + x * 11); p.setXYZ(i, x * 1.02 * n + .2, .85 + Math.max(0, y) * .78 * n, z * .78 * n + 2.55); } g.computeVertexNormals(); tel.push(pinta(g, '#1f8f78')); }
  for (let i = 0; i < 13; i++) { const a = rr() * 6.28, d = .25 + rr() * .65; tel.push(bola(.2 + Math.cos(a) * d, 1.62 - d * .32, 2.55 + Math.sin(a) * d * .8, .075, rr() > .4 ? '#f0862a' : '#f3e6b0')); }
  tel.push(toro(-1.05, 1.02, 3.75, .3, .07, '#d8c28c'), toro(-1.05, 1.13, 3.75, .26, .07, '#cdb57c'), toro(-1.05, 1.23, 3.75, .21, .06, '#d8c28c'));
  pin.push(caja(1.18, 1.1, 1.65, .62, .3, .46, '#3a78c2', .1), caja(1.2, 1.41, 1.67, .62, .3, .46, '#d9b23a', -.08), caja(-1.25, 1.1, 1.7, .6, .3, .44, '#d9b23a', .12));
  for (const x of [-1.5, 1.5]) { tel.push(bola(x, 1.02, 5.42, .3, '#e8701a', 1.18)); met.push(tubo([x, 1.35, 5.4], [x, 1.68, 5.25], .02, '#d8c28c')); }
  for (const sg of [1, -1]) for (const i of [.2, .36, .52]) { const [x, y, z] = seccion(i, .72); tel.push(toro(sg * (x + .1), y - .1, z, .26, .1, '#17181a', 'x')); }
  // guirnaldas
  const A = new THREE.Vector3(0, top - .15, mz), pts = [], cable = (b, n, c) => { const v = []; for (let i = 0; i <= n; i++) { const t = i / n, p = A.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * c; v.push(p); if (i > 0 && i < n) pts.push(p.clone().add(new THREE.Vector3(0, -.09, 0))); } for (let i = 0; i < n; i++) met.push(tubo(v[i].toArray(), v[i + 1].toArray(), .011, '#1d1d1d')); };
  cable(new THREE.Vector3(1.38, hp, zp + .1), 13, .35); cable(new THREE.Vector3(-1.38, hp, zp + .1), 13, .35); cable(new THREE.Vector3(0, regala(1) + .65, PROA - 1), 13, .4);
  for (let i = 1; i < 7; i++) pts.push(new THREE.Vector3(-1.42 + i * .406, hp - .13, zp + .1));

  const M = (l, m) => { const x = new THREE.Mesh(mergeGeometries(l), m); D.add(x); return x; };
  M(mad, std({ roughness: .75, side: 2 }, { tex: 'deck', media: [.122, .09, .063], esc: 1.3, moja: .55, foco: -1 }));
  { const m = M(cab, std({ roughness: .5 }, { tex: 'paint', media: [.22, .194, .139], esc: 1.5, moja: .72, foco: -1, oxido: .6, tinta: .35 })); C.add(m); }
  M(pin, std({ roughness: .5 }, { tex: 'paint', media: [.22, .194, .139], esc: 1.5, moja: .72, foco: -1, oxido: .75, tinta: .35 }));
  M(met, std({ roughness: .45, metalness: .35 }, { tex: 'rust', media: [.412, .286, .132], esc: 1.1, moja: .7, foco: -1, oxido: .5, tinta: .8 }));
  M(tel, std({ roughness: .7 }, { foco: -1, moja: .72 }));
  D.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, .62), new THREE.MeshStandardMaterial({ map: rotulo(), transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -3 })); const [, y1, z1] = seccion(0, .82), [, y2, z2] = seccion(0, .6); m.position.set(0, .93, z1 + .035); m.rotation.x = Math.atan2(z1 - z2, y1 - y2) ; m.position.z = lerp(POPA, POPA + .25, .77) + .03; D.add(m); }
  { const f = document.createElement('canvas'); f.width = 48; f.height = 32; const g = f.getContext('2d'); g.fillStyle = '#b3131b'; g.fillRect(0, 0, 48, 32); g.fillStyle = '#f0b51c'; g.fillRect(0, 8, 48, 16); const t = new THREE.CanvasTexture(f); t.colorSpace = THREE.SRGBColorSpace; const b = new THREE.Mesh(new THREE.PlaneGeometry(.75, .5, 8, 1), new THREE.MeshStandardMaterial({ map: t, side: 2, roughness: .9 })); b.position.set(.45, 6.35, mz); b.name = 'bandera'; D.add(b); G.userData.bandera = b; }

  // ---- Luces del barco
  const Lz = pts.map((p, i) => ({ p: p.toArray(), c: [1, .62, .27], r: .15, g: 0, fase: .15 + .5 * i / pts.length }));
  Lz.push({ p: [0, top + .1, mz], c: [1.3, 1.2, 1], r: .3, g: 0, fase: .1 }, { p: [1.35, y0 + 2.45, zc - .9], c: [.1, 1, .35], r: .2, g: 0, fase: .1 }, { p: [-1.35, y0 + 2.45, zc - .9], c: [1, .08, .05], r: .2, g: 0, fase: .1 }, { p: [0, y0 + 2.62, za + .32], c: [1.6, 1.25, .8], r: .3, g: 0, fase: .05 });
  D.add(puntosLuz(Lz));
  const foco = new THREE.SpotLight('#ffd9a0', 0, 60, .78, .55, 1.6); foco.position.set(0, y0 + 2.6, za + .35); foco.target.position.set(0, -.4, 9.5); foco.castShadow = true; foco.shadow.mapSize.set(1024, 1024); foco.shadow.camera.near = .4; foco.shadow.bias = -.002; foco.shadow.normalBias = .02;
  D.add(foco, foco.target);
  const p1 = new THREE.PointLight('#ff9d4d', 0, 26, 1.7), p2 = new THREE.PointLight('#ffa65a', 0, 18, 1.7), p3 = new THREE.PointLight('#ff9d4d', 0, 24, 1.7); p1.position.set(0, 3.9, 6.3); p2.position.set(0, 2.4, 1.1); p3.position.set(0, 4.8, -4.5); D.add(p1, p2, p3);
  // ---- Dentro del puente
  const I = new THREE.Group(), im = [], ib = []; I.visible = false; G.add(I);
  im.push(caja(0, 3.52, -1.3, 2.5, .08, 2.7, '#e6dcc4'), caja(0, 3.34, -2.52, 2.4, .3, .09, '#8a5a34'), caja(0, 2.02, -2.52, 2.4, .5, .09, '#8a5a34'));             // techo, dintel y antepecho
  for (const x of [-1.14, -.42, .42, 1.14]) im.push(caja(x, 2.75, -2.52, x * x > 1 ? .14 : .065, 1.05, .1, '#8a5a34'));
  for (const g of [1, -1]) { im.push(caja(g * 1.15, 1.7, -1.3, .07, 1.3, 2.5, '#8a5a34'), caja(g * 1.15, 3.34, -1.3, .07, .34, 2.5, '#8a5a34')); for (const z of [-1.3, -.1]) im.push(caja(g * 1.15, 2.75, z, .09, 1.05, .1, '#8a5a34')); }
  im.push(caja(0, 1.7, -.06, 2.3, 1.3, .06, '#8a5a34'), caja(-.5, 2.75, -.06, .1, 1.2, .07, '#8a5a34'), caja(.95, 2.75, -.06, .4, 1.2, .07, '#8a5a34'));
  im.push(caja(0, 2.17, -2.2, 2.25, .07, .62, '#6e4526'), caja(0, 1.7, -1.95, 2.25, .9, .06, '#7b4f2d'));                                                              // consola
  ib.push(caja(.37, 2.36, -2.27, .37, .32, .1, '#22282b'), caja(-.37, 2.24, -2.26, .26, .08, .26, '#2a2f31'));
  { const g = new THREE.CylinderGeometry(.115, .125, .07, 24); g.translate(-.37, 2.31, -2.26); ib.push(pinta(g, '#b08a3a')); }
  const mIn = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, color: '#5f6468' }); I.add(new THREE.Mesh(mergeGeometries(im), mIn), new THREE.Mesh(mergeGeometries(ib), mIn));
  const rueda = new THREE.Group(); { const l = [pinta(new THREE.TorusGeometry(.235, .02, 9, 36), '#7a451f'), pinta(new THREE.CylinderGeometry(.055, .055, .06, 16).rotateX(Math.PI / 2), '#c79a3c')]; for (let i = 0; i < 8; i++) { const g = new THREE.CylinderGeometry(.011, .014, .31, 7); g.translate(0, .155, 0); g.rotateZ(i * Math.PI / 4); l.push(pinta(g, i ? '#9a602f' : '#e3c37a')); } rueda.add(new THREE.Mesh(mergeGeometries(l), mIn)); rueda.position.set(0, 2.22, -1.86); rueda.rotation.x = -.42; } I.add(rueda);
  const palanca = new THREE.Group(); palanca.add(new THREE.Mesh(mergeGeometries([pinta(new THREE.CylinderGeometry(.012, .014, .2, 8).translate(0, .1, 0), '#c9c9c4'), pinta(new THREE.SphereGeometry(.032, 14, 10).translate(0, .21, 0), '#b5281f')]), mIn)); palanca.position.set(.68, 2.2, -2.12); I.add(palanca);
  const cvR = document.createElement('canvas'); cvR.width = cvR.height = 256; const txR = new THREE.CanvasTexture(cvR); txR.colorSpace = THREE.SRGBColorSpace;
  const pant = new THREE.Mesh(new THREE.PlaneGeometry(.31, .27), new THREE.MeshBasicMaterial({ map: txR })); pant.position.set(.37, 2.365, -2.215); I.add(pant);
  const cvC = document.createElement('canvas'); cvC.width = cvC.height = 256; { const g = cvC.getContext('2d'); g.fillStyle = '#0c1416'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = g.strokeStyle = '#ffd79a'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 36; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 18); g.fillRect(-1.5, -120, 3, i % 9 ? 10 : 18); if (i % 9 === 0) { g.font = '700 50px sans-serif'; g.fillText('NESO'[i / 9], 0, -76); } g.restore(); } }
  const txC = new THREE.CanvasTexture(cvC); txC.colorSpace = THREE.SRGBColorSpace; const aguja = new THREE.Mesh(new THREE.CircleGeometry(.103, 32), new THREE.MeshBasicMaterial({ map: txC, color: '#c9a876' })); aguja.rotation.x = -Math.PI / 2; const porta = new THREE.Group(); porta.add(aguja); porta.position.set(-.37, 2.349, -2.26); porta.rotation.x = .5; I.add(porta);
  const limpia = new THREE.Mesh(new THREE.BoxGeometry(.014, .62, .012).translate(0, .31, 0), new THREE.MeshBasicMaterial({ color: '#0b0d0e' })); limpia.position.set(0, 2.29, -2.6); I.add(limpia);
  const luzI = new THREE.PointLight('#ffd2a0', 0, 5, 1.6); luzI.position.set(.3, 3.35, -.9); G.add(luzI);
  const proa = new THREE.SpotLight('#ffe9c4', 0, 190, .2, .7, 1.15); proa.position.set(0, 5, -1.9); proa.target.position.set(0, 1.2, -60); D.add(proa, proa.target);
  G.userData.puente = { I, rueda, palanca, aguja, limpia, luzI, cvR, txR, dentro(v) { I.visible = v; C.visible = JC.visible = !v; } };
  G.userData.luces = { proa, foco, puntos: [p1, p2, p3] };
  G.userData.capa = c => { J.visible = c === 0; D.visible = c > 0; const b = c > 3 ? U.uLuzB.value : 0; foco.intensity = 330 * b; p1.intensity = 26 * b; p2.intensity = 7 * b; p3.intensity = 14 * b; proa.intensity = c > 3 ? 1500 * b * U.uJuego.value : 0; luzI.intensity = I.visible ? (c > 3 ? 1.5 : 1.5) : 0; mV.emissiveIntensity = c > 3 ? 1.5 * b : .55; };
  return G;
}
