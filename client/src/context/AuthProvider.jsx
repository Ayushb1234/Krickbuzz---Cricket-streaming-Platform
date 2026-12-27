import {
  useEffect,
  useState,
} from "react";

import AuthContext from "./AuthContext";

import {
  TOKEN_KEY,
  signupUser,
  loginUser,
  getCurrentUser,
} from "../services/api";

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const token =
          sessionStorage.getItem(TOKEN_KEY);

        if (!token) {
          return;
        }

        const data = await getCurrentUser();

        if (active) {
          setUser(data.user);
        }
      } catch {
        if (active) {
          sessionStorage.removeItem(TOKEN_KEY);
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    restoreSession();

    return () => {
      active = false;
    };
  }, []);

  const signup = async (formData) => {
    const data = await signupUser(formData);

    sessionStorage.setItem(
      TOKEN_KEY,
      data.token
    );

    setUser(data.user);

    return data.user;
  };

  const login = async (formData) => {
    const data = await loginUser(formData);

    sessionStorage.setItem(
      TOKEN_KEY,
      data.token
    );

    setUser(data.user);

    return data.user;
  };

  const logout = () => {
    sessionStorage.removeItem(TOKEN_KEY);

    setUser(null);
  };

  const value = {
    user,
    loading,
    signup,
    login,
    logout,

    isAuthenticated: Boolean(user),

    isAdmin: user?.role === "admin",
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;
