import {
  createApp,
  closeApp,
  login,
  authPatch,
  authDelete,
  publicPost,
  getPrisma,
} from './setup';

/** Cambiar la contraseña cierra las sesiones abiertas, venga el cambio de donde venga. */
describe('Contraseña y sesiones', () => {
  let adminToken: string;
  let userId: string;
  let otherId: string;
  const username = `sesiones-${Date.now()}`;

  const refresh = (refreshToken: string) => publicPost('/auth/refresh', { refreshToken });

  beforeAll(async () => {
    await createApp();
    const prisma = getPrisma();
    adminToken = (await login('admin@vkbacademy.com')).accessToken;
    const seed = await prisma.user.findUniqueOrThrow({
      where: { email: 'admin@vkbacademy.com' },
      include: { academyMembers: true },
    });
    const create = (name: string) =>
      prisma.user.create({
        data: {
          username: name,
          name: 'Alumno',
          passwordHash: seed.passwordHash,
          academyMembers: { create: { academyId: seed.academyMembers[0].academyId } },
        },
      });
    userId = (await create(username)).id;
    otherId = (await create(`${username}-otro`)).id;
  });

  afterAll(async () => {
    await getPrisma().user.deleteMany({ where: { id: { in: [userId, otherId] } } });
    await closeApp();
  });

  it('desde el perfil: cierra las suyas y no las de los demás', async () => {
    const phone = await login(username);
    const laptop = await login(username);
    const other = await login(`${username}-otro`);

    const res = await authPatch('/users/me', laptop.accessToken, {
      password: 'clave-nueva-1',
      currentPassword: 'password123',
    });
    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty('refreshTokens');

    expect((await refresh(phone.refreshToken)).status).toBe(401);
    expect((await refresh(laptop.refreshToken)).status).toBe(401);
    expect((await refresh(other.refreshToken)).status).toBe(200);
  });

  it('desde el panel: también, y la contraseña nueva funciona', async () => {
    const session = await login(username, 'clave-nueva-1');
    const res = await authPatch(`/admin/users/${userId}/password`, adminToken, {
      password: 'clave-nueva-2',
    });
    expect(res.status).toBe(200);
    expect((await refresh(session.refreshToken)).status).toBe(401);
    await login(username, 'clave-nueva-2');
  });

  it('el email no se cambia sin la contraseña; el nombre sí', async () => {
    const { accessToken } = await login(username, 'clave-nueva-2');
    const email = `${username}@test.com`;
    expect((await authPatch('/users/me', accessToken, { name: 'Nuevo' })).status).toBe(200);
    expect((await authPatch('/users/me', accessToken, { email })).status).toBe(400);
    const ok = await authPatch('/users/me', accessToken, {
      email,
      currentPassword: 'clave-nueva-2',
    });
    expect(ok.body.email).toBe(email);
  });

  it('un ADMIN no expulsa a otro ADMIN de la academia', async () => {
    const prisma = getPrisma();
    const { academyId } = await prisma.academyMember.findFirstOrThrow({ where: { userId } });
    await prisma.user.update({ where: { id: otherId }, data: { role: 'ADMIN' } });
    const res = await authDelete(`/academies/${academyId}/members/${otherId}`, adminToken);
    expect(res.status).toBe(403);
  });
});
