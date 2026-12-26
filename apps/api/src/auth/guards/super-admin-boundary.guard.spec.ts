import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Role } from '@prisma/client';
import { AdminController } from '../../admin/admin.controller';
import { PrismaService } from '../../prisma/prisma.service';
import { SuperAdminBoundaryGuard } from './super-admin-boundary.guard';

describe('SuperAdminBoundaryGuard (#128)', () => {
  const findUnique = jest.fn();
  const guard = new SuperAdminBoundaryGuard({ user: { findUnique } } as unknown as PrismaService);

  function ctx(callerRole: Role, opts: { targetId?: string; body?: unknown }): ExecutionContext {
    const request = {
      user: { id: 'yo', role: callerRole },
      params: opts.targetId ? { id: opts.targetId } : {},
      body: opts.body,
    };
    return { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    findUnique.mockReset();
    findUnique.mockResolvedValue({ role: Role.STUDENT });
  });

  it('un ADMIN no puede otorgar SUPER_ADMIN a otro usuario', async () => {
    await expect(
      guard.canActivate(ctx(Role.ADMIN, { targetId: 'otro', body: { role: 'SUPER_ADMIN' } })),
    ).rejects.toThrow(ForbiddenException);
  });

  it('un ADMIN no puede crear un SUPER_ADMIN', async () => {
    await expect(
      guard.canActivate(ctx(Role.ADMIN, { body: { role: 'SUPER_ADMIN' } })),
    ).rejects.toThrow(ForbiddenException);
  });

  // El ValidationPipe corre después y convierte ["SUPER_ADMIN"] en "SUPER_ADMIN"
  it('no se salta mandando el rol dentro de un array', async () => {
    await expect(
      guard.canActivate(ctx(Role.ADMIN, { body: { role: ['SUPER_ADMIN'] } })),
    ).rejects.toThrow(ForbiddenException);
  });

  // Restablecerle la contraseña o el email equivale a entrar como él
  it.each([{ password: 'nueva-clave' }, { email: 'mio@x.com' }, undefined])(
    'un ADMIN no puede tocar la cuenta de un SUPER_ADMIN (%p)',
    async (body) => {
      findUnique.mockResolvedValue({ role: Role.SUPER_ADMIN });
      await expect(
        guard.canActivate(ctx(Role.ADMIN, { targetId: 'jefe', body })),
      ).rejects.toThrow(ForbiddenException);
    },
  );

  it.each([Role.ADMIN, Role.SUPER_ADMIN])('un %s no puede cambiarse su propio rol', async (role) => {
    await expect(
      guard.canActivate(ctx(role, { targetId: 'yo', body: { role: 'STUDENT' } })),
    ).rejects.toThrow('No puedes cambiar tu propio rol');
  });

  it('un ADMIN sigue restableciendo la contraseña de un alumno', async () => {
    await expect(
      guard.canActivate(ctx(Role.ADMIN, { targetId: 'alumno', body: { password: 'nueva-clave' } })),
    ).resolves.toBe(true);
  });

  it('un ADMIN sigue pudiendo nombrar a otro ADMIN', async () => {
    await expect(
      guard.canActivate(ctx(Role.ADMIN, { targetId: 'otro', body: { role: 'ADMIN' } })),
    ).resolves.toBe(true);
  });

  it('un SUPER_ADMIN puede otorgar SUPER_ADMIN y gestionar a otro SUPER_ADMIN', async () => {
    findUnique.mockResolvedValue({ role: Role.SUPER_ADMIN });
    await expect(
      guard.canActivate(ctx(Role.SUPER_ADMIN, { targetId: 'otro', body: { role: 'SUPER_ADMIN' } })),
    ).resolves.toBe(true);
  });

  it('si el usuario no existe deja pasar: el 404 lo da el service', async () => {
    findUnique.mockResolvedValue(null);
    await expect(guard.canActivate(ctx(Role.ADMIN, { targetId: 'nadie' }))).resolves.toBe(true);
  });

  // Un guard correcto que nadie monta no protege nada
  it.each(['updateRole', 'createUser', 'updateUser', 'deleteUser', 'resetPassword'] as const)(
    'está montado en AdminController.%s',
    (method) => {
      const guards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, AdminController.prototype[method]) ?? [];
      expect(guards).toContain(SuperAdminBoundaryGuard);
    },
  );
});
