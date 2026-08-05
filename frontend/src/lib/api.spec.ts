import { api, ApiError } from './api';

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
