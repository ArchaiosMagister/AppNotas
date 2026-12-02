# AppNotas Física y Química — R0.13 candidata

## Cambios de R0.13
- Aviso de evaluación cerrada visible en Cuaderno, Cálculos y Competencias, con acceso directo a la revisión/reapertura. Las notas numéricas quedan de solo lectura y los controles de modificación del período están desactivados. Rúbricas y faltas permanecen consultables, sin botones de guardado; las acciones NP/AJ están desactivadas. Las observaciones no forman parte del cálculo y conservan su tratamiento anterior.
- Si otra evaluación de la clase está cerrada, se avisa de las restricciones de los cambios generales y se bloquean la importación/alta de alumnado y el redondeo general en la tabla. Los períodos y grupos abiertos siguen funcionando. Se conserva el control transaccional original; las restricciones de interfaz no lo sustituyen. Reapertura: se rechaza una confirmación obsoleta si el cuaderno ha cambiado.
- Operaciones colectivas: la selección de destinatarios indica y deshabilita grupos con cierre incompatible (período al compartir actividad; cualquiera al copiar programación). Si ninguno es elegible, avisa sin abrir un diálogo vacío. La comprobación de destino se repite al confirmar.
- Importación CSV: admite equivalencias explícitas de clase completa como 3B, 3.º B y 3 ESO B. Prioridad al nombre exacto; se rechazan variantes históricas ambiguas, y no se infieren nombres de desdobles u optativas. La vista previa no muta datos y el cierre de un destino cancela la importación completa.
- Identidad de versión y caché v013 coherentes; las pruebas antiguas comprueban que el diagnóstico usa la caché declarada por el service worker, no una cadena fija de una versión anterior. Los 24 registros curriculares, incluidos los seis de referencia PDC, y los 16 PDF conservan los mismos bytes.

## Validación efectivamente realizada
97/97 pruebas específicas (8 nuevas), 370/370 heredadas adaptadas. Sintaxis de todos los archivos JavaScript comprobada. Se mantiene la protección criptográfica de R12 y sus comprobaciones. Se verificaron los archivos curriculares contra el ZIP R12, sin volver a certificar la literalidad visual. Las pruebas de interfaz nuevas incluyen comprobaciones estáticas y de lógica de estado, no equivalen a interacción real. Chromium local bloqueado por política de navegación, WebKit no instalado: `documentacion/browser-r13-report.json`. La prueba anterior aprobada en GitHub corresponde a una base distinta. No se ha subido ni publicado la R13.

## Siguiente paso obligatorio: ejecutar la CI exacta sin desplegar
Desde un ordenador con acceso autorizado a GitHub, en la carpeta donde se descargó el bundle:

```sh
git clone --branch edition/fq-r013-validation AppNotas-FQ-R13.bundle AppNotas-FQ-R13
git -C AppNotas-FQ-R13 push https://github.com/ArchaiosMagister/AppNotas.git HEAD:refs/heads/edition/fq-r013-validation
```

La acción `fq-candidate.yml` verifica los hashes, ejecuta las pruebas Node, contrasta los PDF y ejecuta Chromium y WebKit. No publica ni fusiona la rama main. El push normal no sobrescribe una historia divergente. No usar `--force`. Antes de publicar: cotejo curricular literal y visual, decisión de concreción PDC, verificación en dispositivos reales y configuración/prueba de Dropbox independiente si se quiere habilitar la sincronización. Dropbox permanece desactivado; no introducir datos reales hasta completar la aceptación. Solo `dist-fq/` se destina a Cloudflare Pages en un proyecto separado. Verificar el paquete con `sha256sum -c SHA256SUMS` o `shasum -a 256 -c SHA256SUMS`.

---

## Historial R0.12 y anteriores (no representa el estado actual)
# AppNotas Física y Química — R0.12 candidata

## Cambios de R0.12
Referencia de Clásicas: `f2f7e4b67de1c8edc6a4802d966e210017eeb5ef`, PR #93 (revisión y cierre de evaluaciones; rescate cifrado de guardados anteriores). Integración por comparación de tres versiones: referencia anterior, R0.11 científica y referencia actual. Se mantiene la identidad PWA, IndexedDB y formato de copia propios de FQ.

- Cierre y reapertura por grupo y período, desde el menú de la evaluación (clic derecho, segunda pulsación táctil o Mayús+F10). Informe de NP, AJ, casillas vacías, recuperaciones, categorías y competencias sin evidencia; se impide cerrar ante notas no calculables o pesos incorrectos. Un aviso por falta de evidencia no demuestra incumplimiento de un criterio. Sin envío a Ítaca.
- Cierres guardados en el modelo cifrado, protegidos en la transacción de edición y en deshacer/rehacer. Los demás grupos y períodos permanecen editables. La reapertura no permite modificar evidencia en la misma transacción.
- FQ: revisión del catálogo legal vigente, no del seleccionado para consulta; competencias propias cuando no existe catálogo oficial. Estado abierto/cerrado en la vista de curso. Se rechazan íntegramente la réplica de actividades/programaciones y la importación colectiva de alumnado si afectan a un grupo cerrado. No se copian los cierres de origen. Se conserva el modelo de Clásicas para las observaciones y opciones ajenas al cálculo.
- Historial local de hasta cinco guardados cifrados anteriores, con límite lógico de 12 MB de sobres serializados. Actualización atómica del sobre principal y del historial; recuperación mediante descarga `.cdoc`, no sustitución silenciosa. No sustituye una copia externa verificada. Se descarta el historial al cambiar la clave o restaurar un cuaderno. Se conserva el rescate independiente anterior a una restauración.
- La protección de evaluaciones cerradas también se incorpora al puente local de sincronización, pero Dropbox permanece desactivado; no se han probado servicios reales.
- Nueva precarga `appnotas-fq-static-v012`. No se cambia ninguno de los 24 registros, 16 PDF ni el informe de contraste R11 (19 archivos idénticos byte a byte). Se mantiene el límite de evaluación de ámbitos PDC y la advertencia histórica de Biología y Geología de 4.º de 2022.

## Resultados efectivamente obtenidos
- **89/89 pruebas específicas** (`documentacion/test-r12.txt`), 10 nuevas respecto a R11.
- **370/370 pruebas heredadas adaptadas** (`documentacion/test-heredadas-r12.txt`): se añaden los lotes de cierre, transacciones de rescate y puente de sincronización; una prueba adicional descifra guardados reales AES-GCM. La prueba de renderizado de períodos recibe ahora el nuevo módulo, igual que en Clásicas. Se conserva la prueba portátil de cierre, sin depender de datos reales.
- Sintaxis de todos los JavaScript verificada. Informe curricular R11 y fuentes conservados byte a byte: no se afirma haber repetido íntegramente el cotejo visual o literal. El nuevo intento del extractor de páginas no completó la ejecución dentro del límite del entorno; se conserva el informe anterior y la CI lo ejecutará de nuevo.
- Intento de navegador sobre esta R12: Chromium denegado por la política del entorno (`ERR_BLOCKED_BY_ADMINISTRATOR`), WebKit no instalado. Informe `documentacion/browser-r12-report.json`. La CI falla si algún navegador está bloqueado. La prueba anterior de GitHub aprobada en ambos motores corresponde a la base anterior, no a R12.
- Recorrido de navegador corregido: desactivar explícitamente ortografía en el examen numérico de prueba; incorpora cierre, rechazo de edición, reapertura, descarga de historial, conservación de cierres en copias y reapertura offline. La ampliación está preparada, no ejecutada satisfactoriamente.

## Ejecutar validación exacta remota (sin publicar)
El ZIP y el bundle Git se construyen desde los mismos archivos y manifiesto. La rama del bundle es `edition/fq-r012-validation`. Desde un equipo con GitHub autenticado, ejecutar en la carpeta donde se descargó el bundle:

```sh
git clone --branch edition/fq-r012-validation AppNotas-FQ-R12.bundle AppNotas-FQ-R12
git -C AppNotas-FQ-R12 push https://github.com/ArchaiosMagister/AppNotas.git HEAD:refs/heads/edition/fq-r012-validation
```

La acción CI valida esta candidata exacta y no publica ni fusiona. El conector disponible permite operar sobre archivos de texto de GitHub, pero no transferir el bundle completo del contenedor. Se ha vuelto a comprobar que el contenedor no resuelve github.com. No se ha subido R12 al repositorio remoto. Solo se ha actualizado el procedimiento de descarga de la referencia en la rama científica.

## Puerta de publicación
No introducir datos reales hasta completar la validación interactiva exacta, pruebas físicas, cotejo literal y visual integral de los currículos y decisión de evaluación de PDC. Dropbox exige credencial, origen y fichero propios antes de habilitarse y probarse. Desplegar exclusivamente `dist-fq/` en un proyecto Cloudflare Pages independiente y después de superar la aceptación. Verificar los archivos del paquete con `sha256sum -c SHA256SUMS` o `shasum -a 256 -c SHA256SUMS`.

---

## Historial R0.11 y anteriores (no representan el estado actual)
# AppNotas Física y Química — R0.11 candidata

## Cambios R0.11
- Consulta de Matemáticas para los ámbitos científicos: seis referencias estructuradas de los decretos 107/2022 y 66/2024 (3.º, 4.º A, 4.º B). Se conservan las columnas de saberes de ambas modalidades y los criterios comunes de cuarto. Las matrices originales CMCT/CTEM se mantienen con sus referencias. No se convierte Matemáticas en un catálogo oficial de PDC ni se crean vínculos automáticamente. No se modifica la vigencia de los 18 registros científicos.
- Cotejo normalizado por página de 2.099 entradas de enunciado/criterio/saber y 198 descripciones de las 24 fichas (18 científicas + 6 referencias matemáticas). 21 entradas spanning pages; se anotan sus páginas de continuación. Cotejo visual de las dos matrices matemáticas y de cuatro criterios de Biología de 2022 partidos entre páginas 25–26 y 27–28 del extracto. La búsqueda normalizada no garantiza exhaustividad literal o visual integral; los registros históricos/anomalías se conservan con sus advertencias.
- Referencias exactas de cada saber y enlaces a páginas inicial/final de las descripciones y criterios, sin cambiar los textos curriculares ya incorporados. 
- Protección atómica de la réplica: rechaza destinos con excepciones individuales de categoría o Ítaca aunque no tengan actividades. No copia excepciones de origen.
- Identidad coherente de clase completa: evita crear o renombrar dos grupos de la misma materia/año con variantes reconocibles como 3A y 3.º A. No cambia ni fusiona registros históricos y mantiene desdobles explícitos.
- Caché v011 y precarga del módulo de Matemáticas. Identidad PWA, base de datos, cifrado y esquema invariables.

## Validación efectuada
79/79 pruebas específicas (8 nuevas), 343/343 heredadas adaptadas; comprobaciones de sintaxis JS/Python. `documentacion/test-r11.txt`, `documentacion/test-heredadas-r11.txt`. Informe de páginas `documentacion/audit-pages-r11.json`; extractor de Matemáticas reproducible `documentacion/extractores/pdc-math-r11.py`. Se ejecutó el contraste de páginas tras guardar la anotación. No se ha ejecutado el programa interactivo sobre R11: la navegación local fue denegada en R10 por la política del entorno. Las pruebas Chromium/WebKit aprobadas de GitHub pertenecen a la base anterior, no a R11.

## Validación exacta remota, sin publicación
El bundle Git R11 contiene los mismos archivos del ZIP y el workflow actualizado, en la rama independiente `edition/fq-r011-validation`. Desde un equipo con GitHub autenticado, ejecutar en la carpeta donde se haya descargado el bundle:

```sh
git clone --branch edition/fq-r011-validation AppNotas-FQ-R11.bundle AppNotas-FQ-R11
git -C AppNotas-FQ-R11 push https://github.com/ArchaiosMagister/AppNotas.git HEAD:refs/heads/edition/fq-r011-validation
```

La acción CI valida el manifiesto, regresiones, contraste de páginas y navegadores. No hay despliegue. No fusionar a main ni usar push forzado. El conector de GitHub no acepta transferir este bundle local; el contenedor no puede resolver el host github.com. No se ha actualizado la rama remota con esta candidata.

## Pendientes de publicación
Validación interactiva íntegra en la candidata exacta y dispositivos físicos, revisión literal/visual exhaustiva, concreción de los ámbitos PDC y configuración independiente de Dropbox. No introducir datos reales hasta completar la puerta de aceptación. Desplegar exclusivamente `dist-fq/` en un proyecto Cloudflare Pages separado. Verificar el paquete mediante `sha256sum -c SHA256SUMS` o `shasum -a 256 -c SHA256SUMS`.

---

## Historial R10 y anteriores (no representa el estado actual)
# AppNotas Física y Química — R0.10 candidata

## Cambios de esta revisión
- Inicio offline robusto: ruta canónica `./`, misma identidad instalada; el service worker acepta la URL raíz y `index.html` con parámetros, sin devolver HTML para rutas ajenas.
- PDF offline: rangos simples de bytes (206), sufijos, rangos abiertos, límite 416, `If-Range`, recuperación de PDF precargado incluso si la cabecera Range no coincide con Vary. Los rangos múltiples o inválidos y los codificados se sirven completos. Se preservan las cabeceras; no se consulta la red si el recurso está en caché. Se conserva la protección contra respuestas de navegación redirigidas de WebKit.
- Caché v010, diagnóstico sincronizado, mismo almacenamiento cifrado y misma identidad de PWA. No se altera el modelo de notas, el catálogo ni los 16 PDF curriculares.
- Prueba de navegador ampliada: además de `.cdoc`, descarga alternativa de `.cuaderno` y restauración en otro perfil, desconexión mediante servidor detenido en WebKit, URL de inicio alternativa y rango PDF offline. Se simula la redirección canónica de Cloudflare. La alternativa de descarga no prueba el selector de archivos nativo ni la hoja de compartir.

## Validación efectuada
- 71/71 pruebas específicas (9 nuevas) y 343/343 heredadas adaptadas. Logs `documentacion/test-r10.txt` y `documentacion/test-heredadas-r10.txt`. Sintaxis JS y Python comprobada.
- Segunda ejecución de la base de GitHub (commit `a7cf06ca70145e19573bdcfd64e7760aeb1b0076`): https://github.com/ArchaiosMagister/AppNotas/actions/runs/46744568080. Chromium y WebKit superaron el recorrido básico, incluida recarga cifrada offline; en WebKit se detuvo realmente el servidor. Informe original `documentacion/browser-github-baseline-a7cf06c.json`. No se acredita la candidata R10 con esa prueba.
- Se intentó ejecutar R10 íntegra en Chromium: bloqueo `ERR_BLOCKED_BY_ADMINISTRATOR` de la navegación local. Informe `documentacion/browser-r10-report.json`. La ejecución no se considera aprobada. WebKit no está disponible en este entorno.

## Preparación de la validación remota exacta (no desplegada)
El ZIP contiene `.github/workflows/fq-candidate.yml`, fijado a Ubuntu 24.04 y Playwright 1.51.0. El bundle Git independiente `AppNotas-FQ-R10.bundle` contiene exactamente el paquete con su manifiesto y su workflow, en la rama `edition/fq-r010-validation`. No tiene historial de Clásicas ni modifica su rama principal. Puede importarse desde un equipo que ya tenga acceso autenticado a GitHub:

```sh
git clone --branch edition/fq-r010-validation AppNotas-FQ-R10.bundle AppNotas-FQ-R10
git -C AppNotas-FQ-R10 push https://github.com/ArchaiosMagister/AppNotas.git HEAD:refs/heads/edition/fq-r010-validation
```

La subida de esa rama ejecutará las pruebas sobre sus propios archivos, sin publicar en Cloudflare. Si la rama existe, el push normal no sobrescribirá historia divergente. No usar `--force` ni fusionar con `main`. El conector disponible permite editar archivos de texto de GitHub pero no transferir directamente el ZIP/bundle local completo; el contenedor carece de acceso de red a GitHub. Por ello la rama del bundle todavía no se ha subido. Los resultados remotos de la candidata siguen pendientes.

## Puerta de producción
Se conservan los 18 registros, 150 entradas CE, 554 criterios, 692 entradas de saberes y 16 PDF. Quedan pendientes cotejo literal/visual integral, concreción de ámbitos PDC, validación de dispositivos físicos, sincronización Dropbox independiente y aceptación de R10 en navegador. No publicar ni introducir datos reales hasta completar el protocolo. Solo `dist-fq/` se destina a Cloudflare Pages en un proyecto separado. Verificar el paquete mediante `sha256sum -c SHA256SUMS` (Linux) o `shasum -a 256 -c SHA256SUMS` (macOS).

---

## Historial R09 y anteriores (no representan el estado actual)
# AppNotas Física y Química — R0.9 candidata

## Cambios R0.9
- El modelo rechaza la creación de nuevas competencias oficiales que no pertenezcan al catálogo vigente del grupo (incluidas CE inexistentes, futuras, de otra materia, y ámbitos sin catálogo oficial). No elimina vínculos históricos. No permite introducir pesos positivos en un vínculo histórico no vigente. Rechaza una reclasificación incompatible y la réplica de configuraciones con claves obsoletas de manera atómica.
- Operaciones entre clases plegables, abiertas inicialmente en escritorio y cerradas en pantalla pequeña. Los botones de curso, materia y grupo continúan visibles; el estado del desplegable se conserva durante el uso de la sesión. CSS compacto en móvil.
- Actualización coherente de título, cabecera y caché v009. Los 18 registros curriculares y los 16 PDF conservan los mismos bytes que R08.
- 62/62 pruebas específicas (cinco nuevas); 343/343 heredadas adaptadas. La regresión histórica que antes creaba una CE inválida ahora construye un fixture histórico explícito, sin relajar la comprobación de exclusión de la media. `documentacion/validar-publicacion.sh` incluye las cinco pruebas nuevas.
- El programa `browser-smoke.py` de la candidata amplía el recorrido con una actividad y una nota, copia a otras clases sin calificaciones, modo alumno final, descarga `.cdoc`, importación en perfil nuevo y consulta del PDF offline. Se ha comprobado su sintaxis, NO se ha ejecutado completamente sobre R09. El almacenamiento, perfiles y datos son ficticios. La prueba real de `.cuaderno` y dispositivos físicos sigue pendiente.

## Evidencia de navegador realmente ejecutada (otra revisión)
La rama GitHub de FQ contiene todavía la base R03, no el paquete local R09. En esa rama he añadido el workflow `fq-browser-baseline.yml`, fijado Ubuntu 24.04 tras detectar que Ubuntu 26.04 no era compatible con Playwright 1.51.0. Ejecución https://github.com/ArchaiosMagister/AppNotas/actions/runs/46743942765 , commit 4004e88aa9d7c992ae4c1ad157c3c96a98ecd9a3. El informe original está en `documentacion/browser-github-baseline-4004e88.json`. Chromium superó todo el recorrido básico, incluida recarga cifrada offline; WebKit superó las fases hasta la prueba de recarga offline, que falló con `WebKit encountered an internal error`. No se acredita la paridad de la candidata R09. No se ha modificado la rama main ni publicado Cloudflare. El nuevo diagnóstico con el servidor detenido es https://github.com/ArchaiosMagister/AppNotas/actions/runs/46744568080 ; ver el informe si ha concluido.

## Puerta de publicación
No introducir datos reales todavía. Sigue pendiente incorporar y validar exactamente esta candidata en CI, completar las pruebas de WebKit/Chromium, contrastar dispositivos reales, revisión literal/visual integral de normativa, concreción de ámbitos y sincronización Dropbox independiente. Solo desplegar `dist-fq/` en un proyecto Cloudflare Pages separado de Clásicas tras superar la aceptación. Ver `documentacion/ACEPTACION.md`.

---

## Historial R08 y anteriores
# AppNotas Física y Química — R0.8 candidata

## Cambios de esta revisión
- Traslado de curso académico: calcula las competencias oficiales que no pertenecen al catálogo de destino. Requiere aceptación explícita para excluir del nuevo grupo esos vínculos; no copia ni altera las notas ni competencias históricas. Las CE personalizadas y las CE oficiales vigentes se conservan. Se bloquea un cambio de año del grupo que invalidaría sus vinculaciones oficiales existentes. No se asignan equivalencias por coincidencia de número de CE. Se valida el formato consecutivo de los años, conservando abreviaturas históricas como 2026-27.
- Importación CSV de grupos paralelos: vista previa no mutante, recuento por clase antes de confirmar, comprobación repetida dentro de la transacción, rechazo de duplicados por diferencias solo de espacios, coma o forma Unicode equivalente en la misma clase. No se fusiona alumnado ni se presuponen identidades de personas con el mismo nombre en grupos diferentes. Se invalida una vista previa si cambian los destinos.
- Vista de curso accesible también desde una materia sin grupos si existen clases en otra materia del nivel. Identifica si cada media competencial es oficial o propia.
- Auditoría de las conexiones redactadas en prosa del Bachillerato 2022: 27 filas, 64 relaciones y 34 pasajes (incluidas las referencias compartidas entre CE3/CE4 de Ciencias Generales y la declaración de STEM para todas las CE de Trabajo Experimental). Cada pasaje fue localizado en el PDF y el código comprueba que cubre exactamente las claves incorporadas previamente. No se añaden ni suprimen conexiones; se muestra la fundamentación con páginas de origen en las fichas curriculares y al consultar las competencias clave. `documentacion/audit-prose-r08.json` conserva el informe y `documentacion/extractores/audit-prose-r08.py` permite repetir la integración y cotejo. El procedimiento normaliza espacios, puntuación y codificación de fuente para localizar texto; no certifica literalidad tipográfica ni agota relaciones implícitas. No se modifica la vigencia de ningún catálogo.
- Ajustes de selección curricular al añadir/retirar materias y corrección de un texto de interfaz de Clásicas. Caché independiente v008, sin cambio de esquema de cuaderno ni origen de datos.

## Resultados actuales
- 57/57 pruebas específicas: 48 heredadas de la R07 y 9 nuevas de R08. 343/343 pruebas originales seleccionadas y adaptadas de Clásicas. Registros completos `documentacion/test-r08.txt` y `documentacion/test-heredadas-r08.txt`. Sintaxis de todos los archivos JS comprobada.
- Los 18 registros, 150 CE, 554 criterios, 692 saberes y 16 PDF siguen presentes. Los 27 registros de conexión en prosa completan el cotejo de las conexiones ya almacenadas; el informe R07 sigue siendo histórico para las otras 123 entradas. La discrepancia histórica de Biología y Geología 4.º 2022 sigue en consulta. Los ámbitos PDC no tienen matriz oficial inventada.
- Chromium real de sistema arrancado, navegación a la candidata denegada por la política del entorno (`ERR_BLOCKED_BY_ADMINISTRATOR`). No se ha ejecutado el flujo de aplicación ni superado la prueba de navegador; WebKit no está instalado. Informe `documentacion/browser-r08-report.json`. La ejecución no se considera aprobada si el navegador queda bloqueado. El script de pruebas admite `--chromium-executable` para un navegador local autorizado.

## Puerta de publicación
No se ha publicado ni sincronizado esta candidata con GitHub. No se han tocado los datos de Clásicas. Usar un origen Cloudflare Pages independiente, solo con datos ficticios hasta completar el protocolo. Dropbox sigue desactivado; falta configurar OAuth y probar conflictos de sincronización por separado. Quedan pendientes cotejo visual y literal integral, concreción de PDC y comprobaciones reales de navegador/dispositivos. El script `documentacion/validar-publicacion.sh` permite repetir todas las validaciones automatizadas y falla si el flujo de navegador no pasa. Requiere Node 22, Python 3, Playwright y sus navegadores instalados. No publica; completar `documentacion/ACEPTACION.md` antes de publicar. Subir exclusivamente `dist-fq/` cuando proceda.

---

## Historial R0.7 y anteriores (no representan el estado actual)
# AppNotas Física y Química — R0.7 candidata

## Estado y uso
Aplicación estática íntegra en `dist-fq/`. Para una previsualización, utilizar un proyecto Cloudflare Pages **independiente** de Clásicas, exclusivamente con datos ficticios. No se ha desplegado ni se ha actualizado la rama de GitHub con esta candidata local. No está certificada para introducir datos reales. Dropbox sigue desactivado; necesita configuración OAuth independiente y comprobación de conflictos.

## Cambios R0.7
- Política única de media competencial: en materias con catálogo oficial aplicable, solo se consideran las CE oficiales vigentes que tienen nota; no se sustituye su media vacía por una media de CE propias. Si no hay catálogo, se muestran las CE propias en la tabla, con media aritmética /10 y nivel 1–4. Comparativa y modo alumno usan exactamente el mismo conjunto de competencias.
- Ámbitos científicos PDC: consulta estructurada de los componentes Física y Química y Biología y Geología, con el PDF de Matemáticas y la regulación del ámbito; selección exclusivamente de consulta. No se inventan una matriz unificada, criterios propios oficiales ni ponderaciones.
- Corrección de la consulta de versiones en materias sin grupos creados y limpieza de filtros cuando se cambia de materia. Mejora de recuperación de foco en navegación y selector curricular.
- Las categorías nuevas copiadas entre clases conservan su color personalizado y bestCount, con ID independiente. No se cambia el color de una categoría global ya existente.
- Actualización de caché v007, conservando el almacenamiento y esquema R06.

## Auditoría curricular R0.7
Se conservan los 18 registros, 150 entradas de CE, 554 criterios, 692 entradas de saberes y 16 PDF de R06. `documentacion/extractores/audit-r07.py` verifica las 150 descripciones (84 distintas por documento y CE) con los extractos incorporados. Normaliza caracteres, espacios y puntuación, retira cabeceras aisladas y comprueba la secuencia de enunciado y descripción. No equivale a certificar integridad literal o exhaustividad de cada sección. Las 33 filas de las tres matrices de ESO y las 24 listas de Bachillerato 2026 coinciden exactamente, incluidas las siglas originales; son 123 entradas curriculares al contar repeticiones por curso. Las 27 entradas de Bachillerato 2022 con conexiones expresas en prosa se conservan; no se presentan como una matriz exhaustiva. La discrepancia histórica de Biología y Geología 4.º 2022 continúa excluida del cálculo oficial. No se cambia la normativa activa. Consultar `documentacion/audit-r07.json` para resultados, método y hash de cada extracto. Sigue pendiente el cotejo visual y literal integral de todos los documentos; los ámbitos PDC necesitan concreción docente para su evaluación.

## Pruebas ejecutadas
- 48/48 pruebas científicas y de paridad específica (incluyen 8 nuevas R07). `node --test documentacion/regression.mjs documentacion/parity-r06.mjs documentacion/parity-r07.mjs`
- 343/343 pruebas heredadas adaptadas. `node documentacion/repetir-paridad.mjs`. Los dos casos clásicos pendientes en R06 se adaptaron a los identificadores, cantidades y política de vigencia de FQ sin eliminar sus comprobaciones funcionales. No equivale a haber ejecutado y validado las 904 pruebas originales sin adaptar.
- Sintaxis de todos los JS del directorio estático; integridad de precarga. Arnés simulado del código real del service worker: instalación, activación, aislamiento de cachés, peticiones offline a shell/PDF, exclusión de solicitudes ajenas y activación solicitada. No es una prueba de navegador.
- Se intentó abrir Chromium real con servidor local, pero devolvió `net::ERR_BLOCKED_BY_ADMINISTRATOR`. El código de prueba `documentacion/browser-smoke.py` queda preparado (sintaxis comprobada, ejecución real pendiente), para Chromium y WebKit con perfiles nuevos, creación de grupos, CSV, biblioteca, diseño adaptable y persistencia sin red. Requiere `pip install playwright` y `playwright install chromium webkit` en un entorno autorizado, luego `python documentacion/browser-smoke.py`. No incluye toda la puerta de aceptación (descargas reales, rúbricas, recuperación, exportaciones, iOS/iPadOS reales, sincronización, actualización PWA). Ejecutar también `documentacion/ACEPTACION.md` antes de publicar.

Los logs `test-r07.txt` y `test-heredadas-r07.txt` son los actuales; los anteriores son históricos. El directorio `documentacion` no debe desplegarse. Para verificar el paquete: `sha256sum -c SHA256SUMS`.

---

## Historial R0.6 (no representa el estado actual)
# AppNotas Física y Química — R0.6 candidata

## Instalación de prueba
El directorio `dist-fq/` contiene la aplicación estática íntegra. Para una prueba en un proyecto Cloudflare Pages independiente, subir exclusivamente ese directorio. No sustituir el proyecto de Latín y Griego. No utilizar aún con datos reales de alumnado hasta completar las pruebas de navegador y la revisión final. La sincronización Dropbox permanece desactivada para impedir mezclar cuadernos entre ediciones.

## Contenido
18 registros curriculares, 150 entradas de competencias específicas, 554 criterios de evaluación y 692 entradas de saberes básicos. 16 PDF (incluidas las fuentes de los ámbitos científicos y la corrección de ESO). Selección normativa por año. 17 registros admitidos por el motor de competencias, solo cuando están vigentes para el curso; Biología y Geología 4.º de 2022 se conserva en consulta por la discrepancia de numeración de su adenda. Los ámbitos científicos de diversificación muestran las fuentes de Matemáticas, Biología y Geología y Física y Química sin atribuirles una matriz unificada. En el Bachillerato de 2022 se incorporan conexiones explícitas del texto, no equivalencias inferidas ni matrices supuestamente completas.

## Comprobaciones y límites
Contraste de enunciados, criterios y saberes contra los PDF, con normalización de espacios y puntuación, identificación de celdas y decodificación de fuente antigua. No equivale a una certificación literal integral de las descripciones. Se han cotejado las matrices y listas de conexiones utilizadas; las conexiones de 2022 en prosa son las identificadas expresamente. No se asignan pesos automáticos. 35 pruebas Node superadas; sintaxis JS y precarga comprobadas. La prueba interactiva de navegador no se ha completado (bloqueo de localhost en el entorno de ejecución). Falta auditar la interfaz, el cifrado/recuperación en dispositivos reales, actualización PWA, exportaciones e integración de todas las funciones heredadas. No se publica ni se actualiza GitHub desde este paquete.

## Repetir pruebas
Con Node.js 22: `node --test documentacion/regression.mjs "$(pwd)/dist-fq"` desde la carpeta descomprimida. El fichero de auditoría contiene los recuentos y los resultados de búsqueda de correspondencias en cada fuente. Los extractores de trabajo contienen rutas absolutas del entorno original: se conservan para trazabilidad, no son necesarios para ejecutar la aplicación.

## R0.6 — paridad funcional, 1 de diciembre de 2026
Referencia exacta de Clásicas: `e76151a15af0469d88a9fdb4a933e5d10bd34609` (main de ArchaiosMagister/AppNotas). Incorpora evaluación final en modo alumno, agrupación de sesiones por trimestre/curso/clase, día de semana en guardias de patio. Los 18 currículos de R05 se conservan sin cambios. Identidad propia, copias portátiles autenticadas por edición y claves de almacenamiento propias; las copias R05 se migran si corresponden inequívocamente a la edición FQ. No se copia ni modifica ninguna nota al compartir actividades; no se activa una categoría deshabilitada en el grupo de destino. La réplica de configuración incluye reglas de nota final, redondeo y condición de Ítaca, remapeando actividades. Los grupos completos no crean tutorías o vinculaciones ficticias entre grupos paralelos. Adaptación de 3.º al valenciano en extraescolares; retirada del exportador exclusivo de Palabra del día, manteniendo las otras exportaciones de agenda.

## Resultados de pruebas R0.6
- 40/40 pruebas específicas: las 35 de R05 y cinco nuevas de paridad, cifrado, copia y clases. `node --test documentacion/regression.mjs documentacion/parity-r06.mjs`.
- 341/343 pruebas heredadas seleccionadas y adaptadas: 35 archivos de prueba. `node documentacion/repetir-paridad.mjs`. La salida conserva dos fallos de expectativas exclusivamente clásicas (`lat4`, `lat2-2022`, cinco CE) en `v13_periodos_competencias_interfaz`; no se han falseado sus resultados. Los casos curriculares equivalentes científicos están comprobados en regression.mjs. Se adaptan asignaturas, grupos, niveles, identificadores de caché y de fichero cifrado, y fixtures exclusivos de Clásicas (etimología griega y plantilla automática de Latín II), no los cálculos a comprobar. El lote heredado sin adaptar obtuvo 597/904 en un barrido anterior: incluye numerosos casos ajenos a FQ y no acredita paridad integral. La referencia de Clásicas obtuvo 905/906 en la copia descargada, con una prueba de workflow no exportado fallida.
- Logs completos de los dos lotes R06 en `documentacion/test-r06.txt` y `documentacion/test-heredadas.txt`.
- Los tests no forman parte del directorio estático publicable. Las pruebas reales de navegador no se pudieron ejecutar: localhost bloqueado por política del entorno. No se ha certificado el uso con datos reales ni el comportamiento de Safari/iOS, las descargas reales, la instalación y actualización offline, o la sincronización Dropbox.
- No se ha subido esta candidata local a GitHub ni desplegado Cloudflare. El original de Latín y Griego no se modifica. Despliegue exclusivamente en un origen Cloudflare independiente, y solo después de aceptación.
