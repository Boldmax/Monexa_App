import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import api from "../api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  // Load saved session on app start
  useEffect(() => {
    const saved = localStorage.getItem("mgs_user");
    const token = localStorage.getItem("mgs_token");
    if (saved && token) {
      setUser(JSON.parse(saved));
      api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    }
    setLoading(false);
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post("/api/auth/login", { email, password });
    const { user, tokens } = data;
    localStorage.setItem("mgs_token",   tokens.access);
    localStorage.setItem("mgs_refresh", tokens.refresh);
    localStorage.setItem("mgs_user",    JSON.stringify(user));
    api.defaults.headers.common["Authorization"] = `Bearer ${tokens.access}`;
    setUser(user);
    return user;
  }, []);

  const register = useCallback(async (formData) => {
    const { data } = await api.post("/api/auth/register", formData);
    const { user, tokens } = data;
    localStorage.setItem("mgs_token",   tokens.access);
    localStorage.setItem("mgs_refresh", tokens.refresh);
    localStorage.setItem("mgs_user",    JSON.stringify(user));
    api.defaults.headers.common["Authorization"] = `Bearer ${tokens.access}`;
    setUser(user);
    return user;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post("/api/auth/logout"); } catch {}
    localStorage.removeItem("mgs_token");
    localStorage.removeItem("mgs_refresh");
    localStorage.removeItem("mgs_user");
    delete api.defaults.headers.common["Authorization"];
    setUser(null);
  }, []);

  // Auto-refresh access token before it expires
  useEffect(() => {
    const id = setInterval(async () => {
      const refresh = localStorage.getItem("mgs_refresh");
      if (!refresh) return;
      try {
        const { data } = await api.post("/api/auth/refresh", { refreshToken: refresh });
        localStorage.setItem("mgs_token",   data.tokens.access);
        localStorage.setItem("mgs_refresh", data.tokens.refresh);
        api.defaults.headers.common["Authorization"] = `Bearer ${data.tokens.access}`;
      } catch {
        logout();
      }
    }, 12 * 60 * 1000); // refresh every 12 min (token expires at 15)
    return () => clearInterval(id);
  }, [logout]);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
};
