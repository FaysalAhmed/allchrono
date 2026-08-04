import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { KycStatus, Role } from './role.enum';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: { create: jest.Mock; findUnique: jest.Mock };
  };
  let jwt: { signAsync: jest.Mock };

  const password = 'password123';
  let passwordHash: string;

  const userRow = {
    id: 'user-1',
    email: 'seller@allchrono.dev',
    passwordHash: '',
    firstName: 'Jane',
    lastName: 'Doe',
    roles: [Role.SELLER],
    kycStatus: KycStatus.VERIFIED,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    passwordHash = await bcrypt.hash(password, 4);
    userRow.passwordHash = passwordHash;

    prisma = {
      user: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
    };
    jwt = { signAsync: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  describe('register', () => {
    const dto = {
      email: 'buyer@allchrono.dev',
      password,
      firstName: 'John',
      lastName: 'Smith',
    };

    it('hashes the password and creates a BUYER with PENDING kyc', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      const created = {
        id: 'user-2',
        email: dto.email,
        passwordHash: 'hashed',
        firstName: dto.firstName,
        lastName: dto.lastName,
        roles: [Role.BUYER],
        kycStatus: KycStatus.PENDING,
        createdAt: new Date('2026-01-02T00:00:00Z'),
        updatedAt: new Date('2026-01-02T00:00:00Z'),
      };
      prisma.user.create.mockResolvedValue(created);

      const result = await service.register(dto);

      expect(prisma.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          email: dto.email,
          passwordHash: expect.not.stringMatching(dto.password),
          roles: [Role.BUYER],
          kycStatus: KycStatus.PENDING,
        }),
      });
      const storedHash = prisma.user.create.mock.calls[0][0].data.passwordHash;
      expect(await bcrypt.compare(password, storedHash)).toBe(true);
      expect(result).not.toHaveProperty('passwordHash');
      expect(result.roles).toEqual([Role.BUYER]);
    });

    it('rejects an email that is already registered', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'existing' });

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });

    it('maps a unique-constraint race to 409', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: '6.19.3',
        }),
      );

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('returns a signed token and a sanitized user on valid credentials', async () => {
      prisma.user.findUnique.mockResolvedValue(userRow);
      jwt.signAsync.mockResolvedValue('jwt-token');

      const result = await service.login({ email: userRow.email, password });

      expect(jwt.signAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: userRow.id,
          email: userRow.email,
          roles: [Role.SELLER],
          kycStatus: KycStatus.VERIFIED,
        }),
      );
      expect(result.token).toBe('jwt-token');
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user.id).toBe('user-1');
    });

    it('rejects an unknown email', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'missing@allchrono.dev', password }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects a wrong password', async () => {
      prisma.user.findUnique.mockResolvedValue(userRow);

      await expect(
        service.login({ email: userRow.email, password: 'wrong-password' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('findById', () => {
    it('returns a sanitized user profile', async () => {
      prisma.user.findUnique.mockResolvedValue(userRow);

      const result = await service.findById('user-1');

      expect(result.id).toBe('user-1');
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('throws 401 for an unknown user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.findById('missing')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
