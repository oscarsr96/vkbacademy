import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUpdate = vi.fn();
const mockLogin = vi.fn();
const setTokens = vi.fn();
vi.mock('../api/auth.api', () => ({
  authApi: { login: (...args: unknown[]) => mockLogin(...args) },
}));
vi.mock('../api/users.api', () => ({
  usersApi: { updateProfile: (...args: unknown[]) => mockUpdate(...args) },
}));
vi.mock('../hooks/useChallenges', () => ({ useMyChallenges: () => ({ data: undefined }) }));
vi.mock('../store/auth.store', () => ({
  useAuthStore: (selector: (s: unknown) => unknown) =>
    selector({
      user: { id: 'u1', name: 'Ana', email: null, username: 'ana', role: 'STUDENT' },
      setUser: vi.fn(),
      setTokens,
    }),
}));

import ProfilePage from './ProfilePage';

async function fill(current: string, next: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProfilePage />
    </QueryClientProvider>,
  );
  if (current) await userEvent.type(screen.getByLabelText('Contraseña actual'), current);
  await userEvent.type(screen.getByLabelText('Nueva contraseña'), next);
  await userEvent.type(screen.getByLabelText('Confirmar nueva contraseña'), next);
}
const submit = () => screen.getByRole('button', { name: 'Cambiar contraseña' });

describe('ProfilePage — cambio de contraseña (#128)', () => {
  beforeEach(() => {
    mockUpdate.mockReset().mockResolvedValue({});
    mockLogin.mockReset().mockResolvedValue({ accessToken: 'a', refreshToken: 'r' });
    setTokens.mockReset();
  });

  it('envía la contraseña actual junto a la nueva', async () => {
    await fill('la-de-antes', 'nueva-clave');
    await userEvent.click(submit());
    expect(mockUpdate).toHaveBeenCalledWith({
      password: 'nueva-clave',
      currentPassword: 'la-de-antes',
    });
  });

  // La API revoca todas las sesiones: sin esto, a los 15 minutos lo echaría
  it('tras cambiarla abre una sesión nueva en este dispositivo', async () => {
    await fill('la-de-antes', 'nueva-clave');
    await userEvent.click(submit());
    expect(await screen.findByText(/Contraseña actualizada/)).toBeInTheDocument();
    expect(mockLogin).toHaveBeenCalledWith({ identifier: 'ana', password: 'nueva-clave' });
    expect(setTokens.mock.calls[0][0]).toMatchObject({ refreshToken: 'r' });
  });

  it('no deja enviar sin la actual', async () => {
    await fill('', 'nueva-clave');
    expect(submit()).toBeDisabled();
  });

  it('exige 8 caracteres', async () => {
    await fill('la-de-antes', '1234567');
    await userEvent.click(submit());
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(screen.getByText(/al menos 8 caracteres/)).toBeInTheDocument();
  });
});

describe('ProfilePage — datos personales', () => {
  const save = () => screen.getByRole('button', { name: 'Guardar cambios' });

  beforeEach(() => {
    mockUpdate.mockReset().mockResolvedValue({ name: 'Ana', email: null });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ProfilePage />
      </QueryClientProvider>,
    );
  });

  it('un alumno sin email puede cambiar su nombre', async () => {
    expect(save()).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Nombre completo'), ' Gil');
    await userEvent.click(save());
    expect(mockUpdate).toHaveBeenCalledWith({ name: 'Ana Gil' });
  });

  it('cambiar el email pide la contraseña', async () => {
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'ana@x.com');
    expect(save()).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Tu contraseña/), 'mi-clave');
    await userEvent.click(save());
    expect(mockUpdate).toHaveBeenCalledWith({ email: 'ana@x.com', currentPassword: 'mi-clave' });
  });
});
