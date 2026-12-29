import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const getMyCertificates = vi.fn();
const deletePlan = vi.fn();
vi.mock('../api/certificates.api', () => ({
  certificatesApi: { getMyCertificates: () => getMyCertificates() },
}));
vi.mock('../api/study-plans.api', () => ({
  studyPlansApi: { delete: (id: string) => deletePlan(id) },
}));

import { useDeleteStudyPlan } from './useStudyPlans';

describe('useDeleteStudyPlan', () => {
  let qc: QueryClient;
  const confirm = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  const borrar = (plan = { id: 'p1', title: 'Fracciones' }) => {
    const { result } = renderHook(() => useDeleteStudyPlan(), { wrapper });
    result.current.mutate(plan);
    return result;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 300_000 } } });
    vi.stubGlobal('confirm', confirm);
    confirm.mockReturnValue(true);
    deletePlan.mockResolvedValue(undefined);
    getMyCertificates.mockResolvedValue([{ id: 'c1', scopeId: 'p1' }]);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('avisa de que se pierde el certificado y su código', async () => {
    borrar();
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(confirm.mock.calls[0][0]).toMatch(/¿Borrar "Fracciones"\?/);
    expect(confirm.mock.calls[0][0]).toMatch(/se borrará también su certificado/i);
    expect(confirm.mock.calls[0][0]).toMatch(/código/);
  });

  it('sin certificado de ese curso, no habla de certificados', async () => {
    borrar({ id: 'p2', title: 'Verbos' });
    await waitFor(() => expect(confirm).toHaveBeenCalledWith('¿Borrar "Verbos"?'));
  });

  it('ve un certificado recién ganado aunque la lista guardada no lo tenga', async () => {
    qc.setQueryData(['certificates', 'my'], []);
    borrar();
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(confirm.mock.calls[0][0]).toMatch(/certificado/);
  });

  it('si no se puede comprobar, avisa por si acaso', async () => {
    getMyCertificates.mockRejectedValue(new Error('sin red'));
    borrar();
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(confirm.mock.calls[0][0]).toMatch(/si tiene certificado/i);
  });

  it('si el alumno cancela, no borra nada', async () => {
    confirm.mockReturnValue(false);
    const result = borrar();
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(deletePlan).not.toHaveBeenCalled();
  });

  it('al borrar, la lista de certificados se vuelve a pedir', async () => {
    const invalidate = vi.spyOn(qc, 'invalidateQueries');
    borrar();
    await waitFor(() => expect(deletePlan).toHaveBeenCalledWith('p1'));
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['certificates'] }));
  });
});
