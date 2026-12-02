import { ANCHO, ALTO, proyectar, trazoPoligonos, trazoLineas } from '../lib/proyeccion';
import { TECNOLOGIAS, NOMBRE_CCR } from '../lib/escalas';
import { filasDeColumnas } from '../hooks/useDatos';
import { PERFILES, titulo, CCR_SIN, NORTE } from './escenas';

// Arma, una sola vez, todo lo que las escenas necesitan a partir de los JSON de public/data/
export function crearContexto(d) {
  const nodos = filasDeColumnas(d.nodos);
  const n = nodos.length;
  const indice = new Map(nodos.map((nodo, i) => [nodo.nodo, i]));

  // Posición en el mapa; las interconexiones internacionales no tienen coordenadas y se ocultan
  const mx = new Float32Array(n);
  const my = new Float32Array(n);
  const sinPosicion = [];
  nodos.forEach((nodo, i) => {
    if (nodo.lat_mapa === null) {
      sinPosicion.push(i);
      [mx[i], my[i]] = [ANCHO / 2, ALTO / 2];
    } else {
      [mx[i], my[i]] = proyectar(nodo.lon_mapa, nodo.lat_mapa);
    }
  });

  // Gemelos: índice del representante y tamaño de su clase
  const indiceRep = nodos.map((nodo, i) => (nodo.representante && indice.has(nodo.representante) ? indice.get(nodo.representante) : i));
  const conteo = new Map();
  indiceRep.forEach(j => conteo.set(j, (conteo.get(j) ?? 0) + 1));
  const tamClase = nodos.map((_, i) => conteo.get(indiceRep[i]) ?? 1);
  const claseMayor = Math.max(...conteo.values());

  // Grafo de similitud: posición de cada representante en un recuadro del mundo y su comunidad
  const gx = Float32Array.from(mx);
  const gy = Float32Array.from(my);
  const comunidadVertice = new Map();
  for (const v of d.grafo.vertices) {
    const i = indice.get(v.nodo);
    if (i === undefined) continue;
    gx[i] = 80 + v.x * (ANCHO - 160);
    gy[i] = 40 + v.y * (ALTO - 80);
    comunidadVertice.set(i, v.comunidad);
  }
  const comunidadRep = nodos.map((nodo, i) => comunidadVertice.get(indiceRep[i]) ?? nodo.comunidad_sim ?? 0);
  const tamComunidades = [];
  comunidadRep.forEach(c => (tamComunidades[c] = (tamComunidades[c] ?? 0) + 1));
  const aristas = d.grafo.aristas.map(([o, t]) => [indice.get(o), indice.get(t)]).filter(([a, b]) => a !== undefined && b !== undefined);

  // Indicadores del resumen
  const indicadores = new Map(d.resumen.indicadores.map(r => [`${r.periodo}|${r.grupo}`, r]));
  const indicador = (periodo, grupo) => indicadores.get(`${periodo}|${grupo}`);
  const signo = Object.fromEntries(d.resumen.congestion_signo.map(r => [r.ccr, { pos: r['% horas C ≥ 10'], neg: r['% horas C ≤ −10'] }]));

  // Serie diaria a partir de la horaria del SIN
  const sin = d.horaria.series.SIN;
  const diaria = { energia: [], p5: [], p95: [] };
  for (let k = 0; k < d.horaria.energia.length; k += 24) {
    const media = arr => arr.slice(k, k + 24).reduce((a, b) => a + b, 0) / 24;
    diaria.energia.push(media(d.horaria.energia));
    diaria.p5.push(media(sin.p5));
    diaria.p95.push(media(sin.p95));
  }

  const perfilGrupo = grupos => {
    const sel = nodos.filter(nodo => grupos.includes(nodo.ccr) && nodo.perfil?.every(v => v !== null));
    return Array.from({ length: 24 }, (_, h) => sel.reduce((a, nodo) => a + nodo.perfil[h], 0) / sel.length);
  };

  // Reglas en lenguaje llano: un ejemplo por par de zonas distintas
  const vistos = new Set();
  const reglas = [];
  for (const r of d.co.reglas_fuertes) {
    const par = [r.si.zona, r.entonces.zona].sort().join('|');
    if (vistos.has(par)) continue;
    vistos.add(par);
    const lugar = x => `${titulo(x.zona)} (${NOMBRE_CCR[x.ccr] ?? titulo(x.ccr)})`;
    reglas.push({ si: lugar(r.si), entonces: lugar(r.entonces), de_cada_10: r.de_cada_10 });
    if (reglas.length === 3) break;
  }

  // Infraestructura: centrales en operación como puntos y capacidad por tecnología
  const cols = d.infra.columnas_centrales;
  const centralesFilas = d.infra.centrales.map(f => Object.fromEntries(cols.map((c, i) => [c, f[i]])));
  const centrales = centralesFilas
    .filter(c => c.fase === 'En operación' && c.mw > 0)
    .map(c => {
      const [x, y] = proyectar(c.lon, c.lat);
      return { x, y, r: 0.8 + Math.sqrt(c.mw) / 9, color: TECNOLOGIAS[c.tecnologia] ?? '#C8D3E0' };
    });
  const operacionSIN = d.infra.totales.filter(t => t.fase === 'En operación' && CCR_SIN.includes(t.ccr));
  const porTecnologia = new Map();
  operacionSIN.forEach(t => porTecnologia.set(t.tecnologia, (porTecnologia.get(t.tecnologia) ?? 0) + t.cap_mw));
  const mwTecnologia = [...porTecnologia].map(([etiqueta, valor]) => ({ etiqueta, valor })).sort((a, b) => b.valor - a.valor);
  const participacion = grupos => {
    const sel = operacionSIN.filter(t => grupos.includes(t.ccr));
    const total = sel.reduce((a, t) => a + t.cap_mw, 0);
    const renovable = sel.filter(t => ['Fotovoltaica', 'Eólico'].includes(t.tecnologia)).reduce((a, t) => a + t.cap_mw, 0);
    return (100 * renovable) / total;
  };
  const renovable = { norte: participacion(NORTE), sur: participacion(CCR_SIN.filter(c => !NORTE.includes(c))) };

  const lista = p => d.rec.listas[p.perfil][p.diversa ? 'diversificada' : 'sin_interconexiones'];

  return {
    nodos, mx, my, sinPosicion, indiceRep, tamClase, claseMayor, gx, gy, comunidadRep, tamComunidades, aristas,
    indicador, signo, diaria, perfilGrupo, reglas, centrales, mwTecnologia, renovable, lista,
    perfiles: PERFILES, meta: d.meta,
    contorno: trazoPoligonos(d.estados),
    lineas: trazoLineas(d.lineas)
  };
}
