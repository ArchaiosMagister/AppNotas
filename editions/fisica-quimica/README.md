# AppNotas · Física y Química — desarrollo R0.1
Base: AppNotas main 90f460d582508262c83b404bdac5134b522f5e2c. Edición derivada mediante un build independiente: no se modifica app/ ni el build de Clásicas.
## Alcance implementado
- Navegación jerárquica curso → materia → grupo; todos los grupos visibles (incluidos cuatro o más), número de alumnos, estado de evaluación y botón directo para crear grupo.
- Catálogo inicial de atribución ordinaria y subsidiaria, ámbitos científicos PDC incluidos como compartidos, colores configurables, nombres de clase sugeridos A–Z y bloqueo de duplicados al crear.
- Se conserva el modelo, motor de notas, cifrado, agenda y demás componentes; se usa IndexedDB y caché PWA con nombres propios. Dropbox desactivado; desplegar únicamente en un proyecto/origen Cloudflare distinto. No se debe servir en el mismo origen ni reutilizar copias de Clásicas.
- Los currículos de Clásicas se excluyen. No se han transcrito aún los de ciencias; la aplicación debe mostrar que no dispone de currículo oficial. No atribuir ponderaciones oficiales.
## Fuentes para el inventario curricular
- RD 286/2023, anexos I–III y art. 3: https://www.boe.es/eli/es/rd/2023/04/18/286/con
- Decreto 107/2022, ESO, y sus modificaciones/correcciones: https://dogv.gva.es/datos/2022/08/11/pdf/2022_7573.pdf
- Decreto 108/2022, Bachillerato: https://dogv.gva.es/datos/2022/08/12/pdf/2022_7578.pdf
- Decreto 103/2026, publicado 02.07.2026: revisar calendario de implantación y extractos para cada materia y nivel; conservar las versiones de transición.
- Pendiente inventario valenciano de optativas y currículo oficial de ámbitos PDC, así como transcripciones cotejadas de CE, criterios, saberes, conexiones y páginas.
## Construcción y pruebas (Node 22)
Desde la raíz del repositorio:
```sh
node --test editions/fisica-quimica/adapt.test.mjs
node editions/fisica-quimica/build.mjs
```
Salida: dist-fq. Para inspección local, servir por HTTP en un puerto independiente. No abrir el HTML directamente con file://. No hay publicación autorizada. Pruebas de transformación y lógica de clases ejecutadas sobre las fuentes de la base en el entorno de la revisión; las pruebas Node, WebKit/Chromium, cifrado, restauración, independencia de datos y compatibilidad real quedan pendientes. No tratar esta candidata como lista para uso docente.
## Próximos cambios
- Integrar currículos versionados y sus conexiones, revisar las excepciones de ortografía/etimología, configuración de evaluación genérica y exportaciones específicas de Clásicas.
- Copia de configuración y actividades entre grupos paralelos sin alumnos ni notas, vista de curso y estadísticas comparativas, importación de listas por clase, opciones de asignación de alumnado mixto.
- Validar modelo y pruebas de regresión, aislamiento de almacenamiento y PWA, identidad gráfica e iconos. Preparar proyecto Cloudflare independiente solo después de comprobarlo.

## R0.2 — operaciones de grupos paralelos
Creación masiva, réplica de actividades originales y configuración a grupos sin configuración previa, importación CSV por clases, comparativa por curso con media y aprobados de Ítaca. Operaciones atómicas por clon validado. Se reutilizan las rúbricas de la biblioteca; no se copian configuración final, condiciones Ítaca, excepciones individuales, alumnos ni notas. Catálogo incorpora El Trabajo Experimental en Física y Química. Ver FUENTES-CURRICULARES.md. CI exclusivo de la rama; no despliega. Pendientes: currículo completo, nivel competencial en comparativa, pruebas navegador, identidad e iconos, sincronización propia.

## R0.3 — selección de currículo por vigencia
Registro normativo por materia y curso académico; versión futura consultable, no evaluable. El pipeline opcional extrae cuatro materias de Bachillerato del DOGV 2026, conserva los extractos PDF y referencias de página y marca todo como pendiente de cotejo visual. Solo las transcripciones explícitamente verificadas se podrán usar en calificación. La candidata principal no requiere red. El trabajo no certifica ni incorpora aún los currículos de ESO ni los de Bachillerato 2022.
