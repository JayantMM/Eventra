import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { fetchCurrentUser, loginUser, registerUser } from "../api/authApi";

import {
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));
  const [sessionNotice, setSessionNotice] = useState("");

  const handleSessionExpired = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setSessionNotice("Your session has expired. Please sign in again.");
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleSessionExpired);
    return () => setUnauthorizedHandler(null);
  }, [handleSessionExpired]);

  useEffect(() => {
    let active = true;
    const existingToken = getStoredToken();

    if (!existingToken) {
      setLoading(false);
      return;
    }

    fetchCurrentUser()
      .then((profile) => {
        if (active) {
          if (!profile || !profile.email) {
            setStoredToken(null);
            setToken(null);
            setUser(null);
            return;
          }
          setUser(profile);
          setToken(existingToken);
        }
      })
      .catch(() => {
        if (active) {
          setStoredToken(null);
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials);
    if (!data?.access_token || !data?.user) {
      throw new Error("Invalid authentication response from server.");
    }
    setStoredToken(data.access_token);
    setToken(data.access_token);
    setUser(data.user);
    setSessionNotice("");
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await registerUser(payload);
    if (!data?.id) {
      throw new Error("Invalid registration response from server.");
    }
    return data;
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setSessionNotice("");
  }, []);

  const refreshUser = useCallback(async () => {
    const profile = await fetchCurrentUser();
    setUser(profile);
    return profile;
  }, []);

  const clearSessionNotice = useCallback(() => setSessionNotice(""), []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      sessionNotice,
      clearSessionNotice,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === "admin",
      login,
      register,
      logout,
      refreshUser,
    }),
    [
      user,
      token,
      loading,
      sessionNotice,
      clearSessionNotice,
      login,
      register,
      logout,
      refreshUser,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return ctx;
}
