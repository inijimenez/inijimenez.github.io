# Ardora: pesca nocturna en Castro Urdiales

Juego 3D con Three.js: gobiernas un pesquero por el puerto de Castro Urdiales, desde fuera o desde la cabina, entre los edificios reales del Catastro. También incluye la escena original en siete capas, del juguete al cine. No necesita compilación: es HTML y módulos de JavaScript.

Para verla en local hace falta un servidor (`python3 -m http.server`), porque los datos se cargan con `fetch`.

- `js/mundo.js`: villa, terreno, castillo-faro e iglesia
- `js/barco.js`, `js/mar.js`: el pesquero y las olas
- `js/comun.js`: materiales y texturas por capa
- `js/post.js`: cielo, lluvia, luz volumétrica, bloom y color
- `js/juego.js`: física, choques, pesca, lonja y radar
- `js/audio.js`: sonido sintetizado
- `js/main.js`: cámaras, mandos, capas, comparación e interfaz

Mandos: flechas o WASD, `V` cambia de vista, espacio toca la bocina, `Esc` pausa. En el móvil, timón y palanca en pantalla.

Parámetros útiles: `?capa=3`, `?t=30` (segundo), `?fijo` (parado), `?franjas` (comparación), `?alto=900` (resolución).

## Fuentes

- Edificios: Dirección General del Catastro, servicio INSPIRE, municipio 39020 (fichero de agosto de 2026). Datos transformados. La altura se estima a partir del número de plantas.
- Relieve: MDT, © Instituto Geográfico Nacional.
- Costa, dársena, rompeolas y balizas: © colaboradores de OpenStreetMap, licencia ODbL.
- Texturas: Poly Haven, CC0.
- Three.js: licencia MIT (`lib/LICENSE-three.txt`).
- Idea de las siete capas: guía de @daniknows.ia.
