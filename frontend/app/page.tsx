const routes = [
  ["Oaxaca", "Puebla"],
  ["Chihuahua", "Nuevo León"],
  ["Baja California Norte", "Baja California Sur"],
  ["Chihuahua", "CDMX"],
] as const;

export default function Home() {
  return (
    <div className="site">
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <header className="header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            ch.
          </span>
          Chihuahueños
        </div>
        <span className="header-note">Nuevos caminos. Más historias.</span>
      </header>
      <main id="contenido">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="status-dot" /> MUY PRONTO
            </span>
            <h1 id="hero-title">
              Tu próximo viaje
              <br />
              empieza <em>aquí.</em>
            </h1>
            <p className="intro">
              Hay personas por abrazar, lugares por descubrir e historias por
              comenzar. Vamos contigo.
            </p>
            <div className="notice">
              <span className="notice-icon" aria-hidden="true">
                ↗
              </span>
              <p>
                Estamos preparando el camino.
                <br />
                <strong>
                  La compra de boletos estará disponible próximamente.
                </strong>
              </p>
            </div>
          </div>
          <div className="journey-art" aria-hidden="true">
            <div className="sun" />
            <div className="hill hill-back" />
            <div className="hill hill-front" />
            <div className="road" />
            <svg className="bus" viewBox="0 0 340 170" fill="none">
              <rect
                x="24"
                y="28"
                width="288"
                height="110"
                rx="24"
                fill="#FCF3DC"
                stroke="#262D24"
                strokeWidth="4"
              />
              <path
                d="M25 100H310V120C310 131 300 138 290 138H48C35 138 25 130 25 118V100Z"
                fill="#DF663F"
              />
              <rect
                x="45"
                y="47"
                width="45"
                height="39"
                rx="8"
                fill="#B9C5AD"
              />
              <rect
                x="103"
                y="47"
                width="45"
                height="39"
                rx="8"
                fill="#B9C5AD"
              />
              <rect
                x="161"
                y="47"
                width="45"
                height="39"
                rx="8"
                fill="#B9C5AD"
              />
              <rect
                x="219"
                y="47"
                width="35"
                height="68"
                rx="6"
                fill="#B9C5AD"
                stroke="#262D24"
                strokeWidth="3"
              />
              <path
                d="M269 47H291C295 47 298 50 298 54V85H269V47Z"
                fill="#B9C5AD"
              />
              <circle cx="83" cy="139" r="21" fill="#262D24" />
              <circle cx="83" cy="139" r="9" fill="#FCF3DC" />
              <circle cx="267" cy="139" r="21" fill="#262D24" />
              <circle cx="267" cy="139" r="9" fill="#FCF3DC" />
              <path
                d="M43 14H228"
                stroke="#262D24"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path d="M54 14V28M215 14V28" stroke="#262D24" strokeWidth="4" />
            </svg>
            <span className="art-label">
              UN BUEN VIAJE
              <br />
              EMPIEZA CON GANAS.
            </span>
          </div>
        </section>
        <section className="routes" aria-labelledby="routes-title">
          <div className="section-heading">
            <div>
              <span className="eyebrow">CONECTANDO HISTORIAS</span>
              <h2 id="routes-title">Nuestros primeros caminos</h2>
            </div>
            <p>Rutas previstas para el lanzamiento.</p>
          </div>
          <ul className="route-list">
            {routes.map(([origin, destination], index) => (
              <li key={`${origin}-${destination}`}>
                <span className="route-number">0{index + 1}</span>
                <div className="route-path">
                  <span>{origin}</span>
                  <span className="route-arrow" aria-hidden="true">
                    →
                  </span>
                  <span className="sr-only">hacia</span>
                  <strong>{destination}</strong>
                </div>
                <span className="route-label">Próximamente</span>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer>
        <span>Chihuahueños S.A. de C.V.</span>
        <span>El destino es solo el comienzo.</span>
      </footer>
    </div>
  );
}
