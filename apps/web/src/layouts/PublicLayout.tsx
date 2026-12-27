import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { LEGAL_LINKS } from '../legal/legal';

// Logo oficial Vallekas Basket (versión 2026)
const VKB_LOGO = 'https://vallekasbasket.com/wp-content/uploads/2026/04/logotipo-vkb-368.webp';

// Navbar fija con glassmorphism para las páginas públicas de marketing.
// `clubName` y `logoUrl` solo los pasa la landing de una academia: en el dominio
// principal y en el resto de páginas de marketing valen los de Vallekas.
export default function PublicLayout({
  children,
  clubName = 'VKB Academy',
  logoUrl,
}: {
  children?: React.ReactNode;
  clubName?: string;
  logoUrl?: string | null;
}) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const logo = logoUrl || VKB_LOGO;

  return (
    <div style={styles.shell}>
      {/* Overrides responsivos — las clases pub-* no se pueden controlar solo con inline styles */}
      <style>{`
        /* Desktop: mostrar nav links y CTA, ocultar hamburger */
        .pub-nav-links-desktop { display: flex; gap: 2rem; align-items: center; }
        .pub-cta-desktop { display: flex; }
        .pub-hamburger { display: none; }
        .pub-mobile-menu { display: none; }

        /* Móvil: ocultar nav desktop, mostrar hamburger */
        @media (max-width: 768px) {
          .pub-nav-links-desktop { display: none !important; }
          .pub-cta-desktop { display: none !important; }
          .pub-hamburger {
            display: flex !important;
            background: transparent;
            border: 1px solid rgba(245,145,30,0.40);
            color: #fbb04a;
            font-size: 1.25rem;
            width: 40px;
            height: 40px;
            border-radius: 8px;
            align-items: center;
            justify-content: center;
            cursor: pointer;
          }
          .pub-mobile-menu {
            display: flex !important;
            flex-direction: column;
            gap: 0;
            background: rgba(8,14,26,0.98);
            border-top: 1px solid rgba(245,145,30,0.20);
            padding: 0.5rem 0;
          }
          .pub-mobile-link {
            display: block;
            padding: 0.875rem 1.5rem;
            color: rgba(255,255,255,0.85);
            text-decoration: none;
            font-size: 1rem;
            font-weight: 500;
            border-bottom: 1px solid rgba(255,255,255,0.06);
          }
          .pub-mobile-cta {
            margin: 0.75rem 1.5rem;
            background: linear-gradient(135deg, #f5911e 0%, #fbb04a 100%);
            color: #fff;
            border: none;
            border-radius: 8px;
            padding: 12px 24px;
            font-size: 1rem;
            font-weight: 700;
            cursor: pointer;
            text-align: center;
            box-shadow: 0 4px 18px rgba(245,145,30,0.50);
          }
        }
      `}</style>
      {/* ── Navbar ── */}
      <header style={styles.navbar}>
        {/* Línea de acento superior (naranja dominante, cyan como toque) */}
        <div style={styles.navAccentLine} />

        <div style={styles.navInner}>
          {/* Logo izquierda */}
          <Link to="/" style={styles.brand}>
            <img src={logo} alt={clubName} style={styles.brandLogo} />
            <span style={styles.brandText}>{clubName}</span>
          </Link>

          {/* Links centro — solo visibles en desktop */}
          <nav className="pub-nav-links-desktop">
            <NavItem to="/" label="Inicio" />
            <NavItem to="/nosotros" label="Sobre nosotros" />
            <NavItem to="/precios" label="Precios" />
          </nav>

          {/* CTA derecha — solo visible en desktop */}
          <span className="pub-cta-desktop">
            <button
              onClick={() => navigate('/login')}
              style={styles.ctaButton}
              onMouseEnter={(e) => {
                const el = e.currentTarget as HTMLButtonElement;
                el.style.boxShadow =
                  '0 0 28px rgba(245,145,30,0.65), 0 4px 18px rgba(19,175,240,0.25)';
                el.style.transform = 'translateY(-1px)';
                el.style.filter = 'brightness(1.08)';
              }}
              onMouseLeave={(e) => {
                const el = e.currentTarget as HTMLButtonElement;
                el.style.boxShadow = '0 4px 18px rgba(245,145,30,0.50)';
                el.style.transform = 'translateY(0)';
                el.style.filter = 'none';
              }}
            >
              Acceder
            </button>
          </span>

          {/* Hamburger — solo visible en móvil */}
          <button
            className="pub-hamburger"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>

        {/* Menú móvil desplegable */}
        {menuOpen && (
          <div className="pub-mobile-menu">
            <Link to="/" className="pub-mobile-link" onClick={() => setMenuOpen(false)}>
              Inicio
            </Link>
            <Link to="/nosotros" className="pub-mobile-link" onClick={() => setMenuOpen(false)}>
              Sobre nosotros
            </Link>
            <Link to="/precios" className="pub-mobile-link" onClick={() => setMenuOpen(false)}>
              Precios
            </Link>
            <button
              className="pub-mobile-cta"
              onClick={() => {
                setMenuOpen(false);
                navigate('/login');
              }}
            >
              Acceder
            </button>
          </div>
        )}
      </header>

      {/* ── Contenido de la página ── */}
      <main style={styles.main}>{children ?? <Outlet />}</main>

      {/* ── Footer ── */}
      <footer style={styles.footer}>
        {/* Banda superior: naranja dominante con toque cyan */}
        <div style={styles.footerStripe} />
        <div style={styles.footerInner}>
          <div style={styles.footerBrand}>
            <img src={logo} alt={clubName} style={styles.footerLogo} />
            <span style={styles.footerWordmark}>{clubName}</span>
          </div>
          <p style={styles.footerText}>© 2026 {clubName} · Formación deportiva y académica</p>
          <div style={styles.footerLinks}>
            <Link to="/" style={styles.footerLink}>
              Inicio
            </Link>
            <span style={styles.footerSep}>·</span>
            <Link to="/nosotros" style={styles.footerLink}>
              Sobre nosotros
            </Link>
            <span style={styles.footerSep}>·</span>
            <Link to="/precios" style={styles.footerLink}>
              Precios
            </Link>
          </div>
          <nav aria-label="Textos legales" style={styles.footerLinks}>
            {LEGAL_LINKS.map((l) => (
              <Link key={l.to} to={l.to} style={styles.footerLink}>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}

function NavItem({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      style={styles.navLink}
      onMouseEnter={(e) => {
        const el = e.currentTarget as HTMLAnchorElement;
        el.style.color = '#fbb04a';
        el.style.opacity = '1';
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget as HTMLAnchorElement;
        el.style.color = '#ffffff';
        el.style.opacity = '0.80';
      }}
    >
      {label}
    </Link>
  );
}

const styles: Record<string, React.CSSProperties> = {
  shell: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100vh',
  },

  // Navbar con glassmorphism
  navbar: {
    position: 'sticky',
    top: 0,
    zIndex: 100,
    background: 'linear-gradient(180deg, rgba(8,14,26,0.97) 0%, rgba(10,22,40,0.95) 100%)',
    borderBottom: '1px solid rgba(245,145,30,0.20)',
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
  },
  navAccentLine: {
    height: 2,
    background:
      'linear-gradient(90deg, transparent 0%, #f5911e 30%, #fbb04a 55%, #e07b06 80%, transparent 100%)',
    opacity: 0.75,
  },
  navInner: {
    width: '100%',
    maxWidth: 1200,
    margin: '0 auto',
    padding: '0 2rem',
    height: 84,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '2rem',
  },

  // Brand
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.7rem',
    textDecoration: 'none',
    flexShrink: 0,
  },
  brandLogo: {
    height: 54,
    width: 'auto',
    objectFit: 'contain' as const,
    filter: 'drop-shadow(0 0 8px rgba(245,145,30,0.40))',
  },
  brandText: {
    fontFamily: "'Unbounded', 'Inter', sans-serif",
    background: 'linear-gradient(135deg, #f5911e 0%, #fbb04a 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
    fontWeight: 800,
    fontSize: '1.0625rem',
    letterSpacing: '-0.01em',
  },

  // Nav link
  navLink: {
    color: '#ffffff',
    textDecoration: 'none',
    fontSize: '0.9375rem',
    fontWeight: 500,
    opacity: 0.8,
    transition: 'color 0.18s, opacity 0.18s',
    fontFamily: "'Inter', sans-serif",
  },

  // CTA button
  ctaButton: {
    background: 'linear-gradient(135deg, #f5911e 0%, #fbb04a 100%)',
    color: '#ffffff',
    border: 'none',
    borderRadius: 999,
    padding: '13px 30px',
    fontSize: '0.9375rem',
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'box-shadow 0.18s, transform 0.18s, filter 0.18s',
    flexShrink: 0,
    whiteSpace: 'nowrap',
    boxShadow: '0 4px 18px rgba(245,145,30,0.50)',
    letterSpacing: '-0.005em',
    fontFamily: "'Gabarito', 'Inter', sans-serif",
  },

  // Main content
  main: {
    flex: 1,
  },

  // Footer mejorado
  footer: {
    background: 'linear-gradient(135deg, #080e1a 0%, #0a1628 100%)',
    padding: '3rem 2rem 2.5rem',
    borderTop: '1px solid rgba(245,145,30,0.16)',
    position: 'relative',
  },
  footerStripe: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    background: 'linear-gradient(90deg, #f5911e 0%, #fbb04a 40%, #cb2027 100%)',
  },
  footerInner: {
    maxWidth: 1200,
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    gap: 14,
  },
  footerBrand: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  footerLogo: {
    height: 56,
    width: 'auto',
    objectFit: 'contain' as const,
    filter: 'drop-shadow(0 0 10px rgba(245,145,30,0.35))',
  },
  footerWordmark: {
    fontFamily: "'Unbounded', 'Inter', sans-serif",
    fontWeight: 800,
    fontSize: '1.125rem',
    background: 'linear-gradient(135deg, #f5911e 0%, #fbb04a 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
    letterSpacing: '-0.01em',
  },
  footerText: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: '0.8125rem',
    margin: 0,
    fontFamily: "'Inter', sans-serif",
  },
  footerLinks: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    justifyContent: 'center',
    gap: '8px 12px',
    alignItems: 'center',
  },
  footerLink: {
    color: 'rgba(255,255,255,0.55)',
    textDecoration: 'none',
    fontSize: '0.8125rem',
    transition: 'color 0.15s',
    fontFamily: "'Inter', sans-serif",
  },
  footerSep: {
    color: 'rgba(245,145,30,0.45)',
    fontSize: '0.75rem',
  },
};
