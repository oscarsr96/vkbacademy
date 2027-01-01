import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { POINTS_ENABLED, Role } from '@vkbacademy/shared';
import { adminApi } from './api/admin.api';
import { challengesApi, type ChallengeWithProgress } from './api/challenges.api';
import BadgeShelf from './components/BadgeShelf';
import ChallengesPage from './pages/ChallengesPage';
import DashboardPage from './pages/DashboardPage';
import AdminChallengesPage from './pages/admin/AdminChallengesPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AboutPage from './pages/marketing/AboutPage';
import LandingPage from './pages/marketing/LandingPage';
import PricingPage from './pages/marketing/PricingPage';
import { useAuthStore } from './store/auth.store';

const PUNTOS = /\bpuntos?\b|\bpts\b/i;

const reto = (over: Partial<ChallengeWithProgress>): ChallengeWithProgress =>
  ({
    id: 'r1',
    title: 'Primer plan',
    description: 'Crea un curso.',
    type: 'STUDY_PLAN_CREATED',
    cadence: 'PERMANENT',
    target: 5,
    points: 77,
    badgeIcon: '🚀',
    badgeColor: '#10b981',
    isActive: true,
    createdAt: '2026-08-01T00:00:00.000Z',
    progress: 0,
    completed: false,
    completedAt: null,
    awardedPoints: 0,
    ...over,
  }) as ChallengeWithProgress;

const RETOS = [
  reto({}),
  reto({ id: 'r2', title: 'En marcha', progress: 3 }),
  reto({ id: 'r3', title: 'Hecho', progress: 5, completed: true, completedAt: '2026-08-20T10:00:00.000Z' }),
];
const META = {
  totalPoints: 777,
  currentStreak: 2,
  longestStreak: 4,
  currentDailyStreak: 3,
  longestDailyStreak: 8,
};

function pinta(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe.skipIf(POINTS_ENABLED)('puntos ocultos', () => {
  beforeAll(() => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      user: { id: 'u1', name: 'Ana', role: Role.STUDENT, schoolYearId: 'sy1' } as never,
    });
    vi.spyOn(challengesApi, 'getMyProgress').mockResolvedValue({ meta: META, challenges: RETOS });
    vi.spyOn(challengesApi, 'getSummary').mockResolvedValue({
      ...META,
      activeToday: false,
      completedCount: 41,
      recentBadges: [],
    });
  });

  it('Retos: ni marcador, ni tarjetas, ni lista del grupo', async () => {
    const grupo = vi.spyOn(challengesApi, 'getLeaderboard').mockResolvedValue({
      weekStart: '2026-08-24T22:00:00.000Z',
      entries: [
        { userId: 'a', name: 'Marta', avatarUrl: null, points: 9, isMe: false },
        { userId: 'b', name: 'Ana', avatarUrl: null, points: 5, isMe: true },
      ],
    });
    const { container } = pinta(<ChallengesPage />);

    await screen.findAllByText('En marcha');
    expect(container.textContent).not.toMatch(PUNTOS);
    expect(container.textContent).not.toMatch(/77|Tu grupo/);
    // Los nombres de los compañeros no se piden si no se van a enseñar
    expect(grupo).not.toHaveBeenCalled();
  });

  it('Inicio: enseña los retos completados en lugar de los puntos', async () => {
    const { container } = pinta(<DashboardPage />);

    expect(await screen.findByText('Retos completados')).toBeInTheDocument();
    // El marcador sube contando y pinta cada cifra por separado
    await waitFor(() => expect(container.textContent).toMatch(/41Retos completados/), { timeout: 3000 });
    expect(container.textContent).not.toMatch(PUNTOS);
  });

  it('Insignias: el detalle no dice cuántos puntos dan', async () => {
    const { container } = pinta(<BadgeShelf challenges={RETOS} />);

    for (const boton of screen.getAllByRole('button')) {
      await userEvent.click(boton);
      expect(container.textContent).not.toMatch(PUNTOS);
    }
  });

  it('Usuarios (admin): ni en la fila ni en el orden', async () => {
    vi.spyOn(adminApi, 'getUsers').mockResolvedValue({
      data: [{ id: 'u1', name: 'Ana', role: Role.STUDENT, ...META }],
      total: 1,
      page: 1,
      limit: 1000,
      totalPages: 1,
    } as never);
    const { container } = pinta(<AdminUsersPage />);

    expect(await screen.findByText(/3d/)).toBeInTheDocument();
    expect(container.innerHTML).not.toMatch(PUNTOS);
  });

  it('Retos (admin): ni en la tabla ni en el formulario', async () => {
    vi.spyOn(adminApi, 'listChallenges').mockResolvedValue({
      data: [{ ...reto({}), _count: { userChallenges: 0 } }],
      stats: {},
    } as never);
    const { container } = pinta(<AdminChallengesPage />);

    await userEvent.click(await screen.findByText('Primer plan'));
    expect(screen.getByText('Color badge')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(PUNTOS);
  });

  it.each([
    ['portada', LandingPage],
    ['nosotros', AboutPage],
    ['precios', PricingPage],
  ])('la página pública «%s» no los anuncia', (_, Page) => {
    const { container } = pinta(<Page />);
    expect(container.innerHTML.replace(/<style[\s\S]*?<\/style>/g, '')).not.toMatch(PUNTOS);
  });
});
