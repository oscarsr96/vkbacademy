import { useEffect, type ReactNode } from 'react';
import { LEGAL_ENTITY, LEGAL_VERSION_LABEL } from '../../legal/legal';
import { LP_SHARED_CSS } from './LpSystem';

/** Marco común de los textos legales: una columna de lectura, sin adornos. */
export default function LegalLayout({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children: ReactNode;
}) {
  // Se llega desde enlaces a pie de página: sin esto se abre por el final.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="lp-page">
      <style>{LP_SHARED_CSS + CSS}</style>
      <article className="lp-block">
        <div className="lp-shell lg-body">
          <h1 className="lg-title">{title}</h1>
          <p className="lp-lead">{lead}</p>
          <p className="lp-note">Versión del {LEGAL_VERSION_LABEL}</p>
          {children}
        </div>
      </article>
    </div>
  );
}

export function LegalEmail() {
  return <a href={`mailto:${LEGAL_ENTITY.email}`}>{LEGAL_ENTITY.email}</a>;
}

const CSS = `
.lg-body {
  max-width: 76ch;
  color: var(--lp-fg-mid);
  line-height: 1.7;
}

.lg-title {
  margin: 0 0 1rem;
  font-family: var(--lp-display);
  font-size: clamp(1.75rem, 5vw, 2.75rem);
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: var(--lp-fg);
}

.lg-body h2 {
  margin: 2.75rem 0 0.75rem;
  font-family: var(--lp-display);
  font-size: 1.25rem;
  line-height: 1.3;
  color: var(--lp-fg);
}

.lg-body p,
.lg-body ul {
  margin: 0 0 1rem;
}

.lg-body ul {
  padding-left: 1.25rem;
}

.lg-body li {
  margin-bottom: 0.5rem;
}

.lg-body strong {
  color: var(--lp-fg);
}

.lg-body a {
  color: var(--brand-light);
  text-decoration: underline;
  overflow-wrap: anywhere;
}
`;
