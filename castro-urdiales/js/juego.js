// El juego: física del pesquero, choques contra la costa real, bancos de ardora, lonja y temporal.
import * as THREE from 'three';
import { U } from './comun.js';
import { MAR, abrigo } from './mar.js';
import * as son from './audio.js';

export const LONJA = { x: -60, z: 140, r: 13 }, DURACION = 360, BODEGA = 120;
const VMAX = 8.2, CASCO = [[0, -6.9], [-1.1, -5], [1.1, -5], [-1.95, -1.5], [1.95, -1.5], [-1.9, 2], [1.9, 2], [-1.75, 5], [1.75, 5]];
// Caladeros sobre agua real: [x, z, fuera del abrigo]
const CALAS = [[330, 520, 0], [190, 425, 0], [20, 345, 0], [-25, 265, 0], [150, 590, 0], [560, 300, 1], [390, 120, 1], [230, -110, 1], [70, -215, 1], [520, -40, 1], [600, 540, 1], [430, 640, 1], [660, 130, 1]];
const PECES = [['sardina', 2.1, 0], ['verdel', 1.7, 0], ['cachón', 7.5, 0], ['bocarte', 3.4, 1], ['bonito', 6.2, 1], ['lubina', 11.5, 1]];
const lim = (a, b, x) => Math.min(b, Math.max(a, x)), NUDO = 1.944;

export class Juego {
  constructor(mundo, avisa) {
    this.m = mundo; this.avisa = avisa; this.gas = 0; this.timon = 0;
    const { W, H, suelo } = mundo.mapa0, n = W * H; let a = new Float32Array(n), b = new Float32Array(n); this.tierra = new Uint8Array(n);
    for (let i = 0; i < n; i++) a[i] = this.tierra[i] = suelo[i * 4] > 0 ? 1 : 0;
    for (let k = 0; k < 3; k++) { for (const [dx, dy] of [[1, W], [W, 1]]) { for (let i = 3 * W + 3; i < n - 3 * W - 3; i++) b[i] = (a[i - 3 * dx] + a[i - 2 * dx] + a[i - dx] + a[i] + a[i + dx] + a[i + 2 * dx] + a[i + 3 * dx]) / 7; [a, b] = [b, a]; } }
    this.suave = a; this.W = W; this.H = H; this.creaCarta(); this.creaEstela();
  }
  idx(x, z) { const i = this.m.mapa0.X(x) | 0, j = this.m.mapa0.Y(z) | 0; return i < 2 || j < 2 || i > this.W - 3 || j > this.H - 3 ? -1 : j * this.W + i; }
  empieza(libre) {
    Object.assign(this, { libre, x: LONJA.x, z: LONJA.z, psi: -2.42, u: 0, v: 0, r: 0, gas: 0, timon: 0, casco: 100, bodega: [], kg: 0, euros: 0, vendido: 0, t: DURACION, fin: null, gol: -9, red: 0, red0: null, temblor: 0, descarga: 0, tg: 0, ult: -9, sir: 8, dist: 0, hist: [] });
    this.bancos = []; for (let i = 0; i < 4; i++) this.nuevoBanco(i < 2 ? 0 : 1); this.estela.rastro.length = 0;
    this.avisa(libre ? 'Paseo libre. Suelta amarras y navega.' : 'Sigue el resplandor azul: es la ardora.', 6);
  }
  nuevoBanco(fuera = Math.random() > .4 ? 1 : 0) {
    const libres = CALAS.filter(c => c[2] === fuera && !this.bancos.some(b => b.c === c) && Math.hypot(c[0] - this.x, c[1] - this.z) > 45), c = libres[Math.random() * libres.length | 0]; if (!c) return;
    const p = PECES.filter(q => q[2] === fuera), a = Math.random(); this.bancos.push({ c, x: c[0] + (Math.random() - .5) * 24, z: c[1] + (Math.random() - .5) * 24, r: 17, pez: p[a < .45 ? 0 : a < .8 ? 1 : 2], kg: Math.round(fuera ? 24 + Math.random() * 24 : 14 + Math.random() * 12), w: 0 });
  }
  paso(dt) {
    if (this.fin) return; this.t -= this.libre ? 0 : dt; this.tg += dt; for (let k = 0; k < 2; k++) this.fisica(dt / 2);
    const vel = Math.hypot(this.u, this.v); this.temblor *= Math.exp(-dt * 4);
    MAR.uMar.value = this.libre ? .95 : .85 + .85 * (1 - this.t / DURACION); MAR.uVel.value = lim(0, 1, Math.abs(this.u) / 5.5);
    // pesca: despacio y encima de la ardora
    let cerca = null; for (const b of this.bancos) { b.w = Math.min(1, b.w + dt * .5); if (Math.hypot(b.x - this.x, b.z - this.z) < b.r) cerca = b; }
    if (cerca && this.kg < BODEGA) { if (vel < 2) { this.red = Math.min(1, this.red + dt / 4.5); if (this.red >= 1) { const kg = Math.min(cerca.kg, BODEGA - this.kg); this.bodega.push([cerca.pez, kg]); this.kg += kg; this.bancos.splice(this.bancos.indexOf(cerca), 1); this.nuevoBanco(); this.red = 0; son.pesca(); this.avisa(`${kg} kg de ${cerca.pez[0]} a bordo.${this.kg >= BODEGA ? ' Bodega llena: a la lonja.' : ''}`, 4); } } else if (this.tg - this.ult > 4) { this.avisa('Para el barco para echar la red.', 2.5); this.ult = this.tg; } }
    else { this.red = Math.max(0, this.red - dt); if (cerca && this.tg - this.ult > 5) { this.avisa('No cabe más. Vende en la lonja.', 3); this.ult = this.tg; } }
    // lonja: vender y reparar
    this.enLonja = Math.hypot(LONJA.x - this.x, LONJA.z - this.z) < LONJA.r;
    if (this.enLonja && vel < 1.6 && (this.kg || this.casco < 99.5)) { this.descarga += dt / 1.8; if (this.descarga >= 1) { this.descarga = 0; const v = Math.round(this.bodega.reduce((s, [p, k]) => s + p[1] * k, 0)), rep = Math.min(Math.round((100 - this.casco) * 1.2), this.euros + v); this.vendido += this.kg; this.euros += v - rep; this.casco = 100; this.bodega = []; this.kg = 0; son.venta(); this.avisa(v ? `Vendido por ${v} €.${rep ? ` Reparar el casco: ${rep} €.` : ''}` : `Casco reparado por ${rep} €.`, 4.5); } } else this.descarga = 0;
    if ((this.sir -= dt) < 0) { this.sir = 60; son.sirena(lim(.15, 1, 1 - Math.hypot(this.x + 5, this.z - 15) / 800)); }
    if (this.casco <= 0) { this.kg = 0; this.bodega = []; this.casco = 55; this.x = LONJA.x; this.z = LONJA.z; this.psi = -2.42; this.u = this.v = this.r = this.gas = 0; if (!this.libre) this.t -= 40; this.estela.rastro.length = 0; this.avisa('Vía de agua. Te han remolcado a puerto y has perdido la pesca.', 6); this.trasRemolque?.(); }
    if (!this.libre && this.t <= 0) { this.t = 0; this.fin = { euros: this.euros, kg: this.vendido, perdido: this.kg }; }
    this.sigueEstela(dt, vel);
  }
  fisica(dt) {
    const { u } = this, gas = this.gas; this.u += ((gas >= 0 ? gas : gas * .55) * 2.1 - u * Math.abs(u) * 2.1 / VMAX ** 2 * .8 - u * .052) * dt;
    const efi = lim(-1, 1, u / 3.2) * .62 + (gas > 0 ? gas * .24 : 0); this.r += (-this.timon * efi * .98 - this.r * 1.75) * dt; this.psi += this.r * dt;
    this.v += (this.r * u * .42 - this.v * 1.3) * dt;
    const s = Math.sin(this.psi), c = Math.cos(this.psi), ab = abrigo(this.x, this.z) - .3, der = Math.max(0, ab) * .16;           // la mar empuja un poco fuera del abrigo
    let vx = -s * this.u + c * this.v - .62 * der, vz = -c * this.u - s * this.v - .1 * der; this.x += vx * dt; this.z += vz * dt; this.dist += Math.hypot(vx, vz) * dt;
    // costa y muelles reales
    let hx = 0, hz = 0, n = 0; for (const [a, b] of CASCO) { const X = this.x + c * a + s * b, Z = this.z - s * a + c * b, i = this.idx(X, Z); if (i >= 0 && this.tierra[i]) { hx += this.suave[i - 2] - this.suave[i + 2]; hz += this.suave[i - 2 * this.W] - this.suave[i + 2 * this.W]; n++; } }
    if (n) { let l = Math.hypot(hx, hz); if (l < 1e-4) { hx = this.x - 100; hz = this.z - 350; l = -Math.hypot(hx, hz); } hx /= l; hz /= l; this.choca(hx, hz, vx, vz, .5 + n * .06, 4.2); }
    for (const q of this.m.fondeados) { const dx = this.x - q[0], dz = this.z - q[1]; if (dx * dx + dz * dz > 80) continue; for (const b of [-4.6, 0, 3.6]) { const X = this.x + s * b, Z = this.z + c * b, ex = X - q[0], ez = Z - q[1], d = Math.hypot(ex, ez); if (d < 3.1 && d > .01) { this.choca(ex / d, ez / d, vx, vz, .06, 3); q[0] -= ex / d * .22; q[1] -= ez / d * .22; } } }
    const B = [[this.x + 780, 1, 0], [800 - this.x, -1, 0], [this.z + 400, 0, 1], [780 - this.z, 0, -1]]; for (const [d, nx, nz] of B) if (d < 60) { this.x += nx * (60 - d) * .16 * dt; this.z += nz * (60 - d) * .16 * dt; if (this.tg - this.ult > 6) { this.avisa('Mar abierta: la corriente te devuelve. Vira hacia el faro.', 3); this.ult = this.tg; } }
  }
  choca(nx, nz, vx, vz, sale, k) {
    this.x += nx * sale * .5; this.z += nz * sale * .5; const vn = vx * nx + vz * nz; if (vn >= 0) return; vx -= nx * vn * 1.35; vz -= nz * vn * 1.35; const s = Math.sin(this.psi), c = Math.cos(this.psi); this.u = (-s * vx - c * vz) * .93; this.v = (c * vx - s * vz) * .93;
    const f = -vn; if (f > .9 && this.tg - (this.gol ?? -9) > .8) { this.gol = this.tg; this.casco = Math.max(0, this.casco - (f - .7) * k); this.temblor = Math.min(1, .25 + f * .14); son.golpe(f); navigator.vibrate?.(60); if (f > 2) this.avisa('¡Golpe en el casco!', 2); }
  }
  objetivo() {
    if (this.kg >= BODEGA || !this.bancos.length || (this.kg && !this.libre && this.t < 75)) return { ...LONJA, n: 'Lonja' };
    let b = null, d = 1e9; for (const q of this.bancos) { const e = Math.hypot(q.x - this.x, q.z - this.z); if (e < d) { d = e; b = q; } } return { x: b.x, z: b.z, n: 'Ardora' };
  }
  uniformes(m) {
    for (let i = 0; i < 6; i++) { const b = this.bancos[i]; b ? m.uBancos.value[i].set(b.x, b.z, b.r, b.w) : m.uBancos.value[i].w = 0; } m.uMuelle.value.set(LONJA.x, LONJA.z, LONJA.r, 1);
  }
  // ---- Estela: cintas con la trayectoria real, dibujadas en una textura que lee el mar
  creaEstela() {
    const N = 110, g = new THREE.BufferGeometry(), p = new THREE.BufferAttribute(new Float32Array(N * 6 * 3), 3), ix = []; for (let c = 0; c < 3; c++) for (let i = 0; i < N - 1; i++) { const a = (c * N + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', p); const uv = new THREE.BufferAttribute(new Float32Array(N * 6), 1); for (let i = 0; i < N * 6; i++) uv.array[i] = i % 2 ? 1 : -1; g.setAttribute('aL', uv); g.setIndex(ix);
    const un = { uC: { value: new THREE.Vector3(0, 0, 230) } }, mat = new THREE.ShaderMaterial({ uniforms: un, side: 2, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, vertexShader: 'attribute float aL; uniform vec3 uC; varying vec2 v; void main(){ v=vec2(aL,position.y); gl_Position=vec4((position.x-uC.x)/uC.z*2.,(position.z-uC.y)/uC.z*2.,0.,1.); }', fragmentShader: 'varying vec2 v; void main(){ gl_FragColor=vec4(v.y*smoothstep(1.,.35,abs(v.x)),0.,0.,1.); }' });
    const q = new THREE.Mesh(g, mat); q.frustumCulled = false; const esc = new THREE.Scene(); esc.add(q);
    this.estela = { N, g, p, un, esc, rastro: [], cam: new THREE.Camera(), rt: new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, depthBuffer: false }), ac: 0 };
  }
  sigueEstela(dt, vel) {
    const e = this.estela, s = Math.sin(this.psi), c = Math.cos(this.psi); for (const q of e.rastro) q.e += dt; e.ac += vel * dt; const nuevo = { x: this.x + s * 4.6, z: this.z + c * 4.6, px: c, pz: -s, w: Math.min(1, vel / 5), e: 0 };
    if (e.ac > 1.5 || !e.rastro.length) { e.ac = 0; e.rastro.unshift(nuevo); if (e.rastro.length > e.N - 1) e.rastro.pop(); } while (e.rastro.length && e.rastro[e.rastro.length - 1].e > 17) e.rastro.pop();
    const L = [nuevo, ...e.rastro], a = e.p.array; for (let k = 0; k < 3; k++) for (let i = 0; i < e.N; i++) { const q = L[Math.min(i, L.length - 1)], j = (k * e.N + i) * 6, viva = i < L.length ? 1 : 0, off = k ? (k === 1 ? 1 : -1) * (1.7 + q.e * 1.15) : 0, an = k ? .55 + q.e * .13 : 1.2 + q.e * .16, f = viva * q.w * (k ? .85 * Math.exp(-q.e * .28) : 1.05 * Math.exp(-q.e * .17)); for (const h of [0, 1]) { const o = off + (h ? an : -an), jj = j + h * 3; a[jj] = q.x + q.px * o; a[jj + 1] = f; a[jj + 2] = q.z + q.pz * o; } } e.p.needsUpdate = true;
  }
  dibujaEstela(r, m) { const e = this.estela; e.un.uC.value.set(this.x, this.z, 230); const f = r.getRenderTarget(); r.setRenderTarget(e.rt); r.clear(); r.render(e.esc, e.cam); r.setRenderTarget(f); m.tEst.value = e.rt.texture; m.uEst.value.copy(e.un.uC.value); }
  // ---- Radar, con la carta hecha de los mismos datos
  creaCarta() {
    const { W, H, X, Y } = this.m.mapa0, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); for (let i = 0; i < W * H; i++) { const t = this.tierra[i]; im.data.set(t ? [62, 72, 58, 255] : [0, 0, 0, 0], i * 4); } g.putImageData(im, 0, 0);
    g.fillStyle = '#b9ab84'; for (const q of this.m.D.volumenes) { g.beginPath(); for (let j = 0; j < q[9].length; j += 2) g.lineTo(X(q[9][j] / 10), Y(-q[9][j + 1] / 10)); g.fill(); } g.fillStyle = '#ffd27a'; for (const k of ['castillo', 'iglesia']) { const r = this.m.D[k]; g.beginPath(); for (let j = 0; j < r.length; j += 2) g.lineTo(X(r[j] / 10), Y(-r[j + 1] / 10)); g.fill(); } this.carta = c;
  }
  radar(cv, alcance = 210) {
    const g = cv.getContext('2d'), S = cv.width, R = S / 2 - 3, k = R / alcance, { W, H } = this, [x0, z0, an, al] = U.uCaja.value.toArray(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(S / 2, S / 2, R, 0, 7); g.fillStyle = '#062230'; g.fill(); g.clip(); g.translate(S / 2, S / 2); g.rotate(this.psi); g.scale(k, k); g.translate(-this.x, -this.z);
    g.drawImage(this.carta, x0, z0, an, al); g.lineWidth = 2 / k; g.strokeStyle = '#ffc46b'; g.beginPath(); g.arc(LONJA.x, LONJA.z, LONJA.r, 0, 7); g.stroke(); g.fillStyle = '#c9d6da'; for (const q of this.m.fondeados) g.fillRect(q[0] - 2, q[1] - 2, 4, 4);
    for (const b of this.bancos) { g.fillStyle = '#25e0df' + '88'; g.beginPath(); g.arc(b.x, b.z, b.r * (1 + .12 * Math.sin(this.tg * 4)), 0, 7); g.fill(); } g.restore();
    g.save(); g.translate(S / 2, S / 2); g.strokeStyle = '#7fd4d022'; g.lineWidth = S / 160; for (const f of [.5, 1]) { g.beginPath(); g.arc(0, 0, R * f, 0, 7); g.stroke(); }
    const marca = (x, z, col) => { const dx = x - this.x, dz = z - this.z, c = Math.cos(this.psi), s = Math.sin(this.psi), a = Math.atan2(dx * s + dz * c, dx * c - dz * s); if (Math.hypot(dx, dz) < alcance * .95) return; g.save(); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(R, 0); g.lineTo(R - S * .075, S * .045); g.lineTo(R - S * .075, -S * .045); g.fill(); g.restore(); };
    for (const b of this.bancos) marca(b.x, b.z, '#25e0df'); marca(LONJA.x, LONJA.z, '#ffc46b'); g.fillStyle = '#fff'; const q = S * .03; g.beginPath(); g.moveTo(0, -q * 1.7); g.lineTo(q, q * 1.2); g.lineTo(-q, q * 1.2); g.fill(); g.restore();
  }
  nudos() { return Math.abs(this.u) * NUDO; }
}
