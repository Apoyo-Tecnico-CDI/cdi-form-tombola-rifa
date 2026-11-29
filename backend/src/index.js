require('dotenv').config();
const fs = require('node:fs');
const express = require('express');
const cors = require('cors');
const {
  registrarPreinscripcion,
  registrarPreinscripcionDB,
  obtenerNombres,
  obtenerNombresDB,
  escaparCSV,
  ARCHIVO_POR_DEFECTO,
  CABECERA,
} = require('./preinscripcion');

const usarDB = Boolean(process.env.DATABASE_URL);
const pool = usarDB ? require('./db') : null;

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '16kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

async function manejarPreinscripcion(req, res) {
  try {
    const registro = usarDB
      ? await registrarPreinscripcionDB(req.body, pool)
      : registrarPreinscripcion(req.body);

    return res.status(201).json({
      ok: true,
      mensaje: 'Pre-inscripción registrada correctamente.',
      registro,
    });
  } catch (error) {
    if (error.code === 'VALIDACION') {
      return res.status(400).json({
        ok: false,
        mensaje: 'Revisa los campos del formulario.',
        errores: error.errores,
      });
    }
    if (error.code === 'DUPLICADO') {
      return res.status(409).json({ ok: false, mensaje: error.message });
    }
    console.error('Error al registrar pre-inscripción:', error);
    return res.status(500).json({
      ok: false,
      mensaje: 'No se pudo registrar la pre-inscripción. Inténtalo de nuevo.',
    });
  }
}

async function manejarNombres(req, res) {
  try {
    const nombres = usarDB
      ? await obtenerNombresDB(pool)
      : obtenerNombres();

    return res.json({ ok: true, total: nombres.length, nombres });
  } catch (error) {
    console.error('Error al extraer nombres de pre-inscripción:', error);
    return res.status(500).json({
      ok: false,
      mensaje: 'No se pudieron extraer los nombres. Inténtalo de nuevo.',
    });
  }
}

async function manejarExportarCSV(req, res) {
  try {
    if (!usarDB) {
      const contenido = fs.existsSync(ARCHIVO_POR_DEFECTO)
        ? fs.readFileSync(ARCHIVO_POR_DEFECTO, 'utf8')
        : `${CABECERA.join(',')}\n`;
      return res.type('text/csv').send(contenido);
    }

    const { rows } = await pool.query(`
      SELECT nombre, cuenta, anio, telefono, correo, interes, fecha_registro
      FROM preinscripciones ORDER BY fecha_registro, id
    `);

    const lineas = [
      CABECERA.join(','),
      ...rows.map((fila) =>
        CABECERA.map((columna) => {
          const valor = fila[columna];
          return escaparCSV(valor instanceof Date ? valor.toISOString() : valor);
        }).join(',')
      ),
    ];

    return res.type('text/csv').send(`\uFEFF${lineas.join('\n')}\n`);
  } catch (error) {
    console.error('Error al exportar pre-inscripciones:', error);
    return res.status(500).json({
      ok: false,
      mensaje: 'No se pudo exportar el CSV. Inténtalo de nuevo.',
    });
  }
}

app.post('/api/preinscripcion', manejarPreinscripcion);
app.post('/api/registro', manejarPreinscripcion);
app.get('/api/preinscripcion/nombres', manejarNombres);
app.get('/api/nombres', manejarNombres);
app.get('/api/preinscripcion/export.csv', manejarExportarCSV);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Backend escuchando en http://localhost:${PORT}`);
  });
}

module.exports = app;
