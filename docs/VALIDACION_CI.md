# Validación rápida y auditoría de navegador

## En cada PR y en main

El workflow `pages.yml` conserva la verificación del manifiesto, el chequeo JavaScript, todas las pruebas de aplicación, almacenamiento, cifrado, cálculo, PWA, migración y Dropbox, y la compilación estática de Cloudflare. Añade pruebas de regresión de la clasificación CI. No se usa un resultado de navegador omitido como certificación de un navegador.

## Dos niveles

- **Rápido**: documentación Markdown en README/docs, o modificaciones exclusivamente de colores CSS literales opacos en declaraciones reconocidas. Se tolera el cambio de manifiesto y el incremento coordinado de la versión de caché, si ambos archivos de caché no contienen ningún otro cambio. No se instala ningún navegador.
- **Completo**: cualquier otro cambio, incluidos diseño estructural, JavaScript funcional, cálculo, almacenamiento, datos curriculares, sincronización, seguridad, recursos, tests y workflows. Ante una base Git no disponible, diff desconocido, eliminación o error de clasificación, se ejecuta la auditoría completa. No se omite una prueba por fallo de instalación.

El nuevo workflow `browser-audit.yml` sustituye los cuatro workflows de navegador anteriores. Usa una imagen oficial de Playwright con Chromium y WebKit ya instalados, y carga una sola vez el paquete npm de la misma versión. La caché de npm no contiene datos de alumnado. Los cuatro scripts de auditoría originales se conservan; no se suprimen casos de prueba. Se ejecutan de manera secuencial para evitar competencia de recursos y se conservan capturas ficticias. Hay límites de tiempo de instalación, suite y trabajo. Un fallo sigue siendo un fallo. Los commits obsoletos de una misma PR se cancelan automáticamente tanto en la auditoría de navegador como en CI rápido.

## Auditoría manual

En GitHub → Actions → Auditoría de navegador AppNotas → Run workflow, seleccionar `all` para la auditoría exhaustiva, o `header`, `mobile`, `redesign` o `dropbox` para una sola suite. Ejecutar `all` antes de considerar una versión importante certificada. La vía rápida de colores no sustituye una revisión visual de contraste.

Los workflows no publican en GitHub Pages ni necesitan credenciales de Cloudflare. El despliegue de producción continúa a través de la integración Git de Cloudflare Pages en main. No se cambia el modelo, la PWA ni su caché. Los tiempos dependen de la cola de GitHub, la descarga de la imagen oficial y la ejecución de los navegadores; no se promete una duración fija.
