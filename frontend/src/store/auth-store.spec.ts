import { AUTH_STORAGE_KEY, resetAuthStore, useAuthStore } from './auth-store';
import type { AuthUser } from '@/lib/api';

const USER: AuthUser = {
  id: 'buyer-1',
  email: 'buyer@allchrono.dev',
  firstName: 'Buyer',
  lastName: 'One',
  roles: ['BUYER'],
  kycStatus: 'PENDING',
};

describe('auth store', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useAuthStore.setState({ token: null, user: null });
  });

  it('holds token and user via setAuth', () => {
    useAuthStore.getState().setAuth('jwt-token', USER);

    const state = useAuthStore.getState();
    expect(state.token).toBe('jwt-token');
    expect(state.user).toEqual(USER);
  });

  it('updates the user without touching the token', () => {
    useAuthStore.getState().setAuth('jwt-token', USER);
    useAuthStore
      .getState()
      .setUser({ ...USER, kycStatus: 'VERIFIED' });

    expect(useAuthStore.getState().token).toBe('jwt-token');
    expect(useAuthStore.getState().user?.kycStatus).toBe('VERIFIED');
  });

  it('clears the session', () => {
    useAuthStore.getState().setAuth('jwt-token', USER);
    useAuthStore.getState().clear();

    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('persists the session to localStorage', () => {
    useAuthStore.getState().setAuth('jwt-token', USER);

    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw as string)).toMatchObject({
      state: { token: 'jwt-token', user: USER },
    });
  });

  it('resetAuthStore clears memory and persisted storage', () => {
    useAuthStore.getState().setAuth('jwt-token', USER);

    resetAuthStore();

    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });
});
