import {
  useEffect,
  useState,
} from "react";

import {
  Activity,
} from "lucide-react";

import {
  getBalls,
} from "../services/api";

import "./BallFeed.css";

const OUTCOME_LABELS = {
  dot: "Dot ball",

  single: "Single",

  double: "Two runs",

  triple: "Three runs",

  four: "FOUR",

  six: "SIX",

  wicket: "WICKET",

  wide: "Wide",

  no_ball: "No-ball",
};

function BallFeed({
  matchId,
  lastSeq,
}) {
  const [balls, setBalls] = useState([]);

  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadBalls = async () => {
      try {
        const since = Math.max(
          0,
          lastSeq - 20
        );

        const data = await getBalls(
          matchId,
          since
        );

        if (active) {
          setBalls(
            [...data.balls]
              .sort((a, b) => b.seq - a.seq)
              .slice(0, 20)
          );

          setError("");
        }
      } catch {
        if (active) {
          setError(
            "Unable to refresh ball history."
          );
        }
      }
    };

    loadBalls();

    return () => {
      active = false;
    };
  }, [matchId, lastSeq]);

  const getBallLabel = (ball) => {
    if (ball.wicket) {
      return "W";
    }

    if (ball.extraType === "wide") {
      return "Wd";
    }

    if (ball.extraType === "no_ball") {
      return "Nb";
    }

    return String(ball.totalRuns);
  };

  return (
    <section className="ball-feed">
      <div className="ball-feed-heading">
        <Activity size={19} />

        <h3>Ball-by-ball feed</h3>
      </div>

      {error && (
        <p role="alert" className="ball-error">
          {error}
        </p>
      )}

      {balls.length === 0 && !error && (
        <p className="ball-empty">
          {lastSeq === 0
            ? "Waiting for first delivery..."
            : "Loading delivery history..."}
        </p>
      )}

      {balls.length > 0 && (
        <>
          <div
            className="recent-balls"
            aria-label="Recent deliveries"
          >
            {balls
              .slice(0, 6)
              .reverse()
              .map((ball) => (
                <span
                  key={ball.seq}
                  className={
                    `ball-circle ${ball.outcome}`
                  }
                  title={
                    OUTCOME_LABELS[ball.outcome]
                  }
                >
                  {getBallLabel(ball)}
                </span>
              ))}
          </div>

          <div className="ball-list">
            {balls.map((ball) => (
              <article
                key={ball.seq}
                className="ball-row"
              >
                <div className="ball-over">
                  {ball.over - 1}.{ball.ball}
                </div>

                <span
                  className={
                    `ball-circle ${ball.outcome}`
                  }
                >
                  {getBallLabel(ball)}
                </span>

                <div className="ball-info">
                  <strong>
                    {OUTCOME_LABELS[
                      ball.outcome
                    ]}
                  </strong>

                  <p>
                    {ball.bowler} to {ball.batter}
                  </p>

                  {ball.commentary && (
                    <p>{ball.commentary}</p>
                  )}

                  <small>
                    Cycle {ball.cycle} · Innings{" "}
                    {ball.innings} · Seq #{ball.seq}
                  </small>
                </div>

                <div className="ball-score">
                  {ball.scoreAfter.runs}/
                  {ball.scoreAfter.wickets}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export default BallFeed;
