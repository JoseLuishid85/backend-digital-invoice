const { Router } = require('express');
const { verificarTokenVendedor, verificarPermiso } = require('../middlewares/authVendedoresMiddleware');
const { PERMISOS } = require('../utils/permisos');
const {
    obtenerResumenAdmin,
    listarVentasAdmin,
    listarDeudasAdmin,
    listarPagosAdmin,
    obtenerComprobanteAdmin,
    verificarPago,
} = require('../controllers/adminController');
const {
    listarComisionesAdmin,
    cerrarComisiones,
    marcarComisionPagada,
    reabrirComision,
    listarMetas,
    guardarMeta,
    listarCuotas,
    guardarCuotas,
    obtenerReglas,
    guardarReglas,
} = require('../controllers/comisionesController');
const { consultarVentasAdmin, consultarPedidosAdmin } = require('../controllers/consultasController');
const { listarVisitasAdmin } = require('../controllers/visitasController');
const { listarClientesAdmin, obtenerHistorialAdmin } = require('../controllers/clientesController');
const {
    listarPedidosAdmin, entregarPedido, documentoPedido, revisionPedido, validarPedido, procesarPedido,
} = require('../controllers/pedidosController');
const {
    conTipo, listarRegistros, crearRegistro, actualizarRegistro, eliminarRegistro,
} = require('../controllers/nivelesPlazosController');

const router = Router();

// Middleware dinámico: verifica token + permiso (los Administradores pasan automáticamente en verificarPermiso)
const conPermiso = (permiso) => [verificarTokenVendedor, verificarPermiso(permiso)];

// Resumen / Dashboard
router.get('/resumen', conPermiso('resumen.ver'), obtenerResumenAdmin);

// Ventas
router.get('/ventas', conPermiso('ventas.ver'), listarVentasAdmin);

// Clientes
router.get('/clientes', conPermiso('clientes.ver'), listarClientesAdmin);
router.get('/clientes/:id/historial', conPermiso('clientes.ver'), obtenerHistorialAdmin);

// Pedidos
router.get('/pedidos', conPermiso(['pedidos.ver', PERMISOS.validarPedido]), listarPedidosAdmin);
router.get('/pedidos/:id/validacion', conPermiso(PERMISOS.validarPedido), revisionPedido);
router.patch('/pedidos/:id/validar', conPermiso(PERMISOS.validarPedido), validarPedido);
router.patch('/pedidos/:id/proceso', conPermiso(PERMISOS.procesarPedido), procesarPedido);
router.post('/pedidos/:id/entrega', conPermiso(PERMISOS.facturarPedido), entregarPedido);
router.get('/pedidos/:id/documento', conPermiso(['pedidos.ver', PERMISOS.facturarPedido]), documentoPedido);

// Deudas / Cartera
router.get('/deudas', conPermiso('deudas.ver'), listarDeudasAdmin);

// Pagos
router.get('/pagos', conPermiso('pagos.ver'), listarPagosAdmin);
router.get('/pagos/:id/comprobante', conPermiso(['pagos.ver', 'pagos.verificar']), obtenerComprobanteAdmin);
router.patch('/pagos/:id/verificacion', conPermiso('pagos.verificar'), verificarPago);

// Comisiones
router.get('/comisiones', conPermiso('comisiones.ver'), listarComisionesAdmin);
router.post('/comisiones/:periodo/cerrar', conPermiso('comisiones.cerrar'), cerrarComisiones);
router.patch('/comisiones/:id/pagada', conPermiso('comisiones.pagar'), marcarComisionPagada);
router.delete('/comisiones/:id', conPermiso('comisiones.reabrir'), reabrirComision);

// Metas
router.get('/metas', conPermiso('metas.ver'), listarMetas);
router.put('/metas', conPermiso('metas.editar'), guardarMeta);

// Bonificaciones / Reglas
router.get('/bonificaciones/reglas', conPermiso('bonificaciones.ver'), obtenerReglas);
router.put('/bonificaciones/reglas', conPermiso('bonificaciones.editar'), guardarReglas);

// Visitas y Cuotas
router.get('/visitas', conPermiso('visitas.ver'), listarVisitasAdmin);
router.get('/cuotas', conPermiso('cuotas.ver'), listarCuotas);
router.put('/cuotas', conPermiso('cuotas.editar'), guardarCuotas);

// Consultas / Reportes
router.get('/consultas/ventas', conPermiso('consultas.ventas'), consultarVentasAdmin);
router.get('/consultas/pedidos', conPermiso('consultas.pedidos'), consultarPedidosAdmin);

// Niveles y Plazos (configuración)
for (const tipo of ['niveles', 'plazos']) {
    router.get(`/${tipo}`, conPermiso(`${tipo}.ver`), conTipo(tipo), listarRegistros);
    router.post(`/${tipo}`, conPermiso(`${tipo}.crear`), conTipo(tipo), crearRegistro);
    router.put(`/${tipo}/:id`, conPermiso(`${tipo}.editar`), conTipo(tipo), actualizarRegistro);
    router.delete(`/${tipo}/:id`, conPermiso(`${tipo}.eliminar`), conTipo(tipo), eliminarRegistro);
}

module.exports = router;