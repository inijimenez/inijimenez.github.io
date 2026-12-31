// Montaje: misma escena, misma cámara y mismo instante para las siete capas.
import * as THREE from 'three';
import { U, cargaTexturas, creaRuido } from './comun.js';
import { creaMundo, puntosLuz } from './mundo.js';
import { creaBarco } from './barco.js';
import { creaMar, creaRocion, altura } from './mar.js';
import { Post, creaCielo, creaLluvia } from './post.js';

const $ = s => document.querySelector(s), DUR = 60, HFOV = 33;
const NOMBRES = ['El juguete', 'Olas procedurales', 'Texturas PBR', 'Reflejos', 'Luces con brillo', 'Luz volumétrica', 'Color de cine'];
const par = new URLSearchParams(location.search);
const A = new THREE.Vector3(170, 0, 330), B = new THREE.Vector3(65, 0, 180), DIR = B.clone().sub(A).normalize(), RUMBO = Math.atan2(-DIR.x, -DIR.z);
let capa = 6, t = +(par.get('t') ?? 30), pausa = par.has('fijo'), compara = false, desdeLuces = -99, reloj = 0, escala = 1, mundo, listo = false;

const lienzo = $('#escena'), r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1);
const esc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 9 / 16, .4, 2600), esp = new THREE.PerspectiveCamera(), post = new Post(r), corte = [new THREE.Plane(new THREE.Vector3(0, 1, 0), .05)];
const luna = new THREE.DirectionalLight('#a9c0ff', 1), hemi = new THREE.HemisphereLight('#7d95d8', '#4d5570', 1); luna.position.set(35, 55, 42); esc.add(luna, hemi);
let barco, mar, lluvia, rocion, cielo;

const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function fijaCapa(c, pleno) {                       // las luces se encienden por orden: barco, puerto y faro
  const e = pleno ? 99 : reloj - desdeLuces; U.uCapa.value = c;
  U.uLuzB.value = c > 3 ? ss(0, 1.8, e) : 0; U.uLuzP.value = c > 3 ? ss(1.6, 4, e) : 0; U.uLuzF.value = c > 3 ? ss(4, 5.2, e) : 0;
  luna.intensity = c > 3 ? .16 : c ? 1.9 : 1.6; hemi.intensity = c > 3 ? .16 : c ? 1.25 : 2.1;
  barco.userData.capa(c); lluvia.visible = c > 4; rocion.visible = c > 0;
}

const pos = new THREE.Vector3(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), mira = new THREE.Vector3(), qR = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
function flota(t, c) {                               // altura del agua en 10 puntos del casco: sube, cabecea y se inclina
  const s = t / DUR; pos.lerpVectors(A, B, s); let y = 0, ca = 0, ba = 0;
  if (c > 0) { const cs = Math.cos(RUMBO), sn = Math.sin(RUMBO); for (const z of [-5, -2.5, 0, 2.5, 4.6]) for (const x of [-1.6, 1.6]) { const h = altura(pos.x + cs * x + sn * z, pos.z - sn * x + cs * z, t); y += h / 10; ca += -h * z / 170; ba += h * x / 25.6; } }
  barco.position.set(pos.x, y * .9 + .02, pos.z); eu.set(ca * 1.05 + (c ? .02 : 0), RUMBO, ba * .85); barco.quaternion.setFromEuler(eu); barco.updateMatrixWorld(true); return { y, ca, ba };
}
function camara(t, f, asp) {
  const m = Math.sin(t * .83) * .5 + Math.sin(t * 1.37 + 1) * .5, n = Math.sin(t * .61 + 2);
  cam.position.copy(pos).addScaledVector(DIR, -20); cam.position.x += -DIR.z * -.9; cam.position.z += DIR.x * -.9; const b = altura(cam.position.x, cam.position.z, t);
  cam.position.y = 4.9 + b * .55 + m * .12;
  mira.copy(cam.position).addScaledVector(DIR, 50); mira.x += -DIR.z * 1.7 + n * .25; mira.z += DIR.x * 1.7; mira.y = cam.position.y - .6 + m * .35;
  cam.aspect = asp; cam.fov = 2 * Math.atan(Math.tan(HFOV * Math.PI / 360) / asp) * 180 / Math.PI; cam.lookAt(mira); cam.rotateZ(-f.ba * .22 + Math.sin(t * .7) * .008); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
const mS = new THREE.Matrix4(), P = new THREE.Vector3();
function espejo() {                                  // cámara simétrica bajo el agua
  const rot = new THREE.Matrix4().extractRotation(cam.matrixWorld); esp.position.copy(cam.position); esp.position.y *= -1;
  v.set(0, 0, -1).applyMatrix4(rot).add(cam.position); v.y *= -1; esp.up.set(0, 1, 0).applyMatrix4(rot); esp.up.y *= -1; esp.up.negate().negate(); esp.lookAt(v); esp.projectionMatrix.copy(cam.projectionMatrix); esp.projectionMatrixInverse.copy(cam.projectionMatrixInverse); esp.updateMatrixWorld(true);
  mar.visible = rocion.visible = false; const ll = lluvia.visible; lluvia.visible = false; r.clippingPlanes = corte; puntosLuz.alto.value = post.rt.esp.height;
  r.setRenderTarget(post.rt.esp); r.clear(); r.render(esc, esp); r.clippingPlanes = []; mar.visible = rocion.visible = true; lluvia.visible = ll;
  const m = mar.material.uniforms; m.tEspejo.value = post.rt.esp.texture; m.uMEsp.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(esp.projectionMatrix).multiply(esp.matrixWorldInverse);
}
function pinta(c, pleno) {
  const w = lienzo.width, h = lienzo.height; post.tam(w, h); U.uT.value = t; fijaCapa(c, pleno);
  const f = flota(t, c); camara(t, f, w / h); mundo.mueve(t, c);
  const L = barco.userData.luces, m = mar.material.uniforms, vo = post.mVo.uniforms, ll = lluvia.material.uniforms;
  L.foco.getWorldPosition(v); L.foco.target.getWorldPosition(v2); v2.sub(v).normalize(); for (const u of [m, vo, ll]) { u.uFoco.value.copy(v); u.uFocoD.value.copy(v2); }
  barco.localToWorld(P.set(0, 4, 2)); vo.uB.value.copy(P); ll.uB.value.copy(P); ll.uCam.value.copy(cam.position); L.puntos.forEach((p, i) => p.getWorldPosition(m.uLb.value[i]));
  m.uCentro.value.copy(cam.position); m.uGiro.value = Math.atan2(-(mira.x - cam.position.x), -(mira.z - cam.position.z)); m.uBar.value.set(pos.x, pos.z, DIR.x, DIR.z);
  const g = ss(.25, .8, -f.ca * 9 + .35); rocion.material.uniforms.uGolpe.value = g; rocion.position.copy(barco.position); rocion.quaternion.copy(barco.quaternion); rocion.material.uniforms.uAlto.value = h;
  const bb = barco.userData.bandera, ap = bb.geometry.attributes.position; for (let i = 0; i < ap.count; i++) ap.setZ(i, Math.sin(t * 6 - ap.getX(i) * 9) * .06 * (ap.getX(i) + .4)); ap.needsUpdate = true;
  cielo.position.copy(cam.position);
  if (c > 2) espejo(); puntosLuz.alto.value = h;
  const s = L.foco.shadow; if (s.map) { m.tSombra.value = vo.tSombra.value = s.map.texture; } m.uMS.value.copy(s.matrix); vo.uMS.value.copy(s.matrix);
  r.setRenderTarget(post.rt.e); r.clear(); r.render(esc, cam);
  if (s.map) vo.tSombra.value = s.map.texture;
  let sal = 0; for (const [a, d] of [[19.5, 4], [43, 4.5]]) if (t > a && t < a + d) sal = Math.max(sal, ss(a, a + .18, t) * (1 - ss(a + .4, a + d, t)));
  post.mFi.uniforms.uSal.value = c > 5 ? sal : 0; post.mFi.uniforms.uFund.value = pausa || compara || pleno ? 1 : ss(0, 1, t) * ss(DUR, DUR - 1, t); vo.uSem.value = pausa ? .37 : Math.random();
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
addEventListener('keydown', e => { if (e.key >= '0' && e.key <= '6') eligeCapa(+e.key); if (e.key === 'c') $('#comparar').click(); if (e.key === ' ' && e.target === document.body) { e.preventDefault(); $('#pausa').click(); } });

// Tocar un edificio enseña su ficha catastral
const rayo = new THREE.Raycaster(), USO = { '1_residential': 'Residencial', '2_agriculture': 'Agrario', '3_industrial': 'Industrial', '4_1_office': 'Oficinas', '4_2_retail': 'Comercial', '4_3_publicServices': 'Servicios públicos' };
let DAT;
lienzo.onclick = e => {
  const b = lienzo.getBoundingClientRect(); rayo.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
  const obj = []; mundo.grupo.traverse(o => { if (o.isMesh && !o.isInstancedMesh) obj.push(o); }); const h = rayo.intersectObjects(obj, false)[0], f = $('#ficha'); f.hidden = true; if (!h) return;
  let ref, pl; if (h.object.name === 'villa') { const i = h.object.geometry.userData.id[h.faceIndex], q = mundo.info[i]; ref = DAT.edificios[q.bi]; pl = q.pl; }
  else if (h.object.userData.hito) ref = DAT.edificios.find(x => x[0] === (h.object.userData.hito === 'iglesia' ? '2638401VP8023N' : '2738501VP8023N'));
  if (!ref) return; const hi = h.object.userData.hito, li = [hi === 'iglesia' ? 'Santa María de la Asunción' : hi ? 'Castillo-faro de Santa Ana' : USO[ref[1]] || 'Edificio', `Referencia catastral ${ref[0]}`, [pl && `${pl} ${pl > 1 ? 'plantas' : 'planta'} en este volumen`, ref[2] && `año ${ref[2]} según Catastro`].filter(Boolean).join(', ')];
  f.replaceChildren(...li.filter(Boolean).map((x, i) => { const p = document.createElement(i ? 'span' : 'strong'); p.textContent = x; return p; })); f.hidden = false;
};

// ---- Tamaño y ritmo: baja la resolución sola si el equipo no llega
function mide() {
  const W = innerWidth, H = innerHeight, asp = Math.min(9 / 16, Math.max(W / H, 9 / 20)), h = Math.min(H, W / asp), w = h * asp; $('#marco').style.width = w + 'px'; $('#marco').style.height = h + 'px';
  const alto = +(par.get('alto') || 0) || Math.min(1920, h * Math.min(devicePixelRatio, 2)) * escala, H2 = Math.round(alto), W2 = Math.round(alto * asp);
  if (lienzo.width !== W2 || lienzo.height !== H2) { r.setSize(W2, H2, false); sucio = true; if (compara && listo) haceFranjas(); }
}
addEventListener('resize', mide);
let ant = 0, cu = 0, ac = 0;
function bucle(now) {
  requestAnimationFrame(bucle); const real = (now - ant) / 1000, dt = Math.min(.1, real); ant = now; if (compara || document.hidden) return;
  if (pausa && !sucio) return; reloj += dt; if (!pausa) { t += dt; if (t >= DUR) t -= DUR; } sucio = false; pinta(capa, pausa);
  if (!pausa && !par.has('alto') && real < .35) {     // los saltos largos son del navegador en segundo plano, no del equipo
    ac += dt; if (++cu === 45) { const m = ac / cu; if (m > 1 / 27 && escala > .34) { escala *= m > 1 / 14 ? .68 : .84; mide(); } cu = ac = 0; } }
}

(async () => {
  let n = 0; const av = () => { $('#carga span').textContent = `${Math.round(++n / 23 * 100)} %`; };
  const J = u => fetch(u).then(x => x.json()).then(x => (av(), x)); const [D, TJ] = await Promise.all([J('datos/edificios.json'), J('datos/terreno.json'), cargaTexturas(av)]); DAT = D;
  U.uRuido.value = creaRuido(); mundo = await creaMundo(D, TJ); barco = creaBarco(); mar = creaMar(); lluvia = creaLluvia(); rocion = creaRocion(); cielo = creaCielo(); esc.add(mundo.grupo, barco, mar, lluvia, rocion, cielo);
  esc.traverse(o => { if (o.isMesh && !barco.getObjectById(o.id)) o.castShadow = false; });
  if (par.has('capa')) capa = +par.get('capa'); mide(); listo = true; ui(); $('#n-edif').textContent = new Set(D.volumenes.map(q => q[0])).size + 2; $('#n-vol').textContent = (D.volumenes.length + 2).toLocaleString('es-ES', { useGrouping: 'always' }); pinta(capa, pausa); $('#carga').remove();
  if (par.has('franjas')) { compara = true; ui(); haceFranjas(); } document.body.dataset.listo = 1; requestAnimationFrame(x => { ant = x; bucle(x); });
})().catch(e => { console.error(e); $('#carga').textContent = 'No se ha podido cargar la escena. Este navegador puede no tener WebGL 2; prueba con Chrome, Edge o Safari actualizado.'; });
