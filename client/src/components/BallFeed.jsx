import {
  Activity,
} from "lucide-react";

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
  balls = [],
}) {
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

      {balls.length === 0 ? (
        <p className="ball-empty">
          Waiting for the first delivery...
        </p>
      ) : (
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

          <div
            className="ball-list"
            role="region"
            aria-label="Ball history"
            tabIndex={0}
          >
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
                    {ball.bowler} to{" "}
                    {ball.batter}
                  </p>

                  {ball.commentary && (
                    <div className="ball-commentary">
                      <span>
                        {ball.commentarySource === "llm"
                          ? "✦ AI commentary"
                          : "Match commentary"}
                      </span>

                      <p>{ball.commentary}</p>
                    </div>
                  )}

                  <small>
                    Cycle {ball.cycle}
                    {" · "}
                    Innings {ball.innings}
                    {" · "}
                    Seq #{ball.seq}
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
