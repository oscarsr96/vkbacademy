import * as request from 'supertest';
import {
  createApp,
  closeApp,
  login,
  authGet,
  authPost,
  authPatch,
  authDelete,
  getPrisma,
} from './setup';

/**
 * Aislamiento entre academias: el admin de CB Oscar no puede ver ni tocar nada
 * de los alumnos de Vallekas Basket. Va contra una BD sembrada porque lo que se
 * comprueba son los `where` de verdad, no los de un mock.
 */
describe('Aislamiento entre academias', () => {
  let vkbAdmin: string;
  let oscarAdmin: string;
  let superAdmin: string;
  let vkbId: string;
  let oscarId: string;
  let studentId: string;
  let courseId: string;
  let redemptionId: string;

  beforeAll(async () => {
    await createApp();
    const prisma = getPrisma();
    vkbAdmin = (await login('admin@vkbacademy.com')).accessToken;
    oscarAdmin = (await login('admin@cboscar.com')).accessToken;
    superAdmin = (await login('superadmin@vkbacademy.com')).accessToken;

    vkbId = (await prisma.academy.findUniqueOrThrow({ where: { slug: 'vallekas-basket' } })).id;
    oscarId = (await prisma.academy.findUniqueOrThrow({ where: { slug: 'cb-oscar' } })).id;
    courseId = (await prisma.course.findFirstOrThrow()).id;
    const lesson = await prisma.lesson.findFirstOrThrow({ where: { module: { courseId } } });

    // Alumno propio, para no depender de lo que hagan los demás ficheros
    const student = await prisma.user.create({
      data: {
        username: `aislado-${Date.now()}`,
        name: 'Alumno de Vallekas',
        passwordHash: 'x',
        academyMembers: { create: { academyId: vkbId } },
        enrollments: { create: { courseId } },
        progress: { create: { lessonId: lesson.id, completed: true, completedAt: new Date() } },
        activityDays: { create: { day: new Date().toISOString().slice(0, 10) } },
        examAttempts: { create: { courseId, questionsSnapshot: [], numQuestions: 1 } },
        certificates: { create: { courseId, type: 'COURSE_COMPLETION' } },
      },
    });
    studentId = student.id;
    redemptionId = (
      await prisma.redemption.create({
        data: { userId: studentId, itemName: 'Gorra', cost: 350, academyId: vkbId },
      })
    ).id;
  });

  afterAll(async () => {
    await getPrisma().user.deleteMany({ where: { id: studentId } });
    await closeApp();
  });

  describe('el admin de otra academia no puede actuar sobre el alumno (404)', () => {
    it.each<[string, () => request.Test]>([
      ['editar', () => authPatch(`/admin/users/${studentId}`, oscarAdmin, { name: 'Robado' })],
      ['cambiar rol', () => authPatch(`/admin/users/${studentId}/role`, oscarAdmin, { role: 'STUDENT' })],
      [
        'cambiar contraseña',
        () => authPatch(`/admin/users/${studentId}/password`, oscarAdmin, { password: 'robada-123' }),
      ],
      ['ver matrículas', () => authGet(`/admin/users/${studentId}/enrollments`, oscarAdmin)],
      ['matricular', () => authPost(`/admin/users/${studentId}/enrollments`, oscarAdmin, { courseId })],
      [
        'desmatricular',
        () => authDelete(`/admin/users/${studentId}/enrollments/${courseId}`, oscarAdmin),
      ],
      ['entregar canje', () => authPatch(`/admin/redemptions/${redemptionId}/deliver`, oscarAdmin)],
      [
        'emitir certificado',
        () =>
          authPost('/admin/certificates', oscarAdmin, {
            userId: studentId,
            courseId,
            type: 'COURSE_COMPLETION',
          }),
      ],
      ['borrar', () => authDelete(`/admin/users/${studentId}`, oscarAdmin)],
    ])('%s', async (_, call) => {
      expect((await call()).status).toBe(404);
    });
  });

  describe('miembros de academias', () => {
    it('no lista los miembros de otra academia', async () => {
      expect((await authGet(`/academies/${vkbId}/members`, oscarAdmin)).status).toBe(403);
      expect((await authGet(`/academies/${oscarId}/members`, oscarAdmin)).status).toBe(200);
    });

    it('no expulsa a miembros de otra academia', async () => {
      const res = await authDelete(`/academies/${vkbId}/members/${studentId}`, oscarAdmin);
      expect(res.status).toBe(403);
    });

    // Con esto se saltaría todo lo demás: lo añado a la mía y ya es «mío»
    it('un ADMIN no puede traerse al alumno de otra academia', async () => {
      const res = await authPost(`/academies/${oscarId}/members`, oscarAdmin, { userId: studentId });
      expect(res.status).toBe(403);
    });
  });

  describe('los listados y métricas solo cuentan a los alumnos propios', () => {
    const sum = (rows: { signups: number }[]) => rows.reduce((n, r) => n + r.signups, 0);

    it('certificados e intentos de examen', async () => {
      for (const path of ['/admin/certificates?limit=1000', '/admin/exam-attempts?limit=1000']) {
        const mine = await authGet(path, vkbAdmin);
        const other = await authGet(path, oscarAdmin);
        expect(mine.body.total).toBeGreaterThan(0);
        expect(other.body).toMatchObject({ total: 0, data: [] });
      }
    });

    it('analítica', async () => {
      const mine = (await authGet('/admin/analytics', vkbAdmin)).body;
      const other = (await authGet('/admin/analytics', oscarAdmin)).body;

      expect(mine.kpis.completedLessons).toBeGreaterThan(0);
      expect(mine.kpis.newEnrollments).toBeGreaterThan(0);
      expect(other.kpis).toEqual({
        newUsers: 0,
        newEnrollments: 0,
        completedLessons: 0,
        quizAttempts: 0,
        avgQuizScore: 0,
      });
      expect(other.topStudents).toEqual([]);
      expect(other.topCourses).toEqual([]);
      expect(other.insights.atRiskStudents).toEqual([]);
      expect(other.insights.lowCompletionLessons).toEqual([]);
    });

    it('métricas y retención', async () => {
      const mine = (await authGet('/admin/metrics', vkbAdmin)).body;
      const other = (await authGet('/admin/metrics', oscarAdmin)).body;
      expect(mine.users.students).toBeGreaterThan(0);
      expect(other).toMatchObject({ users: { total: 1, students: 0 }, enrollments: 0 });

      const mineRet = (await authGet('/admin/analytics/retention', vkbAdmin)).body;
      const otherRet = (await authGet('/admin/analytics/retention', oscarAdmin)).body;
      expect(sum(mineRet.cohorts)).toBeGreaterThan(0);
      expect(sum(otherRet.cohorts)).toBe(0);
    });
  });

  it('un ADMIN sin academia no ve nada, en vez de verlo todo', async () => {
    const prisma = getPrisma();
    const source = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@cboscar.com' } });
    const orphan = await prisma.user.create({
      data: {
        email: `huerfano-${Date.now()}@test.com`,
        name: 'Sin academia',
        role: 'ADMIN',
        passwordHash: source.passwordHash,
      },
    });
    try {
      const { accessToken } = await login(orphan.email!);
      expect((await authGet('/admin/users', accessToken)).status).toBe(403);
    } finally {
      await prisma.user.delete({ where: { id: orphan.id } });
    }
  });

  describe('lo legítimo sigue funcionando', () => {
    it('el SUPER_ADMIN lo ve todo, o solo la academia que elige', async () => {
      const all = await authGet('/admin/certificates', superAdmin);
      const filtered = await authGet('/admin/certificates', superAdmin).set('X-Academy-Id', oscarId);
      expect(all.body.total).toBeGreaterThan(0);
      expect(filtered.body.total).toBe(0);
    });

    it('el admin del club gestiona a su alumno', async () => {
      const deliver = await authPatch(`/admin/redemptions/${redemptionId}/deliver`, vkbAdmin);
      expect(deliver.body.delivered).toBe(true);
      expect((await authGet(`/admin/users/${studentId}/enrollments`, vkbAdmin)).status).toBe(200);
      const edit = await authPatch(`/admin/users/${studentId}`, vkbAdmin, { name: 'Editado' });
      expect(edit.body.name).toBe('Editado');
      expect((await authDelete(`/admin/users/${studentId}`, vkbAdmin)).status).toBe(200);
    });
  });
});
