import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAuthStore } from '../store/auth.store';
import { authApi } from '../api/auth.api';
import { usersApi } from '../api/users.api';
import { useMyChallenges } from '../hooks/useChallenges';
import { Role, type User } from '@vkbacademy/shared';
import BadgeShelf from '../components/BadgeShelf';
import Icon from '../components/ui/Icon';

// ─── Mapa de etiquetas de rol ───────────────────────────────────────────────

const ROLE_LABELS: Record<string, string> = {
  STUDENT: 'Alumno',
  ADMIN: 'Administrador',
};

// ─── Sección: datos personales ─────────────────────────────────────────────────

function PersonalDataSection({ user }: { user: User }) {
  const setUser = useAuthStore((s) => s.setUser);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email ?? '');
  const [current, setCurrent] = useState('');
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const emailChanged = email !== (user.email ?? '');

  const { mutate, isPending } = useMutation({
    // Solo lo que cambia: un alumno sin email mandaría '' y la API lo rechaza
    mutationFn: () =>
      usersApi.updateProfile({
        ...(name !== user.name ? { name } : {}),
        ...(emailChanged ? { email, currentPassword: current } : {}),
      }),
    onSuccess: (updated) => {
      setUser({ ...user, name: updated.name, email: updated.email });
      setCurrent('');
      setStatus('success');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setErrorMsg(msg ?? 'Error al actualizar los datos');
      setStatus('error');
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('idle');
    mutate();
  }

  const unchanged = name === user.name && !emailChanged;

  return (
    <div className="vkb-card animate-in" style={{ marginBottom: 20 }}>
      <div style={S.cardHeader}>
        <span style={{ ...S.cardIcon, color: 'var(--brand-deep)', display: 'inline-flex' }}>
          <Icon name="user" size={20} />
        </span>
        <span style={S.cardTitle}>Información personal</span>
      </div>
      <form onSubmit={handleSubmit} noValidate style={{ marginTop: 20 }}>
        <div className="field" style={{ marginBottom: 16 }}>
          <label htmlFor="profile-name">Nombre completo</label>
          <input
            id="profile-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setStatus('idle');
            }}
            required
          />
        </div>
        <div className="field" style={{ marginBottom: 20 }}>
          <label htmlFor="profile-email">Correo electrónico</label>
          <input
            id="profile-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setStatus('idle');
            }}
            required
          />
        </div>
        {emailChanged && (
          <div className="field" style={{ marginBottom: 20 }}>
            <label htmlFor="email-password">Tu contraseña, para confirmar el cambio de correo</label>
            <input
              id="email-password"
              autoComplete="current-password"
              type="password"
              value={current}
              onChange={(e) => {
                setCurrent(e.target.value);
                setStatus('idle');
              }}
              placeholder="••••••••"
            />
          </div>
        )}
        <button
          type="submit"
          className="btn btn-primary"
          disabled={isPending || unchanged || (emailChanged && !current)}
        >
          {isPending ? 'Guardando...' : 'Guardar cambios'}
        </button>
        {status === 'success' && (
          <div className="alert alert-success" style={{ marginTop: 14 }}>
            Datos actualizados correctamente.
          </div>
        )}
        {status === 'error' && (
          <div className="alert alert-error" style={{ marginTop: 14 }}>
            {errorMsg}
          </div>
        )}
      </form>
    </div>
  );
}

// ─── Sección: cambiar contraseña ───────────────────────────────────────────────

function ChangePasswordSection({ user }: { user: User }) {
  const setTokens = useAuthStore((s) => s.setTokens);
  const [current, setCurrent] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      await usersApi.updateProfile({ password: newPass, currentPassword: current });
      // El cambio cierra todas las sesiones, también esta: se abre una nueva. Si
      // no se pudiera, la contraseña ya está cambiada y solo tocará volver a entrar.
      const identifier = user.username ?? user.email;
      if (identifier) {
        await authApi
          .login({ identifier, password: newPass })
          .then(setTokens)
          .catch(() => undefined);
      }
    },
    onSuccess: () => {
      setStatus('success');
      setCurrent('');
      setNewPass('');
      setConfirm('');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setErrorMsg(msg ?? 'Error al cambiar la contraseña');
      setStatus('error');
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('idle');
    if (newPass.length < 8) {
      setErrorMsg('La nueva contraseña debe tener al menos 8 caracteres');
      setStatus('error');
      return;
    }
    if (newPass !== confirm) {
      setErrorMsg('Las contraseñas no coinciden');
      setStatus('error');
      return;
    }
    mutate();
  }

  return (
    <div className="vkb-card animate-in" style={{ marginBottom: 20 }}>
      <div style={S.cardHeader}>
        <span style={{ ...S.cardIcon, color: 'var(--brand-deep)', display: 'inline-flex' }}>
          <Icon name="lock" size={20} />
        </span>
        <span style={S.cardTitle}>Cambiar contraseña</span>
      </div>
      <form onSubmit={handleSubmit} noValidate style={{ marginTop: 20 }}>
        <div className="field" style={{ marginBottom: 16 }}>
          <label htmlFor="current-password">Contraseña actual</label>
          <input
            id="current-password"
            autoComplete="current-password"
            type="password"
            value={current}
            onChange={(e) => {
              setCurrent(e.target.value);
              setStatus('idle');
            }}
            placeholder="••••••••"
          />
        </div>
        <div className="field" style={{ marginBottom: 16 }}>
          <label htmlFor="new-password">Nueva contraseña</label>
          <input
            id="new-password"
            autoComplete="new-password"
            type="password"
            value={newPass}
            onChange={(e) => {
              setNewPass(e.target.value);
              setStatus('idle');
            }}
            placeholder="••••••••"
          />
        </div>
        <div className="field" style={{ marginBottom: 20 }}>
          <label htmlFor="confirm-password">Confirmar nueva contraseña</label>
          <input
            id="confirm-password"
            autoComplete="new-password"
            type="password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setStatus('idle');
            }}
            placeholder="••••••••"
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={isPending || !current || !newPass}>
          {isPending ? 'Actualizando...' : 'Cambiar contraseña'}
        </button>
        {status === 'success' && (
          <div className="alert alert-success" style={{ marginTop: 14 }}>
            Contraseña actualizada. Hemos cerrado la sesión en tus otros dispositivos.
          </div>
        )}
        {status === 'error' && (
          <div className="alert alert-error" style={{ marginTop: 14 }}>
            {errorMsg}
          </div>
        )}
      </form>
    </div>
  );
}

// ─── Página principal ──────────────────────────────────────────────────────────

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const { data: challengesData } = useMyChallenges();

  if (!user) return null;

  // Los admin no juegan: no tienen insignias que enseñar
  const isStudent = user.role === Role.STUDENT;

  const initial = user.name.charAt(0).toUpperCase();
  const roleLabel = ROLE_LABELS[user.role] ?? user.role;

  return (
    <div style={S.page}>
      {/* Hero */}
      <div className="page-hero court-lines sweep-light animate-in" style={{ marginBottom: 28 }}>
        <div style={S.heroInner}>
          {/* Avatar circular */}
          <div style={S.avatarRing}>
            <div style={S.avatarInner}>{initial}</div>
          </div>

          {/* Info */}
          <div style={S.heroText}>
            <h1 style={S.heroName}>{user.name}</h1>
            <p className="hero-subtitle">{user.email}</p>
            <span style={S.rolePill}>{roleLabel}</span>
          </div>
        </div>
      </div>

      {/* Estantería de insignias */}
      {isStudent && challengesData && (
        <BadgeShelf challenges={challengesData.challenges} />
      )}

      {/* Formularios */}
      <div style={S.content}>
        <PersonalDataSection user={user} />
        <ChangePasswordSection user={user} />
      </div>
    </div>
  );
}

// ─── Estilos ───────────────────────────────────────────────────────────────────

const S: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: 680,
    margin: '0 auto',
    padding: '0 0 3rem',
  },

  // Hero
  heroInner: {
    display: 'flex',
    alignItems: 'center',
    gap: 24,
    flexWrap: 'wrap' as const,
  },
  avatarRing: {
    padding: 3,
    borderRadius: '50%',
    background: 'var(--gradient-orange)',
    boxShadow: '0 0 24px var(--brand-glow)',
    flexShrink: 0,
  },
  avatarInner: {
    width: 72,
    height: 72,
    borderRadius: '50%',
    background: '#0d1b2a',
    border: '2px solid #152233',
    color: 'var(--brand-light)',
    fontSize: '2rem',
    fontWeight: 800,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 4,
  },
  heroName: {
    fontSize: '1.75rem',
    fontWeight: 900,
    color: '#fff',
    letterSpacing: '-0.02em',
    margin: 0,
  },
  rolePill: {
    display: 'inline-block',
    marginTop: 6,
    background: 'var(--brand-soft)',
    border: '1px solid var(--brand-glow)',
    color: 'var(--brand-light)',
    borderRadius: 999,
    padding: '3px 12px',
    fontSize: '0.78rem',
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase' as const,
  },

  // Cards
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 16,
    borderBottom: '1.5px solid #f1f5f9',
  },
  cardIcon: {
    fontSize: '1.25rem',
  },
  cardTitle: {
    fontSize: '1rem',
    fontWeight: 700,
    color: '#0f172a',
  },

  content: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 0,
  },
};
