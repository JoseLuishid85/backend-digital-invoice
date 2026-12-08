const jwt = require('jsonwebtoken');
const { HOJAS, leerHoja } = require('../services/googleSheetsService');
const { NIVELES, mismoId, esAdministrador, usuarioActivo, responderError, aTexto } = require('../utils/cartera');
const { tienePermiso } = require('../utils/permisos');

const esActivo = (valor) => {
    const v = aTexto(valor).toLowerCase();
    return v === 'true' || v === '1' || v === 'si' || v === 'sí' || v === 'activo' || v === 'verdadero';
};

// Exige "Authorization: Bearer <token>" y deja los datos del usuario en req.vendedor.
const verificarTokenVendedor = (req, res, next) => {
    const [tipo, token] = (req.headers.authorization || '').split(' ');
    if (tipo !== 'Bearer' || !token) {
        return res.status(401).json({ ok: false, mensaje: 'Falta el token de acceso.' });
    }

    try {
        const datos = jwt.verify(token, process.env.JWT_SECRET);
        const idUsuario = datos.id_usuario ?? datos.id_vendedor;
        req.vendedor = {
            id_vendedor: idUsuario,
            id_usuario: idUsuario,
            nombre: datos.nombre,
            email: datos.email,
            id_rol: datos.id_rol || '',
            rol: datos.rol || datos.nivel_acceso || NIVELES.vendedor,
            nivel_acceso: datos.nivel_acceso || datos.rol || NIVELES.vendedor,
        };
        return next();
    } catch (error) {
        const mensaje = error.name === 'TokenExpiredError'
            ? 'La sesión expiró. Inicia sesión de nuevo.'
            : 'Token inválido.';
        return res.status(401).json({ ok: false, mensaje });
    }
};

// Va después de verificarTokenVendedor. Confirma en la hoja Usuarios que el usuario sigue activo y que su nivel
// actual cumple la condición.
const exigirNivel = (cumple, mensaje) => async (req, res, next) => {
    if (!cumple(req.vendedor?.nivel_acceso)) return res.status(403).json({ ok: false, mensaje });

    try {
        const { filas } = await leerHoja(HOJAS.usuarios);
        const usuario = filas.find((u) => mismoId(u.id_usuario, req.vendedor.id_usuario));
        if (!usuario || !usuarioActivo(usuario) || !cumple(usuario.nivel_acceso)) {
            return res.status(403).json({ ok: false, mensaje });
        }
        return next();
    } catch (error) {
        return responderError(res, error, 'Error al verificar el nivel de acceso');
    }
};

const verificarAdministrador = exigirNivel(esAdministrador, 'Solo un administrador puede ver esta sección.');

// Consulta en Google Sheets (Usuarios + Roles + Permisos + Rol_Permisos) si el usuario tiene el permiso
/*
const verificarPermiso = (permisosRequeridos) => {
    const listaRequerida = (Array.isArray(permisosRequeridos) ? permisosRequeridos : [permisosRequeridos])
        .map((p) => aTexto(p).toLowerCase())
        .filter(Boolean);

    return async (req, res, next) => {
        try {
            const idUsuario = req.vendedor?.id_usuario;
            if (!idUsuario) {
                return res.status(401).json({ ok: false, mensaje: 'Sesión no válida o no identificada.' });
            }

            const [resUsuarios, resRoles, resPermisos, resRolPermisos] = await Promise.all([
                leerHoja(HOJAS.usuarios),
                leerHoja(HOJAS.roles || 'Roles'),
                leerHoja(HOJAS.permisos || 'Permisos'),
                leerHoja(HOJAS.rolPermisos || 'Rol_Permisos'),
            ]);

            const usuario = resUsuarios.filas.find((u) => mismoId(u.id_usuario, idUsuario));
            if (!usuario || !usuarioActivo(usuario)) {
                return res.status(403).json({ ok: false, mensaje: 'No tienes permiso para hacer esta acción.' });
            }

            if (esAdministrador(usuario.nivel_acceso)) {
                return next();
            }

            const rolFila = resRoles.filas.find((r) => {
                const nombreRol = aTexto(r.nombre_rol ?? r.nombre).toLowerCase();
                const nivelUsuario = aTexto(usuario.nivel_acceso).toLowerCase();
                return (usuario.id_rol && mismoId(r.id_rol, usuario.id_rol)) ||
                    (nivelUsuario && nombreRol === nivelUsuario);
            });

            const estadoRol = rolFila?.estado ?? rolFila?.activo;
            if (rolFila && estadoRol !== undefined && estadoRol !== '' && !esActivo(estadoRol)) {
                return res.status(403).json({ ok: false, mensaje: 'No tienes permiso para hacer esta acción.' });
            }

            if (typeof tienePermiso === 'function' && listaRequerida.some((p) => tienePermiso(usuario.nivel_acceso, p))) {
                return next();
            }

            if (!rolFila) {
                return res.status(403).json({ ok: false, mensaje: 'No tienes permiso para hacer esta acción.' });
            }

            const codigoPorId = new Map();
            for (const p of resPermisos.filas) {
                const estadoPermiso = p.estado ?? p.activo;
                if (estadoPermiso !== undefined && estadoPermiso !== '' && !esActivo(estadoPermiso)) continue;

                const idPerm = aTexto(p.id_permiso);
                const codigo = aTexto(p.codigo_permiso ?? p.codigo).toLowerCase();
                if (idPerm && codigo) codigoPorId.set(idPerm, codigo);
            }

            const permisosDelRol = new Set();
            for (const rp of resRolPermisos.filas) {
                if (!mismoId(rp.id_rol, rolFila.id_rol)) continue;

                const habilitado = rp.permitido ?? rp.habilitado ?? rp.activo;
                if (habilitado !== undefined && habilitado !== '' && !esActivo(habilitado)) continue;

                const codigo = codigoPorId.get(aTexto(rp.id_permiso));
                if (codigo) permisosDelRol.add(codigo);
            }

            const autorizado = listaRequerida.some((p) => permisosDelRol.has(p));
            if (!autorizado) {
                return res.status(403).json({ ok: false, mensaje: 'No tienes permiso para hacer esta acción.' });
            }

            return next();
        } catch (error) {
            return responderError(res, error, 'Error al verificar permisos');
        }
    };
};*/

const verificarPermiso = (permisosRequeridos) => {
    const listaRequerida = (Array.isArray(permisosRequeridos) ? permisosRequeridos : [permisosRequeridos])
        .map((p) => aTexto(p).toLowerCase())
        .filter(Boolean);

    const responderSinPermiso = (res, permisosFaltantes = listaRequerida, detalleMap = new Map()) => {
        const etiquetas = permisosFaltantes.map((cod) => {
            const desc = detalleMap.get(cod);
            return desc ? `${cod} (${desc})` : cod;
        });

        const textoPermisos = etiquetas.length ? ` Permiso requerido: ${etiquetas.join(', ')}.` : '';

        return res.status(403).json({
            ok: false,
            mensaje: `No tienes permiso para hacer esta acción.${textoPermisos}`,
            permisos_requeridos: listaRequerida,
            permisos_faltantes: permisosFaltantes,
        });
    };

    return async (req, res, next) => {
        try {
            const idUsuario = req.vendedor?.id_usuario;
            if (!idUsuario) {
                return res.status(401).json({ ok: false, mensaje: 'Sesión no válida o no identificada.' });
            }

            const [resUsuarios, resRoles, resPermisos, resRolPermisos] = await Promise.all([
                leerHoja(HOJAS.usuarios),
                leerHoja(HOJAS.roles || 'Roles'),
                leerHoja(HOJAS.permisos || 'Permisos'),
                leerHoja(HOJAS.rolPermisos || 'Rol_Permisos'),
            ]);

            const usuario = resUsuarios.filas.find((u) => mismoId(u.id_usuario, idUsuario));
            if (!usuario || !usuarioActivo(usuario)) {
                return responderSinPermiso(res);
            }

            if (esAdministrador(usuario.nivel_acceso)) {
                return next();
            }

            const rolFila = resRoles.filas.find((r) => {
                const nombreRol = aTexto(r.nombre_rol ?? r.nombre).toLowerCase();
                const nivelUsuario = aTexto(usuario.nivel_acceso).toLowerCase();
                return (usuario.id_rol && mismoId(r.id_rol, usuario.id_rol)) ||
                    (nivelUsuario && nombreRol === nivelUsuario);
            });

            // Mapa código -> descripción para mostrar en el mensaje si falta el permiso
            const descripcionPorCodigo = new Map();
            const codigoPorId = new Map();
            for (const p of resPermisos.filas) {
                const codigo = aTexto(p.codigo_permiso ?? p.codigo).toLowerCase();
                const descripcion = aTexto(p.descripcion);
                if (codigo && descripcion && !descripcionPorCodigo.has(codigo)) {
                    descripcionPorCodigo.set(codigo, descripcion);
                }

                const estadoPermiso = p.estado ?? p.activo;
                if (estadoPermiso !== undefined && estadoPermiso !== '' && !esActivo(estadoPermiso)) continue;

                const idPerm = aTexto(p.id_permiso);
                if (idPerm && codigo) codigoPorId.set(idPerm, codigo);
            }

            const estadoRol = rolFila?.estado ?? rolFila?.activo;
            if (rolFila && estadoRol !== undefined && estadoRol !== '' && !esActivo(estadoRol)) {
                return responderSinPermiso(res, listaRequerida, descripcionPorCodigo);
            }

            if (typeof tienePermiso === 'function' && listaRequerida.some((p) => tienePermiso(usuario.nivel_acceso, p))) {
                return next();
            }

            if (!rolFila) {
                return responderSinPermiso(res, listaRequerida, descripcionPorCodigo);
            }

            const permisosDelRol = new Set();
            for (const rp of resRolPermisos.filas) {
                if (!mismoId(rp.id_rol, rolFila.id_rol)) continue;

                const habilitado = rp.permitido ?? rp.habilitado ?? rp.activo;
                if (habilitado !== undefined && habilitado !== '' && !esActivo(habilitado)) continue;

                const codigo = codigoPorId.get(aTexto(rp.id_permiso));
                if (codigo) permisosDelRol.add(codigo);
            }

            const autorizado = listaRequerida.some((p) => permisosDelRol.has(p));
            if (!autorizado) {
                return responderSinPermiso(res, listaRequerida, descripcionPorCodigo);
            }

            return next();
        } catch (error) {
            return responderError(res, error, 'Error al verificar permisos');
        }
    };
};

module.exports = { verificarTokenVendedor, verificarAdministrador, verificarPermiso };