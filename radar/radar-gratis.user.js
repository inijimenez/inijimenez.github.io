// ==UserScript==
// @name         Radar Cultural · Solo gratis
// @version      1.0
// @match        https://radarcultural.app/scan/*
// @run-at       document-start
// @sandbox      raw
// @grant        none
// @noframes
// ==/UserScript==
(() => {
  'use strict';
  const key = 'tm:radar:gratis';
  const active = localStorage.getItem(key) === '1';
  const free = e => /^(gratis|gratuit|free|de balde|entrada libre)/i.test(String(e.price ?? '').trim());
  let checked = false;
  let label;
  function refresh() {
    if (label) label.textContent = !active ? 'Solo gratis' :
      checked ? 'Solo gratis ✓' : 'Gratis · sin verificar';
  }
  // La app reúne [localidades, bloques de eventos] tras leer la caché o la red.
  // Filtramos una copia antes de que construya el mapa y la lista.
  if (active) {
    const all = Promise.all;
    Promise.all = function (items) {
      const result = all.call(this, items);
      if (this !== Promise || !Array.isArray(items) || items.length !== 2) return result;
      return result.then(pair => {
        const [towns, blocks] = pair;
        if (!Array.isArray(towns) || !Array.isArray(blocks) ||
            !blocks.every(Array.isArray)) return pair;
        const sample = blocks.find(b => b.length)?.[0];
        if (!sample || typeof sample !== 'object' ||
            !['id','title','lat','lng','end'].every(k => k in sample)) return pair;
        checked = true;
        refresh();
        return [towns, blocks.map(b => b.filter(free))];
      });
    };
  }
  function mount() {
    const box = document.createElement('label');
    box.style.cssText = 'position:fixed;right:10px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:9999;background:#123d35;color:white;border:1px solid white;border-radius:20px;padding:9px 13px;font:600 14px system-ui;cursor:pointer;display:flex;gap:6px;align-items:center';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = active;
    input.onchange = () => {
      localStorage.setItem(key, input.checked ? '1' : '0');
      location.reload();
    };
    label = document.createElement('span');
    refresh();
    box.append(input, label);
    document.body.append(box);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
