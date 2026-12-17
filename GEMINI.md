# MEMORIA DEL PROYECTO: PROTEINAGRO (SISTEMA MATRIZ)

> **Documento de Memoria y Reglas de Trabajo Permanente**  
> **Última Actualización:** 17 de Diciembre 2026 (PWA v1.9.19 · Conciliador v1.9.23 · Webhook v1.9.25)  
> **Repositorio:** `https://github.com/Tecnologia100/proteinagro-app.git`  
> **Producción Web:** `https://proteinagro-app.vercel.app`  
> **Base de Datos Google Sheets:** `https://docs.google.com/spreadsheets/d/1eQSRvG7vWkIoW3AT5e6Ahi7ndWF6P4OG_Alxo2Go0lU/edit?usp=sharing`  
> **Webhook Apps Script:** `https://script.google.com/macros/s/AKfycbx4X0yiSS7Tisgyn2Xn2NuAlB9uWRwAP019Jurc4TvSyBseg3un47xA2d6o0rFs0Y5o9A/exec`

---

## 🏗️ 1. Arquitectura General del Sistema

- **Frontend:** Single Page Application (PWA) construida en Vanilla JavaScript (`app.js`, `index.html`, `styles.css`, `sw.js`). Desplegada automáticamente en Vercel vía GitHub (`main`).
- **Persistencia Primaria (Conductores en Campo):** LocalStorage (`recolecciones_backup`) con soporte offline total.
- **Persistencia en la Nube (Tiempo Real):** Firebase Firestore (colecciones `recolecciones` y soporte offline nativo).
- **Base Contable Oficial:** Google Sheets (hojas `Recolecciones`, `Conductores`, `Productos`, `Puntos_Rutas`, `Tarifas`).
- **Backend / Webhook:** Google Apps Script (`Code.gs`) que recibe transacciones vía `POST` (con fallback transparente a `GET`).

---

## 🔑 2. Módulos y Reglas Críticas

### 1. Sistema Anti-Duplicados y Re-Sincronización (`v1.6.2`)
- **Regla en Cliente (`app.js`):** El botón "🔄 Re-sincronizar Sheets" (`resincronizarTodoAGoogleSheets`) **NUNCA** debe re-enviar registros a ciegas. Debe filtrar primero aquellos con `!item.sync_sheets` o `estado === 'Offline'`. Si todos están sincronizados, cancela el envío y alerta preventivamente al usuario.
- **Regla en Servidor (`Code.gs`):** `guardarRecoleccionSheet` debe escanear **TODA** la hoja `Recolecciones` (desde la fila 2 hasta la última fila real con datos) indexando `id` y `id + '|' + producto`. Jamás restringir la búsqueda a ventanas fijas (ej. últimas 200 filas), ya que las fórmulas `ARRAYFORMULA` extienden el conteo de filas de la hoja. Si un ID o par ID/Producto ya existe, debe omitirse silenciosamente (`Logger.log`) y no insertar filas duplicadas.
- **Semáforo en Hoja:** Columnas M (`ID_Clave`) y N (`Alerta`) evalúan duplicados históricos con `COUNTIF > 1` (`🚨 DUPLICADO` / `✅ OK`).

### 2. Módulo de Cierre Diario y Cobertura de Rutas (`v1.6.4`)
- **Arquitectura de Auditoría en 4 Capas Anti-Fallo:**
  1. *Capa 1 (Google Sheets GViz CSV):* Consulta directa en vivo. En `sw.js`, `docs.google.com` está explícitamente excluido del interceptor para evitar errores 503 o bloqueos de caché.
  2. *Capa 2 (Webhook Google Apps Script):* Acción `action=getRecolecciones&fecha=...` en `Code.gs` para eludir 100% ad-blockers, extensiones de privacidad o bloqueos CORS de Google Visualization.
  3. *Capa 3 (Firebase Firestore):* Consulta directa a la colección `recolecciones` en la nube si Google Sheets no responde.
  4. *Capa 4 (LocalStorage Offline):* Consulta a `recolecciones_backup` en memoria del dispositivo si no hay red disponible.
- **Badge Semafórico de Fuente:** La interfaz muestra en tiempo real la procedencia de los datos auditados (`Google Sheets (En Vivo)`, `Google Sheets (Webhook)`, `Firestore (Nube)`, `Memoria Local (Offline)`).
- **Blindaje de Formateo Decimal (`formatKilosDisplay`):** Redondeo a 2 decimales y acotamiento `minimumFractionDigits <= maximumFractionDigits` para evitar excepciones `RangeError` por residuos flotantes.
- **Normalización de Fechas:** Estricta sin ceros a la izquierda (ej. `1/10/2026` vs `01/10/2026`), convirtiendo siempre a `D/M/YYYY` numérico.
- **Tolerancia a Diacríticos:** Comparación de nombres de proveedores y sucursales insensible a tildes (ej. *Cañaveral*, *Martínez*, *Villagorgona*) para evitar discrepancias con la hoja `Puntos_Rutas`.
- **Estados Semafóricos del Checklist:**
  - 🟢 `Auditado en Base`: Recolección con Kilos confirmada en Google Sheets.
  - 🟡 `Visita Fallida`: Novedad o punto con 0 Kg justificado.
  - 🔴 `No ha llegado a la Data`: Punto sin registrar en la base de datos hoy.

### 3. Sincronización en Vivo y Homologación de Proveedores Oficiales (`v1.6.5`)
- **Fuente Oficial de Proveedores:** La lista de proveedores se obtiene **exclusivamente** desde la hoja `Puntos_Rutas` en Google Sheets mediante `refrescarPuntosRutasDesdeSheets()` y `getProveedoresOficialesSheets()`.
- **Eliminación de Nombres Obsoletos/Contables:** Se eliminó la inyección de nombres contables heredados (`CUENTA 2026`, `CUENTA FABRICA`, `CUENTA SEVILLANA`, etc.).
- **Homologación de Mayúsculas y Minúsculas (`homologarNombreProveedor` / `homologarNombrePunto`):** Todos los nombres provenientes de Google Sheets, Firebase, catálogos locales o entradas de usuario se normalizan y homologan automáticamente a formato Nombre Propio / Title Case (ej. *SUPERTIENDA CAÑAVERAL* ➔ *Supertienda Cañaveral*, *la gran colombia* ➔ *La Gran Colombia*, *MIGAN CAPITAL* ➔ *Migan Capital*), preservando acrónimos comerciales (*LG*, *SAS*, *R y E*).
- **Refresco Automático y Manual al Emitir Soporte:** Al abrir el modal "Emitir Soporte Oficial", se refresca de inmediato en segundo plano la matriz de proveedores desde Google Sheets en vivo, además de contar con el botón interactivo `🔄 Refrescar Sheets` para sincronización manual inmediata.
- **Edición Administrativa Blindada:** El datalist de edición administrativa (`#edit-prov-list` y `#edit-point-list`) se alimenta de la misma fuente limpia y homologada.

### 4. Matriz de Rutas y Homologación
- Rutas soportadas: **Ruta 1 a Ruta 7** y **Planta San Joaquín**.
- Todos los nombres de rutas deben pasar por la función `homologarRuta(texto)` antes de ser persistidos o comparados.

### 5. Tarifario Cruzado Dinámico
- Los precios se obtienen automáticamente en `Code.gs` desde la pestaña `Tarifas`.
- Fallback al histórico de `Recolecciones` en caso de no existir tarifa específica.

### 6. Reclasificación y Matriz Ruta 1: Santa Elena / Cavasa (`v1.6.5`)
- **Esquema Proveedor <-> Sucursal invertido para comercios de Santa Elena:**
  - `Bodega Santa Elena`: Proveedor: `Bodega Santa Elena` | Sucursal/Punto: `Santa Elena`.
  - `Alejandro Garay`: Proveedor: `Alejandro Garay` | Sucursal/Punto: `Santa Elena`.
  - `Sevillana Santa Elena`: Proveedor: `Sevillana Santa Elena` | Sucursal/Punto: `Sevillana Santa Elena`.
- **Garantía Histórica:** Reclasificación atómica ejecutada con éxito en Google Sheets `Recolecciones`: **340 filas actualizadas** (192 Bodega Santa Elena, 63 Alejandro Garay, 85 Sevillana Santa Elena), manteniendo las 1.815 filas de las demás rutas 100% intactas, e inmutables los pesos (`Kg`), precios, valores, IDs y marcas de tiempo.
- **Catálogo Web App & Offline:** Sincronizado en `DEFAULT_RUTAS_DATA` y `CATALOGO_PUNTOS_RUTAS_DEFAULT` en `app.js` v1.6.5.

### 7. Tarifario Individualizado Ruta 1: Santa Elena / Cavasa (Opción 1 - `v1.6.6`)
- **Desglose Individual por Comercio:**
  - 3 Proveedores Santa Elena (`Bodega Santa Elena`, `Alejandro Garay`, `Sevillana Santa Elena`) con 10 materias primas heredadas de Santa Elena (30 filas).
  - 8 Proveedores Cavasa (`Barbara Gomez`, `Los Lagos`, `Caribe`, `Sevillana`, `Migan Capital`, `Freddy Hernandez`, `Edinson Aguirre`, `La Reserva`) con 6 materias primas heredadas de Cavasa (48 filas).
  - 16 filas de respaldo histórico para `Santa Elena` (10 filas) y `Cavasa` (6 filas).
  - Matriz resultante en pestaña `Tarifas`: **372 filas de datos** (+ 1 fila de encabezado = 373 filas), con las 278 filas de demás rutas 100% intactas.
- **Herramientas de Sincronización:**
  - `Migrar_Tarifas_Ruta1.gs`: Script de Google Apps Script ejecutable desde el menú *🚀 ProteinAgro > Actualizar Tarifario Ruta 1 (Opción 1)* o consola de Apps Script para actualización atómica en vivo de la pestaña `Tarifas`.
  - `Code.gs`: Endpoint `action=migrarTarifasRuta1` y fallback de respaldo inteligente en `obtenerPrecioTarifa`.
  - Archivos Excel y CSV actualizados: `Tarifario_Completo_Reparado_2026_Actualizado.xlsx`, `Tarifario_Por_Proveedor_2026_Actualizado.xlsx`, `tarifario.xlsx`, `Tarifas_GoogleSheets_Actualizado.xlsx` y `Tarifas_GoogleSheets_Actualizado.csv`.

### 8. Saneamiento Quirúrgico de Duplicados y Anomalías de Septiembre (`v1.6.7`)
- **Diagnóstico y Causa Raíz:**
  - *Error Tipográfico 40.000 Kg:* Fila 1807 (`REC-1790357561744`, 25/09 12:32:41) registró 40.000 Kg con valor de \$48.000.000. Corregido quirúrgicamente a **40 Kg** a \$1.200/Kg = **\$48.000**, asignado a su proveedor real **Edinson Aguirre** (Punto Cavasa).
  - *Identificación 142 Kg Cavasa:* Fila 1758 (`REC-1790285777272`, 24/09 16:36:17) registrada genéricamente como "Cavasa Cavasa" corregida a su proveedor real **Edinson Aguirre** (Punto Cavasa).
  - *Clones Sintéticos con IDs `REC-...000`:* Creados a finales de septiembre por copias de filas sin ID donde un script rellenó IDs evaluando fechas texto en UTC (`...000` con desfase de 5 horas / 18.000.000 ms), burlando la regla de ID duplicado. Se identificaron y eliminaron quirúrgicamente **24 clones sintéticos** (entre ellos Cañaveral Matadero 100 kg y 50 kg de Carolina, y clones de Cavasa del 11 al 26 de septiembre).
  - *Filas de Suma Total Doble en Santa Elena:* Se identificaron **5 filas de totalización duplicada** (8.051 kg, 5.515 kg, etc.) que sumaban todos los productos de un viaje de Santa Elena y los volvían a facturar como "Hueso Blanco", duplicando artificialmente las toneladas.
- **Salvaguarda y Ejecución Segura:**
  - Creación automática previa de la pestaña congelada **`Recolecciones_Backup_PreReparacion`** en Google Sheets.
  - Eliminación inversa (*bottom-up*) de las **29 filas duplicadas** (24 clones + 5 sumas dobles) y actualización puntual de las 2 filas afectadas.
  - Las 2.166 filas de recolecciones legítimas de los conductores, sus kilos y proveedores reales permanecen 100% intactas.
  - Homologación local en **`original.xlsx`**: Pestaña `original_homologado` con 361 filas limpias mapeadas a `Puntos_Rutas`, pestaña `clones_duplicados_retirados` con las 27 filas de Ruta 1 retiradas, y la fuente original cruda preservada.
  - Scripts de soporte: `Reparar_Duplicados_Septiembre.gs`, función `repararDuplicadosSeptiembre` en `Code.gs` y menú directo *🚀 ProteinAgro > 🔧 Reparar Duplicados de Septiembre*.

### 9. Blindaje de Autenticación, Idempotencia y Plausibilidad (`v1.6.8`)
- **Seguridad de Acceso:**
  - Clave de Administrador actualizada a **`2615`** como credencial oficial y segura.
  - Eliminación total del bypass `"0000"` en el login de administrador y conductores. Se limpió cualquier residuo de `"0000"` en el almacenamiento local (`localStorage`) forzando la actualización a `2615`.
  - Los conductores deben ingresar obligatoriamente su PIN asignado (o `1234` si no tienen PIN configurado).
- **Validación de Plausibilidad de Pesaje (Anti-Error Tipográfico):**
  - Alerta y confirmación interactiva si el pesaje de cualquier materia prima supera **2.500 Kg** (prevención contra errores de digitación de puntos como `40.000` vs `40`).
  - Alerta y confirmación interactiva si la recolección total del viaje supera **10.000 Kg** (10 toneladas).
  - Verificación idéntica integrada en el modal de Edición Administrativa de recolecciones.
- **Idempotencia Absoluta en Persistencia:**
  - Identificadores únicos con entropía aleatoria: `REC-[timestamp]-[rand4]` y `NOV-[timestamp]-[rand4]`.
  - Reemplazo de `.add(...)` por `.doc(recordId).set(...)` en Firestore para recolecciones y visitas fallidas / novedades. Si ocurre reintento o doble clic, el documento se actualiza sobre su clave primaria sin generar duplicados.
- **Sincronización Bidireccional de Eliminación:**
  - Al eliminar un registro desde la tabla administrativa (`eliminarRecoleccion`), además de borrarse en Firestore y LocalStorage, se envía la petición de eliminación a Google Sheets (`action=deleteRecoleccion&id=...`) evitando filas huérfanas en el Cierre Diario.
  - Se añadió trazabilidad de auditoría `modificadoPor: 'Administrador'` en la edición de registros.

### 10. Blindaje Contable, Sanitización y Rendimiento Webhook (`v1.6.9`)
- **Matching Exacto de Productos:**
  - Función `productosCoinciden(prod1, prod2)` que erradica colisiones por substring en los motores de búsqueda de tarifas (`Tarifas` e histórico de `Recolecciones`).
  - Previene que *"SEBO"* coincida con *"SEBO EN RAMA"*, *"HUESO"* con *"HUESO BLANCO"* o *"PIEL"* con *"PIEL POLLO"*, garantizando la liquidación del precio unitario legítimo de cada materia prima.
- **Erradicación de Fallback Ciego `precioCualquiera`:**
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

### 11. Módulo de Unidades Diferenciadas: Soporte de Atados para Leña y Segregación Contable (`v1.7.0`)
- **Naturaleza Operativa de la Leña:**
  - La materia prima `LEÑA` no se pesa en kilogramos, sino que se cobra por **Atado** (unidad equivalente a un viaje completo de camión).
  - Límite operativo infranqueable: **Máximo 5 atados por recolección**.
- **Interfaz Reactiva en Formulario del Conductor (`app.js` / `index.html`):**
  - Al seleccionar `🪵 LEÑA`:
    - Etiqueta conmuta de *Cantidad (Kilos)* a *Cantidad (Atados)*.
    - Badge indicador cambia de `KG` a `ATADOS`.
    - Placeholder cambia a `1 - 5`.
    - Botón de adición cambia a *➕ Registrar atados*.
    - Banner informativo visible: *🪵 Atado de Leña: Equivale a 1 viaje completo de camión (Máximo 5 atados)*.
  - Al seleccionar cualquier otra materia cárnica, retorna automáticamente a *Cantidad (Kilos)* y `KG`.
- **Validaciones de Capacidad y Plausibilidad Inviolables:**
  - Validación individual y acumulativa: Se bloquea la adición si la cantidad individual o acumulada en la recolección supera 5 atados (`kilosVal > 5`, `atadosPrevios + kilosVal > 5` o `totalAtados > 5`).
  - Para productos en Kg, se mantiene la alerta anti-error tipográfico si supera 2.500 Kg o 10.000 Kg en el viaje.
- **Segregación Aritmética y Contable Total:**
  - En ningún punto del sistema se mezclan o suman kilogramos con atados de leña en una sola cifra.
  - Se calculan y persisten campos independientes: `totalKilos` (peso cárnico en Kg) y `totalAtados` (unidades de atado), además del atributo `unidad: 'Atado' | 'Kg'` por cada línea de producto.
  - Función de formateo unívoco `formatResumenTotales`:
    - Recolección mixta: `X.XXX KG | Y ATADOS`.
    - Recolección exclusiva de leña: `Y ATADOS` (o `1 ATADO`).
    - Recolección cárnica estándar: `X.XXX KG`.
- **Comprobantes Digitales y WhatsApp:**
  - El modal de recibo digital y el soporte oficial administrativo discriminan cada renglón (`100 KG` en azul vs `2 ATADOS` en ámbar `#b45309`) y muestran el total segregado.
  - El texto generado para compartir por WhatsApp refleja claramente los atados y el resumen exacto.
- **Panel Administrativo y Edición:**
  - En `admin-edit-modal`, cada fila renderiza un badge en tiempo real (`Atados` vs `KG`) que conmuta dinámicamente al cambiar el producto en el selector.
  - La vista previa `recalcularTotalEditKilos` y la persistencia administran ambos totales de forma independiente.
  - Compatibilidad retroactiva con registros históricos planos donde sólo existía `rec.producto` y `rec.totalKilos`.
- **Cierre Diario, Gráficos y Exportación CSV:**
  - El motor de Cierre Diario en 4 capas audita `kilosTotalesRuta` y `atadosTotalesRuta`, reportando por ejemplo `3.450 kg + 4 atados`.
  - El gráfico de barras por proveedor (`chart-proveedor`) agrupa exclusivamente kilogramos de carga cárnica para no inflar artificialmente las toneladas recibidas en planta.
  - El gráfico por producto (`chart-producto`) rotula la porción como `LEÑA (Atados)`.
  - La exportación CSV especifica las unidades en los ítems y en la columna de total.

### 12. Optimización Visual y Selector Rápido de Atados (`v1.7.1`)
- **Resolución de Colisión Visual:** Se erradicó la superposición gráfica entre el valor ingresado y el indicador `ATADOS` mediante la regla `.input-with-unit.unit-atados .huge-input` con `padding-right: 130px` y estilización del badge en pastilla ámbar de alto contraste (`#fef3c7`, borde `#fde68a`, texto `#b45309`).
- **Selector Rápido Táctil (1 a 5 Atados):** Botonera de pulsación directa `[1] [2] [3] [4] [5]` (`.atados-quick-selector` / `.btn-quick-atado`) integrada en el formulario del conductor. Facilita la operación en campo al registrar viajes de camión con un solo toque en pantalla táctil sin desplegar teclado virtual.
- **Sincronización Bidireccional Reactiva:** El valor seleccionado por botón o ingresado manualmente conmuta el estado visual `.active` de los botones. Placeholder simplificado a `0` para una lectura visual limpia.
- **Actualización de Caché PWA:** Bumping de versión a `v1.7.1` en `sw.js`, Service Worker y hashes de recursos para forzar la actualización transparente e inmediata en todos los dispositivos de conductores y administradores.

### 13. Filtro por Frecuencia de Itinerario Semanal en Cierre Diario y Cobertura (`v1.7.2`)
- **Problema Diagnosticado:**
  Al auditar una fecha de la semana (por ejemplo, Martes en Ruta 4), el sistema cargaba ciegamente todos los 13 puntos semanales del catálogo de la ruta, incluyendo puntos exclusivos de Miércoles (Cañaveral Buga Merino, Sevillana Guacarí, Caribe Buga) o Jueves (Cañaveral Zarzal, Alberto Millán). Al aparecer como '❌ PENDIENTE' ('No ha llegado a la Data'), inflaban artificialmente el denominador y deprimían la cobertura real del 38% (3/8) al 23% (3/13).
- **Causa Raíz Delimitada:**
  1. *Falta de filtro por frecuencia en el cierre:* `MATRIZ_PUNTOS_RUTAS` leía la columna `Frecuencia_Dias`, pero `generarCierreDiarioAdmin` sólo filtraba por ruta y estado activo, ignorando el campo `frecuencia`.
  2. *Desfase de zona horaria al instanciar fechas:* `new Date("YYYY-MM-DD")` en UTC produce las 00:00:00Z, que en Colombia (UTC-5) desfasa al día anterior (Lunes 19:00 en lugar de Martes). Corregido blindando la instanciación a `new Date(targetYear, targetMonth - 1, targetDay, 12, 0, 0)` a mediodía local.
  3. *Evaluación flexible de días y rangos (`puntoAplicaParaDia`):* Normalización diacrítica (insensible a tildes, mayúsculas y espacios), interpretando rangos continuos ('Lunes a Sábado', 'Lunes a Viernes'), expresiones cotidianas ('Diario', 'Todos los días'), separadores con barras/comas/guiones ('Lunes / Viernes', 'Miércoles / Sábado') o días únicos.
  4. *Conmutador Dinámico y Respeto a Visitas Reales:* Checkbox `#cierre-solo-dia` activo por defecto que filtra únicamente los puntos programados para el día auditado, pero **incluye automáticamente cualquier visita adicional o extra registrada en campo hoy** (con badge azul `⚡ Visita Adicional`) para que ningún kilo ni visita real quede excluida de la auditoría.
- **Etiquetado e Indicadores Reactivos:**
  - Píldora de día auditado `#cierre-dia-semana-pill` (ej. `📅 Día auditado: Martes`).
  - Título dinámico `#cierre-titulo-cobertura` (`Progreso de Cobertura (Martes)` vs `Progreso de Cobertura (Semanal)`).
  - Contador dinámico `#cierre-label-puntos` (`Puntos Programados (Martes): 3 / 8` vs `Puntos Asignados (Semanal): 3 / 13`).
  - Badge de itinerario en cada fila del checklist: `📅 Frecuencia: ...` o `⚡ Visita Adicional (Prog: ...)`.
  - Re-evaluación reactiva instantánea al cambiar el checkbox `#cierre-solo-dia` sin necesidad de volver a pulsar el botón.
- **Verificación Técnica de Cobertura:**
  - Ruta 4 en Martes: 8 puntos programados (5 diarios + 3 de martes). 3 cubiertos = 38% de cobertura (vs 23% anterior).
  - Puntos de Miércoles y Jueves correctamente excluidos del denominador y del checklist de pendientes del día martes.

### 14. Blindaje de Capacidad de Hoja y Corrección de Conciliador (`v1.7.3`)
- **Auto-Expansión Dinámica de Renglones en Google Sheets (`Code.gs`):**
  - Si un usuario elimina filas vacías sobrantes al final de `Recolecciones`, la cuadrícula de la hoja se ajusta exactamente al último registro.
  - Al ingresar nuevas recolecciones, `sheet.getRange(targetRow + 1, ...).setValues(...)` fallaría con excepción `INVALID_RANGE` si `filaFinalRequerida > maxFilasActuales`.
  - Se implementó detección proactiva de capacidad: si `filaFinalRequerida > maxFilasActuales`, Apps Script invoca automáticamente `sheet.insertRowsAfter(maxFilasActuales, Math.max(filasFaltantes, 200))` antes de persistir, garantizando que **jamás se rechace o pierda una recolección por falta de renglones en la hoja**.
- **Aclaración Operativa de Cuadrícula en Google Sheets:**
  - El botón inferior `Añade [ 1000 ] filas más al final` es un componente nativo de Google Sheets cuando una hoja agota sus filas disponibles.
  - Al pulsar "Añadir", Google Sheets simplemente agrega espacio en blanco al final de la cuadrícula. El backend de ProteinAgro busca siempre el último registro real en la Columna B (`Fecha_Hora`), por lo que **nunca saltará filas vacías** y seguirá escribiendo de forma 100% continua y secuencial.
- **Saneamiento y Control de Versiones de `CONCILIADOR.html`:**
  - Se corrigió el error de sintaxis en `fetchDataViaJSONP` (donde la URL `script.src = `https:` quedó accidentalmente truncada, provocando `Uncaught SyntaxError: Unexpected identifier 'https' (Línea 398)`).
  - Se integró el archivo [`CONCILIADOR.html`](./CONCILIADOR.html) en la raíz del repositorio Git para control de versiones y respaldo permanente.
- **Unificación Monolítica Anti-Conflicto en Apps Script (`Code.gs`):**
  - Se consolidaron todas las funciones del Conciliador (`getConciliadorWebAppUrl`, `configurarUrlWebApp`, `abrirConciliadorFlotante`, `abrirConciliacionDirectaFlotante`, `abrirDescargaPlantillaSheets`, `getDashboardDataRaw`, `homologarProveedor`) y los dos menús (`📊 Conciliador` y `🚀 ProteinAgro`) en un único `onOpen()` dentro de `Code.gs`. Esto erradica el conflicto donde múltiples archivos `.gs` sobreescribían el menú o `doGet`.
  - Se blindó la lógica de enrutamiento en `doGet(e)`: si un usuario visita la URL en el navegador sin parámetros, abre el Conciliador visual; y si la PWA solicita catálogos con cache-buster `?t=...` o ejecuta mutaciones, responde con el JSON correspondiente sin interferencias.

### 15. Novedad 'Cliente Cancela Servicio' y Validación de Estado Previo al Arribo (`v1.7.4`)
- **Regla de Negocio y Condición de Disparo:**
  - La causal `"Cliente Cancela Servicio"` sólo puede registrarse **antes de que el vehículo llegue al punto** (servicio asignado / en ruta de desplazamiento hacia el origen, sin arribo marcado ni inicio de pesaje).
- **Validación Bidireccional Anti-Inconsistencias (Cliente y Backend):**
  - *Frontend (`app.js`):* `verificarPesajePrevioHoy` evalúa la memoria local y el formulario activo. Si el punto ya tiene pesaje (> 0 Kg) o recolección registrada hoy, la selección de la causal o el intento de envío es bloqueado de inmediato alertando al conductor.
  - *Backend Webhook (`Code.gs`):* `guardarRecoleccionSheet` escanea cronológicamente la hoja `Recolecciones`. Si para la fecha evaluada ya existe un pesaje con carga para ese proveedor y punto, se rechaza la transacción con excepción: `"No se puede cancelar el servicio: El vehículo ya arribó o ya existe una recolección registrada para este punto hoy"`.
- **Flexibilidad de Evidencia en Ruta:**
  - Al ocurrir antes de llegar al establecimiento físico, la interfaz (`actualizarVistaEvidenciaSegunCausal`) conmuta el campo de fotografía para permitir adjuntar captura del mensaje/llamada del cliente o ingresar una nota explicativa detallada.
- **Segregación Contable y Liberación de Itinerario:**
  - La novedad se registra con `0 Kg`, `Precio = 0` y `Valor = 0`, asignando el estado `'Servicio Cancelado'`.
  - En el Cierre Diario y Cobertura, el punto computa en `visitadosNovedad` sumando a `totalCubiertos` con badge visual `🚫 CANCELADO`, liberando al conductor y vehículo de la parada sin sumar kilos ficticios a la planta.
- **Cero Regresiones Garantizado:**
  - Todas las demás causales habituales (`Establecimiento Cerrado`, `Sin Materia Prima Disponible (0 Kg)`, etc.) mantienen su flujo original intacto con captura fotográfica obligatoria del establecimiento en sitio.

### 16. Blindaje de Re-Sincronización con Verificación Dual (Webhook + GViz CSV) (`v1.7.4`)
- **Problema Diagnosticado:**
  Al pulsar el botón administrativo *"🔄 Re-sincronizar Sheets"*, el sistema alertaba: *"Se detectaron 199 registro(s) en la nube pendientes de ingresar a Google Sheets (de 200 auditados)"*, a pesar de que dichos registros ya se encontraban físicamente en la hoja `Recolecciones`.
- **Causa Raíz:**
  1. La consulta al Webhook (`action=getRecolecciones`) fallaba o devolvía HTML, dejando vacío el conjunto `existingIdsInSheets` (`size === 0`).
  2. Al estar vacío, el sistema evaluaba ciegamente `item.sync_sheets !== true`. Los 200 registros consultados de Firestore en la nube no poseen dicho atributo booleano (que solo se usa en `localStorage` del dispositivo local), provocando que 199 documentos históricos se marcaran erróneamente como "pendientes".
- **Solución Implementada:**
  1. *Verificación Dual en 2 Capas:* Si la Capa 1 (Webhook Apps Script) no devuelve IDs, se activa inmediatamente la Capa 2 consultando directamente Google Sheets GViz CSV en vivo (`tqx=out:csv&sheet=Recolecciones`).
  2. *Detección de IDs Existentes:* GViz extrae los más de 1.150 IDs únicos registrados en la hoja de cálculo.
  3. *Erradicación de Falsos Positivos:* Si un ID ya está en Google Sheets, se descarta de la lista de faltantes.
  4. *Prevención de Re-envíos Falsos:* Si ambas capas fallan (sin conexión), el sistema solo evalúa registros locales que estén explícitamente marcados como `Offline` o `sync_sheets: false`, y si todos están en orden, alerta que no es necesario re-sincronizar para proteger la hoja contra duplicados.

### 17. Sincronización Oficial de Conductores y Blindaje Anti-Sobreescritura (`v1.7.5`)
- **Problema Diagnosticado:**
  En la aplicación móvil / TWA, los nombres de los conductores no coincidían con la pestaña `Conductores` de Google Sheets: aparecían "Carolina" y "Daniela" en lugar de sus nombres oficiales completos "Carolina Becerra" y "Daniela Marquez", y el PIN asignado a Daniela en la app no admitía el acceso con su contraseña oficial `3016`.
- **Causa Raíz:**
  1. *Truncamiento en Configuración Predeterminada:* `DEFAULT_CONDUCTORES` y `DEFAULT_CONDUCTORES_AUTH` en `app.js` y `Code.gs` contenían los nombres truncados `"Carolina"` y `"Daniela"`, y a Daniela se le asignaba la clave dummy `'1234'`.
  2. *Sobreescritura Destructiva en Flujo de Inicio (`cargarCatalogosDinamicos`):* `sincronizarCredencialesDesdeGviz()` leía en vivo los 8 conductores con nombres completos desde Google Sheets vía GViz CSV y los renderizaba. Sin embargo, inmediatamente después, `cargarCatalogosDinamicos()` intentaba consultar el Webhook Apps Script (`GOOGLE_SHEETS_WEBHOOK_URL`). Al retornar HTML (`CONCILIADOR`) en peticiones GET, la función caía en el bloque de fallback y ejecutaba ciegamente `renderDynamicDrivers(DEFAULT_CONDUCTORES)`, sobreescribiendo los 8 conductores recién leídos con los nombres truncados heredados.
  3. *Eliminación Innecesaria de Caché Offline:* La línea `localStorage.removeItem('proteinagro_conductores_cache')` purgaba la memoria local en cada inicio de la app, degradando la capacidad offline.
  4. *Modal de Edición Administrativa:* `#edit-conductor` leía directamente `DEFAULT_CONDUCTORES` en lugar de la lista en memoria o sincronizada.
- **Solución Implementada:**
  1. *Alineación de Catálogo y Credenciales:* `DEFAULT_CONDUCTORES` actualizado a los 8 conductores oficiales de la hoja (`Ricardo Sepulveda`, `Hernando Prado`, `Emer Rodriguez`, `Jairo Peña`, `Carolina Becerra`, `Luz Elena Lopez`, `Francisco Larrahondo`, `Daniela Marquez`). `DEFAULT_CONDUCTORES_AUTH` mapea sus claves exactas (`1649`, `8063`, `6860`, `5301`, `1306`, `6700`, `1234`, `3016`) preservando alias para retrocompatibilidad total.
  2. *Blindaje Anti-Sobreescritura:* En el fallback de `cargarCatalogosDinamicos()`, se prioriza la lista sincronizada en caché (`proteinagro_conductores_cache`) y `DEFAULT_CONDUCTORES` homologado, impidiendo que los selectores de conductores se degraden.
  3. *Migración Proactiva de Caché Local:* Al cargar el DOM, si el almacenamiento local aún conserva `"Carolina"` o `"Daniela"`, se mapean de inmediato a `"Carolina Becerra"` y `"Daniela Marquez"` sin latencia, y las claves dummy `'1234'` se actualizan automáticamente al PIN oficial `3016`.
  4. *Sincronización en Edición Administrativa:* `#edit-conductor` lee la fuente oficial sincronizada.
  5. *Bumping Global a `v1.7.5` y Limpieza:* Parámetros de caché actualizados en `index.html`, `app.js` y `sw.js` para forzar la recarga transparente en todos los dispositivos móviles y navegadores.

### 18. Desacoplamiento de Proveedores con Agrupación Optgroup y Catálogo Maestro (`v1.7.6`)
- **Problema Operativo Resuelto:**
  - En la aplicación móvil / TWA, al seleccionar una ruta el menú desplegable de proveedores se restringía exclusivamente a los puntos de esa ruta específica. Si un conductor realizaba un servicio imprevisto o adicional en un punto fuera de su itinerario, el formulario le impedía registrarlo o lo forzaba a seleccionar `"OTRO"`.
- **Solución de Experiencia de Usuario (Agrupación `<optgroup>`):**
  - El selector de proveedores `#proveedor` ahora organiza dinámicamente las opciones en dos grupos jerárquicos:
    1. `📍 EN TU RUTA PROGRAMADA (N)`: Marcados con estrella (`⭐`), aparecen en primer lugar para facilitar el registro de las paradas planificadas del día.
    2. `🏬 OTROS PROVEEDORES DEL CATÁLOGO (N)`: Lista completa de todos los demás proveedores del sistema, permitiendo registrar cualquier parada adicional con un solo toque y sin cambiar de pantalla.
- **Backend y Catálogo Maestro Desacoplado (`Code.gs`):**
  - Implementación de `obtenerCatalogoProveedoresCompleto(ss)` y endpoint `action=getCatalogoProveedores` que consolida en tiempo real los proveedores desde `Puntos_Rutas`, `Tarifas` y el histórico de `Recolecciones`, garantizando que ningún proveedor activo quede excluido.
- **Soporte Offline y Conciliador:**
  - Soporte integrado en `CONCILIADOR.html` mediante `recolecciones_cache.js` para acelerar las auditorías masivas sin saturar las cuotas de red.

### 19. Separación Operativa y Auditoría Retrocompatible de Sub-Rutas Hermanas: Ruta 2 Norte vs. Sur (`v1.7.7`)
- **Problema Diagnosticado (Incidente Martes 20/10/2026):**
  - El conductor **Emer Rodríguez** ejecutó la **Ruta 2 Sur** recolectando **1.675,20 Kg** en **24 transacciones** (12 de 17 puntos visitados, 70,6% de cobertura real).
  - Sin embargo, en el selector `<select id="ruta">` del conductor solo aparecía una opción de Ruta 2 (`"RUTA 2: Cali (Norte / Sur / Oriente juanchito)"`), porque `sincronizarCatalogosDesdeGviz` deduplicaba por número de ruta (`seenRutaNums.has("2")`) y descartaba silenciosamente la segunda fila (`"RUTA 2: Cali Sur / Oriente/ Juanchito)"`).
  - Al guardarse las 24 recolecciones bajo la etiqueta del Norte, el Cierre Diario para `"Ruta 2: Cali Sur / Oriente/ Juanchito)"` reportaba falsamente **0 recolecciones y 0% de cobertura (17 puntos en rojo)**.
- **Solución Quirúrgica 100% Retrocompatible (Sin Alterar Datos en Sheets/Firestore):**
  1. *Deduplicación por Clave Completa (`seenRutaKeys`):* En `sincronizarCatalogosDesdeGviz()`, se reemplazó `seenRutaNums` por `normalizarClaveRuta(rName)`, permitiendo que coexistan todas las sub-rutas activas con el mismo número (**9 rutas activas** en total, incluyendo Ruta 2 Norte y Ruta 2 Sur).
  2. *Identificación Visual de Día en Selector (`obtenerEtiquetaRutaVisible`):* `renderDynamicRoutes()` conserva `option.value` idéntico al valor oficial de la hoja, pero añade en `option.textContent` el sufijo de programación (`·  📅 Viernes` para Ruta 2 Norte y `·  📅 Martes` para Ruta 2 Sur).
  3. *Segregación de Proveedores y Puntos por Sub-Ruta (`rutasCoinciden`, `getSubRuta`, `getNumeroRuta`):*
     - Al elegir Ruta 2 Sur, el grupo `📍 EN TU RUTA PROGRAMADA` lista únicamente los 10 proveedores del Sur (y al elegir Norte, los 10 del Norte).
     - `getPuntosParaProveedor` prioriza en primer lugar las sucursales de la sub-ruta elegida y muestra a continuación las de la sub-ruta hermana sin duplicados.
  4. *Atribución Inteligente en Cierre Diario (`registroPerteneceARutaCierre` en las 4 Capas):*
     - Cuando una ruta tiene sub-rutas hermanas (Ruta 2 Norte/Sur) y el registro histórico viene con la etiqueta ambigua `"RUTA 2: Cali (Norte / Sur / Oriente juanchito)"`, el motor de Cierre Diario atribuye el registro a `NORTE` o `SUR` según el catálogo `MATRIZ_PUNTOS_RUTAS` del par `(proveedor, sucursal)` y, para puntos compartidos (*Ciudad del Campo*), desempata por la frecuencia del día auditado (`Martes` ➔ Sur, `Viernes` ➔ Norte).
     - Incluye homologación canónica tolerante para digitaciones manuales (`Megan Capital` ➔ `Migan Capital`, `Lantaña De Morichal` ➔ `La Montaña Morichal`, `Ciudadela Delrio` ➔ `Ciudadela del Río`).
  5. *Resultado Verificado en Vivo (20/10/2026):* Ruta 2 Sur audita **24 transacciones (1.675,20 Kg)** de Emer Rodríguez con **12 / 17 puntos cubiertos (71%)**, mientras Ruta 2 Norte aisla las **2 transacciones (228,40 Kg)** de Carolina Becerra en `La Montaña Av. 6A`, sin alterar ni una sola celda de Google Sheets.

---

### 20. Saneamiento de Emojis y Sufijos en Selectores Móviles PWA / TWA (`v1.7.8`)
- **Problema Diagnosticado:**
  - En la versión `v1.7.6`, para guiar visualmente al conductor sobre sus paradas asignadas, se introdujo el agrupamiento `<optgroup label="📍 EN TU RUTA PROGRAMADA">` donde cada `<option>` mostraba una estrella decorativa (`opt.textContent = "⭐ " + prov`).
  - Al persistir las recolecciones (`btnGuardarRecoleccion`) o las novedades (`formNovedad`), el código obtenía el nombre del proveedor leyendo accidentalmente `proveedorSel.options[proveedorSel.selectedIndex].text` en vez de su valor unívoco `proveedorSel.value`.
  - Esta lectura causó que el carácter emoji `"⭐ "` se guardara directamente en Firebase Firestore y Google Sheets dentro del campo `proveedor` (ej. `"⭐ Bodega Santa Elena"`), apareciendo con estrella en la tabla de *Recolecciones en Vivo* y en los comprobantes.
  - De forma idéntica, la selección de ruta (`rutaSel`) leía el `.text` en lugar de `.value`, arriesgando capturar el sufijo informativo de frecuencia `" · 📅 [Día]"` introducido en `v1.7.7`.
- **Solución Quirúrgica y Preservación Total de la Experiencia Móvil TWA:**
  1. *Preservación Visual para Conductores:* La experiencia táctil en campo no sufre ninguna merma: el selector de proveedores sigue destacando con `⭐` las paradas de la ruta programada en el `<optgroup>`.
  2. *Lectura Estricta por `.value` al Guardar:*
     - En `recoleccion-form` (`btnGuardarRecoleccion`): Se corrigió a `rutaName = rutaSel.value;` y `proveedorName = homologarNombreProveedor(proveedorSel.value);`.
     - En `initNovedadesModal` (previsualización y guardado de novedades en dos etapas): Se corrigió a `rutaName = rutaSel.value;` y `provName = homologarNombreProveedor(provSel.value);`.
  3. *Sanitización Preventiva en `homologarNombreProveedor`*:
     - Se añadió la regla regular `let s = String(texto || '').replace(/^[⭐\u2B50\u2605\u2728*•\s]+/, '').trim();` antes de cualquier búsqueda canónica o formateo Nombre Propio.
     - Neutraliza de raíz cualquier emoji de estrella (`⭐`, `✨`, `★`), asterisco o viñeta que pueda filtrarse accidentalmente desde cualquier fuente.
  4. *Limpieza Retroactiva en Tabla en Vivo (`renderRecordsInTable`)*:
     - Se envolvió la visualización de la celda de proveedor con `data.proveedor ? homologarNombreProveedor(data.proveedor) : 'N/A'`.
     - Con esto, los registros históricos que ya se habían guardado con estrella en la base de datos se limpian dinámicamente al renderizarse, mostrándose impecablemente como `"Bodega Santa Elena"`.
  5. *Bumping Global a `v1.7.8`*:
     - `sw.js`: `CACHE_NAME = 'proteinagro-v1.7.8'` y console log correspondiente.
     - `index.html`: Parámetros `?v=1.7.8` en CSS/JS y badges interactivos `🔄 v1.7.8`.
     - `app.js`: Referencias internas de registro de Service Worker y funciones de recarga forzada (`forzarActualizacionApp`) migradas de `1.7.5` a `1.7.8`.

---

### 21. Aislamiento y Desacoplamiento Definitivo entre TWA y Conciliador (`v1.7.9`)
- **Problema Diagnosticado:**
  - Existía interferencia cruzada entre el proyecto móvil de conductores (`PROTEINAGRO` / TWA) y el proyecto administrativo `CONCILIADOR`:
    1. *Colisión de Service Worker y Origen:* Al desplegarse bajo el mismo host en Vercel o puerto local, `sw.js` (con `Scope: '/'`) interceptaba `CONCILIADOR.html`, lo metía en la caché de la TWA y enviaba mensajes `RELOAD_PAGE` a todas las pestañas abiertas cuando la TWA cambiaba de versión.
    2. *Archivos Espejo Desfasados en Disco:* Existía una copia antigua de `CONCILIADOR.html` (393 KB) y `recolecciones_cache.js` en la raíz de `PROTEINAGRO`, compitiendo con la versión evolucionada de `G:\Mi unidad\Antigravity\CONCILIADOR\CONCILIADOR.html` (464 KB).
    3. *Acoplamiento en Vercel:* Cada commit de la TWA publicaba en producción la copia desactualizada de `CONCILIADOR.html`.
- **Solución Quirúrgica de Aislamiento en 4 Capas:**
  1. *Blindaje en `sw.js` (`proteinagro-v1.7.9`):*
     - Exclusión explícita en el listener `fetch` para ignorar cualquier ruta o parámetro con `conciliador`, `recolecciones_cache` o `view=conciliador`.
     - Filtro en el listener `activate` (`!client.url.toLowerCase().includes('conciliador')`) para jamás enviar recargas forzadas (`RELOAD_PAGE`) a pestañas del Conciliador.
  2. *Desvinculación de Archivos Espejo:* Retiro de las copias huérfanas de `CONCILIADOR.html` y `recolecciones_cache.js` de la raíz de `PROTEINAGRO` (resguardadas en backup), dejando a `G:\Mi unidad\Antigravity\CONCILIADOR` como única fuente de verdad del Conciliador.
  3. *Reglas en `.vercelignore`:* Exclusión de `CONCILIADOR*`, `recolecciones_cache.js`, `*.zip`, `*.py`, `*.gs` y carpetas de backup del despliegue de la TWA en Vercel.
  4. *Separación de Puertos Locales (`.vscode/settings.json`):* Puerto `5500` asignado a `PROTEINAGRO` (TWA) y Puerto `5501` asignado a `CONCILIADOR`, aislando al 100% el `localStorage`, `IndexedDB` y Service Workers en el navegador.

---

### 22. Desacoplamiento Visual y Sanitización de Emojis en Persistencia (`v1.8.0`)
- **Problema Diagnosticado:**
  - En la aplicación móvil TWA, las paradas asignadas de la ruta programada se visualizaban con una estrella amarilla (`⭐`) en el menú desplegable.
  - Al registrar o sincronizar la transacción, si el navegador o WebView tomaba el texto del elemento seleccionado, la estrella (`⭐`) viajaba en el payload y se persistía en Google Sheets y Firebase, alterando la base contable.
- **Solución Arquitectónica en Tres Capas (Triple Escudo):**
  1. *Capa de Presentación Desacoplada (Frontend TWA - `app.js`):*
     - En `populardropdownProveedoresPorRuta`: el atributo `opt.value` se asigna exclusivamente con el nombre limpio en texto plano (`opt.value = provLimpio`), mientras que la estrella queda aislada como adorno puramente visual en la interfaz (`opt.textContent = '⭐ ' + provLimpio`).
  2. *Capa de Sanitización en Captura y Payload (`app.js`):*
     - Función `removerEmojisDecorativos(str)` que elimina de forma infalible caracteres `⭐`, `⭐`, `️` (selectores de variación), `✨`, viñetas y espacios residuales.
     - Aplicada en los handlers de formulario (`btnGuardarRecoleccion`, `formNovedad`) y como salvaguarda preventiva en `enviarAGoogleSheets(data)`.
  3. *Capa de Blindaje en Servidor (`Code.gs`):*
     - Inyección de `removerEmojisDecorativos` en `guardarRecoleccionSheet` y `homologarProveedor`. Aunque un cliente envíe una estrella decorativa, el servidor de Google Apps Script la purga antes de insertar la fila en la hoja `Recolecciones`.
     - Sincronizado en `PROTEINAGRO/Code.gs` y `CONCILIADOR/Codigo_Integrado_App_Y_Conciliador.gs`.

---

### 23. Captura y Conciliación de Facturas Físicas en Sitio para Caribe (`v1.8.1`)
- **Problema Resuelto:**
  - En clientes multisucursal como **Caribe Supermercados**, el libro auxiliar contable sólo registra la razón social y el número de factura física sin detallar la sucursal, mientras que la plataforma operativa registraba la sucursal y los kilos sin el número de factura, obligando a cruzar cada soporte manualmente.
- **Solución E2E Implementada:**
  1. *Exclusividad y Activación Inteligente (`esProveedorCaribe`):*
     - La tarjeta `#factura-caribe-container` se despliega y exige campos obligatorios **exclusivamente** cuando el proveedor seleccionado es **Caribe Supermercados** (Rutas 3 y 4) o **Caribe** (Ruta 1 Cavasa). Para el resto de proveedores permanece 100% oculta.
  2. *Alerta Informativa de Discrepancia en Tiempo Real:*
     - Calcula el importe esperado (`Peso × Tarifa Referencia Caribe`) y lo compara contra el `valor_factura` digitado. Si existe una diferencia mayor a `$500 COP`, muestra un banner informativo con el desglose exacto sin bloquear el envío.
  3. *Soporte Fotográfico Comprimido y Offline-First:*
     - Compresión automática en Canvas (`max-width: 1200px`, JPEG `0.72` < 180 KB), subida a Firebase Storage (`facturas/${recordId}.jpg`) y respaldo Base64 offline en `localStorage` para sincronización diferida.
  4. *Esquema Seguro en Google Sheets (`Columnas O, P y Q`):*
     - Escritura separada en dos bloques: `A:L` (Cols 1-12) y `O:Q` (Cols 15-17: `Numero_Factura`, `Valor_Factura`, `Foto_Factura`), dejando **100% intactas las columnas `M` (`ID_Clave`) y `N` (`Alerta`)**.
  5. *Integración en Reportes y Conciliador:*
     - Visualización de badge de factura y enlace a foto en tabla administrativa, comprobante digital, WhatsApp, exportación CSV y matriz Excel de `CONCILIADOR.html` para cruce directo (`BUSCARV` / `XLOOKUP`) contra el libro auxiliar contable.

---

---

### 24. Motor Universal de Conciliación por Lotes sin Fecha Calendario (`v1.8.2`)
- **Problema Resuelto:**
  - Boletines de liquidación por períodos/lotes (ej. `CARNES Y DERIVADOS DE OCCIDENTE S.A.` / `PROTEINAGRO_SEPT_2026.xlsx`) traen el nombre del proveedor desplazado en columnas superiores (`C2`), etiquetas de período en lugar de fechas (`AGOSTO PDTE`, `SEPTIEMBRE` y celdas en blanco), columnas simultáneas de unidades (`PIELES`) y peso (`PIELES KILOS`), y bloques de pie de factura (`CANTIDAD / PRECIO / FACTURAR / TOTAL FACTURA`).
- **Solución Implementada en `CONCILIADOR.html` (`v1.8.2 · Lotes`):**
  1. *Autodetección Expandida (12 filas × 20 columnas):* Identifica `CARNES Y DERIVADOS` -> `Sevillana Carnes y Derivados de Occ.` (Cavasa) y excluye `"PROTEINAGRO"` como falso nombre de proveedor en el fallback por nombre de archivo.
  2. *Desambiguación Unidades vs. Kilos y Pie de Factura:* Descarta automáticamente la columna `PIELES` (unidades) cuando coexiste con `PIELES KILOS`, ignora `RECIBO`, y bloquea filas de resumen (`CANTIDAD`, `FACTURAR`, `TOTAL FACTURA`) para evitar lecturas espurias.
  3. *Motor Forense `PASADA 0` en 3 Fases (`0A`, `0B`, `0C`):*
     - **0A (Individual Exacto):** Cruza ítems de lotes sin día contra recolecciones individuales del período por peso y compatibilidad de materia (`SEBO` / `GORDANA` / `SEBO EN RAMA`, `HUESO RES` / `HUESO BLANCO`).
     - **0B (Suma de 2 Viajes Consecutivos):** Detecta lotes acumulados en dos recolecciones consecutivas (ej. `01/09 + 02/09`).
     - **0C (Desviación de Báscula / Canastillas y Mes Previo):** Empareja desviaciones cercanas (`≤ 10%` ó `≤ 15 Kg`) incluyendo lotes pendientes del mes anterior (`AGOSTO PDTE`) sin contaminar los sobrantes del mes auditado.

### 25. Procesamiento y Conciliación Nativa de Facturas Electrónicas PDF (`v1.8.3`)
- **Problema Resuelto:**
  - Los proveedores emiten Facturas Electrónicas de Venta (DIAN / Comerssia / PDF) que agrupan los despachos de la quincena o mes (ej. `AGROPECUARIA LA SEVILLANA SAS`, Factura `FE1P 64048`).
  - La fecha en el encabezado es la fecha de emisión del documento (`15/09/2026`), mientras que las líneas de producto corresponden a entregas físicas previas (ej. 80.00 Kg el 10/09 y 92.10 Kg el 03/09).
  - La materia prima viene rotulada con códigos y sufijos técnicos (ej. `3000220000030 DESPERDICIO DE POLLO***PRESKILO - KILO`).
- **Solución Implementada en `CONCILIADOR.html` (`v1.8.3 · PDF & Facturación`):**
  1. *Lector Nativo PDF.js:* Dropzone acepta archivos `.pdf` además de `.xlsx` y `.xls`, procesando tablas y texto vectorizado en cliente sin depender de servidores externos.
  2. *Extracción Automatizada de Metadatos:*
     - Emisor / Proveedor: `AGROPECUARIA LA SEVILLANA SAS` -> `Sevillana`.
     - Punto / Sucursal: `PALMIRA CAÑAVERAL` (asociado automáticamente a la sede de Palmira y conductor Ricardo Gil).
     - Factura: `FE1P 64048`.
     - Fecha de Emisión: `15/09/2026`.
     - Materia Prima: `DESPERDICIO` (homologado desde `DESPERDICIO DE POLLO***PRESKILO - KILO` con limpieza numérica de códigos).
  3. *Conciliación Forense por Línea de Factura:*
     - Los ítems de la factura electrónica se concilian de forma atómica en el período contra las recolecciones físicas en plataforma por peso y materia.
     - Ítem 1 (80.00 Kg, $9.600) ↔ Recolección del 10/09/2026 en Sevillana Palmira / Villagorgona (80 Kg).
     - Ítem 2 (92.10 Kg, $11.052) ↔ Recolección del 03/09/2026 en Ricardo Gil (92.1 Kg).
     - Resultado: **172.10 Kg (100% Conciliado Exacto, $20.652 COP, 0 Desviaciones, 0 Pendientes)**.

---

### 26. Optimización de Memoria de Equivalencias y Eliminación de Alertas Bloqueantes en Conciliador (1.8.4)
- **Problema Diagnosticado:**
  - Al abrir el panel *📁 Equivalencias Proveedor*, la interfaz mostraba un botón inferior rotulado 💾 Guardar en Memoria correspondiente al formulario de adición manual de una regla individual.
  - Los usuarios pulsaban este botón asumiendo que guardaría todas las equivalencias detectadas o visualizadas en la tabla del panel.
  - Al no haber escrito nada en la caja #inputNuevoRawProd, el sistema arrojaba un cuadro modal nativo del navegador lert('Escribe el nombre del producto tal como aparece en el Excel del proveedor.').
  - En el contexto de Google Sheets (*Google Apps Script iframe / script.googleusercontent.com*), este lert() bloqueaba la interfaz, mostraba un prefijo hostil del dominio sandboxed y generaba confusión operativa.
  - Además, los nombres de archivo como PROTEINAGRO_SEPT_2026_(5).xlsx no filtraban correctamente las palabras del mes abreviado (SEPT), dejando filtros sintéticos como SEPT ( que bloqueaban las recolecciones en Sheets.
- **Solución Implementada en CONCILIADOR.html (1.8.4):**
  1. *Desambiguación Visual e Inclusión de Botón Masivo:*
     - Se añadió un botón principal y prominente en la cabecera del panel: 💾 Guardar Todo en Memoria (guardarTodasLasEquivalenciasEnMemoria()).
     - El botón del formulario inferior se renombró a ➕ Guardar Regla Manual para distinguir claramente la adición de una regla puntual frente al guardado global.
  2. *Guardado Inteligente sin Bloqueos ni Alertas:*
     - Si el usuario pulsa el botón manual sin haber escrito un producto, el sistema evalúa si la tabla de equivalencias ya contiene registros analizados o detectados (ultimoAnalisisMapeo). De ser así, ejecuta de forma transparente guardarTodasLasEquivalenciasEnMemoria(), satisfaciendo la intención del usuario sin errores.
     - Si la tabla está vacía y el campo de texto está en blanco, se reemplazó el lert() bloqueante por una notificación suave en barra de estado (updateStatus('⚠️ Escribe el nombre del producto...', 'error')) y un resaltado visual temporal con borde rojo en la caja de texto.
  3. *Atributo data-raw-prod y Botón Rápido de Edición (✏️):*
     - Cada selector en la tabla incluye data-raw-prod para lectura instantánea y atómica al guardar.
     - Se agregó un icono ✏️ junto al nombre de cada materia en la tabla para cargarlo en la barra manual inferior con un solo clic.
  4. *Refinamiento de Expresión Regular para Detección Automática de Archivos:*
     - Se ajustó el filtro de limpieza de nombres de archivo en utodetectarProveedorYPeriodo con límites de palabra \b y soporte completo para abreviaturas mensuales (\bSEPT\b, \bOCT\b, etc.) y sufijos de descarga (\d+), previniendo filtros espurios.

---

### 27. Normalización Estricta de Fechas en Facturas y Cruce Universal por Kilos Exactos (1.8.5)
- **Problema Diagnosticado:**
  - Al conciliar facturas electrónicas de proveedores (ej. AGROPECUARIA LA SEVILLANA SAS, Factura FV3C 34049), los ítems no conciliados o pendientes aparecían en la columna FECHA rotulados como Factura FV3C 34049 (Ítem 1), Factura FV3C 34049 (Ítem 2), etc., desarticulando la estructura contable de la matriz.
  - Además, la materia prima DESPERDICIO DE RES de la factura no se homologaba al producto oficial DESPERDICIO, dividiendo la matriz en dos columnas separadas e impidiendo el cruce con las recolecciones físicas de campo.
  - Como consecuencia, entregas físicas exactas registradas en plataforma (ej. 14/09: 204.8 Kg y 18/09: 329.9 Kg de Desperdicio; 14/09: 89 Kg y 38.4 Kg; 18/09: 169.3 Kg y 38.7 Kg de Hueso) no hacían match en el motor Smart Match / PASADA 0.
- **Solución Implementada en CONCILIADOR.html (1.8.5):**
  1. *Normalización Estricta de la Columna FECHA:*
     - La columna FECHA almacena siempre fechas válidas en formato DD/MM/YYYY (dInfo.fechaStr, ej. 30/09/2026). Se eliminó la sobreescritura con el texto de la factura.
     - Los metadatos de auditoría (
umItemFactura, acturaDoc, 
awEtiqueta) se conservan en propiedades internas y se muestran en la columna de observaciones o diagnóstico del día.
     - Al conciliar exitosamente en PASADA 0 (Fase 0A/0C), el ítem adopta la fecha real de la recolección física (
i.fecha), consolidándose directamente en la fila de ese día.
  2. *Homologación Universal de Subproductos Cárnicos:*
     - Inclusión en MAPA_PRODUCTOS_CLIENTE y ALIAS_PRODUCTOS_UNIVERSAL de: DESPERDICIO DE RES, DESPERDICIOS DE RES, DESPERDICIO RES, DESPERDICIOS RES -> DESPERDICIO.
     - Inclusión de HUESO DE RES, HUESO RES -> HUESO BLANCO; SEBO DE RES, SEBO RES -> SEBO EN RAMA; HUESO PORCINO -> HUESO DE CERDO.
     - Regla regex de respaldo en homologarMateriaCliente y homologarProductoUniversal.
  3. *Ampliación de Compatibilidad en PASADA 0 (PROD_COMPAT_LOTE):*
     - Compatibilidad bidireccional entre DESPERDICIO y DESPERDICIO DE RES.
     - Compatibilidad entre HUESO BLANCO y HUESO DE CERDO / HUESO PROMOCION cuando el peso coincide exactamente.
  4. *Flexibilización de Punto/Sucursal:*
     - Si el campo ALMACÉN / DIRECCIÓN del PDF contiene una dirección física o postal y no una sede conocida, no se restringe iltroPunto, permitiendo el cotejo contra todas las sedes del proveedor en el período.

---

### 28. Sincronización Automática en Vivo Apps Script ↔ GitHub y Desacoplamiento de Rutas Excluidas (v1.8.6)
- **Diagnóstico y Causa Raíz:**
  - Al abrir el Conciliador desde el menú de Google Sheets (*⚡ Conciliador > Abrir aquí en Sheets (Ventana Flotante)*), el sistema ejecutaba una copia estática y desactualizada de `CONCILIADOR.html` almacenada en el editor de Apps Script.
  - Esto provocaba que en Google Sheets aún se manifestaran los fallos ya corregidos en local:
    1. Filtro espurio `Auto: PROTEINAGRO SEPT (` con 0 Kg y 0 registros al cargar `PROTEINAGRO SEPT (5).xlsx`.
    2. Alerta emergente bloqueante `alert('Escribe el nombre del producto tal como aparece en el Excel del proveedor.')` de `script.googleusercontent.com` al hacer clic en "Guardar en Memoria".
    3. Filas rotuladas con `Factura FV3C 34049 (Ítem X)` en la columna `FECHA` de la matriz y el archivo Excel exportado.
- **Solución Implementada:**
  1. *Carga Dinámica en Vivo desde GitHub (`Code.gs`):*
     - `getConciliadorHtmlOutput()` ahora consulta en tiempo real `https://raw.githubusercontent.com/Tecnologia100/proteinagro-app/main/CONCILIADOR.html` con parámetro anti-caché `?_ts=...`.
     - Si GitHub responde exitosamente (200 OK), Apps Script renderiza directamente el HTML actualizado en vivo vía `HtmlService.createHtmlOutput(htmlText)`.
     - Si no hay red o falla GitHub, recurre transparentemente al archivo local interno `CONCILIADOR` como respaldo seguro.
     - Aplica tanto para la ventana flotante en Sheets (`abrirConciliadorFlotante`, `abrirConciliacionDirectaFlotante`) como para el Web App oficial (`doGet`).
     - **Beneficio Operativo:** El usuario nunca más tendrá que copiar y pegar 500 KB de HTML en Apps Script; cualquier commit en `main` se refleja inmediatamente en Google Sheets.
  2. *Normalización Blindada de `FECHA` y Propagación de Fechas en `CONCILIADOR.html`:*
     - En todos los bloques de emparejamiento (`exactos`, `desviaciones`, `faltantes`), se propagan explícitamente `mes: item.mes, anio: item.anio`.
     - En `obtenerEstructuraMatrizConciliacion`, si la fecha contiene etiquetas como `Factura` o `Lote`, se formatea forzosamente a una fecha válida `DD/MM/YYYY` (usando día, mes y año del registro o mes de auditoría), trasladando los metadatos de factura y número de ítem a las observaciones del día.
  3. *Regla de Exclusión Estricta de Rutas:*
     - Queda estrictamente prohibido modificar, sincronizar o interactuar con `G:\Mi unidad\Antigravity\CONCILIADOR\CONCILIADOR.html`.
     - La única ruta canónica de desarrollo es `G:\Mi unidad\Antigravity\PROTEINAGRO\CONCILIADOR.html` y su réplica de producción `G:\Mi unidad\PROTEINAGRO\CONCILIADOR.html`.

---

### 29. Extracción y Conciliación Vectorial de Facturas Electrónicas PDF Multi-Página (v1.8.7)
- **Diagnóstico y Causa Raíz:**
  - Al cargar facturas electrónicas en formato PDF con 2 o más páginas (ej. Facturas de Sevillana, Carnes y Derivados o DIAN con decenas de renglones), el conciliador solo extraía los ítems de la Página 1, omitiendo la totalidad de las páginas siguientes.
  - La causa raíz residía en una instrucción `break;` prematura al término del primer bloque de tabla en `procesarArchivoPDF(file)`, la cual abortaba el bucle exterior tras leer la primera página.
  - Además, un paso fijo `j += 9` provocaba desalineaciones de columnas al procesar descripciones de productos con múltiples palabras o espacios fragmentados por PDF.js.
  - En documentos con tablas continuas sin repetición de encabezado `ÍTEM` en la página 2, el sistema no detectaba la continuación de los ítems subsecuentes.
- **Solución Implementada en `CONCILIADOR.html` (v1.8.7):**
  1. *Arquitectura de Extracción Estructurada por Páginas (`pagesData`):*
     - Cada página se extrae de manera estructurada conservando su contexto espacial, sus líneas ordenadas en el eje Y descendente y X ascendente, y su flujo de texto delimitado por saltos de línea `\n`.
  2. *Aislamiento y Blindaje de Metadatos:*
     - Número de factura, fecha de emisión, emisor y sucursal se obtienen evaluando la Página 1 (`primeraPaginaText`), impidiendo que autorizaciones DIAN o textos del receptor (`PROTEINAGRO S.A.S.`) contaminen la identidad del proveedor.
  3. *Motor Híbrido Multi-Página con Rastreo Secuencial de Ítems:*
     - Mantiene un contador continuo de ítems esperados (`expectedItemNum`: 1, 2, 3...) entre páginas.
     - Si la página siguiente repite el encabezado `ÍTEM`, se detecta y sincroniza la tabla.
     - Si la página siguiente no repite el encabezado, detecta la continuación secuencial de números de ítem y extrae los renglones sin interrupción.
     - Extracción flexible de valores numéricos desde el final de la fila (`totVal`, `unitVal`, `cant`), tolerando descripciones extensas sin depender de un stride fijo de 9 tokens.
     - Detección de pies de página (`SUBTOTAL`, `TOTAL`, `PÁGINA`, `CUFE`) para cerrar la tabla de la página sin abortar el escaneo global.
     - Fallback secundario por stream de tokens sin `break;` que consolida todos los bloques de ítems encontrados.
  4. *Garantía de Normalización de Fechas:*
     - La columna `FECHA` almacena siempre fechas válidas `DD/MM/YYYY`, evitando que etiquetas de lote o factura se inserten como fecha en las matrices de liquidación o en las actas de exportación Excel.

---

### 30. Persistencia de Facturas Físicas en Sitio (Caribe) y Desplazamiento Seguro de Columnas en Google Sheets (v1.8.8)
- **Diagnóstico y Requerimiento Operativo:**
  - Para el proveedor **Caribe**, la PWA captura obligatoriamente tres datos clave del comprobante físico entregado en sitio: **Número de Factura**, **Valor Total de la Factura** y la **Foto del Comprobante**.
  - En la base oficial de Google Sheets (Recolecciones), estos datos deben quedar registrados a partir de la columna O:
    - Columna O (15): Numero_Factura
    - Columna P (16): Valor_Factura
    - Columna Q (17): Foto_Factura (URL descargable de Firebase Storage)
  - Sin embargo, a partir de la antigua columna P (columnas P a U) se encontraban ubicados el bloque de métricas KPI y la tabla de auditoría de registros duplicados (REGISTROS DUPLICADOS, KILOGRAMOS DUPLICADOS, IMPACTO ECONÓMICO y DETALLE DE RECOLECCIONES DUPLICADAS). Escribir directamente en P y Q habría sobreescrito y destruido dicha información relevante.
- **Solución Técnica Implementada:**
  1. *Desplazamiento Atómico y Seguro de Columnas (garantizarEstructuraColumnasFactura en Code.gs):*
     - El script evalúa proactivamente la cabecera de la columna P (16). Si detecta etiquetas de duplicados o texto ajeno a Valor_Factura, invoca sheet.insertColumnsAfter(15, 2).
     - Esto inserta 2 columnas nuevas vacías inmediatamente después de la columna O, corriendo automáticamente todo el bloque de duplicados 2 columnas hacia la derecha (de P:U hacia R:W).
     - Google Sheets ajusta de manera nativa e inmediata las fórmulas internas del bloque de duplicados sin romper referencias ni perder datos.
  2. *Creación e Inicialización de Encabezados O1:Q1:*
     - Columna O (15): Numero_Factura (Texto limpio).
     - Columna P (16): Valor_Factura (Formato moneda $#,##0).
     - Columna Q (17): Foto_Factura (Enlace URL directo o estado de evidencia).
  3. *Persistencia Automatizada en guardarRecoleccionSheet:*
     - Antes de escribir cualquier fila en Recolecciones, el script verifica y asegura la estructura de columnas.
     - Escribe en lote las columnas A:L (datos operativos) y en O:Q las columnas de factura. Para recolecciones que no corresponden a Caribe o que no manejan factura física, limpia O:Q con cadenas vacías para evitar celdas residuales.
  4. *Menú Interactivo y Endpoints:*
     - Opción de menú directo en Google Sheets: *🚀 ProteinAgro > 🧾 Habilitar Columnas Factura Caribe (Desplazar a la derecha)* (menuHabilitarColumnasFactura).
     - Endpoints en doGet y doPost: ction=habilitarColumnasFactura y ction=desplazarColumnasFactura.
  5. *Blindaje en Cliente (pp.js):*
     - Sanitización de dataLight.fotoFactura para evitar desbordamiento de payload por Base64 pesados si Firebase Storage opera sin red.
     - Incremento de versión del sistema a **v1.8.8** en PWA, Service Worker (proteinagro-v1.8.8) y encabezados.

### 29. Exportación Excel Segregada por Sucursal en Ambos Módulos del Conciliador (`v1.8.8`)
- **Problema Diagnosticado:**
  - En el Módulo 1 (*Resumen de Materias y Proveedores*), todas las sucursales de un proveedor se volcaban en una única matriz continua, sumando los kilos y totales de distintas sedes físicas sin discriminar la liquidación de cada tienda.
  - En el Módulo 2 (*Auditoría y Conciliación Universal*), el agrupador `obtenerEstructuraMatrizConciliacion` usaba únicamente la fecha como clave (`fKey = fechaLimpia`), perdiendo el atributo `puntoDoc` y haciendo que la columna `SUCURSAL` mostrara el nombre genérico del proveedor (`Sevillana`) en lugar de la sede física real (`Santa Elena`, `Cavasa`, etc.). Además, todas las tiendas quedaban consolidadas en una sola hoja.
- **Arquitectura de Solución Implementada (Patrón Multi-Pestaña + Consolidado General):**
  1. *Módulo 1 (`exportToExcelStyled` - Botón "Exportar a Excel"):*
     - **Hoja 1 (`Consolidado General`):** Matriz global con todos los registros del proveedor consolidando todas las sucursales.
     - **Hojas 2..N+1 (`[Nombre Sucursal]`):** Una pestaña independiente por cada sucursal física detectada (`Santa Elena`, `Cavasa`, `Palmira`, etc.), donde se renderiza la **misma estructura idéntica**: encabezado azul suave `#BDD7EE`, filas diarias, fila separadora, `CANTIDAD` (fórmula Excel `SUM`), `PRECIOS` (fuente roja `#C00000`), `SUBTOTAL` (fórmula `CANTIDAD * PRECIO`) y `TOTAL GENERAL` (fórmula `SUM(subtotales)` en pastilla amarilla `#FFFF00`). Cada sede solo lista las columnas de materias que efectivamente despachó.
     - **Hoja Final (`Detalle Registros`):** Listado plano de auditoría con fórmulas de multiplicación y links a fotos.
  2. *Módulo 2 (`exportarActaConciliacionExcelJS` - Botón "Descargar Acta Oficial"):*
     - Propagación garantizada de `puntoDoc` en todas las pasadas del motor forense (0, 0B, 1, 2, 3, 4 y 5) y en `recMeta[key].punto`.
     - Agrupamiento en `obtenerEstructuraMatrizConciliacion` por clave compuesta `${fechaLimpia}||${sucItem}`, eliminando colisiones y mostrando la sucursal real de cada ítem.
     - **Hoja 1 (`Consolidado General`):** Los 3 bloques consolidados (Factura, Sistema, Diferencias).
     - **Hojas 2..N+1 (`[Nombre Sucursal]`):** Pestañas dedicadas por cada sede física, conteniendo los 3 bloques específicos de esa tienda con sus fórmulas y total amarillo autónomos.
     - **Hojas Finales (`Conciliados Exactos` y `Novedades por Columna`):** Detalle de auditoría con columna de sucursal.
  3. *Blindaje de Nombres de Pestañas (`sanitizarNombreHojaExcel`):*
     - Cumplimiento de especificaciones nativas de Microsoft Excel: longitud máxima de 31 caracteres, eliminación de caracteres reservados (`\ / ? * [ ] :`), desduplicación automática con sufijo numérico y nombres únicos insensibles a mayúsculas.

### 30. Erradicación de Falsos Positivos en Filtro de Filas Fantasma del Conciliador (`v1.8.9`)
- **Problema Diagnosticado:**
  - El usuario reportó que el registro legítimo `REC-1793369102221-6867` (30/10/2026 9:05:02, Comercializadora R Y E, Punto Carnes Rye, Desperdicio 20.0 Kg) no aparecía en el Conciliador a pesar de existir en Google Sheets `Recolecciones`.
- **Causa Raíz:**
  - En `filtrarFilasFantasmaTotales(items)` de `CONCILIADOR.html`, el segundo bucle detector de filas totalizadoras evaluaba:
    `if (cnt >= 1 && candKg > 0 && Math.abs(candKg - sumOthers) < 1.0) { ghostMap[grp[j].idx] = true; break; }`
  - Cuando una visita tenía exactamente 2 materias (ej. `Desperdicio 20.0 Kg` y `Gordana 20.6 Kg`), `cnt = 1` y `sumOthers = 20.6 Kg`. Al calcular la diferencia absoluta: `|20.0 - 20.6| = 0.6 < 1.0`, el algoritmo interpretaba erróneamente que los 20.0 Kg de Desperdicio eran una fila fantasma de suma totalizadora y borraba el registro legítimo del conjunto de datos.
  - La misma condición eliminaba silenciosamente otros registros legítimos con pesos similares en un mismo día (ej. Central Henry Martinez 66 Kg vs 66 Kg, Los Lagos 149 Kg vs 149 Kg, etc.).
- **Arquitectura de Solución Implementada:**
  1. *Protección Absoluta de Registros Móviles de Conductor:* Se añadió la regla `if (rid.includes('-') && rid.split('-').length >= 3) continue;`. Cualquier registro con entropía aleatoria (`REC-[timestamp]-[rand4]` o `NOV-[timestamp]-[rand4]`) proviene 100% verificado del móvil del conductor y jamás se descarta como fantasma.
  2. *Delimitación Histórica Estricta a Septiembre 2026:* La heurística totalizadora solo aplica a la anomalía histórica de septiembre 2026 (`f.includes('/9/2026') || f.includes('/09/2026')`).
  3. *Restricción Matemática de Suma Totalizadora:* Para que una fila sea candidata a totalizador de un viaje, el grupo debe tener al menos 3 renglones (`grp.length >= 3`, `cnt >= 2`), peso significativo (`candKg >= 200 Kg`) y tener un identificador sintético terminado en `000` (`rid.endsWith('000')`).
  4. *Resultado:* Cero falsos positivos. Registros legítimos como `Desperdicio 20 Kg` y `Gordana 20.6 Kg` de Comercializadora R Y E se conservan y concilian con exactitud milimétrica.

---

### 31. Selector Interactivo de Sucursal / Punto y Alineación de Matrices PDF sin Columna Fecha (`v1.9.0`)
- **Requerimiento y Diagnóstico:**
  - El usuario solicitó poder elegir directamente la **Sucursal / Punto** en un selector desplegable dentro del modal *⚡ Auditoría y Conciliación Universal de Proveedores* (reemplazando el antiguo cuadro de texto plano `🔍 ALIAS / FILTRO SUCURSALES`).
  - Adicionalmente, al cargar el archivo `Relación Octubre - La Sevillana.pdf` (`Hoja: Documento_PDF`), el sistema mostraba `Total Excel Proveedor: 0 Kg ($0 COP)` porque la tabla del PDF (`SEBO | GORDANA | PIELES | PIELES KILOS | HUESO RES | HUESO PROMO`) tiene la esquina superior izquierda vacía (sin la palabra `FECHA`), mientras que las filas inferiores de resumen sí incluyen una primera columna (`Cantidad`, `Precios`, `Facturar`), desplazando las columnas y provocando `foundFechaCol = -1`.
- **Arquitectura de Solución Implementada (`CONCILIADOR.html` v1.9.0):**
  1. *Selector Desplegable Dinámico `#concSelectSucursal` (`📍 SUCURSAL / PUNTO`):*
     - Lista automáticamente todas las sucursales oficiales del proveedor seleccionado (`CATALOGO_SUCURSALES_POR_PROVEEDOR`) cruzadas en vivo con los puntos detectados en `Recolecciones`, mostrando el conteo de registros del período entre paréntesis (ej. `📍 Cavasa (5 reg.)`, `📍 Sevillana Santa Elena (25 reg.)`, `📍 Sevillana Guacarí (8 reg.)`, `📍 Sevillana Lourdes (24 reg.)`, `📍 Sevillana Palmira (5 reg.)`, `📍 Sevillana Pasoancho (24 reg.)`, `📍 Sevillana República De Israel (8 reg.)`).
     - Incluye las opciones `✨ Todas las sucursales (Consolidado)`, `🔗 Cavasa + Sevillana Santa Elena` (agrupación rápida para boletines conjuntos de Sevillana) y `✏️ Escribir alias / filtro manual...` (que despliega `#concInputFiltroProv` bajo demanda).
  2. *Homologación Inteligente de Sedes (`homologarSucursalConciliador` y `coincideRegistroConSucursal`):*
     - Unifica variaciones ortográficas de la base de datos (ej. `Lasevillana Republica Irael` ➔ `Sevillana República De Israel`, `Sevillana Palmira / Villagorgona` ➔ `Sevillana Palmira`, `Cañaveral Ciudad Córdoba` ➔ `Cañaveral C. Córdoba`), garantizando que al elegir una sucursal se filtren con exactitud sus viajes en plataforma y se rotule el acta con esa sede.
  3. *Alineación Automática de Matrices PDF sin Encabezado `FECHA` (`procesarArchivoPDF` Rama C):*
     - Cuando una tabla PDF contiene 2 o más encabezados de materias conocidas pero carece de la etiqueta `FECHA` en su primera celda, el parser antepone `'FECHA'` a la fila de encabezados y `''` a las filas numéricas de lotes, alineándolas columna a columna con las filas de `Cantidad`, `Precios` y `Facturar`.
     - Corrige simultáneamente las referencias `recMeta[rKey]` en las pasadas `3A` y `3B` del motor Smart Match.
  4. *Blindaje de Persistencia del Selector de Sucursal Antes y Después de Cargar Archivo:*
     - Se corrigió la condición en `ejecutarConciliacionUniversal(esCargaInicialArchivo)` y `poblarSelectorSucursalesConciliacion(mantenerSeleccion, sucursalForzada, mesOverride, anioOverride)` donde el paso de `''` (en lugar de `null`) evaluaba `'' !== null` como `true`, reseteando `selSuc.value` a `'ALL'` al cargar un archivo o al intentar cambiar de sucursal después de cargado.
     - Se incorporó `inferirProveedorPorSucursal(sucVal)` y fallback de sucursales en modo `'AUTO'` para que las opciones del selector nunca se vacíen ni pierdan la selección activa del usuario.

---


### 32. Automatización Integral de Novedades de Conciliación: Resolución 1-Clic y Sincronización Masiva en Google Sheets (`v1.9.1`)
- **Problema Resuelto:**
  - En el Conciliador de Proveedores (`CONCILIADOR.html`), cuando se detectaban novedades (Faltantes en Plataforma 🟠 o Desviaciones de Peso 🟡), el usuario tenía que transcribir y registrar manualmente cada fila en la hoja `Recolecciones` de Google Sheets.
- **Solución Híbrida Implementada (Opción 1 + Opción 2):**
  1. *Opción 1 (Resolución 1-Clic por Renglón / Novedad):*
     - En la columna `DIAGNÓSTICO / NOVEDAD DEL DÍA`, cada novedad cuenta con un botón de acción rápida contextual:
       - Para Faltantes: `➕ Registrar en Sheets` (crea un nuevo registro en `Recolecciones` con ID `REC-[timestamp]-[rand4]`, calculando precio y valor automáticamente).
       - Para Desviaciones: `⚖️ Igualar a Proveedor` (actualiza los kilos registrados a los facturados por el proveedor, recalculando el valor y registrando trazabilidad en observaciones).
  2. *Opción 2 (Sincronización Masiva con Casillas y Barra Flotante):*
     - Columna de casillas de verificación en `<thead>` (casilla maestra para seleccionar/deseleccionar todo) y en cada fila de `<tbody>` con novedades.
     - Barra de acciones `#barraAccionesNovedades` que se despliega automáticamente al seleccionar casillas: muestra el conteo de novedades seleccionadas y el botón `🚀 Sincronizar con Google Sheets (N)`.
  3. *Modal de Auditoría y Confirmación Preventiva:*
     - Antes de aplicar las operaciones, se despliega `#modalConfirmarNovedades` resumiendo las transacciones a persistir (kilos, fecha, proveedor, punto, producto y tipo de acción) para total seguridad operativa.
  4. *Endpoint Backend en Google Apps Script (`Code.gs`):*
     - Función `aplicarNovedadesConciliacionSheet(ss, rawPayload)` conectada en `doGet` y `doPost` con `action=aplicarNovedadesConciliacion`.
     - Control de concurrencia con `LockService` (`tryLock(25000)`).
     - Inserción en lote en `Recolecciones` (A:L y O:Q), auto-expansión dinámica de renglones si la cuadrícula se agota, cálculo de tarifas vigentes con fallback histórico y sanitización contra inyección de fórmulas.
  5. *Actualización en Memoria en Tiempo Real (Zero Reload):*
     - Al confirmarse la sincronización en Sheets, el cliente actualiza `rawData` localmente y re-ejecuta la conciliación sin recargar la página. Los registros resueltos pasan inmediatamente a `🟢 Conciliados Exactos (100%)`, actualizando los badges de conteo y la matriz de la tabla.
  6. *Preservación Contable de Exportaciones:*
     - La columna de casillas y los botones de acción rápida quedan aislados en la interfaz web, garantizando que el copiado al portapapeles (`Copiar Acta (Matriz)`) y la exportación Excel (`.xlsx`) mantengan la estructura contable limpia sin columnas adicionales.
  7. *Sincronización Espejo:*
     - Replicado en `G:\Mi unidad\Antigravity\PROTEINAGRO\CONCILIADOR.html`, `G:\Mi unidad\PROTEINAGRO\CONCILIADOR.html` y `G:\Mi unidad\Antigravity\CONCILIADOR\CONCILIADOR.html`.

### 33. Depuración de Código Muerto en `Code.gs` (`v1.9.2`)
- **Retiradas 14 funciones obsoletas (~1.066 líneas; 3.805 ➔ 2.739 líneas):** `repararDuplicadosSeptiembre(+Http)`, `migrarTarifasRuta1(+Http)`, `migrarRuta1_SantaElena` / `migrarRuta1SantaElenaHttp`, `sincronizarFacturasCaribe29Oct` / `menuSincronizarFacturasCaribe29Oct`, `corregirKilosFechasSheet`, `inicializarTablasYCatalogos`, `inicializarPestanaTarifas`, `convertirHistoricoANombrePropio`, `restaurarPlantaSanJoaquin`, `cleanNumberValue`.
- **Router `doGet` depurado:** retiradas las acciones `migrarRuta1`, `migrarTarifasRuta1`, `repararDuplicadosSeptiembre`, `corregirKilosFechas`, `sincronizarFacturasCaribe29Oct`, `inicializarTarifas`.
- **Menú `🚀 ProteinAgro` depurado:** conserva Homologar Rutas, Liquidar Pendientes, Organizar Puntos_Rutas y Habilitar Columnas Factura.
- **Riesgo eliminado:** `inicializarTablasYCatalogos` e `inicializarPestanaTarifas` ejecutaban `clearContents()` sobre `Productos`, `Rutas`, `Puntos_Rutas` y `Tarifas`.
- **PWA intacta:** `app.js`, `index.html`, `sw.js` y `CONCILIADOR.html` sin cambios. Acciones `getRecolecciones`, `updateRecoleccion`, `deleteRecoleccion`, `aplicarNovedadesConciliacion`, guardado `doPost` y RPC del Conciliador verificados activos.
- **Respaldo:** `backups/Code_pre_limpieza_v1.9.2.gs`; migraciones históricas siguen como archivos independientes (`Migracion_Ruta1.gs`, `Migrar_Tarifas_Ruta1.gs`, `Reparar_Duplicados_Septiembre.gs`).

### 34. Navegación Horizontal Práctica en "Recolecciones en Vivo" (`v1.9.2` PWA)
- **Barra de desplazamiento superior sincronizada** (`#admin-scroll-toolbar` / `#admin-top-scroll`) sobre la tabla admin, en espejo bidireccional con el scroll del contenedor `#admin-table-scroll`. La rueda vertical del mouse sobre la barra superior desplaza horizontalmente.
- **Botones ◀ ▶** (`.btn-scroll-nav`, `data-scroll-dir`) que avanzan 60% del ancho visible con scroll suave; se deshabilitan en los extremos. La barra se oculta sola (`.is-hidden`) si la tabla no desborda.
- **Contenedor `.table-scroll-pro`:** `max-height: 70vh` con scroll interno (la barra inferior siempre visible), `thead th` sticky, columna **Fecha** sticky a la izquierda y **Acciones** sticky a la derecha (`background: inherit` respeta el fondo `#fffdfa` de filas Novedad; celdas `td[colspan]` excluidas).
- **JS:** `inicializarScrollHorizontalSuperior(containerId, topScrollId, toolbarId)` al final de `app.js`, reutilizable; recalcula ancho con `ResizeObserver` + `MutationObserver` sobre el `tbody` (re-render en vivo de Firestore).
- **Versión PWA:** `sw.js` cache `proteinagro-v1.9.2`, query strings `?v=1.9.2` en `index.html` y `app.js`. Commit `f267949`.

### 35. Blindaje Anti-Sobrescritura de Proveedor en Puntos Compartidos y Homologación Ruta 1 Cavasa (`v1.9.3`)
- **Diagnóstico y Causa Raíz:**
  - Al seleccionar Ruta 1 (`Ruta 1: Santa Elena / Cavasa`), elegir proveedor `Sevillana` y seleccionar la sucursal `Cavasa`, el sistema cambiaba automáticamente el proveedor a `La Reserva`.
  - *Causa 1 (Sobrescritura Incondicional en Evento Change):* El listener `sucursalSelect.addEventListener('change')` contenía un autocompletado inverso legacy que evaluaba `PUNTO_TO_PROVEEDOR_MAP[selectedPunto]`. Al ser un mapa plano 1 a 1, cada sucursal que albergaba múltiples proveedores (como `Cavasa`, donde operan 9 proveedores: Bárbara Gómez, Los Lagos, Belalcázar, Caribe, Sevillana, Migan Capital, Freddy Hernández, Edinson Aguirre y La Reserva) quedaba sobrescrita con el último proveedor procesado (`La Reserva`). Al dispararse el change de sucursal, el listener cambiaba forzosamente `proveedorSelect.selectedIndex` a `La Reserva`, corrompiendo el registro.
  - *Causa 2 (Inversión en Catálogo Embebido):* En `CATALOGO_PUNTOS_RUTAS_DEFAULT`, las filas de Cavasa tenían erróneamente `proveedor: "Cavasa"` y `punto: "<NombreProveedor>"`, en lugar de `proveedor: "<NombreProveedor>"` y `punto: "Cavasa"`.
  - *Causa 3 (Filtros en Google Sheets y Sobrescritura en GViz):* Si un usuario aplicaba un filtro manual en Google Sheets en la hoja `Puntos_Rutas`, la consulta GViz CSV retornaba únicamente las filas visibles (ej. 2 filas). Al sincronizar, `refrescarPuntosRutasDesdeSheets()` borraba los 126+ puntos legítimos y los reemplazaba con las 2 filas filtradas.
- **Arquitectura de Solución Implementada (`v1.9.3`):**
  1. *Blindaje Estricto de Selección en Formulario:* Se modificó `sucursalSelect.addEventListener('change')` para comprobar si el usuario ya cuenta con un proveedor válido (`tieneProvValido`). Si el proveedor ya fue seleccionado (flujo estándar: Ruta ➔ Proveedor ➔ Sucursal), **NUNCA** se sobrescribe el proveedor y se oculta el badge de autocompletado.
  2. *Soporte Multi-Proveedor (`PUNTO_TO_PROVEEDORES_SET`):* Se incorporó el mapa `PUNTO_TO_PROVEEDORES_SET[punto]` que almacena la lista completa de proveedores asociados a cada punto. En el fallback de búsqueda de sucursales, todos los proveedores de Cavasa resuelven correctamente a `Cavasa`.
  3. *Homologación de Catálogo Base y Rutas por Defecto:* Se corrigió `CATALOGO_PUNTOS_RUTAS_DEFAULT` y `DEFAULT_RUTAS_DATA` para `Ruta 1: Santa Elena / Cavasa`, registrando a cada proveedor (`Sevillana`, `Bárbara Gómez`, `Los Lagos`, `Caribe`, `Migan Capital`, `Freddy Hernández`, `Edinson Aguirre`, `La Reserva`, `Belalcázar`) con su punto correspondiente `Cavasa` (y `Sevillana Santa Elena`).
  4. *Umbral de Seguridad Anti-Filtros en GViz:* `refrescarPuntosRutasDesdeSheets()` ahora valida que GViz retorne al menos 20 registros antes de reemplazar la matriz. Si retorna menos por filtros en hoja, preserva el catálogo base y solo fusiona novedades.
  5. *Petición Webhook con `format=json`:* `cargarCatalogosDinamicos()` solicita explícitamente `format=json&t=...` para garantizar que el endpoint de Apps Script responda siempre con el JSON completo (134 puntos) en lugar de la vista HTML.
  6. *Bumping de Versión PWA:* Caché actualizada a `proteinagro-v1.9.3` en `sw.js`, `index.html` y `app.js`.

### 36. Corrección de Tarifas de Referencia Caribe, Alerta de Discrepancia No Bloqueante y Blindaje de Cuota LocalStorage (`v1.9.4`)
- **Diagnóstico y Causa Raíz de Reporte de Guardado en Campo:**
  - El conductor registró en Supermercados Caribe (Buga, Factura `10FB-18237` por $34.675) 114 kg de Desperdicio y 66,5 kg de Hueso. Al ingresar el valor de la factura, apareció una alerta en amarillo intenso: `⚠️ Diferencia detectada (-$28.500): La factura física indica $34.675, pero según los kilos registrados el estimado es $63.175. Verifique el tiquete (se guardará para conciliación).`
  - *Causa 1 (Selección Errónea en Campo):* En el tiquete físico el producto indicaba `CARNE DE RES HUESO BLANCO 66.50 kg a $350`, pero en la aplicación el conductor seleccionó accidentalmente `HUESO DE CERDO 66,5 kg`.
  - *Causa 2 (Tarifas de Referencia Desactualizadas en `app.js`):* En `TARIFAS_REFERENCIA_CARIBE`, `DESPERDICIO` estaba fijado en `$350` (en vez de la tarifa oficial de Caribe de **`$100`**) y `HUESO BLANCO` en `$500` (en vez de **`$350`**). Esto provocaba que 114 kg de desperdicio se valoraran en $39.900 en vez de $11.400, inflando el estimado a $63.175 y generando una falsa discrepancia de -$28.500.
  - *Causa 3 (Percepción de Bloqueo por Advertencia):* El texto advertía *"Diferencia detectada... Verifique el tiquete"* sin aclarar de forma explícita que el conductor podía continuar y pulsar el botón de guardar.
  - *Causa 4 (Riesgo de QuotaExceeded por Fotos Base64):* `localStorage.setItem('recolecciones_backup')` no estaba envuelto en un bloque tolerante a fallos de cuota (5MB), lo que podía interrumpir el guardado si se acumulaban fotos de facturas en base64.
- **Solución Implementada (`v1.9.4`):**
  1. *Actualización de Tarifas Caribe:* Se actualizaron los precios oficiales en `TARIFAS_REFERENCIA_CARIBE`: `DESPERDICIO: $100`, `HUESO BLANCO: $350`, `HUESO DE CERDO: $350`, `GORDANA: $1.300`, `SEBO EN RAMA: $1.300`, `PIEL POLLO: $300`, `PIELES: $100`, `PULMON DE CERDO: $100`. Con estos valores, `114 kg Desperdicio ($100) + 66,5 kg Hueso Blanco ($350) = $34.675`, coincidiendo 100% con la factura y activando el banner verde `✅ Liquidación coincidente`.
  2. *Mensaje Reasegurador en Alerta:* En caso de diferencia, la alerta orienta al conductor a verificar si eligió el producto correcto y le aclara explícitamente: *"Aun con diferencia, puede continuar y pulsar 'Guardar Recolección' al final de la pantalla (se conciliará en oficina)"*.
  3. *Blindaje de Almacenamiento Local:* `recolecciones_backup` se encapsuló en un manejador que poda automáticamente imágenes pesadas si se alcanza la cuota de 5MB en el navegador móvil, garantizando que el envío a Google Sheets y Firebase nunca se interrumpa.
  4. *Remoción de `required` en Input Oculto:* Se retiró el atributo `required` en `<input type="hidden" id="producto-seleccionado">` para evitar bloqueos silenciosos de validación en navegadores móviles.
  5. *Bumping de Versión PWA:* Actualizado a `proteinagro-v1.9.4` en `sw.js`, `index.html` y `app.js`.

### 37. Homologación Estricta de Productos en Informe de Materia Prima contra Pestaña "Productos" y Eliminación de Columnas en Cero (`v1.9.5`)
- **Diagnóstico y Causa Raíz:**
  - En el Informe de Materia Prima (`exportarInformeAnualMateriaPrima` en `CONCILIADOR.html` y `actualizar_informe_materia_prima.py`), la lista de columnas `baseMaterials` tenía quemados 5 nombres obsoletos que no existen en la pestaña `Productos` (`HUESO CALCINADO`, `HUESO PICADO`, `SEBO DERRETIDO`, `SEBO BOVINO`, `CABEZA DE CERDO`), los cuales aparecían siempre con cantidad `0.0`.
  - Además, `PIEL DE POLLO` aparecía con `DE` en lugar del nombre oficial `PIEL POLLO`, y el alias histórico `SEBO` (59.759,3 Kg entre agosto y noviembre) junto con `OREJAS DE CERDO`, `CALAMBOMBO DE RES`, `HUESO DE POLLO` y `LEÑA` no estaban en `baseMaterials`, por lo que el fallback `if (!targetColIdx) targetColIdx = colMap['HUESO BLANCO'];` los sumaba silenciosamente dentro de `HUESO BLANCO` en vez de su columna oficial.
  - En los meses históricos (`ENERO` a `JULIO`), productos oficiales como `HUESO PROMOCION` (21.564,6 Kg), `CALAMBOMBO DE CERDO` y `PIELES` eran re-etiquetados como `HUESO BLANCO` o `PIEL DE POLLO`, perdiendo su trazabilidad individual.
- **Solución Implementada (`v1.9.5`):**
  1. *Sincronización en Vivo con Pestaña `Productos`:* `cargarCatalogoProductosPestana()` en `CONCILIADOR.html` consulta en vivo `sheet=Productos` vía GViz CSV (y `Code.gs` expone `productos` en `getDashboardDataRaw`), manteniendo como catálogo oficial los 22 productos activos: `ACEITE`, `CABEZAS`, `DESPERDICIO`, `EMPELLA`, `GORDANA`, `HUESO BLANCO`, `HUESO DE CERDO`, `HUESO SECO`, `HUESO DE POLLO`, `MANTECA`, `MARGARINA`, `MANTEQUILLA`, `PIEL POLLO`, `SEBO EN RAMA`, `OREJAS DE CERDO`, `PULMON DE CERDO`, `CALAMBOMBO DE CERDO`, `CALAMBOMBO DE RES`, `TRAQUEAS`, `HUESO PROMOCION`, `PIELES`, `LEÑA`.
  2. *Homologación Canónica Sin Pérdida:* `homologarProductoAPestanaProductos()` mapea cualquier variante histórica (`SEBO` ➔ `SEBO EN RAMA`, `PIEL DE POLLO` ➔ `PIEL POLLO`, `CABEZA DE CERDO` ➔ `CABEZAS`, `HUESO CARNUDO` ➔ `HUESO PROMOCION`, `HUESO PICADO` ➔ `HUESO BLANCO`, etc.) exclusivamente a los 22 productos de la pestaña `Productos`.
  3. *Supresión de Columnas y Filas en Cero:* En cada pestaña mensual del informe (`ENERO` a `DICIEMBRE`), solo se generan columnas para los productos de la pestaña `Productos` que tengan cantidad estrictamente `> 0` en ese mes (`activeMaterials`), y se omiten registros con `kg <= 0` (`Visita Fallida`), eliminando el 100% de columnas fantasma en cero.
  4. *Preservación Intacta de Todos los Indicadores:* Se verificó matemáticamente en los 11 meses que la suma de `TOTAL GENERAL` (Kilos), `PRECIO` promedio ponderado y `VALOR ($)` por proveedor y por mes permanece 100% idéntica al centavo y al gramo, sin alterar ningún otro KPI ni gráfico (`kilosPorProveedor`) de la PWA o del Conciliador.
  5. *Gráfico de Productos en PWA (`app.js`):* `renderCharts` homologa las etiquetas del gráfico `Kilos por Producto` contra la pestaña `Productos` y excluye ítems con cantidad `0`.

### 38. Liquidación Segura y Atómica de Precios Vacíos en Recolecciones con Respaldo Automático y Homologación Grupo A (`v1.9.5`)
- **Diagnóstico y Ejecución en Vivo sobre `Recolecciones` (3.389 filas activas):**
  - Se revalidó la hoja `Tarifas` actualizada (incluyendo correcciones de `Caribe` en Ruta 1/3/4 y `Migan Capital` en Cavasa) y los precios de `Caribe` asignados (`HUESO DE POLLO` a \$100/Kg en 12 filas y reclasificación de `Hueso De Cerdo` a \$350/Kg en 2 filas, además de la depuración de 1 fila de prueba `Pulmon De Cerdo` con factura `555555`).
  - Se ejecutó la liquidación en vivo en Google Sheets: **144 registros actualizados y liquidados** (125 por cruce directo con `Tarifas`/histórico y cálculo de `Valor = Kg * Precio` + **19 registros del Grupo A** homologados, incluyendo `REC-1788901458977` de `Supertienda Cañaveral | Cañaveral Buga`).
  - Las **53 Visitas Fallidas / Novedades (0 Kg)** permanecen 100% intactas sin precio.
  - Quedan únicamente **17 filas pendientes (14 combinaciones del Grupo B)** en espera de definición contable de tarifa.
- **Arquitectura de Blindaje en `Code.gs` (`ejecutarLiquidacionPreciosVacios_` / `liquidarRecoleccionesPendientes` / `menuLiquidarPreciosVacios`):**
  1. *Respaldo Previo Automático:* Antes de escribir cualquier cambio, duplica automáticamente la hoja `Recolecciones` en `Recolecciones_Backup_PreLiquidacion_YYYYMMDD` (y se guardó copia íntegra sin filtros en `backups/Recolecciones_Backup_PreLiquidacion_20261109.csv`).
  2. *Escritura Quirúrgica Exclusiva en Columnas K y L (`Precio` y `Valor`):* Determina `filasReales` escaneando desde abajo hacia arriba, acota la detección de cabeceras a las primeras 12 columnas (`Math.min(headers.length, 12)`), calcula `Valor = Kg * Precio` incluso cuando el usuario haya digitado manualmente solo la columna `Precio`, y escribe **únicamente** en el rango `K:L` (`sheetRec.getRange(2, colIdx.precio + 1, filasReales, 2).setValues(precioValorMatrix)`).
  3. *Exclusión de Visitas Fallidas (0 Kg):* Omite registros con `Kg <= 0`, `Visita Fallida` o prefijo `NOV-`.
  4. *Homologación Aprobada Grupo A (`buscarHomologadoGrupoA_`):* Liquida automáticamente las variantes aprobadas (`Supertienda Cañaveral SEBO` ➔ \$1.200, `Cañaveral Hueso Cerdo` ➔ \$150, `Alberto Millán SEBO` ➔ \$1.400, `Bárbara Gómez Sebo` ➔ \$1.200, `Belalcázar Carnes y Derivados` Hueso Blanco ➔ \$200 / Sebo en Rama ➔ \$1.200, `Belalcázar Rozo Hueso de Cerdo` ➔ \$100, `Sevillana Frigorivalle Hueso Promoción` ➔ \$1.200, `Ciudad del Campo Empella` ➔ \$2.000, `Olímpica / Cañaveral Desperdicio` ➔ \$100).
  5. *Acceso 1-Clic en Menú de Sheets y Panel Admin PWA:* Opción `💰 Liquidar Precios Vacíos en Recolecciones` integrada en el menú `📊 Conciliador` de Google Sheets y botón `💰 Liquidar Precios Vacíos` (`liquidarPreciosVaciosSheetsAdmin`) en el panel administrativo de la PWA (`index.html` / `app.js`).

### 39. Blindaje de Fechas en Conciliación contra Año 2027 y Saneamiento de Triplete Duplicado (`v1.9.5`)
- **Diagnóstico y Causas Raíz del Año 2027:**
  1. *Detección de Año sin Acotar en `detectarAnioDeTexto`:* La expresión regular `/\b(202[4-9])\b/` capturaba números de remisión, facturas, tiquetes o pesos en los primeros 12 renglones del archivo cuyo valor numérico coincidía con `2027`, fijando `autoInfo.anio = 2027` y propagándose como `anioObjetivo = 2027`.
  2. *Falta de Acotamiento en `parsearFechaCeldaUniversal`:* Al procesar fechas con año de 2 dígitos (ej. `27` como día o año invertido `26/10/27` o `27/10/26`), `y < 100` sumaba 2000 resultando en `2027`.
  3. *Ausencia de Clamping en `crearObjetoNovedad` y Webhook `Code.gs`:* Las novedades enviadas no validaban que el año final fuera estrictamente el año contable auditado (`2026`).
- **Solución y Blindaje en 5 Capas:**
  1. *`detectarAnioDeTexto`:* Acotado estrictamente a `/\b(202[4-6])\b/`, descartando cualquier valor espurio de 2027+.
  2. *`parsearFechaCeldaUniversal`:* En todos los casos (`Date`, números, `DD-mmm`, `partsSlash`, `partsDash`), cualquier año menor a 2024 o mayor a 2026 se fuerza inmediatamente a `anioBase` (2026). Soporta indistintamente formatos `DD/MM/YYYY`, `YYYY/MM/DD`, `DD-MM-YYYY` y `YYYY-MM-DD`.
  3. *`crearObjetoNovedad`:* Sanitización atómica obligatoria de `fechaSanitizada`: extrae día, mes y año con regex y garantiza que el año persistido sea siempre el período activo (`2026`).
  4. *`Code.gs` (`aplicarNovedadesConciliacionSheet`):* Sanitización de `fechaStr`: si el año de la novedad es mayor a 2026 o menor a 2024, se fuerza a `2026` con hora `12:00:00`.
  5. *Saneamiento Quirúrgico de Duplicados de Orlando Martínez (25/10/2026):* Eliminación de las 6 filas redundantes de pruebas de faltantes (`REC-1794256287019-5453`, `REC-1794256294008-6375`, `REC-1794256299856-7666`, `REC-1794258697343-9686`, `REC-1794258704553-6317`, `REC-1794258711775-9675`), conservando intacto el triplete original legítimo (Desperdicio 84 Kg, Hueso Blanco 119 Kg, Sebo en Rama 68 Kg).

### 40. Selector Múltiple y Buscador en Tiempo Real de Proveedores en Conciliador Universal (`v1.9.6`)
- **Problema / Necesidad Operativa:**
  - En la ventana modal de conciliación (`CONCILIADOR.html`), el filtro de proveedor `#concSelectProveedor` era un selector `<select>` nativo que solo admitía un proveedor a la vez o auto-detección (`AUTO`).
  - Esto impedía auditar conjuntamente planillas o facturas combinadas de proveedores hermanos o cuentas agrupadas (ej. `Bárbara Gómez` + `La Reserva`, `Bodega Santa Elena` + `Alejandro Garay`, o múltiples proveedores de Cavasa) en una única corrida forense.
- **Arquitectura de Solución Implementada (`v1.9.6`):**
  1. *Componente Visual Multi-Select Reactivo:*
     - Botón principal `#concProvMultiselectBtn` con texto dinámico `#concProvMultiselectLabel` y badge contador azul `#concProvMultipleBadge` cuando hay 2 o más proveedores seleccionados.
     - Panel desplegable flotante `#concProvMultiselectDropdown` con buscador en vivo `#concProvSearchInput` (búsqueda diacrítica insensible a tildes y mayúsculas/minúsculas).
     - Botonera rápida de acción: `✨ Auto-detectar` (limpia y restablece detección automática) y `Limpiar` (desmarca todos).
     - Lista scrollable de casillas de verificación interactiva (`#concProvCheckboxesList` con `.conc-prov-opt` y clase reactiva `.selected`).
     - Cierre automático al hacer clic fuera del componente o pulsar tecla `Escape`.
  2. *Compatibilidad Retroactiva Bidireccional Total:*
     - Se mantiene el `<select id="concSelectProveedor">` oculto en el DOM sincronizado con `AUTO`, `__MULTI__` o el ID individual elegido.
     - Si algún proceso o función externa cambia `concSelectProveedor.value`, el evento `onchange` actualiza de inmediato las casillas y el label del multiselect.
  3. *Motor Forense Multi-Proveedor en Tiempo Real:*
     - Al seleccionar múltiples proveedores (`concSelectedProveedores.size > 1`), `sincronizarFiltroProveedorConciliacion` y `ejecutarConciliacionUniversal` generan un filtro compuesto separado por comas (ej. `"BARBARA GOMEZ, LA RESERVA"`).
     - Dado que la función `coincideProveedorConFiltro(r.PROVEEDOR, filtroRaw)` procesa tokens separados por comas, evalúa y extrae automáticamente en vivo todas las recolecciones de cualquiera de los proveedores seleccionados sin alterar tolerancias ni reglas contables.
  4. *Agregación Inteligente de Sucursales:*
     - `poblarSelectorSucursalesConciliacion` fue actualizado para iterar sobre todos los proveedores en `concSelectedProveedores`, recopilando y deduplicando el conjunto completo de sucursales oficiales de cada proveedor seleccionado tanto del catálogo maestro como de la base histórica de recolecciones.
  5. *Preservación Contable en Resoluciones y Google Sheets:*
     - En `crearObjetoNovedad`, cada desviación toma el proveedor original registrado en la fila de Google Sheets (`recMeta[key].proveedor`), y cada faltante infiere el proveedor específico por sucursal o toma el primero seleccionado, evitando enviar nombres compuestos como `"Bárbara Gómez / La Reserva"` a la base de datos oficial.
     - En `Code.gs` (`aplicarNovedadesConciliacionSheet`), se añadió blindaje para que, si un nombre compuesto con `/` llegara al servidor, busque y aplique la tarifa del proveedor exacto que coincida con el producto y punto en la pestaña `Tarifas`.
  6. *Sincronización con Plantillas y Módulos de Exportación:*
     - `descargarPlantillaEstandarProveedor` reconoce la selección múltiple y plasma los nombres seleccionados en el archivo Excel generado.

### 41. Catálogo Dinámico de Materias Primas por Proveedor y Alta Rápida al Vuelo (`v1.9.6`)
- **Problema / Necesidad Operativa en Campo:**
  - En el formulario de recolección de los conductores (`#driver-view`), la cuadrícula `#product-grid` mostraba de manera fija e indiscriminada las 22 materias primas del catálogo general, obligando a los conductores a buscar entre decenas de botones en pantallas móviles pequeñas.
  - Además, si un proveedor entregaba una materia prima adicional no catalogada previamente para ese punto, no existía un mecanismo para registrarla al vuelo sin intervención manual externa.
- **Arquitectura de Solución Implementada (`v1.9.6`):**
  1. *Privacidad Infranqueable de Precios para Conductores:*
     - Los conductores en ruta **JAMÁS** ven tarifas, precios por kilo ni liquidaciones en dinero.
     - En el modal de alta rápida `#modal-nuevo-producto`, el campo de tarifa pactada se oculta y desactiva automáticamente para los conductores (`#modal-prod-conductor-notice` visible, registrándose con estado `Pendiente Precio` para posterior liquidación contable en oficina).
     - Si la sesión activa corresponde al **Administrador** (`esUsuarioAdmin()`), el campo `#modal-prod-precio-group` se despliega en COP para ingresar la tarifa correspondiente.
  2. *Filtrado Reactivo por Proveedor y Punto:*
     - Estado local `MAPA_PROVEEDOR_PRODUCTOS` precargado con una base offline sólida de **80 claves normalizadas** extraídas de la pestaña `Tarifas` (`CATALOGO_TARIFAS_PROVEEDORES_DEFAULT`).
     - Al seleccionar o cambiar de Proveedor o Sucursal, `actualizarCatalogoProductosSegunSeleccion()` consulta en memoria los productos autorizados para dicho punto (`prov + '|' + punto` o `prov`).
     - Si el proveedor tiene productos tarifados:
       - Se activa la barra superior `#product-filter-header` (`⭐ X materias primas de [Proveedor]`).
       - Se muestran prioritariamente los botones destacados con estilo `.product-btn.frecuente` (fondo gradiente verde, borde esmeralda e ícono ⭐).
       - Botón conmutador `#btn-toggle-todos-productos` permite alternar con un solo toque entre `Ver todo el catálogo (22) ▾` y `Ver solo sugeridos (X) ▴`.
  3. *Modal Táctil de Alta Rápida al Vuelo (`#modal-nuevo-producto`):*
     - Botón de acceso directo `➕ Otro Material / Nuevo` ubicado junto a la etiqueta del producto.
     - Valida que el conductor haya elegido previamente el proveedor; si no, alerta preventivamente y enfoca el selector.
     - Resumen visual con Proveedor, Sucursal y Ruta.
     - Campo de texto con `datalist` predictivo conectado a `productosOficialesSheets` para seleccionar rápidamente una materia prima del catálogo maestro o ingresar un nombre nuevo.
     - Selector táctil de unidad de medida segregada (`Kilogramos (KG)` vs `Atados (Leña)`).
     - Sanitización obligatoria contra inyección de fórmulas (`=`, `+`, `-`, `@`).
  4. *Selección Automática y Experiencia Fluida:*
     - Al guardar, la función `registrarProductoEnMapaLocal` incorpora la materia prima tanto a nivel de proveedor como de punto, heredando los productos preexistentes para no perder el catálogo del cliente.
     - El producto recién creado se renderiza de inmediato en el grid, se activa automáticamente (`.active`) y se enfoca el campo de pesaje / atados.
     - Notificación toast no bloqueante: `✨ Materia prima "[NOMBRE]" asociada a [PROVEEDOR]`.
  5. *Persistencia y Backend Concurrente (`Code.gs`):*
     - Nuevo endpoint `action=crearProductoTarifa` en `doGet` y `doPost` protegido con `LockService(20000)`.
     - Inserta la fila en la pestaña `Tarifas` con auto-expansión proactiva de filas (`insertRowsAfter`). Si viene con precio de administrador se registra como `Activo`; si viene de conductor, como `Pendiente Precio`.
     - Si la materia prima no existe en la pestaña maestra `Productos`, la inserta automáticamente como `Activo`.
     - El `doGet` del Webhook incluye ahora `proveedor_productos` (sin precios) para sincronización automática en frío.
     - `sincronizarCatalogosDesdeGviz()` lee la pestaña `Tarifas` por CSV y actualiza en tiempo real `MAPA_PROVEEDOR_PRODUCTOS` y `localStorage`.
  6. *Actualización de Service Worker y Caché:*
     - Service Worker actualizado a `proteinagro-v1.9.6` en `sw.js` y parámetros `?v=1.9.6` en `index.html`.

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
- **Problema Diagnosticado:**
  - En campo, los conductores en ocasiones registran un producto con un nombre diferente al facturado por el comercio (ej. registran *Gordana* pero el proveedor factura *Sebo en Rama*, o *Hueso Blanco* vs *Hueso de Cerdo*).
  - Esto generaba en el Conciliador un sobrante huérfano azul y un faltante naranja en la misma fecha sin herramientas prácticas para corregirlo.
  - Asimismo, registros creados por error o pruebas previas en Google Sheets no podían eliminarse desde la interfaz del Conciliador.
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

### 16. Blindaje Anti-Filtros de Interfaz y Auditoría de Estados de Cuenta Escaneados (`v1.9.9`)
- **Diagnóstico Integral de Registros Omitidos:**
  - *Filtro UI Activo en Google Sheets:* Cuando un usuario aplica un filtro de interfaz en la cuadrícula de Google Sheets, la API de Google Visualization (`/gviz/tq`) y la exportación TSV devuelven únicamente las filas visibles en pantalla (reduciendo la matriz de 4.410 filas a sólo 34 filas), dejando invisible el 99% de la base contable para el Conciliador.
  - *PDFs Escaneados como Imagen Rasterizada:* Se constató que `GARAY_OCTUBRE.pdf` es un archivo escaneado exclusivamente como imagen bitmap (`/X0 Do`, 0 tokens de texto en `pdf.js`), sin capa de texto seleccionable ni membrete con el nombre del proveedor ("PROTEINAGRO OCTUBRE 2.026").
- **Blindaje en Conciliador (`CONCILIADOR.html`):**
  - Si GViz o TSV devuelven `< 500` filas, el Conciliador detecta proactivamente el truncamiento por filtro y conmuta inmediatamente a la Capa 3: Webhook `action=getRecolecciones`, que lee directamente el rango sin verse afectado por filtros de usuario.
  - Implementación de `fetchDataViaWebhook` y `procesarRecoleccionesWebhook` con mapeo integral de precios, valores y soportes.
- **Optimización en Backend (`Code.gs`):**
  - En `obtenerRecoleccionesHttp`, retiro proactivo de filtros de interfaz mediante `var filter = sheet.getFilter(); if (filter) filter.remove();`.
  - Ampliación del rango de lectura hasta la columna 21 incorporando `precio` (col 10), `valor` (col 11), `tipoSoporte` (col 17), `fotoSoporte` (col 18) y `entregadoPor` (col 19).
- **Generación y Auditoría Día por Día para Alejandro Garay:**
  - Archivo estructurado [`Alejandro_Garay_Octubre_2026.xlsx`](./Alejandro_Garay_Octubre_2026.xlsx) con los 35 registros de Hueso y Sebo para conciliación directa.
  - Conciliación contra las 4.410 filas reales: 20 días coinciden al 100% exacto; se identificaron ausencias en Sheets (01/10 y 16/10), un desfase de fecha (20/10 registrado el 19/10), y variaciones menores en pesaje (15/10, 22/10 y 23/10).

### 45. Motor de Tarifas Programadas (`Vigente_Desde`), Lista 23-Nov-2026 y Gestor Rápido en Admin (`v1.9.10`)
- **Estructura Retrocompatible en `Tarifas` (`Code.gs`):**
  - Se conservan intactas las columnas `A..G` (`Ruta`, `Proveedor`, `Punto_Sucursal`, `Producto`, `Precio_Kg`, `Estado`, `Observaciones`) sin renombrar `Estado` a `Estado_Tarifa`.
  - Se agrega `Vigente_Desde` exclusivamente al final en **Columna H** (`garantizarColumnaVigenciaTarifas_`), asignando `2026-01-01` por defecto a todas las tarifas existentes para proteger al 100% liquidaciones históricas.
- **Resolución Temporal de Precios (`GMT-5`):**
  - `cargarCatalogoTarifas`, `buscarPrecioEnCatalogoTarifas`, `obtenerPrecioTarifa`, `guardarRecoleccionSheet`, `ejecutarLiquidacionPreciosVacios_` y `aplicarNovedadesConciliacionSheet` evalúan la fecha real del servicio (`vigenteDesde <= fechaRecoleccion`), eligiendo la vigencia más reciente en cada nivel de coincidencia.
  - Recolecciones offline atrasadas (ej. `22/11/2026` sincronizada el `25/11/2026`) y liquidaciones de filas vacías de meses anteriores liquidan con la tarifa histórica correspondiente a su fecha.
- **Integración Exacta de `LISTA_DE_PRECIOS.xlsx` (Vigencia `2026-11-23`):**
  - Constante `LISTA_PRECIOS_NOV23_2026` con **86 filas verificadas** para los 13 grupos de proveedores del Excel, aplicando las reglas confirmadas: `Santa Elena | ACEITE` se mantiene en `\$3.600`; `Sevillana` y `Caribe` cubren todas sus sedes incluyendo Cavasa y Santa Elena; `"Hueso"` aplica solo a `HUESO BLANCO` (excepto `HUESO DE CERDO` explícito en `Caribe` y `Distribuidora de Carnes Millan`); excluidos `Orlando Giraldo` y `Supertienda Cañaveral - Frigorivalle`.
  - Carga 100% idempotente vía `action=aplicarListaPreciosNov23` o menú Sheets `📊 Conciliador > 📅 Cargar Lista de Precios 23/Nov/2026 (Idempotente)`, con respaldo automático previo (`Tarifas_Backup_PreNov23_YYYYMMDD`) y alta automática de `HUESO DE POLLO` en `Productos`.
- **Gestor Rápido de Tarifas en Panel Admin (`index.html`, `styles.css`, `app.js`):**
  - Botón `🏷️ Cambiar Precios` y modal `#modal-gestion-tarifas` **estrictamente aislados dentro de `#admin-view`** y validados con `esUsuarioAdmin()` (cero exposición de precios a conductores; `logout()` limpia `proteinagro_role`).
  - Soporta edición multi-producto por proveedor, alcance `TODAS` las sedes o una sede específica (`puntoScope`), programación de fecha `Vigente_Desde`, modos `futuras` / `pendientes` / `rango` (con respaldos automáticos `Tarifas_Backup_YYYYMMDD` y `Recolecciones_Backup_PreReliq_YYYYMMDD`), carga 1-clic de la lista 23/11/2026 y fallback seguro a Solo Lectura GViz CSV si `Code.gs` aún no se ha actualizado en Apps Script.
- **Correcciones Preventivas y Estabilidad:**
  - Definida `homologarPunto` en `Code.gs` alineada con `CANONICOS_PUNTOS` de `app.js`.
  - Blindado `actualizarRecoleccionSheet` con `LockService`, preservación de metadatos (`GPS`, factura Caribe `O:Q`, soporte `R:T`) y precios históricos (`_preciosPreservados`) en ediciones del mismo proveedor; `guardarEdicionAdmin` en `app.js` usa `POST` secuencial con fallback condicional a `GET`.
  - Corregido `parsePrecioMonedaCliente` (`"$1.300" -> 1300`) y `TARIFAS_REFERENCIA_CARIBE` con cambio automático el `2026-11-23` y separación de `Cavasa`.
  - Protegido `RELOAD_PAGE` / `controllerchange` (`tieneCapturaActivaSinGuardar()`) para no recargar el celular si el conductor tiene productos, fotos o firma sin guardar.
  - Verificado con suite E2E automatizada (`24/24 PASS`) y bumping de caché PWA a `proteinagro-v1.9.10`.
  - **Fix Tabla Detalle de Registros en `CONCILIADOR.html` (`v1.9.10`):** Definida la función `escapeHtml` faltante en `CONCILIADOR.html` (usada al renderizar badges de `ENTREGADO_POR` / `TIPO_SOPORTE` en `applyFilters`), cuya ausencia lanzaba `ReferenceError` después de actualizar los KPIs (`Total KG`, `Registros Filtrados`) dejando `#tableBody` vacío y el estado bloqueado cuando el filtro incluía registros de noviembre con soporte.

### 46. Parser Excel para Cabeceras sin Texto `FECHA`, Corte de Resumen Sin Etiqueta y Auditoría Caribe Cavasa (`CONCILIADOR.html v1.9.11`)
- **Detección de Matrices sin Etiqueta de Fecha (`ejecutarConciliacionUniversal`):** Si la columna de fechas tiene encabezado vacío (ej. `[vacío | hueso | gordana]` seguido de `8-oct-26`), `foundFechaCol` permanecía en `-1` y descartaba el 100% del Excel. Se agregó detección *lookahead* sobre las filas siguientes (`rowNumber + 1 .. +6`) buscando fechas reales junto a columnas de producto conocidas.
- **Corte Seguro de Filas Resumen Sin Etiqueta:** Detectadas filas de suma (`formula` `SUM`/`SUBTOTAL`, o fila sin fecha ni mes inmediatamente posterior a despachos con fecha real) y filas `FACTURA` / `X FACTURAR` activando `resumenBoletinAlcanzado = true`, evitando que totales (`4143,2`), saldos por facturar o tarifas (`$350`, `$2.000`) entren como falsos lotes.
- **Endurecimiento Auxiliar:** `getExcelCellNum` rechaza cadenas alfanuméricas (`"01EA-532"`, `"8-oct-26"`), `parsearFechaCeldaUniversal` acepta abreviaturas con punto (`"8-oct.-26"`), y `autodetectarProveedorYPeriodo` escanea columnas `1..6` desde fila 2.

### 47. Re-Sincronización Automática en Vivo Post-Cambio (`CONCILIADOR.html v1.9.12`)
- **Verificación en Vivo tras Guardar Cambios (`sincronizarSheetsYReconciliarEnVivo`):** Luego de ejecutar cualquier cambio desde el Conciliador (`Eliminar`, `Reclasificar`, `Igualar a Proveedor`, `Registrar en Sheets`, individual o masivo), además de aplicar el parche inmediato en memoria (ahora filtrado por proveedor/sucursal y actualizando también `applyFilters()`), el sistema re-descarga automáticamente la base real desde Google Sheets (GViz `select *` con fallback a Webhook), refresca la tabla principal y recalcula la matriz del Conciliador mostrando el estado real confirmado.
- **Botón Manual en Conciliación:** Agregado botón `🔄 Actualizar desde Sheets` (`#btnSyncLiveSheetsConc`) en la barra de resultados para refrescar datos desde Sheets sin perder el Excel cargado; si `procesarTablaGviz` / `procesarRecoleccionesWebhook` corren con el modal abierto, también recalculan la conciliación.
- **Recarga Inteligente de Versión (`recargarVersionConciliador`):** El botón superior `🔄 Recargar (F5)` invoca `google.script.run.abrirConciliadorFlotante()` en Google Sheets o recarga con *cache-buster* `?_v=...` en navegador.

### 48. Resolución Inteligente de Filas Apiladas / Duplicadas en Desviaciones (`CONCILIADOR.html v1.9.13` & `Code.gs`)
- **Causa Raíz Resuelta:** Cuando en una misma fecha/producto existían varias filas en Google Sheets (ej. `22/10/2026 | Caribe Cavasa | Hueso Blanco`: `1.335` + `1.210` + `1.210,9` = `3.755,9 Kg`), `recMeta[key]` conservaba solo el último ID (`1.210,9 Kg`), por lo que pulsar `Igualar a Proveedor` sobrescribía `1.210,9 -> 1.210,9` sin tocar los 2 duplicados.
- **Solución en `CONCILIADOR.html` (`v1.9.13`):**
  - `recMeta[key].filas` ahora registra todas las filas de Sheets que integran cada celda agrupada.
  - `expandirOperacionesMultiFila()` descompone automáticamente cualquier `DESVIACION` multi-fila conservando la fila más cercana al peso del proveedor, emitiendo `ELIMINAR` explícito por ID para los duplicados sobrantes (y ajuste solo si la fila conservada aún difiere), mostrando el desglose exacto en el modal de confirmación.
  - `ejecutarSincronizacionNovedades` y `confirmarYEliminarNovedadInmediata` envían cada `ELIMINAR` de forma secuencial para evitar corrimiento de índices incluso en implementaciones previas del Webhook, seguido de `sincronizarSheetsYReconciliarEnVivo()`.
- **Blindaje en `Code.gs`:** En `aplicarNovedadesConciliacionSheet`, tras `sheet.deleteRow(rowToDelete)` se decrementa `targetRow` y se re-indexa `idRowIndexMap`; además, en `AJUSTAR_PESO` se omite escribir notas redundantes en `Observaciones` cuando `|prevKg - kgTarget| < 0.001`.

### 49. Inclusión de Meses Intermedios en Rango del Informe de Materia Prima (`CONCILIADOR.html v1.9.14`)
- **Causa Raíz Resuelta:** En `exportarInformeAnualMateriaPrima()`, el rango de fechas agregaba únicamente el mes inicial (`fechaDesde`) y el mes final (`fechaHasta`) a `selectedMonths` (`Set`), omitiendo los meses intermedios (ej. al consultar de `01/08/2026` a `31/10/2026` exportaba solo `AGOSTO` y `OCTUBRE`, saltándose `SEPTIEMBRE`).
- **Solución Implementada (`CONCILIADOR.html v1.9.14`):**
  - Se reemplazó el `Set` de dos puntos por iteración continua mes a mes desde `(startYear, startMonth)` hasta `(endYear, endMonth)` inclusive (`periodosToExport`), soportando rangos dentro del mismo año y multi-año, así como orden invertido.
  - En los meses dinámicos de `rawData`, se utiliza `parseDate(row.FECHA)` (ampliado para tolerar `DD/MM/YYYY`, `YYYY/MM/DD`, `YYYY-MM-DD` y `DD-MM-YYYY`) validando coincidencia exacta de mes **y año** (`(rowDate.getMonth() + 1) === m && rowDate.getFullYear() === pYear`).
  - Nombres de archivo acotados (`<= 4` meses listados completos como `INFORME_MATERIA_PRIMA_AGOSTO_SEPTIEMBRE_OCTUBRE_2026.xlsx`, y rango compacto `MES_INICIO_A_MES_FIN` para rangos largos).


### 46. Integración de `LISTA_DE_PRECIOS2.xlsx` (103 Filas, Vigencia `2026-11-23`) e Inactivación de `ACEITE` (`v1.9.12`)
- **Alcance y Reglas Confirmadas (`Code.gs`):**
  - Constante `LISTA_PRECIOS2_NOV23_2026` con **103 filas** (18 proveedores, 20 pestañas válidas, omitiendo `Jairo Varela` hasta confirmar ruta): `Districarnes LG` y `La Cosecha de Mi Tierra` solo `HUESO BLANCO = $200`; los demás 16 proveedores (incluyendo `Ciudad del Campo` general en ambas Rutas 2 + sedes `Granahorrar`, `Surtimercar`, `Punto Rojo`) actualizan `HUESO BLANCO = $200` y `HUESO DE CERDO = $200`, `SEBO EN RAMA = $900`, `DESPERDICIO = $50`, más `MANTECA = $2.500` en `Carnicos La Fama` y `Yénifer Díaz`, y `PIEL POLLO = $50` en `La Esperanza`.
  - **Inactivación de `ACEITE`:** En `Carnicos La Fama` y `Yénifer Díaz (Villagorgona)`, `ACEITE` pasa a `Inactivo` (incluyendo fila previa `2026-01-01` cuando `hoy >= 2026-11-23`).
  - **Retiro enero 2027:** Los 7 proveedores siguen `Activo` hoy con nota `Retirar desde 2027-01-01 (Último día: 31/12/2026)` en `Observaciones`.
  - **Idempotencia y Menú:** `ejecutarAplicarListaEspecifica_`, endpoint `action=aplicarListaPrecios2Nov23` (`doGet`/`doPost`), respaldo `Tarifas_Backup_PreLista2_YYYYMMDD`, menú `📊 Conciliador > 📅 Cargar Lista de Precios 2 (23/Nov/2026)` y suite E2E `10/10 PASS`.

### 50. Unificación de Versiones y Sincronización Total de Badges PWA (`v1.9.13`)
- **Diagnóstico y Causa Raíz:** En las versiones 1.9.11 y 1.9.12 se actualizaron el Service Worker y el bundle JS/CSS, pero se omitió actualizar las etiquetas visibles de versión en `index.html` (líneas 67, 151, 154, 481, 484 y 761) y las URLs de redirección forzada en `app.js` (`forzarActualizacionApp`), las cuales permanecían ancladas en `v1.9.10`. Al pulsar los botones de actualización, el navegador recargaba forzosamente con `?v=1.9.10`, manteniendo la percepción de versión desactualizada.
- **Corrección Integral:**
  - `index.html`: Badges de cabecera de Conductor y Administrador, botón de acceso, footer y tags de versión unificados a `v1.9.13`.
  - `app.js`: Redirección en `forzarActualizacionApp`, recarga diferida post-comprobante y registro de Service Worker alineados a `?v=1.9.13`.
  - `sw.js`: Bumping de caché a `proteinagro-v1.9.13` para forzar la purga y activación inmediata en todos los dispositivos de campo y cabina.

### 51. Blindaje Anti-Expulsión de Sesión y Pérdida de Datos al Tomar Foto en Celular (`v1.9.14`)
- **Diagnóstico y Causa Raíz:**
  - En dispositivos móviles con poca memoria RAM libre o cámaras de alta resolución (48–50 MP), al abrir la cámara nativa (`#factura-foto-input` con `capture="environment"`) el sistema Android suspende/cierra el proceso en segundo plano de Chrome/PWA (Low-Memory Killer), o la pestaña colapsa al decodificar la imagen cruda mediante `FileReader.readAsDataURL(file)` (~15–35 MB Base64 adicionales en el heap JS).
  - Como la sesión del conductor (`proteinagro_current_driver`) vivía únicamente en `sessionStorage` y las materias primas en RAM JS, al recargar la página enviaba al conductor al Login (**"lo saca"**) y borraba los registros en curso.
- **Solución en 4 Capas (`app.js`, `index.html`, `sw.js`):**
  1. **Sesión Persistente en `localStorage` + `sessionStorage`:** `entrarComoConductor` persiste conductor y rol en ambos almacenamientos; `DOMContentLoaded` restaura desde `sessionStorage || localStorage`; `logout()` explícito limpia ambos almacenamientos y el formulario.
  2. **Auto-Guardado y Restauración de Borrador (`proteinagro_draft_recoleccion`):** `guardarBorradorRecoleccionEnCurso()` y `restaurarBorradorRecoleccionEnCurso()` respaldan en tiempo real (y justo antes de abrir cualquier cámara / al ocultarse la app `pagehide`/`visibilitychange`) Ruta, Proveedor, Punto/Sucursal, `collectedProducts`, `currentProduct`, `#kilos`, `#factura-numero`, `#factura-valor`, `#observaciones`, fotos comprimidas (`capturedFacturaPhoto`, `capturedSoportePhoto`) y estado abierto de `#modal-novedad` (con expiración TTL de 12 h y tolerancia a `QuotaExceededError`). También se blindaron `populardropdownSucursales(..., true)`, `populardropdownProveedoresPorRuta`, `renderDynamicRoutes` y `renderDynamicDrivers` para que sincronizaciones asíncronas de Sheets no borren valores recién restaurados.
  3. **Compresión de Foto Ligera en RAM (`comprimirImagenDesdeArchivo`):** Reemplazo de `FileReader.readAsDataURL` en los 3 capturadores (`#factura-foto-input`, `#evidencia-foto-input`, `#novedad-foto-input`) por `URL.createObjectURL(file)` + `URL.revokeObjectURL()` inmediato y liberación explícita del canvas temporal (`canvas.width = 0; canvas.height = 0`).
  4. **Bloqueo de Recarga del Service Worker Durante Cámara:** Bandera `isCameraCaptureInProgress` + `lastCameraOpenTimestamp` y ampliación de `tieneCapturaActivaSinGuardar()` (incluyendo proveedor/punto seleccionado, campos de factura y `#modal-novedad`), evitando `reg.update()` y recargas durante captura activa. Bumping global a `v1.9.14`.
- **Verificación:** `node -c app.js`, `node -c sw.js` y suite E2E `7/7 PASS` simulando muerte del proceso Android con destrucción total de `sessionStorage` + RAM, sincronización asíncrona posterior y manejo de cuota.

### 52. Separación Estricta por Sucursal/Punto en Conciliación Multi-Sede (`CONCILIADOR.html v1.9.15`)
- **Diagnóstico y Causa Raíz:** Al conciliar proveedores multi-sede en modo consolidado (ej. **Caribe** el `05/11/2026` en `DESPERDICIO`: *Puerto Tejada Punto 2* `92,6 Kg` + *Puerto Tejada Centro* `93,0 Kg` + *Villa Rica Caribe* `160,0 Kg`), el motor agrupaba por `fecha||producto` sin distinguir `PUNTO/SUCURSAL`, sumando los 3 puntos (`345,60 Kg`) y sobrescribiendo la sucursal con la última fila leída (`Villa Rica Caribe`). Además, pulsar *Eliminar* sobre ese sobrante podía afectar las 3 sedes a la vez.
- **Solución Implementada (`CONCILIADOR.html v1.9.15`):**
  - Se agregó `_filaIdx` a cada registro en `recIndividuales` y `recMeta[key].filas` (preservando `ruta`, `conductor`, `precio`, `punto` e `id` individuales) y el helper `agruparFilasPorSucursal()`.
  - **Pasada 5 (Sobrantes):** Desglosa automáticamente cada sucursal en su propia fila independiente (`Puerto Tejada Centro: 93,00`, `Puerto Tejada Punto 2: 92,60`, `Villa Rica Caribe: 160,00`), garantizando que *Eliminar* / *Reclasificar* operen exclusivamente sobre los IDs de esa sede.
  - **Pasada 2 (Cruce Mismo Día):** Cuando existen varias sedes en la misma fecha, prioriza coincidencia por nombre de sucursal o peso individual antes de consolidar; si el cruce es parcial sobre una sede, libera las demás sedes para que aparezcan desglosadas individualmente como sobrantes. Si realmente corresponde a la suma consolidada, etiqueta explícitamente todas las sedes (`Sede A + Sede B`).
  - **Orden y Búsqueda en Matriz:** `obtenerEstructuraMatrizConciliacion` ordena secundariamente por `sucursal` y `filtrarTablaResultados` permite filtrar también por nombre de sucursal (`puntoDoc`).

### 53. Modo de Conciliación por Número de Factura para Caribe (Excel + PDF — `CONCILIADOR.html v1.9.16`)
- **Diagnóstico y Causa Raíz:** La relación de cobro de **Caribe** no incluye columna de `Punto/Sucursal` ni `Kilos`, únicamente `Fecha | Número de factura | Descripción | Valor (COP)`, agrupando varias materias en una sola factura (ej. `16FD21121`: `HUESO BLANCO, DESPERDICIO` = `$109.690`). El motor anterior intentaba inventar kilos dividiendo `Valor / 120` e ignoraba `NUMERO_FACTURA` de Google Sheets.
- **Solución Implementada (`CONCILIADOR.html v1.9.16`):**
  - **Soporte Dual Excel + PDF:** En `procesarArchivoPDF` se añadió el bloque `B2` para tablas PDF de 4 columnas (`Fecha | Número de factura | Descripción | Valor COP`); en `ejecutarConciliacionUniversal` se corrigió el regex con tilde (`DESCRIPCI[OÓ]N`) y se activó automáticamente `esRelacionFacturasSinKg` al detectar `Factura + Valor` sin columna `Kg` (suprimiendo la división falsa por `120`).
  - **Motor Forense por Factura en 4 Pasadas (Tolerancia `±$500 COP` / `±1%`):**
    1. *Pasada F1 (Cruce Directo por `NUMERO_FACTURA`):* Agrupa todas las materias de Sheets que comparten el mismo `NUMERO_FACTURA`, suma su `VALOR` total, resuelve automáticamente la **Sucursal** y el enlace a **`Foto_Factura`** desde Sheets, y valida dentro de tolerancia (`±$500` / `±1%`).
    2. *Pasada F2 (Rescate Inteligente Fecha + Valor + Materia):* Rescata recolecciones de Sheets donde el conductor omitió digitar el N° de factura (`🟢 Conciliada 🔗 Sin N° Factura`) o cometió un error tipográfico en el mismo día y valor (`🟡 Revisar N° Factura`).
    3. *Pasada F3 (Facturas Pendientes — 🟠):* Facturas cobradas por Caribe sin coincidencia en Sheets.
    4. *Pasada F4 (Sobrantes en Plataforma — 🔵):* Recolecciones en Sheets no cobradas, separadas por factura o por `(Fecha, Sucursal)`.
  - **UI, Portapapeles y Exportación `.xlsx`:** KPIs en `$ COP`, tabla dedicada con columna `N° FACTURA`, `SUCURSAL (SHEETS)`, desglose de materias/kilos, botón `📷 Ver Factura`, buscador por factura/sucursal y acta `.xlsx` con 3 pestañas (`Conciliación Facturas`, `Novedades y Pendientes`, `Detalle Kilos Sheets`).

### 54. Soporte Caribe 3 Columnas Sin Descripción, Opción A Dual (`Valor Factura` vs `Kg×Tarifa`) y Blindaje de Captura Móvil (`CONCILIADOR.html v1.9.17` & PWA `v1.9.15` - 01/12/2026)
- **Diagnóstico Forense:**
  - Los reportes de Caribe de 3 columnas (`Fecha | Factura | Valor`, sin `Descripción` ni `Kg`, e incluso sin fila de encabezado) no activaban `esRelacionFacturasSinKg = true` (que exigía `cProd !== -1` y el texto `DESCRIPCIÓN` en PDF), cayendo en la tabla por kilos con 61 sobrantes falsos.
  - En Google Sheets, varias facturas cuadraban 100% en `VALOR_FACTURA` digitado por el conductor (Col P) pero diferían en `SUM(Kg × Precio)` (Col L) por doble captura (`01FJ-42919`, `03FH-51646`), tarifa (`Gordana $2.000` vs `$1.300`) o N° de factura mal digitado (`"5"` para `09FF-15413` con `$104.700`).
  - En la PWA (`app.js` / `index.html`), `#factura-valor` usaba `type="number"` con `parseFloat(rawValor)`, truncando el separador de miles colombiano (`"32.270"` ➔ `32`, `"104.700"` ➔ `105`, `"8.225"` ➔ `8`).
- **Solución Implementada (`CONCILIADOR.html v1.9.17`):**
  - **Parser 3 Columnas (Excel + PDF + Sin Encabezado):** Activación automática de `esRelacionFacturasSinKg` cuando existe `(Fecha + Factura + Valor)` sin `Kg` (con o sin `Descripción` o encabezado), usando `getExcelCellMoney()` para `$39.820` / `$1.104.700` y ampliando el bloque PDF `B2`. Auto-rescate del proveedor por coincidencia de `NUMERO_FACTURA` en `rawData`.
  - **Criterio Opción A (F1 + F2B + `crearObjetoNovedad`):**
    - F1 compara `valorSistema` (`SUM(Kg × Precio)`) y `valorFacturaDigitado` (Col P): cuando `valorFacturaDigitado` cuadra dentro de tolerancia pero `valorSistema` difiere, clasifica como `🟡 Factura Cuadrada (Revisar Kg/Tarifa)` en *Desviaciones* mostrando ambos valores y alertando automáticamente **doble captura** (`recIdsSet.size >= 2`).
    - F2B amplía el rescate de errores tipográficos (ej. `"5"` ➔ `09FF15413`) comparando contra `valorSistema` **y** `valorFacturaDigitado` en rango `D±2`.
    - `crearObjetoNovedad` preserva `fotoFactura`, `desgloseSheets`, `detalleSheets`, `valorFacturaDigitado`, `cantRegistrosId` y `alertaDobleCaptura`, reflejándose como badges en la UI y columna `VALOR FACT. CONDUCTOR ($)` en el acta `.xlsx`.
- **Blindaje Preventivo PWA (`app.js`, `index.html`, `sw.js` `v1.9.15`):**
  - `#factura-valor` pasa a `type="text" inputmode="numeric"` y usa `parsePrecioMonedaCliente()` tanto en guardado como en `evaluarDiscrepanciaFacturaCaribe()`, con alerta si `< $1.000 COP`.
  - Normalización automática a mayúsculas en `#factura-numero`, exigencia de mínimo 5 caracteres alfanuméricos y advertencia de posible factura duplicada en el mismo día (`recolecciones_backup`). Caché PWA `proteinagro-v1.9.15`.

### 55. Corrección Interactiva 1-Clic en Modo Factura y Sincronización Verificada Inmune a Caché (`CONCILIADOR.html v1.9.18` & `Code.gs` - 01/12/2026)
- **Objetivo:** Permitir corregir cualquier desviación, doble captura, error de N° de factura, reclasificación de materia/tarifa, sobrante o factura faltante directamente desde la tabla del Conciliador (`modo: 'FACTURA'`) sin abrir Google Sheets, verificando y refrescando en vivo tras cada cambio.
- **Acciones Integradas en `modo: 'FACTURA'` (`CONCILIADOR.html v1.9.18`):**
  - **`⚖️ Igualar a Proveedor` (`abrirAsistenteIgualarFactura` / `ejecutarPlanIgualarFactura`):** Analiza automáticamente las filas de Sheets agrupadas en la factura: detecta dobles capturas por subconjunto óptimo de IDs (`🗑️ Eliminar duplicado`), sugiere reclasificación `GORDANA ➔ SEBO EN RAMA ($1.300)` cuando mejora el cuadre en Caribe, calcula el ajuste exacto de Kilos (con botón `⚖️ Cuadrar aquí` por línea y totalizador en tiempo real) y actualiza `N° de Factura` / `Valor_Factura` preservando el 100% de renglones hermanos (`enviarUpdateRecoleccionASheets`).
  - **`🔄 Reclasificar` (`togglePanelDetalleFactura`):** Panel inline por renglón para editar `N° de Factura` (incluyendo selector rápido de facturas pendientes en *Sobrantes*), cambiar materia prima, editar Kilos (`✓ Guardar`), recalcular precio oficial desde `Tarifas` (`💲 Tarifa`) o borrar una línea individual (`🗑️`).
  - **`🗑️ Eliminar` (`confirmarYEliminarGrupoFactura`):** Elimina secuencialmente las filas erróneas/sobrantes de la factura en Google Sheets.
  - **`➕ Registrar en Sheets` (`ejecutarRegistroFacturaFaltante`) y `🔗 Guardar N° Factura` (`guardarNumFacturaFaltanteEnSheets`):** Inserta facturas pendientes con sucursal/materia/kilos auto-sugeridos o asigna el N° de factura faltante en 1 clic.
- **Sincronización en Vivo Inmune a Caché (`sincronizarSheetsYReconciliarEnVivo` & `Code.gs`):**
  - Tras cualquier mutación (`origenTexto !== 'Manual'`), consulta **primero** `action=getRecolecciones` en el Webhook de Apps Script (lectura directa `SpreadsheetApp` sin el retraso de caché de 2–5s de GViz) y preserva la pestaña activa (`mostrarResultadosConciliacion(!esCargaInicialArchivo)`).
  - En `Code.gs`, se añadió `SpreadsheetApp.flush()` y soporte de `forzarFactura` / `valorFactura` en `aplicarNovedadesConciliacionSheet`.
- **QA:** Suite E2E `test_caribe_interactive_v1918.js` (`9/9 PASS`, salida `0`) validando todas las mutaciones contra simulador de `Code.gs` y verificación en vivo post-cambio.

### 56. Paridad Total de Corrección Interactiva para Todos los Proveedores (Modo Matriz — `CONCILIADOR.html v1.9.19` - 01/12/2026)
- **Objetivo:** Extender al 100% de proveedores en Modo Matriz las capacidades interactivas de corrección directa y sincronización verificada en vivo de `v1.9.18`, sin necesidad de abrir Google Sheets.
- **Mejoras Implementadas (`CONCILIADOR.html v1.9.19`):**
  - **Editor por Línea en `🔄 Reclasificar` (`DESVIACION` y `SOBRANTE`):** Sustituye el selector simple por un panel completo sobre las filas reales (`obtenerFilasEditablesMatriz`): permite cambiar **Materia Prima**, editar **Kilos** con botón rápido **`⚖️ Cuadrar`** (en desviaciones), guardar (`✓ Guardar`), recalcular tarifa oficial desde `Tarifas` (`💲 Tarifa`), eliminar una fila específica (`🗑️`), y reasignar **Fecha y Sucursal** (`💾 Mover Fecha/Sede` vía `enviarUpdateRecoleccionASheets`), con totalizador en vivo (`actualizarPreviewEdicionMatriz`).
  - **Seguridad Multi-Fila y Lotes:** `reclasificarNovedadInmediata` separa ahora por fila individual cuando `filasSistema.length > 1` (evitando sobrescribir un registro con la suma de dos viajes); `PASADA 0C` (lotes) y `recIndividuales` preservan `filasSistema`, `ruta`, `conductor` y `precio`.
  - **Editor en Faltantes (`🟠`):** Se mantiene `➕ Registrar en Sheets` (1-clic) y se añade `✏️ Editar` (`togglePanelEditFaltanteMatriz` / `ejecutarRegistroFaltanteEditadoMatriz`) para personalizar Fecha, Sucursal, Materia, Kilos y N° de Factura antes de insertar.
  - **Autodetección de Nombres con Guion Bajo:** `autodetectarProveedorYPeriodo` normaliza `_` y `-` a espacios antes de limpiar nombres de meses (ej. `Alejandro_Garay_Octubre.xlsx` ➔ `ALEJANDRO GARAY`).
  - **Sincronización Inmediata:** Todas las mutaciones actualizan `applyFilters()` en memoria y re-verifican vía Webhook `action=getRecolecciones` (`sincronizarSheetsYReconciliarEnVivo`).
- **QA:** Suites E2E `test_matriz_otros_proveedores_v1919.js` (`6/6 flujos PASS`) + `test_caribe_interactive_v1918.js` (`9/9 PASS`), ambas con salida `0`.

### 57. Blindaje de Reclasificación, Lectura de Moneda `Valor_Factura` y Vinculación de Sobrantes (`CONCILIADOR.html v1.9.20` & `Code.gs` - 01/12/2026)
- **Diagnóstico Forense (Caso `08FG47377` — Caribe Dorado, `18/11/2026`):**
  1. Un registro en **`🔵 Sobrante en Plataforma`** (`VALOR PROV: —`) no existe en la relación del proveedor bajo ese número de factura; reclasificar materia o kilos actualiza Google Sheets, pero el registro continúa como `Sobrante` hasta vincular/corregir el **N° de Factura**, mover **Fecha/Sede** o eliminarlo.
  2. `guardarEdicionLineaFactura`, `eliminarLineaIndividualFactura`, `confirmarYEliminarGrupoFactura`, `ejecutarPlanIgualarFactura` y `eliminarLineaIndividualMatriz` mostraban `✅` aunque `Code.gs` respondiera `actualizados: 0` (`NO_ENCONTRADO*`).
  3. `actualizarEstadoLocalTrasSincronizacion` (`RECLASIFICAR`) no actualizaba `recExistente.KG` al modificar materia y kilos en el mismo paso.
  4. `obtenerRecoleccionesHttp` en `Code.gs` (`row[15]`) y `procesarTablaGviz` en `CONCILIADOR.html` truncaban separadores de miles colombianos en texto (`"$24.000"` ➔ `24`, `"$3.000"` ➔ `3`), y el panel prellenaba `24` en `inpValFac_` en lugar de `$122.365`.
  5. El selector `⚡ Vincular a factura...` en *Sobrantes* solo listaba `🟠 Pendientes`, ocultándose cuando la factura destino ya figuraba en `🟡 Desviaciones`.
- **Solución Aplicada:**
  - **`Code.gs`:** `obtenerRecoleccionesHttp` usa `parsePrecioMoneda()` en `precio`, `valor` y `valorFactura`; `parsePrecioMoneda` limpia el prefijo `COP`; y `buscarFilaObjetivoConciliacion()` unifica la búsqueda con `ID.trim()`, `productosCoinciden` y desempate por `kilosSistema` entre `DESVIACION`, `RECLASIFICAR` y `ELIMINAR`.
  - **`CONCILIADOR.html` (`v1.9.20`):** Validación estricta `validarDetallesRespuestaSheets()` contra `NO_ENCONTRADO*`, actualización de `KG` + `VALOR` en `RECLASIFICAR`, parser compartido `parseMonedaTextoCliente()` en GViz y Webhook, prellenado inteligente de `inpValFac_` (`$122.365` si `valorFacturaDigitado < 500`), selector de vinculación agrupado (`🟠 Pendientes` + `🟡 Desviaciones`), edición de **Fecha / Sede** (`guardarFechaYSucursalGrupoFactura`) y guía contextual en paneles de *Sobrantes*.
- **QA:** `test_reclasificar_sobrante_v1920.js` (`6/6 PASS`), `test_matriz_otros_proveedores_v1919.js` (`6/6 PASS`) y `test_caribe_interactive_v1918.js` (`9/9 PASS`), todos con salida `0`.

### 58. Precio Unitario Editable por Línea y Validación "Confirmar Real (Error Prov.)" (`CONCILIADOR.html v1.9.21` & `Code.gs` - 01/12/2026)
- **Necesidad Operativa:** Casos donde la recolección física en plataforma sí es real (ej. `08FG47377` en `🔵 Sobrante en Plataforma`), pero el proveedor omitió la factura o la liquidó a un precio erróneo. No se debe eliminar ni reducir los kilos reales.
- **Solución Implementada:**
  - **`Code.gs`:**
    - `DESVIACION` (`AJUSTAR_PESO`) y `RECLASIFICAR` (`CAMBIAR_PRODUCTO`) admiten ahora `nov.precio` / `nov.precioNuevo` manual cuando `!nov.forzarTarifaOficial`, recalculando `Valor = Kilos × Precio` y anotando la trazabilidad en `Observaciones`.
    - Nuevas acciones `CONFIRMAR_REAL` y `REVERTIR_REAL` en `aplicarNovedadesConciliacionSheet` sobre `Observaciones` con la marca idempotente `[VALIDADO_REAL]`, preservando intactos Kilos, Precio y Valor en `Recolecciones`.
  - **`CONCILIADOR.html` (`v1.9.21`):**
    - Campo editable de **`Precio ($/Kg)`** integrado por renglón en Modo Factura (`inpPreDet_`), Modal `Igualar a Proveedor` (`inpPreModalFac_`) y Modo Matriz (`inpPreRow_`), con recálculo en vivo al editar valor o cambiar materia prima y botón `💲 Tarifa` preservado para restaurar tarifa oficial.
    - Botón **`✅ Confirmar Real (Error Prov.)`** en *Sobrantes* y *Desviaciones* (ambos modos), clasificando las filas confirmadas en `Conciliados` bajo el estado **`🟢 Validado Real (Error Prov.)`** y con botón **`↩️ Revertir Validación`** de 1 clic.
    - `recMeta[key].filas` en Modo Matriz preserva `observaciones` para que `esGrupoValidadoReal()` funcione de forma idéntica en todos los proveedores.
- **QA:** `test_real_and_price_v1921.js` (`6/6 PASS`), `test_reclasificar_sobrante_v1920.js` (`6/6 PASS`), `test_matriz_otros_proveedores_v1919.js` (`6/6 PASS`) y `test_caribe_interactive_v1918.js` (`9/9 PASS`), todos con salida `0`.

### 59. Depuración Quirúrgica del Menú `📊 Conciliador` en Google Sheets (`Code.gs v1.9.22` - 03/12/2026)
- **Alcance:** Retiradas exclusivamente las 3 entradas de menú en desuso dentro de `onOpen()` en `Code.gs`:
  1. `🗔 Abrir aquí en Sheets (Ventana Flotante)` (`abrirConciliadorFlotante`)
  2. `📅 Cargar Lista de Precios 23/Nov/2026 (Idempotente)` (`menuAplicarListaPreciosNov23`)
  3. `📅 Cargar Lista de Precios 2 (23/Nov/2026)` (`menuAplicarListaPrecios2Nov23`)
- **Preservación de Integridad:** Se mantienen intactas las funciones internas (`abrirConciliadorFlotante()` usada por `CONCILIADOR.html` en `recargarVersionConciliador()`, `ejecutarAplicarListaPreciosNov23_()`, `ejecutarAplicarListaPrecios2Nov23_()`, `doPost`, `abrirConciliacionDirectaFlotante`, `abrirConciliadorNuevaVentana` y demás 6 ítems del menú).
- **QA:** `verify_menu_v1922.js` (`SYNTAX_OK` + `MENU_VERIFY_OK`: 6 ítems activos, 3 separadores, 0 ítems prohibidos, funciones internas intactas) + `test_real_and_price_v1921.js` (`6/6 PASS`), salida `0`.

### 60. Filtrado Estricto de Proveedores y Puntos por Ruta + Agrupación Diaria (`PWA v1.9.16` - 10/12/2026)
- **Problema Diagnosticado (Caso Emer):** Al seleccionar otra ruta en campo (ej. entrar a `RUTA 1` haciendo realmente `RUTA 6`), la PWA mostraba todos los proveedores del catálogo bajo `🏬 OTROS PROVEEDORES DEL CATÁLOGO`, permitía un fallback cruzado en `getPuntosParaProveedor` (Pase 3), conservaba `valorPrevio` entre cambios de ruta y no validaba coherencia al enviar recolección o abrir novedades (permitiendo registrar `Alberto Millán` de `RUTA 4` o `La Montaña Pasoancho` de `RUTA 6` dentro de `RUTA 1`).
- **Solución Implementada:**
  - **Bloqueo Inicial y Agrupación Diaria de Rutas (`index.html`, `app.js`):** `#proveedor` y `#sucursal` permanecen `disabled` hasta seleccionar ruta; `rutaProgramadaParaHoy()` y `renderDynamicRoutes()` agrupan `#ruta` con `📅 RUTAS PROGRAMADAS PARA HOY` arriba y `🗺️ OTRAS RUTAS (OTROS DÍAS)` debajo (conservando libertad de selección para reemplazos).
  - **Filtrado Estricto por Ruta (`app.js`):** `populardropdownProveedoresPorRuta()` elimina `OTROS PROVEEDORES DEL CATÁLOGO` y activa `{ estrictoPorRuta: true }` en `getProveedoresParaRuta()` y `getPuntosParaProveedor()`, suprimiendo el cruce de rutas hermanas, el Pase 3 global y la re-inyección automática de `optExtra` o borradores inconsistentes (`asignarValorSelectConRespaldo(..., false)`). Cambiar de ruta limpia proveedor y bloquea sucursal.
  - **Guarda de Coherencia Bidireccional (`validarCoherenciaRutaProveedorPunto`):** Bloquea en `#recoleccion-form` (`submit`) y `#btn-abrir-modal-novedad` (`click`) cualquier combinación conocida que pertenezca a otra ruta (incluso escrita vía `OTRO` / `OTRA_SUCURSAL`), informando la ruta correcta.
  - **Cero Regresión en Admin y Cache PWA (`sw.js`, `index.html`, `app.js`):** Consultas de Admin sin ruta (`ruta === ''`) conservan vista global multi-sede; Service Worker y assets actualizados a `proteinagro-v1.9.16`.
- **QA:** `node -c app.js` / `node -c sw.js` (exit `0`), `qa_e2e_filtro_estricto_ruta.js` (`9/9 PASS`) y `qa_e2e_blindaje_camara.js` (`7/7 PASS`), todos con salida `0`.

### 61. Modo `Tester` Aislado: Solo Google Sheets, Sin Nube ni Pendientes (`PWA v1.9.17` - 10/12/2026)
- **Problema Resuelto:** Los ensayos realizados con el conductor **`Tester`** se guardaban también en **Firebase Firestore**, **Firebase Storage** y `recolecciones_backup` (`localStorage`). Al borrar las filas de prueba de Google Sheets, Auto-Sync (cada 5 min) y el botón **"🔄 Re-sincronizar Sheets"** volvían a marcarlos como registros pendientes por sincronizar.
- **Solución Implementada (`app.js`, `index.html`, `sw.js` — sin cambios en `Code.gs`):**
  - **Detector Centralizado `esConductorTester(nombre)` (`app.js`):** Normaliza Unicode/diacríticos y espacios para reconocer `Tester` / `TESTER`.
  - **Badge Diferenciador (`#conductor-session-badge`):** Al iniciar sesión como `Tester`, muestra `🧪 Modo Pruebas (Solo Sheets)` en estilo ámbar; al cerrar sesión o entrar como conductor productivo restablece `🔒 Sesión Activa`.
  - **Persistencia Exclusiva en Google Sheets:** En `ejecutarGuardadoRecoleccion()` y en el envío del modal de Novedades (`initNovedadesModal()`), cuando `esModoTester === true` se omiten Firebase Storage, Firebase Firestore y `recolecciones_backup` (`localStorage`), enviando únicamente por Webhook a Google Sheets (`enviarAGoogleSheets`) y mostrando el Comprobante Digital en pantalla.
  - **Exclusión en Motores de Sincronización:** `sincronizarPendientesAGoogleSheets()` y `resincronizarTodoAGoogleSheets()` excluyen cualquier registro con `esConductorTester(item.conductor)`, evitando que ensayos previos en Firestore o `localStorage` reaparezcan como pendientes.
  - **Caché PWA:** Service Worker y etiquetas actualizados a `proteinagro-v1.9.17`.
- **QA:** `node -c app.js` / `node -c sw.js` (exit `0`), `qa_e2e_modo_tester.js` (`6/6 PASS`), `qa_e2e_filtro_estricto_ruta.js` (`9/9 PASS`) y `qa_e2e_blindaje_camara.js` (`7/7 PASS`), todos con salida `0`.

### 62. Blindaje Anti-`Sin Ruta Asignada` y Conductor Vacío + Saneamiento Retroactivo (`Code.gs v1.9.23` & `CONCILIADOR.html v1.9.22` - 15/12/2026)
- **Diagnóstico y Causa Raíz:**
  1. `actualizarRecoleccionSheet` en `Code.gs` preservaba en `prevMeta` fecha, proveedor, GPS, factura y soporte, pero **no preservaba `ruta` (`row[2]`), `conductor` (`row[3]`) ni `punto` (`row[5]`)**. Al actualizar registros desde el Conciliador (`action=updateRecoleccion`) sin esos campos completos, `Code.gs` borraba las filas y reinsertaba el registro con `Sin Ruta Asignada` y `Conductor` vacío (explicando los registros reales del 12/11 y 18/11).
  2. `INSERTAR_FALTANTE` en `aplicarNovedadesConciliacionSheet` (`Code.gs`) insertaba `homologarRuta('') -> 'Sin Ruta Asignada'` y `conductor: ''` al registrar faltantes (`12:00:00`) sin consultar `Puntos_Rutas`.
  3. `guardarRecoleccionSheet` aceptaba filas sin conductor y sin auto-resolución de ruta.
- **Solución Implementada:**
  - **`Code.gs` (`v1.9.23`):**
    - `prevMeta` en `actualizarRecoleccionSheet` ahora preserva siempre `ruta`, `conductor` y `punto` válidos antes de reemplazar las filas.
    - Helpers `cargarMapaPuntosARuta_(ss)` y `resolverRutaOficial_(mapa, proveedor, punto)` para auto-resolver la ruta oficial desde `Puntos_Rutas` en `guardarRecoleccionSheet`, `actualizarRecoleccionSheet` e `INSERTAR_FALTANTE`.
    - `guardarRecoleccionSheet` rechaza capturas de campo sin conductor (`Conductor obligatorio`) y asigna `Conciliación Admin` únicamente a registros originados en el Conciliador.
    - Función de saneamiento `repararFilasSinRutaYConductor(ss)` (y endpoint `action=repararSinRutaYConductor`) con respaldo previo automático `Recolecciones_Backup_PreRepRuta_YYYYMMDD`, recuperando rutas desde `Puntos_Rutas` y conductores reales del mismo día/ruta en `Recolecciones` (o `Conciliación Admin` para faltantes de conciliación).
  - **`CONCILIADOR.html` (`v1.9.22`):** `enviarUpdateRecoleccionASheets` recopila `ruta` y `conductor` válidos de cualquiera de las filas del ID y resuelve la ruta desde el historial en `rawData` antes de enviar `updateRecoleccion`.
- **QA:** `test_blindaje_ruta_v1923.js` (`Code.gs` + `CONCILIADOR.html` sintaxis OK, `resolverRutaOficial_`, `repararFilasSinRutaYConductor` y bloqueo de conductor vacío: `ALL TESTS PASSED`).

### 63. Saneamiento de Catálogo de Materias Primas y Unión de Tarifas Generales por Sede (`PWA v1.9.19` & `Code.gs v1.9.24` - 17/12/2026)
- **Problema Diagnosticado (`Supertienda Cañaveral -> Cañaveral Villagorgona 2` y sedes hermanas):**
  1. Existía una fila corrupta en la pestaña en vivo `Tarifas` (`"RUTA 5: Palmira / Villagorgona / Carmelo","Supertienda Cañaveral","Cañaveral Villagorgona 2","Visita Fallida: Sin Materia Prima Disponible (0 Kg)","$0","Activo","","2026-12-01"`) que se inyectaba como botón de materia prima y entraba a `productosOficialesSheets` / `localStorage`.
  2. `getProductosPorProveedor(provRaw, puntoRaw)` en `app.js` devolvía exclusivamente `MAPA_PROVEEDOR_PRODUCTOS[kProv + "|" + kPunto]` cuando existía al menos una fila puntual por sede, eclipsando por completo las 7 materias generales de `Supertienda Cañaveral` (`CALAMBOMBO DE CERDO`, `DESPERDICIO`, `GORDANA`, `HUESO BLANCO`, `HUESO DE CERDO`, `PIEL POLLO`, `SEBO EN RAMA`) en `Cañaveral Villagorgona 2`, `Villagorgona 1` y más de 15 sucursales más.
- **Solución Implementada:**
  - **`app.js` (`v1.9.19`):**
    - Nuevos filtros `esProductoValidoCatalogo()` y `limpiarListaProductosCatalogo()` que rechazan cadenas no productivas (`VISITA FALLIDA`, `SERVICIO CANCELADO`, `CLIENTE CANCELA`, `SIN MATERIA PRIMA`, `NOVEDAD`, `(0 KG)`) al iniciar `localStorage` (`proteinagro_proveedor_productos`), en `registrarProductoEnMapaLocal()`, `renderDynamicProducts()`, `sincronizarCatalogosDesdeGviz()` y `cargarCatalogosDesdeSheets()`.
    - Nuevo mapa `MAPA_PROVEEDOR_PRODUCTOS_GENERALES` poblado desde filas sin sede específica (`Punto_Sucursal` vacío) y unión inteligente en `getProductosPorProveedor()` (`baseList + puntoProds`), preservando el aislamiento estricto de `PUNTOS_CATALOGO_INDEPENDIENTE` (`cavasa`, `santaelena`, `sevillanasantaelena`, `canaveralmatadero`).
  - **`Code.gs` (`v1.9.24`):** Helper `esProductoValidoCatalogo_()` filtrando tanto la hoja `Productos` como la hoja `Tarifas` en `doGet`.
  - **`index.html` & `sw.js`:** Cache y referencias actualizadas a `proteinagro-v1.9.19`.
- **QA:** `node -c app.js` / `node -c sw.js` (`exit 0`), `qa_e2e_catalogo_productos_tarifas.js` (`5/5 PASS`), `qa_e2e_modo_tester.js` (`6/6 PASS`), `qa_e2e_filtro_estricto_ruta.js` (`9/9 PASS`) y `qa_e2e_blindaje_camara.js` (`7/7 PASS`), todos con salida `0`.

### 64. Soporte de Tarifas de $10/Kg sin Multiplicación por 1.000 (`Conciliador v1.9.23` & `Code.gs v1.9.25` - 17/12/2026)
- **Problema Diagnosticado:**
  - Con la entrada de las nuevas tarifas de **Supertienda Cañaveral** vigentes desde el `2026-12-01` (`DESPERDICIO $10/Kg` y `PIEL POLLO $10/Kg`), la heurística heredada `if (precio > 0 && precio < 20) precio = Math.round(precio * 1000)` y `if ((!val || val < kg * 50) ...)` multiplicaba el precio real de `$10` por `1.000` convirtiéndolo en `$10.000/Kg` y sobrescribía el `VALOR` total al leer los datos en el Conciliador y Apps Script.
  - Adicionalmente, al usar el Gestor de Tarifas en modo por defecto (`Solo desde fecha de vigencia`), no se reliquidaban las recolecciones ya registradas desde el `01/12/2026`, lo que dejó 86 filas de diciembre en `Recolecciones` con `Precio` actualizado manualmente en columna K pero con `Valor` anterior en columna L, y filas de `Tarifas` sin cobertura general (`2026-12-01`) para todas las sedes.
- **Solución Implementada:**
  - **`CONCILIADOR.html` (`v1.9.23`):** Actualizados los 8 puntos de normalización de precio/valor (`procesarTablaGviz`, `procesarRespuestaWebhook`, `fetchData`, `preciosPlataforma`, `MATRIX`, `VERTICAL`, `recPreciosDia`) cambiando el umbral `< 20` a `< 10` (preservando la corrección de decimales tipo `1.8 -> 1800`, `2 -> 2000`) y el umbral `kg * 50` a `kg * Math.min(precio * 0.5, 50)` con redondeo a 2 decimales.
  - **`Code.gs` (`v1.9.25`):** Misma corrección en `obtenerDatosParaConciliador()` para que el envío inicial en servidor respete tarifas desde `$10/Kg`.
- **QA:** Validación sintáctica `vm.Script` en los 8 bloques `<script>` de `CONCILIADOR.html` y en `Code.gs`, más pruebas unitarias verificando `10 -> 10` (`217.6 Kg -> $2.176`), `1.8 -> 1800` y `2 -> 2000` (`ALL PASSED`).
- **Ejecución y Saneamiento en Vivo (`17/12/2026`):**
  - Aplicadas vía Webhook (`action=actualizarTarifasMasivo`, vigencia `2026-12-01`, `Todas las sedes`, rango `2026-12-01` a `2026-12-17`) las tarifas oficiales: `DESPERDICIO $10`, `PIEL POLLO $10`, `HUESO BLANCO $200`, `GORDANA $1.800`, `SEBO EN RAMA $900`, `HUESO DE CERDO $150`:
    - `Supertienda Cañaveral` (`27` destinos): `130` nuevas, `32` actualizadas, `48` recolecciones reliquidadas (`$1.667.694` ➔ `$914.451`).
    - `Supertienda Cañaveral - Frigorivalle` (`2` destinos): `7` nuevas, `5` actualizadas, `51` recolecciones reliquidadas (`$27.505.450` ➔ `$23.504.270`).
  - Respaldos generados en Sheets: `Tarifas_Backup_20261217` y `Recolecciones_Backup_PreReliq_20261217`.
  - Verificación en vivo post-cierre: `105` filas de diciembre en `Recolecciones` con `0` descuadres (`Precio` vs `Valor`), fila corrupta `Visita Fallida` eliminada de `Tarifas` (`749` filas totales, `0` corruptas via `action=getTarifas`) y `Code.gs v1.9.25` desplegado en Apps Script.

---

## 📦 3. Procedimientos de Respaldo y Despliegue

1. **Despliegue Web:** Cualquier cambio en `app.js`, `index.html`, `styles.css` o `sw.js` se sube con `git add .`, `git commit` y `git push origin main`. Vercel compila y publica en menos de 10 segundos.
2. **Despliegue Apps Script:** Si se modifica `Code.gs`, el usuario debe pegarlo en el editor de Google Sheets (*Extensiones > Apps Script*) e implementar una nueva versión del Webhook (*Implementar > Administrar implementaciones > Nueva versión*).
3. **Copias de Seguridad:** Mantener siempre actualizados los directorios `PROTEINAGRO_Backup_vX.X.X` y archivos comprimidos `.zip` con todos los activos del proyecto.

---

## 🤖 4. Directiva de Automatización Proactiva (Cierre Autónomo)

> **Regla de Oro:** El usuario **NUNCA debe tener que pedir** *"guarda, backup, memoria ya sabes qué hacer"*.

Al completar y verificar con éxito cualquier corrección, cambio de código o nueva funcionalidad, el agente **DEBE ejecutar automáticamente y en ese mismo turno** el protocolo integral:
1. **Actualización de Memoria:** Registrar los cambios técnicos en [`GEMINI.md`](./GEMINI.md) y [`PROYECTO.md`](./PROYECTO.md).
2. **Generación de Respaldos:** Crear la carpeta `PROTEINAGRO_Backup_vX.X.X` y el archivo comprimido `PROTEINAGRO_BACKUP_vX.X.X_...zip` en la raíz.
3. **Despliegue Inmediato:** Realizar `git add`, `git commit` descriptivo y `git push origin main` para publicación en Vercel.
4. **Entrega Final:** Presentar al usuario la solución ya probada junto con la confirmación de que todo quedó respaldado, versionado y desplegado.

> **v1.9.2 (complemento):** Retirado por completo el menu `🚀 ProteinAgro` de `onOpen()`. En Sheets solo queda el menu `📊 Conciliador`. Las funciones de mantenimiento (`homologarRutasYLimpiarSheet`, `liquidarRecoleccionesPendientes`, `restaurarEncabezadosPuntosRutas`, `garantizarEstructuraColumnasFactura`) siguen en el codigo porque las usan internamente el webhook y `doGet`.

