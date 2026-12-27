import {
  useEffect,
  useState,
} from "react";

import {
  BellRing,
} from "lucide-react";

import api from "../services/api.js";

import "./ProductionFeatures.css";

function decodePublicKey(value) {
  const padding =
    "=".repeat(
      (4 - (value.length % 4)) % 4
    );

  const base64 =
    (value + padding)
      .replace(/-/g, "+")
      .replace(/_/g, "/");

  return Uint8Array.from(
    atob(base64),

    (char) => char.charCodeAt(0)
  );
}

export default function WicketAlerts({
  matchId,
}) {
  const supported =
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window &&
    window.isSecureContext;

  const [registration, setRegistration] =
    useState(null);

  const [publicKey, setPublicKey] =
    useState(null);

  const [subscription, setSubscription] =
    useState(null);

  const [busy, setBusy] =
    useState(false);

  const [message, setMessage] =
    useState("");

  useEffect(() => {
    if (
      !supported ||
      !import.meta.env.PROD
    ) {
      return;
    }

    let active = true;

    const controller =
      new AbortController();

    Promise.all([
      navigator.serviceWorker.ready,

      api.get(
        "/push/public-key",

        {
          signal: controller.signal,
        }
      ),
    ])
      .then(async ([reg, response]) => {
        const current =
          await reg.pushManager.getSubscription();

        if (!active) {
          return;
        }

        setRegistration(reg);

        setPublicKey(
          response.data.publicKey
        );

        setSubscription(current);

        if (current) {
          setMessage(
            "Browser subscription exists. Enable or sync it to your account."
          );
        }
      })
      .catch(() => {
        if (active) {
          setMessage(
            "Wicket notifications unavailable."
          );
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [supported]);

  async function enable() {
    if (
      busy ||
      !registration ||
      !publicKey
    ) {
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      // Initiated by an explicit button click.
      const current =
        subscription ||
        await registration.pushManager.subscribe({
          userVisibleOnly: true,

          applicationServerKey:
            decodePublicKey(publicKey),
        });

      setSubscription(current);

      await api.post(
        "/push/subscribe",

        {
          matchId,

          subscription:
            current.toJSON(),
        }
      );

      setMessage(
        "Wicket alerts enabled for this browser."
      );
    } catch (error) {
      setMessage(
        error.response?.status === 401
          ? "Please log in, then enable alerts."
          : error.response?.data?.error ||
            "Permission denied or unable to enable alerts."
      );
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (
      busy ||
      !subscription
    ) {
      return;
    }

    setBusy(true);

    try {
      await api.delete(
        "/push/subscribe",

        {
          data: {
            endpoint:
              subscription.endpoint,
          },
        }
      );

      await subscription.unsubscribe();

      setSubscription(null);

      setMessage(
        "Wicket alerts disabled."
      );
    } catch {
      setMessage(
        "Unable to disable alerts. Check your login and connection, then retry."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="production-feature-card"
    >
      <div className="production-feature-header">
        <BellRing aria-hidden="true" />

        <div>
          <h2>Wicket alerts</h2>

          <p>
            Get notified when a wicket falls.
          </p>
        </div>
      </div>

      {!supported ? (
        <p>
          Web Push is not supported in
          this browser or connection.
        </p>
      ) : !import.meta.env.PROD ? (
        <p>
          Test notifications using the
          production build.
        </p>
      ) : (
        <div className="production-actions">
          <button
            type="button"
            disabled={
              busy ||
              !registration ||
              !publicKey
            }
            onClick={enable}
          >
            Enable / sync alerts
          </button>

          {subscription && (
            <button
              type="button"
              disabled={busy}
              onClick={disable}
            >
              Disable alerts
            </button>
          )}
        </div>
      )}

      {message && (
        <p role="status">
          {message}
        </p>
      )}
    </section>
  );
}
