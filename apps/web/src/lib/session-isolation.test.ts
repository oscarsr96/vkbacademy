import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAcademyFilterStore } from '../store/academy-filter.store';
import { useAuthStore } from '../store/auth.store';
import { isolateSessions } from './session-isolation';

const person = (id: string) => ({ id, name: id }) as never;
const auth = () => useAuthStore.getState();

describe('dos hermanos en el mismo ordenador', () => {
  let client: QueryClient;
  let stop: () => void;
  const reload = vi.fn();

  beforeEach(() => {
    reload.mockReset();
    auth().setUser(person('ana'));
    client = new QueryClient();
    client.setQueryData(['study-plans'], ['plan de Ana']);
    client.setQueryData(['academy-domain', 'club'], 'Vallekas');
    stop = isolateSessions(client, reload);
  });

  afterEach(() => {
    stop();
    client.clear();
    auth().logout();
  });

  it('al cerrarse la sesión, por lo que sea, se borran los datos', () => {
    useAcademyFilterStore.getState().setSelectedAcademyId('otra');
    auth().logout();
    expect(client.getQueryData(['study-plans'])).toBeUndefined();
    expect(useAcademyFilterStore.getState().selectedAcademyId).toBeNull();
  });

  it('también si entra otra persona sin que la primera haya salido', () => {
    auth().setUser(person('bruno'));
    expect(client.getQueryData(['study-plans'])).toBeUndefined();
  });

  it('conserva el branding, que no es de nadie', () => {
    auth().logout();
    expect(client.getQueryData(['academy-domain', 'club'])).toBe('Vallekas');
  });

  it('editar el perfil o renovar la sesión no borra nada', () => {
    auth().setUser({ id: 'ana', name: 'Ana Gil' } as never);
    auth().setTokens({ accessToken: 'a', refreshToken: 'r' });
    expect(client.getQueryData(['study-plans'])).toEqual(['plan de Ana']);
  });

  describe('otras pestañas', () => {
    const storage = (user: unknown, key: string | null = 'vkb-auth') =>
      window.dispatchEvent(
        new StorageEvent('storage', { key, newValue: JSON.stringify({ state: { user } }) }),
      );

    it('se recargan si en otra han salido o ha entrado otra persona', () => {
      storage(null);
      storage({ id: 'bruno' });
      expect(reload).toHaveBeenCalledTimes(2);
    });

    it('no se recargan si sigue la misma persona ni por otras claves', () => {
      storage({ id: 'ana' });
      storage(null, 'otra-cosa');
      expect(reload).not.toHaveBeenCalled();
    });

    it('no interrumpen a quien está escribiendo en el login', () => {
      auth().logout();
      storage({ id: 'bruno' });
      expect(reload).not.toHaveBeenCalled();
    });
  });
});
