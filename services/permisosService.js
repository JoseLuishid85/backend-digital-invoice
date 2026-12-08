// services/permisosService.js
const { HOJAS, leerHoja } = require('./googleSheetsService');
const { aTexto, NIVELES } = require('../utils/cartera');

const obtenerRolYPermisos = async (usuario) => {
    const idRolUsuario = aTexto(usuario.id_rol);
    const nombreNivel = aTexto(usuario.nivel_acceso) || NIVELES.vendedor;

    const [{ filas: filasRoles }, { filas: filasPermisos }, { filas: filasAsignaciones }] =
        await Promise.all([
            leerHoja(HOJAS.roles),
            leerHoja(HOJAS.permisos),
            leerHoja(HOJAS.rolPermisos),
        ]);

    // 1. Buscar el rol en la hoja Roles por id_rol o por nombre_rol
    const rolEncontrado = filasRoles.find((r) => {
        const estadoOk = !aTexto(r.estado) || aTexto(r.estado).toUpperCase() === 'ACTIVO';
        if (!estadoOk) return false;
        if (idRolUsuario && aTexto(r.id_rol).toUpperCase() === idRolUsuario.toUpperCase()) return true;
        return aTexto(r.nombre_rol).toLowerCase() === nombreNivel.toLowerCase();
    });

    const idRolEfectivo = aTexto(rolEncontrado?.id_rol) || idRolUsuario;
    const nombreRolEfectivo = aTexto(rolEncontrado?.nombre_rol) || nombreNivel;
    const subtituloMenu = aTexto(rolEncontrado?.subtitulo_menu) || nombreRolEfectivo;

    // 2. Mapa de permisos activos por id_permiso
    const permisosActivosPorId = new Map();
    for (const p of filasPermisos) {
        const activo = !aTexto(p.estado) || aTexto(p.estado).toUpperCase() === 'ACTIVO';
        const codigo = aTexto(p.codigo_permiso);
        if (activo && aTexto(p.id_permiso) && codigo) {
            permisosActivosPorId.set(aTexto(p.id_permiso), codigo);
        }
    }

    // 3. Filtrar asignaciones del rol donde permitido sea TRUE / true / 1
    const codigosPermisos = new Set();
    for (const asig of filasAsignaciones) {
        const mismoRol = idRolEfectivo && aTexto(asig.id_rol).toUpperCase() === idRolEfectivo.toUpperCase();
        const permitido = String(asig.permitido ?? '').trim().toUpperCase();
        const habilitado = permitido === 'TRUE' || permitido === '1' || permitido === 'SI' || permitido === 'SÍ';

        if (mismoRol && habilitado) {
            const codigo = permisosActivosPorId.get(aTexto(asig.id_permiso));
            if (codigo) codigosPermisos.add(codigo);
        }
    }

    return {
        id_rol: idRolEfectivo || null,
        rol: nombreRolEfectivo,
        subtitulo_menu: subtituloMenu,
        permisos: Array.from(codigosPermisos),
    };
};

module.exports = { obtenerRolYPermisos };