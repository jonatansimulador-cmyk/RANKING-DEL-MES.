// server.js (Código Final con Autenticación)

const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs'); 

const app = express();

// --- CONFIGURACIÓN DE MIDDLEWARE PARA MANEJAR FORMULARIOS Y SESIÓN ---
app.use(express.urlencoded({ extended: true })); // Para leer datos del formulario POST
app.use(express.static(path.join(__dirname, 'public'))); 

// --- CONFIGURACIÓN DE VISTAS ---
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs'); 

// --- CONFIGURACIÓN DE CARGA DE ARCHIVOS ---
const upload = multer({ dest: 'uploads/' }); 
if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
}

// --- DATOS GLOBALES ---
const processor = require('./dataProcessor');
let processedData = processor.initialData; 
let userRole = null; // Variable para almacenar el rol del usuario actual

// --- CONFIGURACIÓN DE CREDENCIALES ---
const CREDENTIALS = {
    admin: 'admin123',
    supervisor: 'Geincos25$',
    'lider core': 'Geincos25$'
};

// --- RUTA 1: LOGIN (Punto de Entrada) ---
app.get('/', (req, res) => {
    // Si el usuario ya está autenticado, redirigir al dashboard
    if (userRole) {
        return res.redirect('/dashboard');
    }
    // Renderiza la nueva interfaz de login
    res.render('login', { error: null });
});

// --- RUTA 2: PROCESAR LOGIN ---
app.post('/login', (req, res) => {
    const { role, password } = req.body;

    if (CREDENTIALS[role] && CREDENTIALS[role] === password) {
        userRole = role;
        return res.redirect('/dashboard');
    } else {
        userRole = null;
        return res.render('login', { error: 'Credenciales inválidas. Intente de nuevo.' });
    }
});

// --- RUTA 3: DASHBOARD (Protegida) ---
app.get('/dashboard', (req, res) => {
    // Lógica de protección: Si no hay rol, redirigir al login
    if (!userRole) {
        return res.redirect('/');
    }

    // El Administrador ve la interfaz de carga, otros ven el reporte
    if (userRole === 'admin') {
        return res.render('upload', { data: processedData, message: null });
    } else {
        // Supervisor o Líder Core ven el reporte actualizado
        return res.render('dashboard', { data: processedData, message: `Bienvenido, ${userRole}. Reporte actualizado.` });
    }
});

// --- RUTA 4: PROCESAR LOGOUT ---
app.get('/logout', (req, res) => {
    userRole = null;
    res.redirect('/');
});


// --- RUTA 5: PROCESAR SUBIDA (Solo ADMIN) ---
app.post('/upload', upload.single('excelFile'), (req, res) => {
    if (userRole !== 'admin') {
        return res.status(403).send('Acceso denegado. Solo el administrador puede subir archivos.');
    }
    
    try {
        if (!req.file) {
            return res.render('upload', { data: processedData, message: '⚠️ Error: No se seleccionó ningún archivo.' });
        }

        // ... (Lógica de procesamiento de datos - SIN CAMBIOS) ...
        const filePath = req.file.path;
        const workbook = XLSX.readFile(filePath);
        const sheetName = workbook.SheetNames[0];
        const rawData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

        processedData = processor.processNewData(rawData); 
        fs.unlinkSync(filePath);
        
        // Al terminar, redirigir al dashboard para que el admin vea la confirmación
        return res.render('dashboard', { 
            data: processedData, 
            message: `✅ Datos cargados y procesados con éxito. Reporte actualizado para todos los usuarios.`
        });

    } catch (error) {
        console.error('Error al procesar el archivo:', error);
        
        const initialData = processor.initialData;
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        
        res.render('upload', { data: initialData, message: '❌ Error al procesar el archivo. Verifique el formato.' });
    }
});


const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Servidor Node.js escuchando en http://localhost:${PORT}`);
});