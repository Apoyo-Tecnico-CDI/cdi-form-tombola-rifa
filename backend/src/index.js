require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { registrarPreinscripcion } = require('./preinscripcion');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '16kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

function manejarPreinscripcion(req, res) {
  try {
    const registro = registrarPreinscripcion(req.body);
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

app.post('/api/preinscripcion', manejarPreinscripcion);
app.post('/api/registro', manejarPreinscripcion);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Backend escuchando en http://localhost:${PORT}`);
  });
}

module.exports = app;
