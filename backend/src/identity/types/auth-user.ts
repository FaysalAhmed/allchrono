import { Request } from 'express';
import { KycStatus } from '../role.enum';

export interface AuthenticatedUser {
  sub?: string;
  email?: string;
  roles?: string[];
  kycStatus?: KycStatus;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
