import {
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  MessageCircle,
  Send,
  ShieldCheck,
} from "lucide-react";

import AuthContext from "../context/AuthContext";

import {
  getChatHistory,
  sendChatMessage,
} from "../services/api";

import "./ChatPanel.css";

const MAX_MESSAGES = 100;

const mergeMessages = (
  previous,

  incoming,

  matchId
) => {
  const unique = new Map();

  for (
    const message of [
      ...previous,
      ...incoming,
    ]
  ) {
    if (
      message?.id &&
      message.matchId === matchId
    ) {
      unique.set(
        message.id,

        message
      );
    }
  }

  return [
    ...unique.values(),
  ]
    .sort((a, b) => {
      const difference =
        new Date(a.createdAt).getTime() -

        new Date(b.createdAt).getTime();

      return (
        difference ||
        a.id.localeCompare(b.id)
      );
    })

    .slice(-MAX_MESSAGES);
};

const formatTime = (value) => {
  return new Date(value)
    .toLocaleTimeString([], {
      hour: "2-digit",

      minute: "2-digit",
    });
};

function ChatPanel({
  matchId,

  events,

  socketStatus,
}) {
  const {
    user,
  } = useContext(AuthContext);

  const [messages, setMessages] =
    useState([]);

  const [text, setText] =
    useState("");

  const [sending, setSending] =
    useState(false);

  const [error, setError] =
    useState("");

  const [loaded, setLoaded] =
    useState(false);

  const [
    historyError,
    setHistoryError,
  ] = useState("");

  const [
    cooldownUntil,
    setCooldownUntil,
  ] = useState(0);

  const listRef = useRef(null);

  const isLive =
    socketStatus === "live";

  // Load persisted chat history on connect
  // and again after reconnect
  useEffect(() => {
    if (!isLive) {
      return;
    }

    let active = true;

    const loadHistory = async () => {
      try {
        const data =
          await getChatHistory(
            matchId,

            50
          );

        if (active) {
          setMessages(
            (previous) =>
              mergeMessages(
                previous,

                data.messages,

                matchId
              )
          );

          setLoaded(true);

          setHistoryError("");
        }
      } catch {
        if (active) {
          setHistoryError(
            "Unable to load chat history."
          );
        }
      }
    };

    loadHistory();

    return () => {
      active = false;
    };
  }, [
    matchId,

    isLive,
  ]);

  // Receive real-time messages from the shared
  // Module 4 WebSocket connection
  const [handledEvents, setHandledEvents] =
    useState(null);

  if (events !== handledEvents) {
    setHandledEvents(events);

    const incoming =
      events
        .filter(
          (event) =>
            event.type === "chat" &&

            event.matchId === matchId
        )
        .map(
          (event) =>
            event.message
        );

    if (
      incoming.length > 0
    ) {
      setMessages(
        (previous) =>
          mergeMessages(
            previous,

            incoming,

            matchId
          )
      );
    }
  }

  // Scroll to recent messages
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop =
        listRef.current.scrollHeight;
    }
  }, [
    messages,
  ]);

  // Clear local cooldown after rate-limit delay
  useEffect(() => {
    if (!cooldownUntil) {
      return;
    }

    const timeout = setTimeout(
      () => setCooldownUntil(0),

      Math.max(
        0,

        cooldownUntil - Date.now()
      )
    );

    return () =>
      clearTimeout(timeout);
  }, [
    cooldownUntil,
  ]);

  const handleSubmit = async (
    event
  ) => {
    event.preventDefault();

    const cleanText = text.trim();

    if (
      !user ||
      !isLive ||
      sending ||
      cooldownUntil ||
      !cleanText
    ) {
      return;
    }

    setSending(true);

    setError("");

    try {
      const data =
        await sendChatMessage(
          matchId,

          cleanText
        );

      // Merge HTTP response with socket messages.
      // The same message may arrive through both.
      setMessages(
        (previous) =>
          mergeMessages(
            previous,

            [data.message],

            matchId
          )
      );

      setText("");
    } catch (err) {
      const status =
        err.response?.status;

      if (status === 422) {
        setError(
          "Message blocked. Please keep the conversation respectful."
        );
      } else if (status === 429) {
        const retryAfterMs =
          Math.max(
            100,

            Number(
              err.response?.data?.retryAfterMs
            ) || 10000
          );

        setCooldownUntil(
          Date.now() + retryAfterMs
        );

        setError(
          `Slow down! Try again in approximately ${Math.ceil(retryAfterMs / 1000)} seconds.`
        );
      } else if (status === 503) {
        setError(
          "Moderation service is temporarily unavailable. Please try again."
        );
      } else {
        setError(
          err.response?.data?.error ||
            "Unable to send message."
        );
      }
    } finally {
      setSending(false);
    }
  };

  const canSend =
    Boolean(user) &&
    isLive &&
    !sending &&
    !cooldownUntil;

  return (
    <section
      className="chat-panel"

      aria-labelledby="chat-heading"
    >
      <header className="chat-header">
        <div className="chat-heading">
          <MessageCircle size={24} />

          <h2 id="chat-heading">
            Fan Zone
          </h2>
        </div>

        <span
          className={
            `chat-connection ${
              isLive
                ? "connected"
                : ""
            }`
          }
          role="status"
        >
          {isLive

            ? "● Live chat"

            : "Reconnecting"}
        </span>
      </header>

      <div className="chat-moderation">
        <ShieldCheck size={16} />

        <span>
          Moderated cricket discussion
        </span>
      </div>

      <div
        className="chat-messages"

        ref={listRef}

        role="log"

        aria-live="polite"

        aria-label="Fan chat messages"

        tabIndex={0}
      >
        {historyError && (
          <p
            className="chat-error"

            role="alert"
          >
            {historyError}
          </p>
        )}

        {!loaded &&
          messages.length === 0 &&
          !historyError && (
            <p className="chat-empty">
              Connecting to fan chat...
            </p>
          )}

        {loaded &&
          messages.length === 0 && (
            <p className="chat-empty">
              No messages yet.
              Start the conversation!
            </p>
          )}

        {messages.map((message) => {
          const ownMessage =
            message.userId === user?.id;

          return (
            <article
              key={message.id}

              className={
                `chat-message ${
                  ownMessage
                    ? "own-message"
                    : ""
                }`
              }
            >
              <div className="chat-avatar">
                {message.name
                  .slice(0, 1)
                  .toUpperCase()}
              </div>

              <div className="chat-message-content">
                <div className="chat-message-meta">
                  <strong>
                    {message.name}
                    {ownMessage
                      ? " (You)"
                      : ""}
                  </strong>

                  <time
                    dateTime={
                      message.createdAt
                    }
                  >
                    {formatTime(
                      message.createdAt
                    )}
                  </time>
                </div>

                <p>{message.text}</p>
              </div>
            </article>
          );
        })}
      </div>

      {error && (
        <p
          className="chat-error"

          role="alert"
        >
          {error}
        </p>
      )}

      {user ? (
        <form
          className="chat-form"

          onSubmit={handleSubmit}
        >
          <input
            type="text"

            value={text}

            onChange={(event) =>
              setText(
                event.target.value
              )
            }

            maxLength={300}

            placeholder="Write a message..."

            aria-label="Chat message"

            autoComplete="off"

            required
          />

          <button
            type="submit"

            disabled={
              !canSend ||
              !text.trim()
            }

            aria-label="Send chat message"
          >
            <Send size={18} />

            {sending
              ? "Sending..."
              : "Send"}
          </button>
        </form>
      ) : (
        <p className="chat-empty">
          Login or sign up to join
          the conversation.
        </p>
      )}

      <div className="chat-footer">
        <span>
          5 messages per 10 seconds
        </span>

        <span>
          {text.length}/300
        </span>
      </div>
    </section>
  );
}

export default ChatPanel;
