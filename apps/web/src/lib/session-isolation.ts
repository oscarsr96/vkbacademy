import type { QueryClient } from '@tanstack/react-query';
import { useAcademyFilterStore } from '../store/academy-filter.store';
import { useAuthStore } from '../store/auth.store';

/** Branding de la academia: depende del dominio, no de quién ha entrado. */
const SHARED_QUERY = 'academy-domain';

/**
 * Que nadie vea los datos de quien usó antes este navegador: varios hermanos
 * comparten ordenador. Va atado al cambio de usuario y no al botón de salir,
 * porque la sesión también se cierra sola cuando caduca.
 *
 * Devuelve una función que deja de vigilar.
 */
export function isolateSessions(
  queryClient: QueryClient,
  reload: () => void = () => window.location.reload(),
): () => void {
  const unsubscribe = useAuthStore.subscribe((state, previous) => {
    if (state.user?.id === previous.user?.id) return;
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SHARED_QUERY });
    useAcademyFilterStore.getState().setSelectedAcademyId(null);
  });

  // Este evento solo llega a las DEMÁS pestañas. Si en otra han salido o ha
  // entrado otra persona, esta se recarga y arranca con lo que haya guardado.
  const onStorage = (event: StorageEvent) => {
    const current = useAuthStore.getState().user?.id;
    // key null = localStorage.clear()
    if (!current || (event.key !== null && event.key !== 'vkb-auth')) return;
    if (savedUserId(event.newValue) !== current) reload();
  };
  window.addEventListener('storage', onStorage);

  return () => {
    unsubscribe();
    window.removeEventListener('storage', onStorage);
  };
}

function savedUserId(saved: string | null): string | undefined {
  try {
    return JSON.parse(saved ?? '{}').state?.user?.id;
  } catch {
    return undefined;
  }
}
