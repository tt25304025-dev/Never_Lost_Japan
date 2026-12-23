
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { fetchCurrentUser } from "./api";
import { observeSignOut, type AuthUser } from "./auth";

type SessionState = { user?: AuthUser | null; error?: Error };
const Session = createContext<SessionState & { refresh: () => Promise<AuthUser | null> }>({ refresh: async () => null });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({});
  const controller = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    controller.current?.abort();
    const attempt = new AbortController();
    controller.current = attempt;
    try {
      const user = await fetchCurrentUser(attempt.signal);
      if (!attempt.signal.aborted) setState({ user });
      return user;
    } catch (error) {
      if (!attempt.signal.aborted) setState({ error: error as Error });
      throw error;
    }
  }, []);

  useEffect(() => {
    const clear = () => setState({ user: null });
    const restore = () => { void refresh().catch(() => {}); };
    restore();
    const stop = observeSignOut(clear);
    window.addEventListener("nl-signed-out", clear);
    window.addEventListener("focus", restore);
    return () => {
      controller.current?.abort();
      void stop.then((dispose) => dispose());
      window.removeEventListener("nl-signed-out", clear);
      window.removeEventListener("focus", restore);
    };
  }, [refresh]);
  return <Session.Provider value={{ ...state, refresh }}>{children}</Session.Provider>;
}

export function useSession() { return useContext(Session); }
