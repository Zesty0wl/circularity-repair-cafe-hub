import { writable } from 'svelte/store';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  /** "desk" runs the welcome desk and does not repair. */
  role: 'super_admin' | 'admin' | 'repairer' | 'desk';
  /** Can run the welcome desk: admins, the desk, and repairers it is turned on for. */
  deskAccess?: boolean;
  avatarUrl: string | null;
}

export interface AuthState {
  accessToken: string;
  user: AuthUser;
}

export const auth = writable<AuthState | null>(null);

export function isAdmin(state: AuthState | null): boolean {
  return state?.user.role === 'admin' || state?.user.role === 'super_admin';
}
