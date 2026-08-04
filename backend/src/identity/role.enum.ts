export enum Role {
  BUYER = 'BUYER',
  SELLER = 'SELLER',
  AUTHENTICATOR = 'AUTHENTICATOR',
  ADMIN = 'ADMIN',
}

export const ROLES = Object.values(Role);

export enum KycStatus {
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}
