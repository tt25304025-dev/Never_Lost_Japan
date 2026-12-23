
import type { SupabaseClient } from "@supabase/supabase-js";

const apiBase = import.meta.env.VITE_API_URL || window.location.origin;
const googleUrl = import.meta.env.VITE_SUPABASE_URL;
const publicKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const hasGoogleAuth = Boolean(googleUrl && publicKey);
export const localSignIn = import.meta.env.MODE === "local-test" && !hasGoogleAuth
  && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  role: "admin" | "student";
  status: "administrator" | "approved" | "pending_eligibility" | "authenticated" | "banned";
};

const localKey = "nl_local_test";
export type SyntheticUserKind = "admin" | "student" | "pending" | "banned";

export function setSyntheticUser(kind: SyntheticUserKind) {
  if (!localSignIn) return;
  const index = { admin: 1, student: 2, pending: 3, banned: 4 }[kind];
  sessionStorage.setItem(localKey, JSON.stringify({
    sub: "00000000-0000-4000-8000-00000000000" + index,
    email: kind + "@neverlost.local",
  }));
}

let client: Promise<SupabaseClient> | undefined;
function getSupabase() {
  if (!googleUrl || !publicKey) return undefined;
  return client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(googleUrl, publicKey, {
      auth: { persistSession: true, autoRefreshToken: true, flowType: "pkce" },
    }),
  );
}

export function apiUrl(path: string) {
  return new URL(path, apiBase);
}

export async function request(path: string, init: RequestInit = {}, authenticated: boolean | "optional" = false) {
  const url = apiUrl(path);
  if (url.origin !== apiUrl("/").origin || !url.pathname.startsWith("/api/")) {
    throw new Error("Invalid API address.");
  }
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const attachAuth = authenticated === true || authenticated === "optional";
  const supabase = attachAuth ? await getSupabase() : undefined;
  const session = (await supabase?.auth.getSession())?.data.session;
  if (attachAuth && localSignIn) {
    const synthetic = sessionStorage.getItem(localKey);
    if (synthetic) headers.set("X-Test-User", synthetic);
  }
  if (session) headers.set("Authorization", "Bearer " + session.access_token);
  const send = () => fetch(url, {
    ...init,
    headers,
    cache: "no-store",
    redirect: authenticated === true ? "error" : "follow",
  });
  let response = await send();
  if (response.status === 401 && supabase && session && !init.signal?.aborted) {
    const { data } = await supabase.auth.refreshSession();
    if (data.session) {
      headers.set("Authorization", "Bearer " + data.session.access_token);
      response = await send();
    }
  }
  if (response.status === 401 && attachAuth) {
    window.dispatchEvent(new Event("nl-signed-out"));
    if (authenticated === "optional" && !init.signal?.aborted) {
      headers.delete("Authorization");
      headers.delete("X-Test-User");
      response = await send();
    }
  }
  return response;
}

export async function observeSignOut(onSignOut: () => void) {
  const supabase = await getSupabase();
  const subscription = supabase?.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") onSignOut();
  }).data.subscription;
  return () => subscription?.unsubscribe();
}

export async function signOut() {
  if (localSignIn) sessionStorage.removeItem(localKey);
  const supabase = await getSupabase();
  const result = await supabase?.auth.signOut({ scope: "local" });
  if (result?.error) throw result.error;
  window.dispatchEvent(new Event("nl-signed-out"));
}

export function safeReturn(value: string | null) {
  return value?.startsWith("/") && !value.startsWith("//") && !value.includes("\\") && !/[\u0000-\u0020]/.test(value)
    ? value : "/account";
}

export async function signInWithGoogle(next: string) {
  const supabase = await getSupabase();
  if (!supabase) throw new Error("Google sign-in is currently unavailable.");
  const redirect = new URL("/login", window.location.origin);
  if (next !== "/account") sessionStorage.setItem("nl_oauth_return", next);
  else sessionStorage.removeItem("nl_oauth_return");
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google", options: { redirectTo: redirect.href },
  });
  if (error) throw error;
}

export function oauthReturn() {
  const next = safeReturn(sessionStorage.getItem("nl_oauth_return"));
  sessionStorage.removeItem("nl_oauth_return");
  return next;
}
