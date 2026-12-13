# Plan de Mejoras Visuales, Animaciones y UX Mobile-First — A&M Industrial

Propuesta de actualización integral del frontend para dotar a **A&M Industrial** de transiciones fluidas con **Motion**, microinteracciones táctiles de nivel empresarial, mayor claridad visual en teléfonos móviles y una arquitectura de estilos y componentes modular sin alterar ninguna regla de negocio, cálculo de planilla ni almacenamiento existente.

---

## Revisión del Usuario y Decisiones Clave

> [!IMPORTANT]
> **Flujo de Trabajo Antes / Después y Autorización Previa:**
> No se modificará ningún archivo fuente hasta recibir tu aprobación sobre este plan. Al aprobarse, se registrará un **checkpoint del estado actual ("Antes")**, se aplicarán las mejoras por módulos respetando el 100% de la lógica de planillas y se validará un **checkpoint final ("Después")** acompañado del documento Word técnico con todo lo implementado.

- **Tecnologías ya instaladas (verificadas en el proyecto)**: El proyecto ya cuenta con **`motion` (v12.23.24)**, **`lucide-react` (v0.546.0)**, **`tailwindcss` (v4.3.3)** y **`docx` (v9.16.0)**. Actualmente `motion` está instalado pero sin aprovechar, mientras que todas las animaciones corren con CSS básico.
- **Decisión de Gráficas (Sin dependencias innecesarias)**: Se propone potenciar las gráficas de pilares y comparativas existentes con **interactividad táctil y animaciones de `motion` + SVG/CSS nativo**, evitando instalar `recharts` para mantener el peso ligero y 60 FPS en teléfonos de gama media. *(Si prefieres migrar específicamente las gráficas a Recharts, indícalo al revisar).*
- **Navegación Móvil**: Mantener la barra superior compacta y potenciar el acceso inferior / lateral con indicador animado compartido (`layoutId`) y soporte de gestos táctiles (*swipe*) sin exceder el 15% de altura fija en pantalla móvil.

---

## 1. Diagnóstico Actual del Frontend

### Lo que ya existe y funciona bien
- **Base tipográfica y tema oscuro**: `Plus Jakarta Sans` + `JetBrains Mono` con `tabular-nums`, paleta oscura industrial (`slate-950/900`) y acentos semánticos (esmeralda, ámbar, cielo, violeta, rosa).
- **Componentes base de transición**: Escenario de transición básica entre vistas, contadores numéricos animados en montos principales, modales centrados mediante portales y respeto global inicial a `prefers-reduced-motion`.
- **Generación Word nativa**: Motor funcional con `docx` para generar documentación técnica profesional.

### Oportunidades reales detectadas (sin relleno ni excesos)
1. **Transiciones de salida/entrada incompletas en ventanas y pestañas**: Varias ventanas emergentes y listas filtradas aparecen y desaparecen de golpe por falta de `AnimatePresence` y física de resorte (*spring*) con `motion`.
2. **Retroalimentación inmediata inexistente tras guardar/editar/eliminar**: Al registrar jornadas, asignar descuentos, pagar en efectivo o modificar personal falta un sistema unificado de **Notificaciones Toast** y confirmación animada sutil.
3. **Ausencia de estados de carga, progreso fotográfico y conexión**: No hay *skeleton loading* al iniciar/cambiar de período, ni barra de progreso animada al comprimir/cargar hasta 10 fotografías, ni indicador discreto de estado de conexión/sincronización local.
4. **Gestos táctiles móviles limitados**: El visor ampliado de fotografías y el cambio de pestañas no responden aún a deslizamiento lateral (*swipe*).
5. **Estilos concentrados en una sola hoja extensa**: Las animaciones CSS viven juntas en un único archivo global; conviene modularizarlas en hojas CSS específicas y utilidades TypeScript dedicadas para facilitar el mantenimiento.

---

## 2. Propuesta Selectiva de Mejoras por Módulos

> [!NOTE]
> Cada técnica visual se asigna únicamente donde aporta valor real al trabajo diario del Patrón y del Trabajador, evitando saturar pantallas operativas o entorpecer la captura rápida en celular.

| Módulo / Capa | Mejoras Seleccionadas (Puntos Clave) | Valor Práctico en Pantalla |
| :--- | :--- | :--- |
| **Núcleo Visual, CSS y Componentes Compartidos** | • Separación modular de estilos (`animaciones.css`, `microinteracciones.css`, `glassmorphism.css`) y presets reutilizables de `motion` (`configuracionMotion.ts`).<br>• **Sistema Global de Toasts** (éxito, advertencia, error) con desplazamiento suave y cierre táctil.<br>• **ModalBaseAnimado** con *Overlay* desenfocado, escala/desvanecido (`AnimatePresence`) y soporte de arrastre/cierre en móvil.<br>• **Indicador discreto de Conexión / Sincronización** en línea o sin conexión.<br>• **Skeletons y Estados Vacíos ilustrados** reutilizables.<br>• Respeto estricto a `prefers-reduced-motion` y aceleración GPU (`transform`, `opacity`). | Consistencia empresarial uniforme en toda la app, retroalimentación clara de cada acción y mantenimiento sencillo por archivos separados. |
| **Acceso y Carga Inicial** *(Inicio de Sesión)* | • **Pantalla de carga inicial personalizada** breve y elegante mientras hidrata la sesión.<br>• Tarjeta de acceso con **Glassmorphism sutil**, profundidad y gradiente refinado.<br>• Transición fluida al detectar automáticamente el rol (**Patrón / Trabajador**).<br>• Validación visual en tiempo real y mensaje de error con animación suave (sin saltos bruscos). | Primera impresión comercial moderna y entrada sin fricción en celulares. |
| **Navegación y Ergonomía Móvil** *(Barra Superior + Menú Lateral / Inferior)* | • **Navegación inferior fija en móvil** (accesos principales al alcance del pulgar) complementando el menú lateral adaptable en pantallas medianas/grandes.<br>• **Indicador animado (`layoutId`)** que se desliza suavemente hacia la pestaña o módulo activo.<br>• **Gesto Swipe** para abrir/cerrar cajón lateral y cambiar entre vistas principales.<br>• Botones táctiles $\ge 44\text{px}$ con respuesta táctil (`whileTap` escala sutil) y *Hover Effects* solo en escritorio. | Manejo cómodo con una sola mano en campo y transición continua entre módulos. |
| **Patrón — Panel de Control y Pago en Efectivo** | • **Page Transition + Stagger** controlado en la barra de período, interruptor de Feriado y botón **Resumen Planilla**.<br>• **Gráfica de Pilares Interactiva**: al tocar o pasar el cursor sobre cada pilar (*Salario Días, Horas Extra, Gasolina*) muestra un **tooltip/detalle dinámico** con porcentaje y promedio sin saturar la vista.<br>• Animación `Value Change` al cambiar totales.<br>• Transición suave entre pestañas *Por pagar / Pagados* y **Toast de confirmación** al liquidar trabajador. | Lectura ejecutiva inmediata de la planilla y control ágil de pagos en efectivo sin errores. |
| **Patrón — Trabajadores y Detalle Catorcenal** | • **Búsqueda dinámica** con lista animada (`AnimatePresence`) y *Skeleton* breve al filtrar o cambiar período.<br>• **Transición fluida lista $\rightarrow$ detalle** (*Shared Element / Slide*) al abrir un colaborador.<br>• **Tabla adaptable a tarjetas en móviles estrechos** (sin scroll horizontal incómodo) y **Stagger** controlado por fila.<br>• Visor de **Detalle del Día** con entrada por resorte, tarjetas coloridas elevadas y **Swipe + Dolly & Zoom** en galería de fotografías. | Revisión rápida de asistencia y evidencias fotográficas en pantallas pequeñas. |
| **Patrón — Personal, Descuentos, Mensajes e Historial** | • **Acordeones y menús desplegables animados** (ej. selector de motivo de descuento, filtros de auditoría).<br>• **Filtros con indicador animado** y transición de resultados.<br>• **Confirmaciones visuales + Toasts** al crear/editar personal, asignar o quitar descuentos y publicar avisos.<br>• Ventana **Detalle de Catorcena** en Historial con apertura suave y barras comparativas interactivas. | Operaciones administrativas claras, ordenadas y con confirmación inequívoca. |
| **Portal del Trabajador** *(Inicio, Registrar Día, Catorcena, Descuentos, Avisos)* | • **Inicio**: Tarjetas estadísticas con profundidad, **Value Change** y gráfica interactiva al tocar pilares.<br>• **Registrar Día**: **Progreso animado de compresión/carga de fotos** (barra + indicador circular porcentual), validación visual obligatoria en tiempo real, interruptor táctil de gasolina y **animación de confirmación + Toast** al guardar el día.<br>• **Mi Catorcena / Descuentos / Avisos**: Estados vacíos ilustrados, lectura de detalle de descuento con expansión suave y galería de fotos con *Swipe*. | Experiencia ágil en obra/taller incluso en teléfonos de gama media con retroalimentación clara al subir fotos. |
| **Checkpoints y Documento Word Técnico** | • Registro comparativo **Antes vs. Después** por módulo (métricas de UX, fluidez, peso CSS/JS y comprobación de reglas intactas).<br>• Generación de **Documento Word (`.docx`) estructurado** documentando cada animación, microinteracción, componente modular, archivo CSS/TS creado y guía de mantenimiento. | Trazabilidad total del cambio y documentación lista para tu equipo o cliente. |

---

## 3. Decisiones de Diseño y Rendimiento

1. **Propiedades Seguras de Compositor (60 FPS en gama media)**: Toda animación operará exclusivamente sobre `transform`, `opacity` y filtros sutiles puntuales, evitando animar `width`, `height`, `top` o `margin` en listas largas.
2. **Separación Estricta de Archivos (Mantenibilidad)**:
   - Los estilos CSS se dividirán por responsabilidad (base tipográfica, utilidades de cristal/elevación, animaciones de respaldo y accesibilidad `prefers-reduced-motion`).
   - La configuración de curvas (*easing*), resortes (*springs*) y variantes *stagger* vivirá en un módulo TypeScript centralizado, separado de la lógica de planillas y cálculos.
   - Los componentes de UI interactiva (**Toast**, **ModalAnimado**, **BarraProgreso**, **IndicadorConexion**, **Skeleton**, **EstadoVacio**) vivirán como piezas compartidas reutilizables entre Patrón y Trabajador.
3. **Preservación Absoluta de Lógica y Datos**: No se tocará el motor de turnos, cálculos catorcenales, fórmulas salariales, autenticación, almacenamiento local ni generación de boletas/reglamento.

---

## 4. Arquitectura Modular Propuesta

```
┌──────────────────────────────────────────────────────────────────────┐
│                         CAPA DE ESTILOS (CSS)                        │
│  Base & Tipografía · Superficies Glassmorphism · Utilidades Motion   │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
┌──────────────────────────────────▼───────────────────────────────────┐
│                 NÚCLEO DE ANIMACIÓN Y UX COMPARTIDO                  │
│  • Presets Motion (Easing, Springs, Stagger, Variants de Página)     │
│  • Proveedor de Toasts (Éxito / Advertencia / Error)                 │
│  • ModalAnimado + Visor Galería con Swipe & Dolly Zoom               │
│  • Skeletons, Progreso Circular/Lineal, Estado Vacío, Red Online/Off │
└───────────┬──────────────────────────────────────────┬───────────────┘
            │                                          │
┌───────────▼──────────────┐              ┌────────────▼───────────────┐
│     PORTAL PATRÓN        │              │     PORTAL TRABAJADOR      │
│ • Nav Inferior / Lateral │              │ • Nav Inferior / Lateral   │
│ • Panel + Gráfica Touch  │              │ • Inicio + Gráfica Touch   │
│ • Trabajadores + Detalle │              │ • Registro + Progreso Foto │
│ • Personal, Desc., Hist. │              │ • Catorcena, Desc., Avisos │
└───────────┬──────────────┘              └────────────┬───────────────┘
            │                                          │
            └──────────────────┬───────────────────────┘
                               ▼
┌──────────────────────────────────────────────────────────────────────┐
│         MOTOR DE PLANILLA Y DATOS (INTACTO — SIN MODIFICAR)          │
│   Reglas de Turnos · Cálculos · Almacenamiento Local · Auth · Boleta │
└──────────────────────────────────────────────────────────────────────┘
```

### Plan de Verificación Post-Aprobación
1. **Checkpoint "Antes"**: Inventario de estado base, compilación limpia y capturas/métricas de referencia previas al cambio.
2. **Implementación Modular por Fases**: Núcleo compartido + CSS modular $\rightarrow$ Navegación y Pantalla de Acceso $\rightarrow$ Módulos de Patrón $\rightarrow$ Módulos de Trabajador $\rightarrow$ Generador de Documento Word `.docx`.
3. **Checkpoint "Después"**: Verificación de compilación TypeScript, linting, pruebas de regresión de reglas de turno y comprobación visual en viewport móvil (390px) y escritorio (1440px).
