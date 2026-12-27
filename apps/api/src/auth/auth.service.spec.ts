import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UsernameService } from '../username/username.service';

// Mockear bcrypt para evitar el coste de rondas reales en los tests
jest.mock('bcrypt');
const mockedBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;

describe('AuthService', () => {
  let service: AuthService;
  let mockPrisma: {
    user: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      findUniqueOrThrow: jest.Mock;
    };
    refreshToken: {
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
  };
  let mockJwt: { sign: jest.Mock; decode: jest.Mock; verify: jest.Mock };
  let mockConfig: { get: jest.Mock };
  let mockUsername: { slugify: jest.Mock; allocate: jest.Mock };

  // Usuario de ejemplo con todos los campos necesarios
  const fakeUser = {
    id: 'user-uuid-1',
    email: 'alumno@vkbacademy.es',
    name: 'Alumno Test',
    role: 'STUDENT',
    passwordHash: '$2b$10$hashed',
    avatarUrl: null,
    schoolYearId: 'sy1',
    schoolYear: { id: 'sy1', name: '1eso', label: '1º ESO' },
    academyMembers: [],
  };

  beforeEach(async () => {
    mockPrisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      refreshToken: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    mockJwt = {
      sign: jest.fn().mockReturnValue('mocked_access_token'),
      decode: jest.fn(),
      verify: jest.fn(),
    };
    mockConfig = { get: jest.fn() };
    mockUsername = {
      slugify: jest.fn((n: string) => n.toLowerCase().replace(/\s+/g, '-')),
      allocate: jest.fn((names: string[]) =>
        Promise.resolve(names.map((n) => n.toLowerCase().replace(/\s+/g, '-'))),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwt },
        { provide: ConfigService, useValue: mockConfig },
        {
          provide: NotificationsService,
          useValue: { sendPasswordReset: jest.fn().mockResolvedValue(undefined) },
        },
        { provide: UsernameService, useValue: mockUsername },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();

    // Valores por defecto para las dependencias
    mockJwt.sign.mockReturnValue('mocked_token');
    mockConfig.get.mockImplementation((key: string, fallback?: string) => {
      if (key === 'JWT_SECRET') return 'test_secret';
      if (key === 'JWT_REFRESH_SECRET') return 'test_refresh_secret';
      if (key === 'JWT_REFRESH_EXPIRES_IN') return fallback ?? '7d';
      return undefined;
    });
    mockedBcrypt.hash.mockResolvedValue('$2b$10$hashed' as never);
    mockedBcrypt.compare.mockResolvedValue(true as never);
    mockPrisma.refreshToken.create.mockResolvedValue({});
  });

  // ─── login ───────────────────────────────────────────────────────────────────

  describe('login', () => {
    it('lanza UnauthorizedException si el usuario no existe', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ identifier: 'desconocido@club.es', password: 'pass' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('lanza UnauthorizedException si la contraseña es incorrecta', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(fakeUser);
      mockedBcrypt.compare.mockResolvedValue(false as never); // contraseña incorrecta

      await expect(
        service.login({ identifier: 'alumno@vkbacademy.es', password: 'wrong_pass' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('el mensaje de error es genérico para evitar enumeración de usuarios', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ identifier: 'cualquiera@email.es', password: 'pass' }),
      ).rejects.toThrow('Credenciales incorrectas');
    });

    // `RefreshToken.token` es único: dos tokens iguales eran un 500 en el segundo login
    it('dos sesiones abiertas en el mismo segundo tienen refresh tokens distintos', async () => {
      const realJwt = new JwtService({ secret: 'secreto-de-prueba' });
      mockJwt.sign.mockImplementation((payload: object, options: object) => realJwt.sign(payload, options));
      const clock = jest.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
      mockPrisma.user.findUnique.mockResolvedValue(fakeUser);

      const dto = { identifier: fakeUser.email, password: 'password123' };
      const first = await service.login(dto);
      const second = await service.login(dto);
      clock.mockRestore();

      expect(first.refreshToken).not.toBe(second.refreshToken);
    });

    it('devuelve accessToken, refreshToken y datos del usuario con credenciales válidas', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(fakeUser);
      mockedBcrypt.compare.mockResolvedValue(true as never);

      const result = await service.login({
        identifier: 'alumno@vkbacademy.es',
        password: 'correcta',
      });

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
      expect(result.user.id).toBe(fakeUser.id);
      expect(result.user.email).toBe(fakeUser.email);
    });

    it('nunca expone passwordHash en la respuesta de login', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(fakeUser);
      mockedBcrypt.compare.mockResolvedValue(true as never);

      const result = await service.login({
        identifier: 'alumno@vkbacademy.es',
        password: 'correcta',
      });

      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('incluye el schoolYear en la respuesta de login si el usuario lo tiene asignado', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(fakeUser);
      mockedBcrypt.compare.mockResolvedValue(true as never);

      const result = await service.login({
        identifier: 'alumno@vkbacademy.es',
        password: 'correcta',
      });

      expect(result.user.schoolYearId).toBe('sy1');
      expect(result.user.schoolYear?.label).toBe('1º ESO');
    });

    it('devuelve schoolYear null si el usuario no tiene nivel asignado', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...fakeUser,
        schoolYearId: null,
        schoolYear: null,
      });
      mockedBcrypt.compare.mockResolvedValue(true as never);

      const result = await service.login({
        identifier: 'alumno@vkbacademy.es',
        password: 'correcta',
      });

      expect(result.user.schoolYearId).toBeNull();
      expect(result.user.schoolYear).toBeNull();
    });

    it('busca por username cuando el identificador no es un email', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'st1',
        email: null,
        username: 'juan-garcia',
        name: 'Juan',
        role: 'STUDENT',
        passwordHash: 'h',
        avatarUrl: null,
        schoolYearId: null,
        schoolYear: null,
        academyMembers: [],
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.login({ identifier: 'juan-garcia', password: 'cambiar123' });

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { username: 'juan-garcia' } }),
      );
      expect(result.user.username).toBe('juan-garcia');
    });
  });

  // ─── refresh ─────────────────────────────────────────────────────────────────

  describe('refresh', () => {
    const validStoredToken = {
      id: 'rt-uuid-1',
      token: 'valid_refresh_token',
      userId: 'user-uuid-1',
      revoked: false,
      expiresAt: new Date(Date.now() + 86_400_000), // expira mañana
    };

    it('lanza UnauthorizedException si el token no existe en BD', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.refresh('unknown_token')).rejects.toThrow(UnauthorizedException);
    });

    it('lanza UnauthorizedException si el token está revocado', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue({
        ...validStoredToken,
        revoked: true,
      });

      await expect(service.refresh('revoked_token')).rejects.toThrow(UnauthorizedException);
    });

    it('lanza UnauthorizedException si el token ha expirado', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue({
        ...validStoredToken,
        expiresAt: new Date(Date.now() - 1_000), // expiró hace 1 segundo
      });

      await expect(service.refresh('expired_token')).rejects.toThrow(UnauthorizedException);
    });

    it('rota el token: revoca el antiguo antes de emitir uno nuevo', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue(validStoredToken);
      mockPrisma.refreshToken.update.mockResolvedValue({});
      mockPrisma.user.findUniqueOrThrow.mockResolvedValue(fakeUser);

      await service.refresh('valid_refresh_token');

      // Debe revocar el token anterior
      expect(mockPrisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: validStoredToken.id },
        data: { revoked: true },
      });
      // Debe crear uno nuevo
      expect(mockPrisma.refreshToken.create).toHaveBeenCalledTimes(1);
    });

    it('devuelve nuevos accessToken y refreshToken tras rotación exitosa', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue(validStoredToken);
      mockPrisma.refreshToken.update.mockResolvedValue({});
      mockPrisma.user.findUniqueOrThrow.mockResolvedValue(fakeUser);

      const result = await service.refresh('valid_refresh_token');

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
    });
  });

  // ─── logout ──────────────────────────────────────────────────────────────────

  describe('logout', () => {
    it('revoca el refresh token del usuario en BD', async () => {
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.logout('some_refresh_token');

      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { token: 'some_refresh_token' },
        data: { revoked: true },
      });
      expect(result.message).toBeDefined();
    });

    it('no lanza error si el token no existe (logout idempotente)', async () => {
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 0 }); // 0 filas afectadas

      await expect(service.logout('nonexistent_token')).resolves.toMatchObject({
        message: expect.any(String),
      });
    });

    it('devuelve un mensaje de confirmación de cierre de sesión', async () => {
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.logout('token');

      expect(result.message).toContain('cerrada');
    });
  });

  // ─── resetPassword: fija la nueva contraseña del usuario ────────────────────

  describe('forgotPassword (#147)', () => {
    const notifications = () =>
      service['notifications'] as unknown as {
        sendPasswordReset: jest.Mock;
        sendGuardianPasswordReset: jest.Mock;
      };
    const respuesta = { message: 'Si existe, recibirás un enlace en breve' };

    beforeEach(() => {
      notifications().sendGuardianPasswordReset = jest.fn().mockResolvedValue(undefined);
      mockConfig.get.mockImplementation((key: string, fallback?: string) => {
        if (key === 'JWT_SECRET') return 'secret';
        if (key === 'FRONTEND_URL') return 'https://app.test';
        return fallback;
      });
    });

    it('con un email registrado, manda el enlace a ese email', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ ...fakeUser, username: null, guardianEmail: null });

      const res = await service.forgotPassword('alumno@vkbacademy.es');

      expect(res).toEqual(respuesta);
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { email: 'alumno@vkbacademy.es' } }),
      );
      expect(notifications().sendPasswordReset).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'alumno@vkbacademy.es', name: 'Alumno Test' }),
      );
      expect(notifications().sendGuardianPasswordReset).not.toHaveBeenCalled();
    });

    it('con un username de alumno con email, se lo manda a él', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...fakeUser,
        username: 'alumno-test',
        guardianEmail: 'madre@familia.es',
      });

      await service.forgotPassword('Alumno-Test');

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { username: 'alumno-test' } }),
      );
      expect(notifications().sendPasswordReset).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'alumno@vkbacademy.es' }),
      );
      expect(notifications().sendGuardianPasswordReset).not.toHaveBeenCalled();
    });

    it('con un username de alumno sin email, el enlace va al email de su familia con su nombre y usuario', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...fakeUser,
        email: null,
        username: 'alvaro-garcia',
        name: 'Álvaro García',
        guardianEmail: 'madre@familia.es',
      });

      const res = await service.forgotPassword('alvaro-garcia');

      expect(res).toEqual(respuesta);
      expect(notifications().sendPasswordReset).not.toHaveBeenCalled();
      expect(notifications().sendGuardianPasswordReset).toHaveBeenCalledWith({
        guardianEmail: 'madre@familia.es',
        studentName: 'Álvaro García',
        username: 'alvaro-garcia',
        resetUrl: expect.stringMatching(/^https:\/\/app\.test\/reset-password\?token=/),
      });
    });

    it('alumno sin email ni email de familia: misma respuesta y ningún envío', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...fakeUser,
        email: null,
        username: 'huerfano',
        guardianEmail: null,
      });

      const res = await service.forgotPassword('huerfano');

      expect(res).toEqual(respuesta);
      expect(notifications().sendPasswordReset).not.toHaveBeenCalled();
      expect(notifications().sendGuardianPasswordReset).not.toHaveBeenCalled();
    });

    it.each(['superadmin@vkbacademy.com', 'Admin@VKBAcademy.com', 'admin@cboscar.com'])(
      'no manda el enlace a %s: el dominio no es nuestro',
      async (email) => {
        mockPrisma.user.findUnique.mockResolvedValue({
          ...fakeUser,
          email,
          username: 'super-admin',
          guardianEmail: null,
        });

        expect(await service.forgotPassword(email)).toEqual(respuesta);
        expect(await service.forgotPassword('super-admin')).toEqual(respuesta);
        expect(notifications().sendPasswordReset).not.toHaveBeenCalled();
        expect(notifications().sendGuardianPasswordReset).not.toHaveBeenCalled();
      },
    );

    it('alumno con un email de un dominio ajeno: el enlace va a su familia', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...fakeUser,
        email: 'juan@vkbacademy.com',
        username: 'juan-garcia',
        guardianEmail: 'madre@familia.es',
      });

      await service.forgotPassword('juan-garcia');

      expect(notifications().sendPasswordReset).not.toHaveBeenCalled();
      expect(notifications().sendGuardianPasswordReset).toHaveBeenCalledWith(
        expect.objectContaining({ guardianEmail: 'madre@familia.es' }),
      );
    });

    it('identificador desconocido: misma respuesta y ningún envío (no revela cuentas)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      expect(await service.forgotPassword('nadie')).toEqual(respuesta);
      expect(await service.forgotPassword('nadie@x.es')).toEqual(respuesta);
      expect(notifications().sendPasswordReset).not.toHaveBeenCalled();
      expect(notifications().sendGuardianPasswordReset).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    beforeEach(() => {
      mockedBcrypt.hash.mockResolvedValue('newhash' as never);
      mockJwt.verify.mockReturnValue({ sub: 'u1', purpose: 'reset' });
    });

    it('actualiza passwordHash con el hash de la nueva contraseña', async () => {
      mockJwt.decode.mockReturnValue({ sub: 'st1', purpose: 'reset' });
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'st1',
        role: 'STUDENT',
        passwordHash: 'oldhash',
      });
      mockPrisma.user.update.mockResolvedValue({ id: 'st1' });

      await service.resetPassword('any-token', 'newSecret');

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 'st1' },
        data: {
          passwordHash: 'newhash',
          refreshTokens: { updateMany: { where: { revoked: false }, data: { revoked: true } } },
        },
      });
    });
  });
});
