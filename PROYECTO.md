# 🌿 Sistema Digital de Recolección Materia Prima - ProteinAgro
> **Documento Integral del Proyecto en Markdown**  
> **Versión Actual:** `v=1.9.17` (PWA) · `v=1.9.22` (Conciliador) · `v=1.9.23` (Webhook)  
> **Última Actualización:** 15 de Diciembre 2026  
> **Despliegue de Producción:** [https://proteinagro-app.vercel.app](https://proteinagro-app.vercel.app)  
> **Repositorio GitHub:** [https://github.com/Tecnologia100/proteinagro-app](https://github.com/Tecnologia100/proteinagro-app)  

---

## 📋 1. Ficha Técnica y Resumen Ejecutivo

| Parámetro | Detalle |
|---|---|
| **Nombre del Proyecto** | Sistema Digital de Recolección de Materia Prima ProteinAgro |
| **Cliente / Operación** | ProteinAgro S.A.S. |
| **Tipo de Aplicación** | Web App Progresiva (PWA-ready), Serverless, Mobile-First |
| **Entorno Frontend** | HTML5 Semántico, CSS3 Vanilla Premium, JavaScript Moderno (ES6+) |
| **Alojamiento Web** | **Vercel** (Despliegue continuo CI/CD vinculado a rama `main`) |
| **Base de Datos Nube** | **Firebase Cloud Firestore** (Persistencia y sincronización offline habilitada) |
| **Almacenamiento de Archivos** | **Firebase Cloud Storage** (`firmas/REC-XXXXX.png` para firmas digitales) |
| **Backend & Hoja Contable** | **Google Apps Script** Webhook (`doGet` / `doPost`) sincronizado con Google Sheets |
| **Base de Datos Contable** | Google Sheets (`DB_App_Conductores.gsheet`) con cálculo automático de precios |

---

## 🎯 2. Objetivos y Necesidad del Negocio

1. **Eliminar las planillas físicas de papel:** Reemplazar el diligenciamiento manual con esfero y papel por parte de los conductores en sus rutas diarias de recolección.
2. **Erradicar la doble digitación:** Automatizar la entrada de datos hacia la hoja contable centralizada de Google Sheets sin requerir digitadores intermedios.
3. **Control estricto de puntos de recolección:** Garantizar que ningún conductor pueda registrar materias primas ni guardar recolecciones sin asociar el **Punto / Lugar de Recolección** específico.
4. **Cálculo seguro de liquidación:** Los conductores no visualizan precios ni dinero en campo; la liquidación monetaria (`Kilos * Precio histórico`) se calcula de forma segura y automatizada en el servidor/hoja contable.
5. **Comprobante inmediato al proveedor:** Emisión de un soporte o voucher digital en pantalla que puede compartirse directamente vía WhatsApp o imprimirse.
6. **Disponibilidad Offline:** Si el conductor entra a zonas sin señal o sótanos, la aplicación guarda las transacciones localmente y las sincroniza cuando se restablece la conexión.

---

## 🏗️ 3. Arquitectura del Sistema (Serverless Tri-Persistence)

El sistema opera con tres capas de persistencia redundante para garantizar cero pérdida de datos:

```
                      ┌──────────────────────────────────────┐
                      │      CONDUCTOR / ADMINISTRADOR       │
                      │  Navegador Móvil / PWA (Vercel)      │
                      └──────────────────┬───────────────────┘
                                         │
                 ┌───────────────────────┼────────────────────────┐
                 ▼                       ▼                        ▼
       ┌──────────────────┐    ┌──────────────────┐     ┌──────────────────┐
       │ Firebase Cloud   │    │ Google Sheets    │     │ LocalStorage     │
       │ Firestore &      │    │ Webhook (GAS)    │     │ Navegador        │
       │ Storage (Firmas) │    │ Hoja Contable    │     │ Respaldo Offline │
       └──────────────────┘    └──────────────────┘     └──────────────────┘
```

1. **Capa 1: Firebase Firestore & Storage (Nube de Alta Velocidad)**
   - Proyecto: `proteinagro-cd5fe` (Bucket: `proteinagro-cd5fe.firebasestorage.app`).
   - Persistencia offline activada (`db.enablePersistence()`).
   - Las firmas dibujadas por los proveedores en canvas se suben como imágenes PNG a la ruta `firmas/REC-XXXXX.png`.
   - Autenticación administrativa con Firebase Auth (`signInWithEmailAndPassword`) y fallback a PIN.

2. **Capa 2: Google Apps Script Webhook (Base Central Contable)**
   - Script publicado como Web App (`Code.gs`).
   - Soporte dual GET y POST para sortear restricciones de CORS y bloqueos de red corporativa.
   - Sistema de deduplicación automática para prevenir registros duplicados si hay reintentos simultáneos.
   - Búsqueda histórica reversa del precio por proveedor y producto para calcular el valor total.

3. **Capa 3: LocalStorage del Dispositivo (Respaldo en Memoria Local)**
   - Guarda inmediatamente el registro en el almacenamiento interno del navegador.
   - Retiene el nombre del conductor para agilizar recolecciones sucesivas sin necesidad de volver a seleccionarlo.

---

## 📱 4. Módulos de la Aplicación

### 4.1 Módulo del Conductor (`#driver-view`)

El flujo de trabajo del conductor está diseñado bajo el principio de **"Cero tipeo y máxima velocidad táctil"**:

1. **Login Sencillo:**
   - Selección de usuario o ingreso de PIN heredado (`1234` / `0000`).
2. **Itinerario Sugerido del Día:**
   - Banner inteligente que detecta automáticamente el día de la semana (Lunes a Sábado) y muestra las rutas programadas según el cronograma matriz.
3. **Selección de Conductor:**
   - Menú desplegable con los conductores activos obtenidos en vivo desde la pestaña `Conductores`.
4. **Selección de Ruta:**
   - Carga dinámica de rutas oficiales (`RUTA 1`, `RUTA 2`, `RUTA 3`, `RUTA 4`, `RUTA 5`, `PLANTA SAN JOAQUIN`, o `OTRA`).
5. **Horario y Cronograma de Paradas (6:00 AM - 3:30 PM):**
   - Si la ruta tiene paradas con horario programado, se despliega una línea de tiempo interactiva.
   - Al pulsar cualquier parada, el sistema **autocompleta automáticamente el Proveedor y el Punto de recolección**.
6. **Selección de Proveedor / Razón Social:**
   - Menú filtrado dinámicamente según la ruta seleccionada para evitar errores de digitación.
   - Opción para ingresar un nuevo proveedor (`OTRO`).
7. **Punto / Lugar de Recolección (Regla de Negocio Estricta v1.2.6):**
   - Menú filtrado con los puntos o sucursales del proveedor en esa ruta.
   - Opción `➕ Otro Punto / Sucursal...` con campo de texto libre.
   - **Bloqueo activo:** Si este campo no está seleccionado, la aplicación bloquea la selección de materias primas y kilos, hace scroll automático al campo y lo hace vibrar en color rojo.
8. **Catálogo Táctil de Materias Primas:**
   - 16 botones táctiles grandes con iconos descriptivos:
     - 🛢️ ACEITE
     - 🐮 CABEZAS
     - 🗑️ DESPERDICIO
     - 🐷 EMPELLA
     - 🥓 GORDANA
     - 🥩 HARINA CARNE
     - 🦴 H. VAPORIZADO (Harina de Hueso Vaporizada)
     - 🦴 HUESO BLANCO
     - 🦴 HUESO CALCINADO
     - 🐷 HUESO CERDO
     - 🦴 HUESO SECO
     - 🧈 MANTECA
     - 🧈 MARGARINA
     - 🐔 PIEL POLLO
     - 🧈 SEBO
     - 🧈 SEBO EN RAMA
9. **Registro de Kilos:**
   - Teclado numérico grande optimizado para pantalla táctil (`inputmode="decimal"`).
   - Botón `➕ Registrar producto`: Permite añadir múltiples materias primas dentro de la misma recolección.
10. **Observaciones / Novedades:**
    - Campo de texto opcional para incidentes en el punto (calidad del producto, demoras, etc.).
11. **Firma Digital del Proveedor:**
    - Canvas táctil interactivo con botón para borrar firma si se requiere corregir.
12. **Comprobante Digital (Voucher) & WhatsApp:**
    - Al guardar, se genera un recibo digital oficial (`REC-XXXXX`).
    - Botón para **Compartir por WhatsApp**: Genera un mensaje formateado con fecha, hora, conductor, ruta, proveedor, punto, detalle de kilos y confirmación de firma.
    - Botón para **Imprimir**: Formato optimizado para impresión térmica o PDF.

---

### 4.2 Módulo de Administración (`#admin-view`)

Panel de control para supervisión y auditoría en tiempo real:

1. **Métricas en Tiempo Real (Chart.js):**
   - Gráfico de barras: Total de Kilos recolectados agrupados por Proveedor.
   - Gráfico circular (Doughnut): Distribución de Kilos por Materia Prima.
2. **Tabla de Auditoría:**
   - ID de recolección, Fecha/Hora, Conductor, Ruta, Proveedor, Punto/Sucursal, Productos, Kilos totales, Observaciones y Estado de sincronización.
3. **Exportación de Datos:**
   - Descarga inmediata de reportes consolidados en formato **CSV** compatible con Microsoft Excel y Google Sheets.
4. **Filtros Avanzados:**
   - Filtrado por rango de fechas, conductor específico o proveedor.

---

## 📊 5. Estructura de Datos en Google Sheets (`DB_App_Conductores.gsheet`)

La hoja de cálculo central contiene 4 pestañas fundamentales:

### Pestaña 1: `Recolecciones` (12 Columnas en Orden Estricto)

| Col | Nombre de Columna | Tipo | Descripción |
|:---:|---|---|---|
| **A** | `ID_Recoleccion` | Texto | Código único transaccional (ej: `REC-1756891234567`) |
| **B** | `Fecha_Hora` | Texto | Fecha y hora formateada (`DD/MM/YYYY, HH:MM AM/PM`) |
| **C** | `Ruta` | Texto | Nombre de la ruta seleccionada |
| **D** | `Conductor` | Texto | Nombre del conductor que realizó la recolección |
| **E** | `Proveedor` | Texto | Nombre del proveedor o cliente |
| **F** | `Punto_Sucursal` | Texto | Sede, punto o municipio exacto de la recolección |
| **G** | `Materia_Producto` | Texto | Nombre de la materia prima (una fila por producto) |
| **H** | `Kg` | Número | Kilos netos recolectados |
| **I** | `Observaciones` | Texto | Novedades reportadas por el conductor |
| **J** | `Ubicacion_GPS_Real` | Texto | Coordenadas GPS del dispositivo (o `0`) |
| **K** | `Precio` | Moneda | **Precio unitario por kg**: Obtenido automáticamente por el script según el histórico del proveedor |
| **L** | `Valor` | Moneda | **Total Liquidación**: Calculado automáticamente (`Kg * Precio`) |

> 🔒 **Regla de Privacidad:** Las columnas **K** (`Precio`) y **L** (`Valor`) se calculan exclusivamente en Google Apps Script. El conductor jamás ve precios ni dinero en la interfaz móvil.

### Pestaña 2: `Productos`
- Columna A: `Nombre` (Nombre de la materia prima).
- Columna B: `Estado` (`Activo` o `Inactivo`).

### Pestaña 3: `Conductores`
- Columna A: `Nombre` (Nombre completo del conductor).
- Columna B: `Estado` (`Activo` o `Inactivo`).
- Columna C: `Contraseña` (PIN o clave individual de acceso a la app móvil).

### Pestaña 4: `Puntos_Rutas`
- Matriz completa de logística: Ruta, Proveedor, Punto/Sucursal, Dirección, Teléfono, Horario Programado, Frecuencia y Estado.

---

## 📁 6. Estructura de Archivos del Proyecto

```
PROTEINAGRO/
├── index.html                   # Interfaz principal (HTML5, PWA, Vistas Driver & Admin)
├── app.js                       # Lógica central del sistema, Firebase, validaciones y sincronización
├── styles.css                   # Diseño visual responsive móvil/desktop, animaciones de error y estilos
├── Code.gs                      # Código backend de Google Apps Script (Webhook doGet/doPost)
├── build_code_gs.py             # Script de apoyo para compilación/generación de Code.gs
├── README.md                    # Documentación rápida del repositorio
├── PROYECTO.md                  # Este documento integral del proyecto
├── .gitignore                   # Exclusiones de Git (node_modules, cachés, etc.)
├── .vercelignore                # Exclusiones de despliegue en Vercel
│
├── DB_App_Conductores.xlsx      # Copia local de respaldo de la base de datos de Google Sheets
├── CONSOLIDADO RUTAS.xlsx       # Matriz histórica de rutas y programación semanal
├── CUENTA 2026.xlsx             # Plantilla y consolidado contable anual
├── CUENTA PROVEEDORES HUESO...  # Archivo de tarifas y proveedores de hueso
├── Proteinagro_Digital_...pdf   # Presentación corporativa de la evolución digital
├── planilla.pdf                 # Formato físico antiguo (reemplazado por esta app)
└── app-recolecciones/           # Proyecto experimental React/Vite (en desuso, producción usa vanilla)
```

---

## 📜 7. Historial de Versiones y Changelog

### `v=1.7.2` (Octubre 2026) - Versión Actual
- **Filtro por Frecuencia de Itinerario Semanal en Cierre Diario:**
  - **Exclusión de Puntos de Otros Días:** Al auditar una fecha y ruta específica (ej. Martes en Ruta 4), el sistema filtra los puntos programados basándose en la columna `Frecuencia_Dias` de Google Sheets mediante la función `puntoAplicaParaDia()`.
  - **Cálculo Exacto de Cobertura:** Puntos pertenecientes a otros días (ej. Miércoles o Jueves) ya no aparecen indebidamente como `❌ PENDIENTE` ni inflan el denominador de puntos asignados, corrigiendo la cobertura de Ruta 4 un día Martes del 23% (3/13) al 38% real (3/8).
  - **Inclusión Automática de Visitas Reales / Extras:** Cualquier visita de campo con recolección efectuada hoy se incluye en el cálculo y checklist con etiqueta distintiva `⚡ Visita Adicional`.
  - **Blindaje de Zona Horaria:** Extracción segura de componentes de fecha `new Date(Y, M - 1, D, 12, 0, 0)` evitando desfases UTC-5 en la determinación del día de la semana.
  - **Conmutador Reactivo y Feedback Visual:** Checkbox `#cierre-solo-dia` activo por defecto con re-evaluación instantánea al conmutar, píldora `#cierre-dia-semana-pill` y actualización dinámica de títulos (`Progreso de Cobertura (Martes)` y `Puntos Programados (Martes)`).

### `v=1.7.1` (Octubre 2026)
- **Optimización Visual y Selector Táctil Rápido de Atados:**
  - **Eliminación de Colisión en Campo de Entrada:** Corrección del traslape entre el texto/placeholder y el indicador `ATADOS` mediante `.input-with-unit.unit-atados .huge-input` (`padding-right: 130px`) y badge tipo pastilla color ámbar (`#fef3c7`, borde `#fde68a`, texto `#b45309`).
  - **Botonera Táctil Rápida (1 a 5 Atados):** Selector directo `[1] [2] [3] [4] [5]` en el formulario del conductor que asigna el valor con un solo clic/toque, evitando el despliegue del teclado virtual en dispositivos móviles.
  - **Sincronización Reactiva:** El valor ingresado activa dinámicamente el botón correspondiente (`.active`), reseteando al cambiar o registrar producto. Placeholder limpio fijado en `0`.
  - **Actualización PWA:** Registro del Service Worker actualizado a `v1.7.1` con recarga de caché transparente.

### `v=1.7.0` (Octubre 2026)
- **Módulo de Unidades Diferenciadas (Kg vs Atados de Leña):**
  - Soporte operativo para la materia prima `LEÑA` que se liquida por unidad de viaje completo de camión (`Atado`).
  - Límite operativo máximo de 5 atados por recolección con validaciones de capacidad y bloqueo.
  - Segregación matemática estricta: en ningún punto se suman Kg con Atados; persistencia y reportería independientes.
  - Soporte oficial administrativo, comprobantes digitales, cierre diario y exportación CSV adaptados.

### `v=1.5.6` (Octubre 2026)
- **Resolución de Pérdida Silenciosa de Datos por `mode: no-cors`:**
  - Se eliminó el modo ciego `no-cors` de las peticiones `fetch` en `enviarAGoogleSheets` (`app.js`).
  - Ahora la PWA evalúa de forma estricta la respuesta real (`response.ok`). Si Google Sheets experimenta saturación o error 500, la app detecta el fallo, mantiene el registro como pendiente y permite que el motor de Auto-Sync en segundo plano (cada 5 minutos) lo reintente hasta lograr entrega garantizada.
- **Homologación Oficial Estricta de Rutas:**
  - Implementación de `homologarRuta(texto)` sincronizada tanto en el cliente (`app.js`) como en el servidor (`Code.gs`).
  - Fusión de 27 variantes dispares (por diferencias de mayúsculas, tildes o paradas añadidas) bajo el catálogo oficial de 9 rutas:
    - `RUTA 1: Santa Elena / Cavasa`
    - `RUTA 2: Cali (Norte / Sur / Oriente juanchito)`
    - `RUTA 2: Cali Sur / Oriente/ Juanchito)`
    - `RUTA 3: Puerto Tejada / Villarica / Jamundí / Pance`
    - `RUTA 4: Buga / Roldanillo / Zarzal / Tuluá`
    - `RUTA 5: Palmira / Villagorgona / Carmelo`
    - `RUTA 6: Oriente/Sur`
    - `RUTA 7: Yumbo/Belalcazar`
    - `PLANTA SAN JOAQUIN`
    - *(Especial: `Buenaventura`)*
  - Aplicación automática en formulario de recolección, módulo de novedades y edición administrativa.
- **Prevención de Salto Fantasma de Filas en Sheets (Fix de `appendRow` ciego):**
  - Corrección en `Code.gs`: se reemplazó `sheet.appendRow()` (que saltaba al final absoluto de la hoja al encontrar huecos o filas vacías como la fila 5142) por un escaneo dinámico de la columna B (`Fecha_Hora`).
  - Las nuevas recolecciones se insertan de forma contigua e ininterrumpida exactamente en la fila siguiente (`targetRow = lastRow + 1`).
- **Reparación de Kilos Anómalos y Base Consolidada:**
  - Detección y corrección de 16 registros corruptos con pesos en notación científica (> 50.000 kg o billones) de agosto y septiembre, restituyendo sus pesos reales a partir del desglose de productos.
  - Consolidación del archivo maestro `DB_App_Conductores_HOMOLOGADO_2134.xlsx` con exactamente 2.134 registros limpios, 12 columnas oficiales de Google Sheets, IDs estándar `REC-timestamp` y separación estricta de productos y kilos.

### `v=1.5.2` (Septiembre 2026)
- **Integración Oficial de Rutas 6 y 7:**
  - **`RUTA 6: Oriente/Sur`:** 9 paradas de recolección operativas (*Mercaunión, Cañaveral Ingenio, Cañaveral Limonar, Cañaveral Pasoancho, Sevillana Pasoancho, La Montaña Pasoancho, Orlando Martínez, Distribuidora Millán, La Esperanza*). Frecuencia: Miércoles y Sábados.
  - **`RUTA 7: Yumbo/Belalcazar`:** 8 sedes exclusivas de Belalcázar (*B1-Principal, B2-Galería, B3-Planta Belomo, B5-Guacanda, B6-Rozo, B8-Bolívar, B9-Uribe, B11-Guabinas*). Frecuencia: Jueves.
- **Sincronización en Vivo de Rutas vía Gviz CSV:**
  - Consulta directa de la pestaña `Rutas` en tiempo real con orden jerárquico estricto (Rutas 1 a 7 y Planta San Joaquín fija al final).
  - Consulta de `Puntos_Rutas` con parámetro `&headers=1` para impedir la absorción de los primeros registros de la Ruta 1.
- **Matriz Completa de 126 Puntos Offline-First:**
  - Actualización de `CATALOGO_PUNTOS_RUTAS_DEFAULT` en `app.js` con los 126 puntos oficiales del tarifario auditado 2026.
  - Actualización del itinerario semanal de recolección (`actualizarItinerarioDelDia()`) y modal de edición administrativa.

### `v=1.5.1` (Septiembre 2026)
- **Blindaje Total de Actualización Inmediata en Navegadores de PC:**
  - **Cabeceras Anti-Caché en Vercel (`vercel.json`):** Configuración explícita de `Cache-Control: no-cache, no-store, must-revalidate` para `/sw.js` e `index.html`. Evita que Chrome y Edge en Windows retengan el Service Worker viejo en la caché de disco HTTP.
  - **Recarga Anti-Caché en Service Worker:** En `controllerchange` y `message RELOAD_PAGE`, se reemplazó el reload convencional por recarga con bypass forzado de caché `?v=1.5.1&t=Date.now()`.
  - **Detección Automática de Actualización al Enfocar Pestaña:** Se agregó un listener a `visibilitychange` en `app.js` para que cada vez que el usuario vuelva a la pestaña de ProteinAgro en su PC, el navegador verifique en segundo plano si hay una nueva versión (`reg.update()`).
  - **Botones de Actualización Universal (Acceso en 1 Clic):**
    - En la **Pantalla de Login** (Conductor y Administrador): badge interactivo `🔄 v1.5.1` y enlace auxiliar *"¿En PC o celular y no ves cambios? Clic aquí"*.
    - En la **Cabecera del Panel Administrativo**: badge interactivo `🔄 v1.5.1`.
    - En el **Formulario de Conductor**: badge en cabecera y botón de pie de formulario.

### `v=1.5.0` (Septiembre 2026)
- **Transmisión Redundante Blindada POST + GET (`enviarAGoogleSheets`):**
  - Cambio a canal prioritario `POST` con cabecera `application/x-www-form-urlencoded` y cuerpo `payload=...` en `app.js`.
  - Inmune a interferencias de vistas HTML en `doGet` (como la colisión generada por `Conciliador_Admin.gs`).
  - Envío secundario redundante vía `GET` para garantizar entrega en proxies corporativos o entornos restrictivos.
- **Soporte Integral para Novedades (`saveNovedad`):**
  - Manejo explícito de la acción `saveNovedad` tanto en `doGet` como en `doPost` en `Code.gs`.
  - Inserción correcta de `Visita Fallida: Causal` con 0 Kg, geolocalización, observaciones y estado en la hoja `Recolecciones`.
- **Botón de Re-sincronización Masiva en Panel Administrador:**
  - Incorporación del botón `🔄 Re-sincronizar Sheets` (`resincronizarTodoAGoogleSheets()`) en el panel de administración de `index.html`. Permite reenviar con un clic todos los registros locales (`recolecciones_backup`) que se hayan acumulado sin riesgo de duplicidad gracias a la deduplicación nativa de `Code.gs`.
- **Deduplicación y Filtrado Antifantasmas en `Code.gs`:**
  - Prevención de filas fantasmas `[object Object]` mediante verificación segura del tipo de producto y omitiendo registros vacíos sin producto ni kilos a menos que sean novedades declaradas.
- **Acción de Eliminación por ID (`deleteRecoleccion`):**
  - Incorporación de `eliminarRecoleccionSheet()` en `Code.gs` para depurar o limpiar filas de prueba por su ID.

### `v=1.4.9` (Septiembre 2026)
- **Sincronización Directa de Catálogos Anti-Fallo (Google Sheets Gviz):**
  - Implementación de `sincronizarCatalogosDesdeGviz()` en `app.js`: consulta directa a Google Sheets vía CDN/Gviz CSV para cargar Productos y Puntos_Rutas con 0ms de latencia, asegurando que la App nunca se quede sin actualizar aunque el Webhook de Apps Script devuelva HTML o sufra bloqueos de despliegue.
  - Parseo seguro de respuestas HTTP protegiendo la lectura de JSON contra respuestas HTML imprevistas.
- **Catálogo Completo de 24 Productos:**
  - Inclusión de los 24 productos en `DEFAULT_PRODUCTOS` y en la grilla visual de `index.html` (incorporando `PIELES`, `HARINA CARNE`, `HARINA DE HUESO VAPORIZADA` y `SEBO`).
  - Mapeo de íconos en `PRODUCT_DISPLAY_MAP` para `PIELES` (📦).
- **Resolución de Colisión de `doGet` en Google Apps Script:**
  - Centralización del handler en `Code.gs` con soporte para `view=conciliador` (retornando la interfaz del Conciliador de forma integrada) y renombrado en `Conciliador_Admin.gs` para evitar colisiones que anulaban la API móvil de conductores.

### `v=1.4.8` (Septiembre 2026)
- **Desacople de Formato Tabla y Estandarización de Catálogos:**
  - **Resolución de incompatibilidad con Tablas nativas:** Retiro del formato tabla en `Productos` y `Puntos_Rutas`, evitando la absorción de la fila 1 y restaurando la cuadrícula de celdas estándar 100% compatible con Google Apps Script.
  - **Catálogo de Productos Ampliado:** Activación de 21 materias primas oficiales (*Mantequilla, Orejas de Cerdo, Pulmón de Cerdo, Calambombos, Tráqueas, Leña, Pieles, etc.*) con filtrado estricto de productos inactivos.
  - **Matriz de Puntos Completa (126 Puntos):** Restauración de los 11 puntos oficiales de la Ruta 1 (*Bodega Santa Elena, Garay, Cavasa, etc.*) y balanceo integral de 126 puntos distribuidos entre Ruta 1 a 7 y Planta San Joaquín.
- **Blindaje Inmutable de Tarifas y Precios Manuales:**
  - `inicializarPestanaTarifas()` lee previamente todas las tarifas existentes y las preserva al 100%, garantizando que ningún precio manual asignado por gerencia sea sobreescrito ni reseteado.
- **Liquidador Masivo de Recolecciones Pendientes:**
  - Creación de `liquidarRecoleccionesPendientes()` en `Code.gs`: escaneo y cálculo automático de `Precio` (cruce jerárquico con `Tarifas` y fallback histórico) y `Valor = Kg * Precio` para todas las filas vacías de `Recolecciones`, manteniendo intactos los registros ya costeados.

### `v=1.4.7` (Septiembre 2026)
- **Organización Jerárquica por Rutas y Planta San Joaquín al Final:**
  - **Orden Estricto de Rutas:** Se implementó `obtenerPesoRuta()` en `Code.gs` para estructurar tanto la pestaña `Puntos_Rutas` como `Tarifas` en orden numérico estricto: **Ruta 1**, **Ruta 2**, **Ruta 3**, **Ruta 4**, **Ruta 5**, **Ruta 6**, y dejando permanentemente a **PLANTA SAN JOAQUIN** en el bloque final de ambas tablas.
  - **Catálogo Oficial Unificado de 122 Puntos:** Reintegración total de los 22 puntos y proveedores de entrega directa en planta (*Heber Gamboa, Milson González, Graxpro, Carlos Caicedo, etc.*) junto a los 100 puntos de las rutas de recolección en campo, asegurando 122 paradas operativas consistentes entre la PWA móvil y Google Sheets.
  - **Protección y Restauración de Encabezados (9 Columnas):** Funciones `restaurarPlantaSanJoaquin()` y `restaurarEncabezadosPuntosRutas()` para blindar la fila 1 de `Puntos_Rutas` (`Ruta`, `Proveedor`, `Punto_Sucursal`, `Direccion`, `Telefono`, `Horario_Estimado`, `Frecuencia_Dias`, `Estado`, `Materias_Frecuentes`) con formato verde corporativo.
  - **Tarifario sin Registros Genéricos:** Limpieza de filas comodín innecesarias (`"General"`), limitando la hoja `Tarifas` exclusivamente a puntos reales de cada ruta con precios fijos y soporte para estado `Pendiente Precio`.

### `v=1.4.6` (Septiembre 2026)
- **Módulo Centralizado de Tarifas Vigentes (`Tarifas`):**
  - **Función de Auto-Poblado Dinámico (`inicializarPestanaTarifas`):** Recopila en vivo desde la hoja de cálculo todos los proveedores históricos y de catálogo, asignando su precio más reciente a los productos cotizados (`Activo`) y creando automáticamente todas las combinaciones restantes en blanco con estado `Pendiente Precio` para ser alimentadas por la administración.
  - **Motor Híbrido de Liquidación Inmutable (`obtenerPrecioTarifa`):**
    - Consulta primero la pestaña `Tarifas` por `Proveedor` + `Punto` específico o `Proveedor` + `Todas las Sucursales`.
    - Si la tarifa está definida, estampa el valor monetario como dato plano e inmutable (sin fórmulas `BUSCARV`), protegiendo el histórico contable ante futuras renegociaciones.
    - Si la tarifa aún está en blanco (`Pendiente Precio`), utiliza de forma transparente el buscador histórico de `Recolecciones` como respaldo de seguridad, garantizando cero interrupciones en la operación en campo.

### `v=1.4.5` (Septiembre 2026)
- **Blindaje y Restauración de Kilos en Google Sheets vs Soporte Oficial (Fix de Auto-Conversión a Fecha):**
  - **Diagnóstico y Corrección de Causa Raíz:** Se identificó y resolvió el fenómeno en Google Sheets / Excel con configuración regional de Colombia (`es_CO`), donde valores decimales de kilos con punto (ej. `28.2`, `24.9`, `23.5`, `3.4`) eran interpretados erróneamente por la hoja de cálculo como fechas (`28/02/2026`, `24/09/2026`), almacenándose como números de serie enteros (`46081`, `46289`) y mostrándose como `46.081,00`, corrompiendo la liquidación contable.
  - **Blindaje Numérico Estricto en `Code.gs` (`parseKilosNumero`):** Se implementó una función de coerción numérica obligatoria en el backend de Google Apps Script que garantiza que toda cantidad de kilos enviada desde la app sea convertida a un número primitivo flotante (`Number`) antes de ser insertada en la hoja con `appendRow`, impidiendo que Google Sheets auto-convierta el texto a fecha.
  - **Módulo de Reparación Masiva en `Code.gs` (`corregirKilosFechasSheet`):** Función de recuperación automatizada que examina toda la pestaña `Recolecciones`, detecta números de serie residuales de fechas en la columna `Kg` (rango 45000 a 48000), extrae matemáticamente los días y meses para restituir los kilos decimales originales exactos (`28.2`), y recalcula automáticamente la columna `Valor` (`kilos * precio`). Puede ejecutarse desde el editor de Google Apps Script o vía Webhook con `action=corregirKilosFechas`.
  - **Consistencia Total Firestore vs Sheets:** El soporte oficial (que lee directamente de Firestore) se mantiene como la fuente de verdad absoluta y ahora coincide de forma 100% idéntica con los registros de Google Sheets.

### `v=1.4.4` (Septiembre 2026)
- **Módulo de Edición y Corrección de Recolecciones para Administrador (`✏️ Editar`):**
  - **Edición en Línea de Recolecciones:** Incorporación del botón `✏️ Editar` en cada fila de la tabla del panel administrativo. Permite corregir errores cometidos por los conductores al ingresar productos, kilos, ruta, conductor, fecha, proveedor, punto o sucursal y observaciones.
  - **Gestión Dinámica de Productos:** Permite añadir nuevos productos (`➕ Agregar Producto`), modificar productos existentes con selector desplegable oficial, editar los pesos en kilos y eliminar ítems erróneos con cálculo automático en vivo del Total de Kilos.
  - **Sincronización Bidireccional Inmediata:** Al guardar los cambios, la corrección se actualiza de inmediato en **Firebase Firestore**, en la memoria local del navegador y se envía a **Google Sheets** vía Webhook (`action=updateRecoleccion`), eliminando automáticamente las filas desactualizadas en la hoja contable y re-insertando los datos corregidos con precios y valores recalculados.
  - **Actualización Inmediata de Soportes Oficiales:** Los comprobantes de soporte oficial (voucher digital e impresión/WhatsApp) se actualizan al instante sin discrepancias.
- **Normalización Estricta a Nombre Propio (Title Case) para Conductores:**
  - **Corrección de Conductores en Minúsculas:** Se corrigió el nombre de `Francisco Larrahondo` (anteriormente en minúsculas en fallbacks y cachés residuales) y `Luz Elena Lopez`, garantizando que siempre se presenten en Nombre Propio profesional en el login, cabeceras, formularios, tablas y vouchers.
  - **Sincronización Dinámica con Google Sheets Gviz:** `sincronizarCredencialesDesdeGviz()` ahora lee en vivo la pestaña `Conductores`, formatea automáticamente a Nombre Propio (`aNombrePropio()`), actualiza los selectores dinámicos y guarda las credenciales individuales de forma insensible a mayúsculas/minúsculas para evitar bloqueos de PIN.
  - **Saneamiento Automático de Caché:** Purga automática de cachés antiguas en navegadores para que los usuarios vean de inmediato los nombres corregidos.

### `v=1.4.3` (Septiembre 2026)
- **Formato Inteligente de Miles en Kilos (es-CO):**
  - **Formateo en Vivo en Campo de Kilos:** El campo `#kilos` se actualizó para formatear automáticamente con separador de punto de miles (ej. `150000` se muestra como `150.000` en tiempo real mientras el conductor digita), conservando la posición natural del cursor.
  - **Soporte de Decimales:** Permite ingresar decimales con coma `,` o punto `.` (ej. `150.000,5`), parseando limpiamente al valor numérico flotante.
  - **Formateo en Lista de Productos:** La lista de productos agregados por el conductor muestra la cantidad con separador de miles (ej. `150.000 kg`).
  - **Formateo en Comprobante Digital y WhatsApp:** El voucher en pantalla y el mensaje para compartir por WhatsApp reflejan las cantidades y el total general en formato de miles (ej. `150.000 KG`).
  - **Formateo en Panel Administrativo:** La tabla de recolecciones recientes y el buscador de soportes oficiales formatean los kilos totales e individuales con separador de miles.
  - **Integridad Numérica Total:** La base de datos (Firestore, Google Sheets y LocalStorage) almacena el valor numérico puro (`150000`), manteniendo 100% intactas las operaciones matemáticas, gráficos y fórmulas contables.

### `v=1.4.2` (Septiembre 2026)
- **Módulo Independiente de Reporte de Novedades y Visitas Fallidas (`⚠️ Registrar Novedad / Visita Fallida`):**
  - **Constancia Oficial con 0 Kg:** Permite al conductor registrar formalmente visitas donde no se pudo recolectar producto, guardando el registro con `totalKilos: 0` y estado `Visita Fallida`.
  - **10 Causales Estandarizadas:** Desplegable intuitivo con 10 opciones predeterminadas (*Establecimiento Cerrado, Sin Materia Prima Disponible (0 Kg), No Pueden Atender en el Momento, Sin Parqueo / Acceso Bloqueado, Encargado Ausente, Producto Aún en Proceso, No Cumple Calidad / Mal Estado, Entregado a Otro Recolector, Camión Lleno (Capacidad Máxima), Otra Novedad*).
  - **Evidencia Fotográfica Obligatoria desde Cámara Móvil:** Input nativo con `capture="environment"` para abrir la cámara trasera del dispositivo móvil directamente. Validación estricta que impide registrar la novedad sin foto de constancia.
  - **Compresión Nativa en Canvas:** Reducción automática de imágenes pesadas a máximo 960px y compresión JPEG calidad 0.72 (~80-120 KB), garantizando subida ultrarrápida incluso en redes 3G o zonas con baja cobertura.
  - **Almacenamiento en Firebase Storage & Tri-Persistencia:** Las fotos se almacenan en `novedades/NOV-XXXXX.jpg` en Cloud Storage, con respaldo de URL en Firestore, registro en LocalStorage (`recolecciones_backup`) y sincronización inmediata con la hoja contable de Google Sheets vía Webhook.
  - **Captura Automática de GPS:** Coordenadas de geolocalización en vivo (`latitud, longitud`) registradas para auditoría del punto visitado.
  - **Comprobante Digital y Soporte WhatsApp:** Generación inmediata del comprobante oficial de novedad en pantalla con opción de compartir por WhatsApp con operaciones y administración.
  - **Cero Regresiones:** El formulario y flujo principal de recolección normal de kilos no fue modificado y continúa funcionando al 100%.

### `v=1.4.1` (Septiembre 2026)
- **Motor Inteligente de Precios Históricos y Formato Nombre Propio (Title Case):**
  - Búsqueda automatizada en Google Apps Script (`Code.gs`) de precios históricos previos por proveedor, punto y producto con normalización de texto.
  - Cálculo automático de `Valor = Precio * Kg` en la hoja contable `Recolecciones`.
  - Conversión automática a formato Nombre Propio (`=NOMPROPIO`) para Conductor, Ruta, Proveedor, Punto y Materia Prima al guardar en Google Sheets.

### `v=1.3.8` (Septiembre 2026)
  - **Validación Estricta de Claves Asignadas:** Se corrigió la lógica en `handleConductorLogin` para que ningún conductor con contraseña configurada en Google Sheets pueda ingresar con el PIN dummy `1234`. La clave `1234` queda bloqueada y solo se acepta la contraseña real asignada a cada conductor (ej. Jairo Peña: `5301`).
  - **Sincronización Directa de Credenciales en Vivo (Google Sheets Gviz):** Se implementó `sincronizarCredencialesDesdeGviz()` como canal directo en tiempo real hacia la pestaña `Conductores`, leyendo la Columna C (`Contraseña`) con soporte CORS total. Esto garantiza que cualquier cambio de contraseña en Google Sheets se refleje de inmediato en la app sin depender del despliegue del Webhook de Apps Script.
  - **Eliminación de Caché Obsoleta de PINs:** Se añadió un saneador en el arranque de la app que purga cualquier valor residual `1234` guardado en el `localStorage` de navegadores móviles para conductores cuya clave real difiera de `1234`.
  - **Respaldo Oficial Offline `DEFAULT_CONDUCTORES_AUTH`:** Incorporación en el código base de las contraseñas oficiales asignadas a los 7 conductores activos (Ricardo: 1649, Hernando: 8063, Emer: 6860, Jairo: 5301, Carolina: 1306, Luz Elena: 6700, Francisco: 1234).

### `v=1.3.7` (Septiembre 2026)
- **Autenticación Individual por Conductor vía Google Sheets & Acceso Administrativo Discreto:**
  - **Claves Individuales desde Google Sheets:** La pestaña `Conductores` incorpora la Columna C (`Contraseña`). Cualquier PIN o clave asignada o modificada en Sheets se sincroniza en vivo con la app móvil.
  - **Fijación e Inmutabilidad de Conductor en Recolección:** Al autenticarse el conductor, su nombre queda fijado y bloqueado (`disabled`) en el formulario con insignia visual `🔒 Sesión Activa`. Se elimina el doble tipeo/selección y se garantiza 100% de trazabilidad (ningún conductor puede registrar por error a nombre de otro).
  - **Acceso Administrativo Discreto:** La pantalla de login presenta una experiencia 100% orientada al conductor con selector rápido y PIN, incorporando al pie un enlace discreto (`🔐 Acceso Administrativo`) que permite al administrador autenticarse y abrir el panel de control.
  - **Persistencia de Sesión y Resiliencia Offline:** La app guarda la sesión activa en `sessionStorage` para no pedir clave al recargar la página en ruta, y almacena en `localStorage` las credenciales para permitir ingreso y registro seguro incluso en zonas rurales sin cobertura celular.

### `v=1.3.6` (Septiembre 2026)
- **Corrección de Ordenamiento Cronológico y Visualización de Recolecciones del Día:**
  - **Diagnóstico y Corrección de Consulta Firestore:** Se identificó que la consulta anterior ordenaba por el campo de texto `fecha` de forma lexicográfica/alfabética descendente (`"9/9/2026"` > `"10/9/2026"`), lo cual provocaba que al superar los 100 registros en la base de datos, las recolecciones del día 10 de septiembre (`10/9/2026`) quedaran relegadas y excluidas del límite de la consulta.
  - **Incorporación de Campo `timestamp` y Migración Retroactiva:** Se incorporó el campo numérico `timestamp: Date.now()` en cada nuevo registro y se ejecutó un script de backfill que actualizó el 100% de los documentos históricos (157 registros) con su marca de tiempo exacta en milisegundos.
  - **Ordenamiento Multicriterio Cronológico Real:** La consulta administrativa en tiempo real ordena por `timestamp desc` e implementa en memoria la función `parseFechaRecoleccion()`, garantizando que todas las recolecciones del día actual se ubiquen de forma inmediata en las primeras posiciones de la tabla y del caché.
  - **Formateo de Fecha Confiable sin Inversión de Mes/Día:** Se eliminó la ambigüedad de `new Date(data.fecha)` que interpretaba fechas latinas `DD/MM/YYYY` como meses anglosajones (ej. 10 de septiembre como 9 de octubre), desplegando ahora en pantalla y en exportación CSV el formato legible exacto `DD/MM/YYYY HH:MM:SS`.

### `v=1.3.5` (Septiembre 2026)
- **Generador de Soporte Oficial de Recolección en Rol Administrador:**
  - Incorporación del botón `📄 Emitir Soporte Oficial` en la barra de acciones del Panel Administrativo (`#admin-support-modal`).
  - **Autollenado Inteligente por Filtros (Opción 1):** Al ingresar **Fecha** (calendario nativo), **Proveedor** y **Punto / Sucursal**, el sistema busca de forma automática en el historial existente y autocompleta todos los datos de la recolección: Conductor, Ruta, lista de productos recolectados con sus iconos oficiales, total de kilos y observaciones.
  - **Manejo de Múltiples Viajes:** Si un proveedor registra más de una recolección en la misma fecha y punto (ej. dos viajes de ruta en el mismo día), se presenta un selector de viajes (`Viaje #1`, `Viaje #2`) para elegir la recolección exacta a emitir.
  - **Acceso Rápido desde la Tabla de Recolecciones:** Cada fila de la tabla de recolecciones recientes del panel de administración incorpora un botón directo `📄 Soporte` para visualizar y emitir el comprobante oficial en 1 solo clic.
  - **Comprobante Digital Oficial con Fecha Histórica:** Al pulsar `📄 Abrir Soporte Oficial`, se despliega el voucher oficial con la fecha y hora histórica real de la recolección, firma digital capturada en campo, totales con redondeo exacto a 2 decimales, y funciones completas de impresión / PDF y compartir por WhatsApp.
  - **Integridad y Seguridad Contable:** La emisión de soportes desde el rol administrador es estrictamente de lectura y visualización (100% visual). No inserta nuevas filas en Google Sheets ni genera duplicados en Firebase Firestore.

### `v=1.3.4` (Septiembre 2026)
- **Iconografía Oficial en Productos Recolectados y Botones Táctiles:**
  - Implementación del mapa maestro de visualización `PRODUCT_DISPLAY_MAP` en JavaScript, vinculando de forma unívoca cada producto con su icono oficial exacto y etiqueta optimizada para móviles (ej. `🐷 HUESO CERDO`, `🫁 PULMON CERDO`, `🦴 CALAMBOMBO CERDO`, `🪵 LEÑA`).
  - Despliegue de los iconos oficiales en la lista en vivo de productos recolectados en pantalla (`#products-list`).
  - Inclusión de los iconos oficiales en la tabla del comprobante digital (voucher) y en el mensaje generado para compartir vía WhatsApp.
  - Sincronización idéntica entre renderizado estático HTML y dinámico JavaScript al actualizar catálogos.

### `v=1.3.3` (Septiembre 2026)
- **Ordenamiento Alfabético Estricto de Productos (A-Z):**
  - Se ordenaron alfabéticamente los 20 productos oficiales en la cuadrícula táctil de botones del conductor, permitiendo ubicar rápidamente cualquier materia prima desde la **A** (*ACEITE*) hasta la **T** (*TRAQUEAS*).
  - Incorporación de los nuevos productos de la hoja contable con sus emojis característicos: *Calambombo de Res*, *Calambombo de Cerdo*, *Pulmón de Cerdo*, *Orejas de Cerdo*, *Leña*, *Mantequilla*, *Hueso Promoción*, etc.
  - La lista de materias primas recolectadas (`collectedProducts`) se clasifica y muestra en tiempo real en orden alfabético cada vez que se agrega un producto.
  - El soporte digital (voucher en pantalla), el texto generado para compartir por WhatsApp y el registro en base de datos preservan la lista de materias primas recolectadas en estricto orden alfabético.

### `v=1.3.2` (Septiembre 2026)
- **Garantía Inmediata de Filtro en Cascada & Catálogo Embebido:**
  - Integración directa en el cliente del catálogo base oficial con los 122 puntos de recolección, las 6 rutas activas y los 8 conductores oficiales, eliminando esperas de latencia y garantizando operatividad instantánea al 100% incluso sin internet.
  - Priorización de coincidencia exacta por nombre de proveedor antes de coincidencias parciales, evitando que proveedores con nombres parecidos (ej. Supertienda Cañaveral y Frigorivalle) mezclen sus puntos.
  - Extracción limpia de proveedores por ruta directamente desde la matriz, eliminando apariciones erróneas de proveedores de otras rutas.
- **Solución Definitiva de Caché PWA & Auto-Recarga:**
  - Mecanismo de actualización forzada mediante escucha de `controllerchange` y mensajes `RELOAD_PAGE` desde el Service Worker para que los dispositivos móviles apliquen la nueva versión automáticamente.
  - Indicadores visuales claros de versión (`v1.3.2`) en el encabezado y tarjeta de acceso.
  - Botón de soporte rápido `🔄 ¿No ves los cambios? Toca aquí para actualizar` (`forzarActualizacionApp()`) para limpiar Service Workers, Caché Storage y LocalStorage con un solo toque.

### `v=1.3.1` (Septiembre 2026)
- **Filtro Estricto en Cascada (Ruta ➔ Proveedor ➔ Puntos del Proveedor):**
  - Al seleccionar una Ruta, se despliegan exclusivamente los proveedores asignados a esa ruta y el selector de Punto queda en espera (`disabled`) con la indicación *"Primero seleccione un proveedor"*, evitando la visualización desordenada de todos los puntos de la ruta.
  - Al seleccionar un Proveedor, el selector de **Punto / Lugar de Recolección** se activa de inmediato y despliega **únicamente las sedes o puntos que le pertenecen a ese proveedor específico**.
  - Si el proveedor cuenta con exactamente 1 solo punto registrado en esa ruta, el sistema lo preselecciona automáticamente para ahorrarle tiempo de digitación al conductor.
  - Integración armónica con la línea de tiempo del cronograma de paradas (autocompleta proveedor y punto específico).

### `v=1.3.0` (Septiembre 2026)
- **Corrección de Precisión Numérica:**
  - Redondeo estricto a 2 decimales en el pesaje de kilogramos para evitar desfases visuales de punto flotante.

### `v=1.2.9` (Septiembre 2026)
- **Gestor Visual de Instalación PWA:**
  - Se añadieron botones visibles de instalación (`#btn-pwa-install` en la tarjeta de login y `#btn-pwa-install-header` en la barra del conductor).
  - Captura del evento `beforeinstallprompt` para activar la instalación nativa con un solo clic en Android / Chrome / Edge.
  - Mensaje guiado con instrucciones paso a paso para dispositivos iOS (iPhone / Safari) al pulsar el botón de instalación.

### `v=1.2.8` (Septiembre 2026)
- **Seguridad Inmediata de Datos (Punto 1):**
  - Eliminación definitiva del botón `#btn-clear-all` ("🗑️ Borrar Pruebas") en producción y neutralización de su listener en `app.js`, erradicando el riesgo de borrado masivo accidental de la base de datos de Firestore.
- **Limpieza y Rendimiento (Punto 3):**
  - Optimización en la carga de scripts externos de Firebase y Chart.js mediante atributos `defer` y directivas `<link rel="preconnect">`, evitando bloqueos en el hilo principal y mejorando el *First Contentful Paint* (FCP).
  - Migración exhaustiva de estilos inline (`style="..."`) desde `index.html` hacia clases semánticas estructuradas en `styles.css` (panel administrativo, banner de programación, modal del voucher digital y botones).

### `v=1.2.7` (Septiembre 2026)
- **PWA Real Instalable (Punto 1):**
  - Implementación de `manifest.json` oficial con configuración standalone, orientación portrait, color temático `#10b981` y branding ProteinAgro.
  - Generación de paquete de íconos oficiales PWA (`icons/icon-192.png`, `icons/icon-512.png`, `icons/icon.svg`, `icons/favicon.png`).
  - Creación y registro de Service Worker (`sw.js`) con estrategia *Network-First con fallback a Cache* para App Shell offline (excluyendo llamadas en tiempo real de Firebase y Google Sheets).
  - Incorporación de meta tags PWA para iOS (`apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-touch-icon`).
- **Accesibilidad y Zoom Móvil WCAG (Punto 3):**
  - Eliminación de `user-scalable=no` y `maximum-scale=1.0` en el viewport para permitir zoom manual a conductores con dificultades visuales.
  - Incorporación de `touch-action: manipulation;` en CSS para controles táctiles, eliminando retardos de toque (300ms delay) y evitando saltos indeseados.

### `v=1.2.6` (Septiembre 2026)
- **Validación Estricta de Punto de Recolección:**
  - Se bloquea la selección de cualquier producto o ingreso de kilos si el conductor no ha seleccionado previamente el Punto / Lugar de recolección.
  - Alerta visual inmediata con borde rojo pulsante (`.input-error`) y scroll automático al campo faltante.
  - Bloqueo en `+ Registrar producto` y en `Guardar Recolección`.
  - Desactivación de validación nativa silenciosa mediante `novalidate` y control 100% por JavaScript para garantizar compatibilidad móvil (iOS Safari / Android Chrome).

### `v=1.2.5` (Septiembre 2026)
- Se añadió el atributo `required` y asterisco visual `*` al selector de Punto / Lugar de recolección en [index.html](file:///g:/Mi%20unidad/Antigravity/PROTEINAGRO/index.html).
- Ajuste de opciones por defecto para evitar guardados con valor `General`.

### `v=1.2.4` (Agosto 2026)
- **Reordenamiento visual en formulario:**
  1. `Proveedor / Razón Social` (Primer campo prioritario).
  2. `Punto / Lugar de Recolección` (Segundo campo condicionado).

### `v=1.2.3` (Agosto 2026)
- Filtrado dinámico bidireccional entre la Ruta seleccionada y los Proveedores asociados.

### `v=1.2.2` (Agosto 2026)
- Consolidación del canal de envío único en `app.js` y deduplicación por `ID_Recoleccion` en `Code.gs` para prevenir inserciones duplicadas de filas en Google Sheets.

### `v=1.2.1` & `v=1.2.0` (Julio - Agosto 2026)
- Despliegue de nuevo Webhook de Google Apps Script con canal de comunicación triple GET/POST.
- Corrección de variables de teléfono y dirección en el script.

### `v=1.0.0` - `v=1.1.0` (Inicios 2026)
- Lanzamiento inicial en Vercel.
- Migración de firmas en base64 a Firebase Storage.
- Integración de Chart.js y exportación CSV en dashboard administrativo.

---

## ⚙️ 8. Guía de Despliegue y Mantenimiento

### 8.1 Despliegue en Vercel
Cualquier cambio en la rama `main` en GitHub se compila y publica automáticamente en Vercel en menos de 30 segundos:
```bash
git add .
git commit -m "Descripción del cambio"
git push origin main
```
Para forzar la actualización de caché en navegadores de los conductores, incrementar el parámetro de versión en `index.html`:
```html
<script src="app.js?v=X.X.X" defer></script>
```

### 8.2 Despliegue en Google Apps Script
1. Abrir la hoja contable `DB_App_Conductores` en Google Sheets.
2. Ir a **Extensiones** > **Apps Script**.
3. Reemplazar el código con el contenido actualizado de `Code.gs`.
4. Hacer clic en **Implementar** > **Gestionar implementaciones** > **Editar** > **Nueva versión** > **Implementar**.
5. Si la URL cambia, actualizar la constante `GOOGLE_SHEETS_WEBHOOK_URL` en la línea 14 de `app.js`.

### 8.3 Ciclo de Actualizaciones en Dispositivos Móviles (PWA)
- **Actualizaciones de Catálogos (Conductores, Rutas, Puntos):** 100% inmediatas al consultar Google Sheets en vivo con parámetro anti-caché. No requieren compilación ni descarga.
- **Actualizaciones de Código (Lógica y Diseño):** Se gestionan mediante la estrategia **Network-First** del Service Worker (`sw.js`). Al detectar una nueva versión en Vercel, el teléfono descarga los archivos modificados en segundo plano y los reemplaza automáticamente sin requerir intervención manual del conductor ni aprobaciones de tiendas de aplicaciones.
- **Modo Offline:** Si el dispositivo se encuentra sin cobertura en el momento de una actualización, continúa operando normalmente con la versión en caché hasta recuperar señal de red.

---

## 📌 9. Stand-by / Roadmap Prioritario: Módulo de Tarifas Programadas y Re-liquidación Retroactiva
> **Documento de Especificación Completo:** Consulte [`TARIFAS_PROGRAMADAS_PLAN.md`](./TARIFAS_PROGRAMADAS_PLAN.md) para ver la arquitectura técnica detallada y el checklist de ejecución paso a paso.

- **Problema que resuelve:** Evita que cambios futuros de tarifas (ej. renegociación acordada con antelación) afecten las liquidaciones del mes en curso, y elimina el riesgo de que la administración olvide actualizar la tarifa el día exacto de entrada en vigencia.
- **Mecanismo:**
  1. Columna `Vigente_Desde` en la hoja `Tarifas`.
  2. Motor de búsqueda de precios en `Code.gs` que evalúa la fecha histórica del servicio contra la fecha de vigencia.
  3. Módulo de rescate para re-liquidar automáticamente periodos específicos si se olvidó programar la tarifa a tiempo.
- **Activación:** Este requerimiento se encuentra en pausa por decisión de gerencia. Para ponerlo en marcha en cualquier momento, basta con solicitar al asistente: *"Activar el plan de tarifas programadas"* o *"Hacer lo de las tarifas en stand-by"*.

---

## 🚦 10. Sistema de Protección Anti-Duplicados y Semáforo Visual (`Duplicados.gs`)
> **Fecha de Implementación:** 01 de Octubre de 2026  
> **Archivo Asociado:** [`Duplicados.gs`](./Duplicados.gs)  
> **Objetivo:** Prevenir que la digitación manual administrativa duplique recolecciones previamente enviadas por los conductores.

- **Criterio de Duplicidad:** Coincidencia simultánea de:
  1. `Fecha` (normalizada a nivel día calendario `YYYY-MM-DD`, descartando horas).
  2. `Proveedor` (Columna E).
  3. `Materia_Producto` (Columna G).
  4. `Kg` (Columna H, comparado numéricamente).
- **Mecanismo Dual de Protección:**
  1. **Fórmulas de Hoja y Formato Condicional (Semáforo Rojo):** Columnas M (`ID_Clave`) y N (`Alerta`) con `ARRAYFORMULA` que evalúan la unicidad y colorean de rojo pastel toda la fila duplicada.
  2. **Apps Script Reactivo (`Duplicados.gs`):** Activador `onEdit(e)` que vigila la digitación manual y operaciones de copiado/pegado de filas completas, alertando a la administrativa mediante un cuadro emergente modal con los datos del registro original.
- **Inmunidad de la App Móvil:** Las peticiones desde conductores vía Webhook (`appendRow`) no activan eventos de UI (`onEdit`), garantizando cero impacto en la operación de campo.

## 📊 11. Módulo de Cierre Diario y Auditoría de Cobertura de Rutas (`v1.6.0`)
> **Fecha de Implementación:** 01 de Octubre de 2026  
> **Ubicación:** Panel Administrativo (`index.html` y `app.js`)  
> **Objetivo:** Auditar al final de la jornada el cumplimiento físico de los conductores contra la matriz programada, verificando en tiempo real que los datos hayan aterrizado directamente en la base contable de Google Sheets.

- **Mecanismo de Auditoría Directa en Google Sheets (Gviz CSV):**
  - El botón **"Generar Cierre"** no depende de cachés ni de la memoria rápida de Firebase.
  - Realiza una consulta directa e instantánea a la pestaña `Recolecciones` de Google Sheets (`DB_App_Conductores.gsheet`) vía CDN Gviz (`tqx=out:csv`).
  - Extrae y normaliza las marcas de fecha de forma numérica estricta (`día/mes/año`), garantizando total compatibilidad frente a variaciones de formato con o sin ceros a la izquierda (ej: `1/10/2026` vs `01/10/2026`).
  - Aplica comparación de texto tolerante a tildes y diacríticos (ej: *Cañaveral*, *Martínez*, *Villagorgona*) para el cruce exacto entre `Proveedor` y `Punto_Sucursal`.

- **Lógica de Cobertura y Checklist Semafórico:**
  - **Puntos Asignados a la Ruta:** Filtra la matriz matriz de 126 puntos según la ruta seleccionada.
  - **🟢 Éxito (`Auditado en Base`):** Se confirma que el conductor realizó la visita y los kilos ya están registrados y liquidados en Google Sheets. Suma positivamente al avance.
  - **🟡 Novedad (`Visita Fallida`):** Se confirma que el conductor acudió al punto pero reportó una causa justificada (establecimiento cerrado, 0 kg, etc.). Cuenta positivamente como punto cubierto de la ruta.
  - **🔴 Pendiente (`No ha llegado a la Data`):** Alerta a gerencia de que no existe ningún registro el día de hoy en Google Sheets para ese punto (fuga de ruta o registro retenido offline).
  - **Barra de Progreso Dinámica:**
    - `Verde (100%)`: Cobertura perfecta de la ruta.
    - `Naranja (80% - 99%)`: Cobertura aceptable con paradas pendientes.
    - `Rojo (< 80%)`: Incumplimiento crítico de la ruta.
  - **Consolidado de Kilos:** Muestra en tiempo real la sumatoria de todos los kilogramos recolectados en esa ruta específica durante la jornada.

## 🛡️ 12. Sistema Inteligente de Re-sincronización y Blindaje Anti-Duplicados Integral (`v1.6.2`)
> **Fecha de Implementación:** 02 de Octubre de 2026  
> **Archivos Asociados:** [`app.js`](./app.js), [`Code.gs`](./Code.gs)  
> **Objetivo:** Erradicar la duplicación accidental de recolecciones y visitas fallidas en Google Sheets al usar el botón "🔄 Re-sincronizar Sheets", garantizando que únicamente viajen registros verdaderamente pendientes y que el servidor rechace cualquier duplicidad histórica.

- **Diagnóstico del Problema Previo:**
  1. **Envío Ciego en la App Móvil/Web:** El botón `resincronizarTodoAGoogleSheets()` tomaba todos los elementos alojados en `localStorage.recolecciones_backup` (por ejemplo, 6 registros) y los re-enviaba en bucle a Google Sheets, sin validar previamente si ya estaban marcados como `sync_sheets === true` o `Sincronizado`.
  2. **Ventana Ciega de Detección en Apps Script:** En `Code.gs`, la función `guardarRecoleccionSheet()` únicamente examinaba las últimas 200 filas (`lastRowData - 200`). Al tener la base contable más de 2.000 filas y fórmulas de matriz `ARRAYFORMULA`, los registros anteriores quedaban fuera del rango de comprobación y se insertaban nuevamente, activando el semáforo `🚨 DUPLICADO` en la hoja de cálculo.

- **Solución Dual Implementada:**
  1. **Filtro Inteligente de Pendientes en Cliente ([`app.js`](./app.js)):**
     - La función inspecciona `recolecciones_backup` y filtra estrictamente los registros con `!item.sync_sheets` o `estado === 'Offline'`.
     - **Si 0 registros están pendientes:** Informa inmediatamente con alerta preventiva: *"✅ Todos los registros respaldados localmente ya están sincronizados con Google Sheets. Para evitar generar filas duplicadas, no es necesario volver a enviarlos"*, cancelando el envío redundante.
     - **Si existen registros pendientes (ej. 1 de 6):** Notifica con precisión: *"Se detectaron 1 registro(s) pendiente(s) de sincronizar (de 6 en total)"* y transmite **exclusivamente** los registros pendientes.
     - Al confirmar el webhook, actualiza `sync_sheets = true`, `sync_sheets_at = Date.now()` y `estado = 'Sincronizado'`.
  2. **Blindaje de Escaneo Total en Servidor ([`Code.gs`](./Code.gs) v1.4.2):**
     - Se eliminó la ventana restrictiva de 200 filas. Ahora lee y mapea en memoria Columna A (`ID_Recoleccion`) y Columna G (`Materia_Producto`) desde la fila 2 hasta la última fila con datos de `Recolecciones`.
     - Valida `existingRecordsMap[id + '|' + producto]` para materias primas y `existingIdsMap[id]` para novedades (`NOV-`).
     - Si un registro ya existe en Google Sheets, el servidor lo omite en el acto (`Logger.log`), retornando confirmación exitosa sin agregar filas duplicadas a la contabilidad.

## 🚀 13. Arquitectura de Auditoría en 4 Capas Anti-Fallo y Blindaje Decimal (`v1.6.4`)
> **Fecha de Implementación:** 02 de Octubre de 2026  
> **Archivos Asociados:** [`app.js`](./app.js), [`sw.js`](./sw.js), [`index.html`](./index.html), [`Code.gs`](./Code.gs)  
> **Objetivo:** Garantizar 100% de disponibilidad en la auditoría del Cierre Diario ante cualquier eventualidad de red, bloqueador de anuncios (AdBlockers / Brave Shields) o caída de servicio, y blindar el formateo numérico de kilogramos contra errores de punto flotante en JavaScript.

- **Auditoría en Cascada Multi-Capa:**
  1. **Capa 1 (Google Sheets GViz En Vivo):** Conexión directa a la hoja contable. En `sw.js`, `docs.google.com` está explícitamente excluido del interceptor del Service Worker para evitar respuestas `503 Service Unavailable`.
  2. **Capa 2 (Webhook Google Apps Script Respaldo):** Endpoint `action=getRecolecciones&fecha=YYYY-MM-DD` en `Code.gs` que consulta la hoja y devuelve JSON nativo, eludiendo restricciones de CORS y bloqueadores de rastreo.
  3. **Capa 3 (Firebase Firestore en Tiempo Real):** Consulta a la colección `recolecciones` en la nube si Google Sheets no responde por problemas de infraestructura de Google.
  4. **Capa 4 (LocalStorage Offline):** Lee `recolecciones_backup` en el dispositivo para auditar rutas incluso sin conexión a internet.
- **Badge Semafórico de Fuente en la UI:** Etiqueta dinámica que indica al usuario de dónde provienen los datos (`Google Sheets (En Vivo)`, `Google Sheets (Webhook)`, `Firestore (Nube)`, `Memoria Local (Offline)`).
- **Corrección Numérica de Kilogramos (`RangeError: maximumFractionDigits`):**
  - Se corrigió la función `formatKilosDisplay()` que fallaba cuando un número tenía más de 2 decimales o residuos de cálculo flotante (`81.60000000000001`).
  - Ahora se redondea a 2 decimales (`Math.round(num * 100) / 100`) y se acota estrictamente: `minimumFractionDigits = Math.min(2, Math.max(1, decCount))`, garantizando que jamás exceda `maximumFractionDigits: 2`.
- **Actualización Global de Versión:**
## 🔄 14. Sincronización en Vivo y Homologación de Proveedores Oficiales (`v1.6.5`)
> **Fecha de Implementación:** 06 de Octubre de 2026  
> **Archivos Asociados:** [`app.js`](./app.js), [`index.html`](./index.html), [`sw.js`](./sw.js)  
> **Objetivo:** Garantizar que los proveedores mostrados en el modal "Emitir Soporte Oficial" y en la edición administrativa correspondan exactamente con la hoja contable `Puntos_Rutas` en Google Sheets, eliminando nombres contables o cuentas obsoletas y homologando al 100% mayúsculas y minúsculas a formato Nombre Propio / Title Case.

- **Diagnóstico del Problema Previo:**
  1. **Contaminación con Nombres Históricos:** El selector `#admin-search-provider` se llenaba usando `TODOS_LOS_PROVEEDORES`, un arreglo estático que contenía cuentas contables antiguas (`CUENTA 2026`, `CUENTA FABRICA`, `CUENTA SEVILLANA`, etc.) y registros de pruebas.
  2. **Discrepancia y Mezcla de Mayúsculas/Minúsculas:** En Google Sheets y en registros de base de datos coexistían nombres en mayúsculas sostenidas (`SUPERTIENDA CAÑAVERAL`, `MIGAN CAPITAL`, etc.) junto a minúsculas (`la gran colombia`), generando desorden visual y opciones repetidas.

- **Solución Técnica Implementada:**
  1. **Motor de Homologación Inteligente (`homologarNombreProveedor` y `homologarNombrePunto`):**
     - Transforma automáticamente cualquier texto en mayúsculas o minúsculas a formato Nombre Propio / Title Case (ej. *SUPERTIENDA CAÑAVERAL* ➔ *Supertienda Cañaveral*, *la gran colombia* ➔ *La Gran Colombia*).
     - Preserva siglas y acrónimos comerciales (*LG*, *SAS*, *R y E*).
     - Diccionario canónico que unifica variaciones ortográficas históricas (*JHOANATAN MARTINEZ* ➔ *Jhonatan Martinez*).
  2. **Extracción Limpia y Oficial (`getProveedoresOficialesSheets`):**
     - La lista se genera en base a la matriz de datos de la hoja `Puntos_Rutas` obtenida de Google Sheets.
     - Deduplicación insensible a mayúsculas, minúsculas y tildes mediante normalización NFD.
     - Filtro para descartar entradas inactivas o registros genéricos.
  3. **Actualización en Tiempo Real (`refrescarPuntosRutasDesdeSheets`):**
     - Al abrir el modal "Emitir Soporte Oficial" (`btn-admin-support-modal`), el sistema consulta en segundo plano la hoja `Puntos_Rutas` vía Gviz CSV con `cache: 'no-store'`.
     - Si hay cambios en Google Sheets, la lista de proveedores se actualiza inmediatamente en pantalla sin recargar la página.
  4. **Botón Interactivo `🔄 Refrescar Sheets`:**
     - Se añadió un botón de acceso directo en el modal de soporte para forzar la sincronización de proveedores en cualquier momento con feedback visual instantáneo (`⏳ Refrescando...`).
  5. **Blindaje en Edición Administrativa y Comprobantes:**
     - El datalist `#edit-prov-list` en `abrirModalEditarRecoleccion`, el comprobante digital y el mensaje de WhatsApp ahora presentan los nombres 100% homologados y profesionales.

## 🚀 14. Reclasificación Histórica Ruta 1: Santa Elena / Cavasa y Matriz Dinámica (`v1.6.5`)
> **Fecha de Implementación:** 05 de Octubre de 2026  
> **Archivos Asociados:** [`app.js`](./app.js), [`sw.js`](./sw.js), [`index.html`](./index.html), [`Code.gs`](./Code.gs), [`Migracion_Ruta1.gs`](./Migracion_Ruta1.gs), [`MIGRACION_RUTA1_SANTA_ELENA.md`](./MIGRACION_RUTA1_SANTA_ELENA.md)  
> **Objetivo:** Invertir y estandarizar la clasificación Proveedor <-> Punto en la Ruta 1 (Santa Elena), reclasificando 276 registros históricos de Google Sheets sin alterar pesos, montos, fechas ni registros de otras rutas.

- **Reclasificación de los 3 Puntos Clave de Santa Elena:**
  1. *Bodega Santa Elena:* Proveedor pasa a ser `Bodega Santa Elena` y Punto/Sucursal pasa a ser `Santa Elena` (192 filas históricas).
  2. *Alejandro Garay:* Proveedor pasa a ser `Alejandro Garay` y Punto/Sucursal pasa a ser `Santa Elena` (63 filas históricas).
  3. *Sevillana Santa Elena:* Proveedor pasa a ser `Sevillana Santa Elena` y Punto/Sucursal pasa a ser `Sevillana Santa Elena` (21 filas históricas).
- **Garantía Histórica Cero-Impacto:**
  - Auditadas 2.155 filas reales en Google Sheets.
  - Modificadas exactamente 276 filas de la Ruta 1.
  - 1.879 filas pertenecientes a todas las demás rutas permanecen 100% intactas.
  - Todos los datos numéricos (`Kg`, `Precio`, `Valor`), IDs y fechas permanecen inmutables.
- **Sincronización de Catálogo Offline & Web:**
  - `DEFAULT_RUTAS_DATA` y `CATALOGO_PUNTOS_RUTAS_DEFAULT` actualizados en `app.js`.
  - Service Worker e interfaz actualizados a la versión oficial **`v1.6.5`**.
- **Herramientas de Ejecución en Apps Script:**
  - `migrarRuta1_SantaElena(ss)`: Barrido atómico en memoria por bloque `getValues()` / `setValues()`.
  - Menú superior automático en hoja de cálculo: `🚀 ProteinAgro > Reclasificar Ruta 1 (Santa Elena)`.

## 💵 15. Tarifario Individualizado por Proveedor en Ruta 1: Santa Elena / Cavasa (Opción 1 - `v1.6.6`)
> **Fecha de Implementación:** 06 de Octubre de 2026  
> **Archivos Asociados:** [`Migrar_Tarifas_Ruta1.gs`](./Migrar_Tarifas_Ruta1.gs), [`Code.gs`](./Code.gs), [`actualizar_tarifario_ruta1.py`](./actualizar_tarifario_ruta1.py), [`ACTUALIZACION_TARIFAS_RUTA1_OPCION1.md`](./ACTUALIZACION_TARIFAS_RUTA1_OPCION1.md), [`Tarifas_GoogleSheets_Actualizado.xlsx`](./Tarifas_GoogleSheets_Actualizado.xlsx)  
> **Objetivo:** Implementar la **Opción 1**, individualizando las tarifas de la Ruta 1 por cada cliente/proveedor a partir de los precios históricos de zona (Santa Elena y Cavasa), manteniendo intactas las demás rutas.

- **Desglose de Tarifas Asignadas (78 Filas Nuevas):**
  - **Santa Elena (3 Proveedores x 10 Materias = 30 filas):**
    - *Bodega Santa Elena* (Punto: `Santa Elena`)
    - *Alejandro Garay* (Punto: `Santa Elena`)
    - *Sevillana Santa Elena* (Punto: `Sevillana Santa Elena`)
    - Tarifas asignadas: Aceite (\$3.600), Desperdicio (\$150), Empella (\$2.000), Hueso Blanco (\$300), Hueso Cerdo (\$150), Hueso Seco (\$700), Manteca (\$3.500), Sebo en Rama (\$1.300), Gordana/Calambombo (*Pendiente cotizar*).
  - **Cavasa (8 Proveedores x 6 Materias = 48 filas):**
    - *Barbara Gomez*, *Los Lagos*, *Caribe*, *Sevillana*, *Migan Capital*, *Freddy Hernandez*, *Edinson Aguirre*, *La Reserva* (todos con Punto: `Cavasa`).
    - Tarifas asignadas: Gordana (\$2.000), Hueso Blanco (\$350), Hueso Cerdo (\$250), Hueso Promoción (\$1.200), Pieles (\$100), Sebo en Rama (\$1.200).
- **Salvaguarda de Respaldo y Cobertura Total:**
  - 16 filas de respaldo histórico bajo nombres genéricos `Santa Elena` y `Cavasa`.
  - 278 filas de todas las demás rutas (Cali, Palmira, Jamundí, Buga, Tuluá, Planta San Joaquín) 100% intactas.
  - Total general en la pestaña `Tarifas`: **372 filas de tarifas**.
- **Herramientas de Ejecución e Integración:**
  - `Migrar_Tarifas_Ruta1.gs`: Script de Google Apps Script con ejecución en un clic para actualizar la pestaña `Tarifas` en vivo.
  - Menú directo en Google Sheets: `🚀 ProteinAgro > Actualizar Tarifario Ruta 1 (Opción 1)`.
  - Fallback en `Code.gs`: Motor `obtenerPrecioTarifa` blindado con herencia Santa Elena / Cavasa para garantizar cero interrupciones de precios.

## 🔧 16. Saneamiento Quirúrgico de Duplicados y Anomalías de Septiembre (`v1.6.7`)
> **Fecha de Implementación:** 06 de Octubre de 2026  
> **Archivos Asociados:** [`Reparar_Duplicados_Septiembre.gs`](./Reparar_Duplicados_Septiembre.gs), [`Code.gs`](./Code.gs), [`REPARACION_DUPLICADOS_SEPTIEMBRE.md`](./REPARACION_DUPLICADOS_SEPTIEMBRE.md)  
> **Objetivo:** Resolver quirúrgicamente las quejas administrativas de septiembre respecto a registros duplicados y montos anómalos en Google Sheets `Recolecciones`, garantizando cero impacto en los 2.166 registros legítimos.

- **Corrección Quirúrgica de Anomalías Puntuales:**
  1. *Fila 1807 (`REC-1790357561744`, 25/09 12:32:41):* Error tipográfico con punto decimal `40.000 Kg` (\$48.000.000) corregido a **`40 Kg`** (\$48.000), asignando formalmente al proveedor **`Edinson Aguirre`** (Punto Cavasa).
  2. *Fila 1758 (`REC-1790285777272`, 24/09 16:36:17):* 142 Kg de Sebo registrado genéricamente como "Cavasa Cavasa" asignado a su proveedor real **`Edinson Aguirre`** (Punto Cavasa).
- **Eliminación de 29 Filas Duplicadas en Google Sheets:**
  - *24 Clones Sintéticos (`REC-...000`):* Identificados mediante barrido forense sin milisegundos reales (desfase UTC de 5 horas = 18.000.000 ms), incluyendo los reportados por administración: Cañaveral Matadero (100 Kg y 50 Kg de Carolina el 24/09), Cavasa 15 Kg (Los Lagos), Cavasa 111 Kg (La Reserva), Cavasa 482 Kg (Sevillana el 25/09), y demás clones de Cavasa del 11 al 26 de septiembre.
  - *5 Filas de Suma Total Doble en Santa Elena:* Filas que sumaban todos los productos de un viaje de Santa Elena y los volvían a facturar como "Hueso Blanco" (8.051 kg, 5.515 kg, etc.), inflando los kilos.
  - Las 29 filas se eliminan de forma atómica en sentido inverso (*bottom-up*) para preservar índices.
- **Homologación de Datos en `original.xlsx` (Excel de Auditoría):**
  - Procesado con 4 pestañas: `original_homologado` (361 filas limpias con proveedores y puntos oficiales de `Puntos_Rutas`), `original` (388 filas crudas intactas), `clones_duplicados_retirados` (27 filas retiradas de la Ruta 1 con su motivo), y `Puntos_Rutas`.
- **Blindaje y Respaldo de Seguridad:**
  - Creación automática previa de la pestaña inmutable **`Recolecciones_Backup_PreReparacion`** en Google Sheets.
  - 2.166 recolecciones legítimas de campo, con sus marcas de tiempo reales, firmas, kilos y valores monetarios, preservadas 100% intactas.
- **Herramientas de Ejecución:**
  - Script independiente [`Reparar_Duplicados_Septiembre.gs`](./Reparar_Duplicados_Septiembre.gs).
  - Menú directo en Google Sheets: `🚀 ProteinAgro > 🔧 Reparar Duplicados de Septiembre`.
  - Endpoint en `Code.gs`: `action=repararDuplicadosSeptiembre`.

## 🛡️ 17. Blindaje de Autenticación, Idempotencia y Plausibilidad (`v1.6.8`)
> **Fecha de Implementación:** 06 de Octubre de 2026  
> **Archivos Asociados:** [`app.js`](./app.js), [`index.html`](./index.html), [`sw.js`](./sw.js), [`Code.gs`](./Code.gs)  
> **Objetivo:** Fortalecer la seguridad de acceso, garantizar la idempotencia de guardado en Firestore y prevenir errores tipográficos de kilos en campo.

- **Seguridad de Acceso Reforzada:**
  - Clave de Administrador establecida en **`2615`** como credencial oficial y segura.
  - Eliminación total del PIN maestro `"0000"` tanto para administradores como para conductores. Se depuró cualquier clave `"0000"` en `localStorage`, asegurando que todos los dispositivos utilicen la nueva clave `2615`.
  - Conductores ingresan exclusivamente con su PIN individual asignado (o `1234` de contingencia si no tienen PIN configurado).
- **Validación de Plausibilidad de Pesaje (Anti-Errores Tipográficos):**
  - Alerta interactiva de confirmación si un producto supera **2.500 Kg** (evitando errores como `40.000` en lugar de `40`).
  - Alerta de capacidad si el peso total del viaje supera **10.000 Kg** (10 toneladas).
  - Comprobaciones idénticas integradas en el formulario principal y en el modal de Edición Administrativa.
- **Idempotencia y Prevención de Duplicados en Firestore:**
  - IDs únicos con sufijo pseudo-aleatorio (`REC-[timestamp]-[rand4]` y `NOV-[timestamp]-[rand4]`).
  - Sustitución de `.add()` por `.doc(recordId).set()` en Firestore: reintentos por intermitencia de red o pulsaciones dobles actualizan el mismo documento sin crear duplicados.
- **Sincronización Bidireccional de Eliminación y Auditoría:**
  - `eliminarRecoleccion` notifica de inmediato al Webhook de Google Sheets (`action=deleteRecoleccion&id=...`) eliminando la fila correspondiente y garantizando congruencia con el Cierre Diario.
  - Incorporación de trazabilidad de autoría `modificadoPor: 'Administrador'` en modificaciones de recolecciones.

## ⚡ 18. Blindaje Contable, Sanitización y Rendimiento Webhook (`v1.6.9`)
> **Fecha de Implementación:** 06 de Octubre de 2026  
> **Archivos Asociados:** [`Code.gs`](./Code.gs), [`Duplicados.gs`](./Duplicados.gs), [`app.js`](./app.js), [`index.html`](./index.html), [`sw.js`](./sw.js)  
> **Objetivo:** Resolver de raíz el matching de productos por substring, eliminar precios inventados por fallback genérico, sanitizar contra inyección de fórmulas y optimizar el rendimiento del Webhook Apps Script a escala.

- **Matching Exacto de Productos:**
  - Implementación de la función `productosCoinciden(prod1, prod2)` que erradica colisiones por substring en los motores de búsqueda de tarifas (`Tarifas` e histórico de `Recolecciones`).
  - Previene que *"SEBO"* coincida con *"SEBO EN RAMA"*, *"HUESO"* con *"HUESO BLANCO"* o *"PIEL"* con *"PIEL POLLO"*, garantizando la liquidación del precio unitario legítimo de cada materia prima.
- **Erradicación del Fallback Ciego `precioCualquiera`:**
  - Eliminado el nivel de búsqueda que tomaba el último precio de cualquier proveedor ajeno cuando no había tarifa ni histórico.
  - Si un producto no tiene tarifa configurada para ese proveedor ni registro previo, el precio y valor quedan vacíos (`''`) para auditoría y revisión administrativa, impidiendo inventar valores contables arbitrarios.
- **Sanitización contra Inyección de Fórmulas:**
  - Función `sanitizarParaHoja(val)` que antepone un apóstrofe `'` a cualquier cadena que empiece por `=`, `+`, `-`, `@`, neutralizando ataques de ejecución o inyección de fórmulas (Formula Injection) en `Recolecciones`.
  - Validación estricta de identificadores mediante expresión regular `/^(REC|NOV)-\d+(-[a-zA-Z0-9]+)?$/` en la persistencia y en `eliminarRecoleccionSheet`.
- **Rendimiento y Escalabilidad O(1) en Webhook (`Code.gs`):**
  - `cargarCatalogoTarifas(ss)` lee la pestaña `Tarifas` una sola vez por petición en memoria, reduciendo el costo de I/O de $O(\text{productos} \times \text{filas})$ a $O(1)$.
  - Carga perezosa del histórico de `Recolecciones` a lo sumo una vez por transacción si algún producto requiere búsqueda histórica.
  - Escritura atómica en lote (un único `setValues` para todos los productos de la recolección en lugar de llamadas individuales fila a fila).
  - Control de concurrencia con `LockService` (`tryLock(20000)`), previniendo sobreescritura de filas y condiciones de carrera entre conductores simultáneos.
- **Optimización y Desbloqueo de `Duplicados.gs`:**
  - Salida inmediata en `onEdit(e)` si la edición ocurre fuera de las columnas de datos (A:H, cols 1 a 8).
  - Comparación refinada por ID de transacción y fecha/hora para prevenir falsos positivos en viajes legítimos del mismo día con igual peso.
  - Reemplazo del cuadro modal bloqueante `SpreadsheetApp.getUi().alert(...)` por una notificación flotante no bloqueante `SpreadsheetApp.getActiveSpreadsheet().toast(...)` (5s) y nota en celda (`setNote`), eliminando los fallos por timeout de 30 segundos de Apps Script.
- **Priorización de Mutaciones por POST:**
  - `eliminarRecoleccion` en `app.js` prioriza envío por `POST` manteniendo `GET` como fallback redundante con ID validado.

## 🪵 19. Módulo de Unidades Diferenciadas: Soporte de Atados para Leña y Segregación Contable (`v1.7.0`)
> **Fecha de Implementación:** 11 de Octubre de 2026  
> **Archivos Asociados:** [`app.js`](./app.js), [`index.html`](./index.html), [`sw.js`](./sw.js), [`GEMINI.md`](./GEMINI.md)  
> **Objetivo:** Incorporar la gestión de la materia prima "LEÑA" en unidades de "Atado" (equivalente a un viaje de camión), aplicando un límite operativo estricto de máximo 5 atados, y segregando contable y aritméticamente los kilogramos de materias cárnicas de los atados de leña en toda la plataforma.

- **Naturaleza Operativa y Límite Infranqueable:**
  - La leña no se comercializa pesada en báscula, sino por atado completo de camión.
  - Regla de capacidad física: **Ningún viaje puede sobrepasar 5 atados** (validado tanto de forma individual en cada adición como de forma acumulativa en el submit y en la edición administrativa).
- **Interfaz Dinámica Reactiva en la PWA:**
  - Al seleccionar `🪵 LEÑA`, las etiquetas del formulario conmutan en tiempo real: de *Cantidad (Kilos)* a *Cantidad (Atados)*, badge de unidad `KG` a `ATADOS`, placeholder `1 - 5`, botón *➕ Registrar atados*, y banner de orientación operativa.
  - Al regresar a cualquier materia prima cárnica, retorna instantáneamente a *Cantidad (Kilos)* y `KG`.
- **Segregación Contable y Resumen de Totales:**
  - Persistencia independiente de `totalKilos` y `totalAtados` en Firestore, LocalStorage y Google Sheets.
  - Función `formatResumenTotales` que emite representaciones limpias y transparentes (ej. `350 KG | 2 ATADOS`, `1 ATADO`, o `1.200 KG`).
  - En los comprobantes digitales (pantalla y WhatsApp), cada renglón refleja su unidad respectiva y el total desglosa claramente ambos conceptos sin sumarlos como un solo número.
- **Auditoría en Cierre Diario, Gráficos y Tablas:**
  - Motor de auditoría en 4 capas adaptado para computar `kilosTotalesRuta` y `atadosTotalesRuta`.
  - El gráfico por proveedor agrupa exclusivamente kilogramos de materias cárnicas para no distorsionar el tonelaje de planta.
  - El gráfico por producto tipifica la categoría como `LEÑA (Atados)`.
  - Exportación CSV enriquecida con desglose por ítem y total segregado.
  - Modal de edición administrativa (`admin-edit-modal`) con badge reactivo por renglón y recálculo dinámico independiente.

## 🛡️ 20. Blindaje de Capacidad de Hoja y Corrección de Conciliador (`v1.7.3`)
> **Fecha de Implementación:** 16 de Octubre de 2026  
> **Archivos Asociados:** [`Code.gs`](./Code.gs), [`CONCILIADOR.html`](./CONCILIADOR.html), [`GEMINI.md`](./GEMINI.md)  
> **Objetivo:** Blindar la inserción de recolecciones contra agotamiento de renglones en Google Sheets cuando se eliminan filas vacías al final de la hoja, y registrar la versión saneada de `CONCILIADOR.html` en el repositorio Git.

- **Auto-Expansión Dinámica de Renglones en Google Sheets (`Code.gs`):**
  - Detección preventiva de renglones antes de persistir (`filaFinalRequerida > maxFilasActuales`).
  - Inserción automática atómica (`sheet.insertRowsAfter`) que garantiza que los envíos de los conductores jamás fallen por falta de espacio en la cuadrícula.
- **Aclaración Operativa del Botón Nativo:**
  - El aviso `Añade [ 1000 ] filas más al final` es un comportamiento normal de Google Sheets al tocar el fondo de la cuadrícula.
  - Al pulsar "Añadir", Google Sheets añade espacio en blanco; la app siempre ubica el último dato real en Columna B (`Fecha_Hora`) y escribe de forma estrictamente secuencial y contigua.
- **Saneamiento de `CONCILIADOR.html`:**
  - Corrección de la URL de conexión en vivo con Google Sheets (GViz JSONP), erradicando el error de sintaxis `Uncaught SyntaxError: Unexpected identifier 'https'`.
  - Integración en el repositorio para trazabilidad completa.

## 👥 21. Sincronización Oficial de Conductores y Blindaje Anti-Sobreescritura (`v1.7.5`)
> **Fecha de Implementación:** Octubre 2026  
> **Archivos Asociados:** [`app.js`](./app.js), [`Code.gs`](./Code.gs), [`index.html`](./index.html), [`sw.js`](./sw.js), [`GEMINI.md`](./GEMINI.md)  
> **Objetivo:** Alinear los 8 conductores oficiales de la hoja de cálculo `Conductores` de Google Sheets con la Progressive Web App / TWA, erradicar la sobreescritura con nombres obsoletos/truncados, sincronizar contraseñas oficiales (especialmente Daniela Marquez PIN 3016) y asegurar persistencia offline.

- **Conformación Oficial de Conductores (Google Sheets):**
  - `Ricardo Sepulveda` (PIN: `1649`)
  - `Hernando Prado` (PIN: `8063`)
  - `Emer Rodriguez` (PIN: `6860`)
  - `Jairo Peña` (PIN: `5301`)
  - `Carolina Becerra` (PIN: `1306`)
  - `Luz Elena Lopez` (PIN: `6700`)
  - `Francisco Larrahondo` (PIN: `1234`)
  - `Daniela Marquez` (PIN: `3016`)
- **Blindaje Anti-Sobreescritura:** Se neutralizó la condición en `cargarCatalogosDinamicos()` que al fallar la consulta al Webhook sobreescribía los selectores con valores truncados heredados.
- **Migración Inmediata en Memoria Local:** Los clientes con versiones cacheadas antiguas migran instantáneamente a nombres propios completos y claves oficiales.

## 🏬 22. Desacoplamiento de Proveedores con Agrupación Optgroup y Catálogo Maestro (`v1.7.6`)
> **Fecha de Implementación:** Octubre 2026  
> **Archivos Asociados:** [`app.js`](./app.js), [`Code.gs`](./Code.gs), [`CONCILIADOR.html`](./CONCILIADOR.html), [`sw.js`](./sw.js), [`GEMINI.md`](./GEMINI.md)  
> **Objetivo:** Permitir a los conductores registrar recolecciones de cualquier proveedor del catálogo sin las restricciones rígidas de la ruta seleccionada, organizando la interfaz con grupos visuales `<optgroup>` y sincronizando un catálogo maestro unificado.

- **Agrupación Inteligente en el Selector (`#proveedor`):**
  - `📍 EN TU RUTA PROGRAMADA (N)`: Prioriza con una estrella (`⭐`) los puntos que corresponden al itinerario del día.
  - `🏬 OTROS PROVEEDORES DEL CATÁLOGO (N)`: Despliega alfabéticamente todos los demás proveedores del sistema, permitiendo registrar paradas adicionales o imprevistas sin fricción.
- **Backend Robusto (`Code.gs`):** Endpoint `getCatalogoProveedores` que consolida las pestañas `Puntos_Rutas`, `Tarifas` y el histórico de `Recolecciones`.
- **Caché y Conciliador:** Integración de `recolecciones_cache.js` en `CONCILIADOR.html` para optimizar consultas de auditoría.

## 🧭 23. Separación Operativa y Auditoría Retrocompatible de Sub-Rutas Hermanas: Ruta 2 Norte vs. Sur (`v1.7.7`)
> **Fecha de Implementación:** 21 de Octubre de 2026  
> **Archivos Asociados:** [`app.js`](./app.js), [`index.html`](./index.html), [`sw.js`](./sw.js), [`GEMINI.md`](./GEMINI.md)  
> **Objetivo:** Habilitar la coexistencia en vivo de las dos variantes operativas de Ruta 2 (`Norte / Centro` de los Viernes y `Sur / Oriente` de los Martes) en el selector del conductor y en el Cierre Diario sin modificar ningún registro histórico de Google Sheets ni Firestore.

- **Deduplicación por Clave Completa (`seenRutaKeys`):**
  - Se reemplazó el filtro numérico `seenRutaNums` en `sincronizarCatalogosDesdeGviz` por normalización de nombre completo (`normalizarClaveRuta`), permitiendo cargar las **9 rutas activas** de la pestaña `Rutas` e incluyendo en el selector del conductor tanto Ruta 2 Norte (`·  📅 Viernes`) como Ruta 2 Sur (`·  📅 Martes`).
- **Filtrado Inteligente de Proveedores y Sucursales (`rutasCoinciden`):**
  - Al seleccionar Ruta 2 Sur, el grupo `📍 EN TU RUTA PROGRAMADA` despliega los 10 proveedores del Sur; al seleccionar Ruta 2 Norte, los 10 del Norte.
  - En el selector de sucursales (`getPuntosParaProveedor`), aparecen primero los puntos de la sub-ruta elegida seguidos de los de la sub-ruta hermana sin duplicados.
- **Atribución Retrocompatible en Cierre Diario (`registroPerteneceARutaCierre`):**
  - Para registros históricos guardados con la etiqueta ambigua `"RUTA 2: Cali (Norte / Sur / Oriente juanchito)"`, las 4 capas del Cierre Diario (Webhook, GViz CSV, Firestore y LocalStorage) atribuyen automáticamente cada recolección a Norte o Sur cruzando el par `(proveedor, sucursal)` contra `MATRIZ_PUNTOS_RUTAS` y desempatando puntos compartidos (*Ciudad del Campo*) según la frecuencia del día auditado.
  - Validado con las 24 transacciones del Martes 20/10/2026 de Emer Rodríguez (**1.675,20 Kg**, **12 / 17 puntos cubiertos = 71%**).

## ⭐ 24. Saneamiento de Emojis y Sufijos en Selectores Móviles PWA / TWA (`v1.7.8`)
> **Fecha de Implementación:** 21 de Octubre de 2026  
> **Archivos Asociados:** [`app.js`](./app.js), [`index.html`](./index.html), [`sw.js`](./sw.js), [`GEMINI.md`](./GEMINI.md)  
> **Objetivo:** Erradicar la fuga del emoji estrella (`⭐`) y sufijo de itinerario (`· 📅`) hacia la base de datos al guardar recolecciones o novedades, preservando al 100% la experiencia visual táctil en la aplicación móvil PWA / TWA.

- **Diagnóstico y Causa Raíz:**
  - El selector `#proveedor` implementado en `v1.7.6` utilizaba `<optgroup label="📍 EN TU RUTA PROGRAMADA">` donde cada opción mostraba `opt.textContent = "⭐ " + prov` para guiar al transportador.
  - Al persistir la transacción, el controlador leía `proveedorSel.options[proveedorSel.selectedIndex].text`, inyectando el emoji en Firebase y Google Sheets (`"⭐ Bodega Santa Elena"`).
  - Igualmente, el selector de rutas `#ruta` leía `.text`, arriesgando persistir el sufijo de itinerario (`" · 📅 Martes"`).
- **Remediación y Blindaje Operativo:**
  1. *Lectura Invariable por `.value`*: Tanto en el formulario de recolección principal como en el modal de novedades, se lee exclusivamente `rutaSel.value` y `proveedorSel.value`.
  2. *Sanitización en `homologarNombreProveedor`*: Expresión regular que remueve preventivamente cualquier prefijo decorativo (`⭐`, `✨`, `★`, `•`, `*`).
  3. *Presentación Limpia en Tabla en Vivo*: La columna de proveedor en `renderRecordsInTable` homologa dinámicamente los registros para que los documentos históricos con estrella se visualicen limpios.
  4. *Preservación TWA*: Las opciones del menú móvil siguen luciendo la estrella informativa para los conductores en campo sin alterar la base contable.
  5. *Bumping Global*: Actualización de Service Worker a `proteinagro-v1.7.8`, HTML y scripts de recarga forzada.

---

---

## 🔒 25. Aislamiento y Desacoplamiento Definitivo entre TWA y Conciliador (`v1.7.9`)
> **Fecha de Implementación:** 22 de Octubre de 2026  
> **Archivos Asociados:** [`sw.js`](./sw.js), [`.vercelignore`](./.vercelignore), [`index.html`](./index.html), [`app.js`](./app.js), [`GEMINI.md`](./GEMINI.md)  
> **Objetivo:** Erradicar de raíz cualquier interferencia cruzada entre la aplicación móvil TWA (`PROTEINAGRO`) y el sistema administrativo `CONCILIADOR`, asegurando que ambos proyectos operen de forma 100% independiente tanto en disco como en navegador y producción.

- **Aislamiento del Service Worker (`sw.js` v1.7.9):**
  - El interceptor `fetch` ignora explícitamente cualquier ruta o parámetro que contenga `conciliador` o `recolecciones_cache`.
  - El broadcast `RELOAD_PAGE` en `activate` filtra las ventanas clientes para nunca forzar recargas sobre pestañas del Conciliador.
- **Limpieza de Archivos Espejo y `.vercelignore`:**
  - Se retiraron de la raíz de `PROTEINAGRO` los archivos duplicados `CONCILIADOR.html` (393 KB) y `recolecciones_cache.js`, preservando una copia de seguridad íntegra y dejando a `G:\Mi unidad\Antigravity\CONCILIADOR\CONCILIADOR.html` (464 KB) como único archivo maestro del Conciliador.
  - `.vercelignore` actualizado para publicar en Vercel exclusivamente los activos de la PWA/TWA de conductores.
- **Aislamiento de Puertos Locales:**
  - Configuración `.vscode/settings.json` con puerto `5500` para `PROTEINAGRO` y `5501` para `CONCILIADOR`, separando sus orígenes, `localStorage` e `IndexedDB`.

---

## 🧾 26. Captura y Conciliación de Facturas Físicas en Sitio para Caribe (`v1.8.1`)
> **Fecha de Implementación:** 25 de Octubre de 2026  
> **Archivos Asociados:** [`app.js`](./app.js), [`index.html`](./index.html), [`styles.css`](./styles.css), [`sw.js`](./sw.js), [`Code.gs`](./Code.gs), [`GEMINI.md`](./GEMINI.md)  
> **Objetivo:** Habilitar la captura obligatoria de Número de Factura, Valor Total Facturado y Foto de Factura Física en sitio exclusivamente para **Caribe Supermercados / Caribe (Cavasa)**, con alerta informativa de discrepancia en tiempo real y persistencia en las columnas `O`, `P` y `Q` de Google Sheets para automatizar el cruce masivo (`BUSCARV`) contra el libro auxiliar contable.

- **Interfaz Móvil del Conductor (PWA / TWA):**
  - Tarjeta condicional `#factura-caribe-container` visible únicamente cuando `esProveedorCaribe(proveedor)` es verdadero.
  - Cálculo reactivo de discrepancia (`calcularValorEstimadoCaribe` vs `#factura-valor`) con banner informativo no bloqueante cuando la diferencia supera `$500 COP`.
  - Captura fotográfica desde cámara trasera con compresión automática en Canvas (`1200px`, JPEG `0.72`) y subida a Firebase Storage (`facturas/${recordId}.jpg`) con fallback offline.
- **Persistencia en Google Sheets (`Code.gs`):**
  - Escritura segmentada en `Recolecciones`: rango `A:L` (columnas 1 a 12) y rango `O:Q` (columnas 15 a 17: `Numero_Factura`, `Valor_Factura`, `Foto_Factura`), preservando intactas las fórmulas de auditoría en `M` y `N`.
- **Reportes y Conciliador:**
  - Columnas `Numero_Factura`, `Valor_Factura` y `Foto_Factura` integradas en la tabla en vivo, recibo digital, WhatsApp, exportación CSV administrativa y reporte Excel del Conciliador.

---

### 12.16 Motor Universal de Conciliación por Lotes sin Fecha Calendario (`v1.8.2`)

> **Objetivo:** Soportar boletines y liquidaciones de proveedores estructurados por lotes/períodos sin fecha diaria (ej. **Carnes y Derivados de Occidente S.A. / Sevillana Cavasa**), desambiguando columnas de unidades vs. kilos y conciliando automáticamente contra viajes individuales o acumulados en plataforma.

- **Autodetección y Limpieza Estructural (`CONCILIADOR.html`):**
  - Escaneo ampliado a 12 filas × 20 columnas en `autodetectarProveedorYPeriodo`, reconociendo `CARNES Y DERIVADOS` y bloqueando `"PROTEINAGRO"` como nombre de proveedor.
  - Descarte automático de columna `PIELES` (conteo de unidades) en presencia de `PIELES KILOS` y bloqueo de pie de liquidación (`TOTAL FACTURA`).
- **Motor Forense `PASADA 0` (`0A` Individual, `0B` Par Consecutivo, `0C` Desviación / Mes Previo):**
  - Cruce exacto y con tolerancia de destare para lotes etiquetados como `AGOSTO PDTE` y `SEPTIEMBRE`, identificando la fecha real de recolección en plataforma y preservando cero regresiones en proveedores diarios.

---

### 12.17 Procesamiento y Conciliación Nativa de Facturas Electrónicas PDF (1.8.3)

> **Objetivo:** Aceptar facturas electrónicas de venta en formato PDF (DIAN / Comerssia), identificando automáticamente el emisor/proveedor (**Sevillana**), punto/sucursal (**Palmira Cañaveral**), número de factura (**FE1P 64048**), fecha de corte y materias primas (**Desperdicio de Pollo**), conciliando con 100% de exactitud contra los viajes físicos registrados en campo.

- **Motor de Lectura PDF Vectorial (PDF.js):**
  - Admisión de archivos .pdf en dropzone junto a .xlsx y .xls.
  - Normalización de nombres de productos y limpieza de códigos numéricos de ítem (3000220000030 DESPERDICIO DE POLLO***PRESKILO - KILO ➔ DESPERDICIO).
- **Conciliación Forense por Línea de Factura:**
  - Conciliación atómica de despachos individuales agrupados bajo la factura electrónica (80.00 Kg y 92.10 Kg).
  - Cruce exacto con recolecciones de campo del 10/09 y 03/09 en Palmira: **172.10 Kg conciliados exactos (.652 COP, 0 Kg faltantes, 0 Kg pendientes)**.

---

### 12.18 Memoria de Equivalencias Blindada y Eliminación de Alertas Bloqueantes (v1.8.4)

> **Objetivo:** Facilitar la interacción del usuario en el panel *Equivalencias Proveedor*, permitiendo guardar todas las materias en memoria con un solo clic, eliminando cuadros de alerta intrusivos (lert()) dentro de Google Apps Script, y evitando falsos filtros por nombres de archivo.

- **Doble Nivel de Guardado Visual:**
  - Botón principal de cabecera 💾 Guardar Todo en Memoria que persiste en un solo paso todos los mapeos de la tabla en localStorage y en la nube (PropertiesService).
  - Botón del formulario manual renombrado a ➕ Guardar Regla Manual.
- **Comportamiento Inteligente Anti-Alertas:**
  - Si el usuario pulsa el botón sin escribir un producto en el campo de texto, el sistema verifica si la tabla ya tiene equivalencias detectadas y las guarda todas automáticamente.
  - Erradicación de lert() bloqueantes: en su lugar, se utilizan notificaciones suaves en la barra de estado y feedback visual no intrusivo en el formulario.
  - Botón rápido ✏️ para precargar cualquier materia en la barra manual con un solo toque.

---

### 12.19 Normalización Estricta de Fechas en Facturas y Cruce Universal por Kilos Exactos (v1.8.5)

> **Objetivo:** Erradicar etiquetas no temporales en la columna FECHA al conciliar facturas electrónicas, garantizar fechas limpias DD/MM/YYYY, homologar automáticamente materias como DESPERDICIO DE RES a DESPERDICIO, y permitir el cruce exacto de ítems con las entregas físicas registradas en plataforma.

- **Normalización de Fechas y Metadatos de Factura:**
  - La columna FECHA conserva siempre fechas válidas (DD/MM/YYYY), trasladando el identificador de factura a los metadatos de auditoría y diagnóstico del día.
  - Al conciliar exitosamente en PASADA 0, los ítems de la factura adoptan la fecha de la recolección física en plataforma (ej. 14/09, 18/09), consolidándose directamente en la fila de ese día.
- **Homologación Universal de Subproductos y Compatibilidad:**
  - Homologación automática de DESPERDICIO DE RES, DESPERDICIOS DE RES, DESPERDICIO RES, HUESO DE RES, SEBO DE RES a los nombres de materia oficiales de ProteinAgro.
  - Compatibilidad ampliada en PROD_COMPAT_LOTE para cotejar HUESO BLANCO con HUESO DE CERDO ante coincidencia exacta de peso en báscula.
  - Flexibilización de punto/sucursal para direcciones postales en facturas electrónicas.

---

### 12.21 Extracción y Conciliación Vectorial de Facturas Electrónicas PDF Multi-Página (v1.8.7)

> **Objetivo:** Garantizar la lectura integral y sin pérdida de datos en facturas electrónicas PDF que consten de 2 o más páginas, asegurando que todos los ítems y despachos se procesen, homologuen y concilien automáticamente contra las recolecciones de campo registradas en ProteinAgro.

- **Diagnóstico y Causa Raíz:**
  - El bucle previo contenía un `break;` prematuro tras el primer bloque de tabla en la página 1, descartando las páginas 2 en adelante.
  - Descripciones con nombres largos provocaban desfase al asumir un salto fijo de 9 tokens por renglón.
- **Optimizaciones Implementadas:**
  - Estructuración espacial por páginas (`pagesData`) con ordenamiento bidimensional (Y descendente, X ascendente).
  - Algoritmo de continuación de tabla entre páginas mediante `expectedItemNum`, funcionando con o sin cabecera repetida en la página 2.
  - Extracción tolerante desde el final de cada línea para cantidades, precios unitarios y totales.
  - Aislamiento de metadatos en la página 1 y protección contra confusión de ProteinAgro como adquirente.
  - Sincronización transparente con Google Sheets mediante `getConciliadorHtmlOutput()`.

---

*Sistema desarrollado para ProteinAgro - Optimización Tecnológica y Trazabilidad en Campo.*







### 32. Automatización Integral de Novedades de Conciliación: Resolución 1-Clic y Sincronización Masiva en Google Sheets (v1.9.1)
- **Opción 1 (Resolución 1-Clic por Renglón / Novedad):** Botones contextuales en la columna `DIAGNÓSTICO / NOVEDAD DEL DÍA` (`➕ Registrar en Sheets` para faltantes y `⚖️ Igualar a Proveedor` para desviaciones de peso) para registrar o actualizar de forma atómica en Google Sheets.
- **Opción 2 (Sincronización Masiva con Casillas y Barra Flotante):** Casilla maestra en encabezado `<thead>` y casillas por fecha en `<tbody>` vinculadas a la barra de acciones `#barraAccionesNovedades`, permitiendo sincronizar múltiples novedades simultáneamente con un solo clic.
- **Modal de Auditoría y Confirmación Preventiva (`#modalConfirmarNovedades`):** Previsualización estructurada de las operaciones a realizar con fecha, proveedor, punto, producto y kilos antes de impactar la base contable.
- **Endpoint Backend en Google Apps Script (`Code.gs`):** Acción `action=aplicarNovedadesConciliacion` (en `doGet` y `doPost`) con control de concurrencia (`LockService.tryLock(25000)`), cálculo automático de precios/tarifas vigentes, auto-expansión dinámica de filas y sanitización contra inyección de fórmulas.
- **Actualización en Memoria en Tiempo Real (Zero Reload):** Al sincronizar, el cliente actualiza `rawData` localmente y re-ejecuta la conciliación sin recargar la página, moviendo los registros a `🟢 Conciliados Exactos (100%)` y actualizando todos los contadores KPI y totales.
- **Exportaciones Contables Preservadas:** Las exportaciones al portapapeles y archivos ExcelJS `.xlsx` omiten las columnas interactivas, garantizando matrices contables 100% limpias.

### 31. Selector Interactivo de Sucursal / Punto y Alineación de Matrices PDF sin Columna Fecha (v1.9.0)
- **Selector Desplegable `#concSelectSucursal` (`📍 SUCURSAL / PUNTO`):** Permite elegir directamente la sucursal del proveedor (con conteo en vivo de recolecciones en el mes seleccionado), `✨ Todas las sucursales (Consolidado)`, `🔗 Cavasa + Sevillana Santa Elena` o `✏️ Escribir alias / filtro manual...`.
- **Homologación Multi-Sede (`homologarSucursalConciliador` / `coincideRegistroConSucursal`):** Normaliza variantes ortográficas históricas de puntos y filtra con precisión las recolecciones de la sede elegida.
- **Lectura de Matrices PDF sin Encabezado `FECHA` (`procesarArchivoPDF`):** Detecta tablas PDF cuya primera celda de encabezado está vacía (como `Relación Octubre - La Sevillana.pdf`, 5.906,29 Kg / $3.790.560 COP) y alinea automáticamente sus columnas de productos, lotes y precios.

### 30. Erradicación de Falsos Positivos en Filtro de Filas Fantasma del Conciliador (v1.8.9)
- **Diagnóstico y Causa Raíz:** Detección de eliminación errónea de registros reales (como `REC-1793369102221-6867` Desperdicio 20 Kg en Comercializadora R Y E) en `filtrarFilasFantasmaTotales` debido a que visitas de 2 productos con pesos similares (`|20.0 - 20.6| = 0.6 < 1.0`) eran confundidas con filas de suma total.
- **Blindaje de ID con Entropía:** Registros generados por la app del conductor (`REC-[timestamp]-[rand4]`) están 100% blindados y excluidos de cualquier depuración sintética.
- **Restricción a Anomalías de Septiembre:** Filtro acotado estrictamente a septiembre 2026, grupos de mínimo 3 renglones (`cnt >= 2`), pesos >= 200 Kg y terminación en `000`.
- **Garantía Contable:** 100% de los despachos legítimos se conservan, visualizan y exportan correctamente en ambos conciliadores.

### 29. Exportación Excel Segregada por Sucursal en Ambos Módulos del Conciliador (v1.8.8)
- **Módulo 1 (Resumen de Materias y Proveedores):** Hoja `Consolidado General` con todas las tiendas sumadas + pestañas individuales por cada sucursal física (`Santa Elena`, `Cavasa`, `Palmira`, etc.) con su matriz exacta, fórmula `SUM`, precios en rojo `#C00000`, subtotales y total en amarillo `#FFFF00` + hoja `Detalle Registros`.
- **Módulo 2 (Auditoría y Conciliación Universal):** Hoja `Consolidado General` con los 3 bloques consolidados (Factura, Sistema, Diferencias) + pestañas independientes por sucursal física con sus 3 bloques específicos + hojas `Conciliados Exactos` y `Novedades por Columna`.
- **Preservación Forense de Sucursal:** Asignación garantizada de `puntoDoc` en todas las pasadas del motor (0, 0B, 1, 2, 3, 4 y 5) y corrección de la columna `SUCURSAL` para reflejar la sede real en lugar del nombre genérico del proveedor.
- **Sanitización de Nombres de Pestaña (`sanitizarNombreHojaExcel`):** Límite de 31 caracteres, eliminación de caracteres prohibidos y prevención de nombres duplicados.

### 28. Sincronización Automática en Vivo Apps Script ↔ GitHub y Desacoplamiento de Rutas Excluidas (v1.8.6)
- Carga dinámica de `CONCILIADOR.html` en vivo desde GitHub (`https://raw.githubusercontent.com/...`) en `Code.gs`.
- Desacoplamiento permanente de la ruta `G:\Mi unidad\Antigravity\CONCILIADOR\CONCILIADOR.html`.
- Normalización definitiva de la columna `FECHA` con propagación de `mes` y `anio`.


## v1.9.2 - Depuracion de Code.gs (5/11/2026)
- Retiradas 14 funciones obsoletas de migraciones pasadas (~1.066 lineas). Code.gs: 3.805 -> 2.739 lineas.
- PWA y Conciliador sin cambios. Respaldo en backups/Code_pre_limpieza_v1.9.2.gs.


## v1.9.2 - Navegacion horizontal en Recolecciones en Vivo (5/11/2026)
- Barra de desplazamiento horizontal superior sincronizada + botones de navegacion rapida.
- Tabla con alto maximo 70vh, encabezado fijo y columnas Fecha (izquierda) y Acciones (derecha) fijas.
- Funcion reutilizable `inicializarScrollHorizontalSuperior` en app.js. Cache PWA proteinagro-v1.9.2.

## v1.9.3 - Blindaje Anti-Sobrescritura de Proveedor en Puntos Compartidos y Homologación Ruta 1 Cavasa (6/11/2026)
- **Diagnóstico y Causa Raíz:** Al seleccionar Ruta 1 -> Proveedor "Sevillana" -> Sucursal "Cavasa", el proveedor cambiaba automáticamente a "La Reserva". La causa era un listener legacy en `sucursalSelect` que utilizaba un mapeo plano 1-a-1 (`PUNTO_TO_PROVEEDOR_MAP['Cavasa']`), el cual era sobreescrito por el último proveedor cargado para esa sede compartida (donde operan 9 proveedores: Barbara Gomez, Los Lagos, Belalcazar, Caribe, Sevillana, Migan Capital, Freddy Hernandez, Edinson Aguirre, La Reserva).
- **Blindaje en `app.js`:**
  - Se condicionó el auto-llenado de proveedor al cambiar sucursal: si el usuario ya tiene un proveedor válido seleccionado (`tieneProvValido`), el sistema **NUNCA** sobreescribe la selección del conductor.
  - Implementación de `PUNTO_TO_PROVEEDORES_SET` para rastrear sedes compartidas multi-proveedor.
  - Inclusión oficial de `Sevillana` en `DEFAULT_RUTAS_DATA["RUTA 1: Santa Elena / Cavasa"]`.
  - Corrección de `CATALOGO_PUNTOS_RUTAS_DEFAULT` para Ruta 1 Cavasa con `proveedor: "<Proveedor>"` y `punto: "Cavasa"`.
  - Umbral de seguridad en `refrescarPuntosRutasDesdeSheets()` (`length >= 20`) para evitar que respuestas filtradas de GViz borren el catálogo completo en memoria.
  - Cache-busting dinámico con `format=json&` en la carga de catálogos.
- **Actualización PWA:** Actualización de Service Worker `sw.js` a `proteinagro-v1.9.3`, e incremento de versiones en `index.html` y `GEMINI.md`.

## v1.9.4 - Correccion de Tarifas de Referencia Caribe, Alerta Reaseguradora y Blindaje LocalStorage (7/11/2026)
- Actualizacion de tarifas de referencia para Supermercados Caribe: Desperdicio a $100 y Hueso Blanco a $350 (alineado 100% con facturas fisicas en sitio).
- Alerta dinamica con texto orientativo: confirma que aun con diferencias el conductor puede pulsar "Guardar Recoleccion".
- Eliminacion de atributo required en input oculto producto-seleccionado y blindaje contra QuotaExceeded en LocalStorage. Cache PWA proteinagro-v1.9.4.

## v1.9.5 - Homologación de Productos en Informe de Materia Prima contra Pestaña "Productos" y Supresión de Ceros (9/11/2026)
- **Sincronización con Pestaña `Productos`:** Homologación estricta en `CONCILIADOR.html`, `Code.gs`, `app.js` y `actualizar_informe_materia_prima.py` contra los 22 productos activos de la pestaña `Productos` de Google Sheets.
- **Eliminación de Productos No Oficiales y Columnas en Cero:** Retirados del Informe de Materia Prima los encabezados inexistentes (`HUESO CALCINADO`, `HUESO PICADO`, `SEBO DERRETIDO`, `SEBO BOVINO`, `CABEZA DE CERDO`, `PIEL DE POLLO`) y ocultadas dinámicamente todas las columnas y filas con cantidad `0`.
- **Reasignación Exacta de Productos Oficiales:** `SEBO` homologado a `SEBO EN RAMA`, preservando en sus propias columnas oficiales a `HUESO PROMOCION`, `CALAMBOMBO DE CERDO`, `CALAMBOMBO DE RES`, `PIELES`, `PIEL POLLO`, `OREJAS DE CERDO`, `PULMON DE CERDO`, `HUESO DE POLLO` y `LEÑA`.
- **Indicadores 100% Intactos:** Kilos totales (`TOTAL GENERAL`), precios unitarios (`PRECIO`), valores en pesos (`VALOR`), KPIs del Conciliador y gráficos por proveedor permanecen inalterados. Cache PWA `proteinagro-v1.9.5`.

## v1.9.5 (Complemento) - Liquidacion Segura y Atomica de Precios Vacios en Recolecciones (9/11/2026)
- Respaldo previo automatico (`Recolecciones_Backup_PreLiquidacion_YYYYMMDD`) antes de escribir cambios y copia local sin filtros en `backups/Recolecciones_Backup_PreLiquidacion_20261109.csv`.
- Escritura quirurgica exclusiva en columnas K y L (`Precio` y `Valor`) preservando al 100% las formulas de `ID_Clave` (M), `Alerta` (N) y Tablero Duplicados (R+).
- Revalidacion de hoja `Tarifas` y liquidacion ejecutada en vivo sobre Google Sheets: **144 registros liquidados** (incluyendo los 19 registros homologados del Grupo A y las 14 filas de Caribe Hueso de Pollo / Hueso de Cerdo), 53 visitas fallidas (0 Kg) intactas y solo 17 filas (14 combinaciones del Grupo B) pendientes por definir tarifa.
- Boton 1-clic en el menu `📊 Conciliador > 💰 Liquidar Precios Vacíos en Recolecciones` de Google Sheets y en el Panel Administrativo de la PWA (`💰 Liquidar Precios Vacíos`).

## v1.9.5 (Blindaje Fechas Conciliación) - Erradicación de Año 2027 y Saneamiento de Duplicados (9/11/2026)
- **Blindaje Total contra Año 2027:**
  - Acotada la detección de año en `detectarAnioDeTexto` a `/\b(202[4-6])\b/`, eliminando falsos positivos provocados por números de remisión, pesos o facturas con valor `2027`.
  - Normalización en `parsearFechaCeldaUniversal`: En todos los formatos (`Date`, números, `DD-mmm`, `partsSlash`, `partsDash`), cualquier año menor a 2024 o mayor a 2026 se fuerza inmediatamente a `anioBase` (2026).
  - Sanitización atómica en `crearObjetoNovedad`: Forzado el año del objeto novedad estrictamente a `2026` antes de renderizar el modal de confirmación y enviar al webhook.
  - Salvaguarda en Servidor (`Code.gs` / `aplicarNovedadesConciliacionSheet`): Sanitización de `fechaStr` garantizando que todo faltante insertado se registre con año `2026 12:00:00`.
- **Saneamiento de Duplicados:** Eliminadas de Google Sheets las 6 filas redundantes de pruebas de Orlando Martínez del 25/10/2026 (`REC-1794256287019-5453`, `REC-1794256294008-6375`, `REC-1794256299856-7666`, `REC-1794258697343-9686`, `REC-1794258704553-6317`, `REC-1794258711775-9675`), conservando intacto el único triplete original legítimo (84 Kg Desperdicio, 119 Kg Hueso Blanco, 68 Kg Sebo en Rama).

## v1.9.6 - Selección Múltiple y Buscador en Tiempo Real de Proveedores en Conciliador Universal (9/11/2026)
- **Componente Multi-Select Reactivo:** Reemplazado el `<select id="concSelectProveedor">` nativo por un componente multi-select con botón dinámico, badge contador, panel flotante con buscador en vivo (`#concProvSearchInput`), botones rápidos (`Auto-detectar` y `Limpiar`) y lista interactiva de casillas de verificación.
- **Auditoría Forense Combinada de Proveedores:** Permite seleccionar simultáneamente 2 o más proveedores (ej. `Bárbara Gómez` + `La Reserva`, `Bodega Santa Elena` + `Alejandro Garay`, o múltiples proveedores de Cavasa). `sincronizarFiltroProveedorConciliacion` y `ejecutarConciliacionUniversal` generan el filtro compuesto separado por comas evaluado por `coincideProveedorConFiltro`.
- **Agregación Inteligente de Sucursales:** `poblarSelectorSucursalesConciliacion` recopila y fusiona las sucursales de todos los proveedores seleccionados sin dejar opciones vacías.
- **Preservación Contable en Resoluciones y Google Sheets:** Cada novedad resuelta asocia el proveedor individual específico (`recMeta[key].proveedor` o por sucursal). Blindaje adicional en `Code.gs` (`aplicarNovedadesConciliacionSheet`) para resolver nombres con `/` hacia la tarifa correspondiente en la pestaña `Tarifas`.
- **Compatibilidad Retroactiva 100%:** Preservado el select oculto `#concSelectProveedor` para llamadas programáticas internas y sincronización bidireccional inmediata.

## v1.9.6 (PWA) - Catálogo Dinámico de Materias Primas por Proveedor y Alta Rápida al Vuelo (10/11/2026)
- **Privacidad de Tarifas Inviolable para Conductores:** Los conductores en ruta jamás ven precios ni dinero; el campo de precio pactado se oculta para conductores (registrándose como Pendiente Precio para oficina) y solo se despliega en COP cuando ingresa el Administrador.
- **Filtrado Reactivo por Proveedor y Punto:** Cuadrícula #product-grid alimentada por MAPA_PROVEEDOR_PRODUCTOS (con 80 claves normalizadas base de Tarifas). Al elegir proveedor se activa la barra #product-filter-header con botones destacados .product-btn.frecuente (fondo gradiente verde, borde esmeralda e ícono ⭐) y conmutador #btn-toggle-todos-productos para alternar entre sugeridos y el catálogo completo de 22 materias primas.
- **Modal Móvil de Alta Rápida al Vuelo (#modal-nuevo-producto):** Botón ➕ Otro Material / Nuevo que valida selección de proveedor, ofrece datalist predictivo con el catálogo maestro, selector de unidad segregada (Kg vs Atados), sanitización contra inyección de fórmulas (=, +, -, @), y selección automática del producto recién creado con foco en pesaje.
- **Backend Concurrente en Apps Script (Code.gs):** Endpoint ction=crearProductoTarifa con LockService(20000), inserción atómica en Tarifas con auto-expansión de renglones, actualización del catálogo maestro Productos si es un material inédito, y exportación de proveedor_productos en doGet.
- **Resiliencia Offline y Caché PWA:** Copia local en localStorage con herencia automática de productos existentes del cliente. Bumping a Service Worker proteinagro-v1.9.6 en sw.js y index.html.



### 37. Módulo de Evidencia Visual Flexible y Conformidad en Sitio (Pantalla de Visto Bueno POS) (`v1.9.7`)
- **Problema Abordado:**
  Inconsistencias frecuentes en kilos y productos registrados por los conductores frente a los comprobantes de los proveedores, lo que generaba pérdida de tiempo en conciliaciones manuales y reclamos por falta de validación presencial.
- **Opción 1: Alternativa Visual (Foto Flexible de Respaldo en Sitio):**
  - Card reactiva `#evidencia-pesaje-container` en el formulario del conductor.
  - No exige tiquete impreso; selector rápido de 3 tipos de evidencia:
    * `⚖️ Báscula / Reloj`: Visor digital o aguja de reloj de la balanza.
    * `📝 Cuaderno / Apuntes`: Anotaciones manuscritas del carnicero o conductor.
    * `🧾 Recibo / Remisión`: Tiquete o talonario manual entregado en el punto.
  - Validación de obligatoriedad: Impide registrar la recolección si no se ha tomado la fotografía de evidencia.
  - Compresión client-side en canvas (`1024px` máx, JPEG 0.70) manteniendo archivos ligeros (~60-100 KB) para no saturar LocalStorage ni fallar sin conectividad.
  - Carga asíncrona a Firebase Storage (`soportes_pesaje/[recordId].jpg`) con fallback seguro a Base64 local.
  - Protección de cuota LocalStorage: purga automática de fotos pesadas si ocurre `QuotaExceededError`.
- **Opción 2: Mecanismo de Conformidad ("Pantalla de Visto Bueno" Modo Datáfono LCD):**
  - Modal `#modal-visto-bueno` de alto contraste simulando un terminal punto de venta / datáfono POS.
  - Pantalla LCD que proyecta en tipografía gigante:
    * Nombre homologado del Proveedor y Punto/Sucursal.
    * Desglose completo de productos con cantidades legibles a distancia.
    * Caja de Total Gigante en LCD (`TOTAL RECOLECTADO: XXX.XX KG | X ATADOS`).
    * Estado de evidencia fotográfica vinculada.
  - Campo obligatorio: `👤 ¿Quién entrega en carnicería / punto? *` (normalizado automáticamente a Title Case).
  - Botón verde de confirmación presencial: `[ ✅ CONFIRMADO CON EL PROVEEDOR ]`.
  - Botón secundario no destructivo: `[ ✏️ Modificar / Corregir Kilos ]` (cierra el modal y permite al conductor corregir cantidades de inmediato si el carnicero observa alguna diferencia).
- **Integración con Comprobantes Digitales y WhatsApp:**
  - El soporte digital (`#receipt-modal`) y el mensaje automático generado para WhatsApp integran:
    * `👤 Entregado y Validado por: [Nombre]`
    * `📷 Evidencia Pesaje: Registrada ([Tipo])`
  - La tabla administrativa muestra badges visuales con acceso directo (`📷 Pesaje`) para auditar la foto en resolución completa.
  - En Google Sheets (`Code.gs`), `guardarRecoleccionSheet` incorpora automáticamente el prefijo `[Entregó: [Nombre]]` en la columna *Observaciones*, garantizando trazabilidad sin alterar la cuadrícula de fórmulas contables M:N.
- **Actualización de Service Worker:**
  - Bumping a `proteinagro-v1.9.7` en `sw.js` e `index.html`.

---

### 42. Reclasificación y Eliminación Inmediata de Materias Primas en Conciliador Universal (Opción D - `v1.9.8`)
- **Problema Abordado:**
  En campo, los conductores en ocasiones registran un producto con un nombre diferente al facturado por el comercio (ej. registran *Gordana* pero el proveedor factura *Sebo en Rama*). Esto generaba en el Conciliador un sobrante huérfano azul y un faltante naranja en la misma fecha sin herramientas para corregirlo, y registros creados por error en Sheets no podían eliminarse desde la interfaz.
- **Solución Implementada (Opción D Híbrida con Sincronización Inmediata):**
  1. *Smart Match 1-Clic para Coincidencias del Mismo Día:*
     - Si en la misma fecha existe un sobrante de una materia y un faltante/desviación de otra, el sistema despliega el botón inteligente: `⚡ Reclasificar a "[Materia]"`.
  2. *Selector Rápido de Reclasificación:*
     - Botón `🔄 Reclasificar` con menú desplegable interactivo que lista primero los productos activos en la factura y a continuación el catálogo oficial de materias primas.
  3. *Eliminación Directa y Segura de Sheets:*
     - Botón `🗑️ Eliminar` con diálogo de confirmación detallado que invoca `eliminarRecoleccionSheet` por ID y producto específico, depurando la fila de Google Sheets de inmediato sin tocar otros productos del mismo viaje.
  4. *Sincronización Inmediata Bidireccional:*
     - Al confirmar cualquier reclasificación o eliminación, se envía de inmediato al Webhook de Google Apps Script (`aplicarNovedadesConciliacionSheet` / `deleteRecoleccion`).
     - El backend recalcula el Precio Unitario consultando la pestaña `Tarifas` en memoria, actualiza el Valor Total y añade nota de auditoría en la columna *Observaciones*.
     - El cliente local actualiza `rawData` y re-ejecuta `ejecutarConciliacionUniversal(false)` sin recargar la página, cuadrando la matriz al instante con notificación toast flotante.


---

### 43. Persistencia de Campos de Soporte en Google Sheets (Cols R:T) y Visor Directo sin Afectar Conciliador (`v1.9.8`)
- **Estructura Oficial en Google Sheets (Ubicación Continua en R, S, T):**
  - Las columnas de soporte se ubicaron contiguas a la data de la recolección, a partir de la columna 18 (R):
    * **Columna 18 (R):** `Tipo_Soporte` (`Báscula / Reloj`, `Cuaderno / Apuntes`, `Recibo / Remisión`).
    * **Columna 19 (S):** `Foto_Soporte` (Enlace directo y liviano al visor oficial de la evidencia).
    * **Columna 20 (T):** `Entregado_Por` (Nombre de quien entrega el producto en la carnicería/punto).
  - La tabla de auditoría de duplicados se desplazó de forma segura hacia las columnas U a Z, recalculando automáticamente sus fórmulas sin generar errores `#REF!`.
  - En la Columna 9 (I) `Observaciones`: Se formatean de forma estándar `[Entregó: ...] [Soporte: ...]` para lectura humana inmediata en cualquier consulta tradicional o exportación rápida.
- **Blindaje del Conciliador y de `Code.gs`:**
  - Función `garantizarEstructuraColumnasSoporte(sheet)` en `Code.gs`: Crea/valida los encabezados en R1:T1 con fondo verde esmeralda institucional (`#065f46`).
  - Escritura en bloque atómico en Cols 18:20 (`sheet.getRange(targetRow + 1, 18, filasSoporte.length, 3).setValues(filasSoporte)`).
  - Se preservó 100% la lógica del Conciliador (`aplicarNovedadesConciliacionSheet`, `eliminarRecoleccionSheet` con `productoTarget`, `RECLASIFICAR`, `ELIMINAR`).
  - Mapeo dinámico por nombre de encabezado en `CONCILIADOR.html` y en `getDashboardDataRaw`: Lee `Tipo_Soporte` (Col R), `Foto_Soporte` (Col S) y `Entregado_Por` (Col T), desplegando badges interactivos en cada fila para agilizar la resolución de inconsistencias con los proveedores.
- **Visor Directo de Evidencia (`app.js`):**
  - Se implementó `verificarVisorSoporteURL` que responde al parámetro `?view=soporte&id=REC-...`.
  - Al hacer clic en el enlace de la columna `Foto_Soporte` en Google Sheets o el Conciliador, se despliega instantáneamente una ventana modal en alta resolución con la fotografía del pesaje, el carnicero que entregó, el conductor, la fecha y el comercio.
- **Validación Operativa en Producción en Google Sheets:**
  - Sincronización en vivo verificada exitosamente para la recolección `REC-1794320693857-7570` (Francisco Larrahondo / Migan Capital - La Montaña Cosmocentro):
    * Filas 3402 y 3403 de la hoja `Recolecciones`.
    * Columna R (18): `Báscula / Reloj`
    * Columna S (19): `https://proteinagro-app.vercel.app/?view=soporte&id=REC-1794320693857-7570`
    * Columna T (20): `Ramón`
    * Columna I (9): `[Soporte: Báscula / Reloj] [Entregó: Ramón]`
    * Columna N (14) `Alerta`: `✅ OK`
    * Tabla de auditoría de duplicados intacta en columnas U a Z sin fórmulas rotas.

---

### 44. Blindaje Anti-Filtros de Interfaz y Auditoría de Estados de Cuenta Escaneados (v1.9.9)
- **Diagnóstico Integral de Registros Omitidos:**
  - *Filtro UI Activo en Google Sheets:* Cuando un usuario aplica un filtro de interfaz en la cuadrícula de Google Sheets, la API de Google Visualization (/gviz/tq) y la exportación TSV devuelven únicamente las filas visibles en pantalla (reduciendo la matriz de 4.410 filas a sólo 34 filas), dejando invisible el 99% de la base contable para el Conciliador.
  - *PDFs Escaneados como Imagen Rasterizada:* Se constató que GARAY_OCTUBRE.pdf es un archivo escaneado exclusivamente como imagen bitmap (0 tokens de texto en pdf.js), sin capa de texto seleccionable ni membrete con el nombre del proveedor.
- **Blindaje en Conciliador (CONCILIADOR.html):**
  - Si GViz o TSV devuelven menos de 500 filas, el Conciliador detecta el truncamiento por filtro y conmuta inmediatamente a la Capa 3: Webhook action=getRecolecciones, que lee directamente el rango sin verse afectado por filtros de usuario.
  - Implementación de fetchDataViaWebhook y procesarRecoleccionesWebhook con mapeo integral de precios, valores y soportes.
- **Optimización en Backend (Code.gs):**
  - En obtenerRecoleccionesHttp, retiro proactivo de filtros de interfaz mediante sheet.getFilter().remove().
  - Ampliación del rango de lectura hasta la columna 21 incorporando precio (col 10), valor (col 11), tipoSoporte (col 17), fotoSoporte (col 18) y entregadoPor (col 19).
- **Generación y Auditoría Día por Día para Alejandro Garay:**
  - Archivo estructurado Alejandro_Garay_Octubre_2026.xlsx con los 35 registros de Hueso y Sebo para conciliación directa.
  - Conciliación contra las 4.410 filas reales: 20 días coinciden al 100% exacto; se identificaron ausencias en Sheets (01/10 y 16/10), un desfase de fecha (20/10 registrado el 19/10), y variaciones menores en pesaje (15/10, 22/10 y 23/10).

---

### 45. Motor de Tarifas Programadas (`Vigente_Desde`), Lista 23-Nov-2026 y Gestor Rápido en Admin (v1.9.10)
- **Vigencia Temporal en `Tarifas` (`Code.gs`):** Columna `Vigente_Desde` agregada al final en Columna H (sin alterar A..G ni renombrar `Estado`), asignando `2026-01-01` a las tarifas actuales. Todo el motor de precios (`cargarCatalogoTarifas`, `buscarPrecioEnCatalogoTarifas`, `guardarRecoleccionSheet`, `ejecutarLiquidacionPreciosVacios_`, `aplicarNovedadesConciliacionSheet`) selecciona la vigencia más reciente `<= fechaRecoleccion` en zona horaria Colombia (`GMT-5`).
- **Integración Exacta de `LISTA_DE_PRECIOS.xlsx` (Vigencia 23/11/2026):** 86 filas verificadas en `LISTA_PRECIOS_NOV23_2026` cubriendo los 13 grupos de proveedores del Excel (manteniendo `Santa Elena | ACEITE` en $3.600, incluyendo todas las Sevillanas y todos los Caribe con Cavasa/Santa Elena, aplicando "Hueso" solo a `HUESO BLANCO`, y dejando intactos `Orlando Giraldo` y `Supertienda Cañaveral - Frigorivalle`). Carga 100% idempotente vía `action=aplicarListaPreciosNov23` o menú Sheets `📊 Conciliador > 📅 Cargar Lista de Precios 23/Nov/2026 (Idempotente)` con respaldo previo `Tarifas_Backup_PreNov23_YYYYMMDD`.
- **Gestor Rápido de Tarifas en Panel Admin (`index.html`, `styles.css`, `app.js`):** Botón `🏷️ Cambiar Precios` y modal `#modal-gestion-tarifas` aislados dentro de `#admin-view` (cero exposición a conductores), con soporte multi-producto, alcance `TODAS` las sedes o sede específica, fecha `Vigente_Desde`, modos `futuras`/`pendientes`/`rango` con respaldos automáticos, y fallback seguro a Solo Lectura GViz CSV mientras `Code.gs` no esté desplegado.
- **Correcciones Preventivas:** Definición de `homologarPunto` en `Code.gs`, protección de metadatos y precio histórico con `LockService` en `actualizarRecoleccionSheet`, corrección de `parsePrecioMonedaCliente` (`"$1.300" -> 1300`) y cambio automático el `2026-11-23` en `TARIFAS_REFERENCIA_CARIBE`, protección `tieneCapturaActivaSinGuardar()` contra recarga forzada del Service Worker, y caché PWA actualizada a `proteinagro-v1.9.10`.
- **Fix Tabla Detalle en `CONCILIADOR.html` (`v1.9.10`):** Definida la función `escapeHtml` faltante (usada en `soporteBadge` de `applyFilters`), resolviendo el bloqueo de renderizado en `#tableBody` cuando los registros filtrados incluyen campos `ENTREGADO_POR` / `TIPO_SOPORTE`.

---

### 46. Parser Excel para Cabeceras sin Texto `FECHA`, Corte de Resumen Sin Etiqueta y Auditoría Caribe Cavasa (`CONCILIADOR.html v1.9.11`)
- **Detección de Matrices sin Etiqueta de Fecha (`ejecutarConciliacionUniversal`):** Si la columna de fechas tiene encabezado vacío (ej. `[vacío | hueso | gordana]` seguido de `8-oct-26`), `foundFechaCol` permanecía en `-1` y descartaba todo el Excel. Se agregó detección *lookahead* sobre las filas siguientes (`rowNumber + 1 .. +6`) buscando fechas reales junto a columnas de producto conocidas.
- **Corte Seguro de Filas Resumen Sin Etiqueta:** Detectadas filas de suma (`formula` `SUM`/`SUBTOTAL`, o fila sin fecha ni mes inmediatamente posterior a despachos con fecha real) y filas `FACTURA` / `X FACTURAR` activando `resumenBoletinAlcanzado = true`, evitando que totales (`4143,2`), saldos por facturar o tarifas (`$350`, `$2.000`) entren como falsos lotes.
- **Endurecimiento Auxiliar:** `getExcelCellNum` rechaza cadenas alfanuméricas (`"01EA-532"`, `"8-oct-26"`), `parsearFechaCeldaUniversal` acepta abreviaturas con punto (`"8-oct.-26"`), y `autodetectarProveedorYPeriodo` escanea columnas `1..6` desde fila 2.

---

### 47. Re-Sincronización Automática en Vivo Post-Cambio (`CONCILIADOR.html v1.9.12`)
- **Verificación en Vivo tras Guardar Cambios (`sincronizarSheetsYReconciliarEnVivo`):** Luego de ejecutar cualquier cambio (`Eliminar`, `Reclasificar`, `Igualar a Proveedor`, `Registrar en Sheets`), aplica parche local estricto por proveedor/sucursal + `applyFilters()` y re-descarga automáticamente la base real desde Google Sheets (GViz `select *` / Webhook) recalculando la matriz en vivo sin perder el Excel cargado.
- **Botón Manual en Conciliación:** Botón `🔄 Actualizar desde Sheets` (`#btnSyncLiveSheetsConc`) en `#reconcileResults` para refrescar desde Sheets en 1 clic sin volver a cargar el archivo.
- **Recarga Inteligente (`recargarVersionConciliador`):** El botón superior `🔄 Recargar (F5)` invoca `abrirConciliadorFlotante()` en Sheets o recarga con *cache-buster* `?_v=...` en navegador.

---

### 48. Resolución Inteligente de Filas Apiladas / Duplicadas en Desviaciones (`CONCILIADOR.html v1.9.13` & `Code.gs`)
- **Descomposición Multi-Fila (`expandirOperacionesMultiFila`):** `recMeta[key].filas` conserva todas las filas de Sheets por fecha/producto. Al pulsar `Igualar a Proveedor` sobre un día con filas duplicadas apiladas (ej. `1.335 + 1.210 + 1.210,9`), conserva automáticamente la fila más cercana al peso del proveedor (`1.210,9`), elimina por ID los duplicados sobrantes de forma secuencial segura y verifica en vivo contra Google Sheets.
- **Blindaje en `Code.gs`:** Re-indexado de `idRowIndexMap` y ajuste de `targetRow` tras cada `sheet.deleteRow`, y supresión de notas de observación redundantes cuando el peso no cambia (`|prevKg - kgTarget| < 0.001`).

---

### 49. Inclusión de Meses Intermedios en Rango del Informe de Materia Prima (`CONCILIADOR.html v1.9.14`)
- **Causa Raíz Resuelta:** `exportarInformeAnualMateriaPrima()` agregaba a `selectedMonths` solo el mes de `fechaDesde` y el mes de `fechaHasta`, omitiendo todos los meses intermedios (ej. `01/08/2026` a `31/10/2026` generaba `AGOSTO` y `OCTUBRE` sin `SEPTIEMBRE`).
- **Solución Implementada:**
  - Construcción continua mes a mes (`periodosToExport`) entre `fechaDesde` y `fechaHasta` (incluyendo septiembre y cualquier mes intermedio, incluso en rangos multi-año).
  - Validación por fecha completa con `parseDate(row.FECHA)` comprobando coincidencia estricta de año y mes (`rowDate.getFullYear() === pYear && (rowDate.getMonth() + 1) === m`), y soporte en `parseDate` para `YYYY/MM/DD` y `DD-MM-YYYY`.
  - Titulación segura de hojas y archivo (`INFORME_MATERIA_PRIMA_AGOSTO_SEPTIEMBRE_OCTUBRE_2026.xlsx`).

---

### 46. Integración de LISTA_DE_PRECIOS2.xlsx (103 Filas, Vigencia 23/11/2026) e Inactivación de ACEITE (v1.9.12)
- **Cobertura (`Code.gs`):** Constante `LISTA_PRECIOS2_NOV23_2026` con **103 filas** (18 proveedores, incluyendo `Ciudad del Campo` general en ambas Rutas 2 + sedes `Granahorrar`, `Surtimercar`, `Punto Rojo`; omitiendo `Jairo Varela` hasta confirmar ruta). `Districarnes LG` y `La Cosecha de Mi Tierra` actualizan solo `HUESO BLANCO = $200`; los otros 16 actualizan `HUESO BLANCO = $200` y `HUESO DE CERDO = $200`.
- **Inactivación de `ACEITE` y Retiro 2027:** `Carnicos La Fama` y `Yénifer Díaz (Villagorgona)` marcan `ACEITE` como `Inactivo` (incluyendo fila previa `2026-01-01` cuando `hoy >= 2026-11-23`). Los 7 proveedores de `Retirar desde enero 2027` conservan `Activo` hoy con nota en `Observaciones`.
- **Menú y Webhook:** `action=aplicarListaPrecios2Nov23` y menú `📊 Conciliador > 📅 Cargar Lista de Precios 2 (23/Nov/2026)` 100% idempotentes con respaldo `Tarifas_Backup_PreLista2_YYYYMMDD`.

---

### 50. Unificación de Versiones y Sincronización Total de Badges PWA (v1.9.13)
- **Diagnóstico:** En v1.9.11 y v1.9.12 se actualizaron el Service Worker y el bundle JS/CSS, pero se omitió actualizar las etiquetas visibles de versión en `index.html` (líneas 67, 151, 154, 481, 484 y 761) y las URLs de redirección forzada en `app.js` (`forzarActualizacionApp`), las cuales continuaban apuntando a `v1.9.10`.
- **Solución Aplicada:**
  - `index.html`: Badges de cabecera de Conductor y Administrador, botón de acceso, footer y tags de versión unificados a `v1.9.13`.
  - `app.js`: Redirección en `forzarActualizacionApp`, recarga diferida post-comprobante y registro de Service Worker alineados a `?v=1.9.13`.
  - `sw.js`: Bumping de caché a `proteinagro-v1.9.13` para forzar la purga y activación inmediata en todos los dispositivos de campo y cabina.

---

### 51. Blindaje Anti-Expulsión de Sesión y Pérdida de Datos al Tomar Foto en Celular (v1.9.14 - 26/11/2026)
- **Causa Raíz:** En teléfonos con RAM ajustada o cámaras de alta resolución, Android cierra la pestaña en segundo plano al abrir la cámara nativa (`capture="environment"`) o al decodificar `FileReader.readAsDataURL`, borrando `sessionStorage` y variables RAM al recargar.
- **Solución Aplicada (`app.js`, `index.html`, `sw.js`):**
  - Persistencia de sesión de conductor en `localStorage` + `sessionStorage` (solo se cierra en `logout()` explícito).
  - Auto-guardado y restauración automática del borrador en curso (`proteinagro_draft_recoleccion`: ruta, proveedor, punto, materias registradas, kilos, factura Caribe, observaciones, fotos y modal de novedades) con expiración de 12 h, respaldo ante `QuotaExceededError` y preservación de selecciones durante cargas asíncronas de Google Sheets (`populardropdownSucursales`).
  - Optimización de memoria en `comprimirImagenDesdeArchivo` (`URL.createObjectURL`, `URL.revokeObjectURL`, liberación `0x0` de canvas) en factura, evidencia y novedades.
  - Protección `isCameraCaptureInProgress` en `tieneCapturaActivaSinGuardar()` y bloqueo de `reg.update()` al regresar de cámara. Caché PWA `proteinagro-v1.9.14`.
- **QA:** Suite automatizada `7/7 PASS` validando muerte simulada del navegador con `sessionStorage` vacío.

---

### 52. Separación Estricta por Sucursal/Punto en Conciliación Multi-Sede (`CONCILIADOR.html v1.9.15` - 30/11/2026)
- **Diagnóstico:** En proveedores con múltiples sedes (ej. **Caribe** el `05/11/2026`: *Puerto Tejada Punto 2* `92,6 Kg` + *Puerto Tejada Centro* `93,0 Kg` + *Villa Rica Caribe* `160,0 Kg`), la clave `fecha||producto` sumaba todas las sedes (`345,60 Kg`) bajo el nombre de la última sede leída (`Villa Rica Caribe`).
- **Solución Aplicada (`v1.9.15`):**
  - Desglose por sucursal (`agruparFilasPorSucursal`) en Pasada 5 (Sobrantes) y matching inteligente por sede en Pasada 2 (Cruce Mismo Día), liberando las sedes no consumidas como filas independientes.
  - Preservación de `id`, `ruta`, `conductor` y `precio` por sede para que *Eliminar* / *Reclasificar* nunca afecte sedes ajenas.
  - Ordenamiento determinístico por fecha + sucursal y soporte de búsqueda por sucursal en el filtro de la tabla.

---

### 53. Modo de Conciliación por Número de Factura para Caribe (Excel + PDF — `CONCILIADOR.html v1.9.16` - 30/11/2026)
- **Diagnóstico:** Los estados de cuenta de **Caribe** traen `Fecha | Número de factura | Descripción | Valor (COP)` sin columna de `Sucursal` ni `Kilos`. El motor previo fabricaba kilos con `Valor / 120` y no cruzaba contra la columna `Numero_Factura` de Sheets.
- **Solución Aplicada (`v1.9.16`):**
  - Detección automática de relación de facturas en **Excel y PDF** (incluyendo encabezado con tilde `Descripción`) sin inventar kilos.
  - Motor en 4 pasadas con tolerancia `±$500 COP / ±1%`: F1 cruce directo por `NUMERO_FACTURA` (sumando todas las materias de la factura y resolviendo la sucursal y `Foto_Factura` desde Sheets), F2 rescate por `Fecha + Valor + Materia` (y detección de error tipográfico en factura), F3 pendientes y F4 sobrantes.
  - Vista tabular en `$ COP`, botón directo `📷 Ver Factura`, copiado al portapapeles y exportación `.xlsx` en 3 hojas (`Conciliación Facturas`, `Novedades y Pendientes`, `Detalle Kilos Sheets`).

---

### 54. Soporte Caribe 3 Columnas Sin Descripción, Opción A Dual y Blindaje de Captura (`CONCILIADOR.html v1.9.17` & PWA `v1.9.15` - 01/12/2026)
- **Diagnóstico:** Archivos Caribe de 3 columnas (`Fecha | Factura | Valor`, sin `Descripción` ni `Kg`, con o sin encabezado) no activaban `modo: 'FACTURA'`; además, diferencias entre `VALOR_FACTURA` digitado y `SUM(Kg × Precio)` (dobles capturas, tarifas o factura `"5"`) no se rescataban ni desglosaban, y `#factura-valor` (`type="number"` + `parseFloat`) truncaba valores como `"32.270"` a `32`.
- **Solución Aplicada:**
  - `CONCILIADOR.html` (`v1.9.17`): Detección 3 columnas en Excel (con/sin cabecera) y PDF (`B2`) con `getExcelCellMoney()`, auto-rescate de proveedor por `NUMERO_FACTURA`, criterio **Opción A** (`🟡 Factura Cuadrada (Revisar Kg/Tarifa)` + detector de doble captura por base `ID`), rescate F2B también por `valorFacturaDigitado` en `D±2`, preservación de metadatos en `crearObjetoNovedad` y columna `VALOR FACT. CONDUCTOR ($)` en acta `.xlsx`.
  - PWA (`v1.9.15`): `#factura-valor` cambiado a `type="text" inputmode="numeric"` con `parsePrecioMonedaCliente()`, validación `>= 5` chars y confirmación preventiva para montos `< $1.000` o facturas duplicadas en el mismo día.
- **QA:** Suite Node `test_caribe_v1917.js` verificando sintaxis, `parsePrecioMonedaCliente` y las 9 facturas reales del 12/11/2026 (Excel con/sin encabezado + PDF 3 cols): `4 exactas`, `5 desviaciones` (4 `Factura Cuadrada` + rescate `"5"` ➔ `09FF15413`), `0 faltantes`, `0 sobrantes`.

---

### 55. Corrección Interactiva 1-Clic en Modo Factura y Sincronización Verificada Inmune a Caché (`CONCILIADOR.html v1.9.18` & `Code.gs` - 01/12/2026)
- **Acciones Directas en Tabla de Facturas (`CONCILIADOR.html v1.9.18`):**
  - Botones contextuales en `modo: 'FACTURA'` idénticos al modo matriz: **`⚖️ Igualar a Proveedor`** (depuración automática de IDs duplicados, sugerencia de materia/tarifa, botón `⚖️ Cuadrar aquí` y corrección de `Numero_Factura`/`Valor_Factura`), **`🔄 Reclasificar`** (edición inline línea por línea de materia, Kg, tarifa oficial, eliminación individual y vinculación con facturas pendientes), **`🗑️ Eliminar`**, **`➕ Registrar en Sheets`** y **`🔗 Guardar N° Factura`**.
- **Verificación en Vivo sin Caché (`sincronizarSheetsYReconciliarEnVivo` + `Code.gs`):**
  - Priorización de `action=getRecolecciones` (lectura directa `SpreadsheetApp`) después de cada cambio para evitar reversiones visuales por caché de GViz, preservación de la pestaña activa y `SpreadsheetApp.flush()` en `Code.gs`.
- **QA:** Suite E2E `test_caribe_interactive_v1918.js` (`9/9 PASS`, salida `0`) cubriendo todos los botones y verificaciones en vivo.

---

### 56. Paridad Total de Corrección Interactiva para Todos los Proveedores (Modo Matriz — `CONCILIADOR.html v1.9.19` - 01/12/2026)
- **Editor Completo en Modo Matriz (`DESVIACION` y `SOBRANTE`):** Al pulsar `🔄 Reclasificar` se despliega un editor por cada fila real de Sheets con cambio de **Materia**, edición de **Kilos** y botón **`⚖️ Cuadrar`**, **`✓ Guardar`**, **`💲 Tarifa`**, eliminación selectiva **`🗑️`**, reasignación de **Fecha / Sucursal** (`💾 Mover Fecha/Sede`) y totalizador en tiempo real.
- **Seguridad Multi-Fila y Faltantes Editables:** `reclasificarNovedadInmediata` procesa cada fila de `filasSistema` por separado; `PASADA 0C` (lotes) incorpora `filasSistema`; los faltantes añaden `✏️ Editar` junto a `➕ Registrar en Sheets`; y `autodetectarProveedorYPeriodo` limpia guiones bajos antes de detectar meses (`Alejandro_Garay_Octubre.xlsx` ➔ `ALEJANDRO GARAY`).
- **QA:** `test_matriz_otros_proveedores_v1919.js` (`6/6 PASS`) y `test_caribe_interactive_v1918.js` (`9/9 PASS`), ambos con salida `0`.

---

### 57. Blindaje de Reclasificación, Moneda `Valor_Factura` y Vinculación de Sobrantes (`CONCILIADOR.html v1.9.20` & `Code.gs` - 01/12/2026)
- **Validación Real de Escritura:** `validarDetallesRespuestaSheets()` detecta `NO_ENCONTRADO*` de `Code.gs` y alerta sin mostrar falsos éxitos ni corromper `rawData`.
- **Actualización Completa de `RECLASIFICAR`:** `actualizarEstadoLocalTrasSincronizacion` ahora actualiza `KG` además de `MATERIA`, `PRECIO` y `VALOR`, con desempate por cercanía de kilos.
- **Moneda Sin Truncamiento (`$24.000` ➔ `24000`):** `obtenerRecoleccionesHttp` en `Code.gs` y `procesarTablaGviz` / `procesarRecoleccionesWebhook` en `CONCILIADOR.html` usan `parsePrecioMoneda()` / `parseMonedaTextoCliente()` sobre precios, valores y `VALOR_FACTURA`.
- **Resolución Completa de `🔵 Sobrantes`:** Prellenado seguro de `inpValFac_`, selector de vinculación unificado (`🟠 Pendientes` + `🟡 Desviaciones`), edición directa de **Fecha / Sede** (`guardarFechaYSucursalGrupoFactura`), banner orientador y búsqueda unificada `buscarFilaObjetivoConciliacion()` en `Code.gs`.
- **QA:** `test_reclasificar_sobrante_v1920.js` (`6/6 PASS`), `test_matriz_otros_proveedores_v1919.js` (`6/6 PASS`) y `test_caribe_interactive_v1918.js` (`9/9 PASS`), salida `0`.

---

### 58. Precio Unitario Editable por Línea y Confirmación "Es Real (Error Prov.)" (`CONCILIADOR.html v1.9.21` & `Code.gs` - 01/12/2026)
- **Precio Unitario Editable (`$/Kg`):** Inputs numéricos editables por línea en Modo Factura (`inpPreDet_`), Modal `Igualar a Proveedor` (`inpPreModalFac_`) y Modo Matriz (`inpPreRow_`), con soporte directo en `Code.gs` (`DESVIACION` / `RECLASIFICAR`) sin alterar Kilos cuando solo cambia el precio.
- **Confirmación Idempotente de Recolección Real (`✅ Confirmar Real (Error Prov.)`):** Disponible en *Sobrantes* y *Desviaciones* (Factura y Matriz); guarda `[VALIDADO_REAL]` en `Observaciones` vía `CONFIRMAR_REAL` / `REVERTIR_REAL` sin alterar Kg ni tarifas y mueve el ítem a **`🟢 Validado Real (Error Prov.)`** en `Conciliados` (con botón `↩️ Revertir Validación`).
- **QA:** `test_real_and_price_v1921.js` (`6/6 PASS`) + regresiones `v1.9.18`–`v1.9.20` (`21/21 PASS`), salida `0`.

---

### 59. Depuración Quirúrgica del Menú `📊 Conciliador` en Google Sheets (`Code.gs v1.9.22` - 03/12/2026)
- **Menú Limpio en `onOpen()` (`Code.gs`):** Eliminadas únicamente las 3 opciones solicitadas (`Abrir aquí en Sheets (Ventana Flotante)`, `Cargar Lista de Precios 23/Nov/2026 (Idempotente)` y `Cargar Lista de Precios 2 (23/Nov/2026)`), dejando intactos los 6 ítems operativos (`Conciliar Proveedor con Excel`, `Habilitar Columnas de Soporte`, `Liquidar Precios Vacíos`, `Abrir Conciliador (Ventana Aparte)`, `Descargar Plantilla Oficial` y `Configurar URL del Web App`).
- **Compatibilidad Garantizada:** Conservadas las funciones internas (`abrirConciliadorFlotante()` invocada por `recargarVersionConciliador()`, `ejecutarAplicarListaPreciosNov23_()`, `ejecutarAplicarListaPrecios2Nov23_()` y `doPost`).
- **QA:** `verify_menu_v1922.js` + `test_real_and_price_v1921.js` (`6/6 PASS`), salida `0`.

---

### 60. Filtrado Estricto de Proveedores y Puntos por Ruta + Agrupación Diaria (`PWA v1.9.16` - 10/12/2026)
- **Problema Resuelto:** Evita que conductores puedan seleccionar o enviar proveedores y sucursales de otras rutas (ej. `Alberto Millán` de `RUTA 4` o `Migan Capital - La Montaña Pasoancho` de `RUTA 6` estando seleccionada `RUTA 1`).
- **Cambios Principales (`app.js`, `index.html`, `sw.js`):**
  - `#proveedor` y `#sucursal` inician deshabilitados y se limpian/bloquean ante cambio de ruta o cierre/guardado mediante `resetearDropdownProveedor()` y `resetearDropdownSucursal()`.
  - `renderDynamicRoutes()` + `rutaProgramadaParaHoy()` agrupan `#ruta` priorizando las rutas programadas para el día actual sin bloquear sustituciones.
  - Modo estricto `{ estrictoPorRuta: true }` en `getProveedoresParaRuta()`, `getPuntosParaProveedor()`, `populardropdownProveedoresPorRuta()` y `populardropdownSucursales()` (sin `OTROS PROVEEDORES DEL CATÁLOGO` ni fallback global de sucursales), manteniendo acceso multi-sede intacto para el Administrador (`ruta === ''`).
  - Nueva validación `validarCoherenciaRutaProveedorPunto()` en `#recoleccion-form` (`submit`) y `#btn-abrir-modal-novedad` (`click`), además de protección contra re-inyección de borradores inconsistentes (`restaurarBorradorRecoleccionEnCurso()`).
  - Caché PWA y etiquetas actualizadas a `v1.9.16` (`proteinagro-v1.9.16`).
- **QA:** `node -c app.js` / `node -c sw.js` (`exit 0`), `qa_e2e_filtro_estricto_ruta.js` (`9/9 PASS`) y `qa_e2e_blindaje_camara.js` (`7/7 PASS`), todos con salida `0`.

---

### 61. Modo `Tester` Aislado: Solo Google Sheets, Sin Nube ni Pendientes (`PWA v1.9.17` - 10/12/2026)
- **Necesidad Operativa:** Permitir realizar pruebas reales con el conductor **`Tester`** enviando directamente a Google Sheets (`Recolecciones`) sin almacenar copias en Firestore, Firebase Storage ni `recolecciones_backup`, evitando falsos "pendientes por sincronizar" al borrar las filas de ensayo en la hoja.
- **Cambios (`app.js`, `index.html`, `sw.js`):**
  - Helper `esConductorTester(nombre)` insensible a tildes/mayúsculas y badge `#conductor-session-badge` con texto `🧪 Modo Pruebas (Solo Sheets)`.
  - Bypass en `ejecutarGuardadoRecoleccion()` e `initNovedadesModal()`: omite Storage, `recolecciones_backup` y Firestore para `Tester`, manteniendo el envío a Google Sheets y el Comprobante Digital en pantalla.
  - Filtro de exclusión en `sincronizarPendientesAGoogleSheets()` y `resincronizarTodoAGoogleSheets()` para ignorar también registros históricos de `Tester` ya guardados en la nube o memoria local.
  - Versión PWA actualizada a `v1.9.17` (`proteinagro-v1.9.17`).
- **QA:** `node -c app.js` / `node -c sw.js` (`exit 0`), `qa_e2e_modo_tester.js` (`6/6 PASS`), `qa_e2e_filtro_estricto_ruta.js` (`9/9 PASS`) y `qa_e2e_blindaje_camara.js` (`7/7 PASS`).

---

### 62. Blindaje Anti-`Sin Ruta Asignada` y Conductor Vacío + Saneamiento Retroactivo (`Code.gs v1.9.23` & `CONCILIADOR.html v1.9.22` - 15/12/2026)
- **Causa Raíz:** `actualizarRecoleccionSheet` en `Code.gs` no preservaba `ruta`, `conductor` ni `punto` en `prevMeta`, borrando esos datos al editar registros desde el Conciliador; además `INSERTAR_FALTANTE` no resolvía la ruta desde `Puntos_Rutas` ni asignaba conductor por defecto.
- **Solución Aplicada:**
  - `Code.gs` (`v1.9.23`): Preservación obligatoria de `ruta`, `conductor` y `punto` en `actualizarRecoleccionSheet`; auto-resolución de ruta oficial desde `Puntos_Rutas` (`cargarMapaPuntosARuta_` / `resolverRutaOficial_`); bloqueo de conductor vacío en capturas de campo y `Conciliación Admin` en inserciones del Conciliador; herramienta de saneamiento retroactivo `repararFilasSinRutaYConductor` (`action=repararSinRutaYConductor`) con backup previo automático.
  - `CONCILIADOR.html` (`v1.9.22`): `enviarUpdateRecoleccionASheets` preserva `ruta` y `conductor` válidos de todas las filas del ID y resuelve ruta desde `rawData`.
- **QA:** `test_blindaje_ruta_v1923.js` (`ALL TESTS PASSED`).

---

### 63. Saneamiento de Catálogo de Materias Primas y Unión de Tarifas Generales por Sede (`PWA v1.9.19` & `Code.gs v1.9.24` - 17/12/2026)
- **Problema Resuelto:** En `Supertienda Cañaveral -> Cañaveral Villagorgona 2` solo aparecía `"⚠️ VISITA FALLIDA: SIN MATERIA PRIMA DISPONIBLE (0 KG)"` y desaparecían las materias primas reales; otras sucursales de `Supertienda Cañaveral` mostraban listas incompletas (solo 1 a 3 materias en vez de las 7 generales).
- **Cambios (`app.js`, `Code.gs`, `index.html`, `sw.js`):**
  - Filtro `esProductoValidoCatalogo()` / `esProductoValidoCatalogo_()` que bloquea novedades/visitas fallidas en arranque (`localStorage`), Gviz (`Productos`/`Tarifas`), Webhook (`Code.gs`) y renderizado (`renderDynamicProducts`).
  - Unión en `getProductosPorProveedor()` entre tarifas generales del proveedor (`MAPA_PROVEEDOR_PRODUCTOS_GENERALES`) y tarifas puntuales de sede, manteniendo el aislamiento estricto de `cavasa`, `santaelena`, `sevillanasantaelena` y `canaveralmatadero`.
  - Versión PWA actualizada a `v1.9.19` (`proteinagro-v1.9.19`).
- **QA:** `node -c app.js` / `node -c sw.js` (`exit 0`), `qa_e2e_catalogo_productos_tarifas.js` (`5/5 PASS`), `qa_e2e_modo_tester.js` (`6/6 PASS`), `qa_e2e_filtro_estricto_ruta.js` (`9/9 PASS`) y `qa_e2e_blindaje_camara.js` (`7/7 PASS`).

---

### 64. Soporte de Tarifas de $10/Kg sin Multiplicación por 1.000 (`CONCILIADOR.html v1.9.23` & `Code.gs v1.9.25` - 17/12/2026)
- **Problema Resuelto:** La regla heredada `precio < 20` y `val < kg * 50` inflaba precios reales de `$10/Kg` (nuevas tarifas de `DESPERDICIO` y `PIEL POLLO` en Cañaveral) a `$10.000/Kg` al cargar datos en el Conciliador y Apps Script.
- **Cambios (`CONCILIADOR.html`, `Code.gs`):** Ajustado el umbral a `< 10` y `kg * Math.min(precio * 0.5, 50)` en los 8 puntos de `CONCILIADOR.html` (`v1.9.23`) y en `obtenerDatosParaConciliador()` de `Code.gs` (`v1.9.25`).
- **Ejecución en Vivo (`17/12/2026`):** Aplicadas tarifas `2026-12-01` para `Supertienda Cañaveral` (`130` nuevas, `32` actualizadas, `48` reliquidadas: `$1.667.694` ➔ `$914.451`) y `Supertienda Cañaveral - Frigorivalle` (`7` nuevas, `5` actualizadas, `51` reliquidadas: `$27.505.450` ➔ `$23.504.270`), respaldos `Tarifas_Backup_20261217` y `Recolecciones_Backup_PreReliq_20261217`. Verificación final: `105` filas de diciembre con `0` descuadres, `Tarifas` limpia (`749` filas, `0` corruptas) y `Code.gs v1.9.25` desplegado en Apps Script.
- **QA:** `vm.Script` OK en `CONCILIADOR.html` y `Code.gs` + pruebas unitarias `ALL PASSED`.
