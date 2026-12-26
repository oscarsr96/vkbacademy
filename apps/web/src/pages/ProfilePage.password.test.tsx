import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUpdate = vi.fn();
vi.mock('../api/users.api', () => ({
  usersApi: { updateProfile: (...args: unknown[]) => mockUpdate(...args) },
}));
vi.mock('../hooks/useChallenges', () => ({ useMyChallenges: () => ({ data: undefined }) }));
vi.mock('../store/auth.store', () => ({
  useAuthStore: (selector: (s: unknown) => unknown) =>
    selector({ user: { id: 'u1', name: 'Ana', email: null, role: 'STUDENT' }, setUser: vi.fn() }),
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
  });

  it('envía la contraseña actual junto a la nueva', async () => {
    await fill('la-de-antes', 'nueva-clave');
    await userEvent.click(submit());
    expect(mockUpdate).toHaveBeenCalledWith({
      password: 'nueva-clave',
      currentPassword: 'la-de-antes',
    });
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
