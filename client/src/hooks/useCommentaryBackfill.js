import {
  useEffect,
  useRef,
  useState,
} from "react";

import api from "../services/api.js";

export default function useCommentaryBackfill(
  match,
  balls,
  status
) {
  const matchId = match?.matchId;

  const seqRef = useRef(0);

  useEffect(() => {
    seqRef.current = match?.lastSeq ?? 0;
  }, [match?.lastSeq]);

  const [backfill, setBackfill] = useState({
    matchId: null,
    bySeq: new Map(),
  });

  useEffect(() => {
    if (!matchId || status !== "live") {
      return;
    }

    const controller = new AbortController();

    const since = Math.max(
      0,
      seqRef.current - 20
    );

    api
      .get(
        `/matches/${encodeURIComponent(matchId)}/balls`,
        {
          params: {
            since,
          },

          signal: controller.signal,
        }
      )
      .then(({ data }) => {
        const bySeq = new Map();

        for (const ball of data.balls ?? []) {
          if (ball.commentary) {
            bySeq.set(ball.seq, {
              commentary: ball.commentary,

              commentarySource:
                ball.commentarySource,
            });
          }
        }

        setBackfill({
          matchId,
          bySeq,
        });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.warn(
            "Commentary sync failed:",
            error.message
          );
        }
      });

    return () => {
      controller.abort();
    };
  }, [matchId, status]);

  if (backfill.matchId !== matchId) {
    return balls;
  }

  return balls.map((ball) => {
    // Prefer commentary already received over WebSocket.
    if (ball.commentary) {
      return ball;
    }

    const recovered = backfill.bySeq.get(
      ball.seq
    );

    return recovered
      ? {
          ...ball,
          ...recovered,
        }
      : ball;
  });
}
