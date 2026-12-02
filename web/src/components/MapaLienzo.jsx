import { useEffect, useRef } from 'react';
import { ANCHO, ALTO } from '../lib/proyeccion';

const DURACION = 1100;
const suavizar = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reducido = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Lienzo del recorrido: dibuja el contorno del país, capas opcionales (aristas, líneas, centrales) y un punto por nodo.
// Cuando cambia `objetivo`, cada punto viaja de su estado actual al nuevo (posición, tamaño, color y opacidad).
//
// objetivo: { x, y, r, a: Float32Array(n); color: Float32Array(3n) } en coordenadas del mundo ANCHO × ALTO
// capas: { contorno, lineas, aristas, centrales } con su opacidad objetivo en capas.opacidad
export default function MapaLienzo({ objetivo, capas, etiqueta }) {
  const lienzoRef = useRef(null);
  const estadoRef = useRef(null);       // estado dibujado ahora mismo
  const origenRef = useRef(null);       // estado al iniciar la transición
  const destinoRef = useRef(null);
  const capasRef = useRef(capas);
  const opacidadRef = useRef({ contorno: 1, lineas: 0, aristas: 0, centrales: 0 });
  const opacidadOrigenRef = useRef(null);
  const inicioRef = useRef(0);
  const rafRef = useRef(0);
  const etiquetaRef = useRef(etiqueta);
  etiquetaRef.current = etiqueta;
  capasRef.current = capas;

  // Dibujo de un cuadro con el estado actual
  const dibujar = () => {
    const lienzo = lienzoRef.current;
    const e = estadoRef.current;
    if (!lienzo || !e) return;
    const ctx = lienzo.getContext('2d');
    const ancho = lienzo.width;
    const alto = lienzo.height;
    const escala = Math.min(ancho / ANCHO, alto / ALTO) * 0.96;
    const dx = (ancho - ANCHO * escala) / 2;
    const dy = (alto - ALTO * escala) / 2;
    const c = capasRef.current ?? {};
    const op = opacidadRef.current;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ancho, alto);
    ctx.setTransform(escala, 0, 0, escala, dx, dy);

    if (c.contorno && op.contorno > 0.01) {
      ctx.globalAlpha = op.contorno;
      ctx.fillStyle = 'rgba(27, 42, 65, 0.55)';
      ctx.fill(c.contorno);
      ctx.strokeStyle = 'rgba(200, 211, 224, 0.22)';
      ctx.lineWidth = 0.8 / escala * (window.devicePixelRatio || 1);
      ctx.stroke(c.contorno);
    }
    if (c.lineas && op.lineas > 0.01) {
      ctx.globalAlpha = op.lineas;
      ctx.strokeStyle = 'rgba(200, 211, 224, 0.18)';
      ctx.lineWidth = 0.5 / escala * (window.devicePixelRatio || 1);
      ctx.stroke(c.lineas.resto);
      ctx.strokeStyle = 'rgba(200, 211, 224, 0.4)';
      ctx.lineWidth = 0.9 / escala * (window.devicePixelRatio || 1);
      ctx.stroke(c.lineas.troncal);
    }
    if (c.aristas && op.aristas > 0.01) {
      ctx.globalAlpha = op.aristas * 0.35;
      ctx.strokeStyle = '#C8D3E0';
      ctx.lineWidth = 0.6 / escala * (window.devicePixelRatio || 1);
      ctx.beginPath();
      for (const [i, j] of c.aristas) {
        ctx.moveTo(e.x[i], e.y[i]);
        ctx.lineTo(e.x[j], e.y[j]);
      }
      ctx.stroke();
    }

    const factor = (window.devicePixelRatio || 1) / escala;
    for (let i = 0; i < e.x.length; i++) {
      const a = e.a[i];
      if (a < 0.01 || e.r[i] < 0.05) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = `rgb(${e.color[3 * i] | 0},${e.color[3 * i + 1] | 0},${e.color[3 * i + 2] | 0})`;
      ctx.beginPath();
      ctx.arc(e.x[i], e.y[i], e.r[i] * factor, 0, Math.PI * 2);
      ctx.fill();
    }

    if (c.centrales && op.centrales > 0.01) {
      for (const p of c.centrales) {
        ctx.globalAlpha = op.centrales * 0.75;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * factor, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  };

  const animar = ahora => {
    const t = reducido() ? 1 : Math.min(1, Math.max(0, (ahora - inicioRef.current) / DURACION));
    const k = suavizar(t);
    const o = origenRef.current;
    const d = destinoRef.current;
    const e = estadoRef.current;
    for (const clave of ['x', 'y', 'r', 'a', 'color']) {
      const ao = o[clave];
      const ad = d[clave];
      const ae = e[clave];
      for (let i = 0; i < ae.length; i++) ae[i] = ao[i] + (ad[i] - ao[i]) * k;
    }
    const opO = opacidadOrigenRef.current;
    const opD = capasRef.current?.opacidad ?? {};
    for (const clave of Object.keys(opacidadRef.current)) {
      opacidadRef.current[clave] = opO[clave] + ((opD[clave] ?? 0) - opO[clave]) * k;
    }
    dibujar();
    rafRef.current = t < 1 ? requestAnimationFrame(animar) : 0;
  };

  // Nueva escena: la transición parte del estado dibujado en ese momento
  useEffect(() => {
    if (!objetivo) return;
    if (!estadoRef.current || estadoRef.current.x.length !== objetivo.x.length) {
      const copia = {};
      for (const clave of ['x', 'y', 'r', 'a', 'color']) copia[clave] = Float32Array.from(objetivo[clave]);
      copia.a = new Float32Array(objetivo.a.length);          // aparecen desde transparente
      estadoRef.current = copia;
    }
    const origen = {};
    for (const clave of ['x', 'y', 'r', 'a', 'color']) origen[clave] = Float32Array.from(estadoRef.current[clave]);
    origenRef.current = origen;
    destinoRef.current = objetivo;
    opacidadOrigenRef.current = { ...opacidadRef.current };
    inicioRef.current = performance.now();
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(animar);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objetivo, capas]);

  // Tamaño del lienzo según su contenedor y la densidad de la pantalla
  useEffect(() => {
    const lienzo = lienzoRef.current;
    const observador = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      lienzo.width = Math.round(lienzo.clientWidth * ratio);
      lienzo.height = Math.round(lienzo.clientHeight * ratio);
      dibujar();
    });
    observador.observe(lienzo);
    return () => observador.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="lienzo-mapa">
      <canvas ref={lienzoRef} role="img" aria-label="Mapa de los nodos de precio del Sistema Interconectado Nacional" />
      {etiqueta && <div className="lienzo-etiqueta">{etiqueta}</div>}
    </div>
  );
}
