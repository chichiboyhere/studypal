import type { Session } from "@supabase/supabase-js";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { AppState, Platform } from "react-native";
import { authConfigured, supabase } from "../lib/supabase";
import {
  activateLearningIdentity,
  captureLearningScope,
  type LearningScope,
} from "../utils/storage";

type AuthState = {
  session: Session | null;
  learningScope: LearningScope;
  loading: boolean;
  configured: boolean;
  initializationError: boolean;
};
const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [learningScope, setLearningScope] = useState(captureLearningScope);
  const [loading, setLoading] = useState(true);
  const [initializationError, setInitializationError] = useState(false);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLearningScope(activateLearningIdentity(null));
      setLoading(false);
      return;
    }
    let active = true;
    let events = 0;
    // No asynchronous Supabase API calls inside the auth callback.
    function accept(next: Session | null) {
      if (!active) return;
      const current =
        next?.user.email_confirmed_at && next.user.email ? next : null;
      const displayName = current?.user.user_metadata?.display_name;
      setLearningScope(
        activateLearningIdentity(
          current
            ? {
                id: current.user.id,
                email: current.user.email!,
                displayName:
                  typeof displayName === "string" ? displayName : "Student",
              }
            : null,
        ),
      );
      setSession(current);
      setLoading(false);
      setInitializationError(false);
    }
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, next) => {
      events++;
      accept(next);
    });
    const startEvents = events;
    client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active || events !== startEvents) return;
        if (error) {
          setLearningScope(activateLearningIdentity(null));
          setSession(null);
          setLoading(false);
          setInitializationError(true);
        } else accept(data.session);
      })
      .catch(() => {
        if (!active || events !== startEvents) return;
        setLearningScope(activateLearningIdentity(null));
        setSession(null);
        setLoading(false);
        setInitializationError(true);
      });
    const updateRefresh = (state: string) => {
      if (state === "active") void client.auth.startAutoRefresh();
      else void client.auth.stopAutoRefresh();
    };
    const appState =
      Platform.OS !== "web"
        ? AppState.addEventListener("change", updateRefresh)
        : undefined;
    if (Platform.OS !== "web" && AppState.currentState)
      updateRefresh(AppState.currentState);
    return () => {
      active = false;
      subscription.unsubscribe();
      appState?.remove();
      if (Platform.OS !== "web") void client.auth.stopAutoRefresh();
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        learningScope,
        loading,
        configured: authConfigured,
        initializationError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("AuthProvider is missing from the root layout");
  return auth;
}
