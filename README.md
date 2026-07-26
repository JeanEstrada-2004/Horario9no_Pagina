# Semana clara

Panel semanal personal, estático y sin backend. Responde qué corresponde ahora, qué viene después, cómo se distribuye la semana, qué ejercicio toca, qué opciones de comida existen, cuánto queda por categoría y qué hacer cuando el día se desordena.

La versión incluida en el repositorio usa únicamente datos ficticios y anonimizados. Los datos reales se importan desde la aplicación y permanecen en `localStorage`.

## Funciones incluidas

- Reloj calculado explícitamente con `Intl.DateTimeFormat` y la zona `America/Lima`, actualizado cada 30 segundos.
- Actividad actual, progreso, minutos restantes, siguiente actividad y agenda diaria.
- Actividades principales y secundarias superpuestas.
- Horario semanal, diario y en formato agenda.
- Estados editables: Pendiente, Hecho, Movido y Omitido sin deuda.
- Domingos de mercado o en casa, con selector manual y alternancia automática cada 14 días.
- Modo rescate que no borra el horario y se desactiva al cambiar de fecha.
- Banco y constructor de desayunos, cenas, jerarquía de elección y conservación sin refrigeradora.
- Presupuesto, pagos, bolsas, gastos, alertas y ocultación de montos.
- Compras filtrables con estado comprado.
- Rutinas A/B, caminatas, advertencias de muñeca y adaptación por baja energía.
- Revisión semanal con un único ajuste.
- Tema claro y oscuro, navegación por teclado y respeto por `prefers-reduced-motion`.
- Importación validada, respaldo y eliminación completa de datos locales.

## Estructura

```text
/
├── index.html
├── README.md
├── .nojekyll
├── assets/
│   ├── css/styles.css
│   └── js/
│       ├── app.js
│       ├── clock.js
│       ├── schedule.js
│       ├── storage.js
│       ├── finances.js
│       ├── meals.js
│       └── import-export.js
├── data/
│   ├── example-data.json
│   └── personal-data.template.json
├── icons/
└── tests/
    ├── audit.test.js
    ├── schedule.test.js
    └── schedule.test.html
```

`data/example-data.json` es la única fuente del horario de demostración. Las vistas Inicio, Semana, Día y Agenda leen el mismo arreglo; no mantienen copias separadas.

## Ejecución local

La aplicación no requiere instalación, compilación ni dependencias.

1. Abre `index.html` en un navegador moderno.
2. Si el navegador impide que una página abierta con `file://` lea un archivo JSON vecino, inicia un servidor local desde la carpeta:

   ```powershell
   python -m http.server 8000
   ```

3. Visita `http://localhost:8000`.

La aplicación incluye una carga alternativa mediante un documento local oculto para que los datos de ejemplo también puedan abrirse desde `index.html`. La importación de un archivo personal funciona en ambos modos.

## Pruebas

Con Node.js instalado:

```powershell
npm test
npm run check
```

También puede abrirse `tests/schedule.test.html` directamente. Las pruebas cubren:

- los doce escenarios horarios de la auditoría, incluida la zona `America/Lima`;
- actividad actual con límite final exclusivo;
- siguiente actividad del mismo día;
- cambio al día siguiente;
- domingo alternado cada 14 días;
- eventos superpuestos;
- actividad que termina a medianoche;
- actividad que cruza la medianoche;
- clasificación visual, progreso y minutos restantes;
- separación financiera por mes, cálculos y valores negativos;
- validación de respaldos completos;
- rutas relativas y archivos necesarios para GitHub Pages.

## Publicación en GitHub Pages

1. Crea un repositorio y copia estos archivos en la raíz.
2. No añadas `personal-data.json` ni otro archivo con información real.
3. En GitHub, abre **Settings → Pages**.
4. En **Build and deployment**, selecciona **Deploy from a branch**.
5. Elige la rama `main`, carpeta `/ (root)` y guarda.

Todas las rutas son relativas y `.nojekyll` evita procesamiento innecesario. La aplicación no necesita backend.
El archivo `.gitignore` también excluye los nombres recomendados para datos personales y respaldos, pero debes revisar el contenido antes de cada publicación.

## Importar datos personales

1. Copia `data/personal-data.template.json` fuera del repositorio.
2. Sustituye los valores de ejemplo por los tuyos.
3. Conserva `schemaVersion: 1`, `timezone: "America/Lima"` y horas en formato `HH:MM`.
4. En **Configuración**, pulsa **Importar JSON**.
5. Si la validación es correcta, el archivo se guarda en `localStorage`.

Cada actividad requiere:

```text
id, day, start, end, title, category, layer, notes
```

- `day`: 0 para domingo, 1 para lunes, …, 6 para sábado.
- `layer`: `primary` o `secondary`.
- `sundayType`: opcional; `market` o `home`.
- Una actividad nocturna puede usar, por ejemplo, `23:30`–`00:30`.

El importador rechaza horas inválidas, identificadores repetidos, campos obligatorios ausentes, claves peligrosas y archivos mayores de 5 MB. El contenido introducido por el usuario se inserta con `textContent`, nunca con HTML evaluado.

## Privacidad

GitHub Pages publica todos los archivos confirmados en el repositorio. No existe una pantalla de contraseña que pueda proteger datos incrustados en una web estática.

- No guardes tu JSON personal dentro de `data/`.
- Importa los datos desde la interfaz.
- Usa **Exportar respaldo completo** para descargar datos importados, gastos, estados, compras, revisiones, tema y configuración dominical.
- Usa **Eliminar todo del dispositivo** para borrar importación, gastos, estados, compras y revisiones.
- El botón de la barra superior oculta o muestra los montos.
- Limpiar datos del navegador también elimina la información local.

## Personalización

Los colores por categoría están definidos al inicio de `assets/css/styles.css`. Se pueden añadir categorías nuevas al JSON; para darles un color específico, agrega una regla:

```css
[data-category="nueva-categoria"] { --category: #567064; }
```

Las etiquetas visibles se encuentran en `categoryLabels` dentro de `assets/js/schedule.js`. Los textos operativos, comidas, rutinas, finanzas y reglas deben cambiarse en el JSON personal, no en los componentes de interfaz.

## Decisiones, contradicciones y supuestos

Se aplicó el criterio solicitado: Excel como fuente operativa y Word como fuente explicativa.

1. **Pausas dentro de prácticas.** El Word expresa la pausa de forma aproximada y el Excel aporta un intervalo preciso. Se adoptó el intervalo del Excel y se modeló como actividad secundaria, sin publicar ese horario en los datos de ejemplo.
2. **Cena durante clase virtual.** El Excel contiene clase y cena con el mismo inicio. Se conservaron ambas mediante `layer: primary` y `layer: secondary`.
3. **Miércoles y viernes por la noche.** El Word agrupa orden, higiene y actividad tranquila; el Excel separa los subbloques. Se tomó el desglose del Excel.
4. **Sábado por la mañana.** El Word combina despertar, higiene y desayuno; el Excel los divide. Se tomó el desglose del Excel.
5. **Domingo de mercado.** El Word agrupa tiempo libre y cena; el Excel separa tiempo libre, cena y descanso. Se tomó el Excel por ser más operativo.
6. **Domingo en casa.** El Word agrupa preparación, compra y almuerzo; el Excel separa preparación y comida. Se tomó el Excel.
7. **Prácticas.** Ambos documentos señalan una diferencia entre las horas programadas y el requisito administrativo. La aplicación no inventa el bloque faltante.
8. **Presupuesto.** El Excel trata el ahorro adicional como una bolsa y también muestra un saldo operativo después de separarlo. La interfaz mantiene el ahorro como asignación visible y evita restarlo dos veces.
9. **Datos públicos.** Horarios, cursos, pagos, montos, cantidades, rutinas, productos y precios originales no fueron copiados al ejemplo público. Se conservaron las relaciones funcionales con valores ficticios.
10. **Alternancia dominical.** Si no se importa una fecha real, el ejemplo parte de una fecha ficticia y cambia de tipo cada 14 días. El usuario puede reemplazarla o fijar un modo manual.

## Descripción visual

### Escritorio

La navegación queda fija a la izquierda. La primera vista prioriza una tarjeta verde oscura con la actividad actual, progreso y siguiente bloque. A la derecha se muestra el pulso del día y debajo aparecen la agenda, mínimos y accesos rápidos. Las demás secciones usan tarjetas claras, tablas contenidas y espacio amplio.

### Móvil

La navegación pasa a una barra inferior desplazable. Las columnas se apilan, el horario semanal muestra el día seleccionado en tarjetas y las tablas conservan desplazamiento horizontal. Los controles mantienen áreas táctiles de al menos 42–44 px.

## Alcance de seguridad

La aplicación no cifra `localStorage`. Su privacidad depende del dispositivo, perfil del navegador y control de acceso del sistema operativo. Para datos sensibles, usa un dispositivo y un perfil de navegador de confianza.
