export type WatchStatus = 'AVAILABLE' | 'IN_TRADE' | 'SOLD';

export type TradeState =
  | 'DRAFT'
  | 'PENDING_AUTH'
  | 'AUTH_PASSED'
  | 'AUTH_FAILED'
  | 'ESCROW_FUNDED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'RELEASED'
  | 'DISPUTED'
  | 'REFUNDED_PRE_SHIP'
  | 'REFUNDED_POST_DELIVERY'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'LOST_IN_TRANSIT';

export interface Watch {
  id: string;
  slug?: string;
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

export interface CreateWatchDto {
  referenceNumber: string;
  brand: string;
  model: string;
  askingPrice: number;
  condition: string;
  photos: string[];
  serialNumber: string;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  kycStatus: string;
  createdAt?: string;
}

export type UserProfile = AuthUser;

export interface AuthLoginResponse {
  token: string;
  user: AuthUser;
}

export type AuthResponse = AuthLoginResponse;

export interface AuthReport {
  verdict: string;
  notes: string | null;
  createdAt: string;
}

export interface TradeWatch {
  id: string;
  referenceNumber: string;
  brand: string;
  model: string;
  serialNumber: string;
  condition?: string;
  photos: string[];
  passportId?: string;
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
  projection?: 'SELLER' | 'BUYER' | 'ADMIN';
  commission?: number;
  netPayout?: number;
  shipmentSlaDeadline?: string | null;
  authVerdict?: string | null;
  authNotes?: string | null;
  buyerFundedAmount?: number | null;
  disputeDeadline?: string | null;
}

export type SellerTradeProjection = Trade;

export interface DealerListItem {
  id: string;
  firstName: string;
  lastName: string;
  location: string | null;
  bio: string | null;
  kycStatus: string;
  createdAt: string;
  watchCount: number;
}

export interface DealerListResponse {
  data: DealerListItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface DealerListParams {
  page?: number;
  limit?: number;
  location?: string;
  kycStatus?: string;
}

export interface DealerDetailWatch {
  id: string;
  slug: string;
  referenceNumber: string;
  brand: string;
  model: string;
  askingPrice: number;
  condition: string;
  photos: string[];
  serialNumber: string;
  createdAt: string;
  updatedAt: string;
  seller: { id: string; firstName: string; lastName: string };
  passport: { id: string; serialNumber: string } | null;
  status: WatchStatus;
  available: boolean;
}

export interface DealerDetail extends DealerListItem {
  watches: DealerDetailWatch[];
  stats: {
    totalTrades: number;
    shippedTrades: number;
    slaComplianceRate: number | null;
  };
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

// Server-side fetches (RSC) use API_URL, which compose sets to the backend
// container hostname (http://backend:3001). Client-side fetches use the
// NEXT_PUBLIC_API_URL value baked into the bundle at build time
// (http://localhost:3001 via the host-published port).
const API_URL =
  typeof window === 'undefined'
    ? process.env.API_URL ??
      process.env.NEXT_PUBLIC_API_URL ??
      'http://localhost:3001'
    : process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

const TOKEN_KEY = 'allchrono.token';

let authToken: string | null = null;
let authUser: AuthUser | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
  if (typeof window !== 'undefined') {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
    window.dispatchEvent(new Event('auth-change'));
  }
}

export function getAuthToken(): string | null {
  if (authToken) return authToken;
  if (typeof window !== 'undefined') {
    return window.localStorage.getItem(TOKEN_KEY);
  }
  return null;
}

export function setAuthUser(user: AuthUser | null) {
  authUser = user;
  if (typeof window !== 'undefined') {
    if (user) {
      localStorage.setItem('allchrono_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('allchrono_user');
    }
    window.dispatchEvent(new Event('auth-change'));
  }
}

export function getAuthUser(): AuthUser | null {
  if (authUser) return authUser;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('allchrono_user');
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function storeToken(token: string): void {
  setAuthToken(token);
}

export function getStoredToken(): string | null {
  return getAuthToken();
}

export function clearStoredToken(): void {
  setAuthToken(null);
  setAuthUser(null);
}

export function onAuthChange(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener('auth-change', handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener('auth-change', handler);
    window.removeEventListener('storage', handler);
  };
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

async function request<T>(
  path: string,
  init?: RequestInit & { token?: string },
): Promise<T> {
  const token = init?.token ?? getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body.message === 'string') {
        message = body.message;
      } else if (Array.isArray(body.message)) {
        message = body.message.join(', ');
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export const api = {
  login(email: string, password: string): Promise<AuthLoginResponse> {
    return request<AuthLoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  me(token?: string): Promise<UserProfile> {
    return request<UserProfile>('/auth/me', { token });
  },

  getMe(): Promise<UserProfile> {
    return api.me();
  },

  listWatches(params: WatchListParams = {}): Promise<WatchListResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.status) query.set('status', params.status);

    const queryString = query.toString();
    return request<WatchListResponse>(
      `/watches${queryString ? `?${queryString}` : ''}`,
    );
  },

  getWatchBrands(): Promise<string[]> {
    return request<string[]>('/watches/brands');
  },

  getWatch(id: string): Promise<Watch> {
    return request<Watch>(`/watches/${encodeURIComponent(id)}`);
  },

  createWatch(dto: CreateWatchDto, token?: string): Promise<Watch> {
    return request<Watch>('/watches', {
      method: 'POST',
      body: JSON.stringify(dto),
      token,
    });
  },

  listTrades(token?: string): Promise<SellerTradeProjection[]> {
    return request<SellerTradeProjection[] | { data: SellerTradeProjection[] }>(
      '/trades',
      { token },
    ).then((res) => (Array.isArray(res) ? res : res?.data ?? []));
  },

  getTrade(id: string, token?: string): Promise<Trade> {
    return request<Trade>(`/trades/${encodeURIComponent(id)}`, { token });
  },

  createTrade(watchId: string): Promise<Trade> {
    return request<Trade>('/trades', {
      method: 'POST',
      body: JSON.stringify({ watchId }),
    });
  },

  submitForAuth(tradeId: string, token?: string): Promise<Trade> {
    return request<Trade>(
      `/trades/${encodeURIComponent(tradeId)}/submit-for-auth`,
      {
        method: 'POST',
        token,
      },
    );
  },

  markShipped(
    tradeId: string,
    trackingNumber: string,
    token?: string,
  ): Promise<Trade> {
    return request<Trade>(
      `/trades/${encodeURIComponent(tradeId)}/mark-shipped`,
      {
        method: 'POST',
        body: JSON.stringify({ trackingNumber }),
        token,
      },
    );
  },

  fundEscrow(
    tradeId: string,
    amount: number,
    idempotencyKey: string,
  ): Promise<Trade> {
    return request<Trade>(
      `/trades/${encodeURIComponent(tradeId)}/fund-escrow`,
      {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({ amount }),
      },
    );
  },

  release(tradeId: string): Promise<Trade> {
    return request<Trade>(
      `/trades/${encodeURIComponent(tradeId)}/release`,
      { method: 'POST' },
    );
  },

  refundPreShip(tradeId: string): Promise<Trade> {
    return request<Trade>(
      `/trades/${encodeURIComponent(tradeId)}/refund-pre-ship`,
      { method: 'POST' },
    );
  },

  markDelivered(tradeId: string): Promise<Trade> {
    return request<Trade>(
      `/trades/${encodeURIComponent(tradeId)}/mark-delivered`,
      { method: 'POST' },
    );
  },

  refundPostDelivery(tradeId: string): Promise<Trade> {
    return request<Trade>(
      `/trades/${encodeURIComponent(tradeId)}/refund-post-delivery`,
      { method: 'POST' },
    );
  },

  dispute(tradeId: string, reason: string): Promise<Trade> {
    return request<Trade>(
      `/trades/${encodeURIComponent(tradeId)}/dispute`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
    );
  },

  recordAuthVerdict(
    tradeId: string,
    verdictOrPayload:
      | 'PASS'
      | 'FAIL'
      | 'INCONCLUSIVE'
      | {
          verdict: 'PASS' | 'FAIL';
          notes?: string;
          photoHashes?: string[];
        },
    notesOrToken?: string,
  ): Promise<Trade> {
    const payload =
      typeof verdictOrPayload === 'string'
        ? { verdict: verdictOrPayload, notes: notesOrToken }
        : verdictOrPayload;
    const token = typeof verdictOrPayload === 'string' ? undefined : notesOrToken;
    return request<Trade>(
      `/trades/${encodeURIComponent(tradeId)}/authentication-verdict`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        token,
      },
    );
  },

  getPassportBySerial(serial: string): Promise<PassportResponse> {
    return request<PassportResponse>(
      `/passport/by-serial/${encodeURIComponent(serial)}`,
    );
  },

  listDealers(params: DealerListParams = {}): Promise<DealerListResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.location) query.set('location', params.location);
    if (params.kycStatus) query.set('kycStatus', params.kycStatus);

    const queryString = query.toString();
    return request<DealerListResponse>(
      `/dealers${queryString ? `?${queryString}` : ''}`,
    );
  },

  getDealer(id: string): Promise<DealerDetail> {
    return request<DealerDetail>(`/dealers/${encodeURIComponent(id)}`);
  },
};
