// Agrega a Ventas y Deudas las columnas de la factura impresa: numero_factura_impresa (ej. 00137336) y
// numero_control (ej. 00-012378). Se puede correr varias veces: solo agrega lo que falta y no borra nada.
// No es obligatorio: la primera factura que se emite también las agrega.
// Uso: node scripts/prepararFacturacion.js
require('dotenv').config({ quiet: true });
const { HOJAS, agregarColumnas } = require('../services/googleSheetsService');

const COLUMNAS = ['numero_factura_impresa', 'numero_control'];

const preparar = async () => {
    for (const hoja of [HOJAS.ventas, HOJAS.deudas]) {
        const agregadas = await agregarColumnas(hoja, COLUMNAS);
        console.log(agregadas.length
            ? `Pestaña "${hoja}": columnas agregadas ${agregadas.join(', ')}.`
            : `Pestaña "${hoja}": ya tenía las columnas.`);
    }
};

preparar().catch((error) => {
    console.error('Error al preparar la facturación:', error.message);
    process.exit(1);
});
