import {
  useEffect,
  useState,
} from "react";

import {
  getMatch,
  getBalls,
} from "../services/api";

const CACHE_VERSION = 1;

<<<<<<< HEAD
=======
// Replay short gaps ball by ball. After a longer absence
// (about 10 minutes), load the latest score instead.
const MAX_REPLAY_GAP = 300;

>>>>>>> bb5baaa (Phase 6 completed)
const cacheKey = (matchId) => {
  return `krikbuzz_match_${matchId}`;
};

const readCache = (matchId) => {
  try {
    const raw = localStorage.getItem(
      cacheKey(matchId)
    );

    if (!raw) {
      return null;
    }

    const cached = JSON.parse(raw);

    if (
      cached.version !== CACHE_VERSION ||
      cached.match?.matchId !== matchId ||
      !Number.isSafeInteger(
        cached.match.lastSeq
      ) ||
      cached.match.lastSeq < 0 ||
      !Array.isArray(cached.balls)
    ) {
      return null;
    }

    return cached;
  } catch {
    return null;
  }
};

const writeCache = (
  matchId,
  snapshot
) => {
  try {
    localStorage.setItem(
      cacheKey(matchId),

      JSON.stringify(snapshot)
    );
  } catch {
    // Storage may be disabled or full.
    // Streaming should still continue.
  }
};

const buildSocketUrl = (
  matchId,
  since
) => {
  const configuredUrl =
    import.meta.env.VITE_WS_URL;

  let url;

  if (configuredUrl) {
    url = new URL(configuredUrl);
  } else {
    url = new URL(
      import.meta.env.VITE_API_URL ||
        "http://localhost:5000/api",

      window.location.origin
    );

    url.protocol =
      url.protocol === "https:"
        ? "wss:"
        : "ws:";

    url.pathname = "/ws";
  }

  url.searchParams.set(
    "matchId",
    matchId
  );

  url.searchParams.set(
    "since",
    String(since)
  );

  return url.toString();
};

function useMatchSocket(
  matchId = "demo"
) {
  const [snapshot, setSnapshot] =
    useState(
      () => readCache(matchId)
    );

  const [status, setStatus] =
    useState("connecting");

  const [error, setError] =
    useState("");

  const [events, setEvents] =
    useState([]);

  const [
    reconnectVersion,
    setReconnectVersion,
  ] = useState(0);

  useEffect(() => {
    let active = true;

    let socket = null;

    let reconnectTimer = null;

    let reconnectAttempts = 0;

    let connecting = false;

    // This is our latest applied checkpoint.
    let current = readCache(matchId);

    const saveSnapshot = (next) => {
      current = next;

      writeCache(
        matchId,
        next
      );

      if (active) {
        setSnapshot(next);
      }
    };

    const scheduleReconnect = () => {
      if (!active) {
        return;
      }

      clearTimeout(reconnectTimer);

      const delay = Math.min(
        500 * 2 ** reconnectAttempts,
        5000
      );

      reconnectAttempts += 1;

      reconnectTimer = setTimeout(
        () => {
          void connect();
        },

        delay
      );
    };

    const bootstrap = async () => {
<<<<<<< HEAD
      if (current) {
        return;
      }

      // Initial snapshot of the current score
=======
      // Snapshot of the current score
>>>>>>> bb5baaa (Phase 6 completed)
      const data = await getMatch(
        matchId
      );

      const match = data.match;

<<<<<<< HEAD
=======
      if (
        current &&
        match.lastSeq -
          current.match.lastSeq <=
          MAX_REPLAY_GAP
      ) {
        return;
      }

>>>>>>> bb5baaa (Phase 6 completed)
      // Retrieve only recent history for the UI
      const since = Math.max(
        0,
        match.lastSeq - 20
      );

      const history = await getBalls(
        matchId,
        since
      );

      if (!active) {
        return;
      }

      // Do not advance beyond the score snapshot.
      // Newer balls will arrive through replay.
      const recentBalls = history.balls
        .filter(
          (ball) =>
            ball.seq <= match.lastSeq
        )
        .sort(
          (a, b) => b.seq - a.seq
        )
        .slice(0, 20);

      saveSnapshot({
        version: CACHE_VERSION,

        match,
        balls: recentBalls,
      });
    };

    const applyBall = (event, ws) => {
      if (!current) {
        return;
      }

      const lastSeq =
        current.match.lastSeq;

      if (
        !Number.isSafeInteger(event.seq) ||
        !event.scoreAfter
      ) {
        ws.close(
          4000,
          "Invalid ball event"
        );

        return;
      }

      // Ignore duplicate deliveries
      if (event.seq <= lastSeq) {
        return;
      }

      // Do not silently skip deliveries
      if (event.seq !== lastSeq + 1) {
        ws.close(
          4000,
          "Sequence gap"
        );

        return;
      }

      const updatedMatch = {
        ...current.match,

        ...event.scoreAfter,

        battingTeam: event.battingTeam,

        bowlingTeam: event.bowlingTeam,

        innings: event.innings,

        cycle: event.cycle,

        inningsComplete:
          event.inningsComplete,

        matchComplete:
          event.matchComplete,

        overRuns: event.overClosed
          ? 0
          : event.overRuns,

        lastSeq: event.seq,
      };

      const updatedBalls = [
        event,
        ...current.balls,
      ].slice(0, 20);

      // Store score, feed and sequence together
      saveSnapshot({
        version: CACHE_VERSION,

        match: updatedMatch,

        balls: updatedBalls,
      });
    };

    const connect = async () => {
      if (
        !active ||
        connecting ||
        (
          socket &&
          socket.readyState <= WebSocket.OPEN
        )
      ) {
        return;
      }

      if (!navigator.onLine) {
        setStatus("offline");

        scheduleReconnect();

        return;
      }

      connecting = true;

      setStatus(
        current
          ? "reconnecting"
          : "connecting"
      );

      try {
        await bootstrap();

        if (!active || !current) {
          return;
        }

        if (!navigator.onLine) {
          setStatus("offline");

          scheduleReconnect();

          return;
        }

        const url = buildSocketUrl(
          matchId,

          current.match.lastSeq
        );

        const ws = new WebSocket(url);

        socket = ws;

        ws.onopen = () => {
          if (!active) {
            return;
          }

          setStatus("replaying");
        };

        ws.onmessage = (message) => {
          if (
            !active ||
            socket !== ws
          ) {
            return;
          }

          let event;

          try {
            event = JSON.parse(
              message.data
            );
          } catch {
            ws.close(
              4000,
              "Invalid JSON"
            );

            return;
          }

          if (
            event.matchId &&
            event.matchId !== matchId
          ) {
            return;
          }

          if (event.type === "ball") {
            applyBall(
              event,
              ws
            );

            return;
          }

          if (event.type === "ready") {
            if (
              event.lastSeq !==
              current.match.lastSeq
            ) {
              ws.close(
                4000,
                "Replay mismatch"
              );

              return;
            }

            reconnectAttempts = 0;

            setStatus("live");

            setError("");

            return;
          }

          // Future AI commentary update
          if (
            event.type === "commentary" &&
            current
          ) {
            saveSnapshot({
              ...current,

              balls: current.balls.map(
                (ball) =>
                  ball.seq === event.seq

                    ? {
                        ...ball,

                        commentary:
                          event.commentary,
                      }

                    : ball
              ),
            });
          }

          // Retain recent non-ball events
          // for chat and leaderboard modules
          setEvents(
            (previous) => [
              ...previous.slice(-99),

              event,
            ]
          );
        };

        ws.onerror = () => {
          if (active) {
            setError(
              "Live connection interrupted."
            );
          }
        };

        ws.onclose = (closeEvent) => {
          if (
            !active ||
            socket !== ws
          ) {
            return;
          }

          socket = null;

          // Development database may have been reset
          if (
            closeEvent.reason ===
            "since ahead of match"
          ) {
            try {
              localStorage.removeItem(
                cacheKey(matchId)
              );
            } catch {
              // Ignore storage failures
            }

            current = null;

            setSnapshot(null);
          }

          setStatus(
            navigator.onLine
              ? "reconnecting"
              : "offline"
          );

          scheduleReconnect();
        };
      } catch {
        if (active) {
          setError(
            "Unable to connect to the match."
          );

          setStatus(
            navigator.onLine
              ? "reconnecting"
              : "offline"
          );

          scheduleReconnect();
        }
      } finally {
        connecting = false;
      }
    };

    const handleOnline = () => {
      clearTimeout(
        reconnectTimer
      );

      void connect();
    };

    const handleOffline = () => {
      setStatus("offline");

      socket?.close();
    };

    window.addEventListener(
      "online",
      handleOnline
    );

    window.addEventListener(
      "offline",
      handleOffline
    );

    void connect();

    return () => {
      active = false;

      clearTimeout(
        reconnectTimer
      );

      window.removeEventListener(
        "online",
        handleOnline
      );

      window.removeEventListener(
        "offline",
        handleOffline
      );

      socket?.close();
    };
  }, [matchId, reconnectVersion]);

  return {
    match: snapshot?.match || null,

    balls: snapshot?.balls || [],

    status,

    error,

    events,

    reconnect: () => {
      setReconnectVersion(
        (previous) => previous + 1
      );
    },
  };
}

export default useMatchSocket;
