import { useEffect, useRef, useState } from 'react';
import MapaPuntos from '../components/MapaPuntos';
import TarjetaGrafica from '../components/TarjetaGrafica';
import './Home.css';

// Secuencia de escenas acordada; cada una cambiará el estado de los puntos y llenará su gráfica al quedar centrada
const ESCENAS = [
  { acto: 'Qué es el precio', titulo: 'En México, la electricidad tiene 2,457 precios distintos cada hora', grafica: 'Contadores: nodos, horas y precios' },
  { acto: 'Qué es el precio', titulo: 'Una parte del precio es igual en todo el país; la diferencia está en el lugar', grafica: 'Energía común con la banda entre nodos' },
  { acto: 'Dónde y cuándo cambia', titulo: 'El sureste paga casi el triple que el noroeste', grafica: 'Barras de precio medio por centro de control' },
  { acto: 'Dónde y cuándo cambia', titulo: 'Un día en la red', grafica: 'Perfil horario del norte y de la península' },
  { acto: 'Dónde y cuándo cambia', titulo: 'El país partido en dos', grafica: 'Congestión con signo por centro de control' },
  { acto: 'Dónde y cuándo cambia', titulo: 'Octubre fue otro mundo', grafica: 'Congestión por mes' },
  { acto: 'Qué estructura tiene la red', titulo: 'Muchos nodos son en realidad el mismo', grafica: 'De 2,457 nodos a 414 comportamientos' },
  { acto: 'Qué estructura tiene la red', titulo: 'Los precios forman vecindarios', grafica: 'Tamaño de las comunidades de precio' },
  { acto: 'Qué estructura tiene la red', titulo: 'Se saturan juntos', grafica: 'Reglas de co-congestión en lenguaje llano' },
  { acto: 'Qué hacer con eso', titulo: 'Dónde está la generación y qué viene', grafica: 'MW por tecnología, norte contra sur' },
  { acto: 'Qué hacer con eso', titulo: 'Dónde conviene ubicar un proyecto', grafica: 'Las 10 recomendaciones por perfil' }
];

export default function Home() {
  const [activa, setActiva] = useState(0);
  const pasos = useRef([]);

  // La escena activa es la del paso que cruza el centro de la pantalla
  useEffect(() => {
    const observador = new IntersectionObserver(
      entradas => entradas.forEach(e => e.isIntersecting && setActiva(Number(e.target.dataset.indice))),
      { rootMargin: '-45% 0px -45% 0px' }
    );
    pasos.current.forEach(p => p && observador.observe(p));
    return () => observador.disconnect();
  }, []);

  return (
    <div className="home">
      <section className="portada">
        <p className="subtitulo">Precios marginales locales del MDA · agosto a octubre de 2026</p>
        <h1>¿Dónde cuesta más la electricidad en México, y por qué?</h1>
        <p className="portada-texto">Un recorrido por los precios nodales del Sistema Interconectado Nacional.</p>
      </section>

      <section className="recorrido">
        <div className="recorrido-mapa">
          <MapaPuntos escena={activa} />
        </div>
        <div className="recorrido-pasos">
          {ESCENAS.map((e, i) => (
            <div key={e.titulo} className={`paso${i === activa ? ' paso-activo' : ''}`} data-indice={i} ref={el => (pasos.current[i] = el)}>
              <TarjetaGrafica titulo={e.titulo}>
                <p className="subtitulo">{e.acto}</p>
                <div className="marcador">{e.grafica}</div>
              </TarjetaGrafica>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
