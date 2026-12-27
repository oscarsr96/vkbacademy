import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { certificatesApi } from '../api/certificates.api';
import { studyPlansApi } from '../api/study-plans.api';
import type {
  CreateStudyPlanRequest,
  GenerateStudyPlanExamRequest,
  RegenerateStudyPlanExercisesRequest,
} from '@vkbacademy/shared';

export function useMyStudyPlans() {
  return useQuery({ queryKey: ['study-plans', 'mine'], queryFn: () => studyPlansApi.listMine() });
}

export function useStudyPlan(id: string) {
  return useQuery({
    queryKey: ['study-plans', id],
    queryFn: () => studyPlansApi.getById(id),
    enabled: !!id,
  });
}

export function useCreateStudyPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStudyPlanRequest) => studyPlansApi.create(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['study-plans', 'mine'] }),
  });
}

/**
 * Borra un curso de estudio tras pedir confirmación. Devuelve si se ha borrado.
 *
 * Borrar el curso arrastra su certificado, y con él el código que lleva impreso el
 * PDF ya descargado. Los certificados se piden en el momento, no de la caché: el
 * que se acaba de ganar aún no estaría en ella.
 */
export function useDeleteStudyPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, title }: { id: string; title: string }) => {
      const warning = await qc
        .fetchQuery({
          queryKey: ['certificates', 'my'],
          queryFn: () => certificatesApi.getMyCertificates(),
          staleTime: 0,
        })
        .then((certs) =>
          certs.some((c) => c.scopeId === id)
            ? '\n\nSe borrará también su certificado, y el código del PDF dejará de valer.'
            : '',
        )
        .catch(
          () =>
            '\n\nSi tiene certificado, se borrará también, y el código del PDF dejará de valer.',
        );
      if (!window.confirm(`¿Borrar "${title}"?${warning}`)) return false;
      await studyPlansApi.delete(id);
      return true;
    },
    onSuccess: (deleted) => {
      if (!deleted) return;
      void qc.invalidateQueries({ queryKey: ['study-plans', 'mine'] });
      void qc.invalidateQueries({ queryKey: ['certificates'] });
    },
  });
}

export function useRegenerateTopicTheory(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (topicId: string) => studyPlansApi.regenerateTopicTheory(id, topicId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['study-plans', id] }),
  });
}

export function useRegeneratePlanExercises(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload?: RegenerateStudyPlanExercisesRequest) =>
      studyPlansApi.regenerateExercises(id, payload ?? {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['study-plans', id] }),
  });
}

/** Genera (lazy) el examen de un nivel del plan; el detalle se refresca al terminar. */
export function useGeneratePlanExam(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: GenerateStudyPlanExamRequest) =>
      studyPlansApi.generateExam(id, payload),
    onSuccess: (detail) => {
      qc.setQueryData(['study-plans', id], detail);
      void qc.invalidateQueries({ queryKey: ['study-plans', 'mine'] });
    },
  });
}

export function useRenameStudyPlan(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (title: string) => studyPlansApi.rename(id, { title }),
    onSuccess: (detail) => {
      qc.setQueryData(['study-plans', id], detail);
      void qc.invalidateQueries({ queryKey: ['study-plans', 'mine'] });
    },
  });
}
