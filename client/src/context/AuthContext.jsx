import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiGet, apiPost } from '../api/client.js';
import { useToast } from './ToastContext.jsx';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

const KEY = 'krikbuzz.token';
// Storage can be blocked (private mode), so never let it crash the app
const storage = {
  get: () => { try { return localStorage.getItem(KEY); } catch { return null; } },
  set: (v) => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* ignore */ } },
};

export function AuthProvider({ children }) {
  const [token, setToken] = useState(storage.get);
  const [user, setUser] = useState(null);
  const toast = useToast();

  const logout = useCallback(() => {
    storage.set(null);
    setToken(null);
    setUser(null);
  }, []);

  // Restore the session after a page reload; drop an expired token
  useEffect(() => {
    if (!token || user) return;
    apiGet('/api/auth/me', token)
      .then((data) => setUser(data.user))
      .catch((error) => { if (error.status === 401) logout(); });
  }, [token, user, logout]);

  async function authenticate(mode, fields) {
    const data = await apiPost(`/api/auth/${mode}`, fields);
    storage.set(data.token);
    setToken(data.token);
    setUser(data.user);
    toast(`Signed in as ${data.user.name}`);
  }

  // For signed-in requests: an expired token signs the user out
  const guard = useCallback(async (promise) => {
    try {
      return await promise;
    } catch (error) {
      if (error.status === 401) logout();
      throw error;
    }
  }, [logout]);

  return (
    <AuthContext.Provider value={{ token, user, authenticate, logout, guard }}>
      {children}
    </AuthContext.Provider>
  );
}
