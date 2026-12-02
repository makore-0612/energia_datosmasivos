import { useEffect, useState } from 'react';

// Lee un archivo de public/data/ (generado por scripts/exportar_web.py) una sola vez por sesión
const cache = new Map();

export function cargarDatos(nombre) {
  if (!cache.has(nombre)) {
    const url = `${import.meta.env.BASE_URL}data/${nombre}`;
    cache.set(
      nombre,
      fetch(url).then(respuesta => {
        if (!respuesta.ok) throw new Error(`No se pudo leer ${nombre} (${respuesta.status})`);
        return respuesta.json();
      })
    );
  }
  return cache.get(nombre);
}

export default function useDatos(nombre) {
  const [estado, setEstado] = useState({ datos: null, error: null });
  useEffect(() => {
    let vigente = true;
    cargarDatos(nombre)
      .then(datos => vigente && setEstado({ datos, error: null }))
      .catch(error => vigente && setEstado({ datos: null, error }));
    return () => {
      vigente = false;
    };
  }, [nombre]);
  return estado;
}

// nodos.json viene en columnas; esto lo convierte en una lista de objetos
export function filasDeColumnas(tabla) {
  return tabla.filas.map(fila => Object.fromEntries(tabla.columnas.map((c, i) => [c, fila[i]])));
}
