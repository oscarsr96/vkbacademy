import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Role } from '@prisma/client';
import { AcademiesController } from '../../academies/academies.controller';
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
    'un ADMIN no puede tocar la cuenta de otro ADMIN ni de un SUPER_ADMIN (%p)',
    async (body) => {
      for (const role of [Role.ADMIN, Role.SUPER_ADMIN]) {
        findUnique.mockResolvedValue({ role });
        await expect(
          guard.canActivate(ctx(Role.ADMIN, { targetId: 'jefe', body })),
        ).rejects.toThrow(ForbiddenException);
      }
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

  it('un ADMIN no puede crear ni nombrar a otro ADMIN', async () => {
    const body = { role: 'ADMIN' };
    await expect(guard.canActivate(ctx(Role.ADMIN, { body }))).rejects.toThrow(ForbiddenException);
    await expect(
      guard.canActivate(ctx(Role.ADMIN, { targetId: 'alumno', body })),
    ).rejects.toThrow(ForbiddenException);
  });

  it('un ADMIN sigue creando alumnos', async () => {
    await expect(guard.canActivate(ctx(Role.ADMIN, { body: { role: 'STUDENT' } }))).resolves.toBe(
      true,
    );
  });

  // Por aquí se saltaría la contraseña actual que pide el perfil
  it('un ADMIN no se cambia la contraseña a sí mismo desde el panel', async () => {
    findUnique.mockResolvedValue({ role: Role.ADMIN });
    await expect(
      guard.canActivate(ctx(Role.ADMIN, { targetId: 'yo', body: { password: 'nueva-clave' } })),
    ).rejects.toThrow(ForbiddenException);
  });

  it('en los miembros de una academia mira al usuario, no a la academia', async () => {
    findUnique.mockResolvedValue({ role: Role.ADMIN });
    const request = {
      user: { id: 'yo', role: Role.ADMIN },
      params: { id: 'academia', userId: 'otro-admin' },
    };
    const context = { switchToHttp: () => ({ getRequest: () => request }) };
    await expect(guard.canActivate(context as unknown as ExecutionContext)).rejects.toThrow(
      ForbiddenException,
    );
    expect(findUnique.mock.calls[0][0].where).toEqual({ id: 'otro-admin' });
    expect(
      Reflect.getMetadata(GUARDS_METADATA, AcademiesController.prototype.removeMember),
    ).toContain(SuperAdminBoundaryGuard);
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
