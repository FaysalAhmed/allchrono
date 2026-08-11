import {
  api,
  ApiError,
  storeToken,
  setAuthToken,
  setAuthUser,
  getAuthToken,
  getAuthUser,
  clearStoredToken,
  onAuthChange,
  newIdempotencyKey,
  getStoredIdempotencyKey,
  storeIdempotencyKey,
} from './api';

describe('api client', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  function mockFetch(response: {
    ok: boolean;
    status: number;
    json: unknown;
  }) {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: response.ok,
      status: response.status,
      json: async () => response.json,
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  it('lists watches with query params and no caching', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 200,
      json: { data: [], meta: { page: 1, limit: 12, total: 0 } },
    });

    await api.listWatches({ page: 2, limit: 12, status: 'AVAILABLE' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/watches\?page=2&limit=12&status=AVAILABLE$/),
      expect.objectContaining({ cache: 'no-store' }),
    );
  });

  it('fetches a single watch by id', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 200,
      json: { id: 'watch-1' },
    });

    await api.getWatch('watch-1');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/watches\/watch-1$/),
      expect.anything(),
    );
  });

  it('unwraps the { data } envelope returned by the trades list endpoint', async () => {
    const trade = {
      id: 'trade-1',
      state: 'DRAFT',
      grossPrice: 10000,
      commission: 700,
      netPayout: 9300,
    };
    const fetchMock = mockFetch({
      ok: true,
      status: 200,
      json: { data: [trade] },
    });

    const result = await api.listTrades('token');

    expect(result).toEqual([trade]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/trades$/),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer token' }),
      }),
    );
  });

  it('fetches a passport by serial', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 200,
      json: { serial: 'SN-1', verified: true, entries: [] },
    });

    const result = await api.getPassportBySerial('SN-1');

    expect(result.verified).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/passport\/by-serial\/SN-1$/),
      expect.anything(),
    );
  });

  it('throws ApiError with the server message on failure', async () => {
    mockFetch({ ok: false, status: 409, json: { message: 'Conflict' } });

    const promise = api.getWatch('watch-1');

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({
      status: 409,
      message: 'Conflict',
    });
  });

  it('falls back to a generic message when the error body is not JSON', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error('not json');
      },
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(api.getWatch('watch-1')).rejects.toMatchObject({
      status: 500,
      message: 'Request failed with status 500',
    });
  });
});

describe('api client auth', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    clearStoredToken();
    jest.restoreAllMocks();
  });

  function mockFetch(response: {
    ok: boolean;
    status: number;
    json: unknown;
  }) {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: response.ok,
      status: response.status,
      json: async () => response.json,
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  it('logs in and returns the issued token', async () => {
    mockFetch({
      ok: true,
      status: 201,
      json: {
        token: 'jwt-token',
        user: { id: 'buyer-1', email: 'buyer@allchrono.dev' },
      },
    });

    const result = await api.login('buyer@allchrono.dev', 'password123');

    expect(result.token).toBe('jwt-token');
  });

  it('clears stored token and user on clearStoredToken and triggers onAuthChange', () => {
    const callback = jest.fn();
    const unsubscribe = onAuthChange(callback);

    setAuthToken('token-123');
    setAuthUser({
      id: 'u1',
      email: 'seller@allchrono.dev',
      firstName: 'Amara',
      lastName: 'Okafor',
      roles: ['SELLER'],
      kycStatus: 'VERIFIED',
    });

    expect(getAuthToken()).toBe('token-123');
    expect(getAuthUser()?.email).toBe('seller@allchrono.dev');
    expect(callback).toHaveBeenCalledTimes(2);

    clearStoredToken();

    expect(getAuthToken()).toBeNull();
    expect(getAuthUser()).toBeNull();

    unsubscribe();
  });

  it('sends an Authorization header when a token is stored', async () => {
    storeToken('jwt-token');
    const fetchMock = mockFetch({
      ok: true,
      status: 200,
      json: { id: 'trade-1', state: 'AUTH_PASSED' },
    });

    await api.getTrade('trade-1');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/trades\/trade-1$/),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer jwt-token',
        }),
      }),
    );
  });

  it('creates a trade with the watch id', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 201,
      json: { id: 'trade-1', state: 'DRAFT' },
    });

    await api.createTrade('watch-1');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/trades$/),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ watchId: 'watch-1' }),
      }),
    );
  });

  it('funds escrow with the Idempotency-Key header', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 201,
      json: { id: 'trade-1', state: 'ESCROW_FUNDED' },
    });

    await api.fundEscrow('trade-1', 12500, 'idem-key-1');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/trades\/trade-1\/fund-escrow$/),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Idempotency-Key': 'idem-key-1',
        }),
        body: JSON.stringify({ amount: 12500 }),
      }),
    );
  });

  it('releases a trade', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 200,
      json: { id: 'trade-1', state: 'RELEASED' },
    });

    const result = await api.release('trade-1');

    expect(result.state).toBe('RELEASED');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/trades\/trade-1\/release$/),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('raises a dispute with a reason', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 200,
      json: { id: 'trade-1', state: 'DISPUTED' },
    });

    await api.dispute('trade-1', 'not as described');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/trades\/trade-1\/dispute$/),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ reason: 'not as described' }),
      }),
    );
  });

  it('refunds escrow before shipment', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 200,
      json: { id: 'trade-1', state: 'REFUNDED_PRE_SHIP' },
    });

    const result = await api.refundPreShip('trade-1');

    expect(result.state).toBe('REFUNDED_PRE_SHIP');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/trades\/trade-1\/refund-pre-ship$/),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('marks a trade as delivered (admin)', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 200,
      json: { id: 'trade-1', state: 'DELIVERED' },
    });

    const result = await api.markDelivered('trade-1');

    expect(result.state).toBe('DELIVERED');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/trades\/trade-1\/mark-delivered$/),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('refunds escrow after delivery (admin)', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 200,
      json: { id: 'trade-1', state: 'REFUNDED_POST_DELIVERY' },
    });

    const result = await api.refundPostDelivery('trade-1');

    expect(result.state).toBe('REFUNDED_POST_DELIVERY');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/trades\/trade-1\/refund-post-delivery$/),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('records an authentication verdict', async () => {
    const fetchMock = mockFetch({
      ok: true,
      status: 200,
      json: { id: 'trade-1', state: 'AUTH_PASSED' },
    });

    await api.recordAuthVerdict('trade-1', 'PASS', 'movement authentic');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/trades\/trade-1\/authentication-verdict$/),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ verdict: 'PASS', notes: 'movement authentic' }),
      }),
    );
  });
});

describe('idempotency key helpers', () => {
  afterEach(() => {
    clearStoredToken();
    jest.restoreAllMocks();
  });

  it('generates a fresh key when none is stored', () => {
    const key = newIdempotencyKey();
    expect(key.length).toBeGreaterThan(0);
  });

  it('persists a key per trade for retries', () => {
    storeIdempotencyKey('trade-1', 'key-a');
    expect(getStoredIdempotencyKey('trade-1')).toBe('key-a');
    expect(getStoredIdempotencyKey('trade-2')).toBeNull();
  });
});
