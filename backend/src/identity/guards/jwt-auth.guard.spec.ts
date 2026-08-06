import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  const jwtService = { verify: jest.fn() };
  const reflector = { getAllAndOverride: jest.fn() };

  const buildContext = (authorization?: string): ExecutionContext => {
    const request = { headers: { authorization } };
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.getAllAndOverride.mockReturnValue(false);
    guard = new JwtAuthGuard(
      jwtService as unknown as JwtService,
      reflector as unknown as Reflector,
    );
  });

  it('skips verification for public routes', () => {
    reflector.getAllAndOverride.mockReturnValue(true);

    const context = buildContext(undefined);

    expect(guard.canActivate(context)).toBe(true);
    expect(jwtService.verify).not.toHaveBeenCalled();
  });

  it('attaches the authenticated user when the token is valid', () => {
    jwtService.verify.mockReturnValue({
      sub: 'user-1',
      email: 'seller@allchrono.dev',
      roles: ['SELLER', 'BUYER'],
    });

    const context = buildContext('Bearer valid-token');
    guard.canActivate(context);

    expect(jwtService.verify).toHaveBeenCalledWith('valid-token');
    expect(context.switchToHttp().getRequest().user).toEqual({
      sub: 'user-1',
      email: 'seller@allchrono.dev',
      roles: ['SELLER', 'BUYER'],
      kycStatus: undefined,
    });
  });

  it('throws 401 when no bearer token is present', () => {
    expect(() => guard.canActivate(buildContext(undefined))).toThrow(
      UnauthorizedException,
    );
    expect(() => guard.canActivate(buildContext('Basic dXNlcjpwYXNz'))).toThrow(
      UnauthorizedException,
    );
  });

  it('throws 401 when the token is invalid or expired', () => {
    jwtService.verify.mockImplementation(() => {
      throw new Error('jwt expired');
    });

    expect(() => guard.canActivate(buildContext('Bearer bad-token'))).toThrow(
      UnauthorizedException,
    );
  });

  it('drops roles that are not recognized', () => {
    jwtService.verify.mockReturnValue({
      sub: 'user-1',
      roles: ['SELLER', 'SUPER_ADMIN'],
    });

    const context = buildContext('Bearer valid-token');
    guard.canActivate(context);

    expect(context.switchToHttp().getRequest().user.roles).toEqual(['SELLER']);
  });
});
