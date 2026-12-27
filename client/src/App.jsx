import { useEffect, useState } from "react";

import {
  Activity,
  Radio,
  RefreshCw,
  AlertCircle,
  Trophy,
  MessageCircle,
  Sparkles,
  Wifi,
  WifiOff,
} from "lucide-react";

import {
  getHealth,
  getMatches,
} from "./services/api";

import AccountPanel from "./components/AccountPanel";
import BallFeed from "./components/BallFeed";

import "./App.css";

function App() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [health, matchData] = await Promise.all([
        getHealth(),
        getMatches(),
      ]);

      setConnected(health.status === "ok");
      setMatches(matchData.matches || []);
    } catch (err) {
      setConnected(false);

      setError(
        err.response?.data?.error ||
          "Unable to connect to Krikbuzz Live."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    let active = true;
    let busy = false;

    const refreshMatch = async () => {
      if (busy) {
        return;
      }

      busy = true;

      try {
        const data = await getMatches();

        if (active) {
          setMatches((previous) => {
            return data.matches.map((incoming) => {
              const existing = previous.find(
                (match) =>
                  match.matchId === incoming.matchId
              );

              if (
                existing &&
                existing.lastSeq > incoming.lastSeq
              ) {
                return existing;
              }

              return incoming;
            });
          });

          setConnected(true);
          setError("");
        }
      } catch {
        if (active) {
          setConnected(false);
        }
      } finally {
        busy = false;
      }
    };

    const intervalId = setInterval(
      refreshMatch,
      2000
    );

    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, []);

  return (
    <div className="app">
      <header className="navbar">
        <div className="brand">
          <div className="brand-icon">
            <Activity size={24} />
          </div>

          <div>
            <h1>Krikbuzz Live</h1>
            <p>Every ball. Every moment.</p>
          </div>
        </div>

        <div
          className={`connection ${
            connected ? "online" : "offline"
          }`}
          role="status"
        >
          {connected ? (
            <Wifi size={16} />
          ) : (
            <WifiOff size={16} />
          )}

          {loading
            ? "Connecting"
            : connected
              ? "API Connected"
              : "Disconnected"}
        </div>
      </header>

      <main className="container">
        <AccountPanel />

        <section className="hero">
          <span className="eyebrow">
            REAL-TIME CRICKET EXPERIENCE
          </span>

          <h2>
            Feel every ball.
            <br />
            <span>Live the game.</span>
          </h2>

          <p>
            Live scores, AI commentary, predictions
            and a community of cricket fans.
          </p>
        </section>

        <section aria-labelledby="matches-heading">
          <div className="section-heading">
            <h2 id="matches-heading">
              <Radio size={21} />
              Match Centre
            </h2>

            <button
              className="refresh-button"
              onClick={loadData}
              disabled={loading}
              aria-label="Refresh matches"
            >
              <RefreshCw
                size={17}
                className={loading ? "spin" : ""}
              />

              Refresh
            </button>
          </div>

          {loading && (
            <div className="state-card" role="status">
              <RefreshCw
                className="spin"
                size={28}
              />

              <p>Loading match data...</p>
            </div>
          )}

          {!loading && error && (
            <div className="state-card error" role="alert">
              <AlertCircle size={30} />

              <h3>Connection failed</h3>

              <p>{error}</p>

              <button
                className="primary-button"
                onClick={loadData}
              >
                Try again
              </button>
            </div>
          )}

          {!loading && !error && matches.length === 0 && (
            <div className="state-card">
              <Trophy size={30} />

              <h3>No matches available</h3>

              <p>New matches will appear here.</p>
            </div>
          )}

          {!loading &&
            !error &&
            matches.map((match) => (
              <article
                className="match-card"
                key={match.matchId}
              >
                <div className="match-header">
                  <span className="live-badge">
                    <span className="live-dot" />
                    {match.status.toUpperCase()}
                  </span>

                  <span className="match-format">
                    {match.format} · DEMO MATCH
                  </span>
                </div>

                <h3>{match.title}</h3>

                <div className="score-row">
                  <div>
                    <p className="muted">
                      {match.battingTeam} batting
                    </p>

                    <div className="score">
                      {match.runs}/{match.wickets}
                    </div>

                    <p className="muted">
                      {match.overs} / {match.maxOvers} overs
                    </p>
                  </div>

                  <div className="innings">
                    INNINGS {match.innings}
                  </div>
                </div>

                <div className="stats-grid">
                  <div>
                    <span>Run rate</span>
                    <strong>
                      {Number(match.runRate).toFixed(2)}
                    </strong>
                  </div>

                  <div>
                    <span>Legal balls</span>
                    <strong>{match.legalBalls}</strong>
                  </div>

                  <div>
                    <span>Last sequence</span>
                    <strong>{match.lastSeq}</strong>
                  </div>
                </div>

                <p className="match-footer">
                  Simulated match · Cycle {match.cycle}
                </p>

                <BallFeed
                  matchId={match.matchId}
                  lastSeq={match.lastSeq}
                />
              </article>
            ))}
        </section>

        <section className="features">
          <div className="feature-card">
            <Trophy size={25} />

            <h3>Predict & Win</h3>

            <p>
              Predict the next over and climb the
              leaderboard.
            </p>

            <span>Coming in Module 5</span>
          </div>

          <div className="feature-card">
            <MessageCircle size={25} />

            <h3>Fan Zone</h3>

            <p>
              Discuss every moment with other fans.
            </p>

            <span>Coming in Module 6</span>
          </div>

          <div className="feature-card">
            <Sparkles size={25} />

            <h3>Ask the Match</h3>

            <p>
              Get AI answers grounded in match data.
            </p>

            <span>Coming in Module 7</span>
          </div>
        </section>
      </main>

      <footer>
        Krikbuzz Live · Simulated cricket experience
      </footer>
    </div>
  );
}

export default App;