# Actividades de seguimiento no evaluables

En Cuaderno → Notas, al lado de **+ Actividad**, pulsa **+ Seguimiento**. Elige nombre, tipo (Entrega, Realización o Revisión), fecha opcional y visibilidad individual. Cada actividad aparece en una tabla independiente debajo de las calificaciones, limitada al grupo y período activos.

- Sin registrar es el estado inicial; no equivale a No entregado.
- Cada tipo ofrece una opción afirmativa, negativa, parcial y Justificado. El selector permite volver a Sin registrar.
- Entrega admite además **Entrega tardía**, un estado independiente, sin penalización. Cuenta como entrega efectuada, con un contador separado de tardías; no se confunde con Entregado a tiempo.
- «Pendientes → …» registra solo al alumnado aún sin estado; nunca sobrescribe estados existentes.
- El botón de puntos permite editar o eliminar la actividad; se requiere confirmación para eliminarla. Cambiar el tipo está bloqueado cuando ya existen registros.
- En la consulta individual docente se muestran los registros del alumno. La presentación individual al alumno solo incluye las actividades autorizadas expresamente; no contiene estados de otros alumnos.

Los registros son datos opcionales del cuaderno cifrado (esquema 8), independientes de assessments, grades, rúbricas, pesos, competencias, Ítaca, estadísticas y firmas de cierre. Pueden actualizarse aunque la evaluación esté cerrada porque no modifican ninguna evidencia académica. Se guardan con el mecanismo normal de transacciones, historial, copias portátiles y sincronización cifrada. Los cuadernos históricos sin el campo se abren sin cambios. Al borrar un alumno o un período se eliminan sus referencias. La copia de estructuras de calificación y el traslado de curso no duplican actividades de seguimiento ni sus registros.

Pruebas: `cd app && npm test`. La prueba específica es `node --test tests/tracking-activities.test.mjs`. Antes de fusionar, verificar con datos ficticios creación y edición, selectores, acción colectiva, borrado/deshacer, presentación privada, tema oscuro/OLED, vista móvil/iPad y restauración de copia cifrada.
