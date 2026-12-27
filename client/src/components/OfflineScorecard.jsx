import { WifiOff } from "lucide-react";

import "./ProductionFeatures.css";

export default function OfflineScorecard({
  snapshot,
}) {
  const overs = snapshot
    ? `${Math.floor(
        snapshot.legalBalls / 6
      )}.${snapshot.legalBalls % 6}`
    : "0.0";

  const rate =
    snapshot?.legalBalls > 0
      ? (
          (snapshot.runs * 6) /
          snapshot.legalBalls
        ).toFixed(2)
      : "0.00";

  return (
    <main className="offline-page">
      <section
        className="offline-card"
        aria-labelledby="offline-title"
      >
        <div
          className="offline-banner"
          role="status"
        >
          <WifiOff aria-hidden="true" />

          <div>
            <strong>
              You're offline
            </strong>

            <p>
              Showing your last saved scorecard.
              Live updates will resume when
              the connection returns.
            </p>
          </div>
        </div>

        <h1 id="offline-title">
          Krikbuzz Live
        </h1>

        {!snapshot ? (
          <p>
            No scorecard has been saved yet.
            Connect to the internet and open
            the live match once.
          </p>
        ) : (
          <>
            <p>
              {snapshot.title ||
                snapshot.battingTeam}
            </p>

            <div className="offline-score">
              {snapshot.runs}/
              {snapshot.wickets}
            </div>

            <p>
              {snapshot.battingTeam}
              {" · "}
              Innings {snapshot.innings}
            </p>

            <div className="offline-metrics">
              <div>Overs: {overs}</div>
              <div>Run rate: {rate}</div>
            </div>

            <p className="offline-timestamp">
              Saved:{" "}
              {new Date(
                snapshot.savedAt
              ).toLocaleString()}

              {" · "}
              Delivery #{snapshot.lastSeq}
            </p>

            <h2>
              Recent recorded deliveries
            </h2>

            {snapshot.recent.map(
              (ball) => (
                <article
                  className="offline-delivery"
                  key={ball.seq}
                >
                  <strong>
                    #{ball.seq}
                    {" · "}
                    {ball.wicket
                      ? "Wicket"
                      : `${ball.totalRuns} run(s)`}
                  </strong>

                  <p>
                    {ball.commentary ||
                      ball.batter}
                  </p>
                </article>
              )
            )}
          </>
        )}
      </section>
    </main>
  );
}
