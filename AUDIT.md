# Auditoría integral — Semana clara

Fecha: 2026-07-25  
Fuentes comparadas:

- `Sistema_Personal_Jean_9no_Ciclo.xlsx` — SHA-256 `08EC78192B07ADE2D574D0C7A9D83E6E329D550BA00AE98C9FF8FE505AEF991B`
- `Manual_Sistema_Personal_Jean_9no_Ciclo.docx` — SHA-256 `1C07D1F107DA92BD2CBB50B15C86CF9929C0CE6F199650F237CA9D350D8E83B3`

El Excel se trató como fuente operativa y el Word como fuente explicativa. La aplicación pública conserva la estructura, relaciones y reglas de ambos documentos, pero usa datos ficticios. Los valores personales exactos solo deben entrar mediante la importación local.

## 1. Comparación documental

| Elemento esperado | Documento origen | Estado | Diferencia encontrada | Corrección aplicada |
|---|---|---|---|---|
| Horario completo de lunes a sábado | Excel: Horario semanal y Agenda operativa; Word: horario semanal | Conforme con importación privada | El ejemplo público no debe reproducir horas, cursos ni lugares reales | Se conservaron todos los tipos de bloque y se anonimizaron horas, títulos y notas del ejemplo |
| Domingo de mercado y domingo en casa | Excel: Horario semanal y Agenda operativa; Word: ambas variantes dominicales | Conforme | La fecha de alternancia podía revelar el patrón real | Fecha ficticia en el ejemplo; selector manual y alternancia automática cada 14 días |
| Eventos superpuestos | Excel: Agenda operativa; Word: pausas y cena dentro de otros bloques | Conforme | Era necesario distinguir evento principal y secundario | Capas `primary` y `secondary`; ambos eventos permanecen visibles y participan en la detección actual |
| Alimentación | Excel: Alimentación y Compras quincenales; Word: alimentación y conservación | Conforme | Cantidades y productos originales no podían publicarse | Banco de comidas, jerarquía de elección y reglas de conservación preservados con datos ficticios |
| Presupuesto | Excel: Presupuesto y Registro gastos; Word: presupuesto | Corregido | El saldo podía mezclar meses y el ahorro no se mostraba claramente | Gastos filtrados por mes, ahorro planificado visible y saldo no asignado calculado sin doble descuento |
| Calendario de pagos | Excel: Calendario de pagos; Word: pagos comprometidos | Corregido | Marcar un pago afectaba todos los meses | Estado de pago identificado por `AAAA-MM:id` |
| Compras | Excel: Compras quincenales; Word: compra y reposición | Conforme | Cantidades, precios y frecuencia originales eran sensibles | Tabla, filtros y check de comprado mantenidos con inventario ficticio |
| Ejercicio | Excel: Ejercicio; Word: rutinas, caminatas y cuidados | Conforme | Duraciones y repeticiones originales eran personales | Semana, rutinas A/B, baja energía y advertencias conservadas con métricas ficticias |
| Modo rescate | Word: modo rescate y reglas de omisión | Corregido | El panel podía verse aun desactivado | Se respeta `hidden`; el modo caduca al cambiar la fecha y no duplica lo omitido |
| Revisión semanal | Excel: Revisión semanal; Word: revisión y ajuste único | Conforme | Sin diferencia documental relevante | Formulario persistente e historial con un único ajuste |
| Reglas de flexibilidad | Word: adaptación, prioridades y bloques | Corregido | Los enlaces internos abrían Inicio y algunos detalles públicos eran demasiado específicos | Navegación interna estable, desplazamiento bajo cabecera fija y redacción generalizada |

Las once hojas del Excel fueron inspeccionadas. Se localizaron 20 celdas con fórmulas y no se encontraron errores de fórmula almacenados. El Word contiene 36 encabezados y 32 tablas; sus secciones funcionales están representadas por el horario, alimentación, finanzas, compras, ejercicio, revisión y manual de la web.

## 2. Lógica horaria

| Caso simulado | Resultado |
|---|---|
| 1. Antes de la primera actividad | Sin actividad actual; siguiente bloque correcto |
| 2. Durante prácticas | Prácticas clasificadas `is-current` |
| 3. Merienda dentro de prácticas | Prácticas y merienda presentes; merienda secundaria |
| 4. Clase presencial | Clase clasificada `is-current` |
| 5. Cena dentro de clase virtual | Clase principal y cena secundaria simultáneas |
| 6. Entre actividades | Sin actual; siguiente actividad correcta |
| 7. Después de la última actividad | Avanza al primer bloque del día siguiente |
| 8. Cambio de sábado a domingo | Selecciona la primera actividad de la variante dominical activa |
| 9. Domingo de mercado | Solo considera eventos `market` y comunes |
| 10. Domingo en casa | Solo considera eventos `home` y comunes |
| 11. Cambio de mes | La fecha cambia según la medianoche de Lima |
| 12. Dispositivo en otra zona | El resultado sigue usando `America/Lima` |

También se probaron `is-past`, `is-current`, `is-next`, `is-future`, porcentaje transcurrido, minutos restantes, siguiente actividad y eventos secundarios. Las horas usan `Intl.DateTimeFormat` con `timeZone: "America/Lima"` y el intervalo final es exclusivo.

## 3. Responsive y accesibilidad

Prueba real en Chrome con servidor local:

| Ancho | Resultado |
|---:|---|
| 360 px | Sin desbordamiento global; navegación inferior y contenido apilado |
| 390 px | Sin desbordamiento global; filtros compactos |
| 768 px | Cambio de composición correcto |
| 1024 px | Navegación lateral y columnas estables |
| 1440 px | Aprovechamiento correcto del espacio sin estirar el contenido |

Las tablas anchas se desplazan dentro de `.table-wrap`, no en toda la página. Se verificaron nombres accesibles en 93 controles, foco de teclado visible de 3 px, progreso con `role="progressbar"` y valores ARIA, texto mínimo de 12 px y regla `prefers-reduced-motion`. Los pares principales de texto/fondo obtuvieron relaciones de contraste de 5.09:1 o superiores para texto atenuado y más de 15:1 para texto principal.

## 4. Privacidad y seguridad

- La búsqueda de nombres, entidades, cursos, montos y detalles de seguridad distintivos de los documentos no devolvió coincidencias en el proyecto.
- El ejemplo y la plantilla contienen valores ficticios. `.gitignore` excluye nombres recomendados para archivos personales y respaldos.
- La importación limita el archivo a 5 MB y valida esquema, zona horaria, horas, identificadores, límites de longitud, valores financieros no negativos, estados locales, tema y claves peligrosas.
- El contenido importado se representa con `textContent` y nodos DOM; no se usa `innerHTML` con contenido no confiable.
- El borrado usa confirmación y limpia el espacio local de la aplicación.
- No hay login ni promesa de autenticación frontal. El README explica que `localStorage` no cifra los datos.

## 5. Finanzas

Se verificaron sumas, gastos por bolsa, comprometido, ahorro automático y planificado, saldo disponible, límites, ocultación de cifras, meses vacíos, separación entre meses, importación/exportación y rechazo de valores negativos. Los pagos y registros se guardan por mes; limpiar gastos solo afecta el mes visible.

## 6. Persistencia

| Estado | Comprobación |
|---|---|
| Tema | Cambio y recarga comprobados en navegador |
| Checks diarios | Cambio y recarga comprobados en navegador |
| Gastos y pagos | Claves persistentes y separación mensual comprobadas por código y pruebas |
| Domingo seleccionado | Cambio y recarga comprobados en navegador |
| Modo rescate | Activación, recarga, ocultación y desactivación comprobadas |
| Revisión semanal | Guardado y lectura persistentes verificados en código |
| Importación | Validación de datos simples y respaldos completos cubierta por pruebas |
| Exportación | Respaldo incluye datos y todo el estado local; formato cubierto por pruebas |
| Restablecimiento | Rutas de restauración y limpieza verificadas por inspección; la eliminación destructiva no se ejecutó sobre el perfil del usuario |

## 7. GitHub Pages

- Todas las referencias de recursos son relativas y los archivos existen.
- La aplicación cargó correctamente en `/Horario9no_Pagina/`, incluidos CSS, siete scripts y JSON.
- No necesita backend ni proceso de compilación.
- `.nojekyll` está presente.
- El README contiene ejecución local, privacidad y pasos de despliegue.
- No se observaron errores originados por el código de la aplicación. Chrome registró dos mensajes de su propia extensión de asistencia, ajenos al proyecto.

## Pruebas ejecutadas

```text
npm test       25 aprobadas, 0 fallidas
npm run check  sintaxis correcta en los 7 archivos JavaScript
```

## Problemas importantes corregidos

1. Navegación interna del manual enviada erróneamente a Inicio.
2. Botones de cerrar/cancelar del diálogo de gastos actuando como envío del formulario.
3. Panel de rescate visible cuando debía estar oculto.
4. Respaldo incompleto y validación insuficiente del estado importado.
5. Gastos y pagos mezclados entre meses.
6. Ausencia de una métrica clara de ahorro y saldo no asignado.
7. Datos demostrativos demasiado próximos a horarios, cantidades y rutinas reales.
8. Filtros móviles con un espacio vertical excesivo y barra inferior con scrollbar visible.
9. Texto auxiliar demasiado pequeño y anclas ocultas bajo la cabecera fija.
10. Falta de exclusiones preventivas para archivos personales.

## Pruebas manuales pendientes

1. Publicar en un repositorio real y abrir la URL final de GitHub Pages; esta carpeta todavía no es un repositorio Git.
2. En un perfil de navegador limpio, importar una copia privada del JSON real y cotejar visualmente cada fila y total sin subir ese archivo al repositorio.
3. Exportar un respaldo, restaurarlo en otro perfil y ejecutar allí “Eliminar todo del dispositivo”.
4. Hacer una última pasada en un teléfono físico y con lector de pantalla.

No se declara comprobado el despliegue público: se validó la compatibilidad local desde un subdirectorio equivalente, no una URL de producción.
