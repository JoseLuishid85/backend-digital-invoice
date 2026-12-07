const { aTexto, esAdministrador } = require('./cartera');

// Permisos de los pasos que no son del vendedor. Por ahora todos los tiene solo el Administrador; cuando se
// dividan por roles (Cobranza, Logística, Facturación...) basta con agregar el nivel_acceso en PERMISOS_POR_NIVEL
// con sus permisos (y su menú en frontend-vendedor). El Administrador siempre los tiene todos.
const PERMISOS = {
    validarPedido: 'pedidos.validar', // cobranza: revisa la deuda del cliente y valida el pedido
    procesarPedido: 'pedidos.proceso', // logística: pasa el pedido validado a En proceso
    facturarPedido: 'pedidos.facturar', // facturación: emite la factura con sus números
};

// nivel_acceso en minúsculas → lista de permisos. Ejemplo para más adelante:
//   cobranza: [PERMISOS.validarPedido], logistica: [PERMISOS.procesarPedido], facturacion: [PERMISOS.facturarPedido]
const PERMISOS_POR_NIVEL = {};

const tienePermiso = (nivel, permiso) => esAdministrador(nivel)
    || (PERMISOS_POR_NIVEL[aTexto(nivel).toLowerCase()] ?? []).includes(permiso);

module.exports = { PERMISOS, tienePermiso };
