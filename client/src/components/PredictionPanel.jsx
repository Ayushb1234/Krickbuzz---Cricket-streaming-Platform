import {
  useContext,
  useEffect,
  useState,
} from "react";

import {
  Target,
  Trophy,
  Lock,
  CheckCircle,
} from "lucide-react";

import AuthContext from "../context/AuthContext";

import {
  submitMatchPrediction,
  getMyPredictions,
  getMatchLeaderboard,
} from "../services/api";

import "./PredictionPanel.css";

const BUCKETS = [
  "0-5",

  "6-10",

  "11+",
];

// UI-only calculation.
// Backend independently enforces the real window.
const getWindow = (match) => {
  if (match.status !== "live") {
    return null;
  }

  if (match.inningsComplete) {
    return match.innings === 1

      ? {
          cycle: match.cycle,
          innings: 2,
          over: 1,
        }

      : {
          cycle: match.cycle + 1,
          innings: 1,
          over: 1,
        };
  }

  const currentOver =
    Math.floor(
      match.legalBalls / 6
    ) + 1;

  const started =
    match.legalBalls % 6 !== 0 ||
    (match.overRuns ?? 0) > 0;

  const over = started
    ? currentOver + 1
    : currentOver;

  if (over > match.maxOvers) {
    return null;
  }

  return {
    cycle: match.cycle,

    innings: match.innings,

    over,
  };
};

function PredictionPanel({
  match,
  events,
  socketStatus,
}) {
  const {
    user,
  } = useContext(AuthContext);

  const matchId = match.matchId;

  const userId = user?.id;

  const window = getWindow(match);

  const windowKey = window
    ? (
        `${window.cycle}-` +
        `${window.innings}-` +
        `${window.over}`
      )
    : "closed";

  const [selectedBucket, setSelectedBucket] =
    useState("");

  const [leaderboard, setLeaderboard] =
    useState([]);

  const [history, setHistory] =
    useState({
      userId: null,

      predictions: [],
    });

  const [submitting, setSubmitting] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [error, setError] =
    useState("");

  const [
    leaderboardError,
    setLeaderboardError,
  ] = useState("");

  const [
    leaderboardLoaded,
    setLeaderboardLoaded,
  ] = useState(false);

  const predictions =
    history.userId === userId

      ? history.predictions

      : [];

  // Live leaderboard WebSocket events trigger
  // a refresh from the authoritative REST API.
  const leaderboardSeq = events.reduce(
    (latest, event) => {
      if (
        event.type === "leaderboard" &&
        event.matchId === matchId
      ) {
        return Math.max(
          latest,

          event.seq || 0
        );
      }

      return latest;
    },

    0
  );

  useEffect(() => {
    if (socketStatus !== "live") {
      return;
    }

    let active = true;

    const loadLeaderboard = async () => {
      try {
        const data =
          await getMatchLeaderboard(
            matchId
          );

        if (active) {
          setLeaderboard(
            data.leaderboard
          );

          setLeaderboardLoaded(true);

          setLeaderboardError("");
        }
      } catch {
        if (active) {
          setLeaderboardError(
            "Unable to refresh leaderboard."
          );
        }
      }
    };

    loadLeaderboard();

    return () => {
      active = false;
    };
  }, [
    matchId,

    socketStatus,

    leaderboardSeq,
  ]);

  useEffect(() => {
    if (
      !userId ||
      socketStatus !== "live"
    ) {
      return;
    }

    let active = true;

    const loadHistory = async () => {
      try {
        const data =
          await getMyPredictions(
            matchId
          );

        if (active) {
          setHistory({
            userId,

            predictions:
              data.predictions,
          });
        }
      } catch {
        // Current prediction controls remain visible.
        // Backend still prevents duplicate submissions.
      }
    };

    loadHistory();

    return () => {
      active = false;
    };
  }, [
    matchId,

    userId,

    windowKey,

    socketStatus,

    leaderboardSeq,
  ]);

  const existingPrediction =
    window && predictions.find(
      (prediction) =>
        prediction.cycle === window.cycle &&

        prediction.innings === window.innings &&

        prediction.over === window.over
    );

  const canSubmit =
    user?.role === "fan" &&
    socketStatus === "live" &&
    Boolean(window) &&
    !existingPrediction &&
    !submitting;

  const handleSubmit = async () => {
    if (
      !canSubmit ||
      !selectedBucket
    ) {
      return;
    }

    setSubmitting(true);

    setError("");

    setMessage("");

    try {
      const data =
        await submitMatchPrediction(
          matchId,

          {
            ...window,

            bucket: selectedBucket,
          }
        );

      setHistory((previous) => ({
        userId,

        predictions: [
          data.prediction,

          ...(
            previous.userId === userId

              ? previous.predictions.filter(
                  (item) =>
                    item._id !==
                    data.prediction._id
                )

              : []
          ),
        ].slice(0, 20),
      }));

      setMessage(
        `Prediction saved for innings ${window.innings}, over ${window.over}.`
      );

      setSelectedBucket("");
    } catch (err) {
      setError(
        err.response?.data?.error ||
          "Unable to submit prediction."
      );

      if (
        err.response?.status === 409
      ) {
        try {
          const data =
            await getMyPredictions(
              matchId
            );

          setHistory({
            userId,

            predictions:
              data.predictions,
          });
        } catch {
          // Keep the original error visible
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const myRank = leaderboard.find(
    (entry) =>
      entry.userId === userId
  );

  return (
    <section className="prediction-section">
      <div className="prediction-panel">
        <div className="prediction-heading">
          <Target size={23} />

          <h2>Predict & Win</h2>
        </div>

        {window ? (
          <>
            <div className="prediction-window">
              <div>
                <p>Predict runs in</p>

                <h3>
                  Over {window.over}
                </h3>

                <small>
                  Cycle {window.cycle}
                  {" · "}
                  Innings {window.innings}
                </small>
              </div>

              <span
                className={
                  `prediction-status ${
                    existingPrediction
                      ? "locked"
                      : ""
                  }`
                }
              >
                {existingPrediction

                  ? "Submitted"

                  : socketStatus === "live"

                    ? "Open"

                    : "Offline"}
              </span>
            </div>

            <div
              className="prediction-options"
              aria-label="Runs prediction buckets"
            >
              {BUCKETS.map((bucket) => {
                const selected =
                  (
                    existingPrediction?.bucket ||
                    selectedBucket
                  ) === bucket;

                return (
                  <button
                    key={bucket}

                    type="button"

                    disabled={!canSubmit}

                    aria-pressed={selected}

                    className={
                      `prediction-option ${
                        selected
                          ? "selected"
                          : ""
                      }`
                    }

                    onClick={() => {
                      setSelectedBucket(
                        bucket
                      );

                      setMessage("");

                      setError("");
                    }}
                  >
                    <strong>{bucket}</strong>

                    <small>Runs</small>
                  </button>
                );
              })}
            </div>

            {!user && (
              <p className="prediction-muted">
                Login or create a fan account
                to participate.
              </p>
            )}

            {user?.role === "admin" && (
              <p className="prediction-muted">
                Predictions are available
                to fan accounts.
              </p>
            )}

            {existingPrediction ? (
              <div className="prediction-success">
                <CheckCircle size={18} />

                Prediction recorded:{" "}
                {existingPrediction.bucket} runs
              </div>
            ) : (
              <button
                className="prediction-submit"

                disabled={
                  !canSubmit ||
                  !selectedBucket
                }

                onClick={handleSubmit}
              >
                {submitting

                  ? "Submitting..."

                  : "Confirm prediction"}
              </button>
            )}
          </>
        ) : (
          <div className="prediction-closed">
            <Lock size={20} />

            <p>
              Waiting for the next prediction window.
            </p>
          </div>
        )}

        <p className="prediction-muted">
          Correct: 10 points · Adjacent: 3 ·
          Incorrect: 0
        </p>

        {user && message && (
          <p
            role="status"

            className="prediction-success"
          >
            {message}
          </p>
        )}

        {user && error && (
          <p
            role="alert"

            className="prediction-error"
          >
            {error}
          </p>
        )}

        {user && (
          <div className="prediction-history">
            <h3>Your recent predictions</h3>

            {predictions.length === 0 ? (
              <p className="prediction-muted">
                No predictions yet.
              </p>
            ) : (
              predictions
                .slice(0, 5)
                .map((prediction) => (
                  <div
                    className="prediction-history-row"

                    key={prediction._id}
                  >
                    <div>
                      <strong>
                        Over {prediction.over}
                        {" · "}
                        {prediction.bucket} runs
                      </strong>

                      <small>
                        Cycle {prediction.cycle}
                        {" · "}
                        Innings{" "}
                        {prediction.innings}
                      </small>
                    </div>

                    <span
                      className={
                        `prediction-result ${
                          prediction.status
                        }`
                      }
                    >
                      {prediction.status === "scored"

                        ? `+${prediction.points} pts`

                        : prediction.status === "cancelled"

                          ? "Cancelled"

                          : "Pending"}
                    </span>
                  </div>
                ))
            )}
          </div>
        )}
      </div>

      <div className="leaderboard-panel">
        <div className="prediction-heading">
          <Trophy size={23} />

          <h2>Leaderboard</h2>
        </div>

        <p className="prediction-muted">
          Cumulative points across demo match cycles
        </p>

        {myRank && (
          <div className="personal-rank">
            <div>
              <small>Your rank</small>

              <strong>#{myRank.rank}</strong>
            </div>

            <div>
              <small>Total points</small>

              <strong>
                {myRank.totalPoints}
              </strong>
            </div>
          </div>
        )}

        {leaderboardError && (
          <p
            className="prediction-error"

            role="alert"
          >
            {leaderboardError}
          </p>
        )}

        {!leaderboardLoaded &&
          !leaderboardError && (
            <p className="prediction-muted">
              Waiting for leaderboard...
            </p>
          )}

        {leaderboardLoaded &&
          leaderboard.length === 0 && (
            <p className="prediction-muted">
              Rankings appear after the first
              predictions are scored.
            </p>
          )}

        {leaderboard.length > 0 && (
          <div
            className="leaderboard-list"
            role="region"
            aria-label="Fan rankings"
            tabIndex={0}
          >
            {leaderboard.map((entry) => (
              <div
                key={entry.userId}

                className={
                  `leaderboard-row ${
                    entry.userId === userId
                      ? "my-entry"
                      : ""
                  }`
                }
              >
                <div className="leaderboard-rank">
                  {entry.rank === 1

                    ? "🥇"

                    : entry.rank === 2

                      ? "🥈"

                      : entry.rank === 3

                        ? "🥉"

                        : `#${entry.rank}`}
                </div>

                <div className="leaderboard-name">
                  <strong>
                    {entry.name}
                  </strong>

                  <small>
                    {entry.correctPredictions}/
                    {entry.predictions} correct
                  </small>
                </div>

                <strong className="leaderboard-points">
                  {entry.totalPoints}
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default PredictionPanel;
