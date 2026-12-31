// Todo el sonido se sintetiza: motor, mar, lluvia, bocina, golpes y la sirena de niebla del faro (Morse C cada 60 s, como la real).
let X, M, nodo = {}, activo = true;
const ruido = (s = 2) => { const b = X.createBuffer(1, X.sampleRate * s, X.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = X.createBufferSource(); n.buffer = b; n.loop = true; return n; };
const gan = (v, a = M) => { const g = X.createGain(); g.gain.value = v; g.connect(a); return g; }, fil = (t, f, a, q = 1) => { const g = X.createBiquadFilter(); g.type = t; g.frequency.value = f; g.Q.value = q; g.connect(a); return g; };
export function enciende() {
  if (X) { X.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; X = new C(); M = X.createGain(); M.gain.value = activo ? .8 : 0; M.connect(X.destination);
  const gm = gan(0), lp = fil('lowpass', 260, gm, 2); nodo.gm = gm; nodo.lp = lp; nodo.os = [38, 57.4, 76.6].map((f, i) => { const o = X.createOscillator(); o.type = i ? 'sawtooth' : 'square'; o.frequency.value = f; o.connect(gan([.5, .3, .16][i], lp)); o.start(); return o; });
  const tr = X.createOscillator(); tr.frequency.value = 9; const tg = X.createGain(); tg.gain.value = .3; tr.connect(tg); const mod = gan(.7, lp); tg.connect(mod.gain); const rn = ruido(); rn.connect(fil('lowpass', 420, mod)); rn.start(); tr.start(); nodo.tr = tr;
  const mar = ruido(4); nodo.mar = gan(.05); mar.connect(fil('bandpass', 420, nodo.mar, .5)); mar.start(); const ag = ruido(3); nodo.agua = gan(0); ag.connect(fil('highpass', 1300, nodo.agua)); ag.start(); const ll = ruido(3); nodo.llu = gan(0); ll.connect(fil('bandpass', 3400, nodo.llu, .4)); ll.start();
}
export function silencia(v) { activo = !v; if (X) M.gain.setTargetAtTime(v ? 0 : .8, X.currentTime, .05); }
export function pausa(v) { if (X) v ? X.suspend() : X.resume(); }
export function ajusta(gas, vel, mar, lluvia, dentro) {
  if (!X) return; const t = X.currentTime, p = (n, v) => n.setTargetAtTime(v, t, .15), g = Math.abs(gas);
  nodo.os.forEach((o, i) => p(o.frequency, [38, 57.4, 76.6][i] * (1 + g * .75))); p(nodo.tr.frequency, 8 + g * 9); p(nodo.gm.gain, .075 + g * .11); p(nodo.lp.frequency, (dentro ? 170 : 240) + g * 330);
  p(nodo.mar.gain, (.03 + mar * .05) * (dentro ? .45 : 1)); p(nodo.agua.gain, Math.min(1, vel / 8) * .05 * (dentro ? .35 : 1)); p(nodo.llu.gain, lluvia ? (dentro ? .035 : .02) : 0);
}
const tono = (f, d, v, tipo = 'sawtooth', lp = 900, cu = 0) => { if (!X) return; const t = X.currentTime + cu, g = gan(0), l = fil('lowpass', lp, g), o = X.createOscillator(); o.type = tipo; o.frequency.value = f; o.connect(l); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .06); g.gain.setValueAtTime(v, t + d - .08); g.gain.linearRampToValueAtTime(0, t + d); o.start(t); o.stop(t + d + .05); };
export const bocina = () => { tono(185, 1.1, .2); tono(233, 1.1, .16); };
export const sirena = v => { let c = 0; for (const d of [2.5, 1, 2.5, 1]) { tono(118, d, .1 * v, 'sawtooth', 300, c); c += d + .75; } };
export const golpe = v => { if (!X) return; const g = gan(0), n = ruido(.5); n.connect(fil('lowpass', 190, g)); g.gain.setValueAtTime(Math.min(.9, .25 + v * .12), X.currentTime); g.gain.exponentialRampToValueAtTime(.001, X.currentTime + .5); n.start(); n.stop(X.currentTime + .5); };
export const pesca = () => [523, 659, 784].forEach((f, i) => tono(f, .22, .1, 'triangle', 3000, i * .1)), venta = () => [659, 784, 988, 1318].forEach((f, i) => tono(f, .18, .1, 'triangle', 4000, i * .08)), aviso = () => tono(330, .3, .12, 'triangle', 2000);
