import { Request } from 'express';
import { KycStatus } from '../role.enum';

export interface AuthenticatedUser {
  sub?: string;
  id?: string;
  email?: string;
  roles?: string[];
  role?: string;
  kycStatus?: KycStatus;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
