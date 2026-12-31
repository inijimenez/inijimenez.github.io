// Montaje: misma escena, misma cámara y mismo instante para las siete capas.
import * as THREE from 'three';
import { U, cargaTexturas, creaRuido } from './comun.js';
import { creaMundo, puntosLuz } from './mundo.js';
import { creaBarco } from './barco.js';
import { creaMar, creaRocion, altura, abrigo, MAR } from './mar.js';
import { Juego, LONJA, DURACION } from './juego.js';
import * as son from './audio.js';
import { Post, creaCielo, creaLluvia } from './post.js';

const $ = s => document.querySelector(s), DUR = 60, HFOV = 33;
const NOMBRES = ['El juguete', 'Olas procedurales', 'Texturas PBR', 'Reflejos', 'Luces con brillo', 'Luz volumétrica', 'Color de cine'];
const par = new URLSearchParams(location.search);
const A = new THREE.Vector3(170, 0, 330), B = new THREE.Vector3(65, 0, 180), DIR = B.clone().sub(A).normalize(); let RUMBO = Math.atan2(-DIR.x, -DIR.z); const DIR0 = DIR.clone(), RUMBO0 = RUMBO;
let modo = par.has('capa') || par.has('franjas') ? 'capas' : 'inicio', dentro = false, quieto = false; const vista = { yaw: 0, pit: 0, arr: false, suel: 9, giro: null };
let J, capa = 6, t = +(par.get('t') ?? 30), pausa = par.has('fijo'), compara = false, desdeLuces = -99, reloj = 0, escala = 1, mundo, listo = false;

const lienzo = $('#escena'), r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1);
const esc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 9 / 16, .4, 2600), esp = new THREE.PerspectiveCamera(), post = new Post(r), corte = [new THREE.Plane(new THREE.Vector3(0, 1, 0), .05)];
const luna = new THREE.DirectionalLight('#a9c0ff', 1), hemi = new THREE.HemisphereLight('#7d95d8', '#4d5570', 1); luna.position.set(35, 55, 42); esc.add(luna, hemi);
let barco, mar, lluvia, rocion, cielo;

const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function fijaCapa(c, pleno) {                       // las luces se encienden por orden: barco, puerto y faro
  const e = pleno ? 99 : reloj - desdeLuces; U.uCapa.value = c;
  U.uLuzB.value = c > 3 ? ss(0, 1.8, e) : 0; U.uLuzP.value = c > 3 ? ss(1.6, 4, e) : 0; U.uLuzF.value = c > 3 ? ss(4, 5.2, e) : 0;
  const ju = U.uJuego.value; luna.intensity = c > 3 ? .16 + ju * .2 : c ? 1.9 : 1.6; hemi.intensity = c > 3 ? .16 + ju * .28 : c ? 1.25 : 2.1;   // jugando se ve un poco más
  barco.userData.capa(c); lluvia.visible = c > 4; rocion.visible = c > 0;
}

const pos = new THREE.Vector3(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), mira = new THREE.Vector3(), qR = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
function flota(t, c) {                               // altura del agua en 10 puntos del casco: sube, cabecea y se inclina
  const s = t / DUR; if (modo === 'juego') pos.set(J.x, 0, J.z); else pos.lerpVectors(A, B, s); let y = 0, ca = 0, ba = 0;
  if (c > 0) { const cs = Math.cos(RUMBO), sn = Math.sin(RUMBO); for (const z of [-5, -2.5, 0, 2.5, 4.6]) for (const x of [-1.6, 1.6]) { const h = altura(pos.x + cs * x + sn * z, pos.z - sn * x + cs * z, t); y += h / 10; ca += -h * z / 170; ba += h * x / 25.6; } }
  const g = modo === 'juego' ? 1 : 0; barco.position.set(pos.x, y * .9 + .02, pos.z); eu.set(ca * 1.05 + (c ? .02 : 0) + (g ? J.u * .006 : 0), RUMBO, ba * .85 + (g ? J.r * J.u * -.035 : 0)); barco.quaternion.setFromEuler(eu); barco.updateMatrixWorld(true); return { y, ca, ba };
}
// Cámaras del juego: persecución por fuera y puesto del timonel por dentro. Arrastrar gira la vista.
const cj = { p: new THREE.Vector3(), giro: 0, q: new THREE.Quaternion() };
function camaraJuego(t, f, asp, dt) {
  vista.suel += dt; if (!vista.arr && vista.suel > 1.6) { const k = Math.exp(-dt * 2.2); vista.yaw *= k; vista.pit *= k; } const te = J.temblor * (matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1);
  cam.aspect = asp; cam.fov = asp < 1 ? 66 : 52; cam.near = dentro ? .08 : .4;
  if (dentro) {
    cam.position.copy(barco.localToWorld(v.set(0, 2.98, -.82))); eu.set(-.075 + vista.pit * .6, vista.yaw, 0); cam.quaternion.copy(barco.quaternion).multiply(qR.setFromEuler(eu)); mira.copy(v2.set(0, 0, -1).applyQuaternion(cam.quaternion)).multiplyScalar(50).add(cam.position);
  } else {
    if (vista.giro === null) { vista.giro = J.psi; } let d = J.psi - vista.giro; d = Math.atan2(Math.sin(d), Math.cos(d)); vista.giro += d * (1 - Math.exp(-dt * 2.4));
    const a = vista.giro + vista.yaw, D = asp < 1 ? 21 : 19, h = 7.4 + vista.pit * -9 + J.u * .06; cam.position.set(pos.x + Math.sin(a) * D, h + f.y * .3, pos.z + Math.cos(a) * D);
    let alt = 0; for (const k of [1, .75, .5]) { const [g, b] = mundo.suelo(pos.x + Math.sin(a) * D * k, pos.z + Math.cos(a) * D * k); alt = Math.max(alt, g, b); } vista.alt = (vista.alt || 0) + ((alt > .3 ? alt + 3.5 : 0) - (vista.alt || 0)) * (1 - Math.exp(-dt * 3)); cam.position.y = Math.max(cam.position.y, vista.alt, 1.6);
    mira.set(pos.x - Math.sin(a) * 9, 4.1, pos.z - Math.cos(a) * 9); cam.up.set(0, 1, 0); cam.lookAt(mira); cam.rotateZ(-f.ba * .12);
  }
  if (te > .01) { cam.position.x += Math.sin(t * 71) * te * .3; cam.position.y += Math.sin(t * 83) * te * .25; }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
function camara(t, f, asp) {
  const m = Math.sin(t * .83) * .5 + Math.sin(t * 1.37 + 1) * .5, n = Math.sin(t * .61 + 2);
  cam.position.copy(pos).addScaledVector(DIR, -20); cam.position.x += -DIR.z * -.9; cam.position.z += DIR.x * -.9; const b = altura(cam.position.x, cam.position.z, t);
  cam.position.y = 4.9 + b * .55 + m * .12;
  mira.copy(cam.position).addScaledVector(DIR, 50); mira.x += -DIR.z * 1.7 + n * .25; mira.z += DIR.x * 1.7; mira.y = cam.position.y - .6 + m * .35;
  cam.near = .4; cam.aspect = asp; cam.fov = asp > .5625 ? 55.5 : 2 * Math.atan(Math.tan(HFOV * Math.PI / 360) / asp) * 180 / Math.PI; cam.lookAt(mira); cam.rotateZ(-f.ba * .22 + Math.sin(t * .7) * .008); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
const P = new THREE.Vector3(); let par2 = false, moja = 0, ultSal = -9;
const rotE = new THREE.Matrix4();
function espejo() {                                  // cámara simétrica bajo el agua
  const rot = rotE.extractRotation(cam.matrixWorld); esp.position.copy(cam.position); esp.position.y *= -1;
  v.set(0, 0, -1).applyMatrix4(rot).add(cam.position); v.y *= -1; esp.up.set(0, 1, 0).applyMatrix4(rot); esp.up.y *= -1; esp.up.negate().negate(); esp.lookAt(v); esp.projectionMatrix.copy(cam.projectionMatrix); esp.projectionMatrixInverse.copy(cam.projectionMatrixInverse); esp.updateMatrixWorld(true);
  const pu = barco.userData.puente; if (dentro) pu.dentro(false); mar.visible = rocion.visible = false; const ll = lluvia.visible; lluvia.visible = false; r.clippingPlanes = corte; puntosLuz.alto.value = post.rt.esp.height;
  r.setRenderTarget(post.rt.esp); r.clear(); r.render(esc, esp); r.clippingPlanes = []; mar.visible = rocion.visible = true; lluvia.visible = ll; if (dentro) pu.dentro(true);
  const m = mar.material.uniforms; m.tEspejo.value = post.rt.esp.texture; m.uMEsp.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(esp.projectionMatrix).multiply(esp.matrixWorldInverse);
}
function pinta(c, pleno, dt = .016) {
  const ju = modo === 'juego'; U.uJuego.value = MAR.uAbr.value = ju ? 1 : 0; if (ju) { RUMBO = J.psi; DIR.set(-Math.sin(J.psi), 0, -Math.cos(J.psi)); } else { RUMBO = RUMBO0; DIR.copy(DIR0); }
  const w = lienzo.width, h = lienzo.height; post.tam(w, h); U.uT.value = t; fijaCapa(c, pleno);
  const f = flota(t, c); ju ? camaraJuego(t, f, w / h, dt) : camara(t, f, w / h); if (ju) { J.dibujaEstela(r, mar.material.uniforms); J.uniformes(mar.material.uniforms); } lluvia.material.uniforms.uDen.value = dentro ? 1 : 0; mundo.mueve(t, c);
  const L = barco.userData.luces, m = mar.material.uniforms, vo = post.mVo.uniforms, ll = lluvia.material.uniforms;
  L.foco.getWorldPosition(v); L.foco.target.getWorldPosition(v2); v2.sub(v).normalize(); for (const u of [m, vo, ll]) { u.uFoco.value.copy(v); u.uFocoD.value.copy(v2); }
  barco.localToWorld(P.set(0, 4, 2)); vo.uB.value.copy(P); ll.uB.value.copy(P); ll.uCam.value.copy(cam.position); L.puntos.forEach((p, i) => p.getWorldPosition(m.uLb.value[i]));
  L.proa.getWorldPosition(m.uFp.value); L.proa.target.getWorldPosition(v2); m.uFpD.value.copy(v2).sub(m.uFp.value).normalize();
  m.uCentro.value.copy(cam.position); m.uGiro.value = Math.atan2(-(mira.x - cam.position.x), -(mira.z - cam.position.z)); m.uBar.value.set(pos.x, pos.z, DIR.x, DIR.z);
  const g = ss(.25, .8, -f.ca * 9 + .35); rocion.material.uniforms.uGolpe.value = g; rocion.position.copy(barco.position); rocion.quaternion.copy(barco.quaternion); rocion.material.uniforms.uAlto.value = h;
  const bb = barco.userData.bandera, ap = bb.geometry.attributes.position; for (let i = 0; i < ap.count; i++) ap.setZ(i, Math.sin(t * 6 - ap.getX(i) * 9) * .06 * (ap.getX(i) + .4)); ap.needsUpdate = true;
  cielo.position.copy(cam.position);
  if (c > 2 && !(ju && escala < .75 && (par2 = !par2))) espejo();      // si el equipo va justo, el reflejo se renueva uno de cada dos fotogramas
  puntosLuz.alto.value = h;
  const s = L.foco.shadow; if (s.map) { m.tSombra.value = vo.tSombra.value = s.map.texture; } m.uMS.value.copy(s.matrix); vo.uMS.value.copy(s.matrix);
  r.setRenderTarget(post.rt.e); r.clear(); r.render(esc, cam);
  if (s.map) vo.tSombra.value = s.map.texture;
  let sal = 0; for (const [a, d] of [[19.5, 4], [43, 4.5]]) if (t > a && t < a + d) sal = Math.max(sal, ss(a, a + .18, t) * (1 - ss(a + .4, a + d, t)));
  if (ju) { moja = Math.max(0, moja - dt * .55); const golpea = f.ca < -.075 && J.u > 3.5 && abrigo(pos.x, pos.z) > .8; if (golpea && reloj - ultSal > 7) { moja = .8; ultSal = reloj; } sal = moja; }
  post.mFi.uniforms.uMoja.value = ju && dentro ? 1 : 0; post.mFi.uniforms.uSal.value = c > 5 ? sal : 0; post.mFi.uniforms.uFund.value = ju || pausa || compara || pleno ? 1 : ss(0, 1, t) * ss(DUR, DUR - 1, t); vo.uSem.value = pausa ? .37 : Math.random();
  post.fin(cam);
}

// ---- Comparación: siete franjas del mismo instante
const comp = $('#franjas');
function haceFranjas() {
  const w = lienzo.width, h = lienzo.height, g = comp.getContext('2d'); comp.width = w; comp.height = h;
  for (let k = 0; k < 7; k++) { pinta(k, true); const a = Math.round(w * k / 7), b = Math.round(w * (k + 1) / 7); g.drawImage(lienzo, a, 0, b - a, h, a, 0, b - a, h); }
  g.globalCompositeOperation = 'lighter'; for (let k = 1; k < 7; k++) { const x = w * k / 7, an = w * .012, q = g.createLinearGradient(x - an, 0, x + an, 0); q.addColorStop(0, 'rgba(255,190,110,0)'); q.addColorStop(.42, 'rgba(255,190,110,.35)'); q.addColorStop(.5, 'rgba(255,248,230,1)'); q.addColorStop(.58, 'rgba(255,190,110,.35)'); q.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = q; g.fillRect(x - an, 0, an * 2, h); }
  g.globalCompositeOperation = 'source-over';
}

// ---- Interfaz
const chips = $('#capas'); chips.innerHTML = NOMBRES.map((n, i) => `<button id="capa-${i}" aria-label="Capa ${i}: ${n}">${i}</button>`).join('');
function ui() { NOMBRES.forEach((_, i) => $('#capa-' + i).setAttribute('aria-pressed', !compara && i === capa)); $('#comparar').setAttribute('aria-pressed', compara); $('#titulo').textContent = compara ? 'De la capa 0 a la 6, en el mismo instante' : `Capa ${capa}. ${NOMBRES[capa]}`; $('#pausa').textContent = pausa ? 'Seguir' : 'Pausar'; $('#pausa').disabled = compara; comp.hidden = !compara; $('#ficha').hidden = true; }
function eligeCapa(c) { if (c > 3 && (capa < 4 || compara) && !pausa) desdeLuces = reloj; else if (pausa) desdeLuces = -99; capa = c; compara = false; sucio = true; ui(); }
let sucio = true;
chips.onclick = e => { const b = e.target.closest('button'); if (b) eligeCapa(+b.id.slice(5)); };
$('#comparar').onclick = () => { compara = !compara; if (compara) { const s = comp.getContext('2d'); ui(); requestAnimationFrame(haceFranjas); } sucio = true; ui(); };
comp.onclick = e => eligeCapa(Math.min(6, Math.floor((e.offsetX / comp.clientWidth) * 7)));
$('#pausa').onclick = () => { pausa = !pausa; sucio = true; ui(); };
$('#info').onclick = () => $('#datos').showModal(); $('#cerrar').onclick = () => $('#datos').close();
addEventListener('keydown', e => { if (modo !== 'capas') return; if (e.key >= '0' && e.key <= '6') eligeCapa(+e.key); if (e.key === 'c') $('#comparar').click(); if (e.key === ' ' && e.target === document.body) { e.preventDefault(); $('#pausa').click(); } });

// Tocar un edificio enseña su ficha catastral
const rayo = new THREE.Raycaster(), USO = { '1_residential': 'Residencial', '2_agriculture': 'Agrario', '3_industrial': 'Industrial', '4_1_office': 'Oficinas', '4_2_retail': 'Comercial', '4_3_publicServices': 'Servicios públicos' };
let DAT;
lienzo.onclick = e => {
  if (modo === 'inicio' || vista.movio) return; if (dentro) return;
  const b = lienzo.getBoundingClientRect(); rayo.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
  const obj = []; mundo.grupo.traverse(o => { if (o.isMesh && !o.isInstancedMesh) obj.push(o); }); const h = rayo.intersectObjects(obj, false)[0], f = $('#ficha'); f.hidden = true; if (!h) return;
  let ref, pl; if (h.object.name === 'villa') { const i = h.object.geometry.userData.id[h.faceIndex], q = mundo.info[i]; ref = DAT.edificios[q.bi]; pl = q.pl; }
  else if (h.object.userData.hito) ref = DAT.edificios.find(x => x[0] === (h.object.userData.hito === 'iglesia' ? '2638401VP8023N' : '2738501VP8023N'));
  if (!ref) return; const hi = h.object.userData.hito, li = [hi === 'iglesia' ? 'Santa María de la Asunción' : hi ? 'Castillo-faro de Santa Ana' : USO[ref[1]] || 'Edificio', `Referencia catastral ${ref[0]}`, [pl && `${pl} ${pl > 1 ? 'plantas' : 'planta'} en este volumen`, ref[2] && `año ${ref[2]} según Catastro`].filter(Boolean).join(', ')];
  f.replaceChildren(...li.filter(Boolean).map((x, i) => { const p = document.createElement(i ? 'span' : 'strong'); p.textContent = x; return p; })); f.hidden = false;
};

// ---- Tamaño y ritmo: baja la resolución sola si el equipo no llega
function mide() {
  const W = innerWidth, H = innerHeight, asp = modo === 'capas' ? Math.min(9 / 16, Math.max(W / H, 9 / 20)) : W / H, h = Math.min(H, W / asp), w = h * asp; $('#marco').style.width = w + 'px'; $('#marco').style.height = h + 'px';
  const alto = +(par.get('alto') || 0) || Math.min(modo === 'capas' ? 1920 : 1280, h * Math.min(devicePixelRatio, 2)) * escala, H2 = Math.round(alto), W2 = Math.round(alto * asp);
  if (lienzo.width !== W2 || lienzo.height !== H2) { r.setSize(W2, H2, false); sucio = true; if (compara && listo) haceFranjas(); }
}
addEventListener('resize', mide);
let ant = 0, cu = 0, ac = 0, tR = 0;
function bucle(now) {
  requestAnimationFrame(bucle); const real = (now - ant) / 1000, dt = Math.min(.1, real); ant = now; if (compara || document.hidden) return;
  if ((pausa || quieto) && !sucio) return; reloj += dt;
  if (modo === 'juego') { if (!quieto) { t += dt; mandos(dt); J.paso(dt); if (J.fin) termina(); } } else if (!pausa) { t += dt; if (t >= DUR) t -= DUR; }
  sucio = false; pinta(capa, pausa && modo === 'capas', dt); if (modo === 'juego') panel(dt);
  if (!pausa && !quieto && !par.has('alto') && real < .35) {     // los saltos largos son del navegador en segundo plano, no del equipo
    ac += dt; if (++cu === 45) { const m = ac / cu, su = modo === 'juego' ? .42 : .34; if (m > 1 / 27 && escala > su) { escala = Math.max(su, escala * (m > 1 / 14 ? .68 : .84)); mide(); } else if (m > 1 / 20 && modo === 'juego' && capa > 4) { capa = 4; avisa('He bajado a la capa 4 para que vaya fluido. Puedes cambiarla en el menú.', 5); marcaAspecto(); } cu = ac = 0; } }
}

// ---- El juego: mandos, panel y pantallas
const tecla = {}, tact = { tim: 0, tiene: false }; let avT = 0;
const avisa = (x, s = 3) => { const a = $('#aviso'); a.textContent = x; a.hidden = false; avT = s; };
const TEC = { ArrowLeft: 'i', a: 'i', A: 'i', ArrowRight: 'd', d: 'd', D: 'd', ArrowUp: 's', w: 's', W: 's', ArrowDown: 'b', s: 'b', S: 'b' };
addEventListener('keydown', e => { if (modo !== 'juego' || $('dialog[open]')) return; if (TEC[e.key]) { tecla[TEC[e.key]] = true; e.preventDefault(); } else if (e.repeat) return; else if (e.key === 'v' || e.key === 'V') cambiaVista(); else if (e.key === ' ') { e.preventDefault(); son.bocina(); } else if (e.key === 'Escape') { e.preventDefault(); abreMenu(); } });
addEventListener('keyup', e => { if (TEC[e.key]) tecla[TEC[e.key]] = false; }); addEventListener('blur', () => { for (const k in tecla) tecla[k] = false; });
function mandos(dt) {
  const q = tact.tiene ? tact.tim : (tecla.d ? 1 : 0) - (tecla.i ? 1 : 0); J.timon += (q - J.timon) * (1 - Math.exp(-dt * 6)); const g = (tecla.s ? 1 : 0) - (tecla.b ? 1 : 0); if (g) { const a = J.gas; J.gas = Math.min(1, Math.max(-1, a + g * dt * 1.1)); if (a && Math.sign(a) !== Math.sign(J.gas)) J.gas = 0; }
}
const arrastra = (el, mueve, suelta) => { let id = null; el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { el.setPointerCapture(id); } catch {} mueve(e, true); e.preventDefault(); }); el.addEventListener('pointermove', e => { if (e.pointerId === id) mueve(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (e.pointerId === id) { id = null; suelta(e); } }); };
arrastra($('#timon'), e => { const b = $('#timon').getBoundingClientRect(); tact.tiene = true; tact.tim = Math.max(-1, Math.min(1, (e.clientX - b.left - b.width / 2) / (b.width * .38))); }, () => { tact.tiene = false; tact.tim = 0; });
arrastra($('#gas'), e => { const b = $('#gas').getBoundingClientRect(); let g = 1 - (e.clientY - b.top - 16) / (b.height - 32) * 1.6; g = Math.max(-.6, Math.min(1, g)); J.gas = Math.abs(g) < .09 ? 0 : g < 0 ? g / .6 : g; }, () => {});
{ let x0 = 0, y0 = 0, y1 = 0, p1 = 0; arrastra(lienzo, (e, ini) => { if (modo !== 'juego') return; if (ini) { x0 = e.clientX; y0 = e.clientY; y1 = vista.yaw; p1 = vista.pit; vista.movio = false; vista.arr = true; return; } if (Math.hypot(e.clientX - x0, e.clientY - y0) > 7) vista.movio = true; if (vista.movio) { vista.yaw = y1 + (e.clientX - x0) * (dentro ? .0052 : -.0065); vista.pit = Math.max(-.7, Math.min(.55, p1 + (e.clientY - y0) * (dentro ? .004 : -.0035))); } }, () => { vista.arr = false; vista.suel = 0; }); }
function cambiaVista(v = !dentro) { dentro = v; barco.userData.puente.dentro(v); vista.yaw = vista.pit = 0; $('#vista').textContent = v ? 'Salir fuera' : 'A la cabina'; sucio = true; }
$('#vista').onclick = () => cambiaVista(); $('#bocina').onclick = () => son.bocina();
const mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, pon = (id, x) => { const e = $(id); if (e.textContent !== x) e.textContent = x; };
function panel(dt) {
  avT -= dt; if (avT < 0 && !$('#aviso').hidden) $('#aviso').hidden = true; const p = barco.userData.puente; p.rueda.rotation.z = -J.timon * 2.6; p.palanca.rotation.x = -J.gas * .75; p.aguja.rotation.z = -J.psi; p.limpia.rotation.z = Math.sin(t * 2.6) * .85;
  $('#rueda').style.transform = `rotate(${J.timon * 130}deg)`; $('#pomo').style.top = `${16 + (1 - (J.gas < 0 ? J.gas * .6 : J.gas)) / 1.6 * ($('#gas').clientHeight - 32)}px`;
  if ((tR -= dt) > 0) return; tR = .1; J.radar($('#radar')); if (dentro) { J.radar(p.cvR, 260); p.txR.needsUpdate = true; }
  pon('#reloj', J.libre ? 'Paseo libre' : mm(J.t)); $('#reloj').classList.toggle('poco', !J.libre && J.t < 60); pon('#euros', `${J.euros} €`); pon('#kilos', `${J.kg} de 120 kg`); pon('#nudos', J.nudos().toFixed(1).replace('.', ',')); $('#casco i').style.width = J.casco + '%'; $('#casco').classList.toggle('mal', J.casco < 40);
  const o = J.objetivo(), d = Math.hypot(o.x - J.x, o.z - J.z); pon('#rumbo', J.red > .02 ? 'Subiendo la red' : J.descarga ? 'Descargando en la lonja' : `${o.n} a ${Math.round(d / 5) * 5} m`); const pr = J.red > .02 ? J.red : J.descarga; $('#red').hidden = !pr; $('#red i').style.width = pr * 100 + '%';
  son.ajusta(J.gas, Math.abs(J.u), abrigo(J.x, J.z), capa > 4, dentro);
}
const pantalla = m => { modo = m; document.body.dataset.modo = m; mide(); sucio = true; };
function zarpa(libre) { son.enciende(); cu = ac = 0; if (capa < 4) capa = 6; capa = Math.max(capa, 4); desdeLuces = -99; compara = pausa = quieto = false; comp.hidden = true; $('#ficha').hidden = true; J.empieza(libre); vista.giro = null; post.pasos(true); pantalla('juego'); cambiaVista(false); marcaAspecto(); $('#nav').hidden = libre && false; }
function abreMenu() { if (modo !== 'juego') return; quieto = true; son.pausa(true); $('#menu').showModal(); }
$('#menu').addEventListener('close', () => { if (modo === 'juego') { quieto = false; son.pausa(false); } });
$('#b-menu').onclick = abreMenu; $('#seguir').onclick = () => $('#menu').close(); $('#reinicia').onclick = () => { const l = J.libre; $('#menu').close(); zarpa(l); };
const aInicio = () => { son.pausa(true); cambiaVista(false); post.pasos(false); capa = 6; quieto = pausa = compara = false; comp.hidden = true; desdeLuces = -99; t = 24; pantalla('inicio'); mejor(); };
$('#salir').onclick = () => { modo = 'inicio'; $('#menu').close(); aInicio(); }; document.addEventListener('visibilitychange', () => { if (document.hidden && modo === 'juego' && !J.fin && !$('dialog[open]')) abreMenu(); });
$('#pescar').onclick = () => zarpa(false); $('#libre').onclick = () => zarpa(true); $('#ver').onclick = () => { capa = 6; t = 24; pantalla('capas'); ui(); }; $('#volver').onclick = aInicio;
let mudo = false; $('#sonido').onclick = () => { mudo = !mudo; son.silencia(mudo); $('#sonido').textContent = mudo ? 'Activar sonido' : 'Quitar sonido'; };
$('#aspecto').innerHTML = NOMBRES.map((n, i) => `<button id="asp-${i}" aria-label="Capa ${i}: ${n}">${i}</button>`).join(''); const marcaAspecto = () => { NOMBRES.forEach((_, i) => $('#asp-' + i).setAttribute('aria-pressed', i === capa)); $('#asp-n').textContent = NOMBRES[capa]; };
$('#aspecto').onclick = e => { const b = e.target.closest('button'); if (b) { capa = +b.id.slice(4); desdeLuces = -99; sucio = true; marcaAspecto(); } };
const guarda = v => { try { if (v !== undefined) localStorage.setItem('castro-pesca-mejor', v); return +localStorage.getItem('castro-pesca-mejor') || 0; } catch { return 0; } }, mejor = () => { const m = guarda(); $('#mejor').textContent = m ? `Tu mejor noche: ${m} €` : ''; };
function termina() { quieto = true; son.aviso(); const f = J.fin, m = guarda(), nuevo = f.euros > m; if (nuevo) guarda(f.euros); $('#f-euros').textContent = `${f.euros} €`; $('#f-txt').textContent = `Has vendido ${f.kg} kg en la lonja.${f.perdido ? ` Te has quedado con ${f.perdido} kg a bordo sin vender.` : ''} ${nuevo ? 'Es tu mejor noche.' : `Tu mejor noche sigue siendo de ${m} €.`}`; $('#fin').showModal(); }
$('#otra').onclick = () => { $('#fin').close(); zarpa(false); }; $('#f-salir').onclick = () => { $('#fin').close(); aInicio(); }; $('#fin').addEventListener('cancel', e => { e.preventDefault(); $('#f-salir').click(); });

(async () => {
  let n = 0; const av = () => { $('#carga span').textContent = `${Math.round(++n / 23 * 100)} %`; };
  const lee = u => fetch(u).then(x => x.json()).then(x => (av(), x)); const [D, TJ] = await Promise.all([lee('datos/edificios.json'), lee('datos/terreno.json'), cargaTexturas(av)]); DAT = D;
  U.uRuido.value = creaRuido(); mundo = await creaMundo(D, TJ); barco = creaBarco(); mar = creaMar(); lluvia = creaLluvia(); rocion = creaRocion(); cielo = creaCielo(); J = new Juego(mundo, avisa); esc.add(mundo.grupo, barco, mar, lluvia, rocion, cielo);
  esc.traverse(o => { if (o.isMesh && !barco.getObjectById(o.id)) o.castShadow = false; });
  if (par.has('capa')) capa = +par.get('capa'); document.body.dataset.modo = modo; mejor(); mide(); listo = true; ui(); $('#n-edif').textContent = new Set(D.volumenes.map(q => q[0])).size + 2; $('#n-vol').textContent = (D.volumenes.length + 2).toLocaleString('es-ES', { useGrouping: 'always' }); pinta(capa, pausa); $('#carga').remove();
  if (par.has('franjas')) { compara = true; ui(); haceFranjas(); } document.body.dataset.listo = 1; window.castro = { get juego() { return J; }, zarpa, cambiaVista, pon: c => { capa = c; }, LONJA, tiempo: () => t }; requestAnimationFrame(x => { ant = x; bucle(x); });
})().catch(e => { console.error(e); $('#carga').textContent = 'No se ha podido cargar la escena. Este navegador puede no tener WebGL 2; prueba con Chrome, Edge o Safari actualizado.'; });
