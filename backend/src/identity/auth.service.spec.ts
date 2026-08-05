import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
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
