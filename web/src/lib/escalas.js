// Utilidades de color y formato compartidas por el mapa y las gráficas

export const PALETA = {
  fondo: '#0B0F1A',
  panel: '#111A2E',
  medio: '#1B2A41',
  borde: '#2F3E56',
  claro: '#C8D3E0',
  suave: '#8D9BB0'
};

// Colores de datos: azul cuando sobra energía (el precio baja), rojo cuando falta (el precio sube)
export const AZUL = '#4C8DF6';
export const ROJO = '#E5484D';
export const AMBAR = '#F2B33D';

export function rgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const mezclar = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);

// Escala por tramos entre varios colores; t en [0, 1]
export function rampa(colores) {
  const c = colores.map(rgb);
  return t => {
    const x = Math.min(1, Math.max(0, t)) * (c.length - 1);
    const i = Math.min(c.length - 2, Math.floor(x));
    return mezclar(c[i], c[i + 1], x - i);
  };
}

export const secuencial = rampa(['#24324A', '#5B6F8F', '#C8D3E0', AMBAR, ROJO]);
export const divergente = rampa([AZUL, '#7FA6E0', '#C8D3E0', '#E99A8E', ROJO]);

// Colores de comunidades (Louvain), lo bastante distintos entre sí sobre fondo oscuro
export const COMUNIDADES = [
  '#4C8DF6', '#F2B33D', '#3CC79A', '#E5484D', '#A78BFA', '#F472B6', '#22D3EE',
  '#FB923C', '#84CC16', '#E879F9', '#94A3B8', '#FACC15', '#2DD4BF', '#F87171'
];

export const TECNOLOGIAS = {
  'Ciclo Combinado': '#F2B33D',
  'Térmica y combustión': '#E5484D',
  Fotovoltaica: '#FACC15',
  Eólico: '#3CC79A',
  'Turbina Hidráulica': '#4C8DF6',
  Geotérmica: '#FB923C',
  Carboeléctrica: '#94A3B8',
  Nucleoeléctrica: '#A78BFA'
};

export const formato = (v, d = 0) =>
  v === null || v === undefined || Number.isNaN(v) ? '—' : Number(v).toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d });

export const MESES = { 8: 'Agosto', 9: 'Septiembre', 10: 'Octubre' };

export const NOMBRE_CCR = {
  CENTRAL: 'Central',
  ORIENTAL: 'Oriental',
  OCCIDENTAL: 'Occidental',
  NOROESTE: 'Noroeste',
  NORTE: 'Norte',
  NORESTE: 'Noreste',
  PENINSULAR: 'Peninsular'
};
