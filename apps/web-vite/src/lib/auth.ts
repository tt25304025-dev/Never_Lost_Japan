const API_BASE = import.meta.env.VITE_API_URL ?? "";

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  role: string;
  status?: string;
};

export type AuthResponse = {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
};

const ACCESS_KEY = "nl_access";
const REFRESH_KEY = "nl_refresh";
const USER_KEY = "nl_user";
const SYNTHETIC_KEY = "nl_synthetic_user";

const SYNTHETIC_USERS = {
  admin: {
    sub: "00000000-0000-4000-8000-000000000001",
    email: "admin@neverlost.local",
    fullName: "Platform Admin",
    role: "admin",
  },
  student: {
    sub: "00000000-0000-4000-8000-000000000002",
    email: "student@neverlost.local",
    fullName: "Synthetic Student",
    role: "student",
  },
} as const;

export type SyntheticUserKind = keyof typeof SYNTHETIC_USERS;

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY);
}

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? (JSON.parse(raw) as AuthUser) : null;
}

export function getSyntheticUserHeader(): string | null {
  return localStorage.getItem(SYNTHETIC_KEY);
}

export function setSyntheticUser(kind: SyntheticUserKind) {
  localStorage.setItem(SYNTHETIC_KEY, JSON.stringify(SYNTHETIC_USERS[kind]));
  saveAuth({
    accessToken: "",
    refreshToken: "",
    user: {
      id: SYNTHETIC_USERS[kind].sub,
      email: SYNTHETIC_USERS[kind].email,
      fullName: SYNTHETIC_USERS[kind].fullName,
      role: SYNTHETIC_USERS[kind].role,
    },
  });
}

export function clearSyntheticUser() {
  localStorage.removeItem(SYNTHETIC_KEY);
}

export function saveAuth(res: AuthResponse) {
  if (res.accessToken) localStorage.setItem(ACCESS_KEY, res.accessToken);
  if (res.refreshToken) localStorage.setItem(REFRESH_KEY, res.refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(res.user));
}

export function clearAuth() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
  clearSyntheticUser();
}

export async function refreshAccessToken(): Promise<string | null> {
  const refresh = getRefreshToken();
  if (!refresh) return null;
  const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: refresh }),
  });
  if (!res.ok) {
    clearAuth();
    return null;
  }
  const data = (await res.json()) as AuthResponse;
  saveAuth(data);
  return data.accessToken;
}

export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  let token = getAccessToken();
  const headers = new Headers(init.headers);
  const synthetic = getSyntheticUserHeader();
  if (synthetic) headers.set("X-Test-User", synthetic);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  let res = await fetch(`${API_BASE}${path}`, { ...init, headers, cache: "no-store" });
  if (res.status === 401 && getRefreshToken()) {
    token = await refreshAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
      res = await fetch(`${API_BASE}${path}`, { ...init, headers, cache: "no-store" });
    }
  }
  return res;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const res = await authFetch("/api/v1/me");
  if (!res.ok) return null;
  const data = (await res.json()) as { user: AuthUser };
  saveAuth({
    accessToken: getAccessToken() ?? "",
    refreshToken: getRefreshToken() ?? "",
    user: data.user,
  });
  return data.user;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseClient = any;

let supabasePromise: Promise<SupabaseClient | null> | null = null;

async function getSupabase(): Promise<SupabaseClient | null> {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!supabasePromise) {
    supabasePromise = import("@supabase/supabase-js").then(({ createClient }) =>
      createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true },
      }),
    );
  }
  return supabasePromise;
}

/** Google OAuth via Supabase when VITE_SUPABASE_* is configured. */
export async function signInWithGoogle(): Promise<void> {
  const supabase = await getSupabase();
  if (!supabase) {
    throw new Error("Google sign-in is not configured (set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).");
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}/login` },
  });
  if (error) throw new Error(error.message);
}