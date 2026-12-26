import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { setAccessTokenGetter } from "~/services/api-client";
import type { UserProfile } from "~/services/auth-service";

type AuthContextValue = {
  user: UserProfile | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  setSession: (token: string, user: UserProfile) => void;
  logout: () => void;
};

type StoredSession = {
  accessToken: string;
  user: UserProfile;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const SESSION_STORAGE_KEY = "fishing-app-session";

function isValidUser(value: unknown): value is UserProfile {
  if (!value || typeof value !== "object") return false;

  const user = value as Record<string, unknown>;

  return (
    typeof user.id === "string" &&
    typeof user.email === "string" &&
    typeof user.displayName === "string"
  );
}

function readStoredSession(): StoredSession | null {
  if (typeof window === "undefined") return null;

  try {
    const storedValue = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!storedValue) return null;

    const parsed: unknown = JSON.parse(storedValue);

    if (!parsed || typeof parsed !== "object") {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }

    const session = parsed as Record<string, unknown>;

    if (
      typeof session.accessToken !== "string" ||
      !session.accessToken ||
      !isValidUser(session.user)
    ) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }

    return {
      accessToken: session.accessToken,
      user: session.user,
    };
  } catch {
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Хранилище может быть недоступно в настройках браузера.
    }

    return null;
  }
}

function saveStoredSession(session: StoredSession) {
  if (typeof window === "undefined") return;

  try {
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(session),
    );
  } catch {
    // Авторизация продолжит работать в памяти до перезагрузки страницы.
  }
}

function clearStoredSession() {
  if (typeof window === "undefined") return;

  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Игнорируем недоступность хранилища.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialSession] = useState<StoredSession | null>(() =>
    readStoredSession(),
  );

  const [accessToken, setAccessToken] = useState<string | null>(
    initialSession?.accessToken ?? null,
  );

  const [user, setUser] = useState<UserProfile | null>(
    initialSession?.user ?? null,
  );

  useEffect(() => {
    setAccessTokenGetter(() => accessToken);
  }, [accessToken]);

  const setSession = useCallback(
    (token: string, profile: UserProfile) => {
      const session: StoredSession = {
        accessToken: token,
        user: profile,
      };

      saveStoredSession(session);

      setAccessTokenGetter(() => token);
      setAccessToken(token);
      setUser(profile);
    },
    [],
  );

  const logout = useCallback(() => {
    clearStoredSession();

    setAccessTokenGetter(() => null);
    setAccessToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      isAuthenticated: Boolean(accessToken && user),
      setSession,
      logout,
    }),
    [user, accessToken, setSession, logout],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth должен использоваться внутри AuthProvider");
  }

  return context;
}