"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./tombola.module.css";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const VUELTAS = 20;
const INTERVALO_MS = 90;

function textoBoton(girando, disponibles) {
  if (girando) return "Girando…";
  if (disponibles === 0) return "No hay más participantes";
  return "Girar la tómbola";
}

export default function TombolaScreen() {
  const [fase, setFase] = useState("cargando"); // cargando | vacio | listo | error
  const [mensajeError, setMensajeError] = useState("");
  const [disponibles, setDisponibles] = useState([]);
  const [ganadores, setGanadores] = useState([]);
  const [nombreVisible, setNombreVisible] = useState("");
  const [girando, setGirando] = useState(false);
  const intervaloRef = useRef(null);

  useEffect(() => {
    void cargarNombres();
    return () => clearInterval(intervaloRef.current);
  }, []);

  async function cargarNombres() {
    setFase("cargando");
    setMensajeError("");
    try {
      const respuesta = await fetch(`${API_URL}/api/nombres`);
      const cuerpo = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok || !cuerpo.ok) {
        throw new Error(cuerpo.mensaje || "No se pudieron cargar los participantes.");
      }
      const participantes = cuerpo.nombres.map((nombre, id) => ({ id, nombre }));
      setDisponibles(participantes);
      setGanadores([]);
      setNombreVisible("");
      setFase(participantes.length === 0 ? "vacio" : "listo");
    } catch (error) {
      setMensajeError(
        error.message || "No se pudo conectar con el servidor. Inténtalo de nuevo."
      );
      setFase("error");
    }
  }

  function girar() {
    if (girando || disponibles.length === 0) return;
    setGirando(true);

    let vuelta = 0;
    intervaloRef.current = setInterval(() => {
      const al_azar = disponibles[Math.floor(Math.random() * disponibles.length)];
      setNombreVisible(al_azar.nombre);
      vuelta += 1;

      if (vuelta >= VUELTAS) {
        clearInterval(intervaloRef.current);
        const indiceGanador = Math.floor(Math.random() * disponibles.length);
        const ganador = disponibles[indiceGanador];
        setNombreVisible(ganador.nombre);
        setGanadores((g) => [...g, ganador]);
        setDisponibles((d) => d.filter((p) => p.id !== ganador.id));
        setGirando(false);
      }
    }, INTERVALO_MS);
  }

  function reiniciar() {
    clearInterval(intervaloRef.current);
    setGirando(false);
    void cargarNombres();
  }

  const totalParticipantes = disponibles.length + ganadores.length;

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
            <h1 id="titulo" className={styles.titulo}>
              Tómbola del CDI
            </h1>

            {fase === "cargando" && (
              <div className={styles.estado}>
                <div className={styles.spinner} aria-hidden="true" />
                <p>Cargando participantes…</p>
              </div>
            )}

            {fase === "error" && (
              <div className={styles.estado}>
                <p className={styles.errorGeneral} role="alert">
                  {mensajeError}
                </p>
                <button type="button" className={styles.boton} onClick={cargarNombres}>
                  Reintentar
                </button>
              </div>
            )}

            {fase === "vacio" && (
              <div className={styles.estado}>
                <p className={styles.intro}>
                  Aún no hay participantes pre-inscritos para la tómbola.
                </p>
              </div>
            )}

            {fase === "listo" && (
              <>
                <p className={styles.resumen}>
                  <strong>{disponibles.length}</strong> de{" "}
                  <strong>{totalParticipantes}</strong> participantes disponibles para
                  el sorteo.
                </p>

                <div
                  className={`${styles.display} ${girando ? styles.girando : ""}`}
                  aria-live="polite"
                >
                  {nombreVisible || "¿Quién será?"}
                </div>

                <button
                  type="button"
                  className={styles.boton}
                  onClick={girar}
                  disabled={girando || disponibles.length === 0}
                >
                  {textoBoton(girando, disponibles.length)}
                </button>

                {ganadores.length > 0 && (
                  <section className={styles.ganadores} aria-label="Ganadores">
                    <h2 className={styles.subtituloGanadores}>Ganadores</h2>
                    <ol className={styles.listaGanadores}>
                      {ganadores.map((ganador, indice) => (
                        <li key={ganador.id} className={styles.itemGanador}>
                          <span className={styles.numeroGanador}>{indice + 1}°</span>
                          <span>{ganador.nombre}</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}
              </>
            )}

            {fase !== "cargando" && (
              <button type="button" className={styles.botonSecundario} onClick={reiniciar}>
                Reiniciar tómbola
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
