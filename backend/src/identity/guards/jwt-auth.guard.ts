import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { KycStatus, Role, ROLES } from '../role.enum';
import { AuthenticatedUser } from '../types/auth-user';

export interface JwtPayload {
  sub: string;
  email?: string;
  roles?: string[];
  kycStatus?: KycStatus;
}

@Injectable()
export class JwtAuthGuard {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request.headers.authorization);

    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    request.user = this.toAuthenticatedUser(payload);
    return true;
  }

  private extractToken(authorization?: string): string | undefined {
    if (!authorization) {
      return undefined;
    }
    const [scheme, token] = authorization.split(' ');
    return scheme === 'Bearer' && token ? token : undefined;
  }

  private toAuthenticatedUser(payload: JwtPayload): AuthenticatedUser {
    return {
      sub: payload.sub,
      email: payload.email,
      roles: this.normalizeRoles(payload.roles),
      kycStatus: payload.kycStatus,
    };
  }

  private normalizeRoles(roles?: string[]): string[] {
    if (!Array.isArray(roles)) {
      return [];
    }
    return roles.filter((role) => ROLES.includes(role as Role));
  }
}
