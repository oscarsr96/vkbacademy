import { useServerWaking } from '../lib/server-wake';

/** Aviso mientras la API arranca: sin él, medio minuto de espera parece una avería. */
export default function ServerWakingNotice() {
  const waking = useServerWaking();

  // El contenedor está siempre: un lector de pantalla solo anuncia lo que
  // aparece dentro de una región que ya existía.
  return (
    <div role="status" style={S.region}>
      {waking && (
        <div style={S.card}>
          <span className="spinner" aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>
            <strong>Estamos arrancando la app.</strong> Puede tardar medio minuto. No cierres la
            página.
          </span>
        </div>
      )}
    </div>
  );
}

const S: Record<string, React.CSSProperties> = {
  region: {
    position: 'fixed',
    left: 16,
    right: 16,
    bottom: 'calc(16px + env(safe-area-inset-bottom))',
    display: 'flex',
    justifyContent: 'center',
    // Por encima del «Cargando...» a pantalla completa de la portada (9999)
    zIndex: 10000,
    pointerEvents: 'none',
  },
  card: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    maxWidth: 440,
    padding: '14px 18px',
    borderRadius: 14,
    background: '#0f1a2e',
    border: '1px solid rgba(245,145,30,0.45)',
    boxShadow: '0 12px 32px rgba(0,0,0,0.45)',
    color: '#fff',
    fontSize: '0.9rem',
    lineHeight: 1.45,
  },
};
