import { useEffect, useMemo, useRef, useState } from 'react';
import MapaLienzo from '../components/MapaLienzo';
import TarjetaGrafica from '../components/TarjetaGrafica';
import { cargarDatos } from '../hooks/useDatos';
import { ESCENAS, PERFILES, estadoDisperso } from '../escenas/escenas';
import { crearContexto } from '../escenas/contexto';
import './Home.css';

const ARCHIVOS = {
  nodos: 'nodos.json', grafo: 'grafo.json', horaria: 'horaria.json', resumen: 'resumen.json', co: 'co_congestion.json',
  rec: 'recomendacion.json', infra: 'infraestructura.json', meta: 'meta.json', estados: 'estados.geojson', lineas: 'lineas.geojson'
};

// Carga todos los archivos de la narrativa y arma el contexto de las escenas
function useContexto() {
  const [estado, setEstado] = useState({ ctx: null, error: null });
  useEffect(() => {
    let vigente = true;
    Promise.all(Object.entries(ARCHIVOS).map(([clave, archivo]) => cargarDatos(archivo).then(v => [clave, v])))
      .then(pares => vigente && setEstado({ ctx: crearContexto(Object.fromEntries(pares)), error: null }))
      .catch(error => vigente && setEstado({ ctx: null, error }));
    return () => {
      vigente = false;
    };
  }, []);
  return estado;
}

export default function Home() {
  const { ctx, error } = useContexto();
  const [activa, setActiva] = useState(-1);         // -1: puntos dispersos antes de entrar al recorrido
  const [paso, setPaso] = useState(0);              // paso discreto dentro de una escena con scroll interno
  const [perfil, setPerfil] = useState('bateria_4h');
  const [diversa, setDiversa] = useState(false);
  const pasos = useRef([]);

  // Escena activa y avance dentro de ella: el paso que cruza la línea central de la pantalla.
  // Antes del primer paso no hay escena (puntos dispersos); entre dos pasos se queda la anterior.
  useEffect(() => {
    if (!ctx) return undefined;
    let raf = 0;
    const medir = () => {
      raf = 0;
      const centro = window.innerHeight * 0.5;
      let nueva = -1;
      let avance = 0;
      pasos.current.forEach((el, i) => {
        if (!el) return;
        const caja = el.getBoundingClientRect();
        if (caja.top <= centro) {
          nueva = i;
          avance = Math.min(0.9999, Math.max(0, (centro - caja.top) / caja.height));
        }
      });
      setActiva(nueva);
      const pasosEscena = ESCENAS[nueva]?.pasos;
      setPaso(pasosEscena ? Math.floor(avance * pasosEscena) : 0);
    };
    const programar = () => {
      if (!raf) raf = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener('scroll', programar, { passive: true });
    window.addEventListener('resize', programar);
    return () => {
      window.removeEventListener('scroll', programar);
      window.removeEventListener('resize', programar);
      cancelAnimationFrame(raf);
    };
  }, [ctx]);

  const escena = ESCENAS[activa];
  const parametros = useMemo(() => ({ progreso: escena?.pasos ? (paso + 0.5) / escena.pasos : 0, perfil, diversa }), [escena, paso, perfil, diversa]);

  const objetivo = useMemo(() => {
    if (!ctx) return null;
    if (!escena) return estadoDisperso(ctx);
    const e = escena.puntos(ctx, parametros);
    if (!e.modoGrafo) for (const i of ctx.sinPosicion) e.a[i] = 0;
    return e;
  }, [ctx, escena, parametros]);

  const capas = useMemo(() => {
    if (!ctx) return null;
    if (!escena) return { contorno: ctx.contorno, opacidad: { contorno: 0.35, lineas: 0, aristas: 0, centrales: 0 } };
    return escena.capas(ctx, parametros);
  }, [ctx, escena, parametros]);

  return (
    <div className="home">
      <section className="portada">
        <p className="subtitulo">Precios marginales locales del MDA · agosto a octubre de 2026</p>
        <h1>¿Dónde cuesta más la electricidad en México, y por qué?</h1>
        <p className="portada-texto">
          Un recorrido por los precios del Sistema Interconectado Nacional: dónde y cuándo se encarece la energía, qué lugares se comportan igual y
          dónde conviene instalar un proyecto.
        </p>
        <p className="subtitulo portada-indicacion">Baja para empezar ↓</p>
      </section>

      {error && <p className="aviso">No se pudieron cargar los datos: {error.message}</p>}

      <section className="recorrido">
        <div className="recorrido-mapa">
          {ctx ? (
            <MapaLienzo objetivo={objetivo} capas={capas} etiqueta={escena?.etiqueta?.(ctx, parametros)} />
          ) : (
            <div className="marcador">cargando datos…</div>
          )}
        </div>
        <div className="recorrido-pasos">
          {ctx &&
            ESCENAS.map((e, i) => (
              <div
                key={e.titulo}
                className={`paso${e.pasos ? ' paso-scrub' : ''}${i === activa ? ' paso-activo' : ''}`}
                data-indice={i}
                ref={el => (pasos.current[i] = el)}
              >
                <div className="paso-tarjeta">
                  <TarjetaGrafica>
                    <p className="subtitulo paso-acto">{e.acto}</p>
                    <h3>{e.titulo}</h3>
                    <p className="paso-texto">{e.texto(ctx, i === activa ? parametros : { progreso: 0, perfil, diversa })}</p>
                    {e.controles && (
                      <div className="controles">
                        <div className="controles-grupo" role="group" aria-label="Tipo de proyecto">
                          {Object.entries(PERFILES).map(([clave, info]) => (
                            <button key={clave} className={clave === perfil ? 'activo' : undefined} onClick={() => setPerfil(clave)}>
                              {info.corto}
                            </button>
                          ))}
                        </div>
                        <label className="interruptor">
                          <input type="checkbox" checked={diversa} onChange={evento => setDiversa(evento.target.checked)} />
                          repartir entre regiones
                        </label>
                      </div>
                    )}
                    <div className="paso-grafica">{e.grafica(ctx, i === activa ? parametros : { progreso: 0, perfil, diversa }, i === activa)}</div>
                    {e.pie && <p className="subtitulo paso-pie">{e.pie}</p>}
                  </TarjetaGrafica>
                </div>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
