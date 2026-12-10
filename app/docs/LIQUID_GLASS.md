# Cristal en AppNotas · segunda fase

Estilo de interfaz independiente de Claro, Oscuro y OLED, en Ajustes y copias → Apariencia. Clásico de fábrica; Automático respeta reducción de movimiento. Cristal explícito conserva material estático con movimiento reducido. Contraste reforzado, reducción de transparencia y colores forzados devuelven el estilo clásico. El HTML autónomo histórico no cambia.

## Componentes y alcance

- **Button / Button Group / Tabs:** motor WebGL2 MIT y resortes originales sobre hasta seis botones visibles de navegación y acciones fijas. Contorno móvil entre selecciones nativas de navegación, agenda y evaluación, incluso tras regenerar el shell y sin WebGL. Reflejo de puntero y respuesta elástica CSS en el resto de botones seguros.
- **Card / Badge:** materiales opacos con bordes brillantes, profundidad y entrada de paneles al cambiar de vista; avisos de guardado y progreso mantienen los colores semánticos.
- **Dialog / Popover / Dropdown / Menu / Accordion:** ventanas, panel de ajustes, creación en agenda, menús de grupos y acordeones con apertura por muelle; controles y foco nativos. Se anima solo una apertura solicitada, no todas las regeneraciones de la aplicación. Cierre nativo inmediato.
- **Input / Search / Select / Date Reel:** acabado de cristal en campos y selectores nativos, animación de cambio de fecha en agenda. El selector de fecha sigue siendo nativo; no se sustituye por un calendario o carrete de terceros.
- **Switch / Checkbox / Slider:** interruptor de horario de verano con lente CSS que se desplaza, preservando el checkbox y rol switch originales. Checkbox y range nativos conservan su semántica y color de acento. No se crean controles ficticios.
- **Toast:** entrada con el muelle original de pulsación/llegada; mensaje original, sin alterar su temporizador.
- **Action Button / Slide to Confirm / Sweep:** no se cambia la semántica de confirmaciones, ni se incorpora el lienzo de barrido global o un segundo motor three.js. Los botones seguros tienen la física real del motor; el resto, materiales CSS. Se evita separar la gota de una acción si puede ocultar su rótulo.

## Privacidad y rendimiento

Esta fase ya no utiliza el capturador de DOM real ni siquiera para la navegación. La sesión llama a la superficie óptica fijada con privateSnapshot, dos pintores de una textura matemática construida solo con colores, tema y geometría. Ignoran la raíz DOM. No se copian nombres, calificaciones, tablas, fotografías, tareas, rúbricas, contenido del diálogo ni respuestas a texturas. Se mantiene la procedencia y el código exacto de engine.js, surface.js y runtime.js, sin dependencias externas nuevas. No se añade backdrop-filter a contenido privado; el diálogo Cristal retira incluso el desenfoque previo de la cortina.

Máximo seis lentes WebGL, cuatro contornos de selección, ocho animaciones y un reflejo activo; sin bucle permanente. Los cambios de vista se identifican con las claves fijas de navegación, nunca con el contenido de las fichas. Sin capturar texto ni valores, el adaptador observa reemplazos directos del shell, el tema, la apertura del diálogo y la visibilidad de un aviso. Se suspenden los lienzos en ajustes, diálogos, pestaña oculta y vista individual. Proyección y pantalla de bloqueo quedan clásicas. No se cambia el modelo, la captura de notas, la navegación funcional, la lógica de confirmación, el cifrado, Dropbox, CSP ni el almacenamiento.

La capa se retira al escoger Clásico, con restauración de variables inline. Los botones de calificación, tablas, pupitres y controles sensibles no reciben animaciones elásticas ni óptica. Los cambios de app.js se limitan al identificador de caché v241; el inventario de recursos no cambia.

Validar ambas modalidades de Chromium/WebKit, incluida vista táctil, cambios de vista, menú nativo, interruptor, diálogo, degradación sin WebGL, movimiento reducido, reversibilidad y pruebas completas de aplicación/seguridad. Verificación visual manual en iPad físico pendiente.
