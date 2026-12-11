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

Máximo seis lentes WebGL, seis contornos de selección, ocho animaciones y un reflejo activo; sin bucle permanente. Los cambios de vista se identifican con las claves fijas de navegación, nunca con el contenido de las fichas. Sin capturar texto ni valores, el adaptador observa reemplazos directos del shell, el tema, la apertura del diálogo y la visibilidad de un aviso. Se suspenden los lienzos en ajustes, diálogos, pestaña oculta y vista individual. Proyección y pantalla de bloqueo quedan clásicas. No se cambia el modelo, la captura de notas, la navegación funcional, la lógica de confirmación, el cifrado, Dropbox, CSP ni el almacenamiento.

La capa se retira al escoger Clásico, con restauración de variables inline. Los botones de calificación, tablas, pupitres y controles sensibles no reciben animaciones elásticas ni óptica. Los cambios de app.js se limitan al identificador de caché v241; el inventario de recursos no cambia.

Validar ambas modalidades de Chromium/WebKit, incluida vista táctil, cambios de vista, menú nativo, interruptor, diálogo, degradación sin WebGL, movimiento reducido, reversibilidad y pruebas completas de aplicación/seguridad. Verificación visual manual en iPad físico pendiente.

### Afinado visual antes de la publicación

Se añaden hasta 24 acabados brillantes sobre controles visibles sin imagen propia. El reflejo de contacto conserva cualquier gradiente original. El interruptor de verano utiliza su único pomo nativo CSS (sin duplicarlo), con expansión al pulsarlo y transición elástica de posición. Las lentes mantienen el punto de partida durante todo el desplazamiento, incluso al volver a medir el layout; se limpian al terminar. Las ventanas emergentes de ajustes/menú admiten una ligera expansión si no contienen el foco; las de edición conservan geometría estable. Se retiran los estilos añadidos de los botones de notas y acciones sensibles, sin usar revert-layer sobre la hoja original.

**GlassActionButton**: la acción existente de añadir actividad extraescolar puede mostrar la gota separable original del motor cuando hay ancho suficiente (iPad/escritorio). La gota se reúne durante la pulsación; todo el botón abre el mismo formulario de siempre, sin confirmar ni guardar por sí mismo. La base opaca mantiene el color de acento y la legibilidad; el modo estrecho conserva el botón normal. No se asigna esta animación a guardar, borrar, bloquear, deshacer ni sincronizar.

**Sweep local**: un barrido de luz de 720 ms sobre la marca fija al cambiar de vista/tema, sin capturar el resto de la pantalla ni aplazar el cambio de tema. Es una adaptación CSS localizada; no es el GlassSweep global de la web. No se introduce una transición de pantalla que pueda fotografiar calificaciones.

La auditoría inicial de navegador detectó una espera de prueba prematura al cerrar Ajustes: el respaldo del estado suspendido podía confundirse con un respaldo GPU listo. Se distingue explícitamente suspended de fallback y se espera a la existencia de las superficies. CI rápida e independiente para la óptica, sin eliminar la auditoría completa, más capturas exclusivamente con cuaderno ficticio y una prueba real de WebGL2 desactivado.

La prueba visual rápida de 796e158 confirmó la reanudación de las superficies al cerrar ajustes, y detectó una regla de sombra más específica del skin académico en `.toolbar.class-toolbar`. La capa Cristal tiene ahora prioridad explícita solo para el relieve exterior de paneles y materiales de cabecera. La paleta, los bordes de calificación y las celdas no se sustituyen. Se conserva la prueba de sombra interior real, en vez de relajar su aserción.


## Pulido a partir de las capturas reales

Las ocho capturas de la CI visual de df2f4bd confirmaron el material óptico y la gota de acción en Chromium/WebKit. En WebKit, el selector de curso académico mostraba fondo claro nativo con texto blanco. Se fija un fondo oscuro y contraste blanco explícito en el select de la cabecera, conservando el menú del sistema; solo en Cristal. OLED utiliza fondo casi negro.

Se extiende el contorno móvil a materias, grupos y períodos/evaluación final. Se siguen las coordenadas del botón seleccionado, incluyendo botones anidados en el selector de períodos. Se utiliza el radio real de su borde (rectángulo de asignatura o cápsula de evaluación). No se registran estas superficies en WebGL ni se leen nombres, notas o IDs docentes: el movimiento se basa en el ordinal visual del botón seleccionado. Hasta seis contornos visibles y seis lentes WebGL; no se amplían los límites de captura. Se prueba el cambio de evaluación nativo y se mide el contraste de la cabecera en ambos motores.

La auditoría móvil de 0f9bb7c detectó desbordamiento al cambiar de 834 a 390 px con las nuevas lentes de contexto. La decoración se confina ahora en un span absoluto, inerte y con recorte propio (`contain:paint`), sin recortar los controles reales ni su foco. Se cancela el desplazamiento al redimensionar y se descarta la geometría anterior. Los grupos con scroll real conservan la selección nativa. Se mantiene la comprobación de ausencia de desbordamiento, con diagnóstico de geometría en caso de fallo. Los contornos y su capa se retiran por completo al regresar a Clásico.


## Tercera fase: GlassSwap y GlassToast en controles fijos

Se observa exclusivamente el span nativo de instalación/actualización dentro del menú Aplicación. Se guardan cinco estados visuales fijos y se anima el rótulo original al cambiar (380 ms, entrada de blur y elevación de GlassSwap, acotadas para mantener legibilidad). No hay spans por letra, duplicados accesibles ni cambios en el nombre/disabled o en el controlador de actualización; la transición se cancela con movimiento reducido, Clásico, cierre/página oculta o sustitución del shell. La llegada del aviso usa el resorte ARRIVE original de GlassToast (masa 1, rigidez 256, amortiguación 19.2). No se observa ni se copia contenido del cuaderno, ni se añaden recursos de red. Se conserva el shader y todos los recursos con procedencia fijada. Prueba numérica y de DOM nativo en Chromium/WebKit, con estados simulados exclusivamente en el banco de pruebas, sin solicitar instalación/actualización real. Caché v243, sin cambio del modelo ni el HTML autónomo. Pendiente CI completa.


## Cuarta fase: PULL óptico y paletas coherentes

Se porta la física original PULL validada en Syntaxis 0336d738 a la superficie DOM de AppNotas, conservando el shader MIT y sus fuentes byte a byte. El tirón con ratón/lápiz solo se admite en navegación fija, cambio de fecha/zoom y selector de vista del planificador; se deforma únicamente la lente, no el botón, zona de clic, foco ni contenido. No se aplica a la gota de acción, guardado, seguridad, notas, rúbricas, grupos/periodos o acciones sensibles. Se cancela al redimensionar, desplazar, ocultar, soltar o perder foco; el toque y los selectores de fecha son nativos. Los lienzos del tema anterior se ocultan por CSS antes de la siguiente evaluación, sin eliminar la base opaca ni la tinta. Se restauran contornos/lienzos si el DOM nativo los retira. Pruebas numéricas y de geometría en los dos navegadores con cuaderno ficticio, sin observadores nuevos de datos. Se actualiza la procedencia de la superficie y el manifiesto de integridad; caché v244. Pendiente CI completa.


## Quinta fase: reposo del motor y aislamiento de punteros

Se trasladan los dos bloques comunes de PULL/eventos nativos de Syntaxis bcc5067, validados en Chromium y WebKit. Los movimientos de ratón sin pulsación, las posiciones repetidas y las liberaciones de otros punteros no despiertan WebGL. Se mantiene la geometría del host y la pulsación ligada al puntero primario; se libera al perder foco. La capa de presentación no amplía las superficies elegibles, ni modifica operaciones, datos, foco o almacenamiento. Prueba numérica de release y contador de wake en la superficie compilada con datos ficticios: 30 movimientos inactivos más una liberación ajena no producen activaciones adicionales; se conserva el retorno elástico y el toque nativo. Fuentes MIT intactas; se actualizan procedencia, manifiesto y caché v245. Nueva CI pendiente. El contador mide solicitudes de activación, no autonomía energética real.


## Sexta fase: respuesta óptica a toques breves

Se trasladan los bloques táctiles de Syntaxis 602919d, ya validados en Chromium y WebKit. PULSE=.16 s de GlassLayer original, optativo solo en las mismas lentes PULL de navegación y planificador. Un toque completo en su región produce respuesta elástica aunque los dos eventos sucedan entre fotogramas, sin sintetizar clic, mover el botón, cambiar foco ni bloquear scroll. Cancelación al arrastrar más de 10 px, desplazar, perder foco, cambiar visibilidad, redimensionar, deshabilitar o reducir movimiento. No se amplía la lista de superficies elegibles; no se pulsa ni se lee ninguna operación o dato docente. Se mantienen los límites GPU, los modos nativos y el resorte de reposo optimizado. Prueba numérica y de geometría con dos eventos consecutivos en el mismo fotograma, cancelaciones y retorno al equilibrio. Fuentes MIT intactas; nueva caché v246 y manifiesto recalculado. Pendiente nueva CI y comprobación en iPad físico.


## Séptima fase: expansión decorativa del menú de ajustes

Se adapta la apertura MORPH de GlassPopover original (upstream MIT bd3f621, openSpeed 30/openDamping 1, crossSpeed 16/crossDamping .58, calmSpeed 12 y openDelay .1). El integrador local genera 40 muestras de los tres resortes; la expansión se limita al borde decorativo dentro del panel nativo, desde el tamaño del summary hacia el del menú. El contenido no se escala, desplaza, difumina ni captura. Es una adaptación CSS/WAAPI del perfil original, no un trasplante del shader de morph completo; WebGL sigue suspendido con ajustes abiertos. Una sola decoración aria-hidden/inert, sin duplicar texto ni foco; recorte paint, bounds, cancelación al cierre, scroll, resize, interacción, reducción de movimiento, cambio de estilo o desmontaje. El menú preserva el estado open y su scroll, incluso en iOS. Pruebas numéricas y de apertura real en Chromium/WebKit, con la geometría y opacidad del menú nativo intactas. Caché v247 y manifiesto de integridad; no se toca lógica docente ni datos. Rama reconciliada con el pulso táctil de #103; la candidata inicial de #102 superó las tres CI, pero esta combinación requiere repetirlas.

## Octava fase: menús nativos y GlassDialog

El MORPH de GlassPopover ya integrado se extiende a los pares reales Materias y grupos / group-actions-panel y + Nuevo de agenda / planner-create-options. Desaparece la transformación del panel interactivo completo: solo se expande un contorno de cristal inerte, recortado y anclado al summary nativo. En móvil, si el panel de grupos está en flujo, se le da posición relativa temporal únicamente si conserva su rectángulo; nunca se modifica su ancho ni el de los botones. Los tres menús suspenden el GPU mientras están abiertos. El diálogo #modal emplea ahora la curva de llegada exacta del GlassDialog upstream bd3f621 (21 muestras, .92→1, 600 ms) sobre su contorno, no sobre campos, textos o controles. Conserva foco, teclado, scroll, opacidad y área pulsable; sin capturas de DOM ni lectura de datos docentes. Limpieza al cierre, interacción, resize, scroll, tema, modo, pérdida de visibilidad y desmontaje. Se mantienen los resortes, las exclusiones y la selección originales. Pruebas numéricas y de aperturas reales en el cuaderno ficticio, a 390 y 834 px, Chromium y WebKit. Caché v248 y manifiesto de integridad recalculado. Pendiente CI completa y revisión; no se ha comprobado aún un iPad físico.
