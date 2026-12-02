# ElectroLab — Connecta, experimenta i descobreix l'electricitat

Aplicación web educativa (en catalán) para la unidad «Electricitat i circuits elèctrics» de Tecnologia i Digitalització de 2.º de ESO.
Es HTML + CSS + JavaScript (módulos ES) **sin dependencias ni paso de compilación**: los archivos se suben tal cual a GitHub Pages. Comparte el sistema de diseño con LabMecànic.

## Publicar en GitHub Pages

1. En github.com crea un repositorio nuevo y público, por ejemplo `electrolab`.
2. **Add file → Upload files** y arrastra **todo el contenido** de esta carpeta (no la carpeta en sí: `index.html` debe quedar en la raíz). Pulsa *Commit changes*.
3. **Settings → Pages → Build and deployment**: *Source* = «Deploy from a branch», *Branch* = `main`, carpeta `/ (root)`. Guarda.
4. En uno o dos minutos estará en `https://TU-USUARIO.github.io/electrolab/`.

Todas las rutas son relativas y la navegación usa `#/…`, así que funciona en un subdirectorio.
**Al actualizar archivos:** ejecuta `node tools/build-sw.mjs` antes de subirlos (actualiza la caché sin conexión).

## Ejecutar en local

```bash
python3 -m http.server 8000     # o: npm start
# abre http://localhost:8000
```

## Pruebas

```bash
npm test     # node --test tests/engine.test.mjs tests/content.test.mjs   (Node 18 o superior)
```

67 pruebas: las 13 pruebas físicas obligatorias del encargo (ley de Ohm 4,5 V/9 Ω → 0,5 A; potencia 0,9 W; serie y paralelo 12 V con 10 Ω y 20 Ω; mixto 6 Ω + 12∥12; circuito abierto; pulsadores NO y NT; dos conmutadores en las 4 combinaciones; tres puntos en las 8 combinaciones; motor reversible; consumo 2 kWh / 0,40 €; conservación de la potencia), 15 de funcionamiento incorrecto (cortocircuito, fuentes incompatibles, fuentes iguales en paralelo, pilas invertidas, amperímetro en paralelo, voltímetro en serie, ohmímetro con circuito alimentado, LED invertido y quemado, fusible, PIA térmico y magnético, nodos flotantes, pila agotada…) y pruebas de contenido: las 15 prácticas del taller se validan con su montaje de referencia (y fallan sin cables), las 21 averías funcionan una vez reparadas y los circuitos preparados se resuelven sin errores.

## Estructura

```
index.html · manifest.webmanifest · sw.js (PWA sin conexión) · icons/
css/base.css        Sistema de diseño compartido con LabMecànic (paleta propia de ElectroLab)
css/electro.css     Componentes de ElectroLab
js/app.js           Router por hash, cabecera, barra lateral, modo pizarra
js/state.js         Preferencias, progreso, circuitos y cuaderno (solo localStorage, con versión)
js/engine/          MOTOR ELÉCTRICO independiente de la interfaz (probado con Node)
  models.js         Modelos de cada componente (bornes, propiedades, estado, elementos equivalentes)
  solver.js         Análisis nodal, LED/zumbador iterativos, cortocircuitos, fusibles y PIA, instrumentos
  validate.js       Validación funcional (combinaciones de controles) para taller, retos y averías
  networks.js       Serie/paralelo y árboles de circuitos mixtos
art/parts.js        Símbolos SVG (normalizados y de los apuntes) y dibujos realistas de cada componente
art/detail.js       Vistas internas seccionadas (pulsadores, interruptor, conmutadores, fusible, PIA, bombilla, LED, pila, motor…)
lab/                Modelo compartido (CircuitModel), vista (CircuitView: realista/esquema/dual, corriente animada, capas), geometría
widgets/            Explorador de 4 vistas sincronizadas, mesa de trabajo de prácticas, clasificación arrastrable
views/b1…b8.js      Los ocho bloques del temario, con simulaciones integradas
views/…             Laboratorio, biblioteca, polímetro, demostraciones, taller, averías, retos, actividades, cuaderno, formulario, ajustes
scenes/             Generadores, escenas de vivienda, protección y seguridad, iluminación
data/               Contenido separado de la lógica: bloques, circuitos preparados, prácticas, averías, demostraciones, actividades, biblioteca
tests/              Pruebas automáticas
```

Para añadir un componente nuevo (relé, transistor, sensor…): modelo en `js/engine/models.js`, dibujos en `js/art/parts.js` (y opcionalmente `detail.js`) y una entrada en la paleta de `js/views/lab.js`. Todas las simulaciones lo podrán usar.

## Qué incluye

- **Motor de corriente continua real**: análisis nodal sobre la topología; interruptores, pulsadores y conmutadores cambian las conexiones efectivas; animaciones derivadas del estado calculado; nunca da resultados infinitos (los cortocircuitos se detectan y se recalculan con resistencias internas realistas).
- **Explorador sincronizado** (componente real · mecanismo interno · símbolo · circuito completo) para interruptor, pulsadores NO/NT, conmutador, conmutador de cruce, fusible, PIA, bombilla, LED, resistor, motor, zumbador y pila.
- **Laboratorio libre**: biblioteca, arrastrar y soltar, cables por arrastre o dos pulsaciones, nodos de unión, rotación, duplicado, deshacer/rehacer, zoom, selección múltiple, vista realista/esquema/dual, capas (corriente convencional, electrones, valores, tensiones, potencias, nudos), inspector, 18 circuitos preparados, guardar/abrir, JSON validado con versión, enlace para compartir (sin datos personales), SVG/PNG, impresión, «Desa al quadern».
- **Bloques 1-8** con simulaciones integradas, predicciones y teoría breve. Sentido real/convencional disponible en todos los simuladores de continua.
- Biblioteca de símbolos (26 fichas), polímetro virtual con resultados ocultos, 32 demostraciones, 15 prácticas (guiada / a partir de un esquema / a partir de un reto), 21 averías, 11 retos (incluido el gran reto final con varias soluciones válidas), 108 actividades autocorregibles con variantes numéricas y retroalimentación por tipo de error, cuaderno con impresión A4/PDF, formulario con calculadora.
- Niveles Visual · ESO · Avanzado, modo claro/oscuro, alto contraste, tamaño de texto, animaciones reducidas, teclado, alternativas al arrastre, lectura en voz alta en nivel Visual, sonido opcional con volumen, modo pizarra a pantalla completa.

## Modelos simplificados (indicados en la interfaz)

Bombilla y motor como resistencias constantes; LED con tensión umbral y resistencia dinámica; fusible y PIA con disparo térmico simplificado; placa solar y celda de limón con valores orientativos; corriente alterna, toma de tierra y cuadro eléctrico como demostraciones conceptuales (el constructor libre solo resuelve corriente continua).

## Privacidad

Sin cuentas, sin analítica, sin servidores ni claves API. Todo se guarda solo en el navegador de cada dispositivo.

## Correcciones respecto a los apuntes (se mantiene el enfoque curricular)

- **230 V**: los apuntes dicen que los enchufes «assoleixen valors màxims de 230 V». Es el **valor eficaz**; la tensión máxima instantánea es ≈ 325 V.
- **Tensión**: además de la «diferència de concentració d'electrons», se presenta como diferencia de potencial y energía por unidad de carga.
- **Velocidad de los electrones**: se distingue la velocidad de deriva (≈ mm/s) de la propagación de la señal.
- **Cargador del móvil**: se explica la cadena reducir–rectificar–filtrar–regular; muchos cargadores actuales usan convertidores conmutados en lugar de un transformador clásico.
- **Pilas en paralelo**: solo con pilas iguales y en el mismo estado; se suma la capacidad, no la tensión.
- **Cable de tierra**: no transporta corriente en funcionamiento normal; sí cuando hay un defecto. No elimina por sí solo el riesgo (necesita diferencial).
- **Dinamo de bicicleta**: muchos «dinamos» de bicicleta son en realidad pequeños alternadores.
- **Símbolos**: se ofrecen los normalizados (UNE-EN 60617) y, en interruptores, pulsadores y conmutadores, también la versión no normalizada de los apuntes. El conmutador de cruce se dibuja con la representación simplificada de los apuntes y se indica.
