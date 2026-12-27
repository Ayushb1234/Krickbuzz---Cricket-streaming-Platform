import {
  useContext,
  useState,
} from "react";

import {
  User,
  LogIn,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import AuthContext from "../context/AuthContext";

import "./AccountPanel.css";

const initialForm = {
  name: "",
  email: "",
  password: "",
};

function AccountPanel() {
  const {
    user,
    loading,
    login,
    signup,
    logout,
  } = useContext(AuthContext);

  const [mode, setMode] = useState("login");

  const [isOpen, setIsOpen] = useState(false);

  const [formData, setFormData] =
    useState(initialForm);

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] = useState("");

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setFormData(initialForm);
    setIsOpen(true);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSubmitting(true);

    try {
      if (mode === "signup") {
        await signup(formData);
      } else {
        await login({
          email: formData.email,
          password: formData.password,
        });
      }

      setFormData(initialForm);
      setIsOpen(false);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Authentication failed. Try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section
        className="account-panel"
        role="status"
      >
        Checking your account...
      </section>
    );
  }

  if (user) {
    return (
      <section className="account-panel">
        <div className="account-header">
          <div className="account-profile">
            <div className="account-avatar">
              <User size={22} />
            </div>

            <div>
              <h3>Welcome, {user.name}</h3>
              <p>{user.email}</p>
            </div>
          </div>

          <div className="account-actions">
            <span className="account-role">
              {user.role === "admin" && (
                <ShieldCheck size={14} />
              )}

              {user.role.toUpperCase()}
            </span>

            <button
              className="account-secondary"
              onClick={logout}
            >
              <LogOut size={16} />
              Logout
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="account-panel"
      aria-labelledby="account-heading"
    >
      <div className="account-header">
        <div className="account-profile">
          <div className="account-avatar">
            <User size={22} />
          </div>

          <div>
            <h3 id="account-heading">
              Join the fan community
            </h3>

            <p>
              Sign in to make predictions and chat.
            </p>
          </div>
        </div>

        <div className="account-actions">
          <button
            className="account-secondary"
            onClick={() => changeMode("login")}
            disabled={submitting}
          >
            <LogIn size={16} />
            Login
          </button>

          <button
            className="account-primary"
            onClick={() => changeMode("signup")}
            disabled={submitting}
          >
            Sign up
          </button>
        </div>
      </div>

      {isOpen && (
        <form
          className="account-form"
          onSubmit={handleSubmit}
        >
          <h3>
            {mode === "signup"
              ? "Create your account"
              : "Login to Krikbuzz"}
          </h3>

          {mode === "signup" && (
            <div className="account-field">
              <label htmlFor="auth-name">
                Full name
              </label>

              <input
                id="auth-name"
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                minLength={2}
                maxLength={60}
                autoComplete="name"
                required
              />
            </div>
          )}

          <div className="account-field">
            <label htmlFor="auth-email">
              Email address
            </label>

            <input
              id="auth-email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              autoComplete="email"
              maxLength={254}
              required
            />
          </div>

          <div className="account-field">
            <label htmlFor="auth-password">
              Password
            </label>

            <input
              id="auth-password"
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              minLength={8}
              maxLength={72}
              autoComplete={
                mode === "signup"
                  ? "new-password"
                  : "current-password"
              }
              required
            />
          </div>

          {error && (
            <p
              className="account-error"
              role="alert"
            >
              {error}
            </p>
          )}

          <button
            className="account-primary"
            type="submit"
            disabled={submitting}
          >
            {submitting
              ? "Please wait..."
              : mode === "signup"
                ? "Create account"
                : "Login"}
          </button>

          <button
            className="account-secondary"
            type="button"
            disabled={submitting}
            onClick={() => {
              setFormData(initialForm);
              setError("");
              setIsOpen(false);
            }}
          >
            Cancel
          </button>

          <button
            className="account-switch"
            type="button"
            disabled={submitting}
            onClick={() =>
              changeMode(
                mode === "login"
                  ? "signup"
                  : "login"
              )
            }
          >
            {mode === "login"
              ? "New user? Create an account"
              : "Already registered? Login"}
          </button>
        </form>
      )}
    </section>
  );
}

export default AccountPanel;
