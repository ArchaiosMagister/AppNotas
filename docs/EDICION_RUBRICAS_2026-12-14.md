# Edición de rúbricas utilizadas · 14/12/2026

- Renombrado directo, sin cambiar las identidades ni las notas.
- Editor de criterios, niveles y descriptores disponible también desde el menú de una actividad con rúbrica.
- Se preservan las identidades de los criterios existentes; los nuevos reciben una identidad propia.
- Previsualización por alumno y actividad de la nota anterior y de la nota con las puntuaciones conservadas. Comparación de la nota interna sin redondear (solo tolerancia numérica).
- El usuario puede mantener las valoraciones compatibles, revisar alguna de ellas o reevaluar todas. Si el cálculo cambia, falta un criterio nuevo o un nivel/puntuación deja de ser válido, se requiere confirmación de la reevaluación; no se asigna ninguna puntuación automática a un criterio nuevo.
- La modificación de rúbrica y todas las valoraciones aprobadas se guardan en una única transacción de cuaderno; cancelar no cambia nada. Una vista previa caducada no sobrescribe otras notas.
- NP y AJ se conservan; una valoración conservada bajo AJ permanece pendiente aun después de reevaluarla.
- Si una rúbrica se usa en una evaluación cerrada, se conserva exactamente la versión histórica y se crea una nueva plantilla para las actividades abiertas. Si se elimina un criterio requerido por Ítaca o su máximo deja de admitir el umbral, se pide cambiar primero la condición expresamente.
- Sin cambios de esquema, fórmulas, cifrado, importación o sincronización. Caché PWA v264.

Pruebas: ocho casos del modelo y recorrido de navegador Chromium/WebKit, incluida edición descriptiva, conservación, reevaluación obligatoria, cancelación, acceso directo y reapertura cifrada.
