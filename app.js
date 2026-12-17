// Interruptor maestro de pausa del servicio (true = "Cuenta en pausa" | false = Operación normal)
const CUENTA_EN_PAUSA = false;

function aplicarEstadoCuentaEnPausa() {
    if (!CUENTA_EN_PAUSA) return false;
    const pauseOverlay = document.getElementById('pause-overlay');
    const loginOv = document.getElementById('login-overlay');
    const drvView = document.getElementById('driver-view');
    const admView = document.getElementById('admin-view');
    if (loginOv) loginOv.style.display = 'none';
    if (drvView) drvView.style.display = 'none';
    if (admView) admView.style.display = 'none';
    if (pauseOverlay) pauseOverlay.style.display = 'flex';
    return true;
}

var isAutoSyncRunning = false;
// === CONFIGURACIÓN DE FIREBASE & GOOGLE SHEETS ===
// TODO: Reemplazar con credenciales reales en producción
const firebaseConfig = {
  apiKey: "AIzaSyBRP71kzadR-FncCVPtPiF_U1bVKbYeTzs",
  authDomain: "proteinagro-cd5fe.firebaseapp.com",
  projectId: "proteinagro-cd5fe",
  storageBucket: "proteinagro-cd5fe.firebasestorage.app",
  messagingSenderId: "296591052004",
  appId: "1:296591052004:web:30add34e9cf5eb4b4030f1",
  measurementId: "G-TJ0THSF4RY"
};

// URL del Webhook de Google Apps Script para sincronización directa con Google Sheets
let GOOGLE_SHEETS_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbx4X0yiSS7Tisgyn2Xn2NuAlB9uWRwAP019Jurc4TvSyBseg3un47xA2d6o0rFs0Y5o9A/exec"; 

// Inicializar Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();
const storage = firebase.storage();

// Función auxiliar para subir firma a Firebase Storage (o mantener base64 si falla/offline)
async function subirFirmaAStorage(dataUrl, recordId) {
    if (!dataUrl || !dataUrl.startsWith('data:image')) return dataUrl;
    if (!navigator.onLine || !storage) return dataUrl;

    try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const storageRef = storage.ref().child(`firmas/${recordId}.png`);
        
        const uploadTask = storageRef.put(blob);
        const uploadPromise = new Promise((resolve, reject) => {
            uploadTask.on('state_changed', null, reject, async () => {
                const downloadURL = await storageRef.getDownloadURL();
                resolve(downloadURL);
            });
        });
        const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error("Timeout subiendo firma a Firebase Storage")), 5000)
        );

        const urlFinal = await Promise.race([uploadPromise, timeoutPromise]);
        console.log("✅ Firma subida a Firebase Storage exitosamente:", urlFinal);
        return urlFinal;
    } catch (err) {
        console.warn("⚠️ No se pudo subir firma a Storage (se mantendrá copia local):", err);
        return dataUrl;
    }
}

// Función auxiliar para subir foto de evidencia de novedad a Firebase Storage
async function subirEvidenciaNovedadAStorage(dataUrl, recordId) {
    if (!dataUrl || !dataUrl.startsWith('data:image')) return dataUrl;
    if (!navigator.onLine || !storage) return dataUrl;

    try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const storageRef = storage.ref().child(`novedades/${recordId}.jpg`);
        
        const uploadTask = storageRef.put(blob, { contentType: 'image/jpeg' });
        const uploadPromise = new Promise((resolve, reject) => {
            uploadTask.on('state_changed', null, reject, async () => {
                const downloadURL = await storageRef.getDownloadURL();
                resolve(downloadURL);
            });
        });
        const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error("Timeout subiendo foto de novedad a Firebase Storage")), 5000)
        );

        const urlFinal = await Promise.race([uploadPromise, timeoutPromise]);
        console.log("✅ Evidencia fotográfica subida a Firebase Storage exitosamente:", urlFinal);
        return urlFinal;
    } catch (err) {
        console.warn("⚠️ No se pudo subir foto de novedad a Storage (se mantendrá en base64 local):", err);
        return dataUrl;
    }
}

async function subirFotoFacturaAStorage(dataUrl, recordId) {
    if (!dataUrl || !dataUrl.startsWith('data:image')) return dataUrl;
    if (!navigator.onLine || !storage) return dataUrl;

    try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const storageRef = storage.ref().child(`facturas/${recordId}.jpg`);

        const uploadTask = storageRef.put(blob, { contentType: 'image/jpeg' });
        const uploadPromise = new Promise((resolve, reject) => {
            uploadTask.on('state_changed', null, reject, async () => {
                const downloadURL = await storageRef.getDownloadURL();
                resolve(downloadURL);
            });
        });
        const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Timeout subiendo foto de factura a Firebase Storage")), 5000)
        );

        const urlFinal = await Promise.race([uploadPromise, timeoutPromise]);
        console.log("🧾 Foto de factura subida a Firebase Storage exitosamente:", urlFinal);
        return urlFinal;
    } catch (err) {
        console.warn("⚠️ No se pudo subir foto de factura a Storage (se conservará Base64 comprimido):", err);
        return dataUrl;
    }
}

// Función auxiliar para subir foto de soporte de pesaje (Báscula, Cuaderno o Recibo) a Firebase Storage (v1.9.7)
async function subirFotoSoporteAStorage(dataUrl, recordId) {
    if (!dataUrl || !dataUrl.startsWith('data:image')) return dataUrl;
    if (!navigator.onLine || !storage) return dataUrl;

    try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const storageRef = storage.ref().child(`soportes_pesaje/${recordId}.jpg`);

        const uploadTask = storageRef.put(blob, { contentType: 'image/jpeg' });
        const uploadPromise = new Promise((resolve, reject) => {
            uploadTask.on('state_changed', null, reject, async () => {
                const downloadURL = await storageRef.getDownloadURL();
                resolve(downloadURL);
            });
        });
        const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Timeout subiendo foto de soporte a Firebase Storage")), 5000)
        );

        const urlFinal = await Promise.race([uploadPromise, timeoutPromise]);
        console.log("⚖️ Foto de evidencia de pesaje subida a Firebase Storage exitosamente:", urlFinal);
        return urlFinal;
    } catch (err) {
        console.warn("⚠️ No se pudo subir foto de soporte a Storage (se conservará Base64 comprimido):", err);
        return dataUrl;
    }
}

let ULTIMA_UBICACION_GPS = "0";

// Actualiza visualmente el badge de estado GPS en el formulario de recolección
function actualizarBadgeGpsFormulario(estado, texto) {
    const badge = document.getElementById('recoleccion-gps-badge');
    if (!badge) return;
    if (estado === 'ok') {
        badge.textContent = texto || '📍 GPS listo';
        badge.style.color = '#059669';
        badge.style.background = '#ecfdf5';
        badge.style.borderColor = '#a7f3d0';
    } else if (estado === 'warn') {
        badge.textContent = texto || '⚠️ Sin permiso GPS';
        badge.style.color = '#b45309';
        badge.style.background = '#fef3c7';
        badge.style.borderColor = '#fde68a';
    } else {
        badge.textContent = texto || '🔄 Verificando GPS...';
        badge.style.color = '#0284c7';
        badge.style.background = '#e0f2fe';
        badge.style.borderColor = '#bae6fd';
    }
}

// Captura GPS en segundo plano totalmente asíncrona (0 milisegundos de bloqueo)
function capturarGpsEnSegundoPlano(forzarAltaPrecision = false) {
    if (!navigator.geolocation) {
        actualizarBadgeGpsFormulario('warn', '⚠️ GPS no disponible');
        return;
    }
    try {
        if (forzarAltaPrecision) {
            actualizarBadgeGpsFormulario('loading', '🔄 Actualizando GPS...');
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                if (pos && pos.coords) {
                    ULTIMA_UBICACION_GPS = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
                    actualizarBadgeGpsFormulario('ok', '📍 GPS listo');
                }
            },
            (err) => {
                if (err && err.code === 1) {
                    actualizarBadgeGpsFormulario('warn', '⚠️ Permiso GPS bloqueado');
                } else if (ULTIMA_UBICACION_GPS && ULTIMA_UBICACION_GPS !== '0') {
                    actualizarBadgeGpsFormulario('ok', '📍 GPS reciente');
                } else {
                    actualizarBadgeGpsFormulario('warn', '⚠️ GPS sin señal');
                }
            },
            {
                enableHighAccuracy: Boolean(forzarAltaPrecision),
                timeout: forzarAltaPrecision ? 6000 : 5000,
                maximumAge: forzarAltaPrecision ? 30000 : 120000
            }
        );
    } catch(e) {}
}
try { capturarGpsEnSegundoPlano(); } catch(e) {}

// Función auxiliar para capturar coordenadas GPS en vivo con fallback rápido
function obtenerUbicacionGpsActual() {
    return new Promise((resolve) => {
        if (!navigator.geolocation) {
            actualizarBadgeGpsFormulario('warn', '⚠️ GPS no disponible');
            resolve(ULTIMA_UBICACION_GPS || "0");
            return;
        }
        const timeoutId = setTimeout(() => resolve(ULTIMA_UBICACION_GPS || "0"), 3500);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                clearTimeout(timeoutId);
                const coords = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
                ULTIMA_UBICACION_GPS = coords;
                actualizarBadgeGpsFormulario('ok', '📍 GPS listo');
                resolve(coords);
            },
            (err) => {
                clearTimeout(timeoutId);
                if (err && err.code === 1) {
                    actualizarBadgeGpsFormulario('warn', '⚠️ Permiso GPS bloqueado');
                } else if (!ULTIMA_UBICACION_GPS || ULTIMA_UBICACION_GPS === '0') {
                    actualizarBadgeGpsFormulario('warn', '⚠️ GPS sin señal');
                }
                resolve(ULTIMA_UBICACION_GPS || "0");
            },
            { enableHighAccuracy: true, timeout: 3000, maximumAge: 30000 }
        );
    });
}

// Habilitar persistencia Offline (Magia de Firebase)
db.enablePersistence()
  .catch((err) => {
      if (err.code == 'failed-precondition') {
          console.warn('Múltiples pestañas abiertas, persistencia offline solo funciona en una.');
      } else if (err.code == 'unimplemented') {
          console.warn('Navegador no soporta persistencia offline.');
      }
  });


// === VARIABLES DE UI ===
const loginOverlay = document.getElementById('login-overlay');
const driverView = document.getElementById('driver-view');
const adminView = document.getElementById('admin-view');
const networkStatus = document.getElementById('network-status');

const btnLogin = document.getElementById('btn-login');
const btnLogoutDriver = document.getElementById('btn-logout-driver');
const btnLogoutAdmin = document.getElementById('btn-logout-admin');

// === LÓGICA DE RED (ONLINE / OFFLINE) ===
function updateNetworkStatus() {
    if (navigator.onLine) {
        networkStatus.classList.remove('offline');
        networkStatus.classList.add('online');
        networkStatus.querySelector('.text').textContent = 'Conectado';
        // Auto-sincronización automática de registros pendientes en segundo plano al recuperar señal
        if (typeof sincronizarPendientesAGoogleSheets === 'function') {
            sincronizarPendientesAGoogleSheets();
        }
    } else {
        networkStatus.classList.remove('online');
        networkStatus.classList.add('offline');
        networkStatus.querySelector('.text').textContent = 'Sin conexión (Guardado Local)';
    }
}
window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);
updateNetworkStatus();

// === FUNCIONES DE FORMATO DE TEXTO (NOMBRE PROPIO Y HOMOLOGACIÓN) ===
function aNombrePropio(texto) {
    if (!texto) return '';
    const s = String(texto).trim().toLowerCase();
    if (!s) return '';
    return s.replace(/(?:^|[\s\-\/\(\)\.,;:])([a-záéíóúñ])/g, function(match) {
        return match.toUpperCase();
    });
}

function formatearNombreTitulo(str) {
    if (!str) return '';
    const palabrasMinusculas = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'en', 'el']);
    const siglasMayusculas = new Set(['lg', 'sas', 's.a.s.', 'ips', 'eps', 'pwa', 'ii', 'iii', 'iv']);

    const tokens = String(str).trim().toLowerCase().split(/\s+/);
    return tokens.map((token, idx) => {
        const clean = token.replace(/[^a-záéíóúñ]/g, '');
        if (siglasMayusculas.has(clean)) {
            return token.toUpperCase();
        }
        if (idx > 0 && palabrasMinusculas.has(clean)) {
            return token.toLowerCase();
        }
        return token.replace(/(?:^|[\(\[\/])([a-záéíóúñ])/g, m => m.toUpperCase());
    }).join(' ');
}

// Diccionario canónico para homologación estricta de proveedores (mayúsculas, minúsculas y ortografía)
const CANONICOS_PROVEEDORES = {
    'agropecuariarcarnesmaiale': 'Agropecuaria R. Carnes Maiale',
    'albertomillan': 'Alberto Millán',
    'alejandrogaray': 'Alejandro Garay',
    'angeloparedes': 'Angelo Paredes',
    'arcesiogiraldo': 'Arcesio Giraldo',
    'augustomunoz': 'Augusto Muñoz',
    'autoserviciosurtimercar': 'Autoservicio Surtimercar',
    'baratoncarnesberlin': 'Baratón Carnes Berlín',
    'barbaragomez': 'Bárbara Gómez',
    'belalcazar': 'Belalcázar',
    'belalcazarbolivar': 'Belalcázar Bolívar',
    'belalcazarcarnesyderibadosoccidente': 'Belalcázar Carnes y Derivados Occidente',
    'belalcazarcarnesyderivadosoccidente': 'Belalcázar Carnes y Derivados Occidente',
    'belalcazargaleria': 'Belalcázar Galería',
    'belalcazarguabinas': 'Belalcázar Guabinas',
    'belalcazarguacanday': 'Belalcázar Guacanday',
    'belalcazarprincipal': 'Belalcázar Principal',
    'belalcazarrozo': 'Belalcázar Rozo',
    'belalcazaruribe': 'Belalcázar Uribe',
    'belomo': 'Belomo',
    'caribe': 'Caribe',
    'caribebuga': 'Caribe Buga',
    'caribecarnesyderivadosdeocc': 'Caribe Carnes y Derivados de Occ.',
    'carloscaicedo': 'Carlos Caicedo',
    'carlosrebolledo': 'Carlos Rebolledo',
    'carneshernancho': 'Carnes Hernancho',
    'carnesmaiale': 'Carnes Maiale',
    'carniceriafabianlopezaguilaroja': 'Carnicería Fabián López (Águila Roja)',
    'carnicoslafama': 'Cárnicos La Fama',
    'cavasa': 'Cavasa',
    'centralhenrymartinez': 'Central Henry Martínez',
    'ciudaddelcampo': 'Ciudad del Campo',
    'ciudadeladelrio': 'Ciudadela del Río',
    'comercializadorarye': 'Comercializadora R Y E',
    'crhistiancedeno': 'Crhistian Cedeño',
    'cristiancedeno': 'Crhistian Cedeño',
    'cuentasevillana': 'Sevillana',
    'diegobuitrago': 'Diego Buitrago',
    'distribuidoracarnesmillan': 'Distribuidora de Carnes Millán',
    'distribuidoradecarnesmillan': 'Distribuidora de Carnes Millán',
    'districarneslg': 'Districarnes LG',
    'edinsonaguirre': 'Edinson Aguirre',
    'elrebajon': 'El Rebajón',
    'estivenrivera': 'Estiven Rivera',
    'fabianlopez': 'Fabián López',
    'fabianrodas': 'Fabián Rodas',
    'fernandolenis': 'Fernando Lenis',
    'fredyfernandez': 'Fredy Fernández',
    'frigocarnesdelvallesas': 'Frigocarnes del Valle SAS',
    'frigorivalle': 'Frigorivalle',
    'general': 'General',
    'graxpro': 'Graxpro',
    'guacarisevillana': 'Guacarí Sevillana',
    'guacarysevillana': 'Guacarí Sevillana',
    'hebergamboa': 'Heber Gamboa',
    'henrrymartinez': 'Henry Martínez',
    'henrymartinez': 'Henry Martínez',
    'hernandohidalgo': 'Hernando Hidalgo',
    'jaimezuluaga': 'Jaime Zuluaga',
    'jhonatanmartinez': 'Jhonatan Martínez',
    'jhonfredypineda': 'Jhon Fredy Pineda',
    'jhonjairobarela': 'Jhon Jairo Barela',
    'jhonvaldez': 'Jhon Valdez',
    'jimmysanclemente': 'Yimi Sanclemente',
    'jorgeadrianrodasvillagorgona': 'Jorge Adrián Rodas (Villagorgona)',
    'josealexanderpareja': 'José Alexander Pareja',
    'josealexpareja': 'José Alexander Pareja',
    'lacosechademitierra': 'La Cosecha de Mi Tierra',
    'lacosechamitierra': 'La Cosecha de Mi Tierra',
    'laesperanza': 'La Esperanza',
    'lamontana': 'La Montaña',
    'lareserva': 'La Reserva',
    'lasevillana': 'Sevillana',
    'lasevillanacarnesyderivadosdeocc': 'Sevillana Carnes y Derivados de Occ.',
    'lasevillanafrigorivalle': 'Sevillana Frigorivalle',
    'lenaeuler': 'Leña Euler',
    'loslagos': 'Los Lagos',
    'mercamio': 'Mercamio',
    'mercaunion': 'Mercaunión',
    'megancapital': 'Migan Capital',
    'migancapital': 'Migan Capital',
    'miguelangelotero': 'Miguel Ángel Otero',
    'milsongonsalez': 'Milson González',
    'milsongonzalez': 'Milson González',
    'miltonmunoz': 'Milton Muñoz',
    'miriamcuaran': 'Miriam Cuarán',
    'nutrialimentoscarnicossas': 'Nutrialimentos Cárnicos SAS',
    'nutrialimentosvaldezvillagorgona': 'Nutrialimentos Valdez (Villagorgona)',
    'olimpica': 'Olímpica',
    'olimpicacanaveral': 'Olímpica / Cañaveral',
    'olimpicaguadalupe': 'Olímpica Guadalupe',
    'olimpicaloslagos': 'Olímpica Los Lagos',
    'orlandocastaneda': 'Orlando Castañeda',
    'orlandogiraldo': 'Orlando Giraldo',
    'orlandomartinez': 'Orlando Martínez',
    'ricardogil': 'Ricardo Gil',
    'santaelena': 'Santa Elena',
    'sevillana': 'Sevillana',
    'sevillanacarnesyderivadosdeocc': 'Sevillana Carnes y Derivados de Occ.',
    'sevillanafrigorivalle': 'Sevillana Frigorivalle',
    'sevillanaisraelplaza': 'Sevillana Israel Plaza',
    'sevillanalourdes': 'Sevillana Lourdes',
    'sevillanapalmira': 'Sevillana Palmira',
    'sevillanapasoancho': 'Sevillana Pasoancho',
    'sevillanarepublicadeisrael': 'Sevillana República de Israel',
    'sevillanasantaelena': 'Sevillana Santa Elena',
    'supercarneslapaz': 'Super Carnes La Paz',
    'supercarneslosandes': 'Super Carnes Los Andes',
    'supercarnespuntorojo': 'Super Carnes Punto Rojo',
    'supertiendacanaveral': 'Supertienda Cañaveral',
    'supertiendacanaveralfrigorivalle': 'Supertienda Cañaveral - Frigorivalle',
    'yeniferdiazvillagorgona': 'Yénifer Díaz (Villagorgona)',
    'yimisanclemente': 'Yimi Sanclemente',
};

function removerEmojisDecorativos(str) {
    if (!str) return '';
    return String(str)
        .replace(/[\u2B50\u2605\u2728\u2729\u2730\uD83C\uDF1F\uD83C\uDF20\uFE0E\uFE0F]/g, '')
        .replace(/^[*•·\-\s]+/, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function homologarNombreProveedor(texto) {
    if (!texto) return '';
    let s = removerEmojisDecorativos(texto);
    if (!s) return String(texto).trim();
    if (s.toUpperCase() === 'PROVEEDOR GENERAL') return 'PROVEEDOR GENERAL';
    const norm = str => str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const k = norm(s);
    if (CANONICOS_PROVEEDORES[k]) return CANONICOS_PROVEEDORES[k];
    return formatearNombreTitulo(s);
}

const CANONICOS_PUNTOS = {
    'lantanademorichal': 'La Montaña Morichal',
    'lamontanamorichal': 'La Montaña Morichal',
    'lamontanademorichal': 'La Montaña Morichal',
    'ciudadeladelrio': 'Ciudadela del Río'
};

function homologarNombrePunto(texto) {
    if (!texto) return '';
    const s = String(texto).trim();
    if (!s) return '';
    const norm = str => str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const k = norm(s);
    if (CANONICOS_PUNTOS[k]) return CANONICOS_PUNTOS[k];
    return formatearNombreTitulo(s);
}

// Función de sanitización para prevenir XSS en vistas HTML
function escapeHtml(texto) {
    if (texto === null || texto === undefined) return '';
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// === ESTADO DE AUTENTICACIÓN Y ROLES ===
const DEFAULT_CONDUCTORES_AUTH = {
    "Ricardo Sepulveda": "1649",
    "Hernando Prado": "8063",
    "Emer Rodriguez": "6860",
    "Jairo Peña": "5301",
    "Carolina Becerra": "1306",
    "Carolina": "1306",
    "Carolina ": "1306",
    "Luz Elena Lopez": "6700",
    "Luz elena lopez": "6700",
    "Francisco Larrahondo": "1234",
    "francisco larrahondo": "1234",
    "Daniela Marquez": "3016",
    "Daniela": "3016",
    "Daniela ": "3016"
};

let CONDUCTORES_AUTH = Object.assign({}, DEFAULT_CONDUCTORES_AUTH);
let ADMIN_CLAVE_CONFIG = "2615";
let CURRENT_LOGGED_DRIVER = null;

// Cargar credenciales previas desde localStorage si existen (Soporte Offline inmediato)
try {
    const cachedAuth = localStorage.getItem('proteinagro_conductores_auth');
    if (cachedAuth) {
        const parsed = JSON.parse(cachedAuth);
        if (parsed && typeof parsed === 'object') {
            // Limpiar claves dummy obsoletas ('1234') para conductores con contraseña oficial asignada
            Object.keys(parsed).forEach(k => {
                const cleanKey = k.trim();
                if (cleanKey.toLowerCase() === 'daniela' || cleanKey.toLowerCase() === 'daniela marquez') {
                    parsed[k] = '3016';
                } else if (cleanKey.toLowerCase() === 'carolina' || cleanKey.toLowerCase() === 'carolina becerra') {
                    parsed[k] = '1306';
                } else if (parsed[k] === '1234' && DEFAULT_CONDUCTORES_AUTH[cleanKey] && DEFAULT_CONDUCTORES_AUTH[cleanKey] !== '1234') {
                    parsed[k] = DEFAULT_CONDUCTORES_AUTH[cleanKey];
                }
            });
            CONDUCTORES_AUTH = Object.assign({}, DEFAULT_CONDUCTORES_AUTH, parsed);
            if (CONDUCTORES_AUTH['Daniela Marquez']) CONDUCTORES_AUTH['Daniela'] = CONDUCTORES_AUTH['Daniela Marquez'];
            if (CONDUCTORES_AUTH['Carolina Becerra']) CONDUCTORES_AUTH['Carolina'] = CONDUCTORES_AUTH['Carolina Becerra'];
        }
    }
    const cachedAdmin = localStorage.getItem('proteinagro_admin_clave');
    if (cachedAdmin && cachedAdmin.trim() !== '' && cachedAdmin.trim() !== '0000') {
        ADMIN_CLAVE_CONFIG = cachedAdmin.trim();
    } else {
        ADMIN_CLAVE_CONFIG = '2615';
        try { localStorage.setItem('proteinagro_admin_clave', '2615'); } catch(e) {}
    }
} catch (e) {}

// Elementos de cambio de modo en la pantalla de Login
const conductorLoginSection = document.getElementById('conductor-login-section');
const adminLoginSection = document.getElementById('admin-login-section');
const btnToggleAdminLogin = document.getElementById('btn-toggle-admin-login');
const btnBackToConductor = document.getElementById('btn-back-to-conductor');
const btnAdminSubmit = document.getElementById('btn-admin-submit');

const mostrarLoginAdmin = () => {
    if (conductorLoginSection) conductorLoginSection.style.display = 'none';
    if (adminLoginSection) adminLoginSection.style.display = 'block';
    const err = document.getElementById('login-admin-error');
    if (err) err.style.display = 'none';
    document.getElementById('login-admin-pin')?.focus();
};

const mostrarLoginConductor = () => {
    if (adminLoginSection) adminLoginSection.style.display = 'none';
    if (conductorLoginSection) conductorLoginSection.style.display = 'block';
    const err = document.getElementById('login-error');
    if (err) err.style.display = 'none';
    document.getElementById('login-conductor')?.focus();
};

btnToggleAdminLogin?.addEventListener('click', mostrarLoginAdmin);
btnBackToConductor?.addEventListener('click', mostrarLoginConductor);

// Función para ingresar como Administrador
const entrarComoAdmin = () => {
    loginOverlay.style.display = 'none';
    driverView.style.display = 'none';
    adminView.style.display = 'block';
    document.body.style.backgroundColor = 'var(--bg-color)';
    try { sessionStorage.setItem('proteinagro_role', 'admin'); } catch(e) {}
    loadAdminData();
};

// Identifica si el conductor activo corresponde al usuario de pruebas aislado ("Tester")
function esConductorTester(nombre) {
    const norm = String(nombre || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
    return norm === 'tester';
}

// Función para ingresar como Conductor (fijando y bloqueando el nombre)
const entrarComoConductor = (nombre = null) => {
    loginOverlay.style.display = 'none';
    adminView.style.display = 'none';
    driverView.style.display = 'flex';
    document.body.style.backgroundColor = 'var(--bg-color)';

    if (nombre) {
        const cleanNombre = aNombrePropio(nombre);
        CURRENT_LOGGED_DRIVER = cleanNombre;
        try {
            sessionStorage.setItem('proteinagro_current_driver', cleanNombre);
            sessionStorage.setItem('proteinagro_role', 'conductor');
        } catch(e) {}
        try {
            localStorage.setItem('proteinagro_current_driver', cleanNombre);
            localStorage.setItem('proteinagro_role', 'conductor');
        } catch(e) {}

        const select = document.getElementById('conductor');
        if (select) {
            let found = false;
            for (let i = 0; i < select.options.length; i++) {
                if (select.options[i].value.toLowerCase() === cleanNombre.toLowerCase() || select.options[i].text.toLowerCase() === cleanNombre.toLowerCase()) {
                    select.selectedIndex = i;
                    select.options[i].value = cleanNombre;
                    select.options[i].textContent = cleanNombre;
                    found = true;
                    break;
                }
            }
            if (!found) {
                const opt = document.createElement('option');
                opt.value = cleanNombre;
                opt.textContent = cleanNombre;
                select.appendChild(opt);
                select.value = cleanNombre;
            }
            // Bloquear selector para evitar manipulación accidental
            select.setAttribute('disabled', 'disabled');
            select.classList.add('driver-locked');
        }

        // Mostrar badges visuales de sesión activa (diferenciando modo pruebas Tester)
        const sessionBadge = document.getElementById('conductor-session-badge');
        if (sessionBadge) {
            if (esConductorTester(cleanNombre)) {
                sessionBadge.textContent = '🧪 Modo Pruebas (Solo Sheets)';
                sessionBadge.style.background = '#fef3c7';
                sessionBadge.style.color = '#92400e';
                sessionBadge.style.borderColor = '#fcd34d';
            } else {
                sessionBadge.textContent = '🔒 Sesión Activa';
                sessionBadge.style.background = '#ecfdf5';
                sessionBadge.style.color = '#059669';
                sessionBadge.style.borderColor = '#a7f3d0';
            }
            sessionBadge.style.display = 'inline-flex';
        }

        const headerBadge = document.getElementById('driver-header-badge');
        const headerName = document.getElementById('driver-header-name');
        if (headerBadge && headerName) {
            headerName.textContent = cleanNombre;
            headerBadge.style.display = 'inline-flex';
        }
    }

    // Disparar captura GPS en segundo plano totalmente asíncrona
    try {
        capturarGpsEnSegundoPlano();
    } catch (e) {}
};

// Login de Conductor con clave individual
const handleConductorLogin = (e) => {
    if (e) e.preventDefault();
    const driverSelect = document.getElementById('login-conductor');
    const driverName = (driverSelect?.value || '').trim();
    const pin = (document.getElementById('login-pin')?.value || '').trim();
    const errorMsg = document.getElementById('login-error');
    if (errorMsg) errorMsg.style.display = 'none';

    if (!driverName) {
        if (errorMsg) {
            errorMsg.textContent = 'Por favor seleccione su nombre de conductor';
            errorMsg.style.display = 'block';
        }
        driverSelect?.focus();
        return;
    }

    if (!pin) {
        if (errorMsg) {
            errorMsg.textContent = 'Por favor ingrese su PIN o contraseña';
            errorMsg.style.display = 'block';
        }
        document.getElementById('login-pin')?.focus();
        return;
    }

    // Verificar clave individual de Sheets o credenciales predeterminadas
    const cleanDriverName = driverName.trim();
    const expectedPin = CONDUCTORES_AUTH[cleanDriverName] || 
                        CONDUCTORES_AUTH[driverName] || 
                        CONDUCTORES_AUTH[cleanDriverName.toLowerCase()] ||
                        DEFAULT_CONDUCTORES_AUTH[cleanDriverName] || 
                        DEFAULT_CONDUCTORES_AUTH[driverName] ||
                        DEFAULT_CONDUCTORES_AUTH[cleanDriverName.toLowerCase()];

    // Validación de seguridad estricta:
    // 1. Debe coincidir con la clave asignada al conductor
    // 2. Solo si el conductor no tuviese ninguna clave asignada en el sistema, se admite '1234'
    const pinValido = (expectedPin && expectedPin !== '' && pin === expectedPin) ||
                      (!expectedPin && pin === '1234');

    if (pinValido) {
        entrarComoConductor(driverName);
    } else {
        if (errorMsg) {
            errorMsg.textContent = 'Contraseña incorrecta para ' + driverName;
            errorMsg.style.display = 'block';
        }
        const pinInput = document.getElementById('login-pin');
        if (pinInput) {
            pinInput.value = '';
            pinInput.focus();
        }
    }
};

// Login de Administrador
const handleAdminLogin = async (e) => {
    if (e) e.preventDefault();
    const userInput = (document.getElementById('login-admin-user')?.value || '').trim();
    const pin = (document.getElementById('login-admin-pin')?.value || '').trim();
    const errorMsg = document.getElementById('login-admin-error');
    if (errorMsg) errorMsg.style.display = 'none';

    // 1. Firebase Auth si se ingresa un correo corporativo
    if (userInput.includes('@')) {
        try {
            const creds = await auth.signInWithEmailAndPassword(userInput, pin);
            if (creds.user) {
                if (creds.user.email && creds.user.email.toLowerCase().includes('admin')) {
                    entrarComoAdmin();
                } else {
                    entrarComoConductor(userInput);
                }
                return;
            }
        } catch (authErr) {
            console.warn("⚠️ Firebase Auth falló, verificando clave admin directa:", authErr.message);
        }
    }

    // 2. Validación de clave de Administrador
    const userLower = userInput.toLowerCase();
    const esUsuarioAdmin = (userLower === 'admin' || userLower === 'administrador' || userLower === '');
    const expectedAdminPin = (ADMIN_CLAVE_CONFIG && ADMIN_CLAVE_CONFIG.trim() !== '' && ADMIN_CLAVE_CONFIG.trim() !== '0000') ? ADMIN_CLAVE_CONFIG.trim() : '2615';
    const pinAdminValido = pin !== '' && (pin === expectedAdminPin);

    if (esUsuarioAdmin && pinAdminValido) {
        entrarComoAdmin();
    } else {
        if (errorMsg) {
            errorMsg.textContent = 'Usuario o contraseña de administrador incorrecta';
            errorMsg.style.display = 'block';
        }
        const adminPinInput = document.getElementById('login-admin-pin');
        if (adminPinInput) {
            adminPinInput.value = '';
            adminPinInput.focus();
        }
    }
};

// Escuchas de eventos para submit
document.getElementById('login-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (adminLoginSection && adminLoginSection.style.display !== 'none') {
        handleAdminLogin(e);
    } else {
        handleConductorLogin(e);
    }
});
btnAdminSubmit?.addEventListener('click', handleAdminLogin);
btnLogin?.addEventListener('click', handleConductorLogin);

// Detectar sesión activa de Firebase Auth (persistencia en navegador)
auth.onAuthStateChanged((user) => {
    if (user) {
        console.log("✅ Usuario autenticado:", user.email);
    }
});

// Cierre de sesión (Logout)
const logout = () => {
    if (auth.currentUser) {
        auth.signOut().catch(() => {});
    }
    CURRENT_LOGGED_DRIVER = null;
    try {
        sessionStorage.removeItem('proteinagro_current_driver');
        sessionStorage.removeItem('proteinagro_role');
    } catch(e) {}
    try {
        localStorage.removeItem('proteinagro_current_driver');
        localStorage.removeItem('proteinagro_role');
    } catch(e) {}
    if (typeof limpiarBorradorRecoleccionEnCurso === 'function') {
        limpiarBorradorRecoleccionEnCurso();
    }
    try {
        isRestoringOrResettingDraft = true;
        isCameraCaptureInProgress = false;
        lastCameraOpenTimestamp = 0;
        if (typeof collectedProducts !== 'undefined') collectedProducts = [];
        currentProduct = null;
        if (typeof renderAddedProducts === 'function') renderAddedProducts();
        const formRec = document.getElementById('recoleccion-form');
        if (formRec) formRec.reset();
        if (typeof limpiarCamposFacturaCaribe === 'function') limpiarCamposFacturaCaribe();
        if (typeof actualizarVisibilidadFacturaCaribe === 'function') actualizarVisibilidadFacturaCaribe();
        if (typeof limpiarFotoEvidenciaPesaje === 'function') limpiarFotoEvidenciaPesaje();
        if (typeof capturedNovedadPhoto !== 'undefined') capturedNovedadPhoto = null;
        if (typeof hasSignatureDrawn !== 'undefined') hasSignatureDrawn = false;
        if (typeof ctx !== 'undefined' && ctx && typeof canvas !== 'undefined' && canvas) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        if (typeof resetearDropdownProveedor === 'function') {
            resetearDropdownProveedor('Primero seleccione una ruta');
        } else if (typeof resetearDropdownSucursal === 'function') {
            resetearDropdownSucursal('Primero seleccione un proveedor');
        }
    } catch(e) {} finally {
        isRestoringOrResettingDraft = false;
    }

    const modalTarifas = document.getElementById('modal-gestion-tarifas');
    if (modalTarifas) modalTarifas.style.display = 'none';
    const modalNov = document.getElementById('modal-novedad');
    if (modalNov) modalNov.style.display = 'none';

    loginOverlay.style.display = 'flex';
    driverView.style.display = 'none';
    adminView.style.display = 'none';
    
    // Limpiar contraseñas
    const pinInput = document.getElementById('login-pin');
    if (pinInput) pinInput.value = '';
    const adminPinInput = document.getElementById('login-admin-pin');
    if (adminPinInput) adminPinInput.value = '';

    // Restablecer modo conductor por defecto
    mostrarLoginConductor();

    // Desbloquear select de conductor para siguiente sesión
    const select = document.getElementById('conductor');
    if (select) {
        select.removeAttribute('disabled');
        select.classList.remove('driver-locked');
    }
    const sessionBadge = document.getElementById('conductor-session-badge');
    if (sessionBadge) {
        sessionBadge.textContent = '🔒 Sesión Activa';
        sessionBadge.style.background = '#ecfdf5';
        sessionBadge.style.color = '#059669';
        sessionBadge.style.borderColor = '#a7f3d0';
        sessionBadge.style.display = 'none';
    }
    const headerBadge = document.getElementById('driver-header-badge');
    if (headerBadge) headerBadge.style.display = 'none';
};

btnLogoutDriver.addEventListener('click', logout);
btnLogoutAdmin.addEventListener('click', logout);


// === LÓGICA DEL FORMULARIO CONDUCTOR ===
const kilosGroup = document.getElementById('kilos-group');
const kilosInput = document.getElementById('kilos');
const btnRegistrarProducto = document.getElementById('btn-registrar-producto');
const addedProductsDiv = document.getElementById('added-products');
const productsListUl = document.getElementById('products-list');
let currentProduct = null;
let collectedProducts = [];

// ==============================================================================
// FORMATEO INTELIGENTE DE MILES Y DECIMALES (v1.4.3)
// ==============================================================================

// Formatea un número a formato con separador de miles colombiano (ej. 150000 -> 150.000, 150000.5 -> 150.000,5)
function formatKilosDisplay(number) {
    if (number === null || number === undefined || isNaN(number)) return "0";
    const num = Number(number);
    // Redondear a 2 decimales para evitar artefactos de punto flotante de JavaScript (ej. 81.60000000000001)
    const rounded = Math.round(num * 100) / 100;
    const hasDecimals = (rounded % 1 !== 0);
    const decCount = hasDecimals ? Math.min(2, Math.max(1, (String(rounded).split('.')[1]?.length || 0))) : 0;
    return rounded.toLocaleString('es-CO', {
        minimumFractionDigits: decCount,
        maximumFractionDigits: 2
    });
}

// Parsea un string que puede tener puntos de miles y/o coma decimal a un Float numérico
function parseKilosFloat(str) {
    if (!str && str !== 0) return 0;
    const clean = String(str).trim();
    if (!clean) return 0;

    // Si tiene coma, la coma es el separador decimal y los puntos son miles
    if (clean.includes(',')) {
        const parts = clean.split(',');
        const intPart = parts[0].replace(/\./g, '').replace(/\D/g, '');
        const decPart = parts.slice(1).join('').replace(/\D/g, '').slice(0, 2);
        const num = parseFloat((intPart || '0') + '.' + decPart);
        return isNaN(num) ? 0 : Math.round(num * 100) / 100;
    }

    // Si solo tiene puntos:
    // Si hay un solo punto y tiene 1 o 2 dígitos al final (ej. "35.5"), se interpreta como decimal
    const dotParts = clean.split('.');
    if (dotParts.length === 2 && dotParts[1].length <= 2 && !dotParts[0].includes('.')) {
        const num = parseFloat(clean);
        return isNaN(num) ? 0 : Math.round(num * 100) / 100;
    }

    // En cualquier otro caso, todos los puntos son separadores de miles
    const digitsOnly = clean.replace(/\./g, '').replace(/\D/g, '');
    const num = parseFloat(digitsOnly);
    return isNaN(num) ? 0 : Math.round(num * 100) / 100;
}

// ==============================================================================
// GESTIÓN DE UNIDADES DIFERENCIADAS (v1.7.0): KG VS ATADOS (LEÑA)
// ==============================================================================
function esProductoAtado(producto) {
    if (!producto) return false;
    const p = String(producto).trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    return p.includes('LENA');
}

function getUnidadProducto(producto, cantidad = 1) {
    if (esProductoAtado(producto)) {
        return Number(cantidad) === 1 ? 'Atado' : 'Atados';
    }
    return 'Kg';
}

function formatCantidadProducto(producto, cantidad) {
    const cantNum = typeof cantidad === 'number' ? cantidad : parseKilosFloat(cantidad);
    if (esProductoAtado(producto)) {
        return `${cantNum} ${cantNum === 1 ? 'Atado' : 'Atados'}`;
    }
    return `${formatKilosDisplay(cantNum)} kg`;
}

// Separación contable estricta: suma kilos cárnicos por un lado y atados por otro
function calcularTotalesRecoleccion(productos, fallbackKilos = 0, fallbackProducto = '') {
    let totalKilos = 0;
    let totalAtados = 0;
    
    if (productos && Array.isArray(productos) && productos.length > 0) {
        productos.forEach(p => {
            const cant = Number(p.kilos) || 0;
            if (esProductoAtado(p.producto)) {
                totalAtados += cant;
            } else {
                totalKilos += cant;
            }
        });
    } else {
        const fbCant = Number(fallbackKilos) || 0;
        if (esProductoAtado(fallbackProducto)) {
            totalAtados = fbCant;
        } else {
            totalKilos = fbCant;
        }
    }
    
    return {
        totalKilos: Math.round(totalKilos * 100) / 100,
        totalAtados: Math.round(totalAtados * 100) / 100
    };
}

// Genera el texto legible y unívoco de resumen de totales para UI, Comprobantes y WhatsApp
function formatResumenTotales(totalesOrRecord) {
    let totalKilos = 0;
    let totalAtados = 0;
    
    if (totalesOrRecord && typeof totalesOrRecord === 'object') {
        if ('totalKilos' in totalesOrRecord || 'totalAtados' in totalesOrRecord) {
            totalKilos = Number(totalesOrRecord.totalKilos) || 0;
            totalAtados = Number(totalesOrRecord.totalAtados) || 0;
            // Si no tenía totalAtados explícito pero tiene array de productos, calcularlo
            if (totalAtados === 0 && totalesOrRecord.productos && Array.isArray(totalesOrRecord.productos)) {
                const calcs = calcularTotalesRecoleccion(totalesOrRecord.productos);
                totalKilos = calcs.totalKilos;
                totalAtados = calcs.totalAtados;
            } else if (totalAtados === 0 && esProductoAtado(totalesOrRecord.producto)) {
                totalAtados = totalKilos;
                totalKilos = 0;
            }
        } else if (Array.isArray(totalesOrRecord.productos)) {
            const calcs = calcularTotalesRecoleccion(totalesOrRecord.productos);
            totalKilos = calcs.totalKilos;
            totalAtados = calcs.totalAtados;
        }
    }
    
    if (totalKilos > 0 && totalAtados > 0) {
        return `${formatKilosDisplay(totalKilos)} KG | ${totalAtados} ${totalAtados === 1 ? 'ATADO' : 'ATADOS'}`;
    } else if (totalAtados > 0) {
        return `${totalAtados} ${totalAtados === 1 ? 'ATADO' : 'ATADOS'}`;
    } else {
        return `${formatKilosDisplay(totalKilos)} KG`;
    }
}

// Actualiza dinámicamente las etiquetas y placeholders del formulario del conductor según la materia prima
function actualizarInterfazUnidadProducto(prod) {
    const lbl = document.getElementById('kilos-label');
    const badge = document.getElementById('kilos-unit-badge');
    const hint = document.getElementById('kilos-atado-hint');
    const btnReg = document.getElementById('btn-registrar-producto');
    const container = document.getElementById('input-with-unit-container');
    const quickSelector = document.getElementById('atados-quick-selector');
    
    if (esProductoAtado(prod)) {
        if (container) container.classList.add('unit-atados');
        if (quickSelector) quickSelector.style.display = 'block';
        if (lbl) lbl.textContent = 'Cantidad (Atados)';
        if (badge) badge.textContent = 'ATADOS';
        if (hint) hint.style.display = 'block';
        if (kilosInput) {
            kilosInput.placeholder = '0';
        }
        if (btnReg) btnReg.innerHTML = '➕ Registrar atados';
        actualizarEstadoBotonesAtados(kilosInput ? kilosInput.value.trim() : '');
    } else {
        if (container) container.classList.remove('unit-atados');
        if (quickSelector) quickSelector.style.display = 'none';
        if (lbl) lbl.textContent = 'Cantidad (Kilos)';
        if (badge) badge.textContent = 'KG';
        if (hint) hint.style.display = 'none';
        if (kilosInput) {
            kilosInput.placeholder = '0';
        }
        if (btnReg) btnReg.innerHTML = '➕ Registrar producto';
        actualizarEstadoBotonesAtados(null);
    }
}

// Inicializa interacción con los botones de selección rápida de atados (1 a 5)
function inicializarSelectorAtados() {
    const quickButtons = document.querySelectorAll('.btn-quick-atado');
    if (!quickButtons || quickButtons.length === 0) return;

    quickButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const val = btn.getAttribute('data-atados');
            if (kilosInput) {
                kilosInput.value = val;
                kilosInput.focus();
            }
            actualizarEstadoBotonesAtados(val);
        });
    });

    if (kilosInput) {
        kilosInput.addEventListener('input', () => {
            if (esProductoAtado(currentProduct)) {
                actualizarEstadoBotonesAtados(kilosInput.value.trim());
            }
        });
    }
}

// Resalta visualmente el botón activo de atados si coincide con el valor ingresado
function actualizarEstadoBotonesAtados(activeVal) {
    const quickButtons = document.querySelectorAll('.btn-quick-atado');
    quickButtons.forEach(b => {
        if (activeVal !== null && activeVal !== undefined && b.getAttribute('data-atados') === String(activeVal)) {
            b.classList.add('active');
        } else {
            b.classList.remove('active');
        }
    });
}

// ==============================================================================
// HOMOLOGACIÓN ESTÁNDAR DE RUTAS (v1.5.6)
// ==============================================================================
function homologarRuta(texto) {
    if (!texto) return 'Sin Ruta Asignada';
    const s = String(texto).trim();
    const clean = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    
    if (clean.includes('RUTA 1') || clean.includes('SANTA ELENA') || clean.includes('CAVASA')) {
        return 'RUTA 1: Santa Elena / Cavasa';
    }
    if (clean.includes('RUTA 2') || clean.includes('CALI')) {
        if (clean.includes('SUR') && clean.includes('ORIENTE') && !clean.includes('NORTE')) {
            return 'RUTA 2: Cali Sur / Oriente/ Juanchito)';
        }
        return 'RUTA 2: Cali (Norte / Sur / Oriente juanchito)';
    }
    if (clean.includes('RUTA 3') || clean.includes('PUERTO TEJADA') || clean.includes('JAMUNDI')) {
        return 'RUTA 3: Puerto Tejada / Villarica / Jamundí / Pance';
    }
    if (clean.includes('RUTA 4') || clean.includes('BUGA') || clean.includes('TULUA')) {
        return 'RUTA 4: Buga / Roldanillo / Zarzal / Tuluá';
    }
    if (clean.includes('RUTA 5') || clean.includes('PALMIRA') || clean.includes('VILLAGORGONA')) {
        return 'RUTA 5: Palmira / Villagorgona / Carmelo';
    }
    if (clean.includes('RUTA 7') || clean.includes('BELALCAZAR')) {
        return 'RUTA 7: Yumbo/Belalcazar';
    }
    if (clean.includes('PLANTA') || clean.includes('SAN JOAQUIN')) {
        return 'PLANTA SAN JOAQUIN';
    }
    if (clean.includes('RUTA 6') || clean.includes('ORIENTE/SUR') || clean.includes('OLIMPICA') || clean.includes('RUTA DEL SUR') || clean.includes('RUTA SUR')) {
        return 'RUTA 6: Oriente/Sur';
    }
    if (clean.includes('BUENAVENTURA')) {
        return 'Buenaventura';
    }
    return s;
}

// ==============================================================================
// SUB-RUTAS HERMANAS CON EL MISMO NÚMERO (Ruta 2 Norte / Sur) (v1.8.1)
// Solo lógica cliente: NO altera los valores de ruta persistidos.
// ==============================================================================
function normalizarClaveRuta(texto) {
    return String(texto || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}

// Retorna 'NORTE', 'SUR' o null. NORTE tiene prioridad porque la etiqueta histórica
// "RUTA 2: Cali (Norte / Sur / Oriente juanchito)" corresponde a la Ruta 2 Norte.
function getSubRuta(texto) {
    if (!texto) return null;
    const clean = String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    if (/\bNORTE\b/.test(clean)) return 'NORTE';
    if (/\bSUR\b/.test(clean)) return 'SUR';
    return null;
}

function getNumeroRuta(texto) {
    const m = String(texto || '').match(/RUTA\s*(\d+)/i);
    return m ? m[1] : null;
}

// Compara dos rutas respetando sub-rutas hermanas (mismo número, distinto Norte/Sur)
function rutasCoinciden(a, b) {
    const na = normalizarClaveRuta(a);
    const nb = normalizarClaveRuta(b);
    if (!na || !nb) return false;
    if (na === nb) return true;
    const numA = getNumeroRuta(a);
    const numB = getNumeroRuta(b);
    if (numA && numB) {
        if (numA !== numB) return false;
        const subA = getSubRuta(a);
        const subB = getSubRuta(b);
        if (subA && subB && subA !== subB) return false;
        return true;
    }
    return na.includes(nb) || nb.includes(na);
}

// Formatea el valor mientras el conductor escribe en el campo #kilos conservando el cursor
function formatKilosInputLive(inputEl) {
    if (!inputEl) return;
    const raw = inputEl.value;
    const oldCursor = inputEl.selectionStart || raw.length;

    // Contar cuántos caracteres válidos (dígitos, coma) había antes del cursor
    let charsBefore = 0;
    for (let i = 0; i < oldCursor && i < raw.length; i++) {
        const c = raw[i];
        if (/\d/.test(c) || c === ',' || c === '.') {
            charsBefore++;
        }
    }

    let isDecimalInitiated = raw.endsWith(',') || raw.endsWith('.');
    let parts = raw.split(',');
    if (parts.length === 1 && raw.includes('.')) {
        const dotParts = raw.split('.');
        if (dotParts.length === 2 && dotParts[1].length <= 2 && !dotParts[0].includes('.')) {
            parts = dotParts;
        } else {
            parts = [raw.replace(/\./g, '')];
        }
    }

    let intPart = parts[0].replace(/\D/g, '');
    if (intPart.length > 1 && intPart.startsWith('0')) {
        intPart = intPart.replace(/^0+/, '') || '0';
    }

    let decPart = parts.length > 1 ? parts.slice(1).join('').replace(/\D/g, '').slice(0, 2) : '';
    let formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    if (!formattedInt && (decPart || isDecimalInitiated)) {
        formattedInt = '0';
    }

    let formatted = formattedInt;
    if (decPart) {
        formatted += ',' + decPart;
    } else if (isDecimalInitiated) {
        formatted += ',';
    }

    inputEl.value = formatted;

    // Reposicionar cursor
    let newCursor = 0;
    let seen = 0;
    for (let j = 0; j < formatted.length; j++) {
        if (seen === charsBefore) {
            newCursor = j;
            break;
        }
        const c = formatted[j];
        if (/\d/.test(c) || c === ',') {
            seen++;
        }
        newCursor = j + 1;
    }

    try {
        inputEl.setSelectionRange(newCursor, newCursor);
    } catch (e) {}
}

if (kilosInput) {
    kilosInput.addEventListener('input', () => {
        formatKilosInputLive(kilosInput);
    });
}

const DEFAULT_PRODUCTOS = [
    "ACEITE",
    "CABEZAS",
    "CALAMBOMBO DE CERDO",
    "CALAMBOMBO DE RES",
    "DESPERDICIO",
    "EMPELLA",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO DE POLLO",
    "HUESO PROMOCION",
    "HUESO SECO",
    "LEÑA",
    "MANTECA",
    "MANTEQUILLA",
    "MARGARINA",
    "OREJAS DE CERDO",
    "PIEL POLLO",
    "PIELES",
    "PULMON DE CERDO",
    "SEBO EN RAMA",
    "TRAQUEAS"
];
let productosOficialesSheets = [...DEFAULT_PRODUCTOS];

// ==============================================================================
// CATÁLOGO DINÁMICO DE PRODUCTOS POR PROVEEDOR Y ALTA RÁPIDA (v1.9.6)
// ==============================================================================
const CATALOGO_TARIFAS_PROVEEDORES_DEFAULT = {
  "bodegasantaelena": [
    "ACEITE",
    "CALAMBOMBO DE CERDO",
    "DESPERDICIO",
    "EMPELLA",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO SECO",
    "MANTECA",
    "SEBO EN RAMA"
  ],
  "alejandrogaray": [
    "ACEITE",
    "CALAMBOMBO DE CERDO",
    "DESPERDICIO",
    "EMPELLA",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO SECO",
    "MANTECA",
    "SEBO EN RAMA"
  ],
  "sevillanasantaelena": [
    "ACEITE",
    "CALAMBOMBO DE CERDO",
    "DESPERDICIO",
    "EMPELLA",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO SECO",
    "MANTECA",
    "SEBO EN RAMA"
  ],
  "barbaragomez": [
    "SEBO EN RAMA"
  ],
  "loslagos": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "caribe": [
    "DESPERDICIO",
    "SEBO EN RAMA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "PIEL POLLO"
  ],
  "sevillana": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "migancapital": [
    "DESPERDICIO",
    "EMPELLA",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "SEBO EN RAMA"
  ],
  "freddyhernandez": [
    "SEBO EN RAMA"
  ],
  "edinsonaguirre": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "lareserva": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "santaelena": [
    "ACEITE",
    "CALAMBOMBO DE CERDO",
    "DESPERDICIO",
    "EMPELLA",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO SECO",
    "MANTECA",
    "SEBO EN RAMA"
  ],
  "cavasa": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "baratoncarnesberlin": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO"
  ],
  "carnesmaiale": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "SEBO EN RAMA"
  ],
  "ciudaddelcampo": [
    "DESPERDICIO",
    "EMPELLA",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "SEBO EN RAMA"
  ],
  "comercializadorarye": [
    "DESPERDICIO",
    "GORDANA"
  ],
  "districarneslg": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "SEBO EN RAMA"
  ],
  "elrebajon": [
    "DESPERDICIO",
    "HUESO BLANCO",
    "SEBO EN RAMA"
  ],
  "lacosechademitierra": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO"
  ],
  "supercarneslosandes": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "SEBO EN RAMA"
  ],
  "supertiendacanaveral": [
    "CALAMBOMBO DE CERDO",
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "PIEL POLLO",
    "SEBO EN RAMA"
  ],
  "carnicoslafama": [
    "ACEITE",
    "DESPERDICIO",
    "SEBO EN RAMA"
  ],
  "ciudadeladelrio": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO"
  ],
  "jaimezuluaga": [
    "DESPERDICIO",
    "HUESO BLANCO"
  ],
  "lagrancolombia": [
    "DESPERDICIO"
  ],
  "miltonmunoz": [
    "DESPERDICIO",
    "EMPELLA",
    "HUESO BLANCO"
  ],
  "sevillanarepublicadeisrael": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "albertomillan": [
    "CABEZAS",
    "CALAMBOMBO DE RES",
    "DESPERDICIO",
    "HUESO BLANCO",
    "SEBO EN RAMA"
  ],
  "frigorivalle": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "PIEL POLLO",
    "SEBO EN RAMA"
  ],
  "hernandohidalgo": [
    "DESPERDICIO",
    "MANTECA"
  ],
  "jhonatanmartinez": [
    "HUESO BLANCO",
    "SEBO EN RAMA"
  ],
  "supertiendacanaveralfrigorivalle": [
    "CALAMBOMBO DE CERDO",
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "PIEL POLLO",
    "SEBO EN RAMA"
  ],
  "yimisanclemente": [
    "HUESO BLANCO",
    "SEBO EN RAMA"
  ],
  "carlosrebolledo": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO"
  ],
  "carniceriafabianlopezaguilaroja": [
    "HUESO BLANCO",
    "HUESO DE CERDO"
  ],
  "centralhenrymartinez": [
    "DESPERDICIO",
    "HUESO BLANCO"
  ],
  "jorgeadrianrodasvillagorgona": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "SEBO EN RAMA"
  ],
  "josealexpareja": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO"
  ],
  "mercamio": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "LEÑA"
  ],
  "nutrialimentosvaldezvillagorgona": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO"
  ],
  "orlandogiraldo": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "SEBO EN RAMA"
  ],
  "ricardogil": [
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "SEBO EN RAMA"
  ],
  "yeniferdiazvillagorgona": [
    "HUESO DE CERDO",
    "SEBO EN RAMA"
  ],
  "distribuidoradecarnesmillan": [
    "HUESO DE CERDO"
  ],
  "laesperanza": [
    "DESPERDICIO",
    "HUESO BLANCO",
    "SEBO EN RAMA"
  ],
  "mercaunion": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "SEBO EN RAMA"
  ],
  "orlandomartinez": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "SEBO EN RAMA"
  ],
  "belalcazar": [
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO SECO",
    "SEBO EN RAMA"
  ],
  "augustomunoz": [
    "DESPERDICIO"
  ],
  "carloscaicedo": [
    "ACEITE"
  ],
  "crhistiancedeno": [
    "ACEITE"
  ],
  "diegobuitrago": [
    "SEBO EN RAMA"
  ],
  "fabianlopez": [
    "HUESO BLANCO",
    "HUESO DE CERDO"
  ],
  "freddyfernandez": [
    "ACEITE"
  ],
  "gildardotejada": [
    "ACEITE",
    "HUESO SECO"
  ],
  "graxpro": [
    "MANTECA"
  ],
  "hebergamboa": [
    "ACEITE",
    "MANTECA"
  ],
  "jairomosquera": [
    "ACEITE",
    "DESPERDICIO",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO SECO",
    "MANTECA",
    "SEBO EN RAMA"
  ],
  "julianluna": [
    "ACEITE"
  ],
  "mariaelsialegria": [
    "ACEITE"
  ],
  "martinperez": [
    "ACEITE"
  ],
  "miguelangelotero": [
    "CABEZAS",
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "MANTECA",
    "SEBO EN RAMA"
  ],
  "milsongonsalez": [
    "ACEITE",
    "MANTECA"
  ],
  "miriamcuaran": [
    "ACEITE"
  ],
  "oscarlara": [
    "ACEITE"
  ],
  "wilmerbustamante": [
    "DESPERDICIO",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "SEBO EN RAMA"
  ],
  "bodegasantaelena|santaelena": [
    "ACEITE",
    "CALAMBOMBO DE CERDO",
    "DESPERDICIO",
    "EMPELLA",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO SECO",
    "MANTECA",
    "SEBO EN RAMA"
  ],
  "alejandrogaray|santaelena": [
    "ACEITE",
    "CALAMBOMBO DE CERDO",
    "DESPERDICIO",
    "EMPELLA",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO SECO",
    "MANTECA",
    "SEBO EN RAMA"
  ],
  "sevillanasantaelena|sevillanasantaelena": [
    "ACEITE",
    "CALAMBOMBO DE CERDO",
    "DESPERDICIO",
    "EMPELLA",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO SECO",
    "MANTECA",
    "SEBO EN RAMA"
  ],
  "barbaragomez|cavasa": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "loslagos|cavasa": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "caribe|cavasa": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES"
  ],
  "sevillana|cavasa": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "migancapital|cavasa": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "freddyhernandez|cavasa": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "edinsonaguirre|cavasa": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "lareserva|cavasa": [
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "HUESO PROMOCION",
    "PIELES",
    "SEBO EN RAMA"
  ],
  "supermercadoscaribe": [
    "DESPERDICIO",
    "SEBO EN RAMA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "PIEL POLLO"
  ],
  "canaveral": [
    "CALAMBOMBO DE CERDO",
    "DESPERDICIO",
    "GORDANA",
    "HUESO BLANCO",
    "HUESO DE CERDO",
    "PIEL POLLO",
    "SEBO EN RAMA"
  ]
};

function normalizarClaveTarifa(str) {
    if (!str) return "";
    return String(str).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

// Filtra cadenas no productivas (novedades / visitas fallidas) para que nunca entren al catálogo de materias primas
function esProductoValidoCatalogo(prod) {
    const raw = String(prod || "").trim();
    if (!raw) return false;
    const norm = raw
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, " ");
    if (
        norm.includes("VISITA FALLIDA") ||
        norm.includes("SERVICIO CANCELADO") ||
        norm.includes("CLIENTE CANCELA") ||
        norm.includes("SIN MATERIA PRIMA") ||
        norm.includes("NOVEDAD") ||
        norm.includes("(0 KG)") ||
        norm.includes("(0KG)")
    ) {
        return false;
    }
    return true;
}

function limpiarListaProductosCatalogo(lista) {
    if (!Array.isArray(lista)) return [];
    const out = [];
    const seen = new Set();
    lista.forEach(p => {
        const clean = String(p || "").trim().toUpperCase();
        if (!clean || !esProductoValidoCatalogo(clean)) return;
        if (!seen.has(clean)) {
            seen.add(clean);
            out.push(clean);
        }
    });
    return out;
}

const PUNTOS_CATALOGO_INDEPENDIENTE = new Set([
    "cavasa",
    "santaelena",
    "sevillanasantaelena",
    "canaveralmatadero"
]);

let MAPA_PROVEEDOR_PRODUCTOS_GENERALES = (function() {
    const gen = {};
    Object.keys(CATALOGO_TARIFAS_PROVEEDORES_DEFAULT).forEach(k => {
        if (!k.includes("|")) {
            gen[k] = limpiarListaProductosCatalogo(CATALOGO_TARIFAS_PROVEEDORES_DEFAULT[k]);
        }
    });
    return gen;
})();

let MAPA_PROVEEDOR_PRODUCTOS = (function() {
    const merged = Object.assign({}, CATALOGO_TARIFAS_PROVEEDORES_DEFAULT);
    let huboPurgados = false;
    try {
        const stored = localStorage.getItem("proteinagro_proveedor_productos");
        if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed && typeof parsed === "object") {
                Object.assign(merged, parsed);
            }
        }
    } catch (e) {}

    Object.keys(merged).forEach(k => {
        const orig = Array.isArray(merged[k]) ? merged[k] : [];
        const clean = limpiarListaProductosCatalogo(orig);
        if (clean.length !== orig.length) huboPurgados = true;
        merged[k] = clean;
    });

    if (huboPurgados) {
        try {
            localStorage.setItem("proteinagro_proveedor_productos", JSON.stringify(merged));
        } catch (e) {}
    }
    return merged;
})();

productosOficialesSheets = limpiarListaProductosCatalogo(productosOficialesSheets);

let MOSTRAR_TODOS_LOS_PRODUCTOS = false;

function getProductosPorProveedor(provRaw, puntoRaw) {
    if (!provRaw || provRaw === "TODOS" || provRaw === "OTRO") return null;
    const kProv = normalizarClaveTarifa(provRaw);
    const kPunto = normalizarClaveTarifa(puntoRaw);

    const puntoProds = (kProv && kPunto) ? limpiarListaProductosCatalogo(MAPA_PROVEEDOR_PRODUCTOS[kProv + "|" + kPunto]) : [];
    const generalesProds = kProv ? limpiarListaProductosCatalogo(MAPA_PROVEEDOR_PRODUCTOS_GENERALES[kProv] || []) : [];
    const provProds = kProv ? limpiarListaProductosCatalogo(MAPA_PROVEEDOR_PRODUCTOS[kProv]) : [];
    const fallbackPuntoProds = kPunto ? limpiarListaProductosCatalogo(MAPA_PROVEEDOR_PRODUCTOS[kPunto]) : [];

    // Sedes con tarifario/catálogo dedicado no heredan otros puntos ni globales
    if (kPunto && PUNTOS_CATALOGO_INDEPENDIENTE.has(kPunto) && puntoProds.length > 0) {
        return puntoProds;
    }

    if (puntoProds.length > 0 || generalesProds.length > 0 || provProds.length > 0) {
        const baseList = generalesProds.length > 0 ? generalesProds : provProds;
        const combinados = limpiarListaProductosCatalogo([...baseList, ...puntoProds]);
        if (combinados.length > 0) return combinados;
    }

    if (fallbackPuntoProds.length > 0) {
        return fallbackPuntoProds;
    }
    return null;
}

function registrarProductoEnMapaLocal(prov, punto, prod) {
    if (!prod || !esProductoValidoCatalogo(prod)) return;
    const cleanProd = String(prod).trim().toUpperCase();
    productosOficialesSheets = limpiarListaProductosCatalogo(productosOficialesSheets);
    if (!productosOficialesSheets.includes(cleanProd)) {
        productosOficialesSheets.push(cleanProd);
    }
    const kProv = normalizarClaveTarifa(prov);
    const kPunto = normalizarClaveTarifa(punto);
    if (kProv) {
        if (!MAPA_PROVEEDOR_PRODUCTOS[kProv]) MAPA_PROVEEDOR_PRODUCTOS[kProv] = [];
        if (!MAPA_PROVEEDOR_PRODUCTOS[kProv].includes(cleanProd)) {
            MAPA_PROVEEDOR_PRODUCTOS[kProv].push(cleanProd);
        }
    }
    if (kProv && kPunto) {
        const keyPunto = kProv + "|" + kPunto;
        if (!MAPA_PROVEEDOR_PRODUCTOS[keyPunto]) {
            MAPA_PROVEEDOR_PRODUCTOS[keyPunto] = (MAPA_PROVEEDOR_PRODUCTOS[kProv] && Array.isArray(MAPA_PROVEEDOR_PRODUCTOS[kProv]))
                ? [...MAPA_PROVEEDOR_PRODUCTOS[kProv]]
                : [];
        }
        if (!MAPA_PROVEEDOR_PRODUCTOS[keyPunto].includes(cleanProd)) {
            MAPA_PROVEEDOR_PRODUCTOS[keyPunto].push(cleanProd);
        }
    }
    try {
        localStorage.setItem("proteinagro_proveedor_productos", JSON.stringify(MAPA_PROVEEDOR_PRODUCTOS));
        localStorage.setItem("proteinagro_productos_cache", JSON.stringify(productosOficialesSheets));
    } catch (e) {
        console.warn("Aviso al persistir catálogo de productos:", e);
    }
}

function actualizarCatalogoProductosSegunSeleccion() {
    const provSel = document.getElementById("proveedor");
    const headerEl = document.getElementById("product-filter-header");
    const labelEl = document.getElementById("product-filter-label");
    const toggleBtn = document.getElementById("btn-toggle-todos-productos");
    const prov = (provSel?.value || "").trim();
    const punto = typeof obtenerPuntoSeleccionado === "function" ? obtenerPuntoSeleccionado() : "";
    productosOficialesSheets = limpiarListaProductosCatalogo(productosOficialesSheets);
    const prodsProveedor = getProductosPorProveedor(prov, punto);
    if (prodsProveedor && prodsProveedor.length > 0) {
        if (headerEl) headerEl.style.display = "flex";
        const provCorto = prov.length > 22 ? prov.substring(0, 20) + "..." : prov;
        if (labelEl) {
            labelEl.innerHTML = "⭐ <strong>" + prodsProveedor.length + " materias primas de " + escapeHtml(provCorto) + "</strong>";
        }
        if (!MOSTRAR_TODOS_LOS_PRODUCTOS) {
            if (toggleBtn) {
                toggleBtn.textContent = "Ver todo el catálogo (" + productosOficialesSheets.length + ") ▾";
                toggleBtn.title = "Mostrar todas las materias primas oficiales";
            }
            renderDynamicProducts(prodsProveedor, true, prodsProveedor);
        } else {
            if (toggleBtn) {
                toggleBtn.textContent = "Ver solo sugeridos (" + prodsProveedor.length + ") ▴";
                toggleBtn.title = "Filtrar solo las materias primas asignadas a este proveedor";
            }
            renderDynamicProducts(productosOficialesSheets, false, prodsProveedor);
        }
    } else {
        if (headerEl) headerEl.style.display = "none";
        renderDynamicProducts(productosOficialesSheets);
    }
}


const MAPA_HOMOLOGACION_PRODUCTOS_PESTANA = {
    "ACEITE": "ACEITE",
    "ACEITE USADO": "ACEITE",
    "ACEITE PALMA": "ACEITE",
    "ACEITE SOLLA": "ACEITE",
    "CABEZAS": "CABEZAS",
    "CABEZA": "CABEZAS",
    "CABEZA DE CERDO": "CABEZAS",
    "CABEZAS DE CERDO": "CABEZAS",
    "DESPERDICIO": "DESPERDICIO",
    "DESPERDICIOS": "DESPERDICIO",
    "DESPERDICIO DE RES": "DESPERDICIO",
    "DESPERDICIO DE POLLO": "DESPERDICIO",
    "HARINA CARNE": "DESPERDICIO",
    "HARINA/CARNE": "DESPERDICIO",
    "HARINA DE CARNE": "DESPERDICIO",
    "HARINA DE SANGRE": "DESPERDICIO",
    "CERDO": "DESPERDICIO",
    "GARRA": "DESPERDICIO",
    "REBANADO": "DESPERDICIO",
    "EMPELLA": "EMPELLA",
    "GORDANA": "GORDANA",
    "HUESO BLANCO": "HUESO BLANCO",
    "HUESO": "HUESO BLANCO",
    "HUESOS": "HUESO BLANCO",
    "HUESO DE RES": "HUESO BLANCO",
    "HUESO CARNUDO": "HUESO BLANCO",
    "HUESO FEMUR": "HUESO BLANCO",
    "HUESO FERMUR": "HUESO BLANCO",
    "HUESO PICADO": "HUESO BLANCO",
    "HUESO CALCINADO": "HUESO BLANCO",
    "HUESO VAPORIZADO": "HUESO BLANCO",
    "HARINA DE HUESO VAPORIZADA": "HUESO BLANCO",
    "HUESO DE CERDO": "HUESO DE CERDO",
    "HUESO CERDO": "HUESO DE CERDO",
    "HUESOS DE CERDO": "HUESO DE CERDO",
    "HUESO PORCINO": "HUESO DE CERDO",
    "HUESO DE POLLO": "HUESO DE POLLO",
    "HUESO POLLO": "HUESO DE POLLO",
    "HUESO PROMOCION": "HUESO PROMOCION",
    "HUESO EN PROMOCION": "HUESO PROMOCION",
    "HUESO PROMO": "HUESO PROMOCION",
    "HUESO SECO": "HUESO SECO",
    "HUESOS SECOS": "HUESO SECO",
    "LENA": "LEÑA",
    "LEÑA": "LEÑA",
    "MANTECA": "MANTECA",
    "GRASA": "MANTECA",
    "GRASA DE POLLO": "MANTECA",
    "MANTEQUILLA": "MANTEQUILLA",
    "MARGARINA": "MARGARINA",
    "OREJAS DE CERDO": "OREJAS DE CERDO",
    "OREJA DE CERDO": "OREJAS DE CERDO",
    "PIEL POLLO": "PIEL POLLO",
    "PIEL DE POLLO": "PIEL POLLO",
    "PIELE DE POLLO": "PIEL POLLO",
    "PIELES": "PIELES",
    "PIEL": "PIELES",
    "CUERO": "PIELES",
    "PULMON DE CERDO": "PULMON DE CERDO",
    "PULMON CERDO": "PULMON DE CERDO",
    "CALAMBOMBO DE CERDO": "CALAMBOMBO DE CERDO",
    "CALAMBOMBO CERDO": "CALAMBOMBO DE CERDO",
    "CALAMBOMBO DE RES": "CALAMBOMBO DE RES",
    "CALAMBOMBO RES": "CALAMBOMBO DE RES",
    "SEBO EN RAMA": "SEBO EN RAMA",
    "SEBO": "SEBO EN RAMA",
    "SEB0": "SEBO EN RAMA",
    "SEBO RAMA": "SEBO EN RAMA",
    "SEBO DE RES": "SEBO EN RAMA",
    "SEBO BOVINO": "SEBO EN RAMA",
    "SEBO DERRETIDO": "SEBO EN RAMA",
    "SEBO SALADO": "SEBO EN RAMA",
    "TRAQUEAS": "TRAQUEAS",
    "TRAQUEA": "TRAQUEAS"
};

function homologarProductoPestana(nombre) {
    if (!nombre) return "";
    const raw = String(nombre).trim();
    if (!raw || /visita\s*fallida|novedad|servicio\s*cancelado|sin\s*materia/i.test(raw)) return "";
    const upper = raw.toUpperCase().replace(/\s+/g, " ").trim();
    if (MAPA_HOMOLOGACION_PRODUCTOS_PESTANA[upper]) return MAPA_HOMOLOGACION_PRODUCTOS_PESTANA[upper];
    const sinTildes = upper.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (MAPA_HOMOLOGACION_PRODUCTOS_PESTANA[sinTildes]) return MAPA_HOMOLOGACION_PRODUCTOS_PESTANA[sinTildes];
    const catalogo = (Array.isArray(productosOficialesSheets) && productosOficialesSheets.length > 0) ? productosOficialesSheets : DEFAULT_PRODUCTOS;
    const matchOficial = catalogo.find(p => p.toUpperCase() === upper || p.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") === sinTildes);
    return matchOficial ? matchOficial.toUpperCase() : "";
}
const DEFAULT_CONDUCTORES = [
    "Ricardo Sepulveda",
    "Hernando Prado",
    "Emer Rodriguez",
    "Jairo Peña",
    "Carolina Becerra",
    "Luz Elena Lopez",
    "Francisco Larrahondo",
    "Daniela Marquez"
];
const DEFAULT_RUTAS = [
    "RUTA 1: Santa Elena / Cavasa",
    "RUTA 2: Cali (Norte / Centro / Sur / Oriente)",
    "RUTA 2: Cali Sur / Oriente/ Juanchito)",
    "RUTA 3: Puerto Tejada / Villarica / Jamundí / Pance",
    "RUTA 4: Buga / Roldanillo / Zarzal / Tuluá",
    "RUTA 5: Palmira / Villagorgona / Carmelo",
    "RUTA 6: Oriente/Sur",
    "RUTA 7: Yumbo/Belalcazar",
    "PLANTA SAN JOAQUIN"
];

const PRODUCT_DISPLAY_MAP = {
    "ACEITE": { emoji: "🛢️", label: "ACEITE" },
    "CABEZAS": { emoji: "🐮", label: "CABEZAS" },
    "CALAMBOMBO DE CERDO": { emoji: "🦴", label: "CALAMBOMBO CERDO" },
    "CALAMBOMBO CERDO": { emoji: "🦴", label: "CALAMBOMBO CERDO" },
    "CALAMBOMBO DE RES": { emoji: "🦴", label: "CALAMBOMBO RES" },
    "CALAMBOMBO RES": { emoji: "🦴", label: "CALAMBOMBO RES" },
    "DESPERDICIO": { emoji: "🗑️", label: "DESPERDICIO" },
    "EMPELLA": { emoji: "🐷", label: "EMPELLA" },
    "GORDANA": { emoji: "🥓", label: "GORDANA" },
    "HARINA CARNE": { emoji: "🥩", label: "HARINA CARNE" },
    "HARINA DE HUESO VAPORIZADA": { emoji: "🦴", label: "H. VAPORIZADO" },
    "HUESO BLANCO": { emoji: "🦴", label: "HUESO BLANCO" },
    "HUESO CALCINADO": { emoji: "🦴", label: "HUESO CALCINADO" },
    "HUESO DE CERDO": { emoji: "🐷", label: "HUESO CERDO" },
    "HUESO CERDO": { emoji: "🐷", label: "HUESO CERDO" },
    "HUESO PROMOCION": { emoji: "🦴", label: "H. PROMOCION" },
    "HUESO SECO": { emoji: "🦴", label: "HUESO SECO" },
    "LEÑA": { emoji: "🪵", label: "LEÑA" },
    "MANTECA": { emoji: "🧈", label: "MANTECA" },
    "MANTEQUILLA": { emoji: "🧈", label: "MANTEQUILLA" },
    "MARGARINA": { emoji: "🧈", label: "MARGARINA" },
    "OREJAS DE CERDO": { emoji: "🐷", label: "OREJAS CERDO" },
    "OREJAS CERDO": { emoji: "🐷", label: "OREJAS CERDO" },
    "PIEL POLLO": { emoji: "🐔", label: "PIEL POLLO" },
    "PIELES": { emoji: "📦", label: "PIELES" },
    "PULMON DE CERDO": { emoji: "🫁", label: "PULMON CERDO" },
    "PULMON CERDO": { emoji: "🫁", label: "PULMON CERDO" },
    "SEBO": { emoji: "🧈", label: "SEBO" },
    "SEBO EN RAMA": { emoji: "🧈", label: "SEBO EN RAMA" },
    "TRAQUEAS": { emoji: "🥩", label: "TRAQUEAS" }
};

function getEmojiForProduct(name) {
    const key = (name || '').trim().toUpperCase();
    if (key.includes('VISITA FALLIDA') || key.includes('NOVEDAD')) return '⚠️';
    if (PRODUCT_DISPLAY_MAP[key]) return PRODUCT_DISPLAY_MAP[key].emoji;

    if (key.includes('ACEITE')) return '🛢️';
    if (key.includes('CABEZAS')) return '🐮';
    if (key.includes('CALAMBOMBO')) return '🦴';
    if (key.includes('DESPERDICIO')) return '🗑️';
    if (key.includes('OREJAS')) return '🐷';
    if (key.includes('EMPELLA')) return '🐷';
    if (key.includes('HUESO') && (key.includes('CERDO') || key.includes('PUERCO') || key.includes('COCHINO'))) return '🐷';
    if (key.includes('HUESO')) return '🦴';
    if (key.includes('GORDANA')) return '🥓';
    if (key.includes('HARINA')) return '🥩';
    if (key.includes('LEÑA') || key.includes('LENA')) return '🪵';
    if (key.includes('MANTECA') || key.includes('MARGARINA') || key.includes('MANTEQUILLA') || key.includes('SEBO')) return '🧈';
    if (key.includes('POLLO') || key.includes('PIEL')) return '🐔';
    if (key.includes('PULMON')) return '🫁';
    if (key.includes('TRAQUEAS') || key.includes('CARNE')) return '🥩';
    return '📦';
}

function getDisplayLabelForProduct(name) {
    const key = (name || '').trim().toUpperCase();
    if (PRODUCT_DISPLAY_MAP[key]) return PRODUCT_DISPLAY_MAP[key].label;
    return name;
}

function obtenerPuntoSeleccionado() {
    const sucursalSel = document.getElementById('sucursal');
    if (!sucursalSel) return '';
    const val = (sucursalSel.value || '').trim();
    if (!val) return '';
    if (val === 'OTRA_SUCURSAL') {
        const customInput = document.getElementById('custom-sucursal');
        return customInput ? customInput.value.trim() : '';
    }
    return sucursalSel.options[sucursalSel.selectedIndex]?.text || val;
}

function validarPuntoObligatorio(mostrarAlerta = true) {
    const sucursalSel = document.getElementById('sucursal');
    const customSuc = document.getElementById('custom-sucursal');
    const errorMsg = document.getElementById('sucursal-error');
    const customErrorMsg = document.getElementById('custom-sucursal-error');

    // Limpiar errores previos
    if (sucursalSel) sucursalSel.classList.remove('input-error');
    if (customSuc) customSuc.classList.remove('input-error');
    if (errorMsg) errorMsg.style.display = 'none';
    if (customErrorMsg) customErrorMsg.style.display = 'none';

    if (!sucursalSel || !sucursalSel.value || sucursalSel.value === '') {
        if (sucursalSel) {
            sucursalSel.classList.add('input-error');
            sucursalSel.focus();
            sucursalSel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        if (errorMsg) errorMsg.style.display = 'block';
        if (mostrarAlerta) {
            alert('⚠️ Campo Obligatorio: Debe registrar o seleccionar el Punto / Lugar de Recolección antes de continuar.');
        }
        return false;
    }

    if (sucursalSel.value === 'OTRA_SUCURSAL') {
        const customVal = customSuc ? customSuc.value.trim() : '';
        if (!customVal) {
            if (customSuc) {
                customSuc.classList.add('input-error');
                customSuc.focus();
                customSuc.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            if (customErrorMsg) customErrorMsg.style.display = 'block';
            if (mostrarAlerta) {
                alert('⚠️ Campo Obligatorio: Por favor escriba el nombre del nuevo Punto / Sucursal.');
            }
            return false;
        }
    }

    return true;
}

function renderDynamicProducts(prods, sonFrecuentes = false, listaFrecuentes = []) {
    const prodsLimpios = limpiarListaProductosCatalogo(prods);
    productosOficialesSheets = limpiarListaProductosCatalogo(productosOficialesSheets);
    if (prodsLimpios.length > 0) {
        prodsLimpios.forEach(pUpper => {
            if (pUpper && !productosOficialesSheets.includes(pUpper)) {
                productosOficialesSheets.push(pUpper);
            }
        });
    }
    const grid = document.getElementById('product-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const prodsOrdenados = prodsLimpios.slice().sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
    const setFrecuentes = new Set(limpiarListaProductosCatalogo(listaFrecuentes));

    prodsOrdenados.forEach(pName => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'product-btn';
        if (sonFrecuentes || setFrecuentes.has(pName)) {
            btn.classList.add('frecuente');
        }
        if (currentProduct === pName) {
            btn.classList.add('active');
        }
        btn.dataset.value = pName;
        btn.innerHTML = `${getEmojiForProduct(pName)} ${getDisplayLabelForProduct(pName)}`;
        btn.addEventListener('click', () => {
            // 1. Validar que Conductor esté seleccionado
            const conductorSel = document.getElementById('conductor');
            if (!conductorSel || !conductorSel.value) {
                if (conductorSel) {
                    conductorSel.classList.add('input-error');
                    conductorSel.focus();
                    conductorSel.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                alert("⚠️ Por favor seleccione primero el Conductor.");
                return;
            } else {
                conductorSel.classList.remove('input-error');
            }

            // 2. Validar que Ruta esté seleccionada
            const rutaSel = document.getElementById('ruta');
            if (!rutaSel || !rutaSel.value) {
                if (rutaSel) {
                    rutaSel.classList.add('input-error');
                    rutaSel.focus();
                    rutaSel.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                alert("⚠️ Por favor seleccione primero la Ruta de Recolección.");
                return;
            } else {
                rutaSel.classList.remove('input-error');
            }

            // 3. Validar que Proveedor esté seleccionado
            const provSel = document.getElementById('proveedor');
            if (!provSel || !provSel.value) {
                if (provSel) {
                    provSel.classList.add('input-error');
                    provSel.focus();
                    provSel.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                alert("⚠️ Por favor seleccione primero el Proveedor / Razón Social.");
                return;
            } else {
                provSel.classList.remove('input-error');
            }

            // 4. Validar que Punto / Lugar de Recolección esté seleccionado
            if (!validarPuntoObligatorio(true)) {
                return;
            }

            document.querySelectorAll('.product-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentProduct = pName;
            const selInput = document.getElementById('producto-seleccionado');
            if (selInput) selInput.value = currentProduct;

            // Adaptar interfaz de unidad (Kg vs Atados)
            actualizarInterfazUnidadProducto(currentProduct);

            if (kilosGroup) kilosGroup.style.display = 'block';
            if (kilosInput) {
                kilosInput.focus();
                kilosInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });
        grid.appendChild(btn);
    });
}

function renderDynamicDrivers(drivers) {
    // 1. Selector en Formulario de Recolección
    const select = document.getElementById('conductor');
    if (select) {
        const currentVal = CURRENT_LOGGED_DRIVER || select.value;
        select.innerHTML = '<option value="" disabled selected>Seleccione su nombre</option>';
        drivers.forEach(d => {
            const cleanD = aNombrePropio(d);
            const opt = document.createElement('option');
            opt.value = cleanD;
            opt.textContent = cleanD;
            select.appendChild(opt);
        });
        if (currentVal) {
            const cleanCurrent = aNombrePropio(currentVal);
            select.value = cleanCurrent;
            if (!select.value) {
                const optMissing = document.createElement('option');
                optMissing.value = cleanCurrent;
                optMissing.textContent = cleanCurrent;
                select.appendChild(optMissing);
                select.value = cleanCurrent;
            }
            if (CURRENT_LOGGED_DRIVER) {
                select.setAttribute('disabled', 'disabled');
                select.classList.add('driver-locked');
            }
        }
    }

    // 2. Selector en Pantalla de Login Conductor
    const loginSelect = document.getElementById('login-conductor');
    if (loginSelect) {
        const currentLoginVal = loginSelect.value;
        loginSelect.innerHTML = '<option value="" disabled selected>Seleccione su nombre...</option>';
        drivers.forEach(d => {
            const cleanD = aNombrePropio(d);
            const opt = document.createElement('option');
            opt.value = cleanD;
            opt.textContent = cleanD;
            loginSelect.appendChild(opt);
        });
        if (currentLoginVal) loginSelect.value = aNombrePropio(currentLoginVal);
    }
}

function obtenerEtiquetaRutaVisible(r, routes) {
    const num = getNumeroRuta(r);
    if (!num) return r;
    const hermanas = Array.isArray(routes) ? routes.filter(x => getNumeroRuta(x) === num) : [];
    if (hermanas.length < 2) return r;
    const freqs = [];
    if (Array.isArray(MATRIZ_PUNTOS_RUTAS) && MATRIZ_PUNTOS_RUTAS.length > 0) {
        MATRIZ_PUNTOS_RUTAS.forEach(it => {
            if (!it || it.estado === 'Inactivo') return;
            if (rutasCoinciden(it.ruta, r) && it.frecuencia) {
                const f = String(it.frecuencia).trim();
                if (f && !freqs.includes(f)) freqs.push(f);
            }
        });
    }
    if (freqs.length > 0) {
        return `${r}  ·  📅 ${freqs.join(' / ')}`;
    }
    return r;
}

function rutaProgramadaParaHoy(rutaStr) {
    if (!rutaStr || rutaStr === 'OTRA') return false;
    if (!Array.isArray(MATRIZ_PUNTOS_RUTAS) || MATRIZ_PUNTOS_RUTAS.length === 0) return false;
    if (typeof puntoAplicaParaDia !== 'function') return false;
    const hoyIdx = new Date().getDay();
    return MATRIZ_PUNTOS_RUTAS.some(it =>
        it && it.estado !== 'Inactivo' &&
        rutasCoinciden(it.ruta, rutaStr) &&
        puntoAplicaParaDia(it.frecuencia, hoyIdx)
    );
}

function renderDynamicRoutes(routes) {
    const select = document.getElementById('ruta');
    if (!select) return;
    const currentVal = select.value || '';
    select.innerHTML = '<option value="" disabled selected>Seleccione la ruta</option>';

    const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const nombreDiaHoy = diasSemana[new Date().getDay()] || 'Hoy';
    const rutasHoy = [];
    const rutasOtrosDias = [];
    (Array.isArray(routes) ? routes : []).forEach(r => {
        if (rutaProgramadaParaHoy(r)) rutasHoy.push(r);
        else rutasOtrosDias.push(r);
    });

    const appendRutaOpt = (container, r) => {
        const opt = document.createElement('option');
        opt.value = r;
        opt.textContent = obtenerEtiquetaRutaVisible(r, routes);
        container.appendChild(opt);
    };

    if (rutasHoy.length > 0 && rutasOtrosDias.length > 0) {
        const grpHoy = document.createElement('optgroup');
        grpHoy.label = `📅 RUTAS PROGRAMADAS PARA HOY (${nombreDiaHoy.toUpperCase()})`;
        rutasHoy.forEach(r => appendRutaOpt(grpHoy, r));
        select.appendChild(grpHoy);

        const grpOtras = document.createElement('optgroup');
        grpOtras.label = '🗺️ OTRAS RUTAS (OTROS DÍAS)';
        rutasOtrosDias.forEach(r => appendRutaOpt(grpOtras, r));
        select.appendChild(grpOtras);
    } else {
        (Array.isArray(routes) ? routes : []).forEach(r => appendRutaOpt(select, r));
    }

    const optOtra = document.createElement('option');
    optOtra.value = 'OTRA';
    optOtra.textContent = '➕ Otra / Nueva Ruta...';
    select.appendChild(optOtra);
    if (currentVal) {
        select.value = currentVal;
        if (!select.value && currentVal !== 'OTRA') {
            const keyTarget = normalizarClaveRuta(currentVal);
            for (let i = 0; i < select.options.length; i++) {
                if (select.options[i].value && select.options[i].value !== 'OTRA' &&
                    normalizarClaveRuta(select.options[i].value) === keyTarget) {
                    select.selectedIndex = i;
                    break;
                }
            }
        }
        if (!select.value && currentVal !== 'OTRA') {
            const optKeep = document.createElement('option');
            optKeep.value = currentVal;
            optKeep.textContent = currentVal;
            select.insertBefore(optKeep, optOtra);
            select.value = currentVal;
        }
    }
    populardropdownProveedoresPorRuta(select.value || '', true);
    const activeProv = document.getElementById('proveedor')?.value || '';
    if (activeProv && activeProv !== 'OTRO' && activeProv !== 'TODOS') {
        populardropdownSucursales(activeProv, true);
    } else {
        resetearDropdownSucursal();
    }
    if (select.value) {
        renderizarCronogramaRuta(select.value);
    }
}

function procesarPuntosRutasDinamicos(puntosArray) {
    if (!Array.isArray(puntosArray) || puntosArray.length === 0) return;

    MATRIZ_PUNTOS_RUTAS = puntosArray
        .filter(item => item && item.punto && item.estado !== 'Inactivo')
        .map(item => ({
            ...item,
            proveedor: homologarNombreProveedor(item.proveedor),
            punto: homologarNombrePunto(item.punto)
        }));

    // Limpiar mapas dinámicos previos para evitar arrastrar datos obsoletos
    for (let k in PUNTO_TO_PROVEEDOR_MAP) delete PUNTO_TO_PROVEEDOR_MAP[k];
    for (let k in PUNTO_TO_PROVEEDORES_SET) delete PUNTO_TO_PROVEEDORES_SET[k];
    for (let k in PUNTOS_POR_RUTA) delete PUNTOS_POR_RUTA[k];
    for (let k in PROVEEDORES_POR_RUTA) delete PROVEEDORES_POR_RUTA[k];
    for (let k in CRONOGRAMA_RUTAS) delete CRONOGRAMA_RUTAS[k];

    MATRIZ_PUNTOS_RUTAS.forEach(item => {
        const punto = homologarNombrePunto(item.punto);
        const prov = homologarNombreProveedor(item.proveedor || 'PROVEEDOR GENERAL');
        const ruta = (item.ruta || 'Ruta General').trim();

        if (!PUNTO_TO_PROVEEDORES_SET[punto]) PUNTO_TO_PROVEEDORES_SET[punto] = [];
        if (!PUNTO_TO_PROVEEDORES_SET[punto].includes(prov)) PUNTO_TO_PROVEEDORES_SET[punto].push(prov);

        if (!PUNTO_TO_PROVEEDOR_MAP[punto]) {
            PUNTO_TO_PROVEEDOR_MAP[punto] = prov;
        }

        if (!PUNTOS_POR_RUTA[ruta]) PUNTOS_POR_RUTA[ruta] = [];
        if (!PUNTOS_POR_RUTA[ruta].includes(punto)) PUNTOS_POR_RUTA[ruta].push(punto);

        if (!PROVEEDORES_POR_RUTA[ruta]) PROVEEDORES_POR_RUTA[ruta] = [];
        if (!PROVEEDORES_POR_RUTA[ruta].includes(prov)) PROVEEDORES_POR_RUTA[ruta].push(prov);

        if (item.horario && item.horario.trim() !== '') {
            if (!CRONOGRAMA_RUTAS[ruta]) CRONOGRAMA_RUTAS[ruta] = [];
            const exists = CRONOGRAMA_RUTAS[ruta].some(c => c.cliente === punto);
            if (!exists) {
                CRONOGRAMA_RUTAS[ruta].push({
                    hora: item.horario,
                    cliente: punto,
                    proveedor: prov,
                    direccion: item.direccion || '',
                    tel: item.telefono || ''
                });
            }
        }
    });

    const selectRutaEl = document.getElementById('ruta');
    if (selectRutaEl && selectRutaEl.options.length > 0) {
        const currentRoutes = Array.from(selectRutaEl.options).map(o => o.value).filter(v => v && v !== 'OTRA');
        Array.from(selectRutaEl.options).forEach(opt => {
            if (opt.value && opt.value !== 'OTRA') {
                opt.textContent = obtenerEtiquetaRutaVisible(opt.value, currentRoutes);
            }
        });
    }
    const activeRuta = selectRutaEl?.value || '';
    populardropdownProveedoresPorRuta(activeRuta, true);
    const activeProv = document.getElementById('proveedor')?.value || '';
    if (activeProv && activeProv !== 'OTRO' && activeProv !== 'TODOS') {
        populardropdownSucursales(activeProv, true);
    } else {
        resetearDropdownSucursal();
    }
}

// Sincronización directa en vivo con la hoja de Conductores de Google Sheets vía Gviz
async function sincronizarCredencialesDesdeGviz() {
    try {
        const gvizUrl = 'https://docs.google.com/spreadsheets/d/1eQSRvG7vWkIoW3AT5e6Ahi7ndWF6P4OG_Alxo2Go0lU/gviz/tq?tqx=out:csv&sheet=Conductores&t=' + Date.now();
        const res = await fetch(gvizUrl);
        if (res.ok) {
            const csvText = await res.text();
            const lines = csvText.split(/\r?\n/);
            const gvizConductores = [];
            for (let i = 1; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line) continue;
                const cols = [];
                let cur = '';
                let inQuotes = false;
                for (let j = 0; j < line.length; j++) {
                    const char = line[j];
                    if (char === '"') {
                        inQuotes = !inQuotes;
                    } else if (char === ',' && !inQuotes) {
                        cols.push(cur.trim());
                        cur = '';
                    } else {
                        cur += char;
                    }
                }
                cols.push(cur.trim());

                const rawNombre = cols[0] ? cols[0].replace(/^"|"$/g, '').trim() : '';
                const estado = (cols[1] ? cols[1].replace(/^"|"$/g, '').trim() : 'Activo').toLowerCase();
                const clave = cols[2] !== undefined ? cols[2].replace(/^"|"$/g, '').trim() : '';

                if (rawNombre && estado !== 'inactivo') {
                    // Normalizar a Nombre Propio (Title Case) para visualización siempre profesional
                    const nombre = aNombrePropio(rawNombre);

                    if (nombre.toLowerCase() === 'admin' || nombre.toLowerCase() === 'administrador') {
                        if (clave && clave !== '0000') {
                            ADMIN_CLAVE_CONFIG = clave;
                            try { localStorage.setItem('proteinagro_admin_clave', clave); } catch(e) {}
                        }
                    } else {
                        if (!gvizConductores.includes(nombre)) {
                            gvizConductores.push(nombre);
                        }
                        if (clave) {
                            CONDUCTORES_AUTH[nombre] = clave;
                            CONDUCTORES_AUTH[rawNombre] = clave;
                            CONDUCTORES_AUTH[nombre.toLowerCase()] = clave;
                            if (nombre.trim() !== nombre) {
                                CONDUCTORES_AUTH[nombre.trim()] = clave;
                            }
                            if (nombre === 'Carolina Becerra') CONDUCTORES_AUTH['Carolina'] = clave;
                            if (nombre === 'Daniela Marquez') CONDUCTORES_AUTH['Daniela'] = clave;
                        }
                    }
                }
            }

            if (gvizConductores.length > 0) {
                renderDynamicDrivers(gvizConductores);
                try {
                    localStorage.setItem('proteinagro_conductores_cache', JSON.stringify(gvizConductores));
                } catch(e) {}
            }

            try {
                localStorage.setItem('proteinagro_conductores_auth', JSON.stringify(CONDUCTORES_AUTH));
            } catch(e) {}
            console.log("✅ Conductores y credenciales sincronizados en vivo vía Google Sheets Gviz:", gvizConductores);
        }
    } catch (err) {
        console.warn("⚠️ No se pudo sincronizar credenciales vía Google Sheets Gviz:", err);
    }
}

// Sincronización directa de Productos y Puntos_Rutas vía Google Sheets Gviz (Alta disponibilidad anti-fallos)
// Lectura en vivo de la hoja Puntos_Rutas (fuente oficial de Proveedores y Puntos) vía Gviz CSV
async function refrescarPuntosRutasDesdeSheets() {
    if (!navigator.onLine) return false;
    try {
        const spreadsheetId = '1eQSRvG7vWkIoW3AT5e6Ahi7ndWF6P4OG_Alxo2Go0lU';
        const puntosUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=Puntos_Rutas&headers=1&t=${Date.now()}`;
        const resPuntos = await fetch(puntosUrl, { cache: 'no-store' });
        if (!resPuntos.ok) return false;
        const csvPuntos = await resPuntos.text();
        const lines = csvPuntos.split(/\r?\n/).filter(l => l.trim().length > 0);
        const gvizPuntos = [];
        for (let i = 1; i < lines.length; i++) {
            const cols = [];
            let cur = '';
            let inQuotes = false;
            for (let j = 0; j < lines[i].length; j++) {
                const char = lines[i][j];
                if (char === '"') inQuotes = !inQuotes;
                else if (char === ',' && !inQuotes) { cols.push(cur.trim()); cur = ''; }
                else cur += char;
            }
            cols.push(cur.trim());
            const r = cols.map(c => c.replace(/^"|"$/g, '').trim());
            if (r[0] && r[1] && r[2] && (r[7] || 'Activo').toLowerCase() !== 'inactivo') {
                gvizPuntos.push({
                    ruta: r[0],
                    proveedor: homologarNombreProveedor(r[1]),
                    punto: homologarNombrePunto(r[2]),
                    direccion: r[3] || '',
                    telefono: r[4] || '',
                    horario: r[5] || '',
                    frecuencia: r[6] || '',
                    estado: 'Activo'
                });
            }
        }
        if (gvizPuntos.length >= 20) {
            procesarPuntosRutasDinamicos(gvizPuntos);
            console.log("✅ Puntos_Rutas sincronizados directamente desde Google Sheets (Gviz):", gvizPuntos.length);
            return true;
        } else if (gvizPuntos.length > 0) {
            console.warn("⚠️ GViz retornó solo " + gvizPuntos.length + " puntos (posible filtro activo en hoja). Preservando catálogo base y fusionando.");
            const combinados = [...MATRIZ_PUNTOS_RUTAS];
            gvizPuntos.forEach(gp => {
                const idx = combinados.findIndex(p => p.ruta === gp.ruta && p.proveedor === gp.proveedor && p.punto === gp.punto);
                if (idx >= 0) combinados[idx] = gp;
                else combinados.push(gp);
            });
            procesarPuntosRutasDinamicos(combinados);
            return true;
        }
    } catch (ePuntos) {
        console.warn("Aviso Gviz Puntos_Rutas:", ePuntos);
    }
    return false;
}

// Lista oficial de proveedores tomada EXCLUSIVAMENTE de Puntos_Rutas (Google Sheets),
// deduplicada sin distinguir mayúsculas ni tildes (ej. "SEVILLANA" = "Sevillana").
function getProveedoresOficialesSheets() {
    const norm = s => (s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const mapa = new Map();
    (MATRIZ_PUNTOS_RUTAS || []).forEach(it => {
        if (!it || it.estado === 'Inactivo') return;
        const prov = homologarNombreProveedor(it.proveedor);
        if (!prov || prov === 'PROVEEDOR GENERAL') return;
        const k = norm(prov);
        if (k && !mapa.has(k)) mapa.set(k, prov);
    });
    return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
}

// ==============================================================================
// UTILIDADES DE TARIFAS: MONEDA COLOMBIANA, CSV CON COMILLAS Y VIGENCIA ISO (v1.9.10)
// ==============================================================================
let TARIFAS_CARIBE_GVIZ_LIST = [];

function parsePrecioMonedaCliente(val) {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'number') {
        return (isFinite(val) && val > 0) ? val : null;
    }
    let s = String(val).trim();
    if (!s || /pendiente/i.test(s)) return null;
    s = s.replace(/\$/g, '').replace(/cop/gi, '').replace(/\s+/g, '');
    if (!s || !/^[0-9.,+-]+$/.test(s)) return null;

    if (s.includes(',') && s.includes('.')) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
            s = s.replace(/\./g, '').replace(',', '.'); // Latino: 1.250,50 -> 1250.50
        } else {
            s = s.replace(/,/g, ''); // Anglo: 1,250.50 -> 1250.50
        }
    } else if (s.includes('.')) {
        const partsDot = s.split('.');
        if (partsDot.length === 2 && partsDot[1].length === 3 && parseInt(partsDot[0], 10) > 0) {
            s = partsDot[0] + partsDot[1]; // Miles Colombia: 1.300 -> 1300
        } else if (partsDot.length > 2) {
            s = partsDot.join(''); // Múltiples puntos: 1.200.000 -> 1200000
        }
    } else if (s.includes(',')) {
        const partsComma = s.split(',');
        if (partsComma.length === 2 && partsComma[1].length === 3 && parseInt(partsComma[0], 10) > 0) {
            s = partsComma[0] + partsComma[1]; // Miles con coma: 1,300 -> 1300
        } else if (partsComma.length > 2) {
            s = partsComma.join(''); // 1,200,000 -> 1200000
        } else {
            s = partsComma[0] + '.' + partsComma[1]; // Decimal con coma: 1250,50 -> 1250.5
        }
    }

    const num = parseFloat(s);
    return (!isNaN(num) && isFinite(num) && num > 0) ? num : null;
}

function parseCSVRowTarifas(row) {
    const result = [];
    if (typeof row !== 'string') return result;
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        if (ch === '"') {
            if (inQuotes && row[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += ch;
        }
    }
    result.push(current.trim());
    return result;
}

function obtenerFechaHoyIsoLocal() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function normalizarFechaVigenciaCliente(val) {
    if (val === null || val === undefined) return '2026-01-01';
    if (val instanceof Date && !isNaN(val.getTime())) {
        const y = val.getFullYear();
        const m = String(val.getMonth() + 1).padStart(2, '0');
        const d = String(val.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    const raw = String(val).trim();
    if (!raw) return '2026-01-01';

    const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (isoMatch) {
        return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
    }

    const latMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
    if (latMatch) {
        let y = latMatch[3];
        if (y.length === 2) y = '20' + y;
        return `${y}-${latMatch[2].padStart(2, '0')}-${latMatch[1].padStart(2, '0')}`;
    }

    return '2026-01-01';
}

async function sincronizarCatalogosDesdeGviz() {
    try {
        const spreadsheetId = '1eQSRvG7vWkIoW3AT5e6Ahi7ndWF6P4OG_Alxo2Go0lU';
        
        // 1. Sincronizar Productos directamente vía Gviz CSV
        try {
            const prodUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=Productos&t=${Date.now()}`;
            const resProd = await fetch(prodUrl);
            if (resProd.ok) {
                const csvProd = await resProd.text();
                const lines = csvProd.split(/\r?\n/).filter(l => l.trim().length > 0);
                const gvizProductos = [];
                for (let i = 1; i < lines.length; i++) {
                    const row = parseCSVRowTarifas(lines[i]);
                    const pName = row[0];
                    const pEstado = (row[1] || 'Activo').toLowerCase();
                    if (pName && pEstado !== 'inactivo' && esProductoValidoCatalogo(pName)) {
                        gvizProductos.push(pName);
                    }
                }
                if (gvizProductos.length > 0) {
                    renderDynamicProducts(gvizProductos);
                    console.log("✅ Productos sincronizados directamente desde Google Sheets (Gviz):", gvizProductos.length);
                }
            }
        } catch(eProd) {
            console.warn("Aviso Gviz Productos:", eProd);
        }

        // 2. Sincronizar Puntos_Rutas directamente vía Gviz CSV (&headers=1 para no perder la fila 1 de Ruta 1)
        await refrescarPuntosRutasDesdeSheets();

        // 3. Sincronizar catálogo maestro desacoplado desde Tarifas vía Gviz CSV (con vigencia y moneda CO)
        try {
            const tarifUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=Tarifas&headers=1&t=${Date.now()}`;
            const resTarif = await fetch(tarifUrl);
            if (resTarif.ok) {
                const csvTarif = await resTarif.text();
                const linesT = csvTarif.split(/\r?\n/).filter(l => l.trim().length > 0);
                const provsTarif = [];
                const hoyIso = obtenerFechaHoyIsoLocal();
                const caribeGvizRows = [];

                // Detección flexible de columnas en encabezados (fallback exacto a índices estándar 0..7)
                let idxProv = 1, idxPunto = 2, idxProd = 3, idxPrecio = 4, idxEstado = 5, idxVigente = 7;
                if (linesT.length > 0) {
                    const hdrs = parseCSVRowTarifas(linesT[0]).map(h =>
                        String(h || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                    );
                    hdrs.forEach((h, idx) => {
                        if (h.includes('proveedor')) idxProv = idx;
                        else if (h.includes('punto') || h.includes('sucursal')) idxPunto = idx;
                        else if (h.includes('producto') || h.includes('materia')) idxProd = idx;
                        else if (h.includes('precio') || h.includes('tarifa')) idxPrecio = idx;
                        else if (h.includes('estado')) idxEstado = idx;
                        else if (h.includes('vigente')) idxVigente = idx;
                    });
                }

                for (let i = 1; i < linesT.length; i++) {
                    const cols = parseCSVRowTarifas(linesT[i]);
                    const tProv = cols[idxProv] || '';
                    const tPunto = cols[idxPunto] || '';
                    const tProd = (cols[idxProd] || '').trim().toUpperCase();
                    const tEstado = (cols[idxEstado] || 'Activo').trim().toLowerCase();
                    const vigenteDesde = normalizarFechaVigenciaCliente(cols[idxVigente]);
                    const precioNum = parsePrecioMonedaCliente(cols[idxPrecio]);

                    if (tProv && tEstado !== 'inactivo') provsTarif.push(tProv);

                    // Solo inyectar al catálogo operativo tarifas activas, válidas (sin novedades) y ya vigentes hoy (vigenteDesde <= hoyIso)
                    if (tProv && tProd && tEstado !== 'inactivo' && vigenteDesde <= hoyIso && esProductoValidoCatalogo(tProd)) {
                        const kProv = normalizarClaveTarifa(tProv);
                        const kPunto = normalizarClaveTarifa(tPunto);
                        if (kProv) {
                            if (!MAPA_PROVEEDOR_PRODUCTOS[kProv]) MAPA_PROVEEDOR_PRODUCTOS[kProv] = [];
                            if (!MAPA_PROVEEDOR_PRODUCTOS[kProv].includes(tProd)) MAPA_PROVEEDOR_PRODUCTOS[kProv].push(tProd);
                            if (!kPunto) {
                                if (!MAPA_PROVEEDOR_PRODUCTOS_GENERALES[kProv]) MAPA_PROVEEDOR_PRODUCTOS_GENERALES[kProv] = [];
                                if (!MAPA_PROVEEDOR_PRODUCTOS_GENERALES[kProv].includes(tProd)) MAPA_PROVEEDOR_PRODUCTOS_GENERALES[kProv].push(tProd);
                            }
                        }
                        if (kProv && kPunto) {
                            const keyP = kProv + '|' + kPunto;
                            if (!MAPA_PROVEEDOR_PRODUCTOS[keyP]) MAPA_PROVEEDOR_PRODUCTOS[keyP] = [];
                            if (!MAPA_PROVEEDOR_PRODUCTOS[keyP].includes(tProd)) MAPA_PROVEEDOR_PRODUCTOS[keyP].push(tProd);
                        }
                    }

                    // Guardar tarifas activas de Caribe con su vigencia y punto (sin mezclar Cavasa ni futuras)
                    if (tEstado !== 'inactivo' && typeof esProveedorCaribe === 'function' && (esProveedorCaribe(tProv) || esProveedorCaribe(tPunto))) {
                        const prodClean = tProd.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                        if (prodClean && precioNum !== null && precioNum > 0) {
                            caribeGvizRows.push({
                                puntoNorm: normalizarClaveTarifa(tPunto),
                                prodClean: prodClean,
                                precio: precioNum,
                                vigenteDesde: vigenteDesde
                            });
                        }
                    }
                }
                TARIFAS_CARIBE_GVIZ_LIST = caribeGvizRows;
                try {
                    localStorage.setItem('proteinagro_proveedor_productos', JSON.stringify(MAPA_PROVEEDOR_PRODUCTOS));
                } catch(e) {}
                actualizarCatalogoProductosSegunSeleccion();
                if (typeof evaluarDiscrepanciaFacturaCaribe === 'function') {
                    evaluarDiscrepanciaFacturaCaribe();
                }
                if (provsTarif.length > 0) {
                    actualizarCatalogoMaestroProveedores(provsTarif);
                    console.log("✅ Catálogo maestro enriquecido desde Tarifas (Gviz):", provsTarif.length);
                }
            }
        } catch(eTar) {
            console.warn("Aviso Gviz Tarifas:", eTar);
        }

        // 3. Sincronizar Rutas Oficiales directamente vía Gviz CSV (Garantiza Rutas 1 a 7 y Planta San Joaquín)
        try {
            const rutasUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=Rutas&headers=1&t=${Date.now()}`;
            const resRutas = await fetch(rutasUrl);
            if (resRutas.ok) {
                const csvRutas = await resRutas.text();
                const lines = csvRutas.split(/\r?\n/).filter(l => l.trim().length > 0);
                const gvizRutas = [];
                const seenRutaKeys = new Set();
                for (let i = 1; i < lines.length; i++) {
                    const row = lines[i].split(',').map(c => c.replace(/^"|"$/g, '').trim());
                    const rName = row[0];
                    const rEstado = (row[1] || 'Activo').toLowerCase();
                    if (rName && rEstado !== 'inactivo') {
                        const rKey = normalizarClaveRuta(rName);
                        if (rKey && !seenRutaKeys.has(rKey)) {
                            seenRutaKeys.add(rKey);
                            gvizRutas.push(rName);
                        }
                    }
                }
                if (gvizRutas.length > 0) {
                    // Ordenar rutas: 1..7 y PLANTA al final
                    gvizRutas.sort((a, b) => {
                        const peso = (r) => {
                            const m = (r || '').match(/RUTA\s*(\d+)/i);
                            if (m) return parseInt(m[1], 10);
                            if ((r || '').toLowerCase().includes('planta')) return 900;
                            return 500;
                        };
                        return peso(a) - peso(b);
                    });
                    renderDynamicRoutes(gvizRutas);
                    console.log("✅ Rutas oficiales sincronizadas directamente desde Google Sheets (Gviz):", gvizRutas.length);
                }
            }
        } catch(eRutas) {
            console.warn("Aviso Gviz Rutas:", eRutas);
        }
    } catch(err) {
        console.warn("Aviso en sincronización Gviz global:", err);
    }
}

async function cargarCatalogosDinamicos() {
    // Eliminar cachés temporales de catálogo si se requiere refresco
    try {
        localStorage.removeItem('proteinagro_catalogos_cache');
        localStorage.removeItem('proteinagro_rutas_config');
    } catch(e) {}

    // Sincronizar credenciales en vivo directamente desde Google Sheets Gviz
    await sincronizarCredencialesDesdeGviz();

    // Sincronizar Productos y Puntos_Rutas directamente desde Google Sheets Gviz (Garantía 100% anti-fallo)
    await sincronizarCatalogosDesdeGviz();

    // 1. Obtener catálogos en vivo desde Google Sheets Webhook (si retorna JSON válido)
    if (navigator.onLine && GOOGLE_SHEETS_WEBHOOK_URL) {
        try {
            const cacheBusterUrl = GOOGLE_SHEETS_WEBHOOK_URL + (GOOGLE_SHEETS_WEBHOOK_URL.includes('?') ? '&' : '?') + 'format=json&t=' + Date.now();
            const res = await fetch(cacheBusterUrl);
            if (res.ok) {
                const text = await res.text();
                if (text && (text.trim().startsWith('{') || text.trim().startsWith('['))) {
                    const data = JSON.parse(text);
                    if (data && data.productos && data.productos.length > 0) {
                        if (data.proveedores && Array.isArray(data.proveedores)) {
                            actualizarCatalogoMaestroProveedores(data.proveedores);
                        }
                        if (data.puntos_rutas && data.puntos_rutas.length > 0) procesarPuntosRutasDinamicos(data.puntos_rutas);
                        if (data.proveedor_productos && typeof data.proveedor_productos === 'object') {
                            for (const [k, prods] of Object.entries(data.proveedor_productos)) {
                                const kNorm = k.includes('|') ? (normalizarClaveTarifa(k.split('|')[0]) + '|' + normalizarClaveTarifa(k.split('|')[1])) : normalizarClaveTarifa(k);
                                if (!MAPA_PROVEEDOR_PRODUCTOS[kNorm]) MAPA_PROVEEDOR_PRODUCTOS[kNorm] = [];
                                MAPA_PROVEEDOR_PRODUCTOS[kNorm] = limpiarListaProductosCatalogo(MAPA_PROVEEDOR_PRODUCTOS[kNorm]);
                                (Array.isArray(prods) ? prods : []).forEach(p => {
                                    const pUpper = String(p).trim().toUpperCase();
                                    if (pUpper && esProductoValidoCatalogo(pUpper) && !MAPA_PROVEEDOR_PRODUCTOS[kNorm].includes(pUpper)) {
                                        MAPA_PROVEEDOR_PRODUCTOS[kNorm].push(pUpper);
                                    }
                                });
                            }
                            try {
                                localStorage.setItem('proteinagro_proveedor_productos', JSON.stringify(MAPA_PROVEEDOR_PRODUCTOS));
                            } catch(e) {}
                        }
                        renderDynamicProducts(data.productos);
                        actualizarCatalogoProductosSegunSeleccion();
                    if (data.conductores && data.conductores.length > 0) {
                        renderDynamicDrivers(data.conductores);
                        try {
                            localStorage.setItem('proteinagro_conductores_cache', JSON.stringify(data.conductores));
                        } catch(e) {}
                    }
                    if (data.rutas && data.rutas.length > 0) renderDynamicRoutes(data.rutas);

                    // Sincronizar credenciales individuales de conductores desde Sheets si vienen en webhook
                    if (data.conductores_detalle && Array.isArray(data.conductores_detalle)) {
                        data.conductores_detalle.forEach(c => {
                            if (c && c.nombre) {
                                const clave = String(c.clave !== undefined && c.clave !== null ? c.clave : '').trim();
                                if (clave) {
                                    CONDUCTORES_AUTH[c.nombre.trim()] = clave;
                                    CONDUCTORES_AUTH[c.nombre] = clave;
                                }
                            }
                        });
                        try {
                            localStorage.setItem('proteinagro_conductores_auth', JSON.stringify(CONDUCTORES_AUTH));
                        } catch(e) {}
                    }
                    if (data.admin_clave && String(data.admin_clave).trim() !== '' && String(data.admin_clave).trim() !== '0000') {
                        ADMIN_CLAVE_CONFIG = String(data.admin_clave).trim();
                        try {
                            localStorage.setItem('proteinagro_admin_clave', ADMIN_CLAVE_CONFIG);
                        } catch(e) {}
                    }

                    console.log("✅ Catálogos 100% dinámicos y claves individuales cargadas en vivo desde Google Sheets.");
                    return;
                }
            }
        }
        } catch (err) {
            console.warn("⚠️ No se pudo obtener catálogos en vivo desde Sheets, se usan datos locales:", err);
        }
    }

    // 2. Fallback a valores por defecto y caché local si no hay conexión
    try {
        const cachedAuth = localStorage.getItem('proteinagro_conductores_auth');
        if (cachedAuth) {
            const parsed = JSON.parse(cachedAuth);
            if (parsed && typeof parsed === 'object') {
                CONDUCTORES_AUTH = Object.assign({}, DEFAULT_CONDUCTORES_AUTH, parsed);
            }
        }
        const cachedAdmin = localStorage.getItem('proteinagro_admin_clave');
        if (cachedAdmin && cachedAdmin.trim() !== '' && cachedAdmin.trim() !== '0000') {
            ADMIN_CLAVE_CONFIG = cachedAdmin.trim();
        } else {
            ADMIN_CLAVE_CONFIG = '2615';
        }
    } catch(e) {}

    // Garantizar credenciales oficiales por defecto
    CONDUCTORES_AUTH = Object.assign({}, DEFAULT_CONDUCTORES_AUTH, CONDUCTORES_AUTH);

    // Determinar la lista de conductores más confiable (priorizar caché sincronizado sobre DEFAULT_CONDUCTORES)
    let fallbackDrivers = DEFAULT_CONDUCTORES;
    try {
        const cachedDrivers = localStorage.getItem('proteinagro_conductores_cache');
        if (cachedDrivers) {
            const parsedDrivers = JSON.parse(cachedDrivers);
            if (Array.isArray(parsedDrivers) && parsedDrivers.length > 0) {
                fallbackDrivers = parsedDrivers.map(d => {
                    const norm = aNombrePropio(d);
                    if (norm.toLowerCase() === 'carolina') return 'Carolina Becerra';
                    if (norm.toLowerCase() === 'daniela') return 'Daniela Marquez';
                    return norm;
                });
            }
        }
    } catch(e) {}

    if (typeof actualizarCatalogoProductosSegunSeleccion === 'function') {
        actualizarCatalogoProductosSegunSeleccion();
    } else {
        renderDynamicProducts(DEFAULT_PRODUCTOS);
    }
    renderDynamicDrivers(fallbackDrivers);
    renderDynamicRoutes(DEFAULT_RUTAS);
}

btnRegistrarProducto.addEventListener('click', () => {
    // Validar Punto / Lugar de Recolección antes de registrar producto
    if (!validarPuntoObligatorio(true)) {
        return;
    }
    if (!currentProduct) {
        alert("Primero selecciona un producto.");
        return;
    }
    const kilosVal = parseKilosFloat(kilosInput.value);

    // Validación diferenciada según la materia prima: ATADOS (Leña) vs KG (Cárnicos)
    if (esProductoAtado(currentProduct)) {
        if (!kilosInput.value || kilosVal <= 0) {
            alert("Ingresa la cantidad en atados (debe ser mayor a 0).");
            kilosInput.focus();
            return;
        }
        // Regla Operativa Estricta: Un atado = un viaje de camión (Máximo 5 atados por recolección)
        let atadosPrevios = 0;
        collectedProducts.forEach(p => {
            if (esProductoAtado(p.producto)) atadosPrevios += (Number(p.kilos) || 0);
        });
        if (atadosPrevios + kilosVal > 5) {
            alert(`⚠️ LÍMITE DE CAPACIDAD EXCEDIDO:\n\nUn atado equivale a un viaje completo del camión. La cantidad total no debe sobrepasar 5 atados por viaje (ya tienes ${atadosPrevios} atado(s) registrado(s) e intentas agregar ${kilosVal}, sumando ${atadosPrevios + kilosVal} atados).\n\nPor favor verifica la cantidad ingresada.`);
            kilosInput.focus();
            return;
        }
    } else {
        if (!kilosInput.value || kilosVal <= 0) {
            alert("Ingresa la cantidad en kilos (debe ser mayor a 0).");
            kilosInput.focus();
            return;
        }
        // Validación de plausibilidad de pesaje (protección contra errores tipográficos ej. 40.000 vs 40)
        if (kilosVal > 2500) {
            const confirmarKilos = confirm(`⚠️ ALERTA DE PLAUSIBILIDAD:\n\nHas ingresado ${formatKilosDisplay(kilosVal)} Kg para "${currentProduct}".\n\n¿Estás seguro de que esta cantidad es correcta y no un error de digitación?`);
            if (!confirmarKilos) {
                kilosInput.focus();
                return;
            }
        }
    }
    
    // Guardar en la lista con su unidad respectiva
    collectedProducts.push({
        producto: currentProduct,
        kilos: kilosVal,
        unidad: esProductoAtado(currentProduct) ? 'Atado' : 'Kg'
    });

    // Mantener la lista de productos recolectados siempre organizada en orden alfabético
    collectedProducts.sort((a, b) => a.producto.localeCompare(b.producto, 'es', { sensitivity: 'base' }));

    renderAddedProducts();
    
    // Resetear form para el siguiente
    document.querySelectorAll('.product-btn').forEach(b => b.classList.remove('active'));
    currentProduct = null;
    kilosInput.value = '';
    actualizarInterfazUnidadProducto(null);
    if (kilosGroup) kilosGroup.style.display = 'none';
    if (typeof guardarBorradorRecoleccionEnCurso === 'function') {
        guardarBorradorRecoleccionEnCurso();
    }
});

function renderAddedProducts() {
    if (collectedProducts.length > 0) {
        addedProductsDiv.style.display = 'block';
        productsListUl.innerHTML = '';
        collectedProducts.forEach((p, index) => {
            const isAtado = esProductoAtado(p.producto);
            const badgeCant = isAtado
                ? `<strong style="color: #b45309; background: #fef3c7; padding: 2px 8px; border-radius: 4px; font-size: 0.9rem;">${p.kilos} ${p.kilos === 1 ? 'Atado' : 'Atados'}</strong>`
                : `<strong style="color: #0284c7;">${formatKilosDisplay(p.kilos)} kg</strong>`;
            productsListUl.innerHTML += `
                <li style="display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px solid #f1f5f9;">
                    <span style="font-weight: 600; display: inline-flex; align-items: center; gap: 6px;">
                        <span style="font-size: 1.1rem;">${getEmojiForProduct(p.producto)}</span>
                        <span>${escapeHtml(p.producto)}</span>
                    </span>
                    <span style="display: flex; align-items: center; gap: 10px;">
                        ${badgeCant}
                        <button type="button" onclick="eliminarProductoRegistrado(${index})" title="Borrar este producto" style="background: rgba(239, 68, 68, 0.15); color: #ef4444; border: 1px solid #ef4444; border-radius: 4px; padding: 2px 8px; font-size: 0.8rem; cursor: pointer;">✕ Borrar</button>
                    </span>
                </li>
            `;
        });
    } else {
        addedProductsDiv.style.display = 'none';
    }
    evaluarDiscrepanciaFacturaCaribe();
}

// ==============================================================================
// MÓDULO: CAPTURA DE FACTURA FÍSICA EN SITIO Y CONCILIACIÓN CARIBE (v1.8.1)
// ==============================================================================
let capturedFacturaPhoto = null;
let capturedNovedadPhoto = null;
let isCameraCaptureInProgress = false;
let lastCameraOpenTimestamp = 0;
let cameraCaptureResetTimer = null;

function marcarCapturaCamaraActiva(activa, targetName = '') {
    if (cameraCaptureResetTimer) {
        clearTimeout(cameraCaptureResetTimer);
        cameraCaptureResetTimer = null;
    }
    if (activa) {
        isCameraCaptureInProgress = true;
        lastCameraOpenTimestamp = Date.now();
        if (typeof guardarBorradorRecoleccionEnCurso === 'function') {
            guardarBorradorRecoleccionEnCurso(targetName);
        }
    } else {
        cameraCaptureResetTimer = setTimeout(() => {
            isCameraCaptureInProgress = false;
            cameraCaptureResetTimer = null;
        }, 15000);
    }
}

function comprimirImagenDesdeArchivo(file, maxDim = 1024, quality = 0.70) {
    if (!file) return Promise.reject(new Error('Archivo de imagen no válido'));

    const procesarImagenEnCanvas = (img) => {
        const canvasEl = document.createElement('canvas');
        let width = img.naturalWidth || img.width || 0;
        let height = img.naturalHeight || img.height || 0;
        if (width <= 0 || height <= 0) {
            throw new Error('Dimensiones de imagen inválidas');
        }
        if (width > height) {
            if (width > maxDim) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
            }
        } else {
            if (height > maxDim) {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
            }
        }
        canvasEl.width = width;
        canvasEl.height = height;
        const cCtx = canvasEl.getContext('2d');
        cCtx.drawImage(img, 0, 0, width, height);
        const compressed = canvasEl.toDataURL('image/jpeg', quality);
        canvasEl.width = 0;
        canvasEl.height = 0;
        return compressed;
    };

    // Ruta óptima sin Base64 gigante en RAM: URL.createObjectURL + limpieza inmediata
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        return new Promise((resolve, reject) => {
            const objectUrl = URL.createObjectURL(file);
            const img = new Image();
            const limpiarRecursos = () => {
                try { URL.revokeObjectURL(objectUrl); } catch (e) {}
                img.onload = null;
                img.onerror = null;
                img.src = '';
            };
            img.onload = () => {
                try {
                    const out = procesarImagenEnCanvas(img);
                    limpiarRecursos();
                    resolve(out);
                } catch (errCanvas) {
                    limpiarRecursos();
                    reject(errCanvas);
                }
            };
            img.onerror = () => {
                limpiarRecursos();
                reject(new Error('No se pudo cargar la fotografía capturada'));
            };
            img.src = objectUrl;
        });
    }

    // Fallback para entornos sin URL.createObjectURL
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Error leyendo archivo de imagen'));
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                try {
                    const out = procesarImagenEnCanvas(img);
                    img.onload = null;
                    img.onerror = null;
                    img.src = '';
                    resolve(out);
                } catch (errCanvas) {
                    reject(errCanvas);
                }
            };
            img.onerror = () => reject(new Error('No se pudo decodificar la imagen'));
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

function aplicarFotoEnInterfaz(tipo, dataUrl) {
    if (tipo === 'factura') {
        capturedFacturaPhoto = dataUrl || null;
        const fotoInput = document.getElementById('factura-foto-input');
        const previewBox = document.getElementById('factura-foto-preview-box');
        const previewImg = document.getElementById('factura-foto-preview');
        const btnCam = document.getElementById('btn-capturar-factura');
        if (!capturedFacturaPhoto && fotoInput) fotoInput.value = '';
        if (previewImg) previewImg.src = capturedFacturaPhoto || '';
        if (previewBox) previewBox.style.display = capturedFacturaPhoto ? 'block' : 'none';
        if (btnCam) btnCam.style.display = capturedFacturaPhoto ? 'none' : 'flex';
    } else if (tipo === 'evidencia') {
        capturedSoportePhoto = dataUrl || null;
        const fotoInput = document.getElementById('evidencia-foto-input');
        const previewBox = document.getElementById('evidencia-foto-preview-box');
        const previewImg = document.getElementById('evidencia-foto-preview');
        const btnCam = document.getElementById('btn-capturar-evidencia');
        const badge = document.getElementById('evidencia-tipo-badge');
        if (!capturedSoportePhoto && fotoInput) fotoInput.value = '';
        if (badge) badge.textContent = capturedSoporteTipo;
        if (previewImg) previewImg.src = capturedSoportePhoto || '';
        if (previewBox) previewBox.style.display = capturedSoportePhoto ? 'block' : 'none';
        if (btnCam) btnCam.style.display = capturedSoportePhoto ? 'none' : 'flex';
    } else if (tipo === 'novedad') {
        capturedNovedadPhoto = dataUrl || null;
        const fotoInput = document.getElementById('novedad-foto-input');
        const previewBox = document.getElementById('novedad-preview-box');
        const previewImg = document.getElementById('novedad-preview-img');
        const btnTomarFoto = document.getElementById('btn-tomar-foto-novedad');
        if (!capturedNovedadPhoto && fotoInput) fotoInput.value = '';
        if (previewImg) previewImg.src = capturedNovedadPhoto || '';
        if (previewBox) previewBox.style.display = capturedNovedadPhoto ? 'block' : 'none';
        if (btnTomarFoto) btnTomarFoto.style.display = capturedNovedadPhoto ? 'none' : 'flex';
    }
}

// Tarifas oficiales de referencia para Caribe vigentes hasta el 2026-11-22 (alerta en vivo de discrepancia)
const TARIFAS_REFERENCIA_CARIBE = {
    'DESPERDICIO': 100,
    'HUESO BLANCO': 350,
    'HUESO DE CERDO': 350,
    'GORDANA': 1300,
    'SEBO EN RAMA': 1300,
    'SEBO': 1200,
    'PIEL POLLO': 300,
    'HUESO DE POLLO': 100,
    'PIELES': 100,
    'HUESO PROMOCION': 1200,
    'PULMON DE CERDO': 100,
    'CABEZAS': 350,
    'PATAS': 350
};

// Tarifas oficiales LISTA_DE_PRECIOS.xlsx con vigencia automática a partir del 2026-11-23
const FECHA_VIGENCIA_CARIBE_NOV23 = '2026-11-23';
const TARIFAS_REFERENCIA_CARIBE_NOV23 = {
    'DESPERDICIO': 50,
    'HUESO BLANCO': 200,
    'HUESO DE CERDO': 150,
    'GORDANA': 1500,
    'SEBO EN RAMA': 1200,
    'PIEL POLLO': 50,
    'HUESO DE POLLO': 50
};

function getTarifasReferenciaCaribeActivas(fechaIso, puntoStr) {
    const targetFecha = fechaIso ? normalizarFechaVigenciaCliente(fechaIso) : obtenerFechaHoyIsoLocal();
    const targetPuntoNorm = normalizarClaveTarifa(puntoStr || '');
    const esPuntoCavasa = targetPuntoNorm.includes('cavasa');

    const tarifas = {};
    const vigenciaPorProd = {};

    // 1. Base previa al 23-Nov-2026
    Object.keys(TARIFAS_REFERENCIA_CARIBE).forEach(k => {
        tarifas[k] = TARIFAS_REFERENCIA_CARIBE[k];
        vigenciaPorProd[k] = '2026-01-01';
    });

    // 2. Vigencia automática LISTA_DE_PRECIOS.xlsx desde el 2026-11-23 (para Supermercados Caribe)
    if (targetFecha >= FECHA_VIGENCIA_CARIBE_NOV23) {
        Object.keys(TARIFAS_REFERENCIA_CARIBE_NOV23).forEach(k => {
            tarifas[k] = TARIFAS_REFERENCIA_CARIBE_NOV23[k];
            vigenciaPorProd[k] = FECHA_VIGENCIA_CARIBE_NOV23;
        });
    }

    // 3. Overrides dinámicos desde GViz filtrados por vigenteDesde <= targetFecha y respetando separación por punto (Cavasa vs demás sedes)
    if (Array.isArray(TARIFAS_CARIBE_GVIZ_LIST) && TARIFAS_CARIBE_GVIZ_LIST.length > 0) {
        const bestGeneral = {}; // prodClean -> { precio, vigenteDesde }
        const bestPunto = {};   // prodClean -> { precio, vigenteDesde }

        TARIFAS_CARIBE_GVIZ_LIST.forEach(item => {
            if (!item || !item.prodClean || !item.precio || item.precio <= 0) return;
            const vig = item.vigenteDesde || '2026-01-01';
            if (vig > targetFecha) return;

            const pNorm = item.puntoNorm || '';
            const rowEsCavasa = pNorm.includes('cavasa');
            const rowEsGeneral = !pNorm || pNorm.includes('todas') || pNorm.includes('general');

            // Separación estricta: Cavasa nunca contamina Supermercados Caribe y viceversa
            if (!esPuntoCavasa && rowEsCavasa) return;

            if (targetPuntoNorm && pNorm && (pNorm === targetPuntoNorm || pNorm.includes(targetPuntoNorm) || targetPuntoNorm.includes(pNorm))) {
                const prev = bestPunto[item.prodClean];
                if (!prev || vig >= prev.vigenteDesde) {
                    bestPunto[item.prodClean] = { precio: item.precio, vigenteDesde: vig };
                }
            } else if (rowEsGeneral || (!esPuntoCavasa && !rowEsCavasa)) {
                const prev = bestGeneral[item.prodClean];
                if (!prev || vig >= prev.vigenteDesde) {
                    bestGeneral[item.prodClean] = { precio: item.precio, vigenteDesde: vig };
                }
            }
        });

        // Aplicar generales solo si su vigencia es igual o más reciente que el fallback activo
        Object.keys(bestGeneral).forEach(prod => {
            const g = bestGeneral[prod];
            if (!vigenciaPorProd[prod] || g.vigenteDesde >= vigenciaPorProd[prod]) {
                tarifas[prod] = g.precio;
                vigenciaPorProd[prod] = g.vigenteDesde;
            }
        });

        // Tarifa específica del punto (ej. Cavasa) prevalece si su vigencia es igual o más reciente que el fallback activo
        Object.keys(bestPunto).forEach(prod => {
            const p = bestPunto[prod];
            if (!vigenciaPorProd[prod] || p.vigenteDesde >= vigenciaPorProd[prod]) {
                tarifas[prod] = p.precio;
                vigenciaPorProd[prod] = p.vigenteDesde;
            }
        });
    }

    return tarifas;
}

function esProveedorCaribe(proveedor) {
    const norm = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const p = norm(proveedor);
    return p === 'caribe' || p.includes('caribe');
}

function calcularValorEstimadoCaribe(productosList, fechaIsoOpt, puntoOpt) {
    if (!Array.isArray(productosList) || productosList.length === 0) return 0;
    const puntoStr = puntoOpt !== undefined
        ? puntoOpt
        : (typeof obtenerPuntoSeleccionado === 'function' ? obtenerPuntoSeleccionado() : '');
    const fechaIso = fechaIsoOpt || obtenerFechaHoyIsoLocal();
    const tarifasActivas = getTarifasReferenciaCaribeActivas(fechaIso, puntoStr);

    let total = 0;
    productosList.forEach(item => {
        const prodClean = String(item.producto || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const kilos = Number(item.kilos) || 0;
        const tarifa = tarifasActivas[prodClean] || 0;
        if (tarifa > 0 && kilos > 0) {
            total += Math.round(kilos * tarifa);
        }
    });
    return total;
}

function evaluarDiscrepanciaFacturaCaribe() {
    const alertBox = document.getElementById('factura-discrepancia-alert');
    const valInput = document.getElementById('factura-valor');
    if (!alertBox || !valInput) return;

    const valorFactura = parsePrecioMonedaCliente(valInput.value) || 0;
    if (isNaN(valorFactura) || valorFactura <= 0 || collectedProducts.length === 0) {
        alertBox.style.display = 'none';
        return;
    }

    const estimado = calcularValorEstimadoCaribe(collectedProducts);
    if (estimado <= 0) {
        alertBox.style.display = 'none';
        return;
    }

    const diff = valorFactura - estimado;
    const absDiff = Math.abs(diff);

    alertBox.style.display = 'block';
    if (absDiff <= 500) {
        alertBox.className = 'discrepancia-banner ok';
        alertBox.innerHTML = `✅ <strong>Liquidación coincidente:</strong> Factura ($${valorFactura.toLocaleString('es-CO')}) coincide con tarifa ProteinAgro ($${estimado.toLocaleString('es-CO')}).`;
    } else {
        const signo = diff > 0 ? '+' : '-';
        alertBox.className = 'discrepancia-banner warn';
        alertBox.innerHTML = `⚠️ <strong>Diferencia detectada (${signo}$${absDiff.toLocaleString('es-CO')}):</strong> La factura física indica <strong>$${valorFactura.toLocaleString('es-CO')}</strong>, pero según los productos y kilos registrados el estimado es <strong>$${estimado.toLocaleString('es-CO')}</strong>.<br><small style="display:block; margin-top:6px; font-weight:500; color:#92400e; line-height:1.35;">ℹ️ <strong>Atención Conductor:</strong> Verifique si seleccionó el producto correcto del tiquete (ej. Hueso Blanco vs Hueso Cerdo).<br>👉 <strong>Aun con diferencia, puede continuar y pulsar "Guardar Recolección" al final de la pantalla (se conciliará en oficina).</strong></small>`;
    }
}

function limpiarCamposFacturaCaribe() {
    const numInput = document.getElementById('factura-numero');
    const valInput = document.getElementById('factura-valor');
    const alertBox = document.getElementById('factura-discrepancia-alert');

    if (numInput) numInput.value = '';
    if (valInput) valInput.value = '';
    if (alertBox) alertBox.style.display = 'none';
    aplicarFotoEnInterfaz('factura', null);
}

function actualizarVisibilidadFacturaCaribe() {
    const container = document.getElementById('factura-caribe-container');
    if (!container) return;
    const provSelect = document.getElementById('proveedor');
    let provVal = provSelect ? provSelect.value : '';
    if (provVal === 'OTRO') {
        provVal = document.getElementById('custom-proveedor')?.value || '';
    }
    if (esProveedorCaribe(provVal)) {
        container.style.display = 'block';
        evaluarDiscrepanciaFacturaCaribe();
    } else {
        container.style.display = 'none';
        limpiarCamposFacturaCaribe();
    }
}

document.getElementById('factura-valor')?.addEventListener('input', evaluarDiscrepanciaFacturaCaribe);
document.getElementById('sucursal')?.addEventListener('change', evaluarDiscrepanciaFacturaCaribe);
document.getElementById('btn-capturar-factura')?.addEventListener('click', () => {
    marcarCapturaCamaraActiva(true, 'factura');
    const fotoInput = document.getElementById('factura-foto-input');
    if (fotoInput) {
        fotoInput.value = '';
        fotoInput.click();
    }
});
document.getElementById('btn-eliminar-foto-factura')?.addEventListener('click', () => {
    aplicarFotoEnInterfaz('factura', null);
    if (typeof guardarBorradorRecoleccionEnCurso === 'function') {
        guardarBorradorRecoleccionEnCurso();
    }
});
document.getElementById('factura-foto-input')?.addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) {
        marcarCapturaCamaraActiva(false);
        return;
    }
    try {
        const compressedDataUrl = await comprimirImagenDesdeArchivo(file, 1024, 0.70);
        aplicarFotoEnInterfaz('factura', compressedDataUrl);
        if (typeof guardarBorradorRecoleccionEnCurso === 'function') {
            guardarBorradorRecoleccionEnCurso();
        }
    } catch (errFoto) {
        console.warn('⚠️ Error procesando foto de factura:', errFoto);
        alert('No se pudo procesar la fotografía de la factura. Por favor intente nuevamente.');
    } finally {
        marcarCapturaCamaraActiva(false);
    }
});

// ==============================================================================
// MÓDULO: CAPTURA DE EVIDENCIA DE PESAJE EN SITIO (FOTO FLEXIBLE v1.9.7)
// ==============================================================================
let capturedSoportePhoto = null;
let capturedSoporteTipo = 'Báscula / Reloj';

function inicializarModuloEvidenciaPesaje() {
    // Selector rápido de tipo de evidencia (Báscula, Cuaderno o Recibo)
    document.querySelectorAll('.btn-tipo-evidencia').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.btn-tipo-evidencia').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            capturedSoporteTipo = btn.getAttribute('data-tipo') || 'Báscula / Reloj';
            const badge = document.getElementById('evidencia-tipo-badge');
            if (badge) badge.textContent = capturedSoporteTipo;
            if (typeof guardarBorradorRecoleccionEnCurso === 'function') {
                guardarBorradorRecoleccionEnCurso();
            }
        });
    });

    document.getElementById('btn-capturar-evidencia')?.addEventListener('click', () => {
        marcarCapturaCamaraActiva(true, 'evidencia');
        const fotoInput = document.getElementById('evidencia-foto-input');
        if (fotoInput) {
            fotoInput.value = '';
            fotoInput.click();
        }
    });

    document.getElementById('btn-eliminar-foto-evidencia')?.addEventListener('click', () => {
        limpiarFotoEvidenciaPesaje();
        if (typeof guardarBorradorRecoleccionEnCurso === 'function') {
            guardarBorradorRecoleccionEnCurso();
        }
    });

    document.getElementById('evidencia-foto-input')?.addEventListener('change', async (event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) {
            marcarCapturaCamaraActiva(false);
            return;
        }
        try {
            const compressedDataUrl = await comprimirImagenDesdeArchivo(file, 1024, 0.70);
            aplicarFotoEnInterfaz('evidencia', compressedDataUrl);
            if (typeof guardarBorradorRecoleccionEnCurso === 'function') {
                guardarBorradorRecoleccionEnCurso();
            }
        } catch (errEvid) {
            console.warn('⚠️ Error procesando foto de evidencia:', errEvid);
            alert('No se pudo procesar la fotografía de evidencia. Por favor intente nuevamente.');
        } finally {
            marcarCapturaCamaraActiva(false);
        }
    });
}

function limpiarFotoEvidenciaPesaje() {
    aplicarFotoEnInterfaz('evidencia', null);
}

window.eliminarProductoRegistrado = function(index) {
    if (index >= 0 && index < collectedProducts.length) {
        collectedProducts.splice(index, 1);
        renderAddedProducts();
        if (typeof guardarBorradorRecoleccionEnCurso === 'function') {
            guardarBorradorRecoleccionEnCurso();
        }
    }
};

// === CANVAS (FIRMA) ===
const canvas = document.getElementById('signature-pad');
const ctx = canvas.getContext('2d');
let isDrawing = false;
let hasSignatureDrawn = false;

// Ajustar tamaño del canvas
function resizeCanvas() {
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    ctx.scale(ratio, ratio);
}
window.addEventListener("resize", resizeCanvas);
setTimeout(resizeCanvas, 500); // Dar tiempo a que el DOM renderice

const getPos = (e) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
        x: clientX - rect.left,
        y: clientY - rect.top
    };
};

const startDrawing = (e) => {
    e.preventDefault();
    isDrawing = true;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
};

const draw = (e) => {
    e.preventDefault();
    if (!isDrawing) return;
    hasSignatureDrawn = true;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
};

const stopDrawing = () => {
    isDrawing = false;
};

canvas.addEventListener('mousedown', startDrawing);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', stopDrawing);
canvas.addEventListener('mouseout', stopDrawing);

canvas.addEventListener('touchstart', startDrawing, {passive: false});
canvas.addEventListener('touchmove', draw, {passive: false});
canvas.addEventListener('touchend', stopDrawing);

document.getElementById('btn-clear-signature').addEventListener('click', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasSignatureDrawn = false;
});


// === GUARDAR EN FIREBASE ===
document.getElementById('btn-submit')?.addEventListener('click', (e) => {
    if (!validarPuntoObligatorio(true)) {
        e.preventDefault();
        e.stopPropagation();
        return false;
    }
});

document.getElementById('recoleccion-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // 1. Validar Conductor
    const conductorSel = document.getElementById('conductor');
    const conductorName = conductorSel.options[conductorSel.selectedIndex]?.text || conductorSel.value;
    if (!conductorSel.value) {
        conductorSel.classList.add('input-error');
        conductorSel.focus();
        conductorSel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        alert("⚠️ Por favor seleccione el Conductor.");
        return;
    }
    conductorSel.classList.remove('input-error');

    // 2. Validar Ruta
    const rutaSel = document.getElementById('ruta');
    let rutaName = rutaSel.value;
    if (!rutaSel.value) {
        rutaSel.classList.add('input-error');
        rutaSel.focus();
        rutaSel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        alert("⚠️ Por favor seleccione la Ruta de Recolección.");
        return;
    }
    rutaSel.classList.remove('input-error');
    if (rutaSel.value === 'OTRA') {
        rutaName = document.getElementById('custom-ruta')?.value.trim();
        if (!rutaName) {
            document.getElementById('custom-ruta')?.classList.add('input-error');
            document.getElementById('custom-ruta')?.focus();
            alert("⚠️ Por favor escriba el nombre de la nueva ruta.");
            return;
        }
    } else if (rutaSel.selectedIndex >= 0) {
        rutaName = rutaSel.value;
    }
    
    // 3. Validar Proveedor (Desacople total: presentación con estrella ⭐ vs persistencia limpia)
    const proveedorSel = document.getElementById('proveedor');
    let proveedorName = '';
    if (!proveedorSel || !proveedorSel.value) {
        if (proveedorSel) {
            proveedorSel.classList.add('input-error');
            proveedorSel.focus();
            proveedorSel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        alert("⚠️ Por favor seleccione el Proveedor / Razón Social.");
        return;
    }
    proveedorSel.classList.remove('input-error');
    if (proveedorSel.value === 'OTRO') {
        proveedorName = document.getElementById('custom-proveedor')?.value.trim();
        if (!proveedorName) {
            document.getElementById('custom-proveedor')?.classList.add('input-error');
            document.getElementById('custom-proveedor')?.focus();
            alert("⚠️ Por favor escriba el nombre del nuevo proveedor.");
            return;
        }
    } else {
        const selectedOpt = (proveedorSel.selectedIndex >= 0) ? proveedorSel.options[proveedorSel.selectedIndex] : null;
        proveedorName = selectedOpt ? (selectedOpt.value || selectedOpt.text) : proveedorSel.value;
    }
    proveedorName = removerEmojisDecorativos(homologarNombreProveedor(proveedorName));

    // 4. Validar Punto / Lugar de Recolección
    if (!validarPuntoObligatorio(true)) {
        return;
    }
    const sucursalName = obtenerPuntoSeleccionado();

    // 4.1 Validación estricta de coherencia Ruta <-> Proveedor <-> Punto (v1.9.16)
    const esProvManual = proveedorSel.value === 'OTRO';
    const esSucManual = document.getElementById('sucursal')?.value === 'OTRA_SUCURSAL';
    const checkCoherencia = validarCoherenciaRutaProveedorPunto(rutaName, proveedorName, sucursalName, esProvManual, esSucManual);
    if (!checkCoherencia.ok) {
        alert(checkCoherencia.mensaje);
        return;
    }
    
    // Auto-registrar cualquier producto que el usuario haya seleccionado y colocado cantidad pero no haya hecho clic en +
    const kilosPending = parseKilosFloat(kilosInput?.value);
    if (currentProduct && kilosInput && kilosInput.value && kilosPending > 0) {
        if (esProductoAtado(currentProduct)) {
            if (kilosPending > 5) {
                alert(`⚠️ LÍMITE DE CAPACIDAD EXCEDIDO:\n\nUn atado equivale a un viaje completo del camión. La cantidad máxima para LEÑA no debe sobrepasar 5 atados (has ingresado ${kilosPending} atados).\n\nPor favor verifica la cantidad ingresada.`);
                kilosInput.focus();
                return;
            }
        } else {
            if (kilosPending > 2500) {
                const confirmarPending = confirm(`⚠️ ALERTA DE PLAUSIBILIDAD:\n\nHas ingresado ${formatKilosDisplay(kilosPending)} Kg para "${currentProduct}".\n\n¿Estás seguro de que esta cantidad es correcta y no un error tipográfico?`);
                if (!confirmarPending) {
                    kilosInput.focus();
                    return;
                }
            }
        }
        collectedProducts.push({
            producto: currentProduct,
            kilos: kilosPending,
            unidad: esProductoAtado(currentProduct) ? 'Atado' : 'Kg'
        });
        currentProduct = null;
        kilosInput.value = '';
        actualizarInterfazUnidadProducto(null);
        if (kilosGroup) kilosGroup.style.display = 'none';
        document.querySelectorAll('.product-btn').forEach(b => b.classList.remove('active'));
        renderAddedProducts();
    }
    
    // Validar que exista al menos un producto registrado
    if (collectedProducts.length === 0) {
        alert("Debe registrar al menos un producto con su cantidad.");
        return;
    }

    // SEPARACIÓN ESTRICTA: Kilos de carga cárnica vs Atados de Leña
    const { totalKilos, totalAtados } = calcularTotalesRecoleccion(collectedProducts);

    // Regla Operativa Estricta: Límite acumulado de Leña (Máximo 5 atados por viaje)
    if (totalAtados > 5) {
        alert(`⚠️ LÍMITE DE CAPACIDAD EXCEDIDO:\n\nEl total acumulado de LEÑA no puede sobrepasar 5 atados por viaje (total actual acumulado: ${totalAtados} atados).\n\nPor favor ajusta las cantidades registradas.`);
        return;
    }

    if (totalKilos > 10000) {
        const confirmarTotal = confirm(`⚠️ ALERTA DE CAPACIDAD:\n\nEl total acumulado de la recolección es de ${formatKilosDisplay(totalKilos)} Kg (${(totalKilos/1000).toFixed(1)} toneladas).\n\n¿Confirmas que este pesaje total es correcto?`);
        if (!confirmarTotal) {
            return;
        }
    }

    // Validación estricta de Factura Física en Sitio para proveedor Caribe
    const requiereFacturaCaribe = esProveedorCaribe(proveedorName);
    let numeroFacturaVal = '';
    let valorFacturaVal = '';
    if (requiereFacturaCaribe) {
        const rawNumeroFac = (document.getElementById('factura-numero')?.value || '').trim().toUpperCase().replace(/\s+/g, '');
        const facInpEl = document.getElementById('factura-numero');
        if (facInpEl && rawNumeroFac) facInpEl.value = rawNumeroFac;
        numeroFacturaVal = rawNumeroFac;
        const rawValor = (document.getElementById('factura-valor')?.value || '').trim();
        const parsedValor = parsePrecioMonedaCliente(rawValor);

        if (!numeroFacturaVal) {
            alert("⚠️ Para recolecciones de Supermercados Caribe es obligatorio ingresar el N° de Factura / Tiquete.");
            const el = document.getElementById('factura-numero');
            if (el) { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
            return;
        }
        if (numeroFacturaVal.replace(/[^A-Z0-9]/gi, '').length < 5) {
            alert("⚠️ N° DE FACTURA INCOMPLETO:\n\nEl número de factura/tiquete de Caribe debe tener al menos 5 caracteres alfanuméricos (ej: 04FB-27243 o 15FD30119).\n\nVerifique el tiquete físico antes de continuar.");
            const el = document.getElementById('factura-numero');
            if (el) { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
            return;
        }
        if (!rawValor || parsedValor === null || parsedValor <= 0) {
            alert("⚠️ Para recolecciones de Supermercados Caribe es obligatorio ingresar el Valor Total de la Factura ($ COP).");
            const el = document.getElementById('factura-valor');
            if (el) { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
            return;
        }
        valorFacturaVal = Math.round(parsedValor);
        if (valorFacturaVal < 1000) {
            const confirmarBajo = confirm(
                `⚠️ VALOR DE FACTURA INUSUALMENTE BAJO ($${valorFacturaVal.toLocaleString('es-CO')} COP)\n\n` +
                `Asegúrese de no haber omitido ceros (ej: 32270 en vez de 32).\n\n` +
                `¿Confirma que la factura física es exactamente por $${valorFacturaVal.toLocaleString('es-CO')} COP?`
            );
            if (!confirmarBajo) {
                const el = document.getElementById('factura-valor');
                if (el) { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
                return;
            }
        }
        // Alerta preventiva contra doble captura en el mismo día con la misma factura o sede
        try {
            const hoyNorm = getFechaNormalizadaHoy();
            const bkpLocal = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
            const facKeyNorm = numeroFacturaVal.replace(/[^A-Z0-9]/gi, '');
            const dupFac = bkpLocal.find(item => {
                if (!item || !item.numeroFactura) return false;
                const itemFecha = String(item.fechaHora || '').split(/[ ,]/)[0].trim();
                const itemFacNorm = String(item.numeroFactura || '').toUpperCase().replace(/[^A-Z0-9]/gi, '');
                return itemFecha === hoyNorm && itemFacNorm && itemFacNorm === facKeyNorm;
            });
            if (dupFac) {
                const confirmarDup = confirm(
                    `⚠️ POSIBLE CAPTURA DUPLICADA DETECTADA:\n\n` +
                    `Ya existe un registro guardado hoy para la factura "${numeroFacturaVal}" en ${dupFac.sucursal || sucursalName} (${dupFac.totalKilos || 0} Kg).\n\n` +
                    `Verifique no estar registrando dos veces la misma factura.\n¿Desea continuar de todas formas?`
                );
                if (!confirmarDup) return;
            }
        } catch (eDup) {}
        if (!capturedFacturaPhoto) {
            alert("⚠️ Para recolecciones de Supermercados Caribe es obligatorio tomar la fotografía de la factura física.");
            const el = document.getElementById('btn-capturar-factura');
            if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
            return;
        }
    }

    // Validación obligatoria de Foto de Evidencia de Pesaje (Propuesta 1 - v1.9.7)
    if (!capturedSoportePhoto) {
        alert("⚠️ FOTO DE EVIDENCIA OBLIGATORIA:\n\nDebe tomar una fotografía del pesaje en sitio (Báscula/Reloj, Cuaderno o Recibo) antes de registrar la recolección.");
        const elEv = document.getElementById('btn-capturar-evidencia');
        if (elEv) {
            elEv.scrollIntoView({ behavior: 'smooth', block: 'center' });
            elEv.focus();
        }
        return;
    }

    // Preparar paquete de datos para validación presencial ("Pantalla de Visto Bueno" - v1.9.7)
    pendingRecoleccionData = {
        conductorName,
        rutaName,
        proveedorName,
        sucursalName,
        collectedProducts: [...collectedProducts],
        totalKilos,
        totalAtados,
        requiereFacturaCaribe,
        numeroFacturaVal,
        valorFacturaVal,
        observacionesVal: document.getElementById('observaciones')?.value.trim() || '',
        firmaDataUrl: canvas ? canvas.toDataURL() : ''
    };

    // Abrir Modal de Visto Bueno con Proveedor (Modo Datáfono LCD)
    abrirModalVistoBueno(pendingRecoleccionData);
});

// ==============================================================================
// PANTALLA DE VISTO BUENO / MODO DATÁFONO LCD CON PROVEEDOR (v1.9.7)
// ==============================================================================
let pendingRecoleccionData = null;

function abrirModalVistoBueno(data) {
    const modal = document.getElementById('modal-visto-bueno');
    if (!modal) return;

    // Hora actual en formato local
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const vbTimeEl = document.getElementById('vb-time');
    if (vbTimeEl) vbTimeEl.textContent = timeStr;

    // Proveedor y Sucursal
    const vbProvEl = document.getElementById('vb-proveedor');
    if (vbProvEl) vbProvEl.textContent = homologarNombreProveedor(data.proveedorName) || 'PROVEEDOR';
    const vbPuntoEl = document.getElementById('vb-punto');
    if (vbPuntoEl) vbPuntoEl.textContent = `📍 ${homologarNombrePunto(data.sucursalName) || 'General'}`;

    // Lista de ítems con números grandes estilo datáfono
    const itemsListEl = document.getElementById('vb-items-list');
    if (itemsListEl) {
        itemsListEl.innerHTML = '';
        data.collectedProducts.forEach(p => {
            const row = document.createElement('div');
            row.className = 'dataphone-item-row';
            const isAtado = esProductoAtado(p.producto);
            const qtyStr = isAtado ? `${p.kilos} ${p.kilos === 1 ? 'ATADO' : 'ATADOS'}` : `${formatKilosDisplay(p.kilos)} KG`;
            row.innerHTML = `
                <span class="dataphone-item-name">${getEmojiForProduct(p.producto)} ${escapeHtml(p.producto)}</span>
                <span class="dataphone-item-qty">${qtyStr}</span>
            `;
            itemsListEl.appendChild(row);
        });
    }

    // Total LCD Gigante
    const totalValEl = document.getElementById('vb-total-val');
    if (totalValEl) {
        totalValEl.textContent = formatResumenTotales({ totalKilos: data.totalKilos, totalAtados: data.totalAtados });
    }

    // Estado y tipo de evidencia fotográfica vinculada
    const evidenceTypeEl = document.getElementById('vb-evidence-type');
    if (evidenceTypeEl) {
        evidenceTypeEl.textContent = capturedSoporteTipo || 'Báscula / Reloj';
    }

    // Limpiar input y mensaje de error de quien entrega
    const entregadoInput = document.getElementById('vb-entregado-por');
    const entregadoError = document.getElementById('vb-entregado-error');
    if (entregadoInput) {
        entregadoInput.value = '';
        entregadoInput.classList.remove('input-error');
    }
    if (entregadoError) entregadoError.style.display = 'none';

    modal.style.display = 'flex';
    setTimeout(() => {
        if (entregadoInput) entregadoInput.focus();
    }, 200);
}

function inicializarModalVistoBueno() {
    const btnCancel = document.getElementById('btn-cancelar-visto-bueno');
    btnCancel?.addEventListener('click', () => {
        const modal = document.getElementById('modal-visto-bueno');
        if (modal) modal.style.display = 'none';
    });

    const btnConfirm = document.getElementById('btn-confirmar-visto-bueno');
    btnConfirm?.addEventListener('click', async () => {
        if (!pendingRecoleccionData) return;
        const entregadoInput = document.getElementById('vb-entregado-por');
        const entregadoError = document.getElementById('vb-entregado-error');
        const nombreEntregado = (entregadoInput?.value || '').trim();

        if (!nombreEntregado) {
            if (entregadoInput) {
                entregadoInput.classList.add('input-error');
                entregadoInput.focus();
            }
            if (entregadoError) entregadoError.style.display = 'block';
            return;
        }
        if (entregadoError) entregadoError.style.display = 'none';

        const btnVb = document.getElementById('btn-confirmar-visto-bueno');
        const vbSpinner = btnVb?.querySelector('.vb-spinner');
        const vbText = btnVb?.querySelector('.btn-vb-text');
        if (vbText) vbText.style.display = 'none';
        if (vbSpinner) vbSpinner.style.display = 'block';
        if (btnVb) btnVb.disabled = true;

        try {
            await ejecutarGuardadoRecoleccion(pendingRecoleccionData, nombreEntregado);
            const modal = document.getElementById('modal-visto-bueno');
            if (modal) modal.style.display = 'none';
        } catch (err) {
            console.error("Error al guardar tras visto bueno:", err);
            alert("Hubo un error al guardar la recolección. Por favor intente nuevamente.");
        } finally {
            if (vbText) vbText.style.display = 'inline';
            if (vbSpinner) vbSpinner.style.display = 'none';
            if (btnVb) btnVb.disabled = false;
        }
    });
}

// Ejecución atómica y desacoplada de la persistencia de la recolección
async function ejecutarGuardadoRecoleccion(dataParams, nombreEntregado) {
    const recordId = 'REC-' + Date.now() + '-' + Math.floor(1000 + Math.random() * 9000);
    const tsNow = Date.now();
    const ubicacionGps = await obtenerUbicacionGpsActual();

    const nombreEntregadoLimpio = aNombrePropio(nombreEntregado);
    let obsCompleta = dataParams.observacionesVal || '';
    if (nombreEntregadoLimpio) {
        const prefijo = `[Entregó: ${nombreEntregadoLimpio}]`;
        if (!obsCompleta.includes(prefijo)) {
            obsCompleta = (prefijo + ' ' + obsCompleta).trim();
        }
    }

    const data = {
        id: recordId,
        timestamp: tsNow,
        conductor: aNombrePropio(dataParams.conductorName),
        ruta: homologarRuta(dataParams.rutaName),
        proveedor: homologarNombreProveedor(dataParams.proveedorName),
        sucursal: homologarNombrePunto(dataParams.sucursalName),
        punto: homologarNombrePunto(dataParams.sucursalName),
        productos: dataParams.collectedProducts,
        totalKilos: dataParams.totalKilos,
        totalAtados: dataParams.totalAtados,
        observaciones: obsCompleta,
        entregadoPor: nombreEntregadoLimpio,
        numeroFactura: dataParams.numeroFacturaVal || '',
        valorFactura: dataParams.valorFacturaVal !== '' ? dataParams.valorFacturaVal : '',
        fotoFactura: '',
        fotoSoporte: '',
        tipoSoporte: capturedSoporteTipo || 'Báscula / Reloj',
        ubicacionGps: ubicacionGps,
        firma: dataParams.firmaDataUrl || '',
        fecha: (() => {
            const now = new Date();
            const d = now.getDate();
            const m = now.getMonth() + 1;
            const y = now.getFullYear();
            const hh = String(now.getHours()).padStart(2, '0');
            const mm = String(now.getMinutes()).padStart(2, '0');
            const ss = String(now.getSeconds()).padStart(2, '0');
            return d + '/' + m + '/' + y + ' ' + hh + ':' + mm + ':' + ss;
        })(),
        estado: navigator.onLine ? 'Sincronizado' : 'Offline'
    };

    const esModoTester = esConductorTester(data.conductor);

    try {
        // 0.1 Intentar subir firma, foto de evidencia de pesaje y foto de factura a Firebase Storage
        // En modo Tester se omite Storage para no consumir almacenamiento en la nube
        let firmaURL = data.firma;
        if (!esModoTester && navigator.onLine && data.firma) {
            firmaURL = await subirFirmaAStorage(data.firma, recordId);
        }
        data.firma = firmaURL;

        let fotoSoporteFinal = '';
        if (capturedSoportePhoto) {
            if (!esModoTester && navigator.onLine) {
                fotoSoporteFinal = await subirFotoSoporteAStorage(capturedSoportePhoto, recordId);
            } else {
                fotoSoporteFinal = capturedSoportePhoto;
            }
        }
        data.fotoSoporte = fotoSoporteFinal || '';

        let fotoFacturaFinal = '';
        if (dataParams.requiereFacturaCaribe && capturedFacturaPhoto) {
            if (!esModoTester && navigator.onLine) {
                fotoFacturaFinal = await subirFotoFacturaAStorage(capturedFacturaPhoto, recordId);
            } else {
                fotoFacturaFinal = capturedFacturaPhoto;
            }
        }
        data.fotoFactura = fotoFacturaFinal || '';

        // 1. Guardar en respaldo local (LocalStorage) solo para conductores productivos
        if (!esModoTester) {
            try {
                let savedBackup = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
                const dataForBackup = { 
                    ...data, 
                    firma: firmaURL, 
                    id: recordId,
                    sync_sheets: false,
                    sync_sheets_at: null
                };
                savedBackup.unshift(dataForBackup);
                if (savedBackup.length > 50) savedBackup = savedBackup.slice(0, 50);
                try {
                    localStorage.setItem('recolecciones_backup', JSON.stringify(savedBackup));
                } catch (quotaErr) {
                    console.warn("⚠️ QuotaExceeded en LocalStorage. Purgando fotos pesadas para liberar espacio:", quotaErr);
                    savedBackup = savedBackup.slice(0, 25).map(item => {
                        const cleanItem = { ...item };
                        if (cleanItem.fotoFactura && cleanItem.fotoFactura.startsWith('data:image')) {
                            cleanItem.fotoFactura = 'Foto Factura Registrada';
                        }
                        if (cleanItem.fotoSoporte && cleanItem.fotoSoporte.startsWith('data:image')) {
                            cleanItem.fotoSoporte = 'Foto Soporte Registrada';
                        }
                        if (cleanItem.firma && cleanItem.firma.startsWith('data:image') && cleanItem.firma.length > 500) {
                            cleanItem.firma = '';
                        }
                        return cleanItem;
                    });
                    try { localStorage.setItem('recolecciones_backup', JSON.stringify(savedBackup)); } catch(e2) {}
                }
            } catch (backupErr) {
                console.warn("⚠️ Aviso al respaldar localmente:", backupErr);
            }
        }

        // 2. Sincronizar inmediatamente con Google Sheets (vía webhook sin bloquear)
        if (GOOGLE_SHEETS_WEBHOOK_URL && GOOGLE_SHEETS_WEBHOOK_URL.trim() !== "") {
            if (esModoTester) {
                enviarAGoogleSheets({ ...data, firma: firmaURL, id: recordId })
                    .then(() => {
                        console.log("🧪 [Modo Tester] Registro enviado solo a Google Sheets (omitido de Firestore, Storage y cola local).");
                    })
                    .catch(e => console.warn("🧪 [Modo Tester] Error enviando prueba a Sheets:", e));
            } else {
                enviarAGoogleSheets({ ...data, firma: firmaURL, id: recordId }).then(ok => {
                    if (ok) {
                        try {
                            let curBackup = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
                            const idx = curBackup.findIndex(r => r.id === recordId);
                            if (idx !== -1) {
                                curBackup[idx].sync_sheets = true;
                                curBackup[idx].sync_sheets_at = Date.now();
                                curBackup[idx].estado = 'Sincronizado';
                                localStorage.setItem('recolecciones_backup', JSON.stringify(curBackup));
                            }
                        } catch(e) {}
                    }
                }).catch(e => console.warn("Error en envío inmediato a Sheets (se reintentará en auto-sync):", e));
            }
        }

        // 3. Guardar en Firebase solo para conductores productivos (omitido en Modo Tester)
        if (!esModoTester) {
            try {
                const firestorePromise = db.collection('recolecciones').doc(recordId).set({ ...data, firma: firmaURL });
                const timeoutPromise = new Promise((_, reject) => 
                    setTimeout(() => reject(new Error("Timeout de conexión a Firebase")), 4000)
                );
                await Promise.race([firestorePromise, timeoutPromise]);
            } catch (fsErr) {
                console.warn("⚠️ Firebase no respondió a tiempo, pero los datos se guardaron localmente y en Google Sheets:", fsErr);
            }
        }

        // Limpiar form conservando el nombre del conductor fijado y bloqueado
        const conductorEl = document.getElementById('conductor');
        const conductorActual = CURRENT_LOGGED_DRIVER || (conductorEl ? conductorEl.value : '');
        document.getElementById('recoleccion-form').reset();
        if (conductorEl && conductorActual) {
            conductorEl.value = conductorActual;
            conductorEl.setAttribute('disabled', 'disabled');
            conductorEl.classList.add('driver-locked');
        }
        
        // Resetear selectores dinámicos
        if (document.getElementById('custom-ruta-group')) document.getElementById('custom-ruta-group').style.display = 'none';
        if (document.getElementById('custom-proveedor-group')) document.getElementById('custom-proveedor-group').style.display = 'none';
        if (document.getElementById('custom-sucursal-group')) document.getElementById('custom-sucursal-group').style.display = 'none';
        if (document.getElementById('custom-sucursal')) document.getElementById('custom-sucursal').required = false;
        
        collectedProducts = [];
        renderAddedProducts();
        if (kilosGroup) kilosGroup.style.display = 'none';
        actualizarInterfazUnidadProducto(null);
        document.querySelectorAll('.product-btn').forEach(b => b.classList.remove('active'));
        if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
        hasSignatureDrawn = false;
        
        if (typeof resetearDropdownProveedor === 'function') {
            resetearDropdownProveedor("Primero seleccione una ruta");
        } else {
            resetearDropdownSucursal("Primero seleccione un proveedor");
        }
        limpiarCamposFacturaCaribe();
        actualizarVisibilidadFacturaCaribe();
        limpiarFotoEvidenciaPesaje();
        pendingRecoleccionData = null;
        isCameraCaptureInProgress = false;
        lastCameraOpenTimestamp = 0;
        if (typeof limpiarBorradorRecoleccionEnCurso === 'function') {
            limpiarBorradorRecoleccionEnCurso();
        }

        // Mostrar Comprobante Digital Modal al conductor e información del recibo
        mostrarComprobanteDigital({ ...data, firma: firmaURL, id: recordId });

    } catch (error) {
        console.error("Error guardando documento: ", error);
        alert("Hubo un error guardando la recolección.");
        throw error;
    }
}

// === LÓGICA DEL ADMIN DASHBOARD & CHART.JS ===
let chartProveedor = null;
let chartProducto = null;

function renderCharts(records) {
    const kilosPorProveedor = {};
    const kilosPorProducto = {};

    records.forEach(r => {
        // Agrupar por proveedor: solo pesaje cárnico en Kg para no distorsionar tonelaje de planta
        const prov = (r.proveedor || 'Desconocido').replace('_', ' ');
        const calcs = calcularTotalesRecoleccion(r.productos, r.totalKilos, r.producto);
        kilosPorProveedor[prov] = Math.round(((kilosPorProveedor[prov] || 0) + calcs.totalKilos) * 100) / 100;

        // Agrupar por producto homologado con la pestaña "Productos", excluyendo productos ajenos o en cero
        const listaProds = (r.productos && Array.isArray(r.productos) && r.productos.length > 0)
            ? r.productos
            : (r.producto ? [{ producto: r.producto, kilos: r.totalKilos }] : []);
        listaProds.forEach(p => {
            const cant = Number(p.kilos) || 0;
            if (cant <= 0) return;
            const prodHomologado = homologarProductoPestana(p.producto || p.nombre || '');
            if (!prodHomologado) return;
            const isAtado = esProductoAtado(prodHomologado);
            const prodName = isAtado ? `${prodHomologado} (Atados)` : prodHomologado;
            kilosPorProducto[prodName] = Math.round(((kilosPorProducto[prodName] || 0) + cant) * 100) / 100;
        });
    });

    const provLabels = Object.keys(kilosPorProveedor);
    const provData = Object.values(kilosPorProveedor);

    const prodLabels = Object.keys(kilosPorProducto);
    const prodData = Object.values(kilosPorProducto);

    // Gráfico Proveedor (Barras)
    if (chartProveedor) chartProveedor.destroy();
    const ctxProv = document.getElementById('chart-proveedor').getContext('2d');
    chartProveedor = new Chart(ctxProv, {
        type: 'bar',
        data: {
            labels: provLabels,
            datasets: [{
                label: 'Kilos Totales',
                data: provData,
                backgroundColor: '#22c55e',
                borderRadius: 4
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });

    // Gráfico Producto (Torta)
    if (chartProducto) chartProducto.destroy();
    const ctxProd = document.getElementById('chart-producto').getContext('2d');
    chartProducto = new Chart(ctxProd, {
        type: 'doughnut',
        data: {
            labels: prodLabels,
            datasets: [{
                data: prodData,
                backgroundColor: ['#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#10b981', '#64748b', '#ec4899', '#14b8a6']
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });
}

// ==============================================================================
// GESTIÓN DE FECHAS Y DATOS ADMINISTRATIVOS
// ==============================================================================
let adminRecordsCache = [];

function parseFechaRecoleccion(fechaStr) {
    if (!fechaStr) return new Date(0);
    if (fechaStr instanceof Date) return fechaStr;
    if (typeof fechaStr.toDate === 'function') return fechaStr.toDate();
    if (typeof fechaStr === 'number') return new Date(fechaStr);
    
    const str = String(fechaStr).trim();
    // Prioridad 1: Formato latino DD/MM/YYYY HH:MM:SS
    const match = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
    if (match) {
        const dia = parseInt(match[1], 10);
        const mes = parseInt(match[2], 10) - 1;
        const anio = parseInt(match[3], 10);
        const hora = match[4] ? parseInt(match[4], 10) : 0;
        const min = match[5] ? parseInt(match[5], 10) : 0;
        const seg = match[6] ? parseInt(match[6], 10) : 0;
        return new Date(anio, mes, dia, hora, min, seg);
    }
    
    // Prioridad 2: Formato ISO YYYY-MM-DD
    const isoMatch = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (isoMatch) {
        const anio = parseInt(isoMatch[1], 10);
        const mes = parseInt(isoMatch[2], 10) - 1;
        const dia = parseInt(isoMatch[3], 10);
        return new Date(anio, mes, dia);
    }
    
    const fallback = new Date(str);
    return isNaN(fallback.getTime()) ? new Date(0) : fallback;
}

function formatFechaParaMostrar(fechaVal) {
    if (!fechaVal) return '-';
    const d = parseFechaRecoleccion(fechaVal);
    if (isNaN(d.getTime()) || d.getTime() === 0) return String(fechaVal);
    const dia = String(d.getDate()).padStart(2, '0');
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const anio = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${dia}/${mes}/${anio} ${hh}:${mm}:${ss}`;
}

function coincideFechaRecoleccion(fechaRegistro, fechaBuscadaIso) {
    if (!fechaRegistro || !fechaBuscadaIso) return false;
    const [bYear, bMonth, bDay] = fechaBuscadaIso.split('-').map(Number);
    const d = parseFechaRecoleccion(fechaRegistro);
    if (isNaN(d.getTime()) || d.getTime() === 0) return false;
    return d.getFullYear() === bYear && (d.getMonth() + 1) === bMonth && d.getDate() === bDay;
}

function loadAdminData() {
    const tbody = document.getElementById('admin-table-body');
    if (!tbody) return;
    
    db.collection('recolecciones').orderBy('timestamp', 'desc').limit(200)
      .onSnapshot((querySnapshot) => {
          tbody.innerHTML = '';
          const records = [];
          
          querySnapshot.forEach((doc) => {
              const data = doc.data();
              data._docId = doc.id;
              records.push(data);
          });
          
          // Ordenar cronológicamente descendente asegurando que registros de hoy siempre estén arriba
          records.sort((a, b) => {
              const tA = (a.timestamp && typeof a.timestamp === 'number') ? a.timestamp : parseFechaRecoleccion(a.fecha).getTime();
              const tB = (b.timestamp && typeof b.timestamp === 'number') ? b.timestamp : parseFechaRecoleccion(b.fecha).getTime();
              return tB - tA;
          });
          
          adminRecordsCache = records;
          
          if (records.length === 0) {
              // Si Firebase está vacío, intentar cargar respaldo local
              let savedBackup = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
              if (savedBackup.length > 0) {
                  savedBackup.sort((a, b) => {
                      const tA = (a.timestamp && typeof a.timestamp === 'number') ? a.timestamp : parseFechaRecoleccion(a.fecha).getTime();
                      const tB = (b.timestamp && typeof b.timestamp === 'number') ? b.timestamp : parseFechaRecoleccion(b.fecha).getTime();
                      return tB - tA;
                  });
                  renderRecordsInTable(savedBackup, tbody);
                  renderCharts(savedBackup);
                  return;
              }
              tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding: 20px;">No hay recolecciones guardadas aún. Haz una prueba desde el formulario.</td></tr>';
          } else {
              renderRecordsInTable(records, tbody);
              renderCharts(records);
          }
      }, (error) => {
          console.error("Error cargando recolecciones: ", error);
          let savedBackup = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
          if (savedBackup.length > 0) {
              savedBackup.sort((a, b) => {
                  const tA = (a.timestamp && typeof a.timestamp === 'number') ? a.timestamp : parseFechaRecoleccion(a.fecha).getTime();
                  const tB = (b.timestamp && typeof b.timestamp === 'number') ? b.timestamp : parseFechaRecoleccion(b.fecha).getTime();
                  return tB - tA;
              });
              renderRecordsInTable(savedBackup, tbody);
              renderCharts(savedBackup);
          } else {
              tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding: 20px; color: red;">Error de permisos o conexión en Firebase. Revisa las reglas de Firestore en Firebase Console.</td></tr>';
          }
      });
}

function renderRecordsInTable(records, tbody) {
    if (!tbody) return;
    tbody.innerHTML = '';
    adminRecordsCache = records;
    records.forEach(data => {
        const fechaTexto = formatFechaParaMostrar(data.fecha || data.timestamp);
        const isNovedad = data.tipo === 'Novedad' || data.estado === 'Visita Fallida' || data.estado === 'Servicio Cancelado' || (data.id && String(data.id).startsWith('NOV-'));
        const isCancelado = data.estado === 'Servicio Cancelado' || (isNovedad && (data.causal === 'Cliente Cancela Servicio' || (data.observaciones && data.observaciones.toLowerCase().includes('cliente cancela'))));
        const badgeClass = isNovedad ? 'badge-novedad' : (data.estado === 'Sincronizado' ? 'badge-online' : 'badge-offline');
        const badgeText = isCancelado ? '🚫 Servicio Cancelado' : (isNovedad ? '⚠️ Visita Fallida' : (data.estado || 'Sincronizado'));
        const badgeStyle = isCancelado 
            ? 'style="background: #fff1f2; color: #be123c; border: 1px solid #fecdd3; font-weight: 700;"' 
            : (isNovedad ? 'style="background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; font-weight: 700;"' : '');
        const ruta = data.ruta ? homologarRuta(data.ruta) : 'N/A';
        const obsText = data.observaciones ? data.observaciones : '-';

        const provDisplay = data.proveedor ? homologarNombreProveedor(data.proveedor) : 'N/A';
        const sucDisplay = data.punto || data.sucursal || 'General';
        const cleanTotalKg = isNovedad ? '<span style="color: #dc2626; font-weight: 700;">0 kg (Novedad)</span>' : `<span style="color: #0369a1; font-weight: 700;">${formatResumenTotales(data)}</span>`;
        const recordLocalId = data.id || '';
        const docId = data._docId || '';
        const photoOrSign = data.foto || data.firma || '';

        const tr = document.createElement('tr');
        if (isNovedad) tr.style.background = '#fffdfa';
        const gpsLink = (data.ubicacionGps && data.ubicacionGps !== '0') 
            ? `<br><a href="https://www.google.com/maps?q=${encodeURIComponent(data.ubicacionGps)}" target="_blank" rel="noopener noreferrer" style="font-size: 0.72rem; color: #059669; text-decoration: none; font-weight: 600;">📍 Ver mapa</a>` 
            : '';

        let facturaBadgeHtml = '';
        if (data.numeroFactura || data.valorFactura) {
            const valStr = data.valorFactura ? ` ($${Number(data.valorFactura).toLocaleString('es-CO')})` : '';
            const fotoLink = data.fotoFactura
                ? ` <a href="#" onclick="verFotoFactura('${docId}', '${recordLocalId}'); return false;" title="Ver Foto Factura" style="color:#0284c7; text-decoration:underline; margin-left:4px; font-weight:700;">📷 Factura</a>`
                : '';
            facturaBadgeHtml = `<div style="margin-top:3px;"><span style="background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd; padding:1px 6px; border-radius:4px; font-size:0.7rem; font-weight:700;">🧾 Fact: ${escapeHtml(String(data.numeroFactura || 'S/N'))}${valStr}</span>${fotoLink}</div>`;
        }

        let soporteBadgeHtml = '';
        if (data.entregadoPor || data.fotoSoporte) {
            const entSpan = data.entregadoPor ? `<span style="background:#ecfdf5; color:#065f46; border:1px solid #a7f3d0; padding:1px 6px; border-radius:4px; font-size:0.7rem; font-weight:700;">👤 ${escapeHtml(data.entregadoPor)}</span>` : '';
            const fotoSopLink = data.fotoSoporte
                ? ` <a href="#" onclick="verFotoSoporte('${docId}', '${recordLocalId}'); return false;" title="Ver Foto Soporte/Báscula" style="color:#059669; text-decoration:underline; margin-left:4px; font-weight:700;">📷 Pesaje</a>`
                : '';
            soporteBadgeHtml = `<div style="margin-top:3px;">${entSpan}${fotoSopLink}</div>`;
        }

        tr.innerHTML = `
            <td style="font-weight: 500; white-space: nowrap;">${escapeHtml(fechaTexto)}</td>
            <td style="text-transform: capitalize;">${escapeHtml(aNombrePropio(data.conductor || '-'))}</td>
            <td style="text-transform: capitalize;">${escapeHtml(ruta)}</td>
            <td style="text-transform: capitalize;">${escapeHtml(provDisplay)}</td>
            <td style="font-size: 0.85rem; color: #0284c7; font-weight: 500;">${escapeHtml(sucDisplay)}${gpsLink}${facturaBadgeHtml}${soporteBadgeHtml}</td>
            <td style="font-weight: bold;">${cleanTotalKg}</td>
            <td style="max-width: 200px; font-size: 0.85rem; color: #475569; word-break: break-word;">${escapeHtml(obsText)}</td>
            <td><span class="badge ${badgeClass}" ${badgeStyle}>${escapeHtml(badgeText)}</span></td>
            <td>
                ${photoOrSign ? `<img src="${photoOrSign}" style="height: 32px; width: 32px; border: 1px solid #ccc; background: white; border-radius: 4px; object-fit: cover; cursor: pointer;" alt="${isNovedad ? 'Foto Evidencia' : 'Firma'}" title="Clic para ver completa" onclick="window.open('${photoOrSign}', '_blank')">` : '-'}
            </td>
            <td style="white-space: nowrap;">
                <button onclick="verSoporteDesdeTabla('${docId}', '${recordLocalId}')" style="background: #0284c7; color: white; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.8rem; display: inline-flex; align-items: center; gap: 4px; margin-right: 6px;">
                    📄 Soporte
                </button>
                <button onclick="abrirModalEditarRecoleccion('${docId}', '${recordLocalId}')" style="background: #f59e0b; color: white; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.8rem; display: inline-flex; align-items: center; gap: 4px; margin-right: 6px;">
                    ✏️ Editar
                </button>
                <button onclick="eliminarRecoleccion('${docId}', '${recordLocalId}')" style="background: #ef4444; color: white; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.8rem; display: inline-flex; align-items: center; gap: 4px;">
                    🗑️ Eliminar
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

window.verFotoFactura = function(docId, recordLocalId) {
    const rec = adminRecordsCache.find(r => (docId && r._docId === docId) || (recordLocalId && (r.id === recordLocalId || r._docId === recordLocalId)));
    const url = rec ? rec.fotoFactura : '';
    if (!url) {
        alert("No hay fotografía de factura disponible para este registro.");
        return;
    }
    if (String(url).startsWith('http')) {
        window.open(url, '_blank', 'noopener,noreferrer');
    } else if (String(url).startsWith('data:image')) {
        const w = window.open('', '_blank');
        if (w) {
            w.document.write(`<html><head><title>Factura ${escapeHtml(String(rec.numeroFactura || ''))}</title></head><body style="margin:0;background:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;"><img src="${url}" style="max-width:98vw;max-height:98vh;object-fit:contain;"></body></html>`);
            w.document.close();
        }
    } else {
        alert("Soporte registrado: " + url);
    }
};

window.verFotoSoporte = function(docId, recordLocalId) {
    const rec = adminRecordsCache.find(r => (docId && r._docId === docId) || (recordLocalId && (r.id === recordLocalId || r._docId === recordLocalId)));
    const url = rec ? rec.fotoSoporte : '';
    if (!url) {
        alert("No hay fotografía de soporte/pesaje disponible para este registro.");
        return;
    }
    if (String(url).startsWith('http')) {
        window.open(url, '_blank', 'noopener,noreferrer');
    } else if (String(url).startsWith('data:image')) {
        const w = window.open('', '_blank');
        if (w) {
            w.document.write(`<html><head><title>Evidencia de Pesaje ${escapeHtml(String(rec.id || ''))}</title></head><body style="margin:0;background:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;"><img src="${url}" style="max-width:98vw;max-height:98vh;object-fit:contain;"></body></html>`);
            w.document.close();
        }
    } else {
        alert("Soporte registrado: " + url);
    }
};

// Función global para eliminar un registro individual
async function eliminarRecoleccion(firestoreDocId, localRecordId) {
    if (!confirm('¿Está seguro de que desea eliminar esta recolección?')) {
        return;
    }

    try {
        if (firestoreDocId) {
            await db.collection('recolecciones').doc(firestoreDocId).delete();
        }
        
        // Limpiar también de respaldo en localStorage
        let savedBackup = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
        if (localRecordId || firestoreDocId) {
            savedBackup = savedBackup.filter(r => r.id !== localRecordId && r.id !== firestoreDocId);
            localStorage.setItem('recolecciones_backup', JSON.stringify(savedBackup));
        }

        // Sincronizar eliminación en Google Sheets para mantener sincronía contable total (v1.6.9)
        const targetId = localRecordId || firestoreDocId;
        if (targetId && GOOGLE_SHEETS_WEBHOOK_URL && GOOGLE_SHEETS_WEBHOOK_URL.trim() !== '') {
            try {
                fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: `action=deleteRecoleccion&id=${encodeURIComponent(targetId)}`,
                    mode: 'no-cors'
                }).catch(() => {
                    const urlDelete = GOOGLE_SHEETS_WEBHOOK_URL + '?action=deleteRecoleccion&id=' + encodeURIComponent(targetId);
                    fetch(urlDelete, { mode: 'no-cors' }).catch(err => console.warn("No se pudo notificar borrado a Sheets:", err));
                });
            } catch(sheetErr) {
                console.warn("Error enviando eliminación a Sheets:", sheetErr);
            }
        }

        console.log("✅ Recolección eliminada correctamente de Firestore, LocalStorage y Sheets.");
    } catch (e) {
        console.error("Error al eliminar recolección: ", e);
        alert("Hubo un error al eliminar el registro: " + e.message);
    }
}

// === EXPORTAR A EXCEL / CSV ===
document.getElementById('btn-export')?.addEventListener('click', async () => {
    try {
        const snapshot = await db.collection('recolecciones').orderBy('timestamp', 'desc').get();
        if (snapshot.empty) {
            alert('No hay recolecciones para exportar.');
            return;
        }

        let csvContent = "\uFEFF"; // UTF-8 BOM para abrir correctamente en Excel
        csvContent += "ID,Fecha,Conductor,Ruta,Proveedor,Sucursal/Punto,Productos,Total Kilos,Observaciones,Estado,Numero_Factura,Valor_Factura,Foto_Factura\n";

        snapshot.forEach(doc => {
            const data = doc.data();
            const fechaFormatted = `"${formatFechaParaMostrar(data.fecha || data.timestamp)}"`;
            const conductor = `"${data.conductor || ''}"`;
            const ruta = `"${(data.ruta || '').replace('_', ' ')}"`;
            const proveedor = `"${(data.proveedor || '').replace('_', ' ')}"`;
            const sucursal = `"${(data.punto || data.sucursal || 'General')}"`;
            
            let productosStr = '';
            if (data.productos && Array.isArray(data.productos)) {
                productosStr = data.productos.map(p => {
                    const nom = p.producto || p.nombre || '';
                    const cant = p.kilos ? ` (${p.kilos} ${esProductoAtado(nom) ? 'atados' : 'kg'})` : '';
                    return nom + cant;
                }).join(', ');
            }
            productosStr = `"${productosStr}"`;

            const totalResumen = `"${formatResumenTotales(data)}"`;
            const observaciones = `"${(data.observaciones || '').replace(/"/g, '""')}"`;
            const estado = `"${data.estado || ''}"`;
            const numFactura = `"${String(data.numeroFactura || '').replace(/"/g, '""')}"`;
            const valFactura = `"${data.valorFactura !== undefined && data.valorFactura !== null ? data.valorFactura : ''}"`;
            const fotoFactura = `"${(data.fotoFactura && String(data.fotoFactura).startsWith('http')) ? data.fotoFactura : (data.fotoFactura ? 'Foto Factura Registrada' : '')}"`;

            csvContent += `${doc.id},${fechaFormatted},${conductor},${ruta},${proveedor},${sucursal},${productosStr},${totalResumen},${observaciones},${estado},${numFactura},${valFactura},${fotoFactura}\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `recolecciones_proteinagro_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (err) {
        console.error("Error al exportar:", err);
        alert("Error al exportar los datos: " + err.message);
    }
});


// === ENVIAR A GOOGLE SHEETS (Doble Envío Blindado POST + GET) ===
async function enviarAGoogleSheets(data) {
    if (!GOOGLE_SHEETS_WEBHOOK_URL) return false;

    // Crear objeto ligero sin imágenes base64 pesadas para el envío a Sheets
    const dataLight = { ...data };
    if (dataLight.firma && dataLight.firma.length > 300 && !dataLight.firma.startsWith('http')) {
        dataLight.firma = "Firma Registrada";
    }
    if (dataLight.foto && dataLight.foto.length > 300 && !dataLight.foto.startsWith('http')) {
        dataLight.foto = "Foto Evidencia Registrada";
    }
    if (dataLight.fotoFactura && dataLight.fotoFactura.length > 300 && !dataLight.fotoFactura.startsWith('http')) {
        dataLight.fotoFactura = "Foto Factura Registrada";
    }
    if (dataLight.fotoSoporte && dataLight.fotoSoporte.length > 300 && !dataLight.fotoSoporte.startsWith('http')) {
        dataLight.fotoSoporte = `https://proteinagro-app.vercel.app/?view=soporte&id=${encodeURIComponent(dataLight.id || '')}`;
    }

    if (dataLight.ruta) {
        dataLight.ruta = homologarRuta(dataLight.ruta);
    }
    if (dataLight.proveedor) {
        dataLight.proveedor = removerEmojisDecorativos(homologarNombreProveedor(dataLight.proveedor));
    }
    const payloadParam = encodeURIComponent(JSON.stringify(dataLight));
    const actionType = (dataLight.tipo === 'Novedad' || String(dataLight.id || '').startsWith('NOV-')) ? 'saveNovedad' : (dataLight.action || 'saveRecoleccion');

    let enviadoExitoso = false;

    // 1. Envío prioritario vía POST
    try {
        const response = await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `action=${actionType}&payload=${payloadParam}`
        });
        if (response.ok || response.type === 'opaque') {
            console.log("✅ Datos enviados a Google Sheets vía POST.");
            enviadoExitoso = true;
        } else {
            throw new Error(`HTTP Error ${response.status}`);
        }
    } catch (ePost) {
        console.warn("⚠️ Falló POST a Google Sheets, procediendo con GET:", ePost);
        // 2. Envío secundario redundante vía GET
        try {
            const dataLightGet = { ...dataLight };
            if (dataLightGet.fotoFactura && dataLightGet.fotoFactura.length > 300 && !dataLightGet.fotoFactura.startsWith('http')) {
                dataLightGet.fotoFactura = "Foto Factura Registrada";
            }
            if (dataLightGet.fotoSoporte && dataLightGet.fotoSoporte.length > 300 && !dataLightGet.fotoSoporte.startsWith('http')) {
                dataLightGet.fotoSoporte = `https://proteinagro-app.vercel.app/?view=soporte&id=${encodeURIComponent(dataLightGet.id || '')}`;
            }
            const payloadParamGet = encodeURIComponent(JSON.stringify(dataLightGet));
            const getUrl = `${GOOGLE_SHEETS_WEBHOOK_URL}?action=${actionType}&payload=${payloadParamGet}`;
            const getResponse = await fetch(getUrl, { method: 'GET' });
            if (getResponse.ok || getResponse.type === 'opaque') {
                console.log("✅ Datos enviados a Google Sheets vía GET.");
                enviadoExitoso = true;
            } else {
                throw new Error(`HTTP Error ${getResponse.status}`);
            }
        } catch (eGet) {
            console.warn("⚠️ Falló GET redundante a Google Sheets:", eGet);
            enviadoExitoso = false;
        }
    }

    return enviadoExitoso;
}

// === SISTEMA DE AUTO-SINCRONIZACIÓN AUTOMÁTICA EN SEGUNDO PLANO (CADA 5 MINUTOS) ===
var isAutoSyncRunning = false;

async function sincronizarPendientesAGoogleSheets(silent = true) {
    if (isAutoSyncRunning) return;
    if (!navigator.onLine) {
        if (!silent) console.log("ℹ️ [Auto-Sync] Dispositivo offline. Se reintentará en el próximo ciclo.");
        return;
    }
    if (!GOOGLE_SHEETS_WEBHOOK_URL || GOOGLE_SHEETS_WEBHOOK_URL.trim() === '') {
        return;
    }

    let backupList = [];
    try {
        backupList = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
    } catch (e) {
        console.error("Error leyendo recolecciones_backup para auto-sync:", e);
        return;
    }

    if (!Array.isArray(backupList) || backupList.length === 0) return;

    // Detectar registros pendientes de sincronizar con Google Sheets
    // Un registro está pendiente si:
    // 1. sync_sheets === false
    // 2. O estado === 'Offline'
    // 3. O no tiene sync_sheets definido y no está marcado explícitamente como 'Sincronizado'
    const pendingIndices = [];
    backupList.forEach((item, idx) => {
        if (!item || esConductorTester(item.conductor)) return;
        const isSynced = (item.sync_sheets === true) || (item.estado === 'Sincronizado' && item.sync_sheets !== false);
        if (!isSynced) {
            pendingIndices.push(idx);
        }
    });

    if (pendingIndices.length === 0) {
        if (!silent) console.log("✅ [Auto-Sync] Todos los registros locales están sincronizados con Google Sheets.");
        return;
    }

    isAutoSyncRunning = true;
    console.log(`🔄 [Auto-Sync] Se encontraron ${pendingIndices.length} registro(s) pendiente(s) en localStorage. Sincronizando con Google Sheets automáticamente...`);

    let syncSuccessCount = 0;
    for (const idx of pendingIndices) {
        const item = backupList[idx];
        if (!navigator.onLine) {
            console.warn("[Auto-Sync] Conexión interrumpida durante sincronización.");
            break;
        }

        try {
            const ok = await enviarAGoogleSheets(item);
            if (ok) {
                backupList[idx].sync_sheets = true;
                backupList[idx].sync_sheets_at = Date.now();
                if (backupList[idx].estado === 'Offline') {
                    const esNov = backupList[idx].tipo === 'Novedad' || String(backupList[idx].id || '').startsWith('NOV-');
                    const esCanc = backupList[idx].causal === 'Cliente Cancela Servicio' || (backupList[idx].observaciones && backupList[idx].observaciones.toLowerCase().includes('cliente cancela'));
                    backupList[idx].estado = esNov ? (esCanc ? 'Servicio Cancelado' : 'Visita Fallida') : 'Sincronizado';
                }
                syncSuccessCount++;
            } else {
                backupList[idx].sync_sheets_attempts = (backupList[idx].sync_sheets_attempts || 0) + 1;
            }
        } catch (err) {
            console.warn(`[Auto-Sync] Error sincronizando ${item.id}:`, err);
            backupList[idx].sync_sheets_attempts = (backupList[idx].sync_sheets_attempts || 0) + 1;
        }

        // Pausa de 250ms entre envíos para no saturar Apps Script
        await new Promise(r => setTimeout(r, 250));
    }

    if (syncSuccessCount > 0) {
        try {
            localStorage.setItem('recolecciones_backup', JSON.stringify(backupList));
        } catch (e) {
            console.error("Error guardando respaldo tras auto-sync:", e);
        }
        console.log(`✅ [Auto-Sync] ${syncSuccessCount} registro(s) sincronizado(s) exitosamente con Google Sheets.`);
        mostrarToastAutoSync(`✅ ${syncSuccessCount} recolección(es) pendiente(s) sincronizada(s) con Google Sheets`);
    }

    isAutoSyncRunning = false;
}
window.sincronizarPendientesAGoogleSheets = sincronizarPendientesAGoogleSheets;

// Notificación visual flotante no invasiva
function mostrarToastAutoSync(mensaje) {
    try {
        let toast = document.getElementById('proteinagro-sync-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'proteinagro-sync-toast';
            toast.style.position = 'fixed';
            toast.style.bottom = '20px';
            toast.style.right = '20px';
            toast.style.zIndex = '99999';
            toast.style.backgroundColor = '#065f46';
            toast.style.color = '#ffffff';
            toast.style.padding = '12px 18px';
            toast.style.borderRadius = '10px';
            toast.style.boxShadow = '0 6px 16px rgba(0,0,0,0.25)';
            toast.style.fontFamily = 'Segoe UI, Roboto, sans-serif';
            toast.style.fontSize = '14px';
            toast.style.fontWeight = '600';
            toast.style.display = 'flex';
            toast.style.alignItems = 'center';
            toast.style.gap = '8px';
            toast.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
            document.body.appendChild(toast);
        }
        toast.innerHTML = `<span>🔄</span> <span>${mensaje}</span>`;
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
        toast.style.display = 'flex';

        setTimeout(() => {
            if (toast) {
                toast.style.opacity = '0';
                toast.style.transform = 'translateY(10px)';
                setTimeout(() => { if (toast) toast.style.display = 'none'; }, 400);
            }
        }, 4000);
    } catch(e) {}
}

// Configuración del intervalo recurrente: Cada 5 minutos (300.000 ms)
const AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000;
setInterval(() => {
    sincronizarPendientesAGoogleSheets(true);
}, AUTO_SYNC_INTERVAL_MS);

// Ejecución inicial 4 segundos después de abrir la aplicación
setTimeout(() => {
    sincronizarPendientesAGoogleSheets(true);
}, 4000);

// === RESINCRONIZAR MANUALMENTE REGISTROS LOCALES A GOOGLE SHEETS ===
async function resincronizarTodoAGoogleSheets() {
    if (!GOOGLE_SHEETS_WEBHOOK_URL) {
        alert("⚠️ No está configurada la URL de Google Sheets.");
        return;
    }

    const btn = document.getElementById('btn-admin-resync-sheets');
    const originalText = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '⏳ Verificando pendientes en la nube...';
    }

    try {
        // 1. Recopilar registros locales
        const localBackup = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
        
        // 2. Recopilar registros de la nube (adminRecordsCache o Firestore)
        let cloudRecords = [];
        if (Array.isArray(adminRecordsCache) && adminRecordsCache.length > 0) {
            cloudRecords = adminRecordsCache;
        } else if (typeof db !== 'undefined') {
            try {
                const snap = await db.collection('recolecciones').orderBy('timestamp', 'desc').limit(200).get();
                snap.forEach(d => {
                    const data = d.data();
                    data._docId = d.id;
                    cloudRecords.push(data);
                });
            } catch(e) {
                console.warn("No se pudo leer Firestore para re-sincronizar:", e);
            }
        }

        // 3. Unificar registros sin duplicados (excluyendo ensayos de Tester)
        const combinedMap = new Map();
        localBackup.forEach(item => { 
            if (!item || esConductorTester(item.conductor)) return;
            const id = item.id || item._docId;
            if (id) combinedMap.set(String(id), item); 
        });
        cloudRecords.forEach(item => { 
            if (!item || esConductorTester(item.conductor)) return;
            const id = item.id || item._docId;
            if (id && !combinedMap.has(String(id))) {
                combinedMap.set(String(id), item);
            }
        });

        const listaTotal = Array.from(combinedMap.values());
        if (listaTotal.length === 0) {
            alert("ℹ️ No hay registros en memoria ni en la nube para sincronizar.");
            return;
        }

        // 4. Consultar qué IDs ya existen en Google Sheets (Capa 1: Webhook, Capa 2: GViz CSV en vivo)
        let existingIdsInSheets = new Set();
        try {
            const checkUrl = `${GOOGLE_SHEETS_WEBHOOK_URL}?action=getRecolecciones&t=${Date.now()}`;
            const res = await fetch(checkUrl);
            if (res.ok) {
                const text = await res.text();
                if (text && !text.trim().startsWith('<')) {
                    const jsonCheck = JSON.parse(text);
                    if (jsonCheck && Array.isArray(jsonCheck.recolecciones)) {
                        jsonCheck.recolecciones.forEach(r => {
                            if (r.id) existingIdsInSheets.add(String(r.id).replace(/^'/, '').trim());
                        });
                    }
                }
            }
        } catch(eCheck) {
            console.warn("No se pudo verificar IDs en Sheets vía Webhook:", eCheck);
        }

        // Capa 2: Fallback vía Google Sheets GViz CSV si el Webhook no devolvió IDs
        if (existingIdsInSheets.size === 0) {
            try {
                const spreadsheetId = '1eQSRvG7vWkIoW3AT5e6Ahi7ndWF6P4OG_Alxo2Go0lU';
                const gvizUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=Recolecciones&t=${Date.now()}`;
                const resGviz = await fetch(gvizUrl);
                if (resGviz.ok) {
                    const csvText = await resGviz.text();
                    if (csvText && !csvText.trim().startsWith('<!DOCTYPE') && !csvText.trim().startsWith('<html')) {
                        const rows = csvText.split(/\r?\n/);
                        for (let i = 1; i < rows.length; i++) {
                            const line = rows[i].trim();
                            if (!line) continue;
                            let idVal = '';
                            if (line.startsWith('"')) {
                                const endQ = line.indexOf('"', 1);
                                if (endQ !== -1) idVal = line.substring(1, endQ);
                            } else {
                                idVal = line.split(',')[0];
                            }
                            idVal = idVal.replace(/^'/, '').trim();
                            if (idVal) existingIdsInSheets.add(idVal);
                        }
                        console.log(`✅ ${existingIdsInSheets.size} IDs únicos verificados en Google Sheets vía GViz.`);
                    }
                }
            } catch (eGviz) {
                console.warn("No se pudo verificar IDs en Sheets vía GViz CSV:", eGviz);
            }
        }

        // 5. Filtrar registros que REALMENTE faltan en Google Sheets
        let faltantes = [];
        if (existingIdsInSheets.size > 0) {
            faltantes = listaTotal.filter(item => {
                const id = String(item.id || item._docId || '').replace(/^'/, '').trim();
                if (!id) return false;
                return !existingIdsInSheets.has(id);
            });
        } else {
            // Si ambas capas fallaron (sin red), filtrar únicamente pendientes locales explícitos (excluyendo Tester)
            faltantes = localBackup.filter(item => {
                if (!item || esConductorTester(item.conductor)) return false;
                return item.sync_sheets === false || item.estado === 'Offline';
            });
            if (faltantes.length === 0) {
                alert("⚠️ No fue posible verificar la base de datos de Google Sheets en vivo.\n\nPor favor compruebe su conexión a Internet e intente de nuevo.");
                return;
            }
        }

        if (faltantes.length === 0) {
            alert(`✅ Todos los registros (${listaTotal.length} auditados) ya se encuentran registrados en Google Sheets.\n\nPara evitar generar filas duplicadas, no es necesario re-sincronizar.`);
            return;
        } else {
            const confirmar = confirm(`Se detectaron ${faltantes.length} registro(s) pendientes de ingresar a Google Sheets (de ${listaTotal.length} auditados).\n\n¿Desea enviarlos a Google Sheets ahora?`);
            if (!confirmar) return;
        }

        if (btn) btn.innerHTML = `⏳ Sincronizando (0/${faltantes.length})...`;

        let enviados = 0;
        for (let i = 0; i < faltantes.length; i++) {
            const item = faltantes[i];
            if (!navigator.onLine) {
                alert("⚠️ Se perdió la conexión a Internet durante la sincronización.");
                break;
            }
            try {
                const ok = await enviarAGoogleSheets(item);
                if (ok) {
                    item.sync_sheets = true;
                    item.sync_sheets_at = Date.now();
                    enviados++;
                }
                if (btn) btn.innerHTML = `⏳ Sincronizando (${enviados}/${faltantes.length})...`;
                await new Promise(r => setTimeout(r, 250));
            } catch(e) {
                console.warn("Error re-sincronizando ítem:", item.id, e);
            }
        }

        try {
            localStorage.setItem('recolecciones_backup', JSON.stringify(localBackup));
        } catch(e) {}

        alert(`✅ Se sincronizaron exitosamente ${enviados} registro(s) con Google Sheets.`);

        // Si la pantalla de Cierre Diario está visible, refrescar cierre
        const fechaCierre = document.getElementById('cierre-fecha');
        if (fechaCierre && fechaCierre.value && typeof generarCierreDiarioAdmin === 'function') {
            generarCierreDiarioAdmin();
        }

    } catch (err) {
        console.error("Error en resincronización general:", err);
        alert(`Ocurrió un error al sincronizar: ${err.message}`);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalText || '🔄 Re-sincronizar Sheets';
        }
    }
}
window.resincronizarTodoAGoogleSheets = resincronizarTodoAGoogleSheets;

async function liquidarPreciosVaciosSheetsAdmin() {
    if (!GOOGLE_SHEETS_WEBHOOK_URL) {
        alert("⚠️ No está configurada la URL de Google Sheets.");
        return;
    }

    const confirmar = confirm(
        "💰 LIQUIDAR PRECIOS VACÍOS EN GOOGLE SHEETS\n\n" +
        "¿Deseas liquidar automáticamente las recolecciones con precio pendiente usando la hoja Tarifas y las homologaciones aprobadas?\n\n" +
        "🛡️ Seguridad garantizada:\n" +
        "• Se creará primero una pestaña de respaldo en Google Sheets.\n" +
        "• Los registros que ya tienen precio NO se tocarán.\n" +
        "• Se calculará automáticamente Valor = Kg × Precio."
    );
    if (!confirmar) return;

    const btn = document.getElementById('btn-admin-liquidar-sheets');
    const originalText = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '⏳ Liquidando precios en Sheets...';
    }

    try {
        const url = `${GOOGLE_SHEETS_WEBHOOK_URL}?action=liquidarRecolecciones&t=${Date.now()}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data.result === 'error') throw new Error(data.error || 'Error desconocido en Apps Script');

        const totalLiq = data.totalLiquidadas || 0;
        const valCOP = data.valorTotalCOP ? (`$${Number(data.valorTotalCOP).toLocaleString('es-CO')} COP`) : 'Calculado en hoja';
        const pend = data.totalPendientesSinTarifa || 0;
        const bak = data.backupSheetName ? `\n• Pestaña de respaldo: ${data.backupSheetName}` : '';

        alert(
            `✅ Liquidación completada con éxito en Google Sheets:\n\n` +
            `• Registros liquidados: ${totalLiq}\n` +
            `• Valor total liquidado: ${valCOP}\n` +
            `• Pendientes por definir tarifa (Grupo B): ${pend}` +
            bak
        );
    } catch (err) {
        console.error("Error liquidando precios en Sheets:", err);
        alert(`⚠️ No se pudo completar la liquidación automática: ${err.message}`);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalText || '💰 Liquidar Precios Vacíos';
        }
    }
}
window.liquidarPreciosVaciosSheetsAdmin = liquidarPreciosVaciosSheetsAdmin;


// === SISTEMA DE RUTAS Y PROVEEDORES DINÁMICOS ===
const DEFAULT_RUTAS_DATA = {
    "RUTA 1: Santa Elena / Cavasa": [
        "Bodega Santa Elena",
        "Alejandro Garay",
        "Sevillana",
        "Sevillana Santa Elena",
        "Barbara Gomez",
        "Los Lagos",
        "Belalcazar",
        "Caribe",
        "Migan Capital",
        "Freddy Hernandez",
        "Edinson Aguirre",
        "La Reserva"
    ],
    "RUTA 2: Cali (Norte / Centro / Sur / Oriente)": [
        "Supertienda Cañaveral",
        "Comercializadora R y E",
        "Carnes Maiale",
        "Districarnes LG",
        "Super Carnes Los Andes",
        "La Cosecha de Mi Tierra",
        "Baratón Carnes Berlín",
        "El Rebajón",
        "Ciudad del Campo",
        "Sevillana",
        "Sevillana República de Israel",
        "Jaime Zuluaga",
        "Milton Muñoz",
        "Ciudadela del Río",
        "La Gran Colombia",
        "Carnicos La Fama"
    ],
    "RUTA 3: Puerto Tejada / Villarica / Jamundí / Pance": [
        "Caribe",
        "Supertienda Cañaveral"
    ],
    "RUTA 4: Buga / Roldanillo / Zarzal / Tuluá": [
        "Caribe",
        "Supertienda Cañaveral",
        "Angelo Paredes Proteincol",
        "Supertienda Cañaveral - Frigorivalle",
        "Frigorivalle",
        "Jhonatan Martinez",
        "Yimi Sanclemente",
        "Alberto Millan",
        "Hernando Hidalgo"
    ],
    "RUTA 5: Palmira / Villagorgona / Carmelo": [
        "Supertienda Cañaveral",
        "Jhonatan Martinez",
        "Migan Capital",
        "Mercamio",
        "Nutrialimentos Valdez (Villagorgona)",
        "Yénifer Díaz (Villagorgona)",
        "Jorge Adrián Rodas (Villagorgona)",
        "Ricardo Gil",
        "Central Henry Martinez",
        "Carlos Rebolledo",
        "Orlando Giraldo",
        "Carnicería Fabián López (Águila Roja)",
        "Jose Alex Pareja"
    ],
    "RUTA 6: Oriente/Sur": [
        "Mercaunion",
        "Supertienda Cañaveral",
        "Sevillana",
        "Migan Capital",
        "Orlando Martinez",
        "Distribuidora de Carnes Millan",
        "La Esperanza"
    ],
    "RUTA 7: Yumbo/Belalcazar": [
        "Belalcazar"
    ],
    "PLANTA SAN JOAQUIN": [
        "Heber Gamboa",
        "Milson Gonsalez",
        "Miriam Cuaran",
        "Carlos Caicedo",
        "Freddy Fernandez",
        "Carlos Martinez",
        "Crhistian Cedeño",
        "Gildardo Tejada",
        "Miguel Angel Otero",
        "Maria Elsi Alegria",
        "Wilmer Bustamante",
        "Jairo Mosquera",
        "Martin Perez",
        "Oscar Lara",
        "Julian Luna",
        "Diego Buitrago",
        "Freddy Hernandez",
        "Barbara Gomez",
        "Hernando Hidalgo",
        "Graxpro",
        "Augusto Muñoz",
        "Fabian Lopez"
    ]
};

const TODOS_LOS_PROVEEDORES = [
    "Agropecuaria R. Carnes Maiale",
    "Alberto Millán",
    "Alejandro Garay",
    "Angelo Paredes",
    "Arcesio Giraldo",
    "Augusto Muñoz",
    "Autoservicio Surtimercar",
    "Baratón Carnes Berlín",
    "Belalcázar",
    "Belalcázar Bolívar",
    "Belalcázar Carnes y Derivados Occidente",
    "Belalcázar Galería",
    "Belalcázar Guabinas",
    "Belalcázar Guacanday",
    "Belalcázar Principal",
    "Belalcázar Rozo",
    "Belalcázar Uribe",
    "Belomo",
    "Bárbara Gómez",
    "Caribe",
    "Caribe Buga",
    "Caribe Carnes y Derivados de Occ.",
    "Carlos Caicedo",
    "Carlos Rebolledo",
    "Carnes Hernancho",
    "Carnes Maiale",
    "Carnicería Fabián López (Águila Roja)",
    "Cavasa",
    "Central Henry Martínez",
    "Ciudad del Campo",
    "Ciudadela del Río",
    "Comercializadora R Y E",
    "Crhistian Cedeño",
    "Cárnicos La Fama",
    "Diego Buitrago",
    "Distribuidora de Carnes Millán",
    "Districarnes LG",
    "Edinson Aguirre",
    "El Rebajón",
    "Estiven Rivera",
    "Fabián López",
    "Fabián Rodas",
    "Fernando Lenis",
    "Fredy Fernández",
    "Frigocarnes del Valle SAS",
    "Frigorivalle",
    "General",
    "Graxpro",
    "Guacarí Sevillana",
    "Heber Gamboa",
    "Henry Martínez",
    "Hernando Hidalgo",
    "Jaime Zuluaga",
    "Jhon Fredy Pineda",
    "Jhon Jairo Barela",
    "Jhon Valdez",
    "Jhonatan Martínez",
    "Jorge Adrián Rodas (Villagorgona)",
    "José Alexander Pareja",
    "La Cosecha de Mi Tierra",
    "La Esperanza",
    "La Montaña",
    "La Reserva",
    "Leña Euler",
    "Los Lagos",
    "Mercamio",
    "Mercaunión",
    "Migan Capital",
    "Miguel Ángel Otero",
    "Milson González",
    "Milton Muñoz",
    "Miriam Cuarán",
    "Nutrialimentos Cárnicos SAS",
    "Nutrialimentos Valdez (Villagorgona)",
    "Olímpica",
    "Olímpica / Cañaveral",
    "Olímpica Guadalupe",
    "Olímpica Los Lagos",
    "Orlando Castañeda",
    "Orlando Giraldo",
    "Orlando Martínez",
    "Ricardo Gil",
    "Santa Elena",
    "Sevillana",
    "Sevillana Carnes y Derivados de Occ.",
    "Sevillana Frigorivalle",
    "Sevillana Israel Plaza",
    "Sevillana Lourdes",
    "Sevillana Palmira",
    "Sevillana Pasoancho",
    "Sevillana República de Israel",
    "Sevillana Santa Elena",
    "Super Carnes La Paz",
    "Super Carnes Los Andes",
    "Super Carnes Punto Rojo",
    "Supertienda Cañaveral",
    "Supertienda Cañaveral - Frigorivalle",
    "Yimi Sanclemente",
    "Yénifer Díaz (Villagorgona)",
];

// Catálogo Maestro Desacoplado de Proveedores (Totalmente independiente de Puntos_Rutas)
const CATALOGO_MAESTRO_PROVEEDORES = new Set(TODOS_LOS_PROVEEDORES);

// Restaurar proveedores persistidos en caché local
try {
    const cachedProvs = localStorage.getItem('proteinagro_catalogo_proveedores');
    if (cachedProvs) {
        const parsedP = JSON.parse(cachedProvs);
        if (Array.isArray(parsedP)) {
            parsedP.forEach(p => {
                if (p) CATALOGO_MAESTRO_PROVEEDORES.add(homologarNombreProveedor(p));
            });
        }
    }
} catch (e) {}

function actualizarCatalogoMaestroProveedores(listaNuevos) {
    if (!Array.isArray(listaNuevos) || listaNuevos.length === 0) return false;
    let huboCambios = false;
    listaNuevos.forEach(p => {
        if (!p) return;
        const pNorm = homologarNombreProveedor(p);
        if (pNorm && pNorm !== 'PROVEEDOR GENERAL' && !CATALOGO_MAESTRO_PROVEEDORES.has(pNorm)) {
            CATALOGO_MAESTRO_PROVEEDORES.add(pNorm);
            huboCambios = true;
        }
    });
    if (huboCambios) {
        try {
            localStorage.setItem('proteinagro_catalogo_proveedores', JSON.stringify(Array.from(CATALOGO_MAESTRO_PROVEEDORES)));
        } catch (e) {}
        const rutaActual = document.getElementById('ruta')?.value || '';
        populardropdownProveedoresPorRuta(rutaActual);
    }
    return huboCambios;
}


let savedRutasConfig = null;
try {
    const rawRutas = localStorage.getItem('proteinagro_rutas_config');
    if (rawRutas) {
        const parsed = JSON.parse(rawRutas);
        if (parsed && typeof parsed === 'object' && !parsed.productos && Object.keys(parsed).length > 0) {
            savedRutasConfig = parsed;
        } else {
            localStorage.removeItem('proteinagro_rutas_config');
        }
    }
} catch (e) {
    localStorage.removeItem('proteinagro_rutas_config');
}
let rutasConfig = savedRutasConfig || DEFAULT_RUTAS_DATA;

function initRutasYProveedores() {
    const rutaSelect = document.getElementById('ruta');
    const sucursalSelect = document.getElementById('sucursal');
    const proveedorSelect = document.getElementById('proveedor');
    const customRutaGroup = document.getElementById('custom-ruta-group');
    const customProveedorGroup = document.getElementById('custom-proveedor-group');
    const customSucursalGroup = document.getElementById('custom-sucursal-group');
    const autofillBadge = document.getElementById('autofill-badge');

    if (!rutaSelect || !proveedorSelect || !sucursalSelect) return;

    // Solo poblar selector si no fue poblado dinámicamente
    if (rutaSelect.options.length <= 1) {
        rutaSelect.innerHTML = '<option value="" disabled selected>Seleccione la ruta</option>';
        Object.keys(rutasConfig).forEach(rutaKey => {
            const opt = document.createElement('option');
            opt.value = rutaKey;
            opt.textContent = rutaKey;
            rutaSelect.appendChild(opt);
        });

        // Opción para nueva ruta
        const optOtraRuta = document.createElement('option');
        optOtraRuta.value = 'OTRA';
        optOtraRuta.textContent = '➕ Otra / Nueva Ruta...';
        rutaSelect.appendChild(optOtraRuta);
    }

    if (rutaSelect.dataset.listenersAttached) return;
    rutaSelect.dataset.listenersAttached = 'true';

    // Inicializar proveedores y puntos bloqueados hasta seleccionar una ruta
    const initialRuta = rutaSelect.value || '';
    populardropdownProveedoresPorRuta(initialRuta, false);

    // Event listener al cambiar la Ruta
    rutaSelect.addEventListener('change', () => {
        const selectedRuta = rutaSelect.value;

        // Reset custom fields y badges
        customRutaGroup.style.display = 'none';
        customProveedorGroup.style.display = 'none';
        if (customSucursalGroup) customSucursalGroup.style.display = 'none';
        if (autofillBadge) autofillBadge.style.display = 'none';

        document.getElementById('custom-ruta').required = false;
        document.getElementById('custom-proveedor').required = false;
        if (document.getElementById('custom-sucursal')) document.getElementById('custom-sucursal').required = false;

        // Poblar únicamente proveedores correspondientes a la ruta seleccionada (sin heredar proveedor de ruta previa)
        populardropdownProveedoresPorRuta(selectedRuta, false);

        // Resetear el selector de sucursal para que espere al proveedor
        resetearDropdownSucursal("Primero seleccione un proveedor");

        if (selectedRuta === 'OTRA') {
            customRutaGroup.style.display = 'block';
            document.getElementById('custom-ruta').required = true;
        }
        renderizarCronogramaRuta(selectedRuta);
        actualizarVisibilidadFacturaCaribe();
    });

    // Event listener al cambiar Punto / Sucursal
    sucursalSelect.addEventListener('change', () => {
        sucursalSelect.classList.remove('input-error');
        const errorMsg = document.getElementById('sucursal-error');
        if (errorMsg) errorMsg.style.display = 'none';

        const selectedPunto = sucursalSelect.value;
        const customSucInput = document.getElementById('custom-sucursal');
        if (customSucursalGroup) customSucursalGroup.style.display = 'none';
        if (customSucInput) {
            customSucInput.required = false;
            customSucInput.classList.remove('input-error');
        }

        if (selectedPunto === 'OTRA_SUCURSAL') {
            if (customSucursalGroup) customSucursalGroup.style.display = 'block';
            if (customSucInput) {
                customSucInput.required = true;
                customSucInput.focus();
            }
            if (autofillBadge) autofillBadge.style.display = 'none';
        } else {
            // BLINDAJE CRÍTICO (v1.9.5): Si el usuario ya eligió un proveedor válido en el formulario
            // (flujo estándar: Ruta -> Proveedor -> Sucursal), NUNCA sobreescribir el proveedor.
            // Puntos compartidos como Cavasa, Santa Elena, Planta, etc. albergan múltiples proveedores
            // legítimos y sobreescribir el proveedor falsea y corrompe los registros contables.
            const provActual = (proveedorSelect.value || '').trim();
            const tieneProvValido = provActual !== '' && provActual !== 'TODOS' && provActual !== 'OTRO';

            if (!tieneProvValido && PUNTO_TO_PROVEEDOR_MAP[selectedPunto]) {
                const targetProv = PUNTO_TO_PROVEEDOR_MAP[selectedPunto];
                let found = false;
                for (let i = 0; i < proveedorSelect.options.length; i++) {
                    if (proveedorSelect.options[i].value === targetProv) {
                        proveedorSelect.selectedIndex = i;
                        found = true;
                        break;
                    }
                }
                if (!found && targetProv) {
                    const opt = document.createElement('option');
                    opt.value = targetProv;
                    opt.textContent = targetProv;
                    proveedorSelect.appendChild(opt);
                    proveedorSelect.value = targetProv;
                    found = true;
                }
                if (found && autofillBadge) {
                    autofillBadge.style.display = 'inline-block';
                }
            } else {
                if (autofillBadge) autofillBadge.style.display = 'none';
            }
        }
        actualizarVisibilidadFacturaCaribe();
        actualizarCatalogoProductosSegunSeleccion();
        capturarGpsEnSegundoPlano(true);
    });

    document.getElementById('custom-sucursal')?.addEventListener('input', () => {
        document.getElementById('custom-sucursal')?.classList.remove('input-error');
        const customErrorMsg = document.getElementById('custom-sucursal-error');
        if (customErrorMsg) customErrorMsg.style.display = 'none';
    });

    document.getElementById('custom-proveedor')?.addEventListener('input', () => {
        actualizarVisibilidadFacturaCaribe();
    });

    // Event listener al cambiar Proveedor manualmente
    proveedorSelect.addEventListener('change', () => {
        const selectedProv = proveedorSelect.value;
        if (autofillBadge) autofillBadge.style.display = 'none';

        if (selectedProv === 'TODOS') {
            const currentRuta = rutaSelect.value || '';
            populardropdownProveedoresPorRuta(currentRuta, true);
            resetearDropdownSucursal("Seleccione un proveedor de la lista");
            actualizarVisibilidadFacturaCaribe();
            MOSTRAR_TODOS_LOS_PRODUCTOS = false;
            actualizarCatalogoProductosSegunSeleccion();
            return;
        }

        if (selectedProv === 'OTRO') {
            customProveedorGroup.style.display = 'block';
            document.getElementById('custom-proveedor').required = true;
            sucursalSelect.disabled = false;
            sucursalSelect.innerHTML = '<option value="OTRA_SUCURSAL" selected>➕ Otro Punto / Sucursal...</option>';
            if (customSucursalGroup) customSucursalGroup.style.display = 'block';
            const customSucInput = document.getElementById('custom-sucursal');
            if (customSucInput) {
                customSucInput.required = true;
                customSucInput.focus();
            }
        } else {
            customProveedorGroup.style.display = 'none';
            document.getElementById('custom-proveedor').required = false;
            populardropdownSucursales(selectedProv);
        }
        actualizarVisibilidadFacturaCaribe();
        MOSTRAR_TODOS_LOS_PRODUCTOS = false;
        actualizarCatalogoProductosSegunSeleccion();
    });

    // Cargar banner con itinerario recomendado según día de la semana
    actualizarItinerarioDelDia();

    // Sincronizar dinámicamente en segundo plano
    sincronizarRutasDesdeSheets();
}

// Matriz consolidada de Puntos_Rutas pre-cargada con los 126 puntos oficiales de Google Sheets (0ms de latencia, 100% offline-ready, Rutas 1 a 7 y Planta San Joaquín)
const CATALOGO_PUNTOS_RUTAS_DEFAULT = [{"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Bodega Santa Elena", "punto": "Santa Elena", "direccion": "Santa Elena", "telefono": "", "horario": "", "frecuencia": "Lunes a Sábado", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Alejandro Garay", "punto": "Santa Elena", "direccion": "Santa Elena", "telefono": "", "horario": "", "frecuencia": "Lunes a Sábado", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Sevillana", "punto": "Sevillana Santa Elena", "direccion": "Santa Elena", "telefono": "", "horario": "", "frecuencia": "Lunes / Viernes", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Sevillana Santa Elena", "punto": "Sevillana Santa Elena", "direccion": "Santa Elena", "telefono": "", "horario": "", "frecuencia": "Lunes / Viernes", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Barbara Gomez", "punto": "Cavasa", "direccion": "Barbara Gomez", "telefono": "", "horario": "", "frecuencia": "Lunes a Sábado", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Los Lagos", "punto": "Cavasa", "direccion": "Los Lagos", "telefono": "", "horario": "", "frecuencia": "Lunes a Sábado", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Belalcazar", "punto": "Cavasa", "direccion": "Cavasa", "telefono": "", "horario": "", "frecuencia": "Lunes a Sábado", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Caribe", "punto": "Cavasa", "direccion": "Caribe", "telefono": "", "horario": "", "frecuencia": "Lunes a Sábado", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Sevillana", "punto": "Cavasa", "direccion": "Sevillana", "telefono": "", "horario": "", "frecuencia": "Lunes a Sábado", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Migan Capital", "punto": "Cavasa", "direccion": "Migan Capital", "telefono": "", "horario": "", "frecuencia": "Lunes a Sábado", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Freddy Hernandez", "punto": "Cavasa", "direccion": "Freddy Hernandez", "telefono": "", "horario": "", "frecuencia": "Lunes a Sábado", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "Edinson Aguirre", "punto": "Cavasa", "direccion": "Edinson Aguirre", "telefono": "", "horario": "", "frecuencia": "Lunes a Sábado", "estado": "Activo"}, {"ruta": "Ruta 1: Santa Elena / Cavasa", "proveedor": "La Reserva", "punto": "Cavasa", "direccion": "La Reserva", "telefono": "", "horario": "", "frecuencia": "Lunes a Sábado", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Punto 14", "direccion": "Cra. 5 #14-37", "telefono": "3244935167", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Centenario", "direccion": "Av. 4 Norte #46-64", "telefono": "3102022829", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Migan Capital", "punto": "La Montaña Av. 6A", "direccion": "Av. 6A N #30N-47", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Prados del Norte", "direccion": "Av.2B Norte #34N-19", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Carnes Maiale", "punto": "Carnes Maiale", "direccion": "Cra.1G #69-02 Esquina", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Districarnes LG", "punto": "Districarnes LG", "direccion": "Cra.4C #65B-18", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Álamos", "direccion": "Calle75C N #2 Bis-100", "telefono": "3243192838", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Los Pinos", "direccion": "Calle70 #7M Bis-64", "telefono": "3243192839", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral La Primera", "direccion": "Cra.1A #44-50", "telefono": "3184277811", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Migan Capital", "punto": "La Montaña Torres", "direccion": "Cra.1 #56-20", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Super Carnes Los Andes", "punto": "Super Carnes Los Andes", "direccion": "Cra.1D #52-05", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "La Cosecha de Mi Tierra", "punto": "La Cosecha de Mi Tierra", "direccion": "Cra.15 Calle54 Esquina", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Comercializadora R Y E", "punto": "Carnes RYE", "direccion": "Cra.17F #33A-45", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Baratón Carnes Berlín", "punto": "Baratón Carnes Berlín", "direccion": "Calle44 #19-65", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "El Rebajón", "punto": "El Rebajón", "direccion": "Calle 44", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Migan Capital", "punto": "La Montaña Calima", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Ciudad del Campo", "punto": "Ciudad del Campo Granahorrar", "direccion": "Ciudad del Campo", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Ciudad del Campo", "punto": "Ciudad del Campo Punto Rojo", "direccion": "Ciudad del Campo", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali (Norte / Centro / Juanchito)", "proveedor": "Ciudad del Campo", "punto": "Ciudad del Campo Surtimercar", "direccion": "Ciudad del Campo", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Sevillana", "punto": "Sevillana Lourdes", "direccion": "Transv. 29D #29-50", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Migan Capital", "punto": "La Montaña Guadalupe", "direccion": "Guadalupe", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Migan Capital", "punto": "La Montaña Cosmocentro", "direccion": "Cosmocentro", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Migan Capital", "punto": "La Montaña Cristales", "direccion": "Cristales", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Villanueva", "direccion": "Calle 13 #75A-185", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Cootraemcali", "direccion": "Cra.70 #13B-18", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Sevillana República de Israel", "punto": "Sevillana República de Israel", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Jaime Zuluaga", "punto": "Jaime Zuluaga", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Milton Muñoz", "punto": "Milton Muñoz", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Migan Capital", "punto": "La Montaña Decepaz", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Ciudadela del Río", "punto": "Ciudadela del Río", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Migan Capital", "punto": "La Montaña Morichal", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "La gran colombia", "punto": "La gran colombia", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Carnicos La Fama", "punto": "Carnicos La Fama", "direccion": "Juanchito", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Ciudad del Campo", "punto": "Ciudad del Campo Granahorrar", "direccion": "Ciudad del Campo", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Ciudad del Campo", "punto": "Ciudad del Campo Punto Rojo", "direccion": "Ciudad del Campo", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 2: Cali Sur / Oriente/ Juanchito)", "proveedor": "Ciudad del Campo", "punto": "Ciudad del Campo Surtimercar", "direccion": "Ciudad del Campo", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 3: Puerto Tejada / Villarica / Jamundí / Pance", "proveedor": "Caribe", "punto": "Puerto Tejada Punto 2", "direccion": "Cl. 16 #20-60", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 3: Puerto Tejada / Villarica / Jamundí / Pance", "proveedor": "Caribe", "punto": "Villa Rica Caribe", "direccion": "Cra. 3 #2-60", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 3: Puerto Tejada / Villarica / Jamundí / Pance", "proveedor": "Caribe", "punto": "Puerto Tejada Centro", "direccion": "Cra.19 #17-45", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 3: Puerto Tejada / Villarica / Jamundí / Pance", "proveedor": "Caribe", "punto": "Jamundí Terranova", "direccion": "Cra. 51 Sur #16C-04", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 3: Puerto Tejada / Villarica / Jamundí / Pance", "proveedor": "Caribe", "punto": "Jamundí Farallones", "direccion": "Cl. 12 Sur #10A-77", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 3: Puerto Tejada / Villarica / Jamundí / Pance", "proveedor": "Caribe", "punto": "Jamundí Surtimayorista", "direccion": "Cra. 10 #11-66", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 3: Puerto Tejada / Villarica / Jamundí / Pance", "proveedor": "Caribe", "punto": "Jamundí Rosario", "direccion": "Cra. 11 #3-93", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 3: Puerto Tejada / Villarica / Jamundí / Pance", "proveedor": "Caribe", "punto": "Jamundí Principal", "direccion": "Cra. 7 #10-48", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 3: Puerto Tejada / Villarica / Jamundí / Pance", "proveedor": "Caribe", "punto": "Jamundí Centro", "direccion": "Cl. 11 #9-58", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 3: Puerto Tejada / Villarica / Jamundí / Pance", "proveedor": "Caribe", "punto": "Jamundí Panamericana", "direccion": "Cra. 3D #11-145", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 3: Puerto Tejada / Villarica / Jamundí / Pance", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Pance", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Miercoles", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Supertienda Cañaveral - Frigorivalle", "punto": "Cañaveral Matadero", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Frigorivalle", "punto": "Frigorivalle Matadero", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Jhonatan Martinez", "punto": "Frigorifico Buga", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Yimi Sanclemente", "punto": "Frigorifico Buga", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Tuluá", "direccion": "Tuluá", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Buga Albergue", "direccion": "Albergue", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Buga Merino", "direccion": "Merino", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Zarzal", "direccion": "Zarzal", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Roldanillo", "direccion": "Roldanillo", "telefono": "", "horario": "", "frecuencia": "Martes", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Sevillana", "punto": "Sevillana Guacarí", "direccion": "Guacarí", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Caribe", "punto": "Caribe Buga", "direccion": "Buga", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Alberto Millan", "punto": "Alberto Millán", "direccion": "Buga", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 4: Buga / Roldanillo / Zarzal / Tuluá", "proveedor": "Hernando Hidalgo", "punto": "Hernando Hidalgo", "direccion": "Buga", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Mercamio", "punto": "Mercamio Palmira", "direccion": "Palmira", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Palmitex (Palmira)", "direccion": "Palmira", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Palmicentro (Palmira)", "direccion": "Palmira", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Sevillana", "punto": "Sevillana Palmira / Villagorgona", "direccion": "Palmira / Villagorgona", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Migan Capital", "punto": "La Montaña Palmira", "direccion": "Palmira", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Villagorgona 1", "direccion": "Villagorgona", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Villagorgona 2", "direccion": "Villagorgona", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Nutrialimentos Valdez (Villagorgona)", "punto": "Nutrialimentos Valdez (Villagorgona)", "direccion": "Villagorgona", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Yénifer Díaz (Villagorgona)", "punto": "Yénifer Díaz (Villagorgona)", "direccion": "Villagorgona", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Jorge Adrián Rodas (Villagorgona)", "punto": "Jorge Adrián Rodas (Villagorgona)", "direccion": "Villagorgona", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Ricardo Gil", "punto": "Ricardo Gil", "direccion": "Villagorgona", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Central Henry Martinez", "punto": "Central Henry Martinez", "direccion": "Villagorgona", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Carlos Rebolledo", "punto": "Carlos Rebolledo", "direccion": "Villagorgona", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Orlando Giraldo", "punto": "Orlando Giraldo", "direccion": "Villagorgona", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Carnicería Fabián López (Águila Roja)", "punto": "Carnicería Fabián López (Águila Roja)", "direccion": "Águila Roja", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 5: Palmira / Villagorgona / Carmelo", "proveedor": "Jose Alex Pareja", "punto": "Carniceria Jap Carmelo", "direccion": "Carmelo", "telefono": "", "horario": "", "frecuencia": "Viernes", "estado": "Activo"}, {"ruta": "Ruta 6: Oriente/Sur", "proveedor": "Mercaunion", "punto": "Mercaunion", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 6: Oriente/Sur", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Ingenio", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 6: Oriente/Sur", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Limonar", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 6: Oriente/Sur", "proveedor": "Supertienda Cañaveral", "punto": "Cañaveral Pasoancho", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 6: Oriente/Sur", "proveedor": "Sevillana", "punto": "Sevillana Pasoancho", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 6: Oriente/Sur", "proveedor": "Migan Capital", "punto": "La Montaña Pasoancho", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Miércoles", "estado": "Activo"}, {"ruta": "Ruta 6: Oriente/Sur", "proveedor": "Orlando Martinez", "punto": "Orlando Martinez", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Miércoles / Sábado", "estado": "Activo"}, {"ruta": "Ruta 6: Oriente/Sur", "proveedor": "Distribuidora de Carnes Millan", "punto": "Distribuidora de Carnes Millan", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Miércoles / Sábado", "estado": "Activo"}, {"ruta": "Ruta 6: Oriente/Sur", "proveedor": "La Esperanza", "punto": "La Esperanza", "direccion": "", "telefono": "", "horario": "", "frecuencia": "Sábado", "estado": "Activo"}, {"ruta": "Ruta 7: Yumbo/Belalcazar", "proveedor": "Belalcazar", "punto": "B1-Principal (Carrera 5 # 5-48)", "direccion": "Carrera 5 # 5-48", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 7: Yumbo/Belalcazar", "proveedor": "Belalcazar", "punto": "B2- Galeria (Calle 9 # 2-26)", "direccion": "Calle 9 # 2-26", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 7: Yumbo/Belalcazar", "proveedor": "Belalcazar", "punto": "B3- Planta Belomo (Carrera 4 # 14-66)", "direccion": "Carrera 4 # 14-66", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 7: Yumbo/Belalcazar", "proveedor": "Belalcazar", "punto": "B5- Guacanda (Transversal 6 # 13-194)", "direccion": "Transversal 6 # 13-194", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 7: Yumbo/Belalcazar", "proveedor": "Belalcazar", "punto": "B6- Rozo (Calle 10 N # 14 A 211 Rozo- Palmira)", "direccion": "Calle 10 N # 14 A 211 Rozo- Palmira", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 7: Yumbo/Belalcazar", "proveedor": "Belalcazar", "punto": "B8- Bolivar (Carrera 3 # 13-44)", "direccion": "Carrera 3 # 13-44", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 7: Yumbo/Belalcazar", "proveedor": "Belalcazar", "punto": "B9- Uribe (Carrera 12 # 11-03)", "direccion": "Carrera 12 # 11-03", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Ruta 7: Yumbo/Belalcazar", "proveedor": "Belalcazar", "punto": "B11- Guabinas (Calle 8 #19 B 55)", "direccion": "Calle 8 #19 B 55", "telefono": "", "horario": "", "frecuencia": "Jueves", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Heber Gamboa", "punto": "Heber Gamboa", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Milson Gonsalez", "punto": "Milson Gonsalez", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Miriam Cuaran", "punto": "Miriam Cuaran", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Carlos Caicedo", "punto": "Carlos Caicedo", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Freddy Fernandez", "punto": "Freddy Fernandez", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Carlos Martinez", "punto": "Carlos Martinez", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Crhistian Cedeño", "punto": "Crhistian Cedeño", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Gildardo Tejada", "punto": "Gildardo Tejada", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Miguel Angel Otero", "punto": "Miguel Angel Otero", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Maria Elsi Alegria", "punto": "Maria Elsi Alegria", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Wilmer Bustamante", "punto": "Wilmer Bustamante", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Jairo Mosquera", "punto": "Jairo Mosquera", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Martin Perez", "punto": "Martin Perez", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Oscar Lara", "punto": "Oscar Lara", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Julian Luna", "punto": "Julian Luna", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Diego Buitrago", "punto": "Diego Buitrago", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Freddy Hernandez", "punto": "Freddy Hernandez", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Barbara Gomez", "punto": "Barbara Gomez", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Hernando Hidalgo", "punto": "Hernando Hidalgo", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Graxpro", "punto": "Graxpro", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Augusto Muñoz", "punto": "Augusto Muñoz", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}, {"ruta": "Planta San Joaquin", "proveedor": "Fabian Lopez", "punto": "Fabian Lopez", "direccion": "Planta San Joaquin", "telefono": "", "horario": "", "frecuencia": "Lunes / Martes / Miércoles / Jueves / Viernes / Sábado", "estado": "Activo"}];
let MATRIZ_PUNTOS_RUTAS = CATALOGO_PUNTOS_RUTAS_DEFAULT.slice();

// Mapa Punto → Proveedor (se llena dinámicamente desde Google Sheets via procesarPuntosRutasDinamicos)
const PUNTO_TO_PROVEEDOR_MAP = {};

// Mapa Punto → Lista de Proveedores (soporte multi-proveedor para Cavasa, Santa Elena, Planta, etc.)
const PUNTO_TO_PROVEEDORES_SET = {};

// Puntos por Ruta (se llena dinámicamente desde Google Sheets via procesarPuntosRutasDinamicos)
const PUNTOS_POR_RUTA = {};

// Proveedores por Ruta (se llena dinámicamente desde Google Sheets via procesarPuntosRutasDinamicos)
const PROVEEDORES_POR_RUTA = {};

function resetearDropdownSucursal(mensaje = "Primero seleccione un proveedor") {
    const sucursalSelect = document.getElementById('sucursal');
    if (!sucursalSelect) return;
    sucursalSelect.disabled = true;
    sucursalSelect.innerHTML = `<option value="" disabled selected>${mensaje}</option>`;
    sucursalSelect.classList.remove('input-error');
    const errorMsg = document.getElementById('sucursal-error');
    if (errorMsg) errorMsg.style.display = 'none';
}

function resetearDropdownProveedor(mensaje = "Primero seleccione una ruta") {
    const proveedorSelect = document.getElementById('proveedor');
    if (proveedorSelect) {
        proveedorSelect.disabled = true;
        proveedorSelect.innerHTML = `<option value="" disabled selected>${mensaje}</option>`;
        proveedorSelect.classList.remove('input-error');
    }
    resetearDropdownSucursal("Primero seleccione un proveedor");
}

function getPuntosParaProveedor(rutaSeleccionada, proveedorSeleccionado, opciones = {}) {
    if (!proveedorSeleccionado || proveedorSeleccionado === 'TODOS' || proveedorSeleccionado === 'OTRO') {
        return [];
    }

    const estrictoPorRuta = Boolean(opciones && opciones.estrictoPorRuta && rutaSeleccionada && rutaSeleccionada !== 'OTRA');
    const cleanStr = str => (str || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const normRuta = cleanStr(rutaSeleccionada);
    const normProv = cleanStr(proveedorSeleccionado);
    const matchNum = rutaSeleccionada ? rutaSeleccionada.match(/RUTA\s*(\d+)/i) : null;
    const rutaNum = matchNum ? matchNum[1] : null;

    const rutaCoincideExacta = (itRutaStr) => {
        if (!normRuta || normRuta === 'otra') return true;
        return rutasCoinciden(itRutaStr, rutaSeleccionada);
    };

    const rutaCoincideHermana = (itRutaStr) => {
        if (estrictoPorRuta || !normRuta || normRuta === 'otra' || !rutaNum) return false;
        return !rutaCoincideExacta(itRutaStr) && getNumeroRuta(itRutaStr) === rutaNum;
    };

    // 1. Buscar en la matriz consolidada de Google Sheets
    if (Array.isArray(MATRIZ_PUNTOS_RUTAS) && MATRIZ_PUNTOS_RUTAS.length > 0) {
        const puntosSubRuta = [];
        const puntosHermana = [];

        // Pase 1: Coincidencia EXACTA del nombre del proveedor en la ruta seleccionada
        for (const it of MATRIZ_PUNTOS_RUTAS) {
            if (it.estado === 'Inactivo') continue;
            const itProv = cleanStr(it.proveedor);
            const itPunto = (it.punto || '').trim();
            if (!itPunto || itProv !== normProv) continue;

            if (rutaCoincideExacta(it.ruta)) {
                if (!puntosSubRuta.includes(itPunto)) puntosSubRuta.push(itPunto);
            } else if (rutaCoincideHermana(it.ruta)) {
                if (!puntosHermana.includes(itPunto)) puntosHermana.push(itPunto);
            }
        }

        // Pase 2: Coincidencia flexible (substring) si no hubo exacta en la ruta (respetando estrictoPorRuta)
        if (puntosSubRuta.length === 0 && puntosHermana.length === 0) {
            for (const it of MATRIZ_PUNTOS_RUTAS) {
                if (it.estado === 'Inactivo') continue;
                const itProv = cleanStr(it.proveedor);
                const itPunto = (it.punto || '').trim();
                if (!itPunto || !(itProv.includes(normProv) || normProv.includes(itProv))) continue;

                if (rutaCoincideExacta(it.ruta)) {
                    if (!puntosSubRuta.includes(itPunto)) puntosSubRuta.push(itPunto);
                } else if (rutaCoincideHermana(it.ruta)) {
                    if (!puntosHermana.includes(itPunto)) puntosHermana.push(itPunto);
                }
            }
        }

        if (puntosSubRuta.length > 0 || puntosHermana.length > 0) {
            puntosSubRuta.sort((a, b) => a.localeCompare(b));
            const extrasHermana = puntosHermana.filter(p => !puntosSubRuta.includes(p)).sort((a, b) => a.localeCompare(b));
            return [...puntosSubRuta, ...extrasHermana];
        }

        // En modo estricto por ruta NO caer al Pase 3 de otras rutas
        if (estrictoPorRuta) {
            return [];
        }

        // Pase 3 (solo modo abierto Admin sin ruta): Fallback si el proveedor está registrado en la matriz pero en otra ruta
        const puntosFallback = [];
        for (const it of MATRIZ_PUNTOS_RUTAS) {
            if (it.estado === 'Inactivo') continue;
            const itProv = cleanStr(it.proveedor);
            const itPunto = (it.punto || '').trim();
            if (!itPunto) continue;

            if (itProv === normProv || itProv.includes(normProv) || normProv.includes(itProv)) {
                if (!puntosFallback.includes(itPunto)) puntosFallback.push(itPunto);
            }
        }

        if (puntosFallback.length > 0) {
            return puntosFallback.sort((a, b) => a.localeCompare(b));
        }
    }

    if (estrictoPorRuta) {
        return [];
    }

    // 2. Fallback con mapas existentes (PUNTO_TO_PROVEEDOR_MAP y PUNTOS_POR_RUTA) solo cuando no es estricto por ruta
    const puntosBase = (rutaSeleccionada && rutaSeleccionada !== 'OTRA') ? getPuntosParaRuta(rutaSeleccionada) : Object.keys(PUNTO_TO_PROVEEDOR_MAP);
    const puntosMap = puntosBase.filter(punto => {
        const provs = (typeof PUNTO_TO_PROVEEDORES_SET !== 'undefined' && PUNTO_TO_PROVEEDORES_SET[punto]) ? PUNTO_TO_PROVEEDORES_SET[punto] : (PUNTO_TO_PROVEEDOR_MAP[punto] ? [PUNTO_TO_PROVEEDOR_MAP[punto]] : []);
        return provs.some(p => {
            const target = cleanStr(p || '');
            return target === normProv || target.includes(normProv) || normProv.includes(target);
        });
    });

    return puntosMap.sort((a, b) => a.localeCompare(b));
}

function validarCoherenciaRutaProveedorPunto(rutaName, proveedorName, sucursalName, esProveedorManual = false, esSucursalManual = false) {
    if (!rutaName || rutaName === 'OTRA') return { ok: true };
    if (!Array.isArray(MATRIZ_PUNTOS_RUTAS) || MATRIZ_PUNTOS_RUTAS.length === 0) return { ok: true };

    const norm = s => normalizarClaveTarifa(s || '');
    const normProv = norm(homologarNombreProveedor(proveedorName));
    const normSuc = norm(homologarNombrePunto(sucursalName));
    const activos = MATRIZ_PUNTOS_RUTAS.filter(it => it && it.estado !== 'Inactivo');

    const enEstaRuta = activos.filter(it => rutasCoinciden(it.ruta, rutaName));
    const provEnEstaRuta = enEstaRuta.filter(it => norm(it.proveedor) === normProv);
    const parEnEstaRuta = provEnEstaRuta.filter(it => norm(it.punto) === normSuc);

    if (!esProveedorManual && !esSucursalManual) {
        if (parEnEstaRuta.length > 0) return { ok: true };
        if (normSuc === 'sedeprincipalgeneral' && provEnEstaRuta.length > 0) return { ok: true };
    } else if (!esProveedorManual && esSucursalManual) {
        const sucEnOtrasRutas = activos.filter(it => !rutasCoinciden(it.ruta, rutaName) && norm(it.punto) === normSuc);
        if (provEnEstaRuta.length > 0 && sucEnOtrasRutas.length === 0) return { ok: true };
    } else {
        const provEnCatalogo = activos.filter(it => norm(it.proveedor) === normProv);
        const sucEnOtrasRutas = activos.filter(it => !rutasCoinciden(it.ruta, rutaName) && norm(it.punto) === normSuc);
        if ((provEnCatalogo.length === 0 && sucEnOtrasRutas.length === 0) || parEnEstaRuta.length > 0 || (provEnEstaRuta.length > 0 && esSucursalManual && sucEnOtrasRutas.length === 0)) {
            return { ok: true };
        }
    }

    const rutasCorrectas = [];
    activos.forEach(it => {
        if (rutasCoinciden(it.ruta, rutaName)) return;
        const matchProvExacto = normProv && norm(it.proveedor) === normProv;
        const matchSucExacto = normSuc && norm(it.punto) === normSuc;
        if ((matchProvExacto && matchSucExacto) || (provEnEstaRuta.length === 0 && matchProvExacto) || (provEnEstaRuta.length > 0 && matchSucExacto)) {
            const rLabel = String(it.ruta || '').trim();
            if (rLabel && !rutasCorrectas.includes(rLabel)) rutasCorrectas.push(rLabel);
        }
    });

    const detalleUbicacion = rutasCorrectas.length > 0
        ? `\n\n📍 Este registro pertenece a: ${rutasCorrectas.join(' / ')}`
        : '';
    return {
        ok: false,
        rutasCorrectas,
        mensaje: `⛔ PROVEEDOR / PUNTO NO PERTENECE A ESTA RUTA:\n\n"${proveedorName} (${sucursalName})" no está asignado a "${rutaName}".${detalleUbicacion}\n\nPor favor seleccione primero la ruta correcta antes de registrar.`
    };
}

function getPuntosParaRuta(rutaSeleccionada) {
    if (!rutaSeleccionada) return Object.keys(PUNTO_TO_PROVEEDOR_MAP);
    
    // 1. Coincidencia exacta
    if (PUNTOS_POR_RUTA[rutaSeleccionada] && PUNTOS_POR_RUTA[rutaSeleccionada].length > 0) {
        return PUNTOS_POR_RUTA[rutaSeleccionada];
    }

    const cleanStr = str => (str || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const normSelected = cleanStr(rutaSeleccionada);

    // 2. Coincidencia normalizada o de sub-ruta específica (rutasCoinciden)
    let porSubRuta = [];
    for (const key in PUNTOS_POR_RUTA) {
        if ((cleanStr(key) === normSelected || rutasCoinciden(key, rutaSeleccionada)) && PUNTOS_POR_RUTA[key].length > 0) {
            porSubRuta = porSubRuta.concat(PUNTOS_POR_RUTA[key]);
        }
    }
    if (porSubRuta.length > 0) {
        return Array.from(new Set(porSubRuta));
    }

    // 3. Coincidencia flexible por número de ruta (ej: "RUTA 1", "RUTA 2", "RUTA 3", etc.)
    const matchNum = rutaSeleccionada.match(/RUTA\s*(\d+)/i);
    if (matchNum) {
        const num = matchNum[1];
        let combinados = [];
        for (const key in PUNTOS_POR_RUTA) {
            const keyNumMatch = key.match(/RUTA\s*(\d+)/i);
            if (keyNumMatch && keyNumMatch[1] === num) {
                combinados = combinados.concat(PUNTOS_POR_RUTA[key]);
            }
        }
        if (combinados.length > 0) {
            return Array.from(new Set(combinados));
        }
    }

    // 4. Coincidencia por subcadena
    for (const key in PUNTOS_POR_RUTA) {
        const normKey = cleanStr(key);
        if ((normKey.includes(normSelected) || normSelected.includes(normKey)) && PUNTOS_POR_RUTA[key].length > 0) {
            return PUNTOS_POR_RUTA[key];
        }
    }

    // 5. Fallback general: mostrar todos los puntos cargados para no bloquear al usuario
    return Object.keys(PUNTO_TO_PROVEEDOR_MAP);
}

function getTodosLosProveedores() {
    const provsSet = new Set();
    
    // 1. Catálogo maestro desacoplado
    if (typeof CATALOGO_MAESTRO_PROVEEDORES !== 'undefined') {
        CATALOGO_MAESTRO_PROVEEDORES.forEach(p => {
            const clean = homologarNombreProveedor(p);
            if (clean && clean !== 'PROVEEDOR GENERAL') provsSet.add(clean);
        });
    }

    // 2. Proveedores en la matriz de puntos
    if (Array.isArray(MATRIZ_PUNTOS_RUTAS)) {
        MATRIZ_PUNTOS_RUTAS.forEach(it => {
            if (!it || it.estado === 'Inactivo') return;
            const clean = homologarNombreProveedor(it.proveedor);
            if (clean && clean !== 'PROVEEDOR GENERAL') provsSet.add(clean);
        });
    }

    // 3. Fallback estático
    if (Array.isArray(TODOS_LOS_PROVEEDORES)) {
        TODOS_LOS_PROVEEDORES.forEach(p => {
            const clean = homologarNombreProveedor(p);
            if (clean && clean !== 'PROVEEDOR GENERAL') provsSet.add(clean);
        });
    }

    // 4. Mapas adicionales
    Object.values(PUNTO_TO_PROVEEDOR_MAP).forEach(prov => {
        const clean = homologarNombreProveedor(prov);
        if (clean && clean !== 'PROVEEDOR GENERAL') provsSet.add(clean);
    });

    return Array.from(provsSet).filter(p => p && p.trim() !== '').sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
}

function getProveedoresOficialesSheets() {
    return getTodosLosProveedores();
}

function getProveedoresParaRuta(rutaSeleccionada, opciones = {}) {
    if (!rutaSeleccionada || rutaSeleccionada === 'OTRA' || rutaSeleccionada.includes('Pendiente por definir')) {
        return getTodosLosProveedores();
    }

    const estrictoPorRuta = Boolean(opciones && opciones.estrictoPorRuta);
    const provsSet = new Set();

    // 1. Si MATRIZ_PUNTOS_RUTAS está disponible, extraer directamente los proveedores únicos de esa ruta (respetando sub-rutas Norte/Sur)
    if (Array.isArray(MATRIZ_PUNTOS_RUTAS) && MATRIZ_PUNTOS_RUTAS.length > 0) {
        MATRIZ_PUNTOS_RUTAS.forEach(it => {
            if (it.estado === 'Inactivo') return;
            const coincide = rutasCoinciden(it.ruta, rutaSeleccionada);
            if (coincide && it.proveedor && it.proveedor.trim() !== '' && it.proveedor !== 'PROVEEDOR GENERAL') {
                provsSet.add(it.proveedor.trim());
            }
        });
    }

    // 2. Fallback con PROVEEDORES_POR_RUTA si no se encontraron en MATRIZ
    if (provsSet.size === 0) {
        for (const key in PROVEEDORES_POR_RUTA) {
            if (rutasCoinciden(key, rutaSeleccionada)) {
                (PROVEEDORES_POR_RUTA[key] || []).forEach(pr => provsSet.add(pr));
            }
        }
    }

    // 3. Fallback con rutasConfig / DEFAULT_RUTAS_DATA
    if (provsSet.size === 0 && typeof rutasConfig !== 'undefined' && rutasConfig) {
        for (const key in rutasConfig) {
            if (rutasCoinciden(key, rutaSeleccionada)) {
                (rutasConfig[key] || []).forEach(pr => provsSet.add(pr));
            }
        }
    }

    const resultado = Array.from(provsSet).filter(p => p && p.trim() !== '').sort((a, b) => a.localeCompare(b));
    if (estrictoPorRuta) return resultado;
    return resultado.length > 0 ? resultado : getTodosLosProveedores();
}

function populardropdownSucursalesPorRuta(rutaSeleccionada) {
    const provSel = document.getElementById('proveedor')?.value;
    if (provSel && provSel !== 'TODOS' && provSel !== 'OTRO') {
        populardropdownSucursales(provSel, true);
    } else {
        resetearDropdownSucursal("Primero seleccione un proveedor");
    }
}

function actualizarItinerarioDelDia() {
    const bannerText = document.getElementById('day-schedule-text');
    if (!bannerText) return;

    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const hoyIndex = new Date().getDay();
    const hoyNombre = dias[hoyIndex];

    const itinerarioMap = {
        'Lunes': 'RUTA 1 (Santa Elena), RUTA 4 (Frigorífico Buga)',
        'Martes': 'RUTA 2 (Cali Sur/Oriente), RUTA 4 (Cañaveral Tuluá/Buga), RUTA 1',
        'Miércoles': 'RUTA 3 (Puerto Tejada/Jamundí), RUTA 6 (Oriente/Sur), RUTA 1 (Sevillana Santa Elena), RUTA 4 (Guacarí/Buga)',
        'Jueves': 'RUTA 5 (Palmira/Villagorgona/Carmelo), RUTA 7 (Yumbo/Belalcázar), RUTA 4 (Alberto Millán)',
        'Viernes': 'RUTA 2 (Cali Norte/Centro), RUTA 1 (Sevillana/Ciudad del Campo)',
        'Sábado': 'RUTA 1 (Santa Elena/Los Lagos), RUTA 6 (Orlando Martínez/Millán/La Esperanza), RUTA 4 (Frigorífico Buga)',
        'Domingo': 'Día sin programación regular. Selección libre de ruta.'
    };

    const itinHoy = itinerarioMap[hoyNombre] || 'Programación general activa';
    bannerText.innerHTML = `📅 <strong>Hoy es ${hoyNombre}:</strong> ${itinHoy}`;
}

function populardropdownSucursales(proveedorSeleccionado, preservarSeleccionPrevia = false) {
    const sucursalSelect = document.getElementById('sucursal');
    if (!sucursalSelect) return;

    const valorPrevioSucursal = preservarSeleccionPrevia ? (sucursalSelect.value || '') : '';

    if (!proveedorSeleccionado || proveedorSeleccionado === 'TODOS') {
        resetearDropdownSucursal("Primero seleccione un proveedor");
        return;
    }

    sucursalSelect.disabled = false;
    const rutaSel = document.getElementById('ruta')?.value || '';
    const esEstricto = Boolean(rutaSel && rutaSel !== 'OTRA');
    const listaSucursales = getPuntosParaProveedor(rutaSel, proveedorSeleccionado, { estrictoPorRuta: esEstricto });

    sucursalSelect.innerHTML = '<option value="" disabled selected>Seleccione el punto de recolección</option>';

    if (listaSucursales.length > 0) {
        listaSucursales.forEach(sucRaw => {
            const suc = homologarNombrePunto(sucRaw);
            const opt = document.createElement('option');
            opt.value = suc;
            opt.textContent = suc;
            sucursalSelect.appendChild(opt);
        });

        // Si el proveedor tiene exactamente 1 punto registrado en esta ruta, preseleccionarlo automáticamente
        if (listaSucursales.length === 1) {
            sucursalSelect.value = homologarNombrePunto(listaSucursales[0]);
            sucursalSelect.classList.remove('input-error');
            const errorMsg = document.getElementById('sucursal-error');
            if (errorMsg) errorMsg.style.display = 'none';
        }
    } else {
        const optGen = document.createElement('option');
        optGen.value = 'Sede Principal / General';
        optGen.textContent = 'Sede Principal / General';
        sucursalSelect.appendChild(optGen);
        sucursalSelect.value = 'Sede Principal / General';
    }

    const optOtra = document.createElement('option');
    optOtra.value = 'OTRA_SUCURSAL';
    optOtra.textContent = '➕ Otro Punto / Sucursal...';
    sucursalSelect.appendChild(optOtra);

    if (preservarSeleccionPrevia && valorPrevioSucursal) {
        let restored = false;
        for (let i = 0; i < sucursalSelect.options.length; i++) {
            if (sucursalSelect.options[i].value === valorPrevioSucursal) {
                sucursalSelect.selectedIndex = i;
                restored = true;
                break;
            }
        }
        if (!restored && valorPrevioSucursal !== 'OTRA_SUCURSAL') {
            const targetNorm = normalizarClaveTarifa(valorPrevioSucursal);
            for (let i = 0; i < sucursalSelect.options.length; i++) {
                if (sucursalSelect.options[i].value && sucursalSelect.options[i].value !== 'OTRA_SUCURSAL' &&
                    normalizarClaveTarifa(sucursalSelect.options[i].value) === targetNorm) {
                    sucursalSelect.selectedIndex = i;
                    restored = true;
                    break;
                }
            }
        }
        if (!restored && !esEstricto) {
            const optExtra = document.createElement('option');
            optExtra.value = valorPrevioSucursal;
            optExtra.textContent = valorPrevioSucursal;
            sucursalSelect.insertBefore(optExtra, optOtra);
            sucursalSelect.value = valorPrevioSucursal;
        }
    }

    actualizarCatalogoProductosSegunSeleccion();
}

// Cronograma de Rutas (se llena dinámicamente desde Google Sheets via procesarPuntosRutasDinamicos)
const CRONOGRAMA_RUTAS = {};

function renderizarCronogramaRuta(rutaSeleccionada) {
    const container = document.getElementById('route-schedule-container');
    const timelineList = document.getElementById('schedule-timeline-list');

    if (!container || !timelineList) return;

    const paradas = CRONOGRAMA_RUTAS[rutaSeleccionada];
    if (!paradas || paradas.length === 0) {
        container.style.display = 'none';
        return;
    }

    container.style.display = 'block';
    timelineList.innerHTML = '';

    paradas.forEach(p => {
        const item = document.createElement('div');
        item.style.cssText = 'background: rgba(255,255,255,0.05); padding: 8px 12px; border-radius: 6px; cursor: pointer; display: flex; justify-content: space-between; align-items: center; border-left: 3px solid #38bdf8; transition: background 0.2s;';
        
        item.innerHTML = `
            <div>
                <span style="font-weight: bold; color: #38bdf8; font-size: 0.85rem;">⏰ ${p.hora}</span> - 
                <span style="color: #f8fafc; font-size: 0.85rem; font-weight: 500;">${p.cliente}</span>
                <div style="font-size: 0.75rem; color: #94a3b8;">📍 ${p.direccion} ${p.tel ? ' | 📞 ' + p.tel : ''}</div>
            </div>
            <button type="button" style="background: #0284c7; color: white; border: none; padding: 4px 8px; border-radius: 4px; font-size: 0.75rem; cursor: pointer;">Seleccionar</button>
        `;

        item.onmouseover = () => item.style.background = 'rgba(56, 189, 248, 0.15)';
        item.onmouseout = () => item.style.background = 'rgba(255,255,255,0.05)';

        item.onclick = () => {
            // Autocompletar proveedor y sucursal
            const proveedorSelect = document.getElementById('proveedor');
            if (proveedorSelect) {
                for (let i = 0; i < proveedorSelect.options.length; i++) {
                    if (proveedorSelect.options[i].value === p.proveedor) {
                        proveedorSelect.selectedIndex = i;
                        populardropdownSucursales(p.proveedor);
                        break;
                    }
                }
            }

            const sucursalSelect = document.getElementById('sucursal');
            if (sucursalSelect) {
                let found = false;
                for (let i = 0; i < sucursalSelect.options.length; i++) {
                    if (sucursalSelect.options[i].text.toLowerCase().includes(p.cliente.toLowerCase())) {
                        sucursalSelect.selectedIndex = i;
                        found = true;
                        break;
                    }
                }
                if (!found) {
                    const opt = document.createElement('option');
                    opt.value = p.cliente + ' (' + p.direccion + ')';
                    opt.textContent = p.cliente + ' (' + p.direccion + ')';
                    sucursalSelect.appendChild(opt);
                    sucursalSelect.value = opt.value;
                }
            }
            actualizarVisibilidadFacturaCaribe();
        };

        timelineList.appendChild(item);
    });
}

function populardropdownProveedoresPorRuta(rutaSeleccionada, preservarSiPertenece = false) {
    const proveedorSelect = document.getElementById('proveedor');
    if (!proveedorSelect) return;

    if (!rutaSeleccionada) {
        resetearDropdownProveedor("Primero seleccione una ruta");
        return;
    }

    const valorPrevio = preservarSiPertenece ? (proveedorSelect.value || '') : '';
    const norm = s => (s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

    proveedorSelect.disabled = false;
    proveedorSelect.classList.remove('input-error');
    proveedorSelect.innerHTML = '<option value="" disabled selected>Seleccione el proveedor</option>';

    if (rutaSeleccionada === 'OTRA') {
        const todosLosProveedores = getTodosLosProveedores();
        todosLosProveedores.forEach(prov => {
            const opt = document.createElement('option');
            opt.value = prov;
            opt.textContent = prov;
            proveedorSelect.appendChild(opt);
        });
    } else {
        // MODO ESTRICTO POR RUTA (v1.9.16): mostrar ÚNICAMENTE proveedores asignados a esta ruta
        const proveedoresEnRuta = getProveedoresParaRuta(rutaSeleccionada, { estrictoPorRuta: true });
        if (proveedoresEnRuta.length > 0) {
            const grpRuta = document.createElement('optgroup');
            grpRuta.label = `📍 PROVEEDORES DE ESTA RUTA (${proveedoresEnRuta.length})`;
            proveedoresEnRuta.forEach(provRaw => {
                const provLimpio = removerEmojisDecorativos(provRaw);
                const opt = document.createElement('option');
                opt.value = provLimpio;
                opt.textContent = `⭐ ${provLimpio}`;
                grpRuta.appendChild(opt);
            });
            proveedorSelect.appendChild(grpRuta);
        }
    }

    // Opción manual para proveedor no registrado
    const optOtro = document.createElement('option');
    optOtro.value = 'OTRO';
    optOtro.textContent = '➕ Otro Proveedor No Listado...';
    proveedorSelect.appendChild(optOtro);

    // Conservar proveedor previo ÚNICAMENTE si pertenece a la ruta actual (o es OTRO)
    if (preservarSiPertenece && valorPrevio && valorPrevio !== 'TODOS') {
        let matched = false;
        for (let i = 0; i < proveedorSelect.options.length; i++) {
            if (proveedorSelect.options[i].value === valorPrevio) {
                proveedorSelect.selectedIndex = i;
                matched = true;
                break;
            }
        }
        if (!matched && valorPrevio !== 'OTRO') {
            const targetNorm = norm(valorPrevio);
            for (let i = 0; i < proveedorSelect.options.length; i++) {
                const v = proveedorSelect.options[i].value;
                if (v && v !== 'OTRO' && norm(v) === targetNorm) {
                    proveedorSelect.selectedIndex = i;
                    matched = true;
                    break;
                }
            }
        }
    }
}

// Alias de compatibilidad
function populardropdownProveedores(proveedoresList, mostrandoTodos) {
    const rutaActual = document.getElementById('ruta')?.value || '';
    populardropdownProveedoresPorRuta(rutaActual, Boolean(mostrandoTodos));
}

// Carga en segundo plano desde el backend si hay actualización de rutas
async function sincronizarRutasDesdeSheets() {
    if (!GOOGLE_SHEETS_WEBHOOK_URL) return;
    try {
        const response = await fetch(`${GOOGLE_SHEETS_WEBHOOK_URL}?action=getRutas`);
        if (response.ok) {
            const remoteConfig = await response.json();
            if (remoteConfig && typeof remoteConfig === 'object' && !remoteConfig.productos && Object.keys(remoteConfig).length > 0) {
                rutasConfig = remoteConfig;
                localStorage.setItem('proteinagro_rutas_config', JSON.stringify(remoteConfig));
                console.log("🔄 Configuración de rutas actualizada dinámicamente desde Google Sheets.");
            } else {
                localStorage.removeItem('proteinagro_rutas_config');
            }
        }
    } catch (e) {
        console.log("ℹ️ Usando configuración de rutas local/en caché.");
    }
}

// === SISTEMA DE COMPROBANTE DIGITAL / VOUCHER DE RECOLECCIÓN ===
let currentReceiptData = null;

function mostrarComprobanteDigital(data) {
    currentReceiptData = data;
    const modal = document.getElementById('receipt-modal');
    if (!modal) return;
    const parsedDate = parseFechaRecoleccion(data.fecha || data.timestamp);
    const d = (isNaN(parsedDate.getTime()) || parsedDate.getTime() === 0) ? new Date() : parsedDate;
    const dia = String(d.getDate()).padStart(2, '0');
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const anio = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    const receiptDateStr = `${dia}/${mes}/${anio}`;
    const receiptTimeStr = `${hh}:${mm}:${ss}`;

    document.getElementById('receipt-number').textContent = `N° ${data.id || (data._docId ? data._docId : 'REC-' + Date.now())}`;
    document.getElementById('receipt-date').textContent = receiptDateStr;
    document.getElementById('receipt-time').textContent = receiptTimeStr;
    document.getElementById('receipt-driver').textContent = aNombrePropio(data.conductor) || '-';
    document.getElementById('receipt-route').textContent = data.ruta || '-';
    document.getElementById('receipt-provider').textContent = homologarNombreProveedor(data.proveedor) || '-';
    document.getElementById('receipt-branch').textContent = homologarNombrePunto(data.punto || data.sucursal) || 'General';

    // Rellenar tabla de items ordenada alfabéticamente
    const tbody = document.getElementById('receipt-items-body');
    tbody.innerHTML = '';
    if (data.productos && Array.isArray(data.productos)) {
        const prodsSorted = data.productos.slice().sort((a, b) => (a.producto || '').localeCompare(b.producto || '', 'es', { sensitivity: 'base' }));
        prodsSorted.forEach(p => {
            const tr = document.createElement('tr');
            const isAtado = esProductoAtado(p.producto);
            const cantStr = isAtado
                ? `${p.kilos} ${p.kilos === 1 ? 'ATADO' : 'ATADOS'}`
                : `${formatKilosDisplay(p.kilos)} KG`;
            const colorStr = isAtado ? '#b45309' : '#0284c7';
            tr.innerHTML = `
                <td style="padding: 6px 0; border-bottom: 1px solid #f1f5f9; font-weight: 500; color: #1e293b;">${getEmojiForProduct(p.producto)} ${escapeHtml(p.producto)}</td>
                <td style="padding: 6px 0; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 700; color: ${colorStr};">${cantStr}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    document.getElementById('receipt-total-kilos').textContent = formatResumenTotales(data);

    const facturaRow = document.getElementById('receipt-factura-row');
    const facturaInfo = document.getElementById('receipt-factura-info');
    if (facturaRow && facturaInfo) {
        if (data.numeroFactura || data.valorFactura) {
            const valFmt = data.valorFactura ? `$${Number(data.valorFactura).toLocaleString('es-CO')}` : 'S/V';
            facturaInfo.textContent = `N° ${data.numeroFactura || 'S/N'} — Valor: ${valFmt}`;
            facturaRow.style.display = 'block';
        } else {
            facturaRow.style.display = 'none';
        }
    }

    const obsContainer = document.getElementById('receipt-obs-container');
    if (data.observaciones && data.observaciones.trim() !== '') {
        obsContainer.style.display = 'block';
        document.getElementById('receipt-obs').textContent = data.observaciones;
    } else {
        obsContainer.style.display = 'none';
    }

    // Persona que entrega en punto y valida (v1.9.7)
    const entregadoContainer = document.getElementById('receipt-entregado-container');
    const entregadoEl = document.getElementById('receipt-entregado-por');
    if (data.entregadoPor && String(data.entregadoPor).trim() !== '') {
        if (entregadoContainer) entregadoContainer.style.display = 'block';
        if (entregadoEl) entregadoEl.textContent = data.entregadoPor;
    } else {
        if (entregadoContainer) entregadoContainer.style.display = 'none';
    }

    // Evidencia fotográfica de pesaje en sitio (v1.9.7)
    const soporteBox = document.getElementById('receipt-soporte-box');
    const soporteImg = document.getElementById('receipt-soporte-img');
    const soporteTipoEl = document.getElementById('receipt-soporte-tipo');
    if (data.fotoSoporte) {
        if (soporteBox) soporteBox.style.display = 'block';
        if (soporteTipoEl) soporteTipoEl.textContent = data.tipoSoporte || 'Báscula / Reloj';
        if (soporteImg) {
            soporteImg.src = data.fotoSoporte;
            soporteImg.onclick = () => {
                if (data.fotoSoporte.startsWith('http')) {
                    window.open(data.fotoSoporte, '_blank', 'noopener,noreferrer');
                } else {
                    const w = window.open('', '_blank');
                    if (w) {
                        w.document.write(`<html><head><title>Evidencia de Pesaje</title></head><body style="margin:0;background:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;"><img src="${data.fotoSoporte}" style="max-width:98vw;max-height:98vh;object-fit:contain;"></body></html>`);
                        w.document.close();
                    }
                }
            };
        }
    } else {
        if (soporteBox) soporteBox.style.display = 'none';
    }

    const sigImg = document.getElementById('receipt-signature-img');
    if (data.firma) {
        sigImg.src = data.firma;
        sigImg.style.display = 'inline-block';
    } else {
        sigImg.style.display = 'none';
    }

    const btnEditFromReceipt = document.getElementById('btn-edit-from-receipt');
    if (btnEditFromReceipt) {
        const adminView = document.getElementById('admin-view');
        if (adminView && adminView.style.display !== 'none') {
            btnEditFromReceipt.style.display = 'inline-block';
            btnEditFromReceipt.onclick = () => {
                modal.style.display = 'none';
                abrirModalEditarRecoleccion(data._docId, data.id);
            };
        } else {
            btnEditFromReceipt.style.display = 'none';
        }
    }

    modal.style.display = 'flex';
}

document.getElementById('btn-close-receipt')?.addEventListener('click', () => {
    const modal = document.getElementById('receipt-modal');
    if (modal) modal.style.display = 'none';
    if (typeof pendingAppReloadAfterSave !== 'undefined' && pendingAppReloadAfterSave) {
        if (typeof tieneCapturaActivaSinGuardar !== 'function' || !tieneCapturaActivaSinGuardar()) {
            pendingAppReloadAfterSave = false;
            window.location.href = window.location.origin + window.location.pathname + '?v=1.9.19&t=' + Date.now();
        }
    }
});

document.getElementById('btn-share-whatsapp')?.addEventListener('click', () => {
    if (!currentReceiptData) return;
    const d = currentReceiptData;
    let fechaMsg = d.fecha;
    if (!fechaMsg) {
        const dateObj = new Date();
        fechaMsg = `${dateObj.toLocaleDateString()} ${dateObj.toLocaleTimeString()}`;
    }

    let prodsTxt = '';
    if (d.productos && Array.isArray(d.productos)) {
        const prodsSorted = d.productos.slice().sort((a, b) => (a.producto || '').localeCompare(b.producto || '', 'es', { sensitivity: 'base' }));
        prodsTxt = prodsSorted.map(p => {
            const isAtado = esProductoAtado(p.producto);
            const cantStr = isAtado
                ? `*${p.kilos} ${p.kilos === 1 ? 'Atado' : 'Atados'}*`
                : `*${formatKilosDisplay(p.kilos)} KG*`;
            return `  • ${getEmojiForProduct(p.producto)} ${p.producto}: ${cantStr}`;
        }).join('\n');
    }

    const totalResumenStr = formatResumenTotales(d);

    const msg = `🌿 *PROTEINAGRO - COMPROBANTE DE RECOLECCIÓN*\n` +
        `-----------------------------------------\n` +
        `📄 *N° Recibo:* ${d.id || d._docId || 'N/A'}\n` +
        `📅 *Fecha:* ${fechaMsg}\n` +
        `🚛 *Conductor:* ${aNombrePropio(d.conductor)}\n` +
        `🗺️ *Ruta:* ${d.ruta}\n` +
        `🏬 *Proveedor:* ${homologarNombreProveedor(d.proveedor)}\n` +
        `📍 *Sucursal/Punto:* ${homologarNombrePunto(d.punto || d.sucursal) || 'General'}\n` +
        (d.entregadoPor ? `👤 *Entregado y Validado por:* ${d.entregadoPor}\n` : '') +
        `-----------------------------------------\n` +
        `📦 *PRODUCTOS RECOLECTADOS:*\n${prodsTxt}\n` +
        `-----------------------------------------\n` +
        `⚖️ *TOTAL RECOLECTADO: ${totalResumenStr}*\n` +
        (d.numeroFactura ? `🧾 *Factura Proveedor:* N° ${d.numeroFactura}${d.valorFactura ? ' ($' + Number(d.valorFactura).toLocaleString('es-CO') + ')' : ''}\n` : '') +
        (d.observaciones ? `📝 *Observaciones:* ${d.observaciones}\n` : '') +
        (d.fotoSoporte ? `📷 *Evidencia Pesaje:* Registrada (${d.tipoSoporte || 'Báscula'})\n` : '') +
        `✍️ *Firma Registrada:* OK\n` +
        `-----------------------------------------\n` +
        `_Certificado digital emitido en punto por ProteinAgro_`;

    const encoded = encodeURIComponent(msg);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank');
});

document.getElementById('btn-print-receipt')?.addEventListener('click', () => {
    window.print();
});

// Función global para forzar recarga y limpiar cachés en cualquier celular o PC
window.forzarActualizacionApp = async function() {
    try {
        if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map(r => r.unregister()));
        }
        try {
            localStorage.removeItem('proteinagro_catalogos_cache');
            localStorage.removeItem('proteinagro_rutas_config');
            localStorage.removeItem('proteinagro_conductores_cache');
            localStorage.removeItem('proteinagro_conductores_auth');
        } catch(e) {}
    } catch (err) {
        console.warn('Error limpiando caché:', err);
    }
    window.location.href = window.location.origin + window.location.pathname + '?v=1.9.19&t=' + Date.now();
};

// ==============================================================================
// SISTEMA DE EMISIÓN DE SOPORTE OFICIAL PARA ROL ADMINISTRADOR (100% VISUAL)
// ==============================================================================
let currentAdminFoundRecord = null;

window.verSoporteDesdeTabla = function(docId, recordLocalId) {
    let match = adminRecordsCache.find(r => (docId && r._docId === docId) || (recordLocalId && (r.id === recordLocalId || r._docId === recordLocalId)));
    if (!match && docId && navigator.onLine) {
        db.collection('recolecciones').doc(docId).get().then(doc => {
            if (doc.exists) {
                const d = doc.data();
                d._docId = doc.id;
                mostrarComprobanteDigital(d);
            } else {
                alert("No se encontró el registro en la base de datos.");
            }
        }).catch(err => alert("Error consultando recolección: " + err.message));
        return;
    }
    if (match) {
        mostrarComprobanteDigital(match);
    } else {
        alert("No se pudo localizar el registro para generar el soporte.");
    }
};

function initAdminSupportModal() {
    const btnOpen = document.getElementById('btn-admin-support-modal');
    const modal = document.getElementById('admin-support-modal');
    const btnClose = document.getElementById('btn-close-admin-support-modal');
    const dateInput = document.getElementById('admin-search-date');
    const provSelect = document.getElementById('admin-search-provider');
    const pointSelect = document.getElementById('admin-search-point');
    const multipleBox = document.getElementById('admin-search-multiple-box');
    const multipleSelect = document.getElementById('admin-search-multiple-select');
    const resultBox = document.getElementById('admin-search-result-box');
    const emptyBox = document.getElementById('admin-search-empty-box');
    const loadingBox = document.getElementById('admin-search-loading');
    const btnViewVoucher = document.getElementById('btn-admin-view-voucher');

    const btnRefreshProviders = document.getElementById('btn-refresh-admin-providers');

    const popularProveedoresAdmin = (selectedValue = '') => {
        const prevVal = selectedValue || provSelect.value;
        provSelect.innerHTML = '<option value="" disabled selected>Seleccione un proveedor</option>';
        
        let provsList = getProveedoresOficialesSheets();
        if (!provsList || provsList.length === 0) {
            provsList = getTodosLosProveedores();
        }

        const norm = s => (s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
        const provsMap = new Map();

        (provsList || []).forEach(p => {
            const clean = homologarNombreProveedor(p);
            const k = norm(clean);
            if (k && !provsMap.has(k)) {
                provsMap.set(k, clean);
            }
        });

        // Asegurar que registros existentes en caché también estén disponibles si no estuvieran en catálogo
        adminRecordsCache.forEach(r => {
            const prov = homologarNombreProveedor(r.proveedor);
            const k = norm(prov);
            if (k && !provsMap.has(k)) {
                provsMap.set(k, prov);
            }
        });

        const sortedList = Array.from(provsMap.values()).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
        sortedList.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p;
            opt.textContent = p;
            provSelect.appendChild(opt);
        });

        if (prevVal && provsMap.has(norm(prevVal))) {
            provSelect.value = provsMap.get(norm(prevVal));
        }
    };

    btnRefreshProviders?.addEventListener('click', async () => {
        const origText = btnRefreshProviders.innerHTML;
        btnRefreshProviders.innerHTML = '⏳ Refrescando...';
        btnRefreshProviders.disabled = true;
        try {
            await refrescarPuntosRutasDesdeSheets();
            popularProveedoresAdmin(provSelect.value);
        } catch (e) {
            console.warn("Aviso refrescando proveedores:", e);
        } finally {
            btnRefreshProviders.innerHTML = origText;
            btnRefreshProviders.disabled = false;
        }
    });

    btnOpen.addEventListener('click', async () => {
        modal.style.display = 'flex';
        if (!dateInput.value) {
            const today = new Date();
            const y = today.getFullYear();
            const m = String(today.getMonth() + 1).padStart(2, '0');
            const d = String(today.getDate()).padStart(2, '0');
            dateInput.value = `${y}-${m}-${d}`;
        }
        popularProveedoresAdmin();
        pointSelect.disabled = true;
        pointSelect.innerHTML = '<option value="" disabled selected>Primero seleccione un proveedor</option>';
        resultBox.style.display = 'none';
        emptyBox.style.display = 'none';
        multipleBox.style.display = 'none';

        // Refrescar en vivo desde Google Sheets (Puntos_Rutas)
        if (navigator.onLine) {
            if (btnRefreshProviders) btnRefreshProviders.innerHTML = '⏳ Refrescando...';
            try {
                const refreshed = await refrescarPuntosRutasDesdeSheets();
                if (refreshed) {
                    popularProveedoresAdmin(provSelect.value);
                }
            } catch (err) {
                console.warn("Aviso al refrescar proveedores de Google Sheets:", err);
            } finally {
                if (btnRefreshProviders) btnRefreshProviders.innerHTML = '🔄 Refrescar Sheets';
            }
        }
    });

    btnClose?.addEventListener('click', () => {
        modal.style.display = 'none';
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });

    provSelect.addEventListener('change', () => {
        const provVal = provSelect.value;
        if (!provVal) {
            pointSelect.disabled = true;
            pointSelect.innerHTML = '<option value="" disabled selected>Primero seleccione un proveedor</option>';
            ejecutarBusqueda();
            return;
        }

        pointSelect.disabled = false;
        pointSelect.innerHTML = '<option value="" disabled selected>Seleccione el punto de recolección</option>';

        const cleanStr = s => (s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
        const targetProv = cleanStr(provVal);
        const puntosSet = new Set();

        const puntosCat = getPuntosParaProveedor('', provVal);
        puntosCat.forEach(pt => puntosSet.add(homologarNombrePunto(pt)));

        adminRecordsCache.forEach(r => {
            if (cleanStr(r.proveedor) === targetProv) {
                const pt = r.punto || r.sucursal;
                if (pt) puntosSet.add(homologarNombrePunto(pt));
            }
        });

        const puntosList = Array.from(puntosSet).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
        if (puntosList.length > 0) {
            puntosList.forEach(pt => {
                const opt = document.createElement('option');
                opt.value = pt;
                opt.textContent = pt;
                pointSelect.appendChild(opt);
            });
            if (puntosList.length === 1) {
                pointSelect.value = puntosList[0];
            }
        } else {
            const optGen = document.createElement('option');
            optGen.value = 'Sede Principal / General';
            optGen.textContent = 'Sede Principal / General';
            pointSelect.appendChild(optGen);
            pointSelect.value = 'Sede Principal / General';
        }

        ejecutarBusqueda();
    });

    dateInput.addEventListener('change', ejecutarBusqueda);
    pointSelect.addEventListener('change', ejecutarBusqueda);

    async function ejecutarBusqueda() {
        const dateVal = dateInput.value;
        const provVal = provSelect.value;
        const pointVal = pointSelect.value;

        resultBox.style.display = 'none';
        emptyBox.style.display = 'none';
        multipleBox.style.display = 'none';

        if (!dateVal || !provVal || !pointVal) {
            return;
        }

        loadingBox.style.display = 'block';

        const cleanStr = s => (s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
        const targetProv = cleanStr(provVal);
        const targetPoint = cleanStr(pointVal);

        let matches = adminRecordsCache.filter(r => {
            const matchDate = coincideFechaRecoleccion(r.fecha, dateVal);
            const matchProv = cleanStr(r.proveedor) === targetProv;
            const pt = cleanStr(r.punto || r.sucursal);
            const matchPoint = pt === targetPoint || pt.includes(targetPoint) || targetPoint.includes(pt);
            return matchDate && matchProv && matchPoint;
        });

        if (matches.length === 0 && navigator.onLine) {
            try {
                const snapshot = await db.collection('recolecciones')
                    .where('proveedor', '==', provVal)
                    .get();
                snapshot.forEach(doc => {
                    const d = doc.data();
                    d._docId = doc.id;
                    if (coincideFechaRecoleccion(d.fecha, dateVal)) {
                        const pt = cleanStr(d.punto || d.sucursal);
                        if (pt === targetPoint || pt.includes(targetPoint) || targetPoint.includes(pt)) {
                            matches.push(d);
                            if (!adminRecordsCache.some(c => c._docId === doc.id)) {
                                adminRecordsCache.push(d);
                            }
                        }
                    }
                });
            } catch (err) {
                console.warn("Consulta extendida Firestore en Admin:", err);
            }
        }

        loadingBox.style.display = 'none';

        matches.sort((a, b) => {
            const tA = (a.timestamp && typeof a.timestamp === 'number') ? a.timestamp : parseFechaRecoleccion(a.fecha).getTime();
            const tB = (b.timestamp && typeof b.timestamp === 'number') ? b.timestamp : parseFechaRecoleccion(b.fecha).getTime();
            return tB - tA;
        });

        if (matches.length === 0) {
            emptyBox.style.display = 'block';
            currentAdminFoundRecord = null;
            return;
        }

        if (matches.length > 1) {
            multipleBox.style.display = 'block';
            multipleSelect.innerHTML = '';
            matches.forEach((m, idx) => {
                const opt = document.createElement('option');
                opt.value = idx;
                opt.textContent = `Viaje #${idx + 1} (${m.fecha}) - ${m.conductor || 'Sin conductor'} (${formatResumenTotales(m)})`;
                multipleSelect.appendChild(opt);
            });
            multipleSelect.onchange = () => {
                renderizarPreview(matches[Number(multipleSelect.value)]);
            };
            renderizarPreview(matches[0]);
        } else {
            renderizarPreview(matches[0]);
        }
    }

    function renderizarPreview(rec) {
        currentAdminFoundRecord = rec;
        resultBox.style.display = 'block';
        emptyBox.style.display = 'none';

        document.getElementById('admin-search-receipt-id').textContent = rec.id || rec._docId || 'N/A';
        
        const metaDiv = document.getElementById('admin-search-meta');
        metaDiv.innerHTML = `
            <div><strong>🚛 Conductor:</strong> <span style="text-transform: capitalize;">${escapeHtml(rec.conductor || '-')}</span></div>
            <div><strong>🗺️ Ruta:</strong> <span style="text-transform: capitalize;">${escapeHtml(rec.ruta || '-')}</span></div>
            <div><strong>📅 Fecha/Hora:</strong> ${escapeHtml(rec.fecha || '-')}</div>
            <div><strong>📍 Punto:</strong> ${escapeHtml(rec.punto || rec.sucursal || 'General')}</div>
            ${rec.observaciones ? `<div><strong>📝 Observaciones:</strong> ${escapeHtml(rec.observaciones)}</div>` : ''}
        `;

        const prodsDiv = document.getElementById('admin-search-products-preview');
        prodsDiv.innerHTML = '';
        if (rec.productos && Array.isArray(rec.productos)) {
            const prodsSorted = rec.productos.slice().sort((a, b) => (a.producto || '').localeCompare(b.producto || '', 'es', { sensitivity: 'base' }));
            prodsSorted.forEach(p => {
                const itemDiv = document.createElement('div');
                itemDiv.style.display = 'flex';
                itemDiv.style.justifyContent = 'space-between';
                itemDiv.style.alignItems = 'center';
                itemDiv.style.padding = '4px 0';
                itemDiv.style.borderBottom = '1px dashed #f1f5f9';
                const isAtado = esProductoAtado(p.producto);
                const cantStr = isAtado ? `${p.kilos} ATADOS` : `${formatKilosDisplay(p.kilos)} KG`;
                const colStr = isAtado ? '#b45309' : '#0284c7';
                itemDiv.innerHTML = `
                    <span>${getEmojiForProduct(p.producto)} <strong>${escapeHtml(p.producto)}</strong></span>
                    <span style="color: ${colStr}; font-weight: 700;">${cantStr}</span>
                `;
                prodsDiv.appendChild(itemDiv);
            });
        } else {
            const isAtado = esProductoAtado(rec.producto);
            const cantStr = isAtado ? `${rec.totalAtados || rec.totalKilos || 0} ATADOS` : `${formatKilosDisplay(rec.totalKilos || 0)} KG`;
            prodsDiv.innerHTML = `<div style="color: #64748b;">Producto: ${escapeHtml(rec.producto || 'N/A')} - ${cantStr}</div>`;
        }

        document.getElementById('admin-search-total').innerHTML = `⚖️ Total Recolectado: <span style="font-size: 1.25rem;">${formatResumenTotales(rec)}</span>`;
    }

    btnViewVoucher.addEventListener('click', () => {
        if (currentAdminFoundRecord) {
            modal.style.display = 'none';
            mostrarComprobanteDigital(currentAdminFoundRecord);
        }
    });

    const btnEditFound = document.getElementById('btn-admin-edit-found');
    btnEditFound?.addEventListener('click', () => {
        if (currentAdminFoundRecord) {
            modal.style.display = 'none';
            abrirModalEditarRecoleccion(currentAdminFoundRecord._docId, currentAdminFoundRecord.id);
        }
    });
}

// ==============================================================================
// MÓDULO DE EDICIÓN Y CORRECCIÓN DE RECOLECCIONES PARA ADMINISTRADOR (v1.4.4)
// ==============================================================================
window.abrirModalEditarRecoleccion = function(docId, recordLocalId) {
    const modal = document.getElementById('admin-edit-modal');
    if (!modal) return;

    let rec = adminRecordsCache.find(r => (docId && r._docId === docId) || (recordLocalId && (r.id === recordLocalId || r._docId === recordLocalId)));
    if (!rec) {
        alert("No se encontró el registro para editar.");
        return;
    }

    document.getElementById('edit-doc-id').value = rec._docId || docId || '';
    document.getElementById('edit-local-id').value = rec.id || recordLocalId || '';
    document.getElementById('admin-edit-id-subtitle').textContent = `Recolección: ${rec.id || rec._docId || 'N/A'}`;

    // 1. Popular Conductor
    const condSelect = document.getElementById('edit-conductor');
    condSelect.innerHTML = '';
    let driversList = (typeof DEFAULT_CONDUCTORES !== 'undefined' ? DEFAULT_CONDUCTORES : []);
    try {
        const cached = localStorage.getItem('proteinagro_conductores_cache');
        if (cached) {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed) && parsed.length > 0) {
                driversList = parsed.map(d => {
                    const norm = aNombrePropio(d);
                    if (norm.toLowerCase() === 'carolina') return 'Carolina Becerra';
                    if (norm.toLowerCase() === 'daniela') return 'Daniela Marquez';
                    return norm;
                });
            }
        }
    } catch(e) {}
    driversList.forEach(d => {
        const cleanD = aNombrePropio(d);
        const opt = document.createElement('option');
        opt.value = cleanD;
        opt.textContent = cleanD;
        condSelect.appendChild(opt);
    });
    const currentCond = aNombrePropio(rec.conductor || '');
    if (currentCond) {
        if (!Array.from(condSelect.options).some(o => o.value.toLowerCase() === currentCond.toLowerCase())) {
            const opt = document.createElement('option');
            opt.value = currentCond;
            opt.textContent = currentCond;
            condSelect.appendChild(opt);
        }
        condSelect.value = currentCond;
    }

    // 2. Popular Ruta
    const rutaSelect = document.getElementById('edit-ruta');
    rutaSelect.innerHTML = '';
    const routesList = (typeof DEFAULT_RUTAS !== 'undefined' ? DEFAULT_RUTAS : []);
    routesList.forEach(r => {
        const opt = document.createElement('option');
        opt.value = r;
        opt.textContent = r;
        rutaSelect.appendChild(opt);
    });
    if (rec.ruta) {
        if (!Array.from(rutaSelect.options).some(o => o.value === rec.ruta)) {
            const opt = document.createElement('option');
            opt.value = rec.ruta;
            opt.textContent = rec.ruta;
            rutaSelect.appendChild(opt);
        }
        rutaSelect.value = rec.ruta;
    }

    // 3. Proveedores y Puntos con Datalists autollenados
    const provInput = document.getElementById('edit-proveedor');
    const pointInput = document.getElementById('edit-punto');
    const provDatalist = document.getElementById('edit-prov-list');
    const pointDatalist = document.getElementById('edit-point-list');

    provInput.value = rec.proveedor || '';
    pointInput.value = homologarNombrePunto(rec.punto || rec.sucursal || '');
    provInput.value = homologarNombreProveedor(rec.proveedor || '');

    if (provDatalist) {
        provDatalist.innerHTML = '';
        let oficiales = getProveedoresOficialesSheets();
        if (!oficiales || oficiales.length === 0) {
            oficiales = getTodosLosProveedores();
        }
        const norm = s => (s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
        const provsMap = new Map();
        (oficiales || []).forEach(p => {
            const clean = homologarNombreProveedor(p);
            const k = norm(clean);
            if (k && !provsMap.has(k)) provsMap.set(k, clean);
        });
        if (rec.proveedor) {
            const cleanRec = homologarNombreProveedor(rec.proveedor);
            const k = norm(cleanRec);
            if (k && !provsMap.has(k)) provsMap.set(k, cleanRec);
        }
        Array.from(provsMap.values()).sort((a,b) => a.localeCompare(b, 'es', {sensitivity: 'base'})).forEach(p => {
            const opt = document.createElement('option');
            opt.value = p;
            provDatalist.appendChild(opt);
        });
    }

    if (pointDatalist) {
        pointDatalist.innerHTML = '';
        const ptsSet = new Set();
        const norm = s => (s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
        const targetProv = norm(provInput.value);

        if (provInput.value) {
            getPuntosParaProveedor('', provInput.value).forEach(pt => ptsSet.add(homologarNombrePunto(pt)));
        }
        adminRecordsCache.forEach(r => {
            if (!targetProv || norm(r.proveedor) === targetProv) {
                const pt = r.punto || r.sucursal;
                if (pt) ptsSet.add(homologarNombrePunto(pt));
            }
        });
        Array.from(ptsSet).sort((a,b) => a.localeCompare(b, 'es', {sensitivity: 'base'})).forEach(pt => {
            const opt = document.createElement('option');
            opt.value = pt;
            pointDatalist.appendChild(opt);
        });
    }

    // 4. Fecha y Observaciones
    document.getElementById('edit-fecha').value = rec.fecha || '';
    document.getElementById('edit-observaciones').value = rec.observaciones || '';

    // 5. Lista de productos
    let prodsToRender = [];
    if (rec.productos && Array.isArray(rec.productos) && rec.productos.length > 0) {
        prodsToRender = rec.productos.map(p => ({
            producto: p.producto,
            kilos: p.kilos
        }));
    } else if (rec.producto) {
        const cantLegacy = esProductoAtado(rec.producto) ? (rec.totalAtados || rec.totalKilos || 0) : (rec.totalKilos || 0);
        prodsToRender = [{ producto: rec.producto, kilos: cantLegacy }];
    } else {
        prodsToRender = [{ producto: 'DESPERDICIO', kilos: rec.totalKilos || 0 }];
    }

    renderEditProductsList(prodsToRender);

    modal.style.display = 'flex';
};

function renderEditProductsList(prods) {
    const container = document.getElementById('edit-products-list');
    if (!container) return;
    container.innerHTML = '';
    prods.forEach(p => {
        addEditProductRow(p.producto, p.kilos);
    });
    if (prods.length === 0) {
        addEditProductRow('', 0);
    }
    recalcularTotalEditKilos();
}

function addEditProductRow(prodName, kilosVal) {
    const container = document.getElementById('edit-products-list');
    if (!container) return;

    const row = document.createElement('div');
    row.className = 'edit-product-row';
    row.style.display = 'flex';
    row.style.gap = '8px';
    row.style.alignItems = 'center';
    row.style.background = 'white';
    row.style.padding = '6px 8px';
    row.style.borderRadius = '6px';
    row.style.border = '1px solid #e2e8f0';

    const prodSelect = document.createElement('select');
    prodSelect.className = 'premium-input edit-prod-select';
    prodSelect.style.padding = '6px 8px';
    prodSelect.style.fontSize = '0.85rem';
    prodSelect.style.flex = '2';

    const allProds = (typeof DEFAULT_PRODUCTOS !== 'undefined' ? DEFAULT_PRODUCTOS : []);
    allProds.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p;
        opt.textContent = `${getEmojiForProduct(p)} ${p}`;
        prodSelect.appendChild(opt);
    });

    const cleanProdName = (prodName || '').trim().toUpperCase();
    if (cleanProdName && !allProds.includes(cleanProdName)) {
        const opt = document.createElement('option');
        opt.value = cleanProdName;
        opt.textContent = `${getEmojiForProduct(cleanProdName)} ${cleanProdName}`;
        prodSelect.appendChild(opt);
    }
    if (cleanProdName) prodSelect.value = cleanProdName;

    const kilosInput = document.createElement('input');
    kilosInput.type = 'text';
    kilosInput.className = 'premium-input edit-prod-kilos';
    kilosInput.style.padding = '6px 8px';
    kilosInput.style.fontSize = '0.85rem';
    kilosInput.style.flex = '1';
    kilosInput.style.textAlign = 'right';
    kilosInput.style.fontWeight = '700';
    kilosInput.value = kilosVal !== undefined ? (esProductoAtado(cleanProdName) ? kilosVal : formatKilosDisplay(kilosVal)) : '0';

    const unitBadge = document.createElement('span');
    unitBadge.className = 'edit-prod-unit';
    unitBadge.style.fontSize = '0.75rem';
    unitBadge.style.fontWeight = '700';
    unitBadge.style.minWidth = '45px';
    unitBadge.style.textAlign = 'center';

    const updateRowUnit = () => {
        if (esProductoAtado(prodSelect.value)) {
            unitBadge.textContent = 'Atados';
            unitBadge.style.color = '#b45309';
            unitBadge.style.background = '#fef3c7';
            unitBadge.style.padding = '3px 6px';
            unitBadge.style.borderRadius = '4px';
            kilosInput.placeholder = '1 - 5';
        } else {
            unitBadge.textContent = 'KG';
            unitBadge.style.color = '#0284c7';
            unitBadge.style.background = '#e0f2fe';
            unitBadge.style.padding = '3px 6px';
            unitBadge.style.borderRadius = '4px';
            kilosInput.placeholder = '0';
        }
    };
    updateRowUnit();

    kilosInput.addEventListener('input', recalcularTotalEditKilos);
    prodSelect.addEventListener('change', () => {
        updateRowUnit();
        recalcularTotalEditKilos();
    });

    const btnRemove = document.createElement('button');
    btnRemove.type = 'button';
    btnRemove.innerHTML = '🗑️';
    btnRemove.title = 'Eliminar este producto';
    btnRemove.style.background = '#fef2f2';
    btnRemove.style.color = '#ef4444';
    btnRemove.style.border = '1px solid #fecaca';
    btnRemove.style.borderRadius = '6px';
    btnRemove.style.padding = '6px 8px';
    btnRemove.style.cursor = 'pointer';
    btnRemove.addEventListener('click', () => {
        const rows = container.querySelectorAll('.edit-product-row');
        if (rows.length <= 1) {
            alert("La recolección debe tener al menos un producto.");
            return;
        }
        row.remove();
        recalcularTotalEditKilos();
    });

    row.appendChild(prodSelect);
    row.appendChild(kilosInput);
    row.appendChild(unitBadge);
    row.appendChild(btnRemove);
    container.appendChild(row);
}

function recalcularTotalEditKilos() {
    const rows = document.querySelectorAll('.edit-product-row');
    let totalKilos = 0;
    let totalAtados = 0;
    rows.forEach(r => {
        const prod = r.querySelector('.edit-prod-select')?.value;
        const input = r.querySelector('.edit-prod-kilos');
        if (input) {
            const val = parseKilosFloat(input.value) || 0;
            if (esProductoAtado(prod)) {
                totalAtados += val;
            } else {
                totalKilos += val;
            }
        }
    });
    totalKilos = Math.round(totalKilos * 100) / 100;
    totalAtados = Math.round(totalAtados * 100) / 100;
    const totalEl = document.getElementById('edit-total-preview');
    if (totalEl) {
        if (totalKilos > 0 && totalAtados > 0) {
            totalEl.innerHTML = `⚖️ Total: <span style="font-size: 1.15rem; color: #16a34a;">${formatKilosDisplay(totalKilos)} KG</span> | 🪵 <span style="font-size: 1.15rem; color: #b45309;">${totalAtados} Atados</span>`;
        } else if (totalAtados > 0) {
            totalEl.innerHTML = `🪵 Total: <span style="font-size: 1.15rem; color: #b45309;">${totalAtados} Atados</span>`;
        } else {
            totalEl.innerHTML = `⚖️ Total Kilos: <span style="font-size: 1.15rem; color: #16a34a;">${formatKilosDisplay(totalKilos)} KG</span>`;
        }
    }
    return { totalKilos, totalAtados };
}

function initAdminEditModal() {
    const modal = document.getElementById('admin-edit-modal');
    const btnClose = document.getElementById('btn-close-admin-edit-modal');
    const btnCancel = document.getElementById('btn-cancel-admin-edit');
    const btnAddProd = document.getElementById('btn-edit-add-product');
    const form = document.getElementById('form-admin-edit');

    if (!modal || !form) return;

    const cerrarModal = () => {
        modal.style.display = 'none';
    };

    btnClose?.addEventListener('click', cerrarModal);
    btnCancel?.addEventListener('click', cerrarModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) cerrarModal();
    });

    btnAddProd?.addEventListener('click', () => {
        addEditProductRow('', 0);
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const docId = document.getElementById('edit-doc-id').value;
        const localId = document.getElementById('edit-local-id').value;
        const conductor = document.getElementById('edit-conductor').value;
        const ruta = document.getElementById('edit-ruta').value;
        const proveedor = document.getElementById('edit-proveedor').value.trim();
        const punto = document.getElementById('edit-punto').value.trim();
        const fecha = document.getElementById('edit-fecha').value.trim();
        const observaciones = document.getElementById('edit-observaciones').value.trim();

        if (!conductor || !proveedor || !punto) {
            alert("Por favor complete los campos obligatorios: Conductor, Proveedor y Punto.");
            return;
        }

        const rows = document.querySelectorAll('.edit-product-row');
        const productos = [];
        let totalKilos = 0;
        let totalAtados = 0;
        rows.forEach(r => {
            const prod = r.querySelector('.edit-prod-select')?.value;
            const kilos = parseKilosFloat(r.querySelector('.edit-prod-kilos')?.value) || 0;
            if (prod && kilos > 0) {
                const isAtado = esProductoAtado(prod);
                productos.push({
                    producto: prod.toUpperCase(),
                    kilos: kilos,
                    unidad: isAtado ? 'Atado' : 'Kg'
                });
                if (isAtado) {
                    totalAtados += kilos;
                } else {
                    totalKilos += kilos;
                }
            }
        });

        if (productos.length === 0) {
            alert("Debe incluir al menos un producto con cantidad válida mayor a 0.");
            return;
        }

        totalKilos = Math.round(totalKilos * 100) / 100;
        totalAtados = Math.round(totalAtados * 100) / 100;

        for (const p of productos) {
            if (esProductoAtado(p.producto)) {
                if (p.kilos > 5) {
                    alert(`⚠️ LÍMITE DE CAPACIDAD EXCEDIDO:\n\nUn atado equivale a un viaje completo del camión. La cantidad máxima para LEÑA no debe sobrepasar 5 atados (has ingresado ${p.kilos} atados).\n\nPor favor verifica la cantidad ingresada.`);
                    return;
                }
            } else {
                if (p.kilos > 2500) {
                    if (!confirm(`⚠️ ALERTA DE PLAUSIBILIDAD:\n\nEl producto "${p.producto}" tiene ${formatKilosDisplay(p.kilos)} Kg.\n\n¿Confirmas que este pesaje es correcto y no un error tipográfico?`)) {
                        return;
                    }
                }
            }
        }
        if (totalAtados > 5) {
            alert(`⚠️ LÍMITE DE CAPACIDAD EXCEDIDO:\n\nEl total acumulado de LEÑA no puede sobrepasar 5 atados por viaje (total actual: ${totalAtados} atados).\n\nPor favor ajusta las cantidades registradas.`);
            return;
        }

        if (totalKilos > 10000) {
            if (!confirm(`⚠️ ALERTA DE CAPACIDAD:\n\nEl total acumulado de la recolección es de ${formatKilosDisplay(totalKilos)} Kg (${(totalKilos/1000).toFixed(1)} toneladas).\n\n¿Confirmas que este pesaje total es correcto?`)) {
                return;
            }
        }

        const btnSave = document.getElementById('btn-save-admin-edit');
        if (btnSave) {
            btnSave.disabled = true;
            btnSave.innerHTML = '⏳ Guardando...';
        }

        try {
            const updatedData = {
                conductor: aNombrePropio(conductor),
                ruta: homologarRuta(ruta),
                proveedor: homologarNombreProveedor(proveedor),
                punto: homologarNombrePunto(punto),
                sucursal: homologarNombrePunto(punto),
                fecha: fecha,
                observaciones: observaciones,
                productos: productos,
                totalKilos: totalKilos,
                totalAtados: totalAtados,
                modificadoEn: new Date().toLocaleString(),
                modificadoPor: 'Administrador'
            };

            // 1. Actualizar en Firebase Firestore
            if (docId) {
                await db.collection('recolecciones').doc(docId).update(updatedData);
            }

            // 2. Actualizar en cache de registros Admin
            const idx = adminRecordsCache.findIndex(r => (docId && r._docId === docId) || (localId && (r.id === localId || r._docId === localId)));
            if (idx !== -1) {
                Object.assign(adminRecordsCache[idx], updatedData);
            }

            // 3. Actualizar respaldo local en localStorage
            try {
                let savedBackup = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
                const bIdx = savedBackup.findIndex(r => (docId && r._docId === docId) || (localId && (r.id === localId || r._docId === localId)));
                if (bIdx !== -1) {
                    Object.assign(savedBackup[bIdx], updatedData);
                    localStorage.setItem('recolecciones_backup', JSON.stringify(savedBackup));
                }
            } catch(e) {}

            // 4. Sincronizar actualización con Google Sheets (POST prioritario con fallback condicional a GET)
            if (GOOGLE_SHEETS_WEBHOOK_URL && GOOGLE_SHEETS_WEBHOOK_URL.trim() !== '') {
                const payloadParam = encodeURIComponent(JSON.stringify({ ...updatedData, id: localId || docId, action: 'updateRecoleccion' }));
                let postOk = false;
                try {
                    const resPost = await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                        body: `action=updateRecoleccion&payload=${payloadParam}`
                    });
                    if (resPost && resPost.ok) {
                        postOk = true;
                    }
                } catch (errPost) {
                    console.warn("Sync Sheets edit POST falló, usando fallback GET:", errPost);
                }
                if (!postOk) {
                    try {
                        await fetch(GOOGLE_SHEETS_WEBHOOK_URL + '?action=updateRecoleccion&payload=' + payloadParam, { method: 'GET' });
                    } catch (errGet) {
                        console.warn("Sync Sheets edit GET fallback err:", errGet);
                    }
                }
            }

            // 5. Re-renderizar tabla de Administrador
            renderRecordsInTable(adminRecordsCache, document.getElementById('admin-table-body'));

            modal.style.display = 'none';
            alert("✅ Recolección corregida exitosamente.\n\nLos cambios ya están reflejados en el sistema y en los soportes oficiales.");
        } catch (err) {
            console.error("Error al actualizar recolección:", err);
            alert("Hubo un error al guardar los cambios: " + err.message);
        } finally {
            if (btnSave) {
                btnSave.disabled = false;
                btnSave.innerHTML = '💾 Guardar Corrección';
            }
        }
    });
}

// ==============================================================================
// VERIFICAR SI YA EXISTE PESAJE / CARGA REGISTRADA HOY PARA UN PUNTO (v1.8.1)
// ==============================================================================
function verificarPesajePrevioHoy(proveedor, punto) {
    try {
        const norm = (t) => String(t || '').normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
        const provNorm = norm(proveedor);
        const puntNorm = norm(punto);
        if (!provNorm || !puntNorm) return false;

        // 1. Pesaje en curso en memoria activa del formulario
        if (typeof collectedProducts !== 'undefined' && Array.isArray(collectedProducts) && collectedProducts.length > 0) {
            const curProvSel = document.getElementById('proveedor');
            const curProv = norm(curProvSel?.value || curProvSel?.options[curProvSel.selectedIndex]?.text || '');
            const curPunto = norm(typeof obtenerPuntoSeleccionado === 'function' ? obtenerPuntoSeleccionado() : '');
            const matchCurProv = (curProv === provNorm || curProv.includes(provNorm) || provNorm.includes(curProv));
            const matchCurPunto = (curPunto === puntNorm || curPunto.includes(puntNorm) || puntNorm.includes(curPunto));
            if (matchCurProv && matchCurPunto) {
                return true;
            }
        }

        const now = new Date();
        const todayDay = now.getDate();
        const todayMonth = now.getMonth();
        const todayYear = now.getFullYear();

        const esRegistroHoyConCarga = (r) => {
            if (!r) return false;
            const d = parseFechaRecoleccion(r.fecha || r.timestamp);
            if (isNaN(d.getTime()) || d.getTime() === 0) return false;
            if (d.getDate() !== todayDay || d.getMonth() !== todayMonth || d.getFullYear() !== todayYear) {
                return false;
            }

            const rProv = norm(r.proveedor);
            const rPunt = norm(r.sucursal || r.punto);
            const matchProv = (rProv === provNorm || rProv.includes(provNorm) || provNorm.includes(rProv));
            const matchPunt = (rPunt === puntNorm || rPunt.includes(puntNorm) || puntNorm.includes(rPunt));
            if (!matchProv || !matchPunt) return false;

            // Ignorar si es novedad o visita fallida (0 kg)
            const esNov = r.tipo === 'Novedad' || String(r.id || '').startsWith('NOV-') || r.estado === 'Visita Fallida' || r.estado === 'Servicio Cancelado';
            if (esNov) return false;

            let kilos = 0;
            let atados = 0;
            if (typeof calcularTotalesRecoleccion === 'function') {
                const calcs = calcularTotalesRecoleccion(r.productos, r.totalKilos, r.producto);
                kilos = calcs.totalKilos || 0;
                atados = (r.totalAtados && Number(r.totalAtados)) || calcs.totalAtados || 0;
            } else {
                kilos = typeof r.totalKilos === 'number' ? r.totalKilos : (parseFloat(r.totalKilos) || 0);
                atados = Number(r.totalAtados) || 0;
            }

            return (kilos > 0 || atados > 0 || r.estado === 'Sincronizado');
        };

        // 2. Verificar en LocalStorage (recolecciones_backup)
        const localBackup = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
        if (localBackup.some(esRegistroHoyConCarga)) {
            return true;
        }

        // 3. Verificar en registros admin / memoria si existen
        if (typeof adminRecordsCache !== 'undefined' && Array.isArray(adminRecordsCache)) {
            if (adminRecordsCache.some(esRegistroHoyConCarga)) {
                return true;
            }
        }

        return false;
    } catch (e) {
        console.warn("⚠️ Error en verificarPesajePrevioHoy:", e);
        return false;
    }
}

// ==============================================================================
// MÓDULO DE REPORTE DE NOVEDADES Y VISITAS FALLIDAS (v1.4.2)
// ==============================================================================
function initNovedadesModal() {
    const btnAbrirModal = document.getElementById('btn-abrir-modal-novedad');
    const modal = document.getElementById('modal-novedad');
    const btnCerrar = document.getElementById('btn-cerrar-modal-novedad');
    const btnCancelar = document.getElementById('btn-cancelar-novedad');
    const formNovedad = document.getElementById('form-novedad');
    const causalSelect = document.getElementById('novedad-causal');
    const fotoInput = document.getElementById('novedad-foto-input');
    const btnTomarFoto = document.getElementById('btn-tomar-foto-novedad');
    const previewBox = document.getElementById('novedad-preview-box');
    const previewImg = document.getElementById('novedad-preview-img');
    const btnCambiarFoto = document.getElementById('btn-cambiar-foto-novedad');
    const gpsBadge = document.getElementById('novedad-gps-badge');
    const obsTextarea = document.getElementById('novedad-observaciones');
    const btnGuardar = document.getElementById('btn-guardar-novedad');

    const resumenProv = document.getElementById('novedad-resumen-proveedor');
    const resumenPunto = document.getElementById('novedad-resumen-punto');
    const resumenRuta = document.getElementById('novedad-resumen-ruta');
    const resumenCond = document.getElementById('novedad-resumen-conductor');

    if (!btnAbrirModal || !modal || !formNovedad) return;

    capturedNovedadPhoto = capturedNovedadPhoto || null;

    const actualizarVistaEvidenciaSegunCausal = (causal) => {
        const ayudaFoto = document.getElementById('novedad-foto-ayuda');
        const fotoLabel = document.getElementById('novedad-foto-label');
        if (causal === 'Cliente Cancela Servicio') {
            if (ayudaFoto) {
                ayudaFoto.textContent = 'ℹ️ Para cancelación antes de arribo, puede adjuntar captura de la llamada/mensaje o ingresar una nota explicativa abajo.';
                ayudaFoto.style.display = 'block';
                ayudaFoto.style.color = '#0284c7';
            }
            if (fotoLabel) fotoLabel.innerHTML = '📸 Captura / Foto <span style="font-size: 0.75rem; color: #64748b; font-weight: normal;">(Opcional con nota)</span>';
        } else {
            if (ayudaFoto) {
                ayudaFoto.textContent = 'Tome una foto clara del local cerrado, vía, báscula o motivo que impidió la recolección.';
                ayudaFoto.style.display = 'block';
                ayudaFoto.style.color = '#64748b';
            }
            if (fotoLabel) fotoLabel.innerHTML = '📸 Foto de Constancia / Evidencia <span style="color: #ef4444;">*</span>';
        }
    };

    causalSelect?.addEventListener('change', () => {
        const causal = causalSelect.value;
        const provName = resumenProv?.textContent || '';
        const puntoName = resumenPunto?.textContent || '';

        if (causal === 'Cliente Cancela Servicio') {
            if (verificarPesajePrevioHoy(provName, puntoName)) {
                alert("⚠️ No se puede cancelar el servicio: El vehículo ya arribó o ya existe una recolección registrada para este punto hoy.");
                causalSelect.value = '';
                actualizarVistaEvidenciaSegunCausal('');
                return;
            }
            actualizarVistaEvidenciaSegunCausal(causal);
        } else {
            actualizarVistaEvidenciaSegunCausal(causal);
        }
    });

    const cerrarModal = () => {
        modal.style.display = 'none';
        actualizarVistaEvidenciaSegunCausal('');
        if (!isRestoringOrResettingDraft && typeof guardarBorradorRecoleccionEnCurso === 'function') {
            guardarBorradorRecoleccionEnCurso();
        }
    };

    btnCerrar?.addEventListener('click', cerrarModal);
    btnCancelar?.addEventListener('click', cerrarModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) cerrarModal();
    });

    // Abrir Modal con validaciones previas de la recolección
    btnAbrirModal.addEventListener('click', () => {
        // 1. Validar Conductor
        const conductorSel = document.getElementById('conductor');
        const conductorName = conductorSel?.options[conductorSel.selectedIndex]?.text || conductorSel?.value || '';
        if (!conductorSel || !conductorSel.value) {
            if (conductorSel) {
                conductorSel.classList.add('input-error');
                conductorSel.focus();
                conductorSel.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            alert("⚠️ Por favor seleccione el Conductor antes de registrar una novedad.");
            return;
        }
        conductorSel.classList.remove('input-error');

        // 2. Validar Ruta
        const rutaSel = document.getElementById('ruta');
        let rutaName = rutaSel?.value || '';
        if (!rutaSel || !rutaSel.value) {
            if (rutaSel) {
                rutaSel.classList.add('input-error');
                rutaSel.focus();
                rutaSel.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            alert("⚠️ Por favor seleccione la Ruta de Recolección antes de registrar una novedad.");
            return;
        }
        rutaSel.classList.remove('input-error');
        if (rutaSel.value === 'OTRA') {
            rutaName = document.getElementById('custom-ruta')?.value.trim() || 'Otra Ruta';
        } else if (rutaSel.selectedIndex >= 0) {
            rutaName = rutaSel.value;
        }

        // 3. Validar Proveedor
        const provSel = document.getElementById('proveedor');
        let provName = provSel?.value || '';
        if (!provSel || !provSel.value) {
            if (provSel) {
                provSel.classList.add('input-error');
                provSel.focus();
                provSel.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            alert("⚠️ Por favor seleccione el Proveedor / Razón Social antes de registrar una novedad.");
            return;
        }
        provSel.classList.remove('input-error');
        if (provSel.value === 'OTRO') {
            provName = document.getElementById('custom-proveedor')?.value.trim() || 'Otro Proveedor';
        } else if (provSel.selectedIndex >= 0) {
            provName = provSel.value;
        }
        provName = homologarNombreProveedor(provName);

        // 4. Validar Punto / Sucursal obligatorio
        if (!validarPuntoObligatorio(true)) {
            return;
        }
        const puntoName = obtenerPuntoSeleccionado();

        // 4.1 Validación estricta de coherencia Ruta <-> Proveedor <-> Punto (v1.9.16)
        const esProvManualNov = provSel.value === 'OTRO';
        const esSucManualNov = document.getElementById('sucursal')?.value === 'OTRA_SUCURSAL';
        const checkCoherenciaNov = validarCoherenciaRutaProveedorPunto(rutaName, provName, puntoName, esProvManualNov, esSucManualNov);
        if (!checkCoherenciaNov.ok) {
            alert(checkCoherenciaNov.mensaje);
            return;
        }

        // Rellenar resumen en el modal
        if (resumenProv) resumenProv.textContent = provName;
        if (resumenPunto) resumenPunto.textContent = puntoName;
        if (resumenRuta) resumenRuta.textContent = rutaName;
        if (resumenCond) resumenCond.textContent = conductorName;

        // Resetear campos del modal
        if (causalSelect) causalSelect.selectedIndex = 0;
        if (obsTextarea) obsTextarea.value = '';
        capturedNovedadPhoto = null;
        if (fotoInput) fotoInput.value = '';
        if (previewBox) previewBox.style.display = 'none';
        if (previewImg) previewImg.src = '';
        if (btnTomarFoto) btnTomarFoto.style.display = 'flex';
        actualizarVistaEvidenciaSegunCausal('');

        // Verificación de GPS en vivo
        if (gpsBadge) {
            gpsBadge.textContent = '🔄 Verificando GPS...';
            gpsBadge.style.color = '#0284c7';
            gpsBadge.style.background = '#e0f2fe';
        }
        obtenerUbicacionGpsActual().then(coords => {
            if (gpsBadge) {
                if (coords && coords !== '0') {
                    gpsBadge.textContent = '📍 GPS listo';
                    gpsBadge.style.color = '#059669';
                    gpsBadge.style.background = '#ecfdf5';
                } else {
                    gpsBadge.textContent = '📍 GPS aproximado';
                    gpsBadge.style.color = '#d97706';
                    gpsBadge.style.background = '#fef3c7';
                }
            }
        });

        // Abrir modal
        modal.style.display = 'flex';
        if (typeof guardarBorradorRecoleccionEnCurso === 'function') {
            guardarBorradorRecoleccionEnCurso();
        }
    });

    // Control de Captura de Fotografía
    const abrirCamaraNovedad = () => {
        marcarCapturaCamaraActiva(true, 'novedad');
        if (fotoInput) {
            fotoInput.value = '';
            fotoInput.click();
        }
    };
    if (btnTomarFoto) {
        btnTomarFoto.addEventListener('click', abrirCamaraNovedad);
    }
    if (btnCambiarFoto) {
        btnCambiarFoto.addEventListener('click', abrirCamaraNovedad);
    }

    fotoInput?.addEventListener('change', async (event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) {
            marcarCapturaCamaraActiva(false);
            return;
        }
        try {
            const compressedDataUrl = await comprimirImagenDesdeArchivo(file, 960, 0.72);
            aplicarFotoEnInterfaz('novedad', compressedDataUrl);
            if (typeof guardarBorradorRecoleccionEnCurso === 'function') {
                guardarBorradorRecoleccionEnCurso();
            }
        } catch (errNov) {
            console.warn('⚠️ Error procesando foto de novedad:', errNov);
            alert('No se pudo procesar la fotografía de la novedad. Por favor intente nuevamente.');
        } finally {
            marcarCapturaCamaraActiva(false);
        }
    });

    // Envío del Formulario de Novedad
    formNovedad.addEventListener('submit', async (e) => {
        e.preventDefault();

        const causal = causalSelect?.value || '';
        if (!causal) {
            alert("⚠️ Por favor seleccione la causal de la novedad.");
            causalSelect?.focus();
            return;
        }

        const esCancelacionCliente = (causal === 'Cliente Cancela Servicio');
        const provSel = document.getElementById('proveedor');
        let provName = '';
        if (provSel?.value === 'OTRO') {
            provName = document.getElementById('custom-proveedor')?.value.trim() || 'Otro Proveedor';
        } else if (provSel && provSel.selectedIndex >= 0) {
            const selectedOpt = provSel.options[provSel.selectedIndex];
            provName = selectedOpt ? (selectedOpt.value || selectedOpt.text) : provSel.value;
        }
        provName = removerEmojisDecorativos(homologarNombreProveedor(provName));
        const puntoName = obtenerPuntoSeleccionado();

        // Regla de negocio: "Cliente Cancela Servicio" sólo antes de arribo / pesaje
        if (esCancelacionCliente) {
            if (verificarPesajePrevioHoy(provName, puntoName)) {
                alert("⚠️ No se puede cancelar el servicio: El vehículo ya arribó o ya existe una recolección registrada para este punto hoy.");
                causalSelect.value = '';
                actualizarVistaEvidenciaSegunCausal('');
                return;
            }
            const obsUserCheck = (obsTextarea?.value || '').trim();
            if (!capturedNovedadPhoto && !obsUserCheck) {
                alert("⚠️ Para 'Cliente Cancela Servicio', adjunte captura del mensaje/llamada o ingrese una nota explicativa en el campo de Observaciones.");
                obsTextarea?.focus();
                return;
            }
        } else {
            // Regla estricta sin regresiones: Foto obligatoria para todas las demás novedades
            if (!capturedNovedadPhoto) {
                alert("⚠️ Es obligatorio tomar o adjuntar una foto de constancia / evidencia para registrar la visita fallida.");
                return;
            }
        }

        const spinner = btnGuardar?.querySelector('.spinner');
        const textSpan = btnGuardar?.querySelector('.btn-text-content');
        if (spinner) spinner.style.display = 'inline-block';
        if (textSpan) textSpan.textContent = ' Guardando Novedad...';
        if (btnGuardar) btnGuardar.disabled = true;

        try {
            const recordId = 'NOV-' + Date.now() + '-' + Math.floor(1000 + Math.random() * 9000);
            const tsNow = Date.now();
            const obsUser = (obsTextarea?.value || '').trim();
            const observacionesFinal = obsUser ? `${causal}: ${obsUser}` : causal;

            const conductorSel = document.getElementById('conductor');
            const conductorName = conductorSel?.options[conductorSel.selectedIndex]?.text || conductorSel?.value || '';

            const rutaSel = document.getElementById('ruta');
            let rutaName = rutaSel?.value || '';
            if (rutaSel?.value === 'OTRA') {
                rutaName = document.getElementById('custom-ruta')?.value.trim() || 'Otra Ruta';
            } else if (rutaSel && rutaSel.selectedIndex >= 0) {
                rutaName = rutaSel.value;
            }

            const ubicacionGps = await obtenerUbicacionGpsActual();

            const fechaTexto = (() => {
                const now = new Date();
                const d = now.getDate();
                const m = now.getMonth() + 1;
                const y = now.getFullYear();
                const hh = String(now.getHours()).padStart(2, '0');
                const mm = String(now.getMinutes()).padStart(2, '0');
                const ss = String(now.getSeconds()).padStart(2, '0');
                return d + '/' + m + '/' + y + ' ' + hh + ':' + mm + ':' + ss;
            })();

            const esModoTester = esConductorTester(conductorName);

            // Subir evidencia a Firebase Storage si hay foto e internet (omitido en Modo Tester)
            let fotoURL = capturedNovedadPhoto || '';
            if (!esModoTester && capturedNovedadPhoto && navigator.onLine) {
                try {
                    fotoURL = await subirEvidenciaNovedadAStorage(capturedNovedadPhoto, recordId);
                } catch (eStorage) {
                    console.warn("Storage upload failed, keeping base64/local:", eStorage);
                }
            }

            const estadoNovedad = esCancelacionCliente ? 'Servicio Cancelado' : 'Visita Fallida';
            const productoNombre = esCancelacionCliente ? 'Visita Fallida: Cliente Cancela Servicio' : `Visita Fallida: ${causal}`;

            const dataNovedad = {
                id: recordId,
                timestamp: tsNow,
                tipo: 'Novedad',
                conductor: aNombrePropio(conductorName),
                ruta: homologarRuta(rutaName),
                proveedor: homologarNombreProveedor(provName),
                sucursal: homologarNombrePunto(puntoName),
                punto: homologarNombrePunto(puntoName),
                causal: causal,
                productos: [{
                    producto: productoNombre,
                    kilos: 0
                }],
                totalKilos: 0,
                observaciones: observacionesFinal,
                ubicacionGps: ubicacionGps,
                foto: fotoURL,
                firma: fotoURL, // Compatibilidad con comprobante y vista previa
                fecha: fechaTexto,
                estado: navigator.onLine ? estadoNovedad : 'Offline'
            };

            // 1. Guardar en respaldo local (LocalStorage) solo para conductores productivos
            if (!esModoTester) {
                let savedBackup = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
                const dataNovedadBackup = {
                    ...dataNovedad,
                    sync_sheets: false,
                    sync_sheets_at: null
                };
                savedBackup.unshift(dataNovedadBackup);
                localStorage.setItem('recolecciones_backup', JSON.stringify(savedBackup));
            }

            // 2. Enviar a Google Sheets vía webhook en segundo plano
            if (GOOGLE_SHEETS_WEBHOOK_URL && GOOGLE_SHEETS_WEBHOOK_URL.trim() !== '') {
                if (esModoTester) {
                    enviarAGoogleSheets({ ...dataNovedad })
                        .then(() => {
                            console.log("🧪 [Modo Tester] Novedad enviada solo a Google Sheets (omitida de Firestore, Storage y cola local).");
                        })
                        .catch(e => console.warn("🧪 [Modo Tester] Error enviando novedad de prueba a Sheets:", e));
                } else {
                    enviarAGoogleSheets({ ...dataNovedad }).then(ok => {
                        if (ok) {
                            try {
                                let curBackup = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
                                const idx = curBackup.findIndex(r => r.id === dataNovedad.id);
                                if (idx !== -1) {
                                    curBackup[idx].sync_sheets = true;
                                    curBackup[idx].sync_sheets_at = Date.now();
                                    curBackup[idx].estado = estadoNovedad;
                                    localStorage.setItem('recolecciones_backup', JSON.stringify(curBackup));
                                }
                            } catch(e) {}
                        }
                    }).catch(e => console.warn("Error enviando novedad a Sheets (se reintentará en auto-sync):", e));
                }
            }

            // 3. Guardar en Firestore solo para conductores productivos (omitido en Modo Tester)
            if (!esModoTester) {
                try {
                    const firestorePromise = db.collection('recolecciones').doc(recordId).set({ ...dataNovedad });
                    const timeoutPromise = new Promise((_, reject) => 
                        setTimeout(() => reject(new Error("Timeout guardando novedad en Firebase")), 4000)
                    );
                    await Promise.race([firestorePromise, timeoutPromise]);
                    console.log("✅ Novedad guardada exitosamente en Firestore");
                } catch (fsErr) {
                    console.warn("⚠️ Firestore demoró o falló, novedad respaldada en local y Sheets:", fsErr);
                }
            }

            // Cerrar modal de novedad y limpiar borrador
            isRestoringOrResettingDraft = true;
            try {
                aplicarFotoEnInterfaz('novedad', null);
                cerrarModal();

                // Limpiar selector de punto y proveedor en formulario principal para el siguiente cliente
                resetearDropdownSucursal("Primero seleccione un proveedor");
                const provSelect = document.getElementById('proveedor');
                if (provSelect) provSelect.selectedIndex = 0;
                const customProvGroup = document.getElementById('custom-proveedor-group');
                if (customProvGroup) customProvGroup.style.display = 'none';
                const customSucGroup = document.getElementById('custom-sucursal-group');
                if (customSucGroup) customSucGroup.style.display = 'none';
                limpiarCamposFacturaCaribe();
                actualizarVisibilidadFacturaCaribe();
                isCameraCaptureInProgress = false;
                lastCameraOpenTimestamp = 0;
                limpiarBorradorRecoleccionEnCurso();
            } finally {
                isRestoringOrResettingDraft = false;
            }

            // Mostrar Comprobante Digital Modal al conductor con opción de WhatsApp
            mostrarComprobanteDigital({ ...dataNovedad });

        } catch (err) {
            console.error("Error al registrar novedad:", err);
            alert("Hubo un error al registrar la novedad. Por favor verifique e intente nuevamente.");
        } finally {
            if (spinner) spinner.style.display = 'none';
            if (textSpan) textSpan.textContent = '💾 Registrar Novedad (0 Kg)';
            if (btnGuardar) btnGuardar.disabled = false;
        }
    });
}

// ==============================================================================
// PERSISTENCIA AUTOMÁTICA DE BORRADOR Y BLINDAJE ANTI-REINICIO EN CÁMARA (v1.9.14)
// ==============================================================================
const PROTEINAGRO_DRAFT_STORAGE_KEY = 'proteinagro_draft_recoleccion';
const PROTEINAGRO_DRAFT_TTL_MS = 12 * 60 * 60 * 1000;
let draftSaveDebounceTimer = null;
let isRestoringOrResettingDraft = false;
let draftRestoredThisBoot = false;

function limpiarBorradorRecoleccionEnCurso() {
    if (draftSaveDebounceTimer) {
        clearTimeout(draftSaveDebounceTimer);
        draftSaveDebounceTimer = null;
    }
    try {
        localStorage.removeItem(PROTEINAGRO_DRAFT_STORAGE_KEY);
    } catch (e) {}
}

function programarGuardadoBorradorRecoleccion(delayMs = 250) {
    if (isRestoringOrResettingDraft) return;
    if (draftSaveDebounceTimer) clearTimeout(draftSaveDebounceTimer);
    draftSaveDebounceTimer = setTimeout(() => {
        draftSaveDebounceTimer = null;
        guardarBorradorRecoleccionEnCurso();
    }, delayMs);
}

function guardarBorradorRecoleccionEnCurso(cameraTarget = '') {
    if (isRestoringOrResettingDraft) return false;
    try {
        const drvView = document.getElementById('driver-view');
        const driverActivo = CURRENT_LOGGED_DRIVER ||
            sessionStorage.getItem('proteinagro_current_driver') ||
            localStorage.getItem('proteinagro_current_driver') || '';
        if (!driverActivo) return false;
        if (drvView && (drvView.style.display === 'none' || window.getComputedStyle(drvView).display === 'none')) {
            return false;
        }

        const rutaVal = document.getElementById('ruta')?.value || '';
        const customRutaVal = document.getElementById('custom-ruta')?.value || '';
        const provVal = document.getElementById('proveedor')?.value || '';
        const customProvVal = document.getElementById('custom-proveedor')?.value || '';
        const sucVal = document.getElementById('sucursal')?.value || '';
        const customSucVal = document.getElementById('custom-sucursal')?.value || '';
        const kilosVal = document.getElementById('kilos')?.value || '';
        const facturaNumVal = document.getElementById('factura-numero')?.value || '';
        const facturaVal = document.getElementById('factura-valor')?.value || '';
        const obsVal = document.getElementById('observaciones')?.value || '';

        const modalNov = document.getElementById('modal-novedad');
        const novedadAbierta = Boolean(modalNov && modalNov.style.display !== 'none' && modalNov.style.display !== '');
        const novedadCausal = document.getElementById('novedad-causal')?.value || '';
        const novedadObs = document.getElementById('novedad-observaciones')?.value || '';

        const tieneContenido = Boolean(
            rutaVal ||
            (provVal && provVal !== 'TODOS') ||
            sucVal ||
            customRutaVal.trim() ||
            customProvVal.trim() ||
            customSucVal.trim() ||
            (Array.isArray(collectedProducts) && collectedProducts.length > 0) ||
            currentProduct ||
            kilosVal.trim() ||
            facturaNumVal.trim() ||
            facturaVal.trim() ||
            obsVal.trim() ||
            capturedFacturaPhoto ||
            capturedSoportePhoto ||
            capturedNovedadPhoto ||
            novedadAbierta ||
            cameraTarget
        );

        if (!tieneContenido) {
            limpiarBorradorRecoleccionEnCurso();
            return false;
        }

        const draft = {
            version: 1,
            updatedAt: Date.now(),
            cameraTarget: cameraTarget || '',
            conductor: aNombrePropio(driverActivo),
            ruta: rutaVal,
            customRuta: customRutaVal,
            proveedor: provVal,
            customProveedor: customProvVal,
            sucursal: sucVal,
            customSucursal: customSucVal,
            mostrarTodosProductos: typeof MOSTRAR_TODOS_LOS_PRODUCTOS !== 'undefined' ? Boolean(MOSTRAR_TODOS_LOS_PRODUCTOS) : false,
            collectedProducts: Array.isArray(collectedProducts) ? collectedProducts.map(p => ({ ...p })) : [],
            currentProduct: currentProduct || null,
            kilos: kilosVal,
            facturaNumero: facturaNumVal,
            facturaValor: facturaVal,
            observaciones: obsVal,
            capturedSoporteTipo: capturedSoporteTipo || 'Báscula / Reloj',
            capturedFacturaPhoto: capturedFacturaPhoto || null,
            capturedSoportePhoto: capturedSoportePhoto || null,
            novedadModalOpen: novedadAbierta,
            novedadCausal: novedadCausal,
            novedadObs: novedadObs,
            capturedNovedadPhoto: capturedNovedadPhoto || null
        };

        try {
            localStorage.setItem(PROTEINAGRO_DRAFT_STORAGE_KEY, JSON.stringify(draft));
            return true;
        } catch (quotaErr) {
            console.warn('⚠️ Cuota localStorage alcanzada al respaldar fotos en borrador; guardando campos y materias sin fotos:', quotaErr);
            const draftSinFotos = {
                ...draft,
                capturedFacturaPhoto: null,
                capturedSoportePhoto: null,
                capturedNovedadPhoto: null,
                fotosOmitidasPorCuota: true
            };
            try {
                localStorage.setItem(PROTEINAGRO_DRAFT_STORAGE_KEY, JSON.stringify(draftSinFotos));
                return true;
            } catch (e2) {
                return false;
            }
        }
    } catch (e) {
        console.warn('⚠️ Aviso guardando borrador de recolección:', e);
        return false;
    }
}

function asignarValorSelectConRespaldo(selectEl, targetVal, normFn, insertarAntesDeVal, permitirInyectarSiFalta = true) {
    if (!selectEl || !targetVal) return false;
    for (let i = 0; i < selectEl.options.length; i++) {
        if (selectEl.options[i].value === targetVal) {
            selectEl.selectedIndex = i;
            return true;
        }
    }
    if (typeof normFn === 'function' && targetVal !== insertarAntesDeVal && targetVal !== 'TODOS') {
        const targetNorm = normFn(targetVal);
        for (let i = 0; i < selectEl.options.length; i++) {
            const optVal = selectEl.options[i].value;
            if (optVal && optVal !== insertarAntesDeVal && optVal !== 'TODOS' && normFn(optVal) === targetNorm) {
                selectEl.selectedIndex = i;
                return true;
            }
        }
    }
    if (!permitirInyectarSiFalta) return false;
    const opt = document.createElement('option');
    opt.value = targetVal;
    opt.textContent = targetVal;
    const refOpt = insertarAntesDeVal
        ? Array.from(selectEl.options).find(o => o.value === insertarAntesDeVal)
        : null;
    if (refOpt) {
        selectEl.insertBefore(opt, refOpt);
    } else {
        selectEl.appendChild(opt);
    }
    selectEl.value = targetVal;
    return true;
}

function restaurarBorradorRecoleccionEnCurso() {
    let raw = null;
    try {
        raw = localStorage.getItem(PROTEINAGRO_DRAFT_STORAGE_KEY);
    } catch (e) {}
    if (!raw) return false;

    let draft = null;
    try {
        draft = JSON.parse(raw);
    } catch (e) {
        limpiarBorradorRecoleccionEnCurso();
        return false;
    }
    if (!draft || typeof draft !== 'object') return false;

    if (!draft.updatedAt || (Date.now() - Number(draft.updatedAt)) > PROTEINAGRO_DRAFT_TTL_MS) {
        limpiarBorradorRecoleccionEnCurso();
        return false;
    }

    const driverActivo = CURRENT_LOGGED_DRIVER ||
        sessionStorage.getItem('proteinagro_current_driver') ||
        localStorage.getItem('proteinagro_current_driver') || '';
    if (draft.conductor && driverActivo && normalizarClaveTarifa(draft.conductor) !== normalizarClaveTarifa(driverActivo)) {
        return false;
    }

    isRestoringOrResettingDraft = true;
    try {
        const rutaEl = document.getElementById('ruta');
        const customRutaGrp = document.getElementById('custom-ruta-group');
        const customRutaInp = document.getElementById('custom-ruta');
        const provEl = document.getElementById('proveedor');
        const customProvGrp = document.getElementById('custom-proveedor-group');
        const customProvInp = document.getElementById('custom-proveedor');
        const sucEl = document.getElementById('sucursal');
        const customSucGrp = document.getElementById('custom-sucursal-group');
        const customSucInp = document.getElementById('custom-sucursal');

        // 1. Restaurar Ruta
        if (rutaEl && draft.ruta) {
            asignarValorSelectConRespaldo(rutaEl, draft.ruta, normalizarClaveRuta, 'OTRA', true);
            populardropdownProveedoresPorRuta(rutaEl.value, false);
            renderizarCronogramaRuta(rutaEl.value);
            if (draft.ruta === 'OTRA') {
                if (customRutaGrp) customRutaGrp.style.display = 'block';
                if (customRutaInp) {
                    customRutaInp.required = true;
                    customRutaInp.value = draft.customRuta || '';
                }
            }
        }

        const esRutaEspecifica = Boolean(rutaEl && rutaEl.value && rutaEl.value !== 'OTRA');
        let proveedorRestaurado = false;

        // 2. Restaurar Proveedor (solo si pertenece a la ruta seleccionada)
        if (provEl && draft.proveedor && draft.proveedor !== 'TODOS') {
            const permiteManual = draft.proveedor === 'OTRO'
                ? (!esRutaEspecifica || validarCoherenciaRutaProveedorPunto(rutaEl.value, draft.customProveedor || '', draft.customSucursal || '', true, draft.sucursal === 'OTRA_SUCURSAL').ok)
                : false;
            if (draft.proveedor !== 'OTRO' || permiteManual) {
                proveedorRestaurado = asignarValorSelectConRespaldo(provEl, draft.proveedor, normalizarClaveTarifa, 'OTRO', !esRutaEspecifica);
            }
            if (proveedorRestaurado && provEl.value === 'OTRO') {
                if (customProvGrp) customProvGrp.style.display = 'block';
                if (customProvInp) {
                    customProvInp.required = true;
                    customProvInp.value = draft.customProveedor || '';
                }
                if (sucEl) {
                    sucEl.disabled = false;
                    sucEl.innerHTML = '<option value="OTRA_SUCURSAL" selected>➕ Otro Punto / Sucursal...</option>';
                }
                if (customSucGrp) customSucGrp.style.display = 'block';
                if (customSucInp) {
                    customSucInp.required = true;
                    customSucInp.value = draft.customSucursal || '';
                }
            } else if (proveedorRestaurado) {
                if (customProvGrp) customProvGrp.style.display = 'none';
                if (customProvInp) customProvInp.required = false;
                populardropdownSucursales(provEl.value, false);
            }
        }

        // 3. Restaurar Punto / Sucursal (solo si pertenece al proveedor en esa ruta)
        if (proveedorRestaurado && sucEl && draft.sucursal) {
            sucEl.disabled = false;
            const sucManualValida = draft.sucursal === 'OTRA_SUCURSAL'
                ? (!esRutaEspecifica || validarCoherenciaRutaProveedorPunto(rutaEl.value, provEl.value === 'OTRO' ? (draft.customProveedor || '') : provEl.value, draft.customSucursal || '', provEl.value === 'OTRO', true).ok)
                : false;
            if (draft.sucursal !== 'OTRA_SUCURSAL' || sucManualValida) {
                const sucRestaurada = asignarValorSelectConRespaldo(sucEl, draft.sucursal, normalizarClaveTarifa, 'OTRA_SUCURSAL', !esRutaEspecifica);
                if (sucRestaurada && sucEl.value === 'OTRA_SUCURSAL') {
                    if (customSucGrp) customSucGrp.style.display = 'block';
                    if (customSucInp) {
                        customSucInp.required = true;
                        customSucInp.value = draft.customSucursal || '';
                    }
                }
            }
        }

        // 4. Restaurar productos recolectados y selección actual
        MOSTRAR_TODOS_LOS_PRODUCTOS = Boolean(draft.mostrarTodosProductos);
        actualizarCatalogoProductosSegunSeleccion();

        if (Array.isArray(draft.collectedProducts) && draft.collectedProducts.length > 0) {
            collectedProducts = draft.collectedProducts.map(p => ({ ...p }));
            renderAddedProducts();
        }

        if (draft.currentProduct) {
            currentProduct = draft.currentProduct;
            const selProdInput = document.getElementById('producto-seleccionado');
            if (selProdInput) selProdInput.value = currentProduct;
            document.querySelectorAll('.product-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.value === currentProduct);
            });
            actualizarInterfazUnidadProducto(currentProduct);
            if (kilosGroup) kilosGroup.style.display = 'block';
        }

        if (kilosInput && draft.kilos) {
            kilosInput.value = draft.kilos;
            if (kilosGroup) kilosGroup.style.display = 'block';
            if (draft.currentProduct && esProductoAtado(draft.currentProduct)) {
                actualizarEstadoBotonesAtados(String(draft.kilos).trim());
            }
        }

        // 5. Visibilidad y campos de Factura Física (Caribe)
        actualizarVisibilidadFacturaCaribe();
        let provEfectivo = provEl ? provEl.value : '';
        if (provEfectivo === 'OTRO' && customProvInp) provEfectivo = customProvInp.value;
        if (esProveedorCaribe(provEfectivo)) {
            const numInp = document.getElementById('factura-numero');
            const valInp = document.getElementById('factura-valor');
            if (numInp && draft.facturaNumero) numInp.value = draft.facturaNumero;
            if (valInp && draft.facturaValor) valInp.value = draft.facturaValor;
            if (draft.capturedFacturaPhoto) {
                aplicarFotoEnInterfaz('factura', draft.capturedFacturaPhoto);
            }
            evaluarDiscrepanciaFacturaCaribe();
        }

        // 6. Evidencia fotográfica de pesaje en sitio
        if (draft.capturedSoporteTipo) {
            capturedSoporteTipo = draft.capturedSoporteTipo;
            document.querySelectorAll('.btn-tipo-evidencia').forEach(b => {
                b.classList.toggle('active', b.getAttribute('data-tipo') === capturedSoporteTipo);
            });
            const badgeTipo = document.getElementById('evidencia-tipo-badge');
            if (badgeTipo) badgeTipo.textContent = capturedSoporteTipo;
        }
        if (draft.capturedSoportePhoto) {
            aplicarFotoEnInterfaz('evidencia', draft.capturedSoportePhoto);
        }

        // 7. Observaciones
        const obsEl = document.getElementById('observaciones');
        if (obsEl && draft.observaciones) obsEl.value = draft.observaciones;

        // 8. Restaurar Modal de Novedades si estaba abierto antes de la recarga
        if (draft.novedadModalOpen) {
            const btnAbrirNov = document.getElementById('btn-abrir-modal-novedad');
            if (btnAbrirNov) btnAbrirNov.click();
            const causalEl = document.getElementById('novedad-causal');
            const novObsEl = document.getElementById('novedad-observaciones');
            if (causalEl && draft.novedadCausal) {
                causalEl.value = draft.novedadCausal;
                causalEl.dispatchEvent(new Event('change'));
            }
            if (novObsEl && draft.novedadObs) novObsEl.value = draft.novedadObs;
            if (draft.capturedNovedadPhoto) {
                aplicarFotoEnInterfaz('novedad', draft.capturedNovedadPhoto);
            }
        }

        const hayProgresoVisible = Boolean(
            (draft.collectedProducts && draft.collectedProducts.length > 0) ||
            draft.capturedFacturaPhoto ||
            draft.capturedSoportePhoto ||
            draft.capturedNovedadPhoto ||
            draft.facturaNumero ||
            draft.facturaValor ||
            draft.sucursal
        );
        if (hayProgresoVisible && !draftRestoredThisBoot) {
            draftRestoredThisBoot = true;
            if (typeof mostrarToastAutoSync === 'function') {
                mostrarToastAutoSync('🔄 Recolección en curso recuperada automáticamente');
            }
        }
        return true;
    } catch (errRest) {
        console.warn('⚠️ Error restaurando borrador en curso:', errRest);
        return false;
    } finally {
        isRestoringOrResettingDraft = false;
    }
}

function inicializarPersistenciaBorradorCampo() {
    const formRec = document.getElementById('recoleccion-form');
    if (formRec && !formRec.dataset.draftListenersAttached) {
        formRec.dataset.draftListenersAttached = 'true';
        formRec.addEventListener('change', () => {
            if (!isRestoringOrResettingDraft) guardarBorradorRecoleccionEnCurso();
        });
        formRec.addEventListener('input', () => {
            programarGuardadoBorradorRecoleccion(250);
        });
    }

    const productGrid = document.getElementById('product-grid');
    if (productGrid && !productGrid.dataset.draftListenerAttached) {
        productGrid.dataset.draftListenerAttached = 'true';
        productGrid.addEventListener('click', (e) => {
            if (e.target && e.target.closest('.product-btn')) {
                setTimeout(() => {
                    if (!isRestoringOrResettingDraft) guardarBorradorRecoleccionEnCurso();
                }, 0);
            }
        });
    }

    const quickSelector = document.getElementById('atados-quick-selector');
    if (quickSelector && !quickSelector.dataset.draftListenerAttached) {
        quickSelector.dataset.draftListenerAttached = 'true';
        quickSelector.addEventListener('click', (e) => {
            if (e.target && e.target.closest('.btn-quick-atado')) {
                setTimeout(() => {
                    if (!isRestoringOrResettingDraft) guardarBorradorRecoleccionEnCurso();
                }, 0);
            }
        });
    }

    const formNov = document.getElementById('form-novedad');
    if (formNov && !formNov.dataset.draftListenersAttached) {
        formNov.dataset.draftListenersAttached = 'true';
        formNov.addEventListener('change', () => {
            if (!isRestoringOrResettingDraft) guardarBorradorRecoleccionEnCurso();
        });
        formNov.addEventListener('input', () => {
            programarGuardadoBorradorRecoleccion(250);
        });
    }

    if (!window._proteinagroDraftLifecycleBound) {
        window._proteinagroDraftLifecycleBound = true;
        window.addEventListener('pagehide', () => {
            if (!isRestoringOrResettingDraft) guardarBorradorRecoleccionEnCurso();
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden' && !isRestoringOrResettingDraft) {
                guardarBorradorRecoleccionEnCurso();
            } else if (document.visibilityState === 'visible' && isCameraCaptureInProgress) {
                marcarCapturaCamaraActiva(false);
            }
        });
        window.addEventListener('focus', () => {
            if (isCameraCaptureInProgress) {
                marcarCapturaCamaraActiva(false);
            }
        });
    }
}

window.guardarBorradorRecoleccionEnCurso = guardarBorradorRecoleccionEnCurso;
window.restaurarBorradorRecoleccionEnCurso = restaurarBorradorRecoleccionEnCurso;
window.limpiarBorradorRecoleccionEnCurso = limpiarBorradorRecoleccionEnCurso;

// ==============================================================================
// PROTECCIÓN CONTRA RECARGA PWA DURANTE CAPTURA ACTIVA DEL CONDUCTOR (v1.9.14)
// ==============================================================================
let pendingAppReloadAfterSave = false;

function tieneCapturaActivaSinGuardar() {
    try {
        if (typeof isCameraCaptureInProgress !== 'undefined' && isCameraCaptureInProgress) {
            return true;
        }
        if (typeof lastCameraOpenTimestamp !== 'undefined' && lastCameraOpenTimestamp > 0 &&
            (Date.now() - lastCameraOpenTimestamp) < 60000) {
            return true;
        }
        const drvView = document.getElementById('driver-view');
        if (!drvView || drvView.style.display === 'none' || window.getComputedStyle(drvView).display === 'none') {
            return false;
        }
        if (typeof collectedProducts !== 'undefined' && Array.isArray(collectedProducts) && collectedProducts.length > 0) {
            return true;
        }
        if ((typeof capturedSoportePhoto !== 'undefined' && Boolean(capturedSoportePhoto)) ||
            (typeof capturedEvidenciaPhoto !== 'undefined' && Boolean(capturedEvidenciaPhoto))) {
            return true;
        }
        if (typeof capturedFacturaPhoto !== 'undefined' && Boolean(capturedFacturaPhoto)) {
            return true;
        }
        if (typeof capturedNovedadPhoto !== 'undefined' && Boolean(capturedNovedadPhoto)) {
            return true;
        }
        if ((typeof isDrawing !== 'undefined' && isDrawing) || (typeof hasSignatureDrawn !== 'undefined' && hasSignatureDrawn)) {
            return true;
        }
        const provVal = (document.getElementById('proveedor')?.value || '').trim();
        const sucVal = (document.getElementById('sucursal')?.value || '').trim();
        if ((provVal && provVal !== 'TODOS') || sucVal) {
            return true;
        }
        const kInput = document.getElementById('kilos');
        if (kInput && String(kInput.value || '').trim() !== '') {
            return true;
        }
        const factNum = document.getElementById('factura-numero');
        const factVal = document.getElementById('factura-valor');
        const obsEl = document.getElementById('observaciones');
        if ((factNum && String(factNum.value || '').trim() !== '') ||
            (factVal && String(factVal.value || '').trim() !== '') ||
            (obsEl && String(obsEl.value || '').trim() !== '')) {
            return true;
        }
        const modalVB = document.getElementById('modal-visto-bueno');
        if (modalVB && modalVB.style.display !== 'none' && modalVB.style.display !== '') {
            return true;
        }
        const modalNov = document.getElementById('modal-novedad');
        if (modalNov && modalNov.style.display !== 'none' && modalNov.style.display !== '') {
            return true;
        }
    } catch (e) {}
    return false;
}

function solicitarRecargaSeguraApp(motivo) {
    if (tieneCapturaActivaSinGuardar()) {
        pendingAppReloadAfterSave = true;
        console.log(`🛡️ Recarga diferida (${motivo}): captura en curso sin guardar.`);
        if (typeof mostrarToastAutoSync === 'function') {
            mostrarToastAutoSync('Actualización lista: se aplicará al terminar esta recolección');
        }
        return false;
    }
    console.log(`🔄 Aplicando actualización v1.9.19 (${motivo})...`);
    window.location.href = window.location.origin + window.location.pathname + '?v=1.9.19&t=' + Date.now();
    return true;
}

function inicializarServiceWorkerPWA() {
    if ('serviceWorker' in navigator) {
        let refreshing = false;

        const registrarSW = () => {
            navigator.serviceWorker.register('/sw.js?v=1.9.19')
                .then(reg => {
                    console.log('✅ Service Worker v1.9.19 activo (PWA instalable):', reg.scope);
                    reg.update();
                    
                    reg.onupdatefound = () => {
                        const installingWorker = reg.installing;
                        if (installingWorker) {
                            installingWorker.onstatechange = () => {
                                if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                    if (!refreshing && solicitarRecargaSeguraApp('nueva versión instalada')) {
                                        refreshing = true;
                                    }
                                }
                            };
                        }
                    };
                })
                .catch(err => console.warn('⚠️ Error registrando Service Worker:', err));
        };

        if (document.readyState === 'complete') {
            registrarSW();
        } else {
            window.addEventListener('load', registrarSW);
        }

        // Al cambiar de pestaña y volver a la app en PC, comprobar si hay actualización (nunca durante uso de cámara/captura)
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && navigator.onLine) {
                if (typeof isCameraCaptureInProgress !== 'undefined' && isCameraCaptureInProgress) return;
                if (typeof tieneCapturaActivaSinGuardar === 'function' && tieneCapturaActivaSinGuardar()) return;
                navigator.serviceWorker.getRegistration().then(reg => {
                    if (reg) reg.update();
                }).catch(() => {});
            }
        });

        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (!refreshing && solicitarRecargaSeguraApp('controllerchange')) {
                refreshing = true;
            }
        });

        navigator.serviceWorker.addEventListener('message', (event) => {
            if (event.data && event.data.action === 'RELOAD_PAGE') {
                if (!refreshing && solicitarRecargaSeguraApp('RELOAD_PAGE')) {
                    refreshing = true;
                }
            }
        });
    }
}

// Inicializar selectores dinámicos y catálogos al cargar el DOM
document.addEventListener('DOMContentLoaded', () => {
    // Registrar siempre Service Worker para asegurar actualizaciones futuras (incluso en pausa)
    inicializarServiceWorkerPWA();

    // Si la cuenta está en pausa, bloquear vistas y mostrar pantalla discreta sin tocar datos locales
    if (aplicarEstadoCuentaEnPausa()) {
        return;
    }

    // 1. Inicializar inmediatamente con catálogo base pre-cargado (0ms de latencia, 100% offline-ready)
    procesarPuntosRutasDinamicos(CATALOGO_PUNTOS_RUTAS_DEFAULT);
    renderDynamicProducts(DEFAULT_PRODUCTOS);
    
    // Cargar conductores activos de inmediato desde caché local o valores por defecto reales
    let initialDrivers = DEFAULT_CONDUCTORES;
    try {
        const cachedDrivers = localStorage.getItem('proteinagro_conductores_cache');
        if (cachedDrivers) {
            const parsed = JSON.parse(cachedDrivers);
            if (Array.isArray(parsed) && parsed.length > 0) {
                initialDrivers = parsed.map(d => {
                    const norm = aNombrePropio(d);
                    if (norm.toLowerCase() === 'carolina') return 'Carolina Becerra';
                    if (norm.toLowerCase() === 'daniela') return 'Daniela Marquez';
                    return norm;
                });
            }
        }
    } catch(e) {}
    renderDynamicDrivers(initialDrivers);

    renderDynamicRoutes(DEFAULT_RUTAS);
    initRutasYProveedores();
    initAdminSupportModal();
    initAdminEditModal();
    initAdminGestionTarifasModal();
    initNovedadesModal();
    inicializarSelectorAtados();
    inicializarModuloEvidenciaPesaje();
    inicializarModalVistoBueno();
    inicializarPersistenciaBorradorCampo();

    // 2. Sincronizar en segundo plano con Google Sheets si hay internet
    cargarCatalogosDinamicos();

    // 3. Restaurar sesión activa de conductor (sessionStorage o localStorage si Android mató la pestaña) y borrador en curso
    try {
        const savedRole = sessionStorage.getItem('proteinagro_role') || localStorage.getItem('proteinagro_role');
        const savedDriver = sessionStorage.getItem('proteinagro_current_driver') || localStorage.getItem('proteinagro_current_driver');
        if (savedDriver && savedRole !== 'admin') {
            entrarComoConductor(savedDriver);
            restaurarBorradorRecoleccionEnCurso();
        }
    } catch(e) {}
});

// ==============================================================================
// GESTOR DE INSTALACIÓN PWA (Botón "📲 Instalar Aplicación")
// ==============================================================================
let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const loginInstallBtn = document.getElementById('btn-pwa-install');
    const headerInstallBtn = document.getElementById('btn-pwa-install-header');
    if (loginInstallBtn) loginInstallBtn.style.display = 'flex';
    if (headerInstallBtn) headerInstallBtn.style.display = 'inline-flex';
    console.log('📲 PWA lista para ser instalada');
});

function handlePwaInstall() {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.then(({ outcome }) => {
            if (outcome === 'accepted') {
                console.log('✅ El usuario aceptó instalar ProteinAgro');
            }
            deferredInstallPrompt = null;
            document.querySelectorAll('#btn-pwa-install, #btn-pwa-install-header').forEach(b => b.style.display = 'none');
        });
    } else {
        alert('📲 Para instalar ProteinAgro en tu dispositivo:\n\n• En Android (Chrome): Toca los tres puntos (⋮) arriba a la derecha y selecciona "Instalar aplicación" o "Agregar a la pantalla principal".\n\n• En iPhone / iPad (Safari): Toca el botón Compartir (el cuadrado con la flecha hacia arriba 📤) y selecciona "Agregar a la pantalla de inicio".\n\n• En PC / Mac (Chrome / Edge): Haz clic en el ícono de instalar en la barra de direcciones (arriba a la derecha).');
    }
}

document.getElementById('btn-pwa-install')?.addEventListener('click', handlePwaInstall);
document.getElementById('btn-pwa-install-header')?.addEventListener('click', handlePwaInstall);

window.addEventListener('appinstalled', () => {
    console.log('🎉 ProteinAgro instalada con éxito como PWA nativa');
    document.querySelectorAll('#btn-pwa-install, #btn-pwa-install-header').forEach(b => b.style.display = 'none');
});


// ==============================================================================
// MODULO: CIERRE DIARIO Y EFICIENCIA DE RUTAS (ADMIN)
// ==============================================================================

function inicializarModuloCierreDiario() {
    const fechaInput = document.getElementById('cierre-fecha');
    const rutaSelect = document.getElementById('cierre-ruta');
    const btnGenerar = document.getElementById('btn-generar-cierre');
    const chkSoloDia = document.getElementById('cierre-solo-dia');

    if (!fechaInput || !rutaSelect || !btnGenerar) return;

    // Set today as default
    const tzOffset = (new Date()).getTimezoneOffset() * 60000;
    const localISOTime = (new Date(Date.now() - tzOffset)).toISOString().slice(0, 10);
    fechaInput.value = localISOTime;

    btnGenerar.addEventListener('click', generarCierreDiarioAdmin);

    if (chkSoloDia && !chkSoloDia._hasListener) {
        chkSoloDia._hasListener = true;
        chkSoloDia.addEventListener('change', () => {
            const fechaVal = fechaInput.value;
            const rutaVal = rutaSelect.value;
            if (fechaVal && rutaVal) {
                generarCierreDiarioAdmin();
            }
        });
    }
}

function actualizarSelectRutasCierre() {
    const rutaSelect = document.getElementById('cierre-ruta');
    if (!rutaSelect) return;
    
    // Extract unique routes from MATRIZ_PUNTOS_RUTAS
    const rutasUnicas = [...new Set(MATRIZ_PUNTOS_RUTAS.map(p => p.ruta))].filter(Boolean);
    rutasUnicas.sort((a, b) => {
        if (a.toLowerCase().includes('planta') && !b.toLowerCase().includes('planta')) return 1;
        if (!a.toLowerCase().includes('planta') && b.toLowerCase().includes('planta')) return -1;
        return a.localeCompare(b);
    });

    // Guardar selección actual
    const currentVal = rutaSelect.value;
    
    rutaSelect.innerHTML = '<option value="">Seleccione una ruta para evaluar...</option>';
    rutasUnicas.forEach(r => {
        const opt = document.createElement('option');
        opt.value = r;
        opt.textContent = obtenerEtiquetaRutaVisible(r, rutasUnicas);
        rutaSelect.appendChild(opt);
    });
    
    if (currentVal && rutasUnicas.includes(currentVal)) {
        rutaSelect.value = currentVal;
    }
}

// Evalúa si la frecuencia de un punto de recolección aplica para un día específico de la semana (0 = Domingo, 1 = Lunes, ..., 6 = Sábado)
function puntoAplicaParaDia(frecuencia, diaIdx) {
    if (!frecuencia || String(frecuencia).trim() === '') return true;
    const clean = String(frecuencia).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const dias = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
    const diaName = dias[diaIdx];

    if (clean.includes('lunes a sabado') || clean.includes('lunes - sabado') || clean.includes('diario') || clean.includes('todos los dias')) {
        return diaIdx >= 1 && diaIdx <= 6;
    }
    if (clean.includes('lunes a viernes') || clean.includes('lunes - viernes')) {
        return diaIdx >= 1 && diaIdx <= 5;
    }
    return clean.includes(diaName);
}

async function generarCierreDiarioAdmin() {
    const fechaStr = document.getElementById('cierre-fecha').value;
    const rutaStr = document.getElementById('cierre-ruta').value;
    const alertaInfo = document.getElementById('cierre-alerta-info');
    const badgeFuente = document.getElementById('cierre-fuente-badge');

    if (alertaInfo) {
        alertaInfo.style.display = 'none';
        alertaInfo.innerHTML = '';
    }

    if (!fechaStr || !rutaStr) {
        alert("Por favor seleccione una fecha y una ruta.");
        return;
    }

    const btn = document.getElementById('btn-generar-cierre');
    btn.disabled = true;
    btn.innerHTML = 'Auditando...';

    try {
        // Helper para normalizar texto (sin tildes, minúsculas, sin espacios/símbolos extra)
        const normTexto = (t) => String(t || '').normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
        const normProv = (t) => normTexto(typeof homologarNombreProveedor === 'function' ? homologarNombreProveedor(t) : t);
        const normPunt = (t) => normTexto(typeof homologarNombrePunto === 'function' ? homologarNombrePunto(t) : t);

        // Extraer componentes numéricos de la fecha seleccionada (YYYY-MM-DD)
        const [targetYear, targetMonth, targetDay] = fechaStr.split('-').map(Number);
        const rutaHomologadaBuscada = typeof homologarRuta === 'function' ? homologarRuta(rutaStr) : rutaStr;

        // Determinar día de la semana correspondiente a la fecha evaluada (12:00 mediodía para evitar desfases UTC)
        const fechaObj = new Date(targetYear, targetMonth - 1, targetDay, 12, 0, 0);
        const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const diaSemanaIndex = fechaObj.getDay();
        const diaSemanaNombre = diasSemana[diaSemanaIndex];

        // Detectar si la ruta evaluada pertenece a una familia con sub-rutas hermanas (ej. Ruta 2 Norte / Sur)
        const numBuscado = getNumeroRuta(rutaStr);
        const subBuscada = getSubRuta(rutaStr);
        const subRutasEnMatriz = new Set();
        if (numBuscado && Array.isArray(MATRIZ_PUNTOS_RUTAS)) {
            MATRIZ_PUNTOS_RUTAS.forEach(p => {
                if (!p || (p.estado || 'Activo').toLowerCase() === 'inactivo') return;
                if (getNumeroRuta(p.ruta) === numBuscado) {
                    const sr = getSubRuta(p.ruta);
                    if (sr) subRutasEnMatriz.add(sr);
                }
            });
        }
        const tieneSubRutasHermanas = Boolean(numBuscado && subBuscada && subRutasEnMatriz.size > 1);

        // Evalúa si un registro de recolección pertenece a la ruta (o sub-ruta) auditada
        const registroPerteneceARutaCierre = (rutaRegistro, proveedor, sucursal) => {
            if (!tieneSubRutasHermanas) {
                return (rutaRegistro === rutaStr || (typeof homologarRuta === 'function' && homologarRuta(rutaRegistro) === rutaHomologadaBuscada));
            }
            const numReg = getNumeroRuta(rutaRegistro) || getNumeroRuta(typeof homologarRuta === 'function' ? homologarRuta(rutaRegistro) : '');
            if (numReg !== numBuscado) return false;

            const subReg = getSubRuta(rutaRegistro);
            if (subReg === 'SUR') {
                return subBuscada === 'SUR';
            }

            // Si viene con la etiqueta histórica/ambigua (ej. "RUTA 2: Cali (Norte / Sur / Oriente juanchito)"),
            // atribuir según el catálogo oficial de Puntos_Rutas para no alterar los registros históricos
            const provR = normProv(proveedor);
            const puntR = normPunt(sucursal);
            const puntosCoincidentes = (MATRIZ_PUNTOS_RUTAS || []).filter(p => {
                if (!p || (p.estado || 'Activo').toLowerCase() === 'inactivo') return false;
                if (getNumeroRuta(p.ruta) !== numBuscado) return false;
                const provP = normProv(p.proveedor);
                const puntP = normPunt(p.punto);
                const matchProv = (provR && provP && (provR === provP || provR.includes(provP) || provP.includes(provR)));
                const matchPunt = (puntR && puntP && (puntR === puntP || puntR.includes(puntP) || puntP.includes(puntR)));
                return matchProv && matchPunt;
            });

            const subRutasDelPunto = new Set(puntosCoincidentes.map(p => getSubRuta(p.ruta)).filter(Boolean));
            if (subRutasDelPunto.size === 1) {
                return subRutasDelPunto.has(subBuscada);
            }

            // Si el punto existe en ambas sub-rutas (ej. Ciudad del Campo) o en ninguna, desempatar por día programado
            if (puntosCoincidentes.length > 0) {
                const subRutasDelDia = new Set(
                    puntosCoincidentes
                        .filter(p => puntoAplicaParaDia(p.frecuencia, diaSemanaIndex))
                        .map(p => getSubRuta(p.ruta))
                        .filter(Boolean)
                );
                if (subRutasDelDia.size === 1) {
                    return subRutasDelDia.has(subBuscada);
                }
            }

            const subRutasProgramadasHoy = new Set(
                (MATRIZ_PUNTOS_RUTAS || [])
                    .filter(p => p && (p.estado || 'Activo').toLowerCase() !== 'inactivo' && getNumeroRuta(p.ruta) === numBuscado && puntoAplicaParaDia(p.frecuencia, diaSemanaIndex))
                    .map(p => getSubRuta(p.ruta))
                    .filter(Boolean)
            );
            if (subRutasProgramadasHoy.size === 1) {
                return subRutasProgramadasHoy.has(subBuscada);
            }

            return subReg ? (subReg === subBuscada) : true;
        };

        let recoleccionesDelDia = [];
        let fuenteDatos = '';
        let badgeColor = { bg: '#dcfce7', text: '#166534' };

        // Helper para parsear y verificar si una fecha coincide con el día objetivo
        const coincideFecha = (rawFechaStr) => {
            if (!rawFechaStr) return false;
            const strF = String(rawFechaStr).trim().split(' ')[0] || '';
            if (strF.includes('/')) {
                const parts = strF.split('/');
                if (parts.length === 3) {
                    const rD = parseInt(parts[0], 10);
                    const rM = parseInt(parts[1], 10);
                    const rY = parseInt(parts[2], 10);
                    return (rD === targetDay && rM === targetMonth && rY === targetYear);
                }
            } else if (strF.includes('-')) {
                const parts = strF.split('-');
                if (parts.length === 3) {
                    if (parts[0].length === 4) {
                        return (parseInt(parts[0], 10) === targetYear && parseInt(parts[1], 10) === targetMonth && parseInt(parts[2], 10) === targetDay);
                    } else {
                        return (parseInt(parts[0], 10) === targetDay && parseInt(parts[1], 10) === targetMonth && parseInt(parts[2], 10) === targetYear);
                    }
                }
            }
            return false;
        };

        // =========================================================================
        // CAPA 1: Consulta directa vía Apps Script Webhook (Exacta, JSON, sin filtros UI)
        // =========================================================================
        if (GOOGLE_SHEETS_WEBHOOK_URL) {
            try {
                const webhookUrl = `${GOOGLE_SHEETS_WEBHOOK_URL}?action=getRecolecciones&fecha=${fechaStr}&t=${Date.now()}`;
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 8000);
                const resW = await fetch(webhookUrl, { signal: controller.signal });
                clearTimeout(timeoutId);

                if (resW.ok) {
                    const jsonRes = await resW.json();
                    if (jsonRes && jsonRes.result === 'success' && Array.isArray(jsonRes.recolecciones)) {
                        jsonRes.recolecciones.forEach(r => {
                            const matchRuta = registroPerteneceARutaCierre(r.ruta, r.proveedor, r.sucursal || r.punto);
                            if (matchRuta) {
                                recoleccionesDelDia.push({
                                    proveedor: r.proveedor || '',
                                    sucursal: r.sucursal || r.punto || '',
                                    producto: r.materia || '',
                                    totalKilos: typeof r.totalKilos === 'number' ? r.totalKilos : parseKilosFloat(r.totalKilos),
                                    observaciones: r.observaciones || ''
                                });
                            }
                        });
                        if (recoleccionesDelDia.length > 0) {
                            fuenteDatos = 'Google Sheets (En Vivo)';
                            badgeColor = { bg: '#dcfce7', text: '#166534' };
                            console.log("✅ Cierre auditado exitosamente vía Apps Script Webhook:", recoleccionesDelDia.length);
                        }
                    }
                }
            } catch (eWebhook) {
                console.warn("⚠️ Webhook Apps Script no respondió, activando fallback GViz...", eWebhook);
            }
        }

        // =========================================================================
        // CAPA 2: Fallback vía Google Sheets GViz CSV (Si Webhook no trajo datos)
        // =========================================================================
        if (recoleccionesDelDia.length === 0) {
            try {
                const spreadsheetId = '1eQSRvG7vWkIoW3AT5e6Ahi7ndWF6P4OG_Alxo2Go0lU';
                const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=Recolecciones&t=${Date.now()}`;
                
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 7000);
                const res = await fetch(url, { signal: controller.signal });
                clearTimeout(timeoutId);

                if (res.ok) {
                    const csvText = await res.text();
                    if (csvText && !csvText.trim().startsWith('<!DOCTYPE') && !csvText.trim().startsWith('<html')) {
                        const parseCSVRow = (row) => {
                            const result = [];
                            let insideQuote = false, currentWord = '';
                            for (let i = 0; i < row.length; i++) {
                                const char = row[i];
                                if (char === '"' && row[i+1] === '"') { currentWord += '"'; i++; } 
                                else if (char === '"') { insideQuote = !insideQuote; } 
                                else if (char === ',' && !insideQuote) { result.push(currentWord); currentWord = ''; } 
                                else { currentWord += char; }
                            }
                            result.push(currentWord);
                            return result;
                        };

                        const rows = csvText.split(/\r?\n/).filter(l => l.trim().length > 0);
                        for (let i = 1; i < rows.length; i++) {
                            const cols = parseCSVRow(rows[i]);
                            const fechaHora = cols[1] || '';
                            const ruta = cols[2] || '';
                            
                            const matchFecha = coincideFecha(fechaHora);
                            const matchRuta = matchFecha && registroPerteneceARutaCierre(ruta, cols[4] || '', cols[5] || '');
                            
                            if (matchFecha && matchRuta) {
                                recoleccionesDelDia.push({
                                    proveedor: cols[4] || '',
                                    sucursal: cols[5] || '',
                                    producto: cols[6] || '',
                                    totalKilos: parseKilosFloat(cols[7] || '0'),
                                    observaciones: cols[8] || ''
                                });
                            }
                        }
                        if (recoleccionesDelDia.length > 0) {
                            fuenteDatos = 'Google Sheets (GViz CSV)';
                            badgeColor = { bg: '#dcfce7', text: '#166534' };
                            console.log("✅ Cierre auditado exitosamente vía Google Sheets GViz:", recoleccionesDelDia.length);
                        }
                    }
                }
            } catch (eGviz) {
                console.warn("⚠️ GViz CSV no disponible o bloqueado por navegador...", eGviz);
            }
        }

        // =========================================================================
        // CAPA 3: Fallback vía Firebase Firestore (Persistencia en la Nube en Tiempo Real)
        // =========================================================================
        if (recoleccionesDelDia.length === 0 && typeof db !== 'undefined') {
            try {
                const sourceRecords = (Array.isArray(adminRecordsCache) && adminRecordsCache.length > 0)
                    ? adminRecordsCache
                    : [];

                if (sourceRecords.length === 0) {
                    const snapshot = await db.collection('recolecciones').get();
                    snapshot.forEach(doc => {
                        const data = doc.data();
                        if (data) { data._docId = doc.id; sourceRecords.push(data); }
                    });
                }

                sourceRecords.forEach(data => {
                    const matchFecha = coincideFecha(data.fecha || '');
                    const matchRuta = matchFecha && registroPerteneceARutaCierre(data.ruta, data.proveedor, data.sucursal || data.punto);

                    if (matchFecha && matchRuta) {
                        recoleccionesDelDia.push({
                            proveedor: data.proveedor || '',
                            sucursal: data.sucursal || data.punto || '',
                            producto: data.producto || '',
                            productos: data.productos,
                            totalAtados: data.totalAtados,
                            totalKilos: typeof data.totalKilos === 'number' ? data.totalKilos : parseKilosFloat(data.totalKilos),
                            observaciones: data.observaciones || ''
                        });
                    }
                });

                if (recoleccionesDelDia.length > 0) {
                    fuenteDatos = 'Firestore (Nube - Pendiente Sincronizar)';
                    badgeColor = { bg: '#fef3c7', text: '#92400e' };
                    console.log("✅ Cierre auditado exitosamente vía Firebase Firestore:", recoleccionesDelDia.length);
                    if (alertaInfo) {
                        alertaInfo.style.display = 'block';
                        alertaInfo.style.backgroundColor = '#fef3c7';
                        alertaInfo.style.color = '#92400e';
                        alertaInfo.style.border = '1px solid #fde68a';
                        alertaInfo.innerHTML = `⚠️ <strong>Nota:</strong> Estos registros provienen de la Nube de Firebase porque aún no han sincronizado a Google Sheets. <button type="button" onclick="resincronizarTodoAGoogleSheets()" style="margin-left:8px; padding:4px 10px; background:#10b981; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">Sincronizar a Sheets</button>`;
                    }
                }
            } catch (eFs) {
                console.warn("⚠️ Firestore no disponible, activando fallback memoria local...", eFs);
            }
        }

        // =========================================================================
        // CAPA 4: Fallback de Seguridad Local (LocalStorage Offline)
        // =========================================================================
        if (fuenteDatos === '') {
            try {
                const localBackup = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
                localBackup.forEach(data => {
                    if (!data) return;
                    const matchFecha = coincideFecha(data.fecha || '');
                    const matchRuta = matchFecha && registroPerteneceARutaCierre(data.ruta, data.proveedor, data.sucursal || '');

                    if (matchFecha && matchRuta) {
                        recoleccionesDelDia.push({
                            proveedor: data.proveedor || '',
                            sucursal: data.sucursal || '',
                            producto: data.producto || '',
                            productos: data.productos,
                            totalAtados: data.totalAtados,
                            totalKilos: typeof data.totalKilos === 'number' ? data.totalKilos : parseKilosFloat(data.totalKilos),
                            observaciones: data.observaciones || ''
                        });
                    }
                });
                fuenteDatos = 'Memoria Local (Offline)';
                badgeColor = { bg: '#fef3c7', text: '#92400e' };
                console.log("✅ Cierre auditado desde memoria local:", recoleccionesDelDia.length);
            } catch (eLoc) {
                console.warn("⚠️ Error leyendo LocalStorage:", eLoc);
            }
        }

        // Si fallaron absolutamente todas las fuentes (sin conexión y sin datos locales)
        if (!fuenteDatos) {
            if (alertaInfo) {
                alertaInfo.style.display = 'block';
                alertaInfo.style.backgroundColor = '#fee2e2';
                alertaInfo.style.color = '#991b1b';
                alertaInfo.style.border = '1px solid #f87171';
                alertaInfo.innerHTML = '⚠️ No se pudo conectar con Google Sheets ni con la base en la nube. Verifique su conexión a internet.';
            } else {
                alert("No se pudo conectar con Google Sheets ni con la base en la nube. Verifique su conexión a internet.");
            }
            return;
        }

        // Actualizar badge de origen de auditoría
        if (badgeFuente) {
            badgeFuente.textContent = fuenteDatos;
            badgeFuente.style.backgroundColor = badgeColor.bg;
            badgeFuente.style.color = badgeColor.text;
        }

        // Actualizar píldora visual del día evaluado
        const diaPill = document.getElementById('cierre-dia-semana-pill');
        if (diaPill) {
            diaPill.style.display = 'inline-block';
            diaPill.textContent = `📅 Día auditado: ${diaSemanaNombre}`;
        }

        const soloDiaProgramado = document.getElementById('cierre-solo-dia') ? document.getElementById('cierre-solo-dia').checked : true;

        // Helper para comprobar si un punto del catálogo tuvo registros reales en campo hoy
        const puntoTieneVisitaHoy = (puntoInfo) => {
            return recoleccionesDelDia.some(r => {
                const provR = normProv(r.proveedor);
                const provP = normProv(puntoInfo.proveedor);
                const puntR = normPunt(r.sucursal);
                const puntP = normPunt(puntoInfo.punto);

                const matchProv = (provR === provP || provR.includes(provP) || provP.includes(provR));
                const matchPunt = (puntR === puntP || puntR.includes(puntP) || puntP.includes(puntR));
                return matchProv && matchPunt;
            });
        };

        // 3. Obtener puntos asignados en el catálogo para esta ruta filtrados por itinerario semanal
        let puntosAsignados = MATRIZ_PUNTOS_RUTAS.filter(p => {
            if (!p || (p.estado || 'Activo').toLowerCase() === 'inactivo') return false;
            
            const matchRuta = (p.ruta === rutaStr || (typeof homologarRuta === 'function' && homologarRuta(p.ruta) === rutaHomologadaBuscada));
            if (!matchRuta) return false;

            if (soloDiaProgramado) {
                const esProgramadoHoy = puntoAplicaParaDia(p.frecuencia, diaSemanaIndex);
                const fueVisitadoHoy = puntoTieneVisitaHoy(p);
                return esProgramadoHoy || fueVisitadoHoy;
            }
            return true;
        });

        // Incluir cualquier visita registrada en campo que no esté en la matriz oficial de puntos
        recoleccionesDelDia.forEach(r => {
            const yaEnLista = puntosAsignados.some(p => {
                const provR = normProv(r.proveedor);
                const provP = normProv(p.proveedor);
                const puntR = normPunt(r.sucursal);
                const puntP = normPunt(p.punto);
                return (provR === provP || provR.includes(provP) || provP.includes(provR)) &&
                       (puntR === puntP || puntR.includes(puntP) || puntP.includes(puntR));
            });
            if (!yaEnLista) {
                puntosAsignados.push({
                    ruta: r.ruta || rutaStr,
                    proveedor: typeof homologarNombreProveedor === 'function' ? homologarNombreProveedor(r.proveedor) : r.proveedor,
                    punto: typeof homologarNombrePunto === 'function' ? homologarNombrePunto(r.sucursal) : r.sucursal,
                    frecuencia: 'Visita Extra',
                    estado: 'Activo',
                    esAdicional: true
                });
            }
        });
        
        let visitadosExito = 0;
        let visitadosNovedad = 0;
        let pendientes = 0;
        let kilosTotalesRuta = 0;
        let atadosTotalesRuta = 0;
        let checklistHTML = '';

        if (puntosAsignados.length === 0) {
            checklistHTML = `<tr><td colspan="4" style="text-align: center; padding: 20px; color: #64748b;">No hay puntos de recolección programados para el día ${diaSemanaNombre} en esta ruta.</td></tr>`;
        } else {
            puntosAsignados.forEach(puntoInfo => {
                // Buscar si este punto tiene registros HOY con coincidencia flexible
                const registrosVisita = recoleccionesDelDia.filter(r => {
                    const provR = normProv(r.proveedor);
                    const provP = normProv(puntoInfo.proveedor);
                    const puntR = normPunt(r.sucursal);
                    const puntP = normPunt(puntoInfo.punto);

                    const matchProv = (provR === provP || provR.includes(provP) || provP.includes(provR));
                    const matchPunt = (puntR === puntP || puntR.includes(puntP) || puntP.includes(puntR));
                    return matchProv && matchPunt;
                });

                let estadoHtml = '';
                let kilosNovedadStr = '';
                let bgColor = '';

                if (registrosVisita.length > 0) {
                    let esNovedad = true;
                    let kilosPunto = 0;
                    let atadosPunto = 0;
                    let novedadStr = '';

                    registrosVisita.forEach(r => {
                        const calcs = calcularTotalesRecoleccion(r.productos, r.totalKilos, r.producto);
                        if (r.totalAtados) calcs.totalAtados = Math.max(calcs.totalAtados, Number(r.totalAtados) || 0);

                        if (calcs.totalKilos > 0 || calcs.totalAtados > 0) {
                            esNovedad = false;
                            kilosPunto += calcs.totalKilos;
                            atadosPunto += calcs.totalAtados;
                        }
                        if (calcs.totalKilos === 0 && calcs.totalAtados === 0 && r.observaciones) {
                            novedadStr = r.observaciones;
                        }
                    });

                    if (!esNovedad) {
                        visitadosExito++;
                        kilosTotalesRuta += kilosPunto;
                        atadosTotalesRuta += atadosPunto;
                        estadoHtml = '<span style="background:#dcfce7; color:#166534; padding:4px 8px; border-radius:6px; font-weight:700; font-size:12px;">✅ ÉXITO</span>';
                        let auditadoDetalle = '';
                        if (kilosPunto > 0 && atadosPunto > 0) {
                            auditadoDetalle = `<strong>${formatKilosDisplay(kilosPunto)} kg</strong> + <strong>${atadosPunto} atados</strong>`;
                        } else if (atadosPunto > 0) {
                            auditadoDetalle = `<strong>${atadosPunto} atados</strong>`;
                        } else {
                            auditadoDetalle = `<strong>${formatKilosDisplay(kilosPunto)} kg</strong>`;
                        }
                        kilosNovedadStr = `<span style="color:#1e293b;">Auditado en Base:</span> ${auditadoDetalle}`;
                    } else {
                        visitadosNovedad++;
                        const esCancelado = registrosVisita.some(r => r.estado === 'Servicio Cancelado' || (r.observaciones && r.observaciones.toLowerCase().includes('cancela')) || (r.producto && r.producto.toLowerCase().includes('cancela')) || (r.causal && r.causal.toLowerCase().includes('cancela')));
                        if (esCancelado) {
                            estadoHtml = '<span style="background:#fee2e2; color:#991b1b; padding:4px 8px; border-radius:6px; font-weight:700; font-size:12px;">🚫 CANCELADO</span>';
                            kilosNovedadStr = `<span style="color:#991b1b; font-size:13px; font-weight: 600;">${novedadStr || 'Cliente Cancela Servicio (0 kg)'}</span>`;
                            bgColor = 'background-color: #fff1f2;';
                        } else {
                            estadoHtml = '<span style="background:#fef9c3; color:#854d0e; padding:4px 8px; border-radius:6px; font-weight:700; font-size:12px;">⚠️ NOVEDAD</span>';
                            kilosNovedadStr = `<span style="color:#854d0e; font-size:13px;">${novedadStr || 'Visita Fallida (0 kg)'}</span>`;
                            bgColor = 'background-color: #fefce8;';
                        }
                    }
                } else {
                    pendientes++;
                    estadoHtml = '<span style="background:#fee2e2; color:#991b1b; padding:4px 8px; border-radius:6px; font-weight:700; font-size:12px;">❌ PENDIENTE</span>';
                    kilosNovedadStr = '<span style="color:#ef4444; font-size:13px; font-weight: 600;">No ha llegado a la Data</span>';
                    bgColor = 'background-color: #fff1f2;';
                }

                let tagFrecuencia = '';
                const esProgramadoHoy = puntoAplicaParaDia(puntoInfo.frecuencia, diaSemanaIndex);
                if (puntoInfo.esAdicional || (!esProgramadoHoy && registrosVisita.length > 0)) {
                    tagFrecuencia = `<div style="font-size: 11px; color: #0284c7; margin-top: 3px; font-weight: 600;">⚡ Visita Adicional (Prog: ${puntoInfo.frecuencia || 'No programado'})</div>`;
                } else if (puntoInfo.frecuencia) {
                    tagFrecuencia = `<div style="font-size: 11px; color: #64748b; margin-top: 3px;">📅 Frecuencia: ${puntoInfo.frecuencia}</div>`;
                }

                checklistHTML += `<tr style="${bgColor}">
                    <td>${estadoHtml}</td>
                    <td style="font-weight: 600;">${puntoInfo.proveedor || 'Sin proveedor'}</td>
                    <td>
                        <div style="font-weight: 600;">${puntoInfo.punto || 'Sin punto'}</div>
                        ${tagFrecuencia}
                    </td>
                    <td>${kilosNovedadStr}</td>
                </tr>`;
            });
        }

        const totalPuntos = puntosAsignados.length;
        const totalCubiertos = visitadosExito + visitadosNovedad;
        const porcentaje = totalPuntos > 0 ? Math.round((totalCubiertos / totalPuntos) * 100) : 0;

        // Render UI
        document.getElementById('cierre-resultados').style.display = 'block';
        document.getElementById('cierre-porcentaje').textContent = porcentaje + '%';
        
        const titProgreso = document.getElementById('cierre-titulo-cobertura');
        if (titProgreso) {
            titProgreso.textContent = soloDiaProgramado ? `Progreso de Cobertura (${diaSemanaNombre})` : 'Progreso de Cobertura (Semanal)';
        }
        const lblPuntos = document.getElementById('cierre-label-puntos');
        if (lblPuntos) {
            lblPuntos.textContent = soloDiaProgramado ? `Puntos Programados (${diaSemanaNombre})` : 'Puntos Asignados (Semanal)';
        }

        const progressBar = document.getElementById('cierre-progress-bar');
        progressBar.style.width = porcentaje + '%';
        if (porcentaje === 100) {
            progressBar.style.backgroundColor = '#10b981'; // Verde
            document.getElementById('cierre-porcentaje').style.color = '#10b981';
        } else if (porcentaje >= 80) {
            progressBar.style.backgroundColor = '#f59e0b'; // Amarillo/Naranja
            document.getElementById('cierre-porcentaje').style.color = '#f59e0b';
        } else {
            progressBar.style.backgroundColor = '#ef4444'; // Rojo
            document.getElementById('cierre-porcentaje').style.color = '#ef4444';
        }

        let cierreTotalesTexto = formatKilosDisplay(kilosTotalesRuta) + ' kg';
        if (atadosTotalesRuta > 0) {
            cierreTotalesTexto += ` + ${atadosTotalesRuta} atados`;
        }
        document.getElementById('cierre-kilos-totales').textContent = cierreTotalesTexto;
        document.getElementById('cierre-total-puntos').textContent = `${totalCubiertos} / ${totalPuntos}`;
        document.getElementById('cierre-checklist-body').innerHTML = checklistHTML;

    } catch (error) {
        console.error("Error al generar cierre diario:", error);
        if (alertaInfo) {
            alertaInfo.style.display = 'block';
            alertaInfo.style.backgroundColor = '#fee2e2';
            alertaInfo.style.color = '#991b1b';
            alertaInfo.style.border = '1px solid #f87171';
            alertaInfo.innerHTML = `⚠️ Ocurrió un error al procesar el cierre: ${error.message || 'Verifique su conexión'}`;
        } else {
            alert(`Ocurrió un error al auditar los datos: ${error.message || 'Verifique su conexión'}`);
        }
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Generar Cierre';
    }
}

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
    inicializarModuloCierreDiario();
    setTimeout(actualizarSelectRutasCierre, 2000); 
});

// Interceptar procesarPuntosRutasDinamicos para recargar el select cuando lleguen de Sheets
const _original_procesarPuntosRutasDinamicos_cierre = procesarPuntosRutasDinamicos;
procesarPuntosRutasDinamicos = function(puntosArray) {
    _original_procesarPuntosRutasDinamicos_cierre(puntosArray);
    actualizarSelectRutasCierre();
};

// ===================================================================================
// v1.9.5: Barra de desplazamiento horizontal SUPERIOR sincronizada para la tabla
// "Recolecciones en Vivo" + botones ◀ ▶ + soporte de rueda del mouse (Shift no requerido
// sobre la barra superior). Evita bajar hasta el final de la tabla para moverse a la derecha.
// ===================================================================================
function inicializarScrollHorizontalSuperior(containerId, topScrollId, toolbarId) {
    const container = document.getElementById(containerId);
    const topScroll = document.getElementById(topScrollId);
    const toolbar = document.getElementById(toolbarId);
    if (!container || !topScroll || !toolbar) return;
    const inner = topScroll.querySelector('.table-top-scroll-inner');
    const table = container.querySelector('table');
    const btnPrev = toolbar.querySelector('[data-scroll-dir="-1"]');
    const btnNext = toolbar.querySelector('[data-scroll-dir="1"]');

    const actualizarBotones = () => {
        const maxScroll = container.scrollWidth - container.clientWidth;
        if (btnPrev) btnPrev.disabled = container.scrollLeft <= 1;
        if (btnNext) btnNext.disabled = container.scrollLeft >= maxScroll - 1;
    };

    const actualizarAncho = () => {
        if (inner && table) inner.style.width = table.scrollWidth + 'px';
        const hayDesborde = container.scrollWidth > container.clientWidth + 1;
        toolbar.classList.toggle('is-hidden', !hayDesborde);
        topScroll.scrollLeft = container.scrollLeft;
        actualizarBotones();
    };

    topScroll.addEventListener('scroll', () => {
        if (container.scrollLeft !== topScroll.scrollLeft) container.scrollLeft = topScroll.scrollLeft;
    }, { passive: true });

    container.addEventListener('scroll', () => {
        actualizarBotones();
        if (topScroll.scrollLeft !== container.scrollLeft) topScroll.scrollLeft = container.scrollLeft;
    }, { passive: true });

    // Rueda vertical sobre la barra superior => desplazamiento horizontal
    topScroll.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            container.scrollLeft += e.deltaY;
        }
    }, { passive: false });

    [btnPrev, btnNext].forEach(btn => {
        if (!btn) return;
        btn.addEventListener('click', () => {
            const dir = parseInt(btn.getAttribute('data-scroll-dir'), 10) || 1;
            container.scrollBy({ left: dir * Math.max(200, container.clientWidth * 0.6), behavior: 'smooth' });
        });
    });

    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(actualizarAncho);
        ro.observe(container);
        if (table) ro.observe(table);
    } else {
        window.addEventListener('resize', actualizarAncho);
    }
    const tbody = table ? table.querySelector('tbody') : null;
    if (tbody && typeof MutationObserver !== 'undefined') {
        new MutationObserver(() => requestAnimationFrame(actualizarAncho)).observe(tbody, { childList: true, subtree: true });
    }
    actualizarAncho();
}

document.addEventListener('DOMContentLoaded', () => {
    inicializarScrollHorizontalSuperior('admin-table-scroll', 'admin-top-scroll', 'admin-scroll-toolbar');
});


// ==============================================================================
// CONTROLADOR: ALTA RÁPIDA DE NUEVO PRODUCTO Y TOGGLE DE CATÁLOGO (v1.9.6)
// ==============================================================================
function esUsuarioAdmin() {
    try {
        if (sessionStorage.getItem('proteinagro_role') === 'admin') return true;
        if (typeof adminView !== 'undefined' && adminView && adminView.style.display !== 'none') return true;
    } catch(e) {}
    return false;
}

// Toggle Ver Todo el Catálogo vs Ver Solo Sugeridos
document.getElementById('btn-toggle-todos-productos')?.addEventListener('click', () => {
    MOSTRAR_TODOS_LOS_PRODUCTOS = !MOSTRAR_TODOS_LOS_PRODUCTOS;
    actualizarCatalogoProductosSegunSeleccion();
});

// Apertura del Modal de Alta Rápida
const btnAbrirModalNuevoProd = document.getElementById('btn-abrir-modal-nuevo-producto');
if (btnAbrirModalNuevoProd) {
    btnAbrirModalNuevoProd.addEventListener('click', () => {
        const provSel = document.getElementById('proveedor');
        const rutaSel = document.getElementById('ruta');
        const prov = (provSel?.value || '').trim();
        if (!prov || prov === 'TODOS' || prov === 'OTRO') {
            if (provSel) {
                provSel.classList.add('input-error');
                provSel.focus();
                provSel.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            alert("⚠️ Por favor seleccione primero el Proveedor / Razón Social para asociarle el producto.");
            return;
        }

        const punto = typeof obtenerPuntoSeleccionado === 'function' ? (obtenerPuntoSeleccionado() || 'Sede Principal / General') : 'Sede Principal / General';
        const ruta = (rutaSel?.value || 'Ruta General');

        const elResProv = document.getElementById('modal-prod-resumen-proveedor');
        const elResPunto = document.getElementById('modal-prod-resumen-punto');
        const elResRuta = document.getElementById('modal-prod-resumen-ruta');
        if (elResProv) elResProv.textContent = prov;
        if (elResPunto) elResPunto.textContent = punto;
        if (elResRuta) elResRuta.textContent = ruta;

        // Rellenar datalist de sugerencias con catálogo maestro
        const dataList = document.getElementById('lista-sugerencias-productos');
        if (dataList) {
            dataList.innerHTML = '';
            productosOficialesSheets.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p;
                opt.textContent = `${getEmojiForProduct(p)} ${p}`;
                dataList.appendChild(opt);
            });
        }

        // Determinar visibilidad de precio según rol
        const esAdmin = esUsuarioAdmin();
        const precioGroup = document.getElementById('modal-prod-precio-group');
        const conductorNotice = document.getElementById('modal-prod-conductor-notice');

        if (precioGroup) precioGroup.style.display = esAdmin ? 'block' : 'none';
        if (conductorNotice) conductorNotice.style.display = esAdmin ? 'none' : 'block';

        // Resetear campos
        const nombreInput = document.getElementById('nuevo-producto-nombre');
        const precioInput = document.getElementById('nuevo-producto-precio');
        if (nombreInput) nombreInput.value = '';
        if (precioInput) precioInput.value = '';
        const radioKg = document.querySelector('input[name="nuevo-producto-unidad"][value="Kg"]');
        if (radioKg) radioKg.checked = true;

        const modal = document.getElementById('modal-nuevo-producto');
        if (modal) {
            modal.style.display = 'flex';
            setTimeout(() => { if (nombreInput) nombreInput.focus(); }, 120);
        }
    });
}

const cerrarModalNuevoProd = () => {
    const modal = document.getElementById('modal-nuevo-producto');
    if (modal) modal.style.display = 'none';
};

document.getElementById('btn-cerrar-modal-nuevo-producto')?.addEventListener('click', cerrarModalNuevoProd);
document.getElementById('btn-cancelar-nuevo-producto')?.addEventListener('click', cerrarModalNuevoProd);

// Envío del Formulario de Alta Rápida
const formNuevoProd = document.getElementById('form-nuevo-producto');
if (formNuevoProd) {
    formNuevoProd.addEventListener('submit', async (e) => {
        e.preventDefault();

        const nombreInput = document.getElementById('nuevo-producto-nombre');
        let prodNombre = (nombreInput?.value || '').trim().toUpperCase();

        // Sanitización contra Inyección de Fórmulas
        if (/^[=+\-@]/.test(prodNombre)) {
            prodNombre = prodNombre.replace(/^[=+\-@]+/, '').trim();
        }

        if (!prodNombre || prodNombre.length < 2) {
            alert("⚠️ Por favor ingrese un nombre válido para el producto o materia prima.");
            if (nombreInput) nombreInput.focus();
            return;
        }

        const unidad = document.querySelector('input[name="nuevo-producto-unidad"]:checked')?.value || 'Kg';
        const precioInput = document.getElementById('nuevo-producto-precio');
        const precioVal = precioInput && precioInput.value !== '' ? parseFloat(precioInput.value) : '';

        const prov = document.getElementById('modal-prod-resumen-proveedor')?.textContent || '';
        const punto = document.getElementById('modal-prod-resumen-punto')?.textContent || '';
        const ruta = document.getElementById('modal-prod-resumen-ruta')?.textContent || '';

        const btnSubmit = document.getElementById('btn-guardar-nuevo-producto');
        const spinner = btnSubmit?.querySelector('.spinner');
        if (spinner) spinner.style.display = 'inline-block';
        if (btnSubmit) btnSubmit.disabled = true;

        try {
            // 1. Guardar de inmediato en estado local y persistir
            registrarProductoEnMapaLocal(prov, punto, prodNombre);

            // 2. Cerrar modal y refrescar la cuadrícula
            cerrarModalNuevoProd();
            actualizarCatalogoProductosSegunSeleccion();

            // 3. Activar automáticamente el nuevo producto
            setTimeout(() => {
                const nuevoBtn = Array.from(document.querySelectorAll('.product-btn'))
                    .find(b => b.dataset.value === prodNombre);
                if (nuevoBtn) {
                    nuevoBtn.click();
                }
            }, 80);

            // Toast de éxito
            if (typeof mostrarToastAutoSync === 'function') {
                mostrarToastAutoSync(`✨ Materia prima "${prodNombre}" asociada a ${prov}`);
            }

            // 4. Sincronizar en segundo plano vía Webhook si hay conexión
            if (navigator.onLine && GOOGLE_SHEETS_WEBHOOK_URL) {
                const payloadSync = {
                    action: 'crearProductoTarifa',
                    ruta: ruta,
                    proveedor: prov,
                    punto: punto,
                    producto: prodNombre,
                    precio: precioVal,
                    unidad: unidad
                };

                fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(payloadSync)
                }).then(res => res.json()).then(data => {
                    console.log("✅ Producto sincronizado con Google Sheets Tarifas:", data);
                }).catch(err => {
                    console.warn("⚠️ Sincronización diferida de producto en Tarifas:", err);
                });
            }
        } catch (errSubmit) {
            console.error("Error guardando nuevo producto:", errSubmit);
            alert("Ocurrió un error al registrar el producto: " + errSubmit.message);
        } finally {
            if (spinner) spinner.style.display = 'none';
            if (btnSubmit) btnSubmit.disabled = false;
        }
    });
}

// ==============================================================================
// VISOR DIRECTO DE EVIDENCIA DE PESAJE EN SITIO (URL EXTERNA / SHEETS) (v1.9.8)
// ==============================================================================
async function verificarVisorSoporteURL() {
    try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('view') !== 'soporte') return;
        const targetId = String(params.get('id') || '').trim();
        if (!targetId) return;

        let fotoUrl = '';
        let tipoSop = 'Báscula / Reloj';
        let entregado = '';
        let info = null;

        // 1. Intentar buscar en Firestore si está disponible
        if (typeof db !== 'undefined' && db) {
            try {
                const docSnap = await db.collection('recolecciones').doc(targetId).get();
                if (docSnap.exists) {
                    info = docSnap.data();
                    fotoUrl = info.fotoSoporte || '';
                    tipoSop = info.tipoSoporte || 'Báscula / Reloj';
                    entregado = info.entregadoPor || '';
                }
            } catch(eFs) {}
        }

        // 2. Fallback a LocalStorage
        if (!fotoUrl) {
            try {
                const bkp = JSON.parse(localStorage.getItem('recolecciones_backup') || '[]');
                const found = bkp.find(r => r.id === targetId);
                if (found) {
                    info = found;
                    fotoUrl = found.fotoSoporte || '';
                    tipoSop = found.tipoSoporte || 'Báscula / Reloj';
                    entregado = found.entregadoPor || '';
                }
            } catch(eBkp) {}
        }

        // 3. Renderizar visor en pantalla completa
        const modalContainer = document.createElement('div');
        modalContainer.id = 'visor-directo-soporte-modal';
        modalContainer.style.cssText = 'position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(15,23,42,0.92); z-index:99999; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:15px; box-sizing:border-box; backdrop-filter:blur(6px);';

        const provTxt = info ? escapeHtml(info.proveedor || '') : '';
        const puntoTxt = info ? escapeHtml(info.punto || info.sucursal || '') : '';
        const condTxt = info ? escapeHtml(info.conductor || '') : '';
        const fechaTxt = info ? escapeHtml(info.fecha || '') : '';

        modalContainer.innerHTML = `
            <div style="background:#ffffff; width:100%; max-width:680px; max-height:92vh; border-radius:14px; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 25px 50px -12px rgba(0,0,0,0.5); border:1px solid #cbd5e1;">
                <div style="background:#065f46; color:#ffffff; padding:14px 18px; display:flex; justify-content:space-between; align-items:center;">
                    <div style="font-weight:800; font-size:1.05rem; display:flex; align-items:center; gap:8px;">
                        <span>📷</span>
                        <span>Evidencia Oficial de Pesaje</span>
                    </div>
                    <button type="button" onclick="document.getElementById('visor-directo-soporte-modal').remove(); window.history.replaceState({}, document.title, window.location.pathname);" style="background:#047857; color:#ffffff; border:none; width:32px; height:32px; border-radius:50%; font-size:1.2rem; cursor:pointer; font-weight:bold; display:flex; align-items:center; justify-content:center;">✕</button>
                </div>
                <div style="padding:14px 18px; background:#f8fafc; border-bottom:1px solid #e2e8f0; display:flex; flex-wrap:wrap; gap:8px; font-size:0.8rem;">
                    <span style="background:#ecfdf5; color:#065f46; border:1px solid #a7f3d0; padding:3px 8px; border-radius:6px; font-weight:700;">⚖️ Tipo: ${escapeHtml(tipoSop)}</span>
                    ${entregado ? `<span style="background:#f0fdf4; color:#15803d; border:1px solid #bbf7d0; padding:3px 8px; border-radius:6px; font-weight:700;">👤 Entregó: ${escapeHtml(entregado)}</span>` : ''}
                    <span style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; padding:3px 8px; border-radius:6px; font-weight:600;">📋 ${escapeHtml(targetId)}</span>
                    ${provTxt ? `<span style="background:#f1f5f9; color:#334155; border:1px solid #cbd5e1; padding:3px 8px; border-radius:6px;">🏪 ${provTxt} - ${puntoTxt}</span>` : ''}
                    ${condTxt ? `<span style="background:#f1f5f9; color:#334155; border:1px solid #cbd5e1; padding:3px 8px; border-radius:6px;">🚚 ${condTxt}</span>` : ''}
                    ${fechaTxt ? `<span style="background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1; padding:3px 8px; border-radius:6px;">📅 ${fechaTxt}</span>` : ''}
                </div>
                <div style="flex:1; overflow:auto; padding:16px; display:flex; align-items:center; justify-content:center; background:#0f172a; min-height:260px;">
                    ${fotoUrl ? `<img src="${fotoUrl}" alt="Evidencia de Pesaje" style="max-width:100%; max-height:65vh; object-fit:contain; border-radius:8px; box-shadow:0 10px 15px -3px rgba(0,0,0,0.3);">` : `<div style="color:#94a3b8; text-align:center; padding:40px;"><p style="font-size:2rem; margin:0 0 10px;">⚠️</p><p>No se encontró fotografía de soporte para este registro.</p></div>`}
                </div>
                <div style="padding:12px 18px; background:#f8fafc; border-top:1px solid #e2e8f0; display:flex; justify-content:flex-end; gap:10px;">
                    ${fotoUrl && fotoUrl.startsWith('http') ? `<a href="${fotoUrl}" target="_blank" rel="noopener" style="background:#0284c7; color:#ffffff; text-decoration:none; padding:8px 14px; border-radius:6px; font-size:0.85rem; font-weight:700; display:inline-flex; align-items:center; gap:6px;">↗ Abrir Original</a>` : ''}
                    <button type="button" onclick="document.getElementById('visor-directo-soporte-modal').remove(); window.history.replaceState({}, document.title, window.location.pathname);" style="background:#334155; color:#ffffff; border:none; padding:8px 16px; border-radius:6px; font-size:0.85rem; font-weight:700; cursor:pointer;">Cerrar</button>
                </div>
            </div>
        `;

        document.body.appendChild(modalContainer);
    } catch(e) {
        console.warn("Aviso en visor directo de soporte:", e);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(verificarVisorSoporteURL, 800);
});

// ==============================================================================
// GESTOR RÁPIDO DE TARIFAS Y VIGENCIAS (EXCLUSIVO ADMINISTRADOR - v1.9.10)
// REGLA DE ORO: JAMÁS ACCESIBLE NI VISIBLE PARA CONDUCTORES
// ==============================================================================
const tarifasModalState = {
    rows: [],
    readOnlyMode: false,
    sourceLabel: '',
    nov23YaCargada: false,
    nov23Count: 0,
    nov23Total: 86,
    allProviders: [],
    selectedProveedor: '',
    puntoScope: 'TODAS',
    selectedPunto: '',
    filtroVista: 'todos',
    editedPrices: {},
    addedProducts: {},
    provSearch: '',
    isLoading: false
};

function formatearCOPTarifa(val) {
    const n = Number(val);
    if (!isFinite(n) || n <= 0) return '—';
    return '$' + n.toLocaleString('es-CO');
}

function formatearFechaCortaDDMM(isoDate) {
    const iso = normalizarFechaVigenciaCliente(isoDate);
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return `${parts[2]}/${parts[1]}`;
}

function formatearFechaLegibleCO(isoDate) {
    const iso = normalizarFechaVigenciaCliente(isoDate);
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function setTarifasModalStatus(tipo, htmlMsg) {
    const el = document.getElementById('tarifas-modal-status');
    if (!el) return;
    el.className = `tarifas-status-banner ${tipo || 'info'}`;
    el.innerHTML = htmlMsg;
}

function actualizarEstadoBotonesModalTarifas() {
    const btnGuardar = document.getElementById('btn-guardar-tarifas-masivo');
    const btnNov23 = document.getElementById('btn-tarifas-cargar-nov23');
    const cambiosCount = obtenerCambiosPendientesTarifas().length;

    if (btnGuardar) {
        const textSpan = btnGuardar.querySelector('.btn-text-content');
        if (textSpan) {
            textSpan.textContent = cambiosCount > 0
                ? `💾 Guardar y Aplicar Precios (${cambiosCount} ${cambiosCount === 1 ? 'cambio' : 'cambios'})`
                : '💾 Guardar y Aplicar Precios';
        }
        btnGuardar.disabled = Boolean(tarifasModalState.readOnlyMode || tarifasModalState.isLoading);
        btnGuardar.title = tarifasModalState.readOnlyMode
            ? 'Despliegue la nueva versión de Code.gs en Google Apps Script para habilitar guardado'
            : 'Guardar los precios modificados y aplicar en Google Sheets';
    }
    if (btnNov23) {
        btnNov23.disabled = Boolean(tarifasModalState.readOnlyMode || tarifasModalState.isLoading);
        if (!tarifasModalState.isLoading) {
            if (tarifasModalState.nov23YaCargada) {
                btnNov23.textContent = `✅ Lista 23-Nov Cargada (${tarifasModalState.nov23Count}/${tarifasModalState.nov23Total})`;
            } else if (tarifasModalState.nov23Count > 0) {
                btnNov23.textContent = `📅 Completar Lista 23-Nov (${tarifasModalState.nov23Count}/${tarifasModalState.nov23Total})`;
            } else {
                btnNov23.textContent = '📅 Cargar Lista 23-Nov-2026';
            }
        }
        btnNov23.title = tarifasModalState.readOnlyMode
            ? 'Despliegue la nueva versión de Code.gs en Google Apps Script para habilitar esta carga'
            : (tarifasModalState.nov23YaCargada
                ? 'Las 86 tarifas oficiales del 23/11/2026 ya están programadas (acción idempotente)'
                : 'Programar las 86 tarifas oficiales de LISTA_DE_PRECIOS.xlsx vigentes desde el 23/11/2026');
    }
}

function obtenerCatalogoMaestroProductosTarifas() {
    const setProds = new Set();
    const base = Array.isArray(DEFAULT_PRODUCTOS) ? DEFAULT_PRODUCTOS : [];
    const oficiales = Array.isArray(productosOficialesSheets) ? productosOficialesSheets : [];
    [...base, ...oficiales].forEach(p => {
        const clean = String(p || '').trim().toUpperCase();
        if (clean) setProds.add(clean);
    });
    return Array.from(setProds).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
}

function poblarSelectAgregarProductoTarifas() {
    const sel = document.getElementById('tarifas-add-prod-select');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '<option value="">Seleccione materia prima...</option>';
    obtenerCatalogoMaestroProductosTarifas().forEach(prod => {
        const opt = document.createElement('option');
        opt.value = prod;
        opt.textContent = `${getEmojiForProduct(prod)} ${prod}`;
        sel.appendChild(opt);
    });
    if (prev) sel.value = prev;
}

function obtenerCambiosPendientesTarifas() {
    const cambios = [];
    const seen = new Set();

    Object.keys(tarifasModalState.editedPrices).forEach(prod => {
        const raw = tarifasModalState.editedPrices[prod];
        const num = parsePrecioMonedaCliente(raw);
        if (num !== null && num > 0) {
            seen.add(prod);
            cambios.push({
                producto: prod,
                precio: num,
                esNuevo: Boolean(tarifasModalState.addedProducts[prod])
            });
        }
    });

    Object.keys(tarifasModalState.addedProducts).forEach(prod => {
        if (seen.has(prod)) return;
        const num = parsePrecioMonedaCliente(tarifasModalState.addedProducts[prod]);
        if (num !== null && num > 0) {
            cambios.push({
                producto: prod,
                precio: num,
                esNuevo: true
            });
        }
    });

    cambios.sort((a, b) => a.producto.localeCompare(b.producto, 'es', { sensitivity: 'base' }));
    return cambios;
}

async function enviarMutacionTarifasConFallback(actionName, payloadObj) {
    if (!GOOGLE_SHEETS_WEBHOOK_URL || !GOOGLE_SHEETS_WEBHOOK_URL.trim()) {
        throw new Error('No está configurada la URL del Webhook de Google Sheets.');
    }

    const bodyJson = JSON.stringify({ ...payloadObj, action: actionName });
    let lastError = null;

    // 1. Intento prioritario por POST (Content-Type text/plain evita preflight CORS en Apps Script)
    try {
        const resPost = await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: bodyJson
        });
        if (!resPost.ok) {
            throw new Error(`HTTP ${resPost.status}`);
        }
        const dataPost = await resPost.json();
        return dataPost;
    } catch (postErr) {
        lastError = postErr;
        console.warn(`[Tarifas] POST ${actionName} falló, intentando fallback GET:`, postErr);
    }

    // 2. Fallback condicional por GET únicamente si POST falló
    const urlGet = `${GOOGLE_SHEETS_WEBHOOK_URL}?action=${encodeURIComponent(actionName)}&payload=${encodeURIComponent(bodyJson)}&t=${Date.now()}`;
    const resGet = await fetch(urlGet, { method: 'GET' });
    if (!resGet.ok) {
        throw new Error(`Error POST (${lastError?.message || 'red'}) y GET (HTTP ${resGet.status})`);
    }
    return await resGet.json();
}

function normalizarFilaTarifaDesdeObjeto(item, idxFallback) {
    if (!item || typeof item !== 'object') return null;
    const provRaw = item.proveedor || item.prov || item.Proveedor || '';
    const puntoRaw = item.punto || item.sucursal || item.Punto || item.Sucursal || '';
    const prodRaw = item.producto || item.materiaPrima || item.materia || item.prod || item.Producto || '';
    const rutaRaw = item.ruta || item.Ruta || '';
    const estadoRaw = item.estado || item.Estado || 'Activo';
    const vigRaw = item.vigenteDesde || item.vigente_desde || item.Vigente_Desde || item.fechaVigencia || item.vigencia || '';
    const precioRaw = item.precio !== undefined ? item.precio : (item.Precio !== undefined ? item.Precio : item.tarifa);

    const prov = homologarNombreProveedor(provRaw);
    const prod = String(prodRaw || '').trim().toUpperCase();
    if (!prov && !prod) return null;

    const precioNum = parsePrecioMonedaCliente(precioRaw);
    const estadoClean = String(estadoRaw || 'Activo').trim();
    const estadoLower = estadoClean.toLowerCase();

    return {
        rowIndex: item.rowIndex || item.fila || (idxFallback + 2),
        ruta: String(rutaRaw || '').trim(),
        proveedor: prov,
        punto: puntoRaw ? homologarNombrePunto(puntoRaw) : '',
        producto: prod,
        precio: precioNum,
        estado: estadoLower === 'inactivo' ? 'Inactivo' : (precioNum === null ? 'Pendiente Precio' : estadoClean || 'Activo'),
        vigenteDesde: normalizarFechaVigenciaCliente(vigRaw)
    };
}

async function cargarTarifasDesdeBackend(silencioso) {
    if (!esUsuarioAdmin()) return;

    tarifasModalState.isLoading = true;
    actualizarEstadoBotonesModalTarifas();

    const tbody = document.getElementById('tarifas-edit-table-body');
    if (tbody && !silencioso) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:22px; color:#64748b;">⏳ Consultando tarifas vigentes y programadas en Google Sheets...</td></tr>';
    }

    const hoyIso = obtenerFechaHoyIsoLocal();
    const spreadsheetId = '1eQSRvG7vWkIoW3AT5e6Ahi7ndWF6P4OG_Alxo2Go0lU';
    let rowsCargadas = null;
    let modoSoloLectura = false;
    let mensajeFallback = '';

    // 1. Consulta primaria al Webhook Apps Script (action=getTarifas)
    if (GOOGLE_SHEETS_WEBHOOK_URL && GOOGLE_SHEETS_WEBHOOK_URL.trim() !== '') {
        try {
            const url = `${GOOGLE_SHEETS_WEBHOOK_URL}?action=getTarifas&t=${Date.now()}`;
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();

            if (data && (data.result === 'error' || data.success === false)) {
                throw new Error(data.error || 'Error reportado por Apps Script en getTarifas');
            }

            const lista = Array.isArray(data?.tarifas)
                ? data.tarifas
                : (Array.isArray(data?.rows)
                    ? data.rows
                    : (data?.action === 'getTarifas' && Array.isArray(data?.data) ? data.data : null));

            if (lista !== null) {
                rowsCargadas = lista
                    .map((it, i) => normalizarFilaTarifaDesdeObjeto(it, i))
                    .filter(Boolean);
                modoSoloLectura = false;
                tarifasModalState.nov23YaCargada = Boolean(data?.nov23YaCargada);
                tarifasModalState.nov23Count = Number(data?.nov23Count || 0);
                tarifasModalState.nov23Total = Number(data?.nov23Total || 86);
            } else {
                mensajeFallback = 'El Webhook de Google Apps Script aún no tiene desplegado el endpoint getTarifas.';
            }
        } catch (errApi) {
            console.warn('[Tarifas] Endpoint getTarifas no disponible, usando fallback GViz CSV:', errApi);
            mensajeFallback = `No se pudo leer vía Apps Script (${errApi.message}).`;
        }
    }

    // 2. Fallback a lectura GViz CSV en modo solo lectura si Apps Script aún no tiene getTarifas
    if (rowsCargadas === null) {
        modoSoloLectura = true;
        try {
            const gvizUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=Tarifas&headers=1&t=${Date.now()}`;
            const resCsv = await fetch(gvizUrl);
            if (!resCsv.ok) throw new Error(`HTTP ${resCsv.status}`);
            const csvText = await resCsv.text();
            const lines = csvText.split(/\r?\n/).filter(l => l.trim().length > 0);

            let idxRuta = 0, idxProv = 1, idxPunto = 2, idxProd = 3, idxPrecio = 4, idxEstado = 5, idxVigente = 7;
            if (lines.length > 0) {
                const hdrs = parseCSVRowTarifas(lines[0]).map(h =>
                    String(h || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                );
                hdrs.forEach((h, idx) => {
                    if (h.includes('ruta')) idxRuta = idx;
                    else if (h.includes('proveedor')) idxProv = idx;
                    else if (h.includes('punto') || h.includes('sucursal')) idxPunto = idx;
                    else if (h.includes('producto') || h.includes('materia')) idxProd = idx;
                    else if (h.includes('precio') || h.includes('tarifa')) idxPrecio = idx;
                    else if (h.includes('estado')) idxEstado = idx;
                    else if (h.includes('vigente')) idxVigente = idx;
                });
            }

            rowsCargadas = [];
            for (let i = 1; i < lines.length; i++) {
                const cols = parseCSVRowTarifas(lines[i]);
                const obj = normalizarFilaTarifaDesdeObjeto({
                    rowIndex: i + 1,
                    ruta: cols[idxRuta] || '',
                    proveedor: cols[idxProv] || '',
                    punto: cols[idxPunto] || '',
                    producto: cols[idxProd] || '',
                    precio: cols[idxPrecio] || '',
                    estado: cols[idxEstado] || 'Activo',
                    vigenteDesde: cols[idxVigente] || ''
                }, i - 1);
                if (obj) rowsCargadas.push(obj);
            }
        } catch (errCsv) {
            tarifasModalState.isLoading = false;
            tarifasModalState.readOnlyMode = true;
            setTarifasModalStatus(
                'error',
                `❌ <strong>Error cargando tarifas:</strong> ${escapeHtml(errCsv.message)}. Verifique conexión a internet e intente nuevamente con <em>🔄 Recargar</em>.`
            );
            if (tbody) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px; color:#b91c1c;">⚠️ No se pudieron cargar las tarifas de Google Sheets.</td></tr>';
            }
            actualizarEstadoBotonesModalTarifas();
            return;
        }
    }

    tarifasModalState.rows = rowsCargadas;
    tarifasModalState.readOnlyMode = modoSoloLectura;
    tarifasModalState.sourceLabel = modoSoloLectura ? 'GViz CSV (Solo Lectura)' : 'Google Apps Script (En Vivo)';
    tarifasModalState.isLoading = false;

    const activasCount = rowsCargadas.filter(r => r.estado.toLowerCase() !== 'inactivo').length;
    const futurasCount = rowsCargadas.filter(r => r.estado.toLowerCase() !== 'inactivo' && r.vigenteDesde > hoyIso).length;

    if (modoSoloLectura) {
        setTarifasModalStatus(
            'warn',
            `⚠️ <strong>Modo Solo Lectura (GViz CSV):</strong> ${escapeHtml(mensajeFallback || 'El endpoint getTarifas aún no responde.')} ` +
            `Debe desplegar la nueva versión de <strong>Code.gs</strong> en Google Apps Script para guardar o programar precios. ` +
            `<br><small>Fecha hoy: <strong>${formatearFechaLegibleCO(hoyIso)}</strong> • Filas leídas: ${activasCount} (${futurasCount} programadas a futuro).</small>`
        );
    } else {
        setTarifasModalStatus(
            'success',
            `✅ <strong>Conectado a Google Sheets en Vivo</strong> • Hoy: <strong>${formatearFechaLegibleCO(hoyIso)}</strong> • ` +
            `Tarifas activas: <strong>${activasCount}</strong>${futurasCount > 0 ? ` • Programadas a futuro: <strong>${futurasCount}</strong>` : ''}. ` +
            `<br><small>🛡️ Respaldo automático garantizado en Google Sheets antes de aplicar cualquier cambio.</small>`
        );
    }

    poblarSelectoresModalTarifas();
    renderTarifasModalTable();
    actualizarEstadoBotonesModalTarifas();
}

function poblarSelectoresModalTarifas() {
    const mapaProv = new Map();

    // 1. Proveedores presentes en la hoja Tarifas
    tarifasModalState.rows.forEach(r => {
        if (!r || r.estado.toLowerCase() === 'inactivo' || !r.proveedor) return;
        const k = normalizarClaveTarifa(r.proveedor);
        if (k && !mapaProv.has(k)) mapaProv.set(k, r.proveedor);
    });

    // 2. Proveedores oficiales de Puntos_Rutas (por si se desea configurar tarifas nuevas)
    if (typeof getProveedoresOficialesSheets === 'function') {
        getProveedoresOficialesSheets().forEach(p => {
            const k = normalizarClaveTarifa(p);
            if (k && !mapaProv.has(k)) mapaProv.set(k, p);
        });
    }

    tarifasModalState.allProviders = Array.from(mapaProv.values())
        .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

    filtrarYPoblarSelectProveedoresTarifas();
}

function filtrarYPoblarSelectProveedoresTarifas() {
    const provSelect = document.getElementById('tarifas-prov-select');
    if (!provSelect) return;

    const queryNorm = normalizarClaveTarifa(tarifasModalState.provSearch || '');
    const filtrados = queryNorm
        ? tarifasModalState.allProviders.filter(p => normalizarClaveTarifa(p).includes(queryNorm))
        : tarifasModalState.allProviders;

    const prevSelected = tarifasModalState.selectedProveedor;
    provSelect.innerHTML = '';

    if (filtrados.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'Sin coincidencias...';
        provSelect.appendChild(opt);
        tarifasModalState.selectedProveedor = '';
        poblarSelectPuntosProveedorTarifas();
        return;
    }

    filtrados.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p;
        opt.textContent = p;
        provSelect.appendChild(opt);
    });

    if (prevSelected && filtrados.includes(prevSelected)) {
        provSelect.value = prevSelected;
    } else {
        provSelect.value = filtrados[0];
        tarifasModalState.selectedProveedor = filtrados[0];
    }

    poblarSelectPuntosProveedorTarifas();
}

function poblarSelectPuntosProveedorTarifas() {
    const puntoSelect = document.getElementById('tarifas-punto-select');
    if (!puntoSelect) return;

    const kProv = normalizarClaveTarifa(tarifasModalState.selectedProveedor || '');
    const mapaPuntos = new Map();

    // Puntos desde Tarifas
    tarifasModalState.rows.forEach(r => {
        if (!r || r.estado.toLowerCase() === 'inactivo') return;
        if (normalizarClaveTarifa(r.proveedor) !== kProv) return;
        const pTxt = String(r.punto || '').trim();
        const kP = normalizarClaveTarifa(pTxt);
        if (!kP || kP.includes('todas') || kP === 'general') return;
        if (!mapaPuntos.has(kP)) mapaPuntos.set(kP, pTxt);
    });

    // Puntos desde Puntos_Rutas
    if (Array.isArray(MATRIZ_PUNTOS_RUTAS)) {
        MATRIZ_PUNTOS_RUTAS.forEach(it => {
            if (!it || it.estado === 'Inactivo') return;
            if (normalizarClaveTarifa(it.proveedor) !== kProv) return;
            const pTxt = homologarNombrePunto(it.punto || '');
            const kP = normalizarClaveTarifa(pTxt);
            if (!kP || kP.includes('todas') || kP === 'general') return;
            if (!mapaPuntos.has(kP)) mapaPuntos.set(kP, pTxt);
        });
    }

    const listaPuntos = Array.from(mapaPuntos.values())
        .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

    puntoSelect.innerHTML = '';
    if (tarifasModalState.puntoScope === 'TODAS') {
        const optAll = document.createElement('option');
        optAll.value = '';
        optAll.textContent = listaPuntos.length > 0
            ? `Todas las sedes (${listaPuntos.length} sedes registradas)`
            : 'Todas las sedes del proveedor';
        puntoSelect.appendChild(optAll);
        puntoSelect.disabled = true;
        tarifasModalState.selectedPunto = '';
        return;
    }

    puntoSelect.disabled = false;
    if (listaPuntos.length === 0) {
        const optEmpty = document.createElement('option');
        optEmpty.value = tarifasModalState.selectedProveedor || 'General';
        optEmpty.textContent = tarifasModalState.selectedProveedor || 'Sede Principal';
        puntoSelect.appendChild(optEmpty);
        tarifasModalState.selectedPunto = optEmpty.value;
        return;
    }

    listaPuntos.forEach(pt => {
        const opt = document.createElement('option');
        opt.value = pt;
        opt.textContent = pt;
        puntoSelect.appendChild(opt);
    });

    if (tarifasModalState.selectedPunto && listaPuntos.includes(tarifasModalState.selectedPunto)) {
        puntoSelect.value = tarifasModalState.selectedPunto;
    } else {
        puntoSelect.value = listaPuntos[0];
        tarifasModalState.selectedPunto = listaPuntos[0];
    }
}

function renderTarifasModalTable() {
    const tbody = document.getElementById('tarifas-edit-table-body');
    const resumenEl = document.getElementById('tarifas-resumen-conteo');
    if (!tbody) return;

    const provActual = tarifasModalState.selectedProveedor;
    if (!provActual) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:18px; color:#64748b;">Seleccione un proveedor para consultar y editar sus tarifas.</td></tr>';
        if (resumenEl) resumenEl.textContent = 'Sin proveedor seleccionado.';
        actualizarEstadoBotonesModalTarifas();
        return;
    }

    const hoyIso = obtenerFechaHoyIsoLocal();
    const kProv = normalizarClaveTarifa(provActual);
    const scope = tarifasModalState.puntoScope;
    const kPuntoSel = normalizarClaveTarifa(tarifasModalState.selectedPunto || '');

    // Filtrar filas activas del proveedor seleccionado
    const provRows = tarifasModalState.rows.filter(r => {
        if (!r || r.estado.toLowerCase() === 'inactivo') return false;
        if (normalizarClaveTarifa(r.proveedor) !== kProv) return false;
        if (scope === 'UNA' && kPuntoSel) {
            const kRowP = normalizarClaveTarifa(r.punto || '');
            const esGeneral = !kRowP || kRowP.includes('todas') || kRowP === 'general';
            return kRowP === kPuntoSel || kRowP.includes(kPuntoSel) || kPuntoSel.includes(kRowP) || esGeneral;
        }
        return true;
    });

    // Agrupar por Materia Prima
    const prodMap = new Map();
    provRows.forEach(r => {
        const prod = String(r.producto || '').trim().toUpperCase();
        if (!prod) return;
        if (!prodMap.has(prod)) prodMap.set(prod, []);
        prodMap.get(prod).push(r);
    });

    // Incluir productos agregados manualmente en la sesión actual
    Object.keys(tarifasModalState.addedProducts).forEach(prod => {
        if (!prodMap.has(prod)) prodMap.set(prod, []);
    });

    const items = [];
    prodMap.forEach((rowsList, prod) => {
        // Si estamos en alcance UNA sede, priorizar filas exactas de esa sede sobre las generales
        let workingRows = rowsList;
        if (scope === 'UNA' && kPuntoSel) {
            const exactas = rowsList.filter(r => {
                const kRowP = normalizarClaveTarifa(r.punto || '');
                return kRowP && !kRowP.includes('todas') && kRowP !== 'general' &&
                    (kRowP === kPuntoSel || kRowP.includes(kPuntoSel) || kPuntoSel.includes(kRowP));
            });
            if (exactas.length > 0) workingRows = exactas;
        }

        // 1. Calcular Vigente Hoy (mayor vigenteDesde <= hoyIso por sede)
        const vigentesPorSede = new Map();
        workingRows.forEach(r => {
            if (r.vigenteDesde <= hoyIso && r.precio !== null && r.precio > 0) {
                const kSede = normalizarClaveTarifa(r.punto || '') || '_general';
                const prev = vigentesPorSede.get(kSede);
                if (!prev || r.vigenteDesde >= prev.vigenteDesde) {
                    vigentesPorSede.set(kSede, r);
                }
            }
        });

        const preciosVigentesUnicos = Array.from(new Set(Array.from(vigentesPorSede.values()).map(r => r.precio)))
            .sort((a, b) => a - b);
        const precioVigente = preciosVigentesUnicos.length > 0 ? preciosVigentesUnicos[0] : null;
        const variaPorSede = preciosVigentesUnicos.length > 1;
        const maxPrecioVigente = preciosVigentesUnicos.length > 1 ? preciosVigentesUnicos[preciosVigentesUnicos.length - 1] : precioVigente;

        // 2. Calcular Programadas a Futuro (vigenteDesde > hoyIso)
        const futMap = new Map(); // fecha -> Set(precios)
        workingRows.forEach(r => {
            if (r.vigenteDesde > hoyIso && r.precio !== null && r.precio > 0) {
                if (!futMap.has(r.vigenteDesde)) futMap.set(r.vigenteDesde, new Set());
                futMap.get(r.vigenteDesde).add(r.precio);
            }
        });
        const programadas = Array.from(futMap.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([fecha, preciosSet]) => ({
                fecha,
                precios: Array.from(preciosSet).sort((a, b) => a - b)
            }));

        const esNuevo = Boolean(tarifasModalState.addedProducts[prod]) && rowsList.length === 0;
        const rawEdit = tarifasModalState.editedPrices[prod] !== undefined
            ? tarifasModalState.editedPrices[prod]
            : (tarifasModalState.addedProducts[prod] !== undefined ? tarifasModalState.addedProducts[prod] : '');
        const editNum = parsePrecioMonedaCliente(rawEdit);
        const estaModificado = (editNum !== null && editNum > 0) || esNuevo;

        items.push({
            producto: prod,
            precioVigente,
            maxPrecioVigente,
            variaPorSede,
            programadas,
            esNuevo,
            rawEdit,
            estaModificado
        });
    });

    items.sort((a, b) => a.producto.localeCompare(b.producto, 'es', { sensitivity: 'base' }));

    // Aplicar filtro rápido de vista
    const filtro = tarifasModalState.filtroVista || 'todos';
    const visibles = items.filter(it => {
        if (filtro === 'pendientes') return it.precioVigente === null && !it.esNuevo;
        if (filtro === 'programados') return it.programadas.length > 0;
        return true;
    });

    if (resumenEl) {
        resumenEl.textContent = `Mostrando ${visibles.length} de ${items.length} materias primas de ${provActual}.`;
    }

    if (visibles.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:#64748b;">No hay materias primas para este filtro en <strong>${escapeHtml(provActual)}</strong>. Use <em>➕ Agregar producto al proveedor</em> abajo para añadir una.</td></tr>`;
        actualizarEstadoBotonesModalTarifas();
        return;
    }

    tbody.innerHTML = visibles.map(it => {
        // Columna 2: Vigente Hoy
        let vigenteHtml = '<span class="tarifa-badge-pendiente">Sin precio</span>';
        if (it.precioVigente !== null) {
            if (it.variaPorSede) {
                vigenteHtml = `<strong>${formatearCOPTarifa(it.precioVigente)} – ${formatearCOPTarifa(it.maxPrecioVigente)}</strong><br><small style="color:#64748b; font-size:0.7rem;">varía por sede</small>`;
            } else {
                vigenteHtml = `<strong style="color:#0f172a;">${formatearCOPTarifa(it.precioVigente)}</strong>`;
            }
        }

        // Columna 3: Programada
        let progHtml = '<span style="color:#94a3b8;">—</span>';
        if (it.programadas.length > 0) {
            progHtml = it.programadas.map(pr => {
                const precioLabel = pr.precios.length > 1
                    ? `${formatearCOPTarifa(pr.precios[0])}–${formatearCOPTarifa(pr.precios[pr.precios.length - 1])}`
                    : formatearCOPTarifa(pr.precios[0]);
                return `<span class="tarifa-badge-programada" style="margin:1px 2px 1px 0;">📅 ${formatearFechaCortaDDMM(pr.fecha)}: ${precioLabel}</span>`;
            }).join(' ');
        }

        // Columna 5: Estado
        let estadoHtml = '';
        if (it.esNuevo) {
            estadoHtml = `<span class="tarifa-badge-programada">➕ Nuevo</span> <button type="button" class="btn-quitar-tarifa-nueva" data-prod="${escapeHtml(it.producto)}" title="Quitar de la lista" style="background:none; border:none; color:#dc2626; font-weight:700; cursor:pointer; font-size:0.85rem; padding:0 4px;">✕</button>`;
        } else if (it.estaModificado) {
            estadoHtml = '<span class="tarifa-badge-programada">✏️ Modificado</span>';
        } else if (it.precioVigente === null && it.programadas.length > 0) {
            estadoHtml = '<span class="tarifa-badge-programada">📅 Programada</span>';
        } else if (it.precioVigente === null) {
            estadoHtml = '<span class="tarifa-badge-pendiente">⚠️ Pendiente</span>';
        } else if (it.programadas.length > 0) {
            estadoHtml = '<span class="tarifa-badge-vigente">✅ Vigente</span>';
        } else {
            estadoHtml = '<span class="tarifa-badge-vigente">✅ Vigente</span>';
        }

        const placeholderTxt = it.precioVigente !== null ? `Actual: ${it.precioVigente}` : 'Ingresar $';
        const valAttr = (it.rawEdit !== '' && it.rawEdit !== null && it.rawEdit !== undefined) ? String(it.rawEdit) : '';

        return `
            <tr class="${it.estaModificado ? 'tarifa-row-modified' : ''}" data-tarifa-prod="${escapeHtml(it.producto)}">
                <td style="font-weight: 700;">${getEmojiForProduct(it.producto)} ${escapeHtml(it.producto)}</td>
                <td>${vigenteHtml}</td>
                <td>${progHtml}</td>
                <td>
                    <input type="number" class="tarifa-price-input" data-prod="${escapeHtml(it.producto)}" min="0" step="1" inputmode="numeric" placeholder="${escapeHtml(placeholderTxt)}" value="${escapeHtml(valAttr)}">
                </td>
                <td>${estadoHtml}</td>
            </tr>
        `;
    }).join('');

    // Listeners reactivos sobre inputs de precio y botones de quitar nuevos
    tbody.querySelectorAll('.tarifa-price-input').forEach(inp => {
        inp.addEventListener('input', () => {
            const prod = inp.getAttribute('data-prod');
            if (!prod) return;
            const rawVal = inp.value.trim();
            if (rawVal === '') {
                delete tarifasModalState.editedPrices[prod];
                if (tarifasModalState.addedProducts[prod] !== undefined) {
                    tarifasModalState.addedProducts[prod] = '';
                }
            } else {
                tarifasModalState.editedPrices[prod] = rawVal;
                if (tarifasModalState.addedProducts[prod] !== undefined) {
                    tarifasModalState.addedProducts[prod] = rawVal;
                }
            }
            const tr = inp.closest('tr');
            const numVal = parsePrecioMonedaCliente(rawVal);
            const modified = (numVal !== null && numVal > 0) || Boolean(tarifasModalState.addedProducts[prod]);
            if (tr) tr.classList.toggle('tarifa-row-modified', modified);
            actualizarEstadoBotonesModalTarifas();
        });
    });

    tbody.querySelectorAll('.btn-quitar-tarifa-nueva').forEach(btn => {
        btn.addEventListener('click', () => {
            const prod = btn.getAttribute('data-prod');
            if (!prod) return;
            delete tarifasModalState.addedProducts[prod];
            delete tarifasModalState.editedPrices[prod];
            renderTarifasModalTable();
        });
    });

    actualizarEstadoBotonesModalTarifas();
}

async function guardarTarifasMasivoAdmin() {
    if (!esUsuarioAdmin()) return;
    if (tarifasModalState.readOnlyMode) {
        alert('⚠️ El modal está en Modo Solo Lectura porque Google Apps Script aún no tiene desplegada la nueva versión de Code.gs.\n\nDespliegue Code.gs en Apps Script y luego pulse "🔄 Recargar".');
        return;
    }

    const proveedor = tarifasModalState.selectedProveedor;
    if (!proveedor) {
        alert('⚠️ Seleccione primero un proveedor.');
        return;
    }

    const cambios = obtenerCambiosPendientesTarifas();
    if (cambios.length === 0) {
        alert('ℹ️ No hay precios nuevos o modificados para guardar.\n\nEscriba al menos un valor en la columna "Nuevo Precio ($ COP)" o añada una materia prima.');
        return;
    }

    const vigenteDesde = (document.getElementById('tarifas-vigente-desde')?.value || '').trim();
    if (!vigenteDesde) {
        alert('⚠️ Seleccione la fecha "Vigente Desde".');
        return;
    }

    const modoAplicacion = document.querySelector('input[name="tarifas-modo-aplicacion"]:checked')?.value || 'futuras';
    const rangoDesde = (document.getElementById('tarifas-rango-desde')?.value || '').trim();
    const rangoHasta = (document.getElementById('tarifas-rango-hasta')?.value || '').trim();

    if (modoAplicacion === 'rango') {
        if (!rangoDesde || !rangoHasta) {
            alert('⚠️ Debe indicar las fechas "Desde" y "Hasta" para re-liquidar por rango.');
            return;
        }
        if (rangoDesde > rangoHasta) {
            alert('⚠️ La fecha "Desde" no puede ser mayor que la fecha "Hasta".');
            return;
        }
    }

    const puntoScope = tarifasModalState.puntoScope;
    const puntoDestino = puntoScope === 'UNA' ? (tarifasModalState.selectedPunto || '') : 'TODAS';
    const alcanceTexto = puntoScope === 'UNA' ? `Solo sede: ${puntoDestino}` : 'Todas las sedes del proveedor';

    const modoTexto = modoAplicacion === 'futuras'
        ? 'Solo desde fecha de vigencia (protege el histórico)'
        : (modoAplicacion === 'pendientes'
            ? 'Vigencia + liquidar recolecciones con precio vacío pendiente'
            : `Vigencia + re-liquidar rango ${formatearFechaLegibleCO(rangoDesde)} a ${formatearFechaLegibleCO(rangoHasta)}`);

    const resumenLista = cambios
        .slice(0, 12)
        .map(c => `  • ${c.producto}: ${formatearCOPTarifa(c.precio)}${c.esNuevo ? ' (Nuevo)' : ''}`)
        .join('\n') + (cambios.length > 12 ? `\n  ... y ${cambios.length - 12} más` : '');

    const confirmar = confirm(
        `🏷️ CONFIRMAR ACTUALIZACIÓN DE TARIFAS EN GOOGLE SHEETS\n\n` +
        `• Proveedor: ${proveedor}\n` +
        `• Alcance sedes: ${alcanceTexto}\n` +
        `• Vigente Desde: ${formatearFechaLegibleCO(vigenteDesde)} (${vigenteDesde})\n` +
        `• Modo aplicación: ${modoTexto}\n` +
        `• Materias primas a guardar (${cambios.length}):\n${resumenLista}\n\n` +
        `🛡️ Se creará respaldo automático en Google Sheets antes de aplicar los cambios. ¿Desea continuar?`
    );
    if (!confirmar) return;

    const btnGuardar = document.getElementById('btn-guardar-tarifas-masivo');
    const spinner = btnGuardar?.querySelector('.spinner');
    if (spinner) spinner.style.display = 'inline-block';
    tarifasModalState.isLoading = true;
    actualizarEstadoBotonesModalTarifas();

    try {
        const kProv = normalizarClaveTarifa(proveedor);
        const kPuntoSel = puntoScope === 'UNA' ? normalizarClaveTarifa(puntoDestino) : '';
        const rutaSugerida = (Array.isArray(MATRIZ_PUNTOS_RUTAS)
            ? ((kPuntoSel && MATRIZ_PUNTOS_RUTAS.find(it => it && normalizarClaveTarifa(it.proveedor) === kProv && normalizarClaveTarifa(it.punto) === kPuntoSel)?.ruta) ||
                MATRIZ_PUNTOS_RUTAS.find(it => it && normalizarClaveTarifa(it.proveedor) === kProv)?.ruta || '')
            : '') || (tarifasModalState.rows.find(r => normalizarClaveTarifa(r.proveedor) === kProv)?.ruta || 'Ruta General');

        const payload = {
            proveedor: proveedor,
            puntoScope: puntoDestino,
            punto: puntoDestino,
            alcancePunto: puntoScope,
            ruta: rutaSugerida,
            vigenteDesde: vigenteDesde,
            modoAplicacion: modoAplicacion,
            fechaDesde: modoAplicacion === 'rango' ? rangoDesde : '',
            fechaHasta: modoAplicacion === 'rango' ? rangoHasta : '',
            cambios: cambios.map(c => ({ producto: c.producto, precio: c.precio })),
            usuario: 'Administrador'
        };

        const data = await enviarMutacionTarifasConFallback('actualizarTarifasMasivo', payload);
        if (!data || data.result === 'error' || data.success === false) {
            throw new Error(data?.error || data?.mensaje || data?.message || 'Respuesta de error desde Google Apps Script');
        }

        const insertadasCount = Number(data.tarifasInsertadas ?? data.insertadas ?? 0);
        const actualizadasCount = Number(data.tarifasActualizadas ?? data.actualizadas ?? 0);
        const filasAfectadas = (insertadasCount + actualizadasCount) || Number(data.filasActualizadas || data.totalActualizadas || data.filasProgramadas || cambios.length);
        const reliquidadas = Number(
            data.reliquidadas ??
            data.reliquidacionRango?.filasActualizadas ??
            data.liquidacionPendientes?.totalLiquidadas ??
            data.totalLiquidadas ??
            data.filasRecoleccionesActualizadas ??
            0
        );
        const backupName = data.backupTarifas || data.backupSheetName || data.respaldo || '';
        const backupRec = data.backupRecolecciones || data.reliquidacionRango?.backupSheetName || data.liquidacionPendientes?.backupSheetName || '';
        const msgBackend = data.mensaje || data.message || '';

        tarifasModalState.editedPrices = {};
        tarifasModalState.addedProducts = {};

        alert(
            `✅ Tarifas guardadas y aplicadas exitosamente en Google Sheets:\n\n` +
            `• Proveedor: ${proveedor} (${alcanceTexto})\n` +
            `• Vigente Desde: ${formatearFechaLegibleCO(vigenteDesde)}\n` +
            `• Filas de tarifa aplicadas: ${filasAfectadas} (${insertadasCount} nuevas, ${actualizadasCount} actualizadas)` +
            (reliquidadas > 0 ? `\n• Recolecciones liquidadas/re-liquidadas: ${reliquidadas}` : '') +
            (backupName ? `\n• Respaldo Tarifas: ${backupName}` : '') +
            (backupRec ? `\n• Respaldo Recolecciones: ${backupRec}` : '') +
            (msgBackend ? `\n\nℹ️ ${msgBackend}` : '')
        );

        await cargarTarifasDesdeBackend(true);
        sincronizarCatalogosDesdeGviz();
    } catch (err) {
        console.error('[Tarifas] Error guardando tarifas masivo:', err);
        alert(`⚠️ No se pudieron guardar las tarifas en Google Sheets:\n${err.message}`);
    } finally {
        if (spinner) spinner.style.display = 'none';
        tarifasModalState.isLoading = false;
        actualizarEstadoBotonesModalTarifas();
    }
}

async function aplicarListaPreciosNov23Admin() {
    if (!esUsuarioAdmin()) return;
    if (tarifasModalState.readOnlyMode) {
        alert('⚠️ El modal está en Modo Solo Lectura porque Google Apps Script aún no tiene desplegada la nueva versión de Code.gs.\n\nDespliegue Code.gs en Apps Script y luego pulse "🔄 Recargar".');
        return;
    }

    const confirmar = confirm(
        `📅 CARGAR LISTA OFICIAL DE PRECIOS 23-NOV-2026\n\n` +
        `Se programarán en la hoja Tarifas las 86 tarifas oficiales de LISTA_DE_PRECIOS.xlsx (13 grupos de proveedores) con vigencia desde 23/11/2026:\n` +
        `  • El Rebajón, Sevillana (todas las sedes + Cavasa + Santa Elena)\n` +
        `  • Santa Elena (Manteca $3.200; Aceite intacto $3.600)\n` +
        `  • Caribe (Cavasa + Rutas 3 y 4, incl. Hueso de Pollo $50)\n` +
        `  • Carnes Maiale, Los Lagos, Orlando Martínez / Los Andes\n` +
        `  • Bárbara Gómez / La Reserva, Miguel Ángel Otero, Carnes Millán\n` +
        `  • Frigorivalle, Mercaunion y Jhonatan Martínez\n\n` +
        `🛡️ Seguridad contable:\n` +
        `• Se creará una pestaña de respaldo automática antes de modificar.\n` +
        `• Las tarifas anteriores siguen vigentes hasta el 22/11/2026 (no altera histórico).\n` +
        `• Operación 100% idempotente (no crea duplicados si ya se cargó).\n\n` +
        `¿Desea ejecutar la programación de la Lista 23-Nov-2026 ahora?`
    );
    if (!confirmar) return;

    const btnNov23 = document.getElementById('btn-tarifas-cargar-nov23');
    if (btnNov23) btnNov23.textContent = '⏳ Programando Lista 23-Nov...';
    tarifasModalState.isLoading = true;
    actualizarEstadoBotonesModalTarifas();

    try {
        const data = await enviarMutacionTarifasConFallback('aplicarListaPreciosNov23', {
            vigenteDesde: '2026-11-23',
            usuario: 'Administrador'
        });

        if (!data || data.result === 'error' || data.success === false) {
            throw new Error(data?.error || data?.mensaje || data?.message || 'Error ejecutando aplicarListaPreciosNov23');
        }

        const insertadas = Number(data.insertadas || 0);
        const actualizadas = Number(data.actualizadas || 0);
        const sinCambios = Number(data.sinCambios ?? data.omitidas ?? data.yaExistentes ?? 0);
        const programadas = insertadas + actualizadas || Number(data.filasProgramadas || data.totalProgramadas || 0);
        const backupName = data.backupSheetName || data.respaldo || 'Creado automáticamente';
        const msgBackend = data.mensaje || data.message || '';

        alert(
            `✅ Lista de Precios 23-Nov-2026 procesada con éxito:\n\n` +
            `• Nuevas/actualizadas (vigencia 23/11/2026): ${programadas} (${insertadas} insertadas, ${actualizadas} actualizadas)` +
            (sinCambios > 0 ? `\n• Filas ya existentes conservadas sin cambios: ${sinCambios}` : '') +
            `\n• Respaldo creado: ${backupName}` +
            (msgBackend ? `\n\nℹ️ ${msgBackend}` : '')
        );

        await cargarTarifasDesdeBackend(true);
        sincronizarCatalogosDesdeGviz();
    } catch (err) {
        console.error('[Tarifas] Error en aplicarListaPreciosNov23:', err);
        alert(`⚠️ No se pudo programar la Lista 23-Nov-2026:\n${err.message}`);
    } finally {
        tarifasModalState.isLoading = false;
        actualizarEstadoBotonesModalTarifas();
    }
}

function abrirModalGestionTarifas() {
    if (!esUsuarioAdmin()) {
        console.warn('🔒 Acceso denegado a Gestión de Tarifas: exclusivo para Administrador.');
        return;
    }

    const modal = document.getElementById('modal-gestion-tarifas');
    if (!modal) return;

    const hoyIso = obtenerFechaHoyIsoLocal();
    const vigInput = document.getElementById('tarifas-vigente-desde');
    if (vigInput) vigInput.value = hoyIso;

    const rDesde = document.getElementById('tarifas-rango-desde');
    const rHasta = document.getElementById('tarifas-rango-hasta');
    if (rDesde && !rDesde.value) rDesde.value = hoyIso;
    if (rHasta && !rHasta.value) rHasta.value = hoyIso;

    const radioFuturas = document.querySelector('input[name="tarifas-modo-aplicacion"][value="futuras"]');
    if (radioFuturas) radioFuturas.checked = true;
    const rangoBox = document.getElementById('tarifas-rango-fechas-box');
    if (rangoBox) rangoBox.style.display = 'none';

    const radioTodas = document.querySelector('input[name="tarifas-punto-scope"][value="TODAS"]');
    if (radioTodas) radioTodas.checked = true;

    const searchInput = document.getElementById('tarifas-prov-search');
    if (searchInput) searchInput.value = '';

    tarifasModalState.puntoScope = 'TODAS';
    tarifasModalState.selectedPunto = '';
    tarifasModalState.filtroVista = 'todos';
    tarifasModalState.provSearch = '';
    tarifasModalState.editedPrices = {};
    tarifasModalState.addedProducts = {};

    document.querySelectorAll('#tarifas-vista-filtro-group .btn-tarifa-pill').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-tarifa-filter') === 'todos');
    });

    poblarSelectAgregarProductoTarifas();
    modal.style.display = 'flex';
    cargarTarifasDesdeBackend(false);
}

function cerrarModalGestionTarifas() {
    const modal = document.getElementById('modal-gestion-tarifas');
    if (modal) modal.style.display = 'none';
}

function initAdminGestionTarifasModal() {
    const btnAbrir = document.getElementById('btn-admin-gestion-tarifas');
    const modal = document.getElementById('modal-gestion-tarifas');
    if (!btnAbrir || !modal) return;

    btnAbrir.addEventListener('click', abrirModalGestionTarifas);
    document.getElementById('btn-cerrar-modal-tarifas')?.addEventListener('click', cerrarModalGestionTarifas);
    document.getElementById('btn-cancelar-modal-tarifas')?.addEventListener('click', cerrarModalGestionTarifas);

    modal.addEventListener('click', (e) => {
        if (e.target === modal) cerrarModalGestionTarifas();
    });

    document.getElementById('btn-tarifas-recargar')?.addEventListener('click', () => {
        if (!esUsuarioAdmin()) return;
        tarifasModalState.editedPrices = {};
        tarifasModalState.addedProducts = {};
        cargarTarifasDesdeBackend(false);
    });

    document.getElementById('btn-tarifas-cargar-nov23')?.addEventListener('click', aplicarListaPreciosNov23Admin);
    document.getElementById('btn-guardar-tarifas-masivo')?.addEventListener('click', guardarTarifasMasivoAdmin);

    // Buscador rápido de proveedor
    document.getElementById('tarifas-prov-search')?.addEventListener('input', (e) => {
        tarifasModalState.provSearch = e.target.value || '';
        filtrarYPoblarSelectProveedoresTarifas();
        renderTarifasModalTable();
    });

    // Cambio de proveedor
    document.getElementById('tarifas-prov-select')?.addEventListener('change', (e) => {
        tarifasModalState.selectedProveedor = e.target.value || '';
        tarifasModalState.editedPrices = {};
        tarifasModalState.addedProducts = {};
        tarifasModalState.puntoScope = 'TODAS';
        tarifasModalState.selectedPunto = '';
        const radioTodas = document.querySelector('input[name="tarifas-punto-scope"][value="TODAS"]');
        if (radioTodas) radioTodas.checked = true;
        poblarSelectPuntosProveedorTarifas();
        renderTarifasModalTable();
    });

    // Alcance de sedes (Todas vs Una)
    document.querySelectorAll('input[name="tarifas-punto-scope"]').forEach(radio => {
        radio.addEventListener('change', () => {
            tarifasModalState.puntoScope = radio.value === 'UNA' ? 'UNA' : 'TODAS';
            tarifasModalState.editedPrices = {};
            tarifasModalState.addedProducts = {};
            poblarSelectPuntosProveedorTarifas();
            renderTarifasModalTable();
        });
    });

    // Cambio de sede específica
    document.getElementById('tarifas-punto-select')?.addEventListener('change', (e) => {
        tarifasModalState.selectedPunto = e.target.value || '';
        tarifasModalState.editedPrices = {};
        tarifasModalState.addedProducts = {};
        renderTarifasModalTable();
    });

    // Atajos de fecha de vigencia
    document.getElementById('btn-tarifas-fecha-nov23')?.addEventListener('click', () => {
        const vigInput = document.getElementById('tarifas-vigente-desde');
        if (vigInput) vigInput.value = '2026-11-23';
    });
    document.getElementById('btn-tarifas-fecha-hoy')?.addEventListener('click', () => {
        const vigInput = document.getElementById('tarifas-vigente-desde');
        if (vigInput) vigInput.value = obtenerFechaHoyIsoLocal();
    });

    // Filtro rápido de vista (Todos / Solo Pendiente Precio / Programados a Futuro)
    document.querySelectorAll('#tarifas-vista-filtro-group .btn-tarifa-pill').forEach(btn => {
        btn.addEventListener('click', () => {
            const filter = btn.getAttribute('data-tarifa-filter') || 'todos';
            tarifasModalState.filtroVista = filter;
            document.querySelectorAll('#tarifas-vista-filtro-group .btn-tarifa-pill').forEach(b => {
                b.classList.toggle('active', b === btn);
            });
            renderTarifasModalTable();
        });
    });

    // Botón rápido: + Agregar producto al proveedor
    document.getElementById('btn-tarifas-add-prod')?.addEventListener('click', () => {
        if (!esUsuarioAdmin()) return;
        const prodSel = document.getElementById('tarifas-add-prod-select');
        const precioInp = document.getElementById('tarifas-add-prod-precio');
        const prod = String(prodSel?.value || '').trim().toUpperCase();
        const precioNum = parsePrecioMonedaCliente(precioInp?.value);

        if (!tarifasModalState.selectedProveedor) {
            alert('⚠️ Seleccione primero un proveedor.');
            return;
        }
        if (!prod) {
            alert('⚠️ Seleccione una materia prima de la lista.');
            if (prodSel) prodSel.focus();
            return;
        }
        if (precioNum === null || precioNum <= 0) {
            alert('⚠️ Ingrese un precio válido en pesos COP mayor a 0.');
            if (precioInp) precioInp.focus();
            return;
        }

        tarifasModalState.addedProducts[prod] = String(precioNum);
        tarifasModalState.editedPrices[prod] = String(precioNum);

        // Asegurar que la fila agregada sea visible si el usuario tenía otro filtro activo
        if (tarifasModalState.filtroVista !== 'todos') {
            tarifasModalState.filtroVista = 'todos';
            document.querySelectorAll('#tarifas-vista-filtro-group .btn-tarifa-pill').forEach(b => {
                b.classList.toggle('active', b.getAttribute('data-tarifa-filter') === 'todos');
            });
        }

        if (prodSel) prodSel.value = '';
        if (precioInp) precioInp.value = '';
        renderTarifasModalTable();

        const targetRow = document.querySelector(`#tarifas-edit-table-body tr[data-tarifa-prod="${CSS.escape ? CSS.escape(prod) : prod}"]`);
        if (targetRow) targetRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    // Selector de alcance de aplicación (mostrar/ocultar rango de fechas)
    document.querySelectorAll('input[name="tarifas-modo-aplicacion"]').forEach(radio => {
        radio.addEventListener('change', () => {
            const box = document.getElementById('tarifas-rango-fechas-box');
            if (box) box.style.display = radio.value === 'rango' ? 'block' : 'none';
        });
    });
}
