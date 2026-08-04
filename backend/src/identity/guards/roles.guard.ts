import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthenticatedUser } from '../types/auth-user';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    const userRoles = this.extractRoles(user);

    if (!userRoles.some((role) => requiredRoles.includes(role))) {
      throw new ForbiddenException('Insufficient role');
    }

    return true;
  }

  private extractRoles(user: AuthenticatedUser): string[] {
    if (Array.isArray(user.roles)) {
      return user.roles;
    }
    if (typeof user.role === 'string') {
      return [user.role];
    }
    return [];
  }
}
