"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { CAMPOS } from "./campos";
import styles from "./registro.module.css";

const VALORES_INICIALES = Object.fromEntries(CAMPOS.map((c) => [c.name, ""]));
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

function validarCampo(campo, valor) {
  if (campo.required && !valor.trim()) return "Este campo es obligatorio.";
  if (valor.trim() && campo.validar) return campo.validar(valor);
  return "";
}

export default function RegistroForm() {
  const [valores, setValores] = useState(VALORES_INICIALES);
  const [errores, setErrores] = useState({});
  const [fase, setFase] = useState("formulario"); // formulario | cargando | exito
  const [errorEnvio, setErrorEnvio] = useState("");

  useEffect(() => {
    if (fase !== "exito") return;
    const alTeclear = (e) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [fase]);

  function cambiar(e) {
    const { name, value } = e.target;
    setValores((v) => ({ ...v, [name]: value }));
    if (errores[name]) setErrores((er) => ({ ...er, [name]: "" }));
    if (errorEnvio) setErrorEnvio("");
  }

  function alSalir(campo) {
    setErrores((er) => ({
      ...er,
      [campo.name]: validarCampo(campo, valores[campo.name]),
    }));
  }

  async function enviar(e) {
    e.preventDefault();
    const nuevos = {};
    for (const campo of CAMPOS) {
      const msg = validarCampo(campo, valores[campo.name]);
      if (msg) nuevos[campo.name] = msg;
    }
    setErrores(nuevos);

    const primero = CAMPOS.find((c) => nuevos[c.name]);
    if (primero) {
      document.getElementById(primero.name)?.focus();
      return;
    }

    setErrorEnvio("");
    setFase("cargando");

    try {
      const respuesta = await fetch(`${API_URL}/api/preinscripcion`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(valores),
      });
      const cuerpo = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok) {
        if (cuerpo.errores) {
          setErrores((actuales) => ({ ...actuales, ...cuerpo.errores }));
          const primeroServidor = Object.keys(cuerpo.errores)[0];
          if (primeroServidor) {
            document.getElementById(primeroServidor)?.focus();
          }
        }
        throw new Error(
          cuerpo.mensaje || "No se pudo registrar tu pre-inscripción."
        );
      }

      setFase("exito");
    } catch (error) {
      setFase("formulario");
      setErrorEnvio(
        error.message || "No se pudo conectar con el servidor. Inténtalo de nuevo."
      );
    }
  }

  function cerrar() {
    setFase("formulario");
    setValores(VALORES_INICIALES);
    setErrores({});
    setErrorEnvio("");
  }

  return (
    <div className={styles.pagina}>
      <header className={styles.encabezado}>
        <Image
          src="/logo-cdi.png"
          alt="Logo del CDI"
          width={56}
          height={63}
          priority
          className={styles.logoMini}
        />
        <div>
          <p className={styles.siglas}>CDI</p>
          <p className={styles.subtitulo}>
            Centro de Desarrollo e Innovación · UNAH Campus Comayagua
          </p>
        </div>
      </header>

      <main className={styles.principal}>
        <section className={styles.tarjeta} aria-labelledby="titulo">
          <div className={styles.franja} aria-hidden="true" />
          <div className={styles.cuerpo}>
            <Image
              src="/logo-cdi.png"
              alt=""
              width={96}
              height={108}
              className={styles.logoGrande}
            />
            <h1 id="titulo" className={styles.titulo}>
              Pre-inscripción al CDI
            </h1>
            <p className={styles.intro}>
              Déjanos tus datos y te contactaremos. Solo te tomará un minuto.
            </p>

            <form onSubmit={enviar} noValidate className={styles.form}>
              {CAMPOS.map((campo) => {
                const error = errores[campo.name];
                const comunes = {
                  id: campo.name,
                  name: campo.name,
                  value: valores[campo.name],
                  onChange: cambiar,
                  onBlur: () => alSalir(campo),
                  required: campo.required,
                  "aria-invalid": error ? "true" : "false",
                  "aria-describedby": error ? `${campo.name}-error` : undefined,
                  className: `${styles.control} ${error ? styles.conError : ""}`,
                };
                return (
                  <div
                    key={campo.name}
                    className={`${styles.campo} ${campo.full ? styles.completo : ""}`}
                  >
                    <label htmlFor={campo.name} className={styles.etiqueta}>
                      {campo.label}
                      {campo.required && (
                        <span className={styles.asterisco} aria-hidden="true">
                          {" "}
                          *
                        </span>
                      )}
                    </label>
                    {campo.type === "select" ? (
                      <select {...comunes}>
                        <option value="">{campo.placeholder}</option>
                        {campo.opciones.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        {...comunes}
                        type={campo.type}
                        inputMode={campo.inputMode}
                        autoComplete={campo.autoComplete}
                        placeholder={campo.placeholder}
                      />
                    )}
                    {error && (
                      <p id={`${campo.name}-error`} className={styles.error}>
                        {error}
                      </p>
                    )}
                  </div>
                );
              })}

              {errorEnvio && (
                <p className={styles.errorGeneral} role="alert">
                  {errorEnvio}
                </p>
              )}

              <button
                type="submit"
                className={styles.boton}
                disabled={fase === "cargando"}
              >
                Inscribirse
              </button>
            </form>
          </div>
        </section>
      </main>

      {fase !== "formulario" && (
        <div className={styles.fondoModal}>
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-live="polite"
            aria-label={fase === "cargando" ? "Enviando" : "Pre-inscripción completada"}
          >
            {fase === "cargando" ? (
              <>
                <div className={styles.spinner} aria-hidden="true" />
                <p className={styles.modalTexto}>Enviando tu pre-inscripción…</p>
              </>
            ) : (
              <>
                <div className={styles.check} aria-hidden="true">
                  ✓
                </div>
                <p className={styles.modalTexto}>
                  Se ha pre-inscrito al CDI, estaremos poniéndonos en contacto
                  con usted mediante el correo institucional.
                </p>
                <button type="button" className={styles.boton} onClick={cerrar}>
                  Cerrar
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
