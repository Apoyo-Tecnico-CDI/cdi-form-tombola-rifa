const fs = require('node:fs');
const path = require('node:path');

const ARCHIVO_POR_DEFECTO = process.env.PREINSCRIPCION_CSV_PATH
  ? path.resolve(process.env.PREINSCRIPCION_CSV_PATH)
  : path.join(__dirname, '..', 'database', 'bd_preinscripcion_cdi.csv');

const CABECERA = [
  'nombre',
  'cuenta',
  'anio',
  'telefono',
  'correo',
  'interes',
  'fecha_registro',
];

const DOMINIO_CORREO = 'unah.hn';
const ANIOS = ['1.er año', '2.º año', '3.er año', '4.º año', '5.º año o más'];
const INTERESES = [
  'Frontend',
  'Backend',
  'Móvil',
  'Datos',
  'Redes e infraestructura',
  'UX/UI',
  'Pruebas (QA)',
];

function normalizar(valor) {
  return String(valor ?? '').trim();
}

function validar(datos = {}) {
  const valores = {
    nombre: normalizar(datos.nombre),
    cuenta: normalizar(datos.cuenta),
    anio: normalizar(datos.anio),
    telefono: normalizar(datos.telefono),
    correo: normalizar(datos.correo).toLowerCase(),
    interes: normalizar(datos.interes),
  };

  const errores = {};

  if (valores.nombre.split(/\s+/).filter(Boolean).length < 2) {
    errores.nombre = 'Escribe tu nombre y apellido.';
  }
  if (!/^\d{8,11}$/.test(valores.cuenta)) {
    errores.cuenta = 'Debe tener entre 8 y 11 dígitos, solo números.';
  }
  if (!ANIOS.includes(valores.anio)) {
    errores.anio = 'Selecciona un año válido.';
  }
  if (!/^(\+?504)?[\s-]?\d{4}[\s-]?\d{4}$/.test(valores.telefono)) {
    errores.telefono = 'Escribe un número de 8 dígitos.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valores.correo)) {
    errores.correo = 'Escribe un correo válido.';
  } else if (!valores.correo.endsWith(`@${DOMINIO_CORREO}`)) {
    errores.correo = `Usa tu correo institucional (@${DOMINIO_CORREO}).`;
  }
  if (valores.interes && !INTERESES.includes(valores.interes)) {
    errores.interes = 'Selecciona un área de interés válida.';
  }

  return { errores, valores };
}

function errorCon(codigo, mensaje, errores) {
  const error = new Error(mensaje);
  error.code = codigo;
  if (errores) error.errores = errores;
  return error;
}

function escaparCSV(valor) {
  const texto = String(valor ?? '');
  return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

function parsearLineaCSV(linea) {
  const campos = [];
  let actual = '';
  let entreComillas = false;

  for (let i = 0; i < linea.length; i += 1) {
    const caracter = linea[i];

    if (entreComillas) {
      if (caracter === '"') {
        if (linea[i + 1] === '"') {
          actual += '"';
          i += 1;
        } else {
          entreComillas = false;
        }
      } else {
        actual += caracter;
      }
      continue;
    }

    if (caracter === '"') {
      entreComillas = true;
    } else if (caracter === ',') {
      campos.push(actual);
      actual = '';
    } else {
      actual += caracter;
    }
  }

  campos.push(actual);
  return campos;
}

function asegurarArchivo(archivo) {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  if (!fs.existsSync(archivo) || fs.statSync(archivo).size === 0) {
    fs.writeFileSync(archivo, `${CABECERA.join(',')}\n`, 'utf8');
  }
}

function indiceDe(cabecera, nombre, porDefecto) {
  const indice = cabecera.indexOf(nombre);
  return indice === -1 ? porDefecto : indice;
}

function registrarPreinscripcion(datos, archivo = ARCHIVO_POR_DEFECTO) {
  const { errores, valores } = validar(datos);
  if (Object.keys(errores).length > 0) {
    throw errorCon(
      'VALIDACION',
      'Los datos del formulario no son válidos.',
      errores
    );
  }

  // Lectura, chequeo de duplicados y escritura síncronos: en un mismo proceso
  // dos peticiones no se intercalan entre el chequeo y el append.
  asegurarArchivo(archivo);
  const contenido = fs.readFileSync(archivo, 'utf8').replace(/^\uFEFF/, '');
  const lineas = contenido.split(/\r?\n/).filter((linea) => linea.trim() !== '');
  const cabecera = lineas.length > 0 ? parsearLineaCSV(lineas[0]) : CABECERA;
  const indiceCuenta = indiceDe(cabecera, 'cuenta', 1);
  const indiceCorreo = indiceDe(cabecera, 'correo', 4);

  const duplicado = lineas.slice(1).some((linea) => {
    const columnas = parsearLineaCSV(linea);
    const cuentaGuardada = normalizar(columnas[indiceCuenta]);
    const correoGuardado = normalizar(columnas[indiceCorreo]).toLowerCase();
    return cuentaGuardada === valores.cuenta || correoGuardado === valores.correo;
  });

  if (duplicado) {
    throw errorCon(
      'DUPLICADO',
      'Ya existe una pre-inscripción con ese número de cuenta o correo institucional.'
    );
  }

  const fechaRegistro = new Date().toISOString();
  const fila = [
    valores.nombre,
    valores.cuenta,
    valores.anio,
    valores.telefono,
    valores.correo,
    valores.interes,
    fechaRegistro,
  ]
    .map(escaparCSV)
    .join(',');
  const separador =
    contenido.length > 0 && !contenido.endsWith('\n') ? '\n' : '';

  fs.appendFileSync(archivo, `${separador}${fila}\n`, 'utf8');

  return { ...valores, fecha_registro: fechaRegistro };
}

function obtenerNombres(archivo = ARCHIVO_POR_DEFECTO) {
  if (!fs.existsSync(archivo)) return [];

  const contenido = fs.readFileSync(archivo, 'utf8').replace(/^\uFEFF/, '');
  const lineas = contenido.split(/\r?\n/).filter((linea) => linea.trim() !== '');
  if (lineas.length === 0) return [];

  const primeraLinea = parsearLineaCSV(lineas[0]).map((campo) =>
    normalizar(campo).toLowerCase()
  );
  const tieneCabecera = primeraLinea.includes('nombre');
  const indiceNombre = tieneCabecera
    ? indiceDe(primeraLinea, 'nombre', 0)
    : 0;
  const filas = tieneCabecera ? lineas.slice(1) : lineas;

  return filas
    .map((linea) => normalizar(parsearLineaCSV(linea)[indiceNombre]))
    .filter(Boolean);
}

async function registrarPreinscripcionDB(datos, pool = require('./db')) {
  const { errores, valores } = validar(datos);
  if (Object.keys(errores).length > 0) {
    throw errorCon(
      'VALIDACION',
      'Los datos del formulario no son válidos.',
      errores
    );
  }

  const fechaRegistro = new Date().toISOString();

  try {
    const { rows } = await pool.query(
      `INSERT INTO preinscripciones
        (nombre, cuenta, anio, telefono, correo, interes, fecha_registro)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING nombre, cuenta, anio, telefono, correo, interes, fecha_registro`,
      [
        valores.nombre,
        valores.cuenta,
        valores.anio,
        valores.telefono,
        valores.correo,
        valores.interes,
        fechaRegistro,
      ]
    );
    return rows[0];
  } catch (error) {
    // 23505 = violación de UNIQUE (cuenta o correo repetidos).
    if (error.code === '23505') {
      throw errorCon(
        'DUPLICADO',
        'Ya existe una pre-inscripción con ese número de cuenta o correo institucional.'
      );
    }
    throw error;
  }
}

async function obtenerNombresDB(pool = require('./db')) {
  const { rows } = await pool.query(
    'SELECT nombre FROM preinscripciones ORDER BY fecha_registro, id'
  );
  return rows.map((fila) => fila.nombre);
}

module.exports = {
  registrarPreinscripcion,
  registrarPreinscripcionDB,
  obtenerNombres,
  obtenerNombresDB,
  validar,
  escaparCSV,
  ARCHIVO_POR_DEFECTO,
  CABECERA,
};
