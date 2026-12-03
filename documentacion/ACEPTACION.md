# Puerta de publicación R0.6
Ejecutar en un origen HTTPS de pruebas independiente de Clásicas y con datos ficticios. No reutilizar el almacenamiento de producción.

1. Abrir en Safari iOS/iPadOS y Chrome/Edge de escritorio: crear cuaderno vacío, cerrar, desbloquear. Verificar modo oscuro/OLED, zoom y disposición de 6 niveles.
2. Crear 3A–3D, importar CSV con cuatro clases, cambiar grupos y materias. Verificar que cambiar de grupo no cambia las notas de otro. Rechazar duplicados y CSV inválido sin modificación parcial.
3. Configurar categorías y actividades, crear una rúbrica, registrar notas, NP, observaciones y recuperaciones. Compartir actividad con dos grupos: verificar pesos invariantes y rechazo atómico si falta categoría activa. Replicar configuración a grupo sin actividades; comprobar regla final y condición de Ítaca remapeada. Verificar media y nota entera.
4. Comparar CE, clave STEM y media aritmética para 3.º ESO. Revisar Física en 2026–27 frente a 2027–28. Consultar documentos offline. No utilizar ámbitos PDC como matriz oficial unificada.
5. Modo alumno: cambiar entre períodos y final; comprobar privacidad y solo lectura; volver al cuaderno. Comparar con el cálculo final del profesor.
6. Agenda: horario, guardia de patio y día de semana, sesiones por trimestre/curso/grupo, tutorías entre asignaturas de la misma clase sin unir alumnos de clases paralelas, exportar ICS e imprimir. Extraescolares: CSV, Word y PDF en castellano/valenciano. Verificar que no se ofrece Palabra del día.
7. Copia .cuaderno: exportar, cerrar, importar en otro dispositivo/origen de pruebas de FQ. Comparar todos los datos y cálculos; probar contraseña incorrecta, archivo alterado y copia de Clásicas. Verificar restauración de una copia R05 ficticia. Probar confirmaciones de conflicto. No usar copias con datos reales.
8. Instalar PWA, desconectar la red, recargar, navegar y editar. Cerrar y reabrir sin red. Volver a conectar y probar actualización desde versión anterior con preservación de datos y recuperación de la copia. Confirmar que no hay errores de CSP, consola ni recursos ausentes.
9. Confirmar versión curricular y conexión oficial de todas las materias, revisar literalmente descripciones y excepciones pendientes; acordar concreción PDC. Configurar Dropbox con credencial/archivo independiente si se desea paridad de sincronización, y verificar los conflictos de sincronización.
10. Puerta de producción: ninguna incidencia grave, resultados de navegador registrados, copia de seguridad comprobada, revisión curricular completada, nueva versión con hash, publicar exclusivamente dist-fq en Cloudflare Pages independiente. No desplegar la carpeta documentacion ni las pruebas.

## Ampliación R0.7
Verificar que una materia sin grupos permite cambiar a la versión futura en consulta, y que un ámbito PDC ofrece consulta estructurada de FQ y Biología pero no asigna sus CE automáticamente. Confirmar que cuando existen CE oficiales sin vínculos no se muestra como oficial la media de CE propias. Comprobar que la media personalizada de los ámbitos coincide en tabla, modo alumno y comparativa. Ejecutar el script `browser-smoke.py` en Chromium/WebKit con datos ficticios; no sustituye las comprobaciones manuales de este protocolo.

## Ampliación R0.8
- Preparar un grupo ficticio de Física de 2026–2027 con una CE oficial, una CE propia, una rúbrica, notas y reglas de Ítaca. Trasladar a 2027–2028: comprobar aviso antes de crear, cancelar y verificar que no existe el destino. Repetir y aceptar; verificar que el origen conserva CE y notas, la CE propia y estructura se copian sin alumnos, y las CE nuevas no reciben vínculos antiguos. Intentar cambiar directamente el curso del grupo original y comprobar el rechazo. Verificar que en FQ ESO sin cambio normativo los vínculos oficiales sí se trasladan.
- Importar CSV ficticio con 3A y 3B; comprobar recuento antes de confirmar, cancelar, repetir, aceptar. Probar nombres de alumnos repetidos con espacios y Unicode equivalente, clase desconocida y dos homónimos de clases distintas.
- Revisar la fundamentación de las conexiones 2022 desde la ficha curricular y la competencia clave; contrastar las páginas de los pasajes comunes.
- Ejecutar `bash documentacion/validar-publicacion.sh` en el entorno de pruebas; un bloqueo del navegador no es un resultado satisfactorio.

## Ampliación R0.9
- Comprobar rechazo de una CE oficial futura, de otra materia o inexistente, sin modificar datos; confirmar que una CE histórica no interviene en la media vigente.
- Comprobar que en pantalla pequeña se ven las clases y que el desplegable «Operaciones entre clases» se abre, cierra y mantiene su estado al editar datos.
- Ejecutar la versión ampliada de `browser-smoke.py` en ambos motores. Registrar cualquier fallo de emulación offline sin considerarlo un éxito. La prueba CI de la base R03 no acredita la candidata R09.

## Ampliación R0.10
- Con Chromium: desconexión mediante Playwright. Con WebKit: detener el servidor del origen antes de recargar (el ensayo anterior de emulación provocó un error interno del motor). Verificar desbloqueo, notas, PDF completo y petición de bytes 0–4 con código 206. Verificar inicio offline en `/index.html?inicio=pwa`, además de la URL canónica. La prueba simula la redirección de Cloudflare `/index.html` → `/` y conserva la identidad PWA.
- Exportar y restaurar `.cdoc` y `.cuaderno` en perfiles nuevos. El programa de navegador fuerza explícitamente la alternativa de descarga del navegador, no el selector nativo ni la hoja de compartir. Estos últimos necesitan validación en dispositivos físicos.
- Para ejecutar la CI de esta candidata exacta, usar la rama independiente `edition/fq-r010-validation` del bundle R10. No fusionarla con `main`, ni desplegarla automáticamente. La CI no lee secretos ni publica. Una ejecución correcta de la base anterior no sustituye esta comprobación.

## Ampliación R0.11
- Comprobar que 3A, 3.º A y 3 ESO A no crean grupos duplicados en la misma materia y año. No se fusionan ni se renombran grupos históricos. Los desdobles con nombres explícitamente distintos siguen permitidos.
- No copiar una programación sobre un destino con excepciones individuales de categoría o de redondeo Ítaca, aun sin actividades. La operación debe cancelar todos los destinos sin modificar datos. Las excepciones del origen tampoco se copian.
- Consulta PDC: Matemáticas 3.º y Matemáticas 4.º A/B, ambas versiones; cotejar las columnas de saberes y los criterios comunes de cuarto. No se activa un currículo oficial del ámbito por consultar Matemáticas.
- Verificar los enlaces de inicio y final de descripciones/criterios que ocupan varias páginas y los enlaces de saberes individuales. Ejecutar `python documentacion/extractores/audit-pages-r11.py` con PyMuPDF instalado. La coincidencia normalizada no sustituye un cotejo literal y visual completo.
- CI de la candidata exacta: rama `edition/fq-r011-validation`. No fusionar, no desplegar. La prueba interactiva local sigue bloqueada; la evidencia de GitHub anterior pertenece a la base, no a R11.


## Ampliación R0.12
- Crear cuatro clases ficticias y cerrar una evaluación con nota válida. Intentar editar una calificación y pesos; comprobar que no cambia el valor original ni el guardado. Reabrir de forma explícita, volver a cerrar y comprobar el icono. Las clases y los períodos abiertos siguen funcionando.
- Intentar una réplica de actividad y una importación CSV que incluyan una clase cerrada; ningún destinatario debe cambiar. Usar una clase cerrada como origen sin copiar las notas ni el cierre. Comparar el estado de cierre en vista de curso.
- Generar más de cinco guardados con notas ficticias. Descargar y descifrar una versión anterior, sin reemplazar el principal. Restaurar una copia externa en un perfil nuevo: comparar notas y cierres. Probar errores de cuota/almacenamiento y no considerar el historial local sustituto de copias externas.
- Ejecutar la puerta completa con los dos motores en la rama `edition/fq-r012-validation`; comprobar el uso en dispositivos físicos. El historial cifrado y los cierres se han probado en Node con transacciones simuladas y cifrado real, no se ha certificado aún IndexedDB real de la candidata R12.

## Ampliación R0.13
- Cerrar un período: comprobar el aviso de solo lectura, notas numéricas protegidas, rúbricas y faltas consultables sin guardar, NP/AJ desactivados y acceso directo a revisión/reapertura. Intentar una modificación en el modelo; verificar que la protección no depende de la interfaz.
- Abrir otro período de la misma clase y otro grupo: las notas de períodos abiertos siguen editables, pero los cambios generales que afecten a un cierre no deben modificarlo.
- En el selector de destinatarios, comprobar que el cierre incompatible se explica y deshabilita la opción. Reabrir y comprobar que el destino vuelve a estar disponible. Probar también el bloqueo atómico al confirmar.
- CSV: clase 3.º B y referencias 3B/3 ESO B; comprobar la misma distribución en vista previa y guardado. Rechazar alias ambiguos de grupos históricos y nombres de desdobles desconocidos.
- Ejecutar CI exacta `edition/fq-r013-validation`, sin publicar. Repetir las comprobaciones en dispositivos físicos.

## Ampliación R0.13.10 — Cotejo curricular reforzado
- Se mantiene el contraste normalizado como puerta obligatoria. El mismo recorrido produce `browser-results/curriculum-literal-review.json`: comparación NFKC y espacios únicamente, con puntuación, acentos, mayúsculas y límites de palabra conservados; cola de entradas no coincidentes, por ficha y páginas, y verificación de los pasajes de conexión expresos. Las entradas de la cola requieren inspección del original: no son automáticamente errores de transcripción. Se comprueba estructura, identificadores, duplicidades, criterios huérfanos y referencias de páginas. No se inventan números para criterios sin código. La CI publica la evidencia como artefacto de pruebas, no en la aplicación. No se altera ninguna ficha por este procedimiento ni se certifica cotejo visual. Dropbox se mantiene desactivado; su aceptación real se aplaza hasta que se decida activarlo.

- Cotejo de guiones de final de línea: `browser-results/curriculum-linewrap-review.json` conserva la cola estricta original, el fragmento fuente y cada decisión de unión. Solo permite unión explícita al final físico de una línea, reteniendo el guion léxico cuando corresponde; la comparación conserva mayúsculas, acentos y puntuación restante. Toda discrepancia no resuelta detiene la puerta curricular. El contraste local del paquete validado mediante PyMuPDF 1.26.7 confirma las 323 diferencias por guiones de final de línea; la CI utiliza 1.26.5 y deberá repetir el resultado. No certifica la revisión visual íntegra ni la completitud de todas las columnas.
