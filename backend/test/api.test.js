const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const directorio = fs.mkdtempSync(path.join(os.tmpdir(), 'api-preinscripcion-'));
process.env.PREINSCRIPCION_CSV_PATH = path.join(
  directorio,
  'bd_preinscripcion_cdi.csv'
);
const app = require('../src/index');

function datos(sobre = {}) {
  return {
    nombre: 'Ana María Pérez',
    cuenta: '20211004567',
    anio: '3.er año',
    telefono: '9999-8888',
    correo: 'ana.perez@unah.hn',
    interes: 'Datos',
    ...sobre,
  };
}

function opciones(datosFormulario) {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(datosFormulario),
  };
}

async function conServidor(fn) {
  const servidor = app.listen(0);
  await new Promise((resolver) => servidor.once('listening', resolver));
  const url = `http://127.0.0.1:${servidor.address().port}`;
  try {
    await fn(url);
  } finally {
    await new Promise((resolver, rechazar) =>
      servidor.close((error) => (error ? rechazar(error) : resolver()))
    );
  }
}

test('POST /api/preinscripcion registra y responde 201', async () => {
  await conServidor(async (url) => {
    const registro = datos({ cuenta: '20211004567' });
    const respuesta = await fetch(
      `${url}/api/preinscripcion`,
      opciones(registro)
    );

    assert.equal(respuesta.status, 201);
    const cuerpo = await respuesta.json();
    assert.equal(cuerpo.ok, true);
    assert.equal(cuerpo.registro.cuenta, registro.cuenta);

    const contenido = fs.readFileSync(
      process.env.PREINSCRIPCION_CSV_PATH,
      'utf8'
    );
    assert.match(contenido, /Ana María Pérez,20211004567/);
  });
});

test('POST /api/registro rechaza duplicados con 409', async () => {
  await conServidor(async (url) => {
    const registro = datos({
      cuenta: '20211004568',
      correo: 'ana.dos@unah.hn',
    });
    await fetch(`${url}/api/preinscripcion`, opciones(registro));

    const duplicado = await fetch(`${url}/api/registro`, opciones(registro));
    assert.equal(duplicado.status, 409);
    const cuerpo = await duplicado.json();
    assert.equal(cuerpo.ok, false);
  });
});

test('POST /api/preinscripcion rechaza datos inválidos con 400', async () => {
  await conServidor(async (url) => {
    const respuesta = await fetch(
      `${url}/api/preinscripcion`,
      opciones(
        datos({
          cuenta: '20211004569',
          correo: 'ana@gmail.com',
        })
      )
    );

    assert.equal(respuesta.status, 400);
    const cuerpo = await respuesta.json();
    assert.equal(cuerpo.ok, false);
    assert.ok(cuerpo.errores.correo);
  });
});

test('GET /api/preinscripcion/nombres devuelve los nombres registrados', async () => {
  await conServidor(async (url) => {
    await fetch(
      `${url}/api/preinscripcion`,
      opciones(
        datos({
          cuenta: '20211004600',
          correo: 'primero@unah.hn',
          nombre: 'Primero Tombola',
        })
      )
    );
    await fetch(
      `${url}/api/preinscripcion`,
      opciones(
        datos({
          cuenta: '20211004601',
          correo: 'segundo@unah.hn',
          nombre: 'Segundo Tombola',
        })
      )
    );

    for (const ruta of ['/api/preinscripcion/nombres', '/api/nombres']) {
      const respuesta = await fetch(`${url}${ruta}`);
      assert.equal(respuesta.status, 200);
      const cuerpo = await respuesta.json();
      assert.equal(cuerpo.ok, true);
      assert.equal(cuerpo.total, cuerpo.nombres.length);
      assert.ok(cuerpo.nombres.includes('Primero Tombola'));
      assert.ok(cuerpo.nombres.includes('Segundo Tombola'));
    }
  });
});
