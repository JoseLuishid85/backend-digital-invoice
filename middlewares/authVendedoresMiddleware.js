const jwt = require('jsonwebtoken');
const { HOJAS, leerHoja } = require('../services/googleSheetsService');
const { NIVELES, mismoId, esAdministrador, usuarioActivo, responderError } = require('../utils/cartera');
const { tienePermiso } = require('../utils/permisos');

// Exige "Authorization: Bearer <token>" y deja los datos del usuario en req.vendedor.
// id_vendedor es el id_usuario: es lo que guardan Clientes, Ventas e Historial_Logs en su columna id_vendedor.
const verificarTokenVendedor = (req, res, next) => {
    const [tipo, token] = (req.headers.authorization || '').split(' ');
    if (tipo !== 'Bearer' || !token) {
        return res.status(401).json({ ok: false, mensaje: 'Falta el token de acceso.' });
    }

    try {
        const datos = jwt.verify(token, process.env.JWT_SECRET);
        // Los tokens anteriores a la hoja Usuarios traen id_vendedor y no tienen nivel
        const idUsuario = datos.id_usuario ?? datos.id_vendedor;
        req.vendedor = {
            id_vendedor: idUsuario,
            id_usuario: idUsuario,
            nombre: datos.nombre,
            email: datos.email,
            nivel_acceso: datos.nivel_acceso || NIVELES.vendedor,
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
// actual cumple la condición: el token dura días y el nivel pudo cambiar después de iniciar sesión.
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

// Exige uno de los permisos de utils/permisos.js (PERMISOS); el Administrador los tiene todos
const verificarPermiso = (permiso) => exigirNivel(
    (nivel) => tienePermiso(nivel, permiso),
    'No tienes permiso para hacer esta acción.',
);

module.exports = { verificarTokenVendedor, verificarAdministrador, verificarPermiso };
