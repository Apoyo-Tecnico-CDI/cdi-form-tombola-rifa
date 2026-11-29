// Configuración del formulario de pre-inscripción.
// Para agregar, quitar o cambiar un campo, solo edita este arreglo.

// Dominio permitido para el correo institucional (cámbialo si es otro).
export const DOMINIO_CORREO = "unah.hn";

export const CAMPOS = [
  {
    name: "nombre",
    label: "Nombre completo",
    type: "text",
    required: true,
    autoComplete: "name",
    placeholder: "Ej. María Fernanda López",
    full: true,
    validar: (v) =>
      v.trim().split(/\s+/).length < 2 ? "Escribe tu nombre y apellido." : "",
  },
  {
    name: "cuenta",
    label: "Número de cuenta",
    type: "text",
    inputMode: "numeric",
    required: true,
    placeholder: "Ej. 20211001234",
    validar: (v) =>
      /^\d{8,11}$/.test(v.trim())
        ? ""
        : "Debe tener entre 8 y 11 dígitos, solo números.",
  },
  {
    name: "anio",
    label: "Año que estás cursando",
    type: "select",
    required: true,
    placeholder: "Selecciona una opción",
    opciones: ["1.er año", "2.º año", "3.er año", "4.º año", "5.º año o más"],
  },
  {
    name: "telefono",
    label: "Número de teléfono",
    type: "tel",
    required: true,
    autoComplete: "tel",
    placeholder: "Ej. 9999-9999",
    validar: (v) =>
      /^(\+?504)?[\s-]?\d{4}[\s-]?\d{4}$/.test(v.trim())
        ? ""
        : "Escribe un número de 8 dígitos.",
  },
  {
    name: "correo",
    label: "Correo institucional",
    type: "email",
    required: true,
    autoComplete: "email",
    placeholder: `usuario@${DOMINIO_CORREO}`,
    full: true,
    validar: (v) => {
      const correo = v.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))
        return "Escribe un correo válido.";
      if (!correo.endsWith(`@${DOMINIO_CORREO}`))
        return `Usa tu correo institucional (@${DOMINIO_CORREO}).`;
      return "";
    },
  },
  {
    name: "interes",
    label: "Área de interés (opcional)",
    type: "select",
    required: false,
    placeholder: "Selecciona una opción",
    opciones: [
      "Frontend",
      "Backend",
      "Móvil",
      "Datos",
      "Redes e infraestructura",
      "UX/UI",
      "Pruebas (QA)",
    ],
    full: true,
  },
];
