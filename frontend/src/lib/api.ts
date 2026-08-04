export type WatchStatus = 'AVAILABLE' | 'IN_TRADE' | 'SOLD';

export interface Watch {
  id: string;
  referenceNumber: string;
  brand: string;
  model: string;
  askingPrice: number;
  condition: string;
  photos: string[];
  serialNumber: string;
  createdAt: string;
  updatedAt: string;
  seller: {
    id: string;
    firstName: string;
    lastName: string;
  };
  passport: {
    id: string;
    serialNumber: string;
  } | null;
  status: WatchStatus;
  available: boolean;
}

export interface WatchListResponse {
  data: Watch[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface LedgerEntry {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  prevHash: string;
  thisHash: string;
  signer: string;
  createdAt: string;
}

export interface PassportResponse {
  serial: string;
  verified: boolean;
  entries: LedgerEntry[];
}

export interface WatchListParams {
  page?: number;
  limit?: number;
  status?: WatchStatus;
}

export type TradeState =
  | 'DRAFT'
  | 'PENDING_AUTH'
  | 'AUTH_PASSED'
  | 'ESCROW_FUNDED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'RELEASED'
  | 'AUTH_FAILED'
  | 'REFUNDED_PRE_SHIP'
  | 'REFUNDED_POST_DELIVERY'
  | 'DISPUTED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'LOST_IN_TRANSIT';

export interface TradeWatch {
  id: string;
  referenceNumber: string;
  brand: string;
  model: string;
  serialNumber: string;
  condition: string;
  photos: string[];
}

export interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  kycStatus: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface AuthReport {
  verdict: string;
  notes: string | null;
  createdAt: string;
}

export interface Trade {
  id: string;
  state: TradeState;
  watch: TradeWatch;
  seller: { id: string; firstName: string; lastName: string };
  buyer: { id: string; firstName: string; lastName: string };
  grossPrice: number;
  trackingNumber: string | null;
  disputeReason: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  releasedAt: string | null;
  createdAt: string;
  updatedAt: string;
  authReport: AuthReport | null;
  projection?: 'SELLER' | 'BUYER';
  buyerFundedAmount?: number | null;
  disputeDeadline?: string | null;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

const TOKEN_KEY = 'allchrono.token';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.localStorage.getItem(TOKEN_KEY);
}

export function storeToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

const IDEMPOTENCY_KEY_PREFIX = 'allchrono.idempotency.';

export function getStoredIdempotencyKey(tradeId: string): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.localStorage.getItem(`${IDEMPOTENCY_KEY_PREFIX}${tradeId}`);
}

export function storeIdempotencyKey(tradeId: string, key: string): void {
  window.localStorage.setItem(`${IDEMPOTENCY_KEY_PREFIX}${tradeId}`, key);
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `key-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body.message === 'string') {
        message = body.message;
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export const api = {
  listWatches(params: WatchListParams = {}): Promise<WatchListResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.status) query.set('status', params.status);

    const queryString = query.toString();
    return request<WatchListResponse>(`/watches${queryString ? `?${queryString}` : ''}`);
  },

  getWatch(id: string): Promise<Watch> {
    return request<Watch>(`/watches/${encodeURIComponent(id)}`);
  },

  getPassportBySerial(serial: string): Promise<PassportResponse> {
    return request<PassportResponse>(
      `/passport/by-serial/${encodeURIComponent(serial)}`,
    );
  },

  login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  getMe(): Promise<UserProfile> {
    return request<UserProfile>('/auth/me');
  },

  createTrade(watchId: string): Promise<Trade> {
    return request<Trade>('/trades', {
      method: 'POST',
      body: JSON.stringify({ watchId }),
    });
  },

  getTrade(tradeId: string): Promise<Trade> {
    return request<Trade>(`/trades/${encodeURIComponent(tradeId)}`);
  },

  fundEscrow(
    tradeId: string,
    amount: number,
    idempotencyKey: string,
  ): Promise<Trade> {
    return request<Trade>(`/trades/${encodeURIComponent(tradeId)}/fund-escrow`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ amount }),
    });
  },

  release(tradeId: string): Promise<Trade> {
    return request<Trade>(`/trades/${encodeURIComponent(tradeId)}/release`, {
      method: 'POST',
    });
  },

  dispute(tradeId: string, reason: string): Promise<Trade> {
    return request<Trade>(`/trades/${encodeURIComponent(tradeId)}/dispute`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
};
