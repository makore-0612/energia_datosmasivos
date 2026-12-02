import BorderGlow from './BorderGlow';

// Tarjeta de las gráficas que acompañan al mapa (pestaña 1), con el brillo de borde en la paleta del proyecto
export default function TarjetaGrafica({ titulo, children, animada = false }) {
  return (
    <BorderGlow
      className="tarjeta-glow"
      edgeSensitivity={30}
      glowColor="213 26 83"
      backgroundColor="#111A2E"
      borderRadius={20}
      glowRadius={36}
      glowIntensity={0.9}
      coneSpread={25}
      animated={animada}
      colors={['#C8D3E0', '#7D8DA8', '#2F3E56']}
      fillOpacity={0.35}
    >
      {titulo && <h3>{titulo}</h3>}
      {children}
    </BorderGlow>
  );
}
