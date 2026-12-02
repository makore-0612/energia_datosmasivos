import { ANCHO, ALTO } from '../lib/proyeccion';
import { rgb, secuencial, divergente, COMUNIDADES, TECNOLOGIAS, AZUL, ROJO, AMBAR, formato, MESES, NOMBRE_CCR } from '../lib/escalas';
import { Contadores, BarrasH, BarrasDivergentes, Lineas, Leyenda, Reglas, ListaRecomendaciones } from '../components/Graficas';

// Cada escena define: su texto para alguien sin formación técnica, el estado de los puntos del mapa,
// las capas visibles y la gráfica de su tarjeta. `p` son los parámetros que dependen del scroll o de controles:
// p.progreso (0 a 1 dentro de la escena), p.perfil y p.diversa (recomendación).

const CLARO = rgb('#C8D3E0');
const TENUE = rgb('#5B6F8F');
const CCR_SIN = ['NOROESTE', 'NORTE', 'NORESTE', 'OCCIDENTAL', 'CENTRAL', 'ORIENTAL', 'PENINSULAR'];
const NORTE = ['NOROESTE', 'NORTE', 'NORESTE'];
const titulo = s => s.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
const promedio = v => v.reduce((a, b) => a + b, 0) / v.length;

// Estado base: todos los puntos en su lugar del mapa
function nuevoEstado(ctx) {
  const n = ctx.nodos.length;
  const e = { x: Float32Array.from(ctx.mx), y: Float32Array.from(ctx.my), r: new Float32Array(n).fill(1.8), a: new Float32Array(n).fill(0.85), color: new Float32Array(3 * n) };
  return e;
}

const pintar = (e, i, c) => {
  e.color[3 * i] = c[0];
  e.color[3 * i + 1] = c[1];
  e.color[3 * i + 2] = c[2];
};

// Primer estado: puntos dispersos al azar que luego se acomodan en el mapa
export function estadoDisperso(ctx) {
  const e = nuevoEstado(ctx);
  let semilla = 42;
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < ctx.nodos.length; i++) {
    e.x[i] = azar() * ANCHO;
    e.y[i] = azar() * ALTO;
    e.a[i] = 0.35;
    e.r[i] = 1.4;
    pintar(e, i, CLARO);
  }
  return e;
}

const capasBase = ctx => ({ contorno: ctx.contorno, opacidad: { contorno: 1, lineas: 0, aristas: 0, centrales: 0 } });

export const ESCENAS = [
  // ---------------------------------------------------------------- Acto 1
  {
    acto: 'Qué es el precio',
    titulo: 'En México, la electricidad tiene miles de precios distintos cada hora',
    texto: ctx => (
      <>
        Cada punto es un nodo de precio: un lugar de la red donde el mercado eléctrico calcula, hora por hora, cuánto cuesta llevar ahí un
        megawatt-hora más. Entre agosto y octubre de 2026 hubo {formato(ctx.meta.nodos_completos)} nodos con precio todas las horas. El color indica
        el centro de control que opera cada región.
      </>
    ),
    puntos: ctx => {
      const e = nuevoEstado(ctx);
      ctx.nodos.forEach((n, i) => pintar(e, i, rgb(ctx.meta.colores_ccr[n.ccr] ?? '#C8D3E0')));
      return e;
    },
    capas: capasBase,
    grafica: (ctx, p, activa) => (
      <Contadores
        activa={activa}
        valores={[
          { valor: ctx.meta.nodos_completos, etiqueta: 'nodos de precio' },
          { valor: ctx.meta.horas, etiqueta: 'horas' },
          { valor: ctx.meta.observaciones / 1e6, decimales: 1, etiqueta: 'millones de precios' }
        ]}
      />
    )
  },
  {
    acto: 'Qué es el precio',
    titulo: 'Una parte del precio es igual en todo el país; la diferencia está en el lugar',
    texto: () => (
      <>
        Todos los nodos comparten una misma base, la componente de energía, que sube y baja al mismo tiempo en todo el país (la línea). Lo que
        separa a un nodo de otro es su lugar en la red: cuánta energía se pierde en el camino y si las líneas de transmisión van llenas. La banda muestra
        cuánto se separan los nodos entre sí cada día.
      </>
    ),
    puntos: ctx => {
      const e = nuevoEstado(ctx);
      ctx.nodos.forEach((n, i) => pintar(e, i, CLARO));
      return e;
    },
    capas: capasBase,
    grafica: (ctx, p, activa) => (
      <>
        <Lineas
          activa={activa}
          series={[{ nombre: 'Energía común', color: '#C8D3E0', valores: ctx.diaria.energia }]}
          banda={[ctx.diaria.p5, ctx.diaria.p95]}
          etiquetasX={[[0, 'ago'], [31, 'sep'], [61, 'oct']]}
          unidad=""
        />
        <Leyenda elementos={[{ nombre: 'energía común ($/MWh, promedio diario)', color: '#C8D3E0' }, { nombre: 'banda entre nodos (5 % a 95 %)', color: 'rgba(200,211,224,0.3)' }]} />
      </>
    )
  },
  // ---------------------------------------------------------------- Acto 2
  {
    acto: 'Dónde y cuándo cambia',
    titulo: 'El sureste paga casi el triple que el noroeste',
    texto: ctx => {
      const pml = c => ctx.indicador('todos', c).pml_medio;
      return (
        <>
          En promedio, un megawatt-hora costó {formato(pml('PENINSULAR'))} pesos en la península de Yucatán y {formato(pml('NOROESTE'))} en Sonora y
          Sinaloa. Del norte al sureste el precio sube de forma casi continua: los colores cálidos son los lugares caros.
        </>
      );
    },
    puntos: ctx => {
      const e = nuevoEstado(ctx);
      ctx.nodos.forEach((n, i) => {
        pintar(e, i, secuencial((n.pml - 750) / (2400 - 750)));
        e.r[i] = 1.6 + Math.min(2.4, Math.max(0, (n.pml - 900) / 900));
      });
      return e;
    },
    capas: capasBase,
    grafica: (ctx, p, activa) => {
      const datos = CCR_SIN.map(c => ({ etiqueta: NOMBRE_CCR[c], valor: ctx.indicador('todos', c).pml_medio }))
        .sort((a, b) => a.valor - b.valor)
        .map(d => ({ ...d, color: `rgb(${secuencial((d.valor - 750) / (2400 - 750)).join(',')})` }));
      return <BarrasH activa={activa} datos={datos} unidad="" />;
    },
    pie: 'Precio medio por centro de control, $/MWh'
  },
  {
    acto: 'Dónde y cuándo cambia',
    titulo: 'Un día en la red',
    scrub: true,
    pasos: 24,
    texto: () => (
      <>
        Sigue bajando para recorrer un día completo, hora por hora. El norte casi siempre queda en azul, más barato que la base del país, y la península
        en rojo, más cara; las dos se separan más en la tarde y la noche, cuando la demanda sube y el sol ya no genera.
      </>
    ),
    puntos: (ctx, p) => {
      const h = Math.min(23, Math.floor(p.progreso * 24));
      const e = nuevoEstado(ctx);
      ctx.nodos.forEach((n, i) => {
        const v = n.perfil[h] ?? 0;
        pintar(e, i, divergente(0.5 + v / 1600));
        e.r[i] = 1.5 + Math.min(2.5, Math.abs(v) / 400);
      });
      return e;
    },
    capas: capasBase,
    etiqueta: (ctx, p) => `${String(Math.min(23, Math.floor(p.progreso * 24))).padStart(2, '0')}:00 h`,
    grafica: (ctx, p, activa) => (
      <>
        <Lineas
          activa={activa}
          series={[
            { nombre: 'Península', color: ROJO, valores: ctx.perfilGrupo(['PENINSULAR']) },
            { nombre: 'Norte', color: AZUL, valores: ctx.perfilGrupo(NORTE) }
          ]}
          marca={Math.min(23, Math.floor(p.progreso * 24))}
          etiquetasX={[[0, '1 h'], [6, '7 h'], [12, '13 h'], [18, '19 h'], [23, '24 h']]}
        />
        <Leyenda elementos={[{ nombre: 'península', color: ROJO }, { nombre: 'norte', color: AZUL }]} />
      </>
    ),
    pie: 'Diferencia media contra la base del país por hora del día, $/MWh'
  },
  {
    acto: 'Dónde y cuándo cambia',
    titulo: 'El país partido en dos',
    texto: ctx => {
      const s = c => ctx.signo[c];
      return (
        <>
          Cuando una línea se llena, de un lado sobra energía que no puede salir (azul) y del otro falta energía que no alcanza a llegar (rojo). En el
          noroeste la energía sobra el {formato(s('NOROESTE').neg)} % de las horas; en la península falta el {formato(s('PENINSULAR').pos)} %. Para un
          generador, los puntos azules son malos lugares; para quien consume o almacena energía, buenos.
        </>
      );
    },
    puntos: ctx => {
      const e = nuevoEstado(ctx);
      ctx.nodos.forEach((n, i) => {
        const c = n.cong_neg > 2 * n.cong_pos ? rgb(AZUL) : n.cong_pos > 2 * n.cong_neg ? rgb(ROJO) : CLARO;
        pintar(e, i, c);
        e.r[i] = 1.2 + 3.2 * (n.cong ?? 0);
      });
      return e;
    },
    capas: capasBase,
    grafica: (ctx, p, activa) => (
      <BarrasDivergentes
        activa={activa}
        etiquetaIzq="sobra energía (azul)"
        etiquetaDer="falta energía (rojo)"
        datos={CCR_SIN.map(c => ({ etiqueta: NOMBRE_CCR[c], izq: ctx.signo[c].neg, der: ctx.signo[c].pos }))}
      />
    ),
    pie: 'Porcentaje de horas con congestión en cada sentido'
  },
  {
    acto: 'Dónde y cuándo cambia',
    titulo: 'Octubre fue otro mundo',
    scrub: true,
    pasos: 3,
    texto: ctx => (
      <>
        La congestión no fue constante. Sigue bajando para pasar de agosto a octubre: en agosto, {formato(ctx.indicador('8', 'SIN').pct_congestion)} % de
        las horas de los nodos tuvieron alguna línea llena; en octubre, {formato(ctx.indicador('10', 'SIN').pct_congestion)} %. Por eso las conclusiones
        sobre lugares concretos valen para este periodo.
      </>
    ),
    puntos: (ctx, p) => {
      const k = Math.min(2, Math.floor(p.progreso * 3));
      const e = nuevoEstado(ctx);
      ctx.nodos.forEach((n, i) => {
        const m = n.mes?.[k];
        const total = m ? m[1] + m[2] : 0;
        pintar(e, i, m && m[2] > m[1] ? rgb(AZUL) : rgb(ROJO));
        e.a[i] = 0.12 + 0.88 * total;
        e.r[i] = 1.2 + 2.8 * total;
      });
      return e;
    },
    capas: capasBase,
    etiqueta: (ctx, p) => MESES[[8, 9, 10][Math.min(2, Math.floor(p.progreso * 3))]],
    grafica: (ctx, p, activa) => {
      const k = Math.min(2, Math.floor(p.progreso * 3));
      return (
        <BarrasH
          activa={activa}
          maximo={100}
          decimales={1}
          unidad=" %"
          datos={[8, 9, 10].map((m, j) => ({ etiqueta: MESES[m], valor: ctx.indicador(String(m), 'SIN').pct_congestion, color: j === k ? '#C8D3E0' : '#2F3E56' }))}
        />
      );
    },
    pie: 'Porcentaje de horas-nodo con congestión'
  },
  // ---------------------------------------------------------------- Acto 3
  {
    acto: 'Qué estructura tiene la red',
    titulo: 'Muchos nodos son en realidad el mismo',
    texto: ctx => (
      <>
        Muchos nodos tienen precios prácticamente idénticos hora tras hora: son gemelos. Al juntarlos, los {formato(ctx.meta.nodos_completos)} nodos se
        reducen a {formato(ctx.meta.clases_gemelos)} comportamientos distintos. El grupo más grande, en Ciudad Juárez y Chihuahua, tiene{' '}
        {formato(ctx.claseMayor)} nodos que se mueven como uno solo.
      </>
    ),
    puntos: ctx => {
      const e = nuevoEstado(ctx);
      ctx.nodos.forEach((n, i) => {
        const j = ctx.indiceRep[i];
        e.x[i] = ctx.mx[j];
        e.y[i] = ctx.my[j];
        pintar(e, i, rgb(ctx.meta.colores_ccr[n.ccr] ?? '#C8D3E0'));
        e.r[i] = n.es_representante ? 1.4 + Math.sqrt(ctx.tamClase[i]) * 0.55 : 0;
        e.a[i] = n.es_representante ? 0.8 : 0;
      });
      return e;
    },
    capas: capasBase,
    grafica: (ctx, p, activa) => (
      <Contadores
        activa={activa}
        valores={[
          { valor: ctx.meta.clases_gemelos, etiqueta: 'comportamientos distintos' },
          { valor: ctx.claseMayor, etiqueta: 'nodos en el grupo más grande' }
        ]}
      />
    )
  },
  {
    acto: 'Qué estructura tiene la red',
    titulo: 'Los precios forman vecindarios',
    scrub: true,
    pasos: 2,
    texto: ctx => (
      <>
        Si unimos cada nodo con los diez que más se le parecen en precio, se forman {ctx.tamComunidades.length} vecindarios (los colores). Primero se ven como red; al seguir
        bajando, los puntos vuelven a su lugar en el mapa y conservan su color: los vecindarios son regiones continuas del país, más parecidas a las
        regiones de transmisión que a la división administrativa.
      </>
    ),
    puntos: (ctx, p) => {
      const enMapa = p.progreso > 0.55;
      const e = nuevoEstado(ctx);
      e.modoGrafo = !enMapa;
      ctx.nodos.forEach((n, i) => {
        const j = ctx.indiceRep[i];
        if (!enMapa) {
          e.x[i] = ctx.gx[j];
          e.y[i] = ctx.gy[j];
          e.r[i] = n.es_representante ? 1.4 + Math.sqrt(ctx.tamClase[i]) * 0.45 : 0;
          e.a[i] = n.es_representante ? 0.9 : 0;
        }
        pintar(e, i, rgb(COMUNIDADES[ctx.comunidadRep[i] % COMUNIDADES.length]));
      });
      return e;
    },
    capas: (ctx, p) => ({ contorno: ctx.contorno, aristas: ctx.aristas, opacidad: { contorno: p.progreso > 0.55 ? 1 : 0, aristas: p.progreso > 0.55 ? 0 : 1, lineas: 0, centrales: 0 } }),
    etiqueta: (ctx, p) => (p.progreso > 0.55 ? 'vecindarios en el mapa' : 'red de parecidos de precio'),
    grafica: (ctx, p, activa) => (
      <BarrasH
        activa={activa}
        datos={ctx.tamComunidades.map((v, k) => ({ etiqueta: `vecindario ${k + 1}`, valor: v, color: COMUNIDADES[k % COMUNIDADES.length] }))}
      />
    ),
    pie: 'Nodos en cada vecindario de precio'
  },
  {
    acto: 'Qué estructura tiene la red',
    titulo: 'Se saturan juntos',
    texto: () => (
      <>
        La congestión llega en bloques: hay grupos de lugares que se saturan casi siempre al mismo tiempo, aunque estén lejos. Cada color es uno de esos
        bloques. Las frases de la tarjeta son patrones que se repitieron en las horas de congestión del periodo.
      </>
    ),
    puntos: ctx => {
      const e = nuevoEstado(ctx);
      ctx.nodos.forEach((n, i) => {
        const c = n.comunidad_cong_pos ?? n.comunidad_cong_neg;
        if (c === null || c === undefined) {
          pintar(e, i, TENUE);
          e.a[i] = 0.18;
        } else {
          pintar(e, i, rgb(COMUNIDADES[c % COMUNIDADES.length]));
          e.r[i] = 2.2;
        }
      });
      return e;
    },
    capas: capasBase,
    grafica: (ctx, p, activa) => <Reglas activa={activa} reglas={ctx.reglas} />
  },
  // ---------------------------------------------------------------- Acto 4
  {
    acto: 'Qué hacer con eso',
    titulo: 'Dónde está la generación',
    texto: ctx => (
      <>
        Las líneas grises son la red de transmisión y los círculos, las centrales en operación, del tamaño de su capacidad. La mezcla de tecnologías es
        parecida en el norte y en el resto del país ({formato(ctx.renovable.norte)} % y {formato(ctx.renovable.sur)} % solar o eólica), así que el azul
        del norte no se explica solo por cuánto sol o viento hay: también importa cuánta energía puede sacar la red de cada región.
      </>
    ),
    puntos: ctx => {
      const e = nuevoEstado(ctx);
      ctx.nodos.forEach((n, i) => {
        pintar(e, i, TENUE);
        e.r[i] = 1.1;
        e.a[i] = 0.35;
      });
      return e;
    },
    capas: ctx => ({ contorno: ctx.contorno, lineas: ctx.lineas, centrales: ctx.centrales, opacidad: { contorno: 1, lineas: 1, aristas: 0, centrales: 1 } }),
    grafica: (ctx, p, activa) => (
      <BarrasH activa={activa} unidad="" datos={ctx.mwTecnologia.slice(0, 6).map(d => ({ ...d, color: TECNOLOGIAS[d.etiqueta] ?? '#C8D3E0' }))} />
    ),
    pie: 'MW en operación por tecnología (centrales de 2024)'
  },
  {
    acto: 'Qué hacer con eso',
    titulo: 'Dónde conviene ubicar un proyecto',
    controles: true,
    texto: (ctx, p) => {
      const info = ctx.perfiles[p.perfil];
      const lista = ctx.lista(p);
      const aciertos = lista.filter(n => n.en_top10_real).length;
      return (
        <>
          Elige un tipo de proyecto. Con lo que pasó en agosto y septiembre, el modelo propone diez lugares para {info.nombre}; {aciertos} estuvieron
          de verdad entre los diez mejores de octubre (✓). {info.explicacion}
        </>
      );
    },
    puntos: (ctx, p) => {
      const elegidos = new Set(ctx.lista(p).map(n => n.nodo));
      const e = nuevoEstado(ctx);
      ctx.nodos.forEach((n, i) => {
        const elegido = elegidos.has(n.nodo);
        pintar(e, i, elegido ? rgb(AMBAR) : TENUE);
        e.r[i] = elegido ? 6 : 1.1;
        e.a[i] = elegido ? 1 : 0.3;
      });
      return e;
    },
    capas: capasBase,
    grafica: (ctx, p, activa) => (
      <>
        <ListaRecomendaciones activa={activa} lista={ctx.lista(p)} unidad="" />
        <Leyenda elementos={[{ nombre: 'lo que predijo el modelo', color: '#8D9BB0' }, { nombre: 'lo que pasó en octubre', color: AMBAR }]} />
      </>
    ),
    pie: 'Utilidad en $/MWh: lo que el proyecto ganaría o ahorraría por cada megawatt-hora'
  }
];

export const PERFILES = {
  bateria_4h: { nombre: 'una batería', corto: 'Batería', explicacion: 'Una batería gana con la diferencia entre las horas baratas y las caras del día, y esa diferencia es mayor en la península.' },
  solar: { nombre: 'un parque solar', corto: 'Solar', explicacion: 'Un parque solar vende de día, así que busca lugares donde la energía vale más con sol.' },
  eolica_nocturna: { nombre: 'un parque eólico nocturno', corto: 'Eólica', explicacion: 'Un parque eólico que sopla de noche busca lugares caros en las horas nocturnas.' },
  carga_industrial_plana: { nombre: 'una industria que consume todo el día', corto: 'Industria', explicacion: 'Una industria busca lo contrario: lugares donde la energía es barata, casi todos en el norte.' }
};

export { promedio, titulo, CCR_SIN, NORTE };
