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

    let retryTimer = null;

    const restoreSession = async () => {
      let nextUser = null;

      if (sessionStorage.getItem(TOKEN_KEY)) {
        try {
          const data = await getCurrentUser();

          nextUser = data.user;
        } catch (error) {
          if (!active) {
            return;
          }

          // Only a rejected token ends the session. If the
          // server is unreachable, keep it and try again.
          if (error.response?.status !== 401) {
            retryTimer = setTimeout(
              restoreSession,
              3000
            );

            return;
          }

          sessionStorage.removeItem(TOKEN_KEY);
        }
      }

      if (active) {
        setUser(nextUser);
        setLoading(false);
      }
    };

    restoreSession();

    return () => {
      active = false;

      clearTimeout(retryTimer);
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
