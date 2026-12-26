import { ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Role } from '@prisma/client';
import { AcademiesController } from '../../academies/academies.controller';
import { AdminController } from '../../admin/admin.controller';
import { PrismaService } from '../../prisma/prisma.service';
import {
  OwnAcademyGuard,
  RequireAcademyGuard,
  SameAcademyUserGuard,
} from './academy-scope.guards';

function ctx(
  user: { role: Role; academyId: string | null },
  request: { params?: object; body?: object } = {},
): ExecutionContext {
  const req = { user, params: {}, ...request };
  return { switchToHttp: () => ({ getRequest: () => req }) } as unknown as ExecutionContext;
}

const admin = { role: Role.ADMIN, academyId: 'mia' };
const orphan = { role: Role.ADMIN, academyId: null };
const superAdmin = { role: Role.SUPER_ADMIN, academyId: null };

const guardsOf = (target: object): unknown[] => Reflect.getMetadata(GUARDS_METADATA, target) ?? [];

describe('RequireAcademyGuard', () => {
  const guard = new RequireAcademyGuard();

  it('rechaza a un ADMIN sin academia: null significaría «todas»', () => {
    expect(() => guard.canActivate(ctx(orphan))).toThrow(ForbiddenException);
  });

  it('deja pasar a un ADMIN con academia y a un SUPER_ADMIN sin ella', () => {
    expect(guard.canActivate(ctx(admin))).toBe(true);
    expect(guard.canActivate(ctx(superAdmin))).toBe(true);
  });

  it('cubre todo el panel', () => {
    expect(guardsOf(AdminController)).toContain(RequireAcademyGuard);
  });
});

describe('OwnAcademyGuard', () => {
  const guard = new OwnAcademyGuard();

  it('un ADMIN solo entra en la suya', () => {
    expect(guard.canActivate(ctx(admin, { params: { id: 'mia' } }))).toBe(true);
    expect(() => guard.canActivate(ctx(admin, { params: { id: 'otra' } }))).toThrow(
      ForbiddenException,
    );
    expect(() => guard.canActivate(ctx(orphan, { params: { id: 'otra' } }))).toThrow(
      ForbiddenException,
    );
  });

  it('un SUPER_ADMIN entra en cualquiera', () => {
    expect(guard.canActivate(ctx(superAdmin, { params: { id: 'otra' } }))).toBe(true);
  });

  it.each(['getMembers', 'removeMember'] as const)('está montado en %s', (method) => {
    expect(guardsOf(AcademiesController.prototype[method])).toContain(OwnAcademyGuard);
  });
});

describe('SameAcademyUserGuard', () => {
  const findUnique = jest.fn();
  const guard = new SameAcademyUserGuard({
    academyMember: { findUnique },
  } as unknown as PrismaService);

  beforeEach(() => findUnique.mockReset());

  it('busca al usuario en la academia del ADMIN y lo deja pasar si está', async () => {
    findUnique.mockResolvedValue({ id: 'm1' });
    await expect(guard.canActivate(ctx(admin, { params: { id: 'alumno' } }))).resolves.toBe(true);
    expect(findUnique.mock.calls[0][0].where).toEqual({
      userId_academyId: { userId: 'alumno', academyId: 'mia' },
    });
  });

  it('404 si es de otra academia', async () => {
    findUnique.mockResolvedValue(null);
    await expect(guard.canActivate(ctx(admin, { params: { id: 'ajeno' } }))).rejects.toThrow(
      NotFoundException,
    );
  });

  // El certificado manual lleva el alumno en el body
  it('sin id en la ruta comprueba el userId del body, aunque venga en un array', async () => {
    findUnique.mockResolvedValue(null);
    await expect(guard.canActivate(ctx(admin, { body: { userId: ['ajeno'] } }))).rejects.toThrow(
      NotFoundException,
    );
    expect(findUnique.mock.calls[0][0].where.userId_academyId.userId).toBe('ajeno');
  });

  it('un SUPER_ADMIN pasa sin consultar', async () => {
    await expect(guard.canActivate(ctx(superAdmin, { params: { id: 'x' } }))).resolves.toBe(true);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it.each([
    'updateRole',
    'updateUser',
    'deleteUser',
    'resetPassword',
    'getEnrollments',
    'enroll',
    'unenroll',
    'issueCertificate',
  ] as const)('está montado en AdminController.%s', (method) => {
    expect(guardsOf(AdminController.prototype[method])).toContain(SameAcademyUserGuard);
  });
});
