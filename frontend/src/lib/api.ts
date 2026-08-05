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
}

export interface AuthLoginResponse {
  token: string;
  user: AuthUser;
}

export interface AuthReport {
  verdict: string | null;
  notes: string | null;
  createdAt: string;
}

export interface SellerTradeProjection {
  id: string;
  state: TradeState;
  projection: 'SELLER' | 'BUYER' | null;
  grossPrice: number;
  commission: number;
  netPayout: number;
  trackingNumber: string | null;
  shipmentSlaDeadline: string | null;
  authReport: AuthReport | null;
  createdAt: string;
  updatedAt: string;
  watch: {
    id: string;
    brand: string;
    model: string;
    referenceNumber: string;
    serialNumber: string;
    photos: string[];
    passportId?: string;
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

const API_URL =
  typeof window === 'undefined'
    ? (process.env.API_URL ?? 'http://localhost:3001')
    : (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001');

let authToken: string | null = null;
let authUser: AuthUser | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
  if (typeof window !== 'undefined') {
    if (token) {
      localStorage.setItem('allchrono_token', token);
    } else {
      localStorage.removeItem('allchrono_token');
    }
  }
}

export function getAuthToken(): string | null {
  if (authToken) return authToken;
  if (typeof window !== 'undefined') {
    return localStorage.getItem('allchrono_token');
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
    return request<{ data: SellerTradeProjection[] }>('/trades', { token }).then(
      (res) => res.data,
    );
  },

  getTrade(id: string, token?: string): Promise<SellerTradeProjection> {
    return request<SellerTradeProjection>(`/trades/${encodeURIComponent(id)}`, {
      token,
    });
  },

  me(token?: string): Promise<AuthUser> {
    return request<AuthUser>('/auth/me', { token });
  },

  submitForAuth(tradeId: string, token?: string): Promise<SellerTradeProjection> {
    return request<SellerTradeProjection>(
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
  ): Promise<SellerTradeProjection> {
    return request<SellerTradeProjection>(
      `/trades/${encodeURIComponent(tradeId)}/mark-shipped`,
      {
        method: 'POST',
        body: JSON.stringify({ trackingNumber }),
        token,
      },
    );
  },

  getPassportBySerial(serial: string): Promise<PassportResponse> {
    return request<PassportResponse>(
      `/passport/by-serial/${encodeURIComponent(serial)}`,
    );
  },
};
