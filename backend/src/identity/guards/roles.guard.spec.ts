import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  const reflector = { getAllAndOverride: jest.fn() };

  const buildContext = (user?: unknown): ExecutionContext => {
    const request = { user };
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  it('allows the request when no roles are required', () => {
    reflector.getAllAndOverride.mockReturnValue([]);

    expect(guard.canActivate(buildContext(undefined))).toBe(true);
  });

  it('throws 401 when authentication is missing', () => {
    reflector.getAllAndOverride.mockReturnValue(['SELLER']);

    expect(() => guard.canActivate(buildContext(undefined))).toThrow(
      UnauthorizedException,
    );
  });

  it('allows a user holding one of the required roles', () => {
    reflector.getAllAndOverride.mockReturnValue(['SELLER', 'ADMIN']);
    const context = buildContext({ sub: 'user-1', roles: ['BUYER', 'SELLER'] });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('throws 403 when the user lacks the required role', () => {
    reflector.getAllAndOverride.mockReturnValue(['AUTHENTICATOR']);
    const context = buildContext({ sub: 'user-1', roles: ['BUYER'] });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
