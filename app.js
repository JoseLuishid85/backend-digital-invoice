require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { sequelize } = require('./models');
const { agregarColumnasFaltantes } = require('./config/columnas');
/*
const facturaRoutes = require('./routes/facturaRoutes');
const productoRoutes = require('./routes/productoRoutes');
const tasaRoutes = require('./routes/tasaRoutes');
*/

const app = express();
const PORT = process.env.PORT || 3000;
// Prefijo de todas las rutas: /bill/api en desarrollo (.env), /system/api en producción (.env-production)
const API = `/${(process.env.API_PREFIX || '/bill/api').replace(/^\/+|\/+$/g, '')}`;

// Middlewares globales
app.use(cors());
app.use(express.json()); 

// Rutas 
//Espero que todo Funcione
app.use(`${API}/facturas`, require('./routes/facturaRoutes'));
app.use(`${API}/productos`, require('./routes/productoRoutes'));
app.use(`${API}/tasas`, require('./routes/tasaRoutes'));

// Cartera de vendedores (Google Sheets)
app.use(`${API}/vendedores/clientes`, require('./routes/clientesRouter'));
app.use(`${API}/vendedores/deudas`, require('./routes/deudasRouter'));
app.use(`${API}/vendedores/pagos`, require('./routes/pagosRouter'));
app.use(`${API}/vendedores/ventas`, require('./routes/ventasRouter'));
app.use(`${API}/vendedores/pedidos`, require('./routes/pedidosRouter'));
app.use(`${API}/vendedores/resumen`, require('./routes/resumenRouter'));
app.use(`${API}/vendedores/productos`, require('./routes/productosRouter'));
app.use(`${API}/vendedores/tasas`, require('./routes/tasasRouter'));
app.use(`${API}/vendedores/bancos`, require('./routes/bancosRouter'));
app.use(`${API}/vendedores/comisiones`, require('./routes/comisionesRouter'));
app.use(`${API}/vendedores/visitas`, require('./routes/visitasRouter'));
app.use(`${API}/vendedores/consultas`, require('./routes/consultasRouter'));
app.use(`${API}/vendedores/admin`, require('./routes/adminRouter'));
app.use(`${API}/vendedores`, require('./routes/vendedoresRouter'));

// Ruta no encontrada
app.use((req, res) => {
    res.status(404).json({ ok: false, mensaje: 'Ruta no encontrada.' });
});

// Manejo centralizado de errores (incluye errores de Multer)
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        const mensajes = {
            LIMIT_FILE_SIZE: 'El archivo supera el tamaño máximo de 10 MB.',
            LIMIT_FILE_COUNT: 'Se enviaron demasiados archivos.',
        };
        const mensaje = mensajes[err.code] || `Error al subir el archivo: ${err.message}`;
        return res.status(400).json({ ok: false, mensaje });
    }
    console.error(err);
    res.status(err.status || 500).json({ ok: false, mensaje: err.message || 'Error interno del servidor.' });
});

// Conectar a la BD, sincronizar modelos y levantar el servidor
async function iniciar() {
    try {
        await sequelize.authenticate();
        console.log('Conexión a la base de datos exitosa.');

        await sequelize.sync(); // Crea las tablas si no existen
        await agregarColumnasFaltantes(sequelize); // Columnas nuevas en tablas ya existentes
        console.log('Modelos sincronizados.');

        app.listen(PORT, () => {
            console.log(`Servidor corriendo en http://localhost:${PORT}${API}`);
        });
    } catch (error) {
        console.error('Error al iniciar el servidor:', error);
        process.exit(1);
    }
}

iniciar();
