import {
  useEffect,
  useState,
} from "react";

import {
  Trophy,
  Sparkles,
} from "lucide-react";

import {
  getInningsSummaries,
} from "../services/api.js";

import "./MatchAI.css";

function mergeSummaries(
  previous,
  incoming
) {
  const unique = new Map();

  for (const summary of [
    ...previous,
    ...incoming,
  ]) {
    const key =
      `${summary.cycle}:${summary.innings}`;

    unique.set(key, summary);
  }

  return [...unique.values()]
    .sort((a, b) => b.seq - a.seq)
    .slice(0, 10);
}

export default function InningsSummary({
  matchId,
  events,
  socketStatus,
}) {
  const [summaries, setSummaries] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    const controller = new AbortController();

    getInningsSummaries(
      matchId,
      controller.signal
    )
      .then((data) => {
        setSummaries((previous) =>
          mergeSummaries(previous, data)
        );

        setError("");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(
            "Unable to load innings highlights."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [matchId, socketStatus]);

  // Add new WebSocket summaries when events change
  const [handledEvents, setHandledEvents] =
    useState(null);

  if (events !== handledEvents) {
    setHandledEvents(events);

    const incoming = events.filter(
      (event) =>
        event.type === "innings-summary" &&
        event.matchId === matchId
    );

    if (incoming.length) {
      setSummaries((previous) =>
        mergeSummaries(previous, incoming)
      );

      setError("");
    }
  }

  return (
    <section
      className="match-ai-card"
      aria-labelledby="summary-heading"
    >
      <header className="match-ai-header">
        <div className="match-ai-icon">
          <Trophy
            size={22}
            aria-hidden="true"
          />
        </div>

        <div>
          <h2 id="summary-heading">
            Innings highlights
          </h2>

          <p>
            Key moments from completed innings
          </p>
        </div>
      </header>

      <div aria-live="polite">
        {loading && !summaries.length && (
          <p className="match-ai-empty">
            Loading highlights...
          </p>
        )}

        {error && (
          <p className="match-ai-error">
            {error}
          </p>
        )}

        {!loading &&
          !error &&
          !summaries.length && (
            <p className="match-ai-empty">
              Highlights will appear when
              an innings ends.
            </p>
          )}

        {summaries.slice(0, 2).map(
          (summary) => (
            <article
              className="innings-summary-item"
              key={
                `${summary.cycle}:${summary.innings}`
              }
            >
              <div className="innings-summary-header">
                <h3>
                  {summary.battingTeam}
                  {" · "}
                  Innings {summary.innings}
                </h3>

                <span className="innings-summary-badge">
                  {summary.source === "llm" && (
                    <Sparkles
                      size={13}
                      aria-hidden="true"
                    />
                  )}

                  {summary.source === "llm"
                    ? "AI highlights"
                    : "Match highlights"}
                </span>
              </div>

              <ul>
                {summary.highlights.map(
                  (highlight, index) => (
                    <li key={index}>
                      {highlight}
                    </li>
                  )
                )}
              </ul>

              <small>
                Demo cycle {summary.cycle}
                {" · "}
                Delivery #{summary.seq}
              </small>
            </article>
          )
        )}
      </div>
    </section>
  );
}
