# Castro Urdiales, del juguete al realismo

Un pesquero entra de noche en el puerto de Castro Urdiales. Escena 3D con Three.js en siete capas (0 a 6), con los edificios reales del Catastro. No necesita compilación: es HTML y módulos de JavaScript.

Para verla en local hace falta un servidor (`python3 -m http.server`), porque los datos se cargan con `fetch`.

- `js/mundo.js`: villa, terreno, castillo-faro e iglesia
- `js/barco.js`, `js/mar.js`: el pesquero y las olas
- `js/comun.js`: materiales y texturas por capa
- `js/post.js`: cielo, lluvia, luz volumétrica, bloom y color
- `js/main.js`: cámara, capas, comparación e interfaz

Parámetros útiles: `?capa=3`, `?t=30` (segundo), `?fijo` (parado), `?franjas` (comparación), `?alto=900` (resolución).

## Fuentes

- Edificios: Dirección General del Catastro, servicio INSPIRE, municipio 39020 (fichero de agosto de 2026). Datos transformados. La altura se estima a partir del número de plantas.
- Relieve: MDT, © Instituto Geográfico Nacional.
- Costa, dársena, rompeolas y balizas: © colaboradores de OpenStreetMap, licencia ODbL.
- Texturas: Poly Haven, CC0.
- Three.js: licencia MIT (`lib/LICENSE-three.txt`).
- Idea de las siete capas: guía de @daniknows.ia.
