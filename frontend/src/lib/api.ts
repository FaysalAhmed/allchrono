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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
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
};
