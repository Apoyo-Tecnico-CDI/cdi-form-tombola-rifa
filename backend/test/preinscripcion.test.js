const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  registrarPreinscripcion,
  obtenerNombres,
  CABECERA,
} = require('../src/preinscripcion');

function archivoTemporal() {
  const directorio = fs.mkdtempSync(path.join(os.tmpdir(), 'preinscripcion-'));
  return path.join(directorio, 'bd_preinscripcion_cdi.csv');
}

function datos(sobre = {}) {
  return {
    nombre: 'María Fernanda López',
    cuenta: '20211001234',
    anio: '2.º año',
    telefono: '9999-9999',
    correo: 'maria.fernanda@unah.hn',
    interes: 'Backend',
    ...sobre,
  };
}

test('guarda un registro válido en el CSV', () => {
  const archivo = archivoTemporal();
  const registro = registrarPreinscripcion(datos(), archivo);

  assert.equal(registro.cuenta, '20211001234');
  assert.ok(registro.fecha_registro);

  const contenido = fs.readFileSync(archivo, 'utf8');
  const [cabecera, fila] = contenido.trim().split(/\r?\n/);
  assert.equal(cabecera, CABECERA.join(','));
  assert.ok(
    fila.startsWith(
      'María Fernanda López,20211001234,2.º año,9999-9999,maria.fernanda@unah.hn,Backend,'
    )
  );
});

test('rechaza datos incompletos o inválidos', () => {
  const archivo = archivoTemporal();

  assert.throws(
    () =>
      registrarPreinscripcion(
        datos({ cuenta: 'abc', correo: 'maria@gmail.com' }),
        archivo
      ),
    (error) =>
      error.code === 'VALIDACION' &&
      Boolean(error.errores.cuenta) &&
      Boolean(error.errores.correo)
  );

  assert.equal(fs.existsSync(archivo), false);
});

test('evita duplicados por cuenta o por correo', () => {
  const archivo = archivoTemporal();
  registrarPreinscripcion(datos(), archivo);

  assert.throws(
    () =>
      registrarPreinscripcion(
        datos({ correo: 'otro.estudiante@unah.hn' }),
        archivo
      ),
    (error) => error.code === 'DUPLICADO'
  );

  assert.throws(
    () =>
      registrarPreinscripcion(
        datos({ cuenta: '20229999999' }),
        archivo
      ),
    (error) => error.code === 'DUPLICADO'
  );

  const lineas = fs.readFileSync(archivo, 'utf8').trim().split(/\r?\n/);
  assert.equal(lineas.length, 2);
});

test('registra 100 pre-inscripciones en menos de 5 segundos', () => {
  const archivo = archivoTemporal();
  const inicio = Date.now();

  for (let i = 0; i < 100; i += 1) {
    registrarPreinscripcion(
      datos({
        cuenta: String(20211000000 + i),
        correo: `estudiante${i}@unah.hn`,
        nombre: `Estudiante ${i} Apellido`,
      }),
      archivo
    );
  }

  const transcurrido = Date.now() - inicio;
  assert.ok(transcurrido < 5000, `Tardó ${transcurrido} ms`);

  const lineas = fs.readFileSync(archivo, 'utf8').trim().split(/\r?\n/);
  assert.equal(lineas.length, 101);
});

test('extrae todos los nombres del CSV', () => {
  const archivo = archivoTemporal();
  registrarPreinscripcion(
    datos({ nombre: 'Primero Apellido' }),
    archivo
  );
  registrarPreinscripcion(
    datos({
      cuenta: '20211001235',
      correo: 'segundo@unah.hn',
      nombre: 'Segundo Apellido',
    }),
    archivo
  );

  assert.deepEqual(obtenerNombres(archivo), [
    'Primero Apellido',
    'Segundo Apellido',
  ]);
});

test('devuelve una lista vacía si el CSV no existe', () => {
  assert.deepEqual(obtenerNombres(archivoTemporal()), []);
});

test('extrae 1000 nombres en menos de 5 segundos', () => {
  const archivo = archivoTemporal();
  const filas = Array.from({ length: 1000 }, (_, i) => {
    const cuenta = String(20211000000 + i);
    return `Estudiante ${i} Apellido,${cuenta},1.er año,9999-9999,est${i}@unah.hn,,2026-01-01T00:00:00.000Z`;
  });
  fs.writeFileSync(
    archivo,
    `${[CABECERA.join(','), ...filas].join('\n')}\n`,
    'utf8'
  );

  const inicio = Date.now();
  const nombres = obtenerNombres(archivo);
  const transcurrido = Date.now() - inicio;

  assert.equal(nombres.length, 1000);
  assert.equal(nombres[0], 'Estudiante 0 Apellido');
  assert.equal(nombres[999], 'Estudiante 999 Apellido');
  assert.ok(transcurrido < 5000, `Tardó ${transcurrido} ms`);
});
