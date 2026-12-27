import {
  useEffect,
  useMemo,
  useState,
} from "react";

const STORAGE_KEY =
  "krikbuzz-public-offline-score-v1";

function readSnapshot() {
  try {
    const raw = localStorage.getItem(
      STORAGE_KEY
    );

    return raw
      ? JSON.parse(raw)
      : null;
  } catch {
    return null;
  }
}

function createSnapshot(match, balls) {
  if (
    !match ||
    !Number.isInteger(match.lastSeq) ||
    !Number.isFinite(match.runs) ||
    !Number.isFinite(match.wickets) ||
    !Number.isFinite(match.legalBalls)
  ) {
    return null;
  }

  const recent = (balls ?? [])
    .slice()
    .sort((a, b) => b.seq - a.seq)
    .slice(0, 10);

  return {
    matchId: match.matchId,

    title: match.title,

    battingTeam: match.battingTeam,

    innings: match.innings,

    runs: match.runs,

    wickets: match.wickets,

    legalBalls: match.legalBalls,

    lastSeq: match.lastSeq,

    // Time of the latest saved delivery
    savedAt:
      recent[0]?.createdAt || match.updatedAt,

    recent: recent.map((ball) => ({
      seq: ball.seq,
      over: ball.over,
      ball: ball.ball,
      batter: ball.batter,
      totalRuns: ball.totalRuns,
      wicket: ball.wicket,
      commentary: ball.commentary,
    })),
  };
}

export default function useOfflineScorecard(
  match,
  balls,
  status
) {
  const [online, setOnline] =
    useState(navigator.onLine);

  // Used only when no match is loaded in this tab
  const [storedSnapshot] =
    useState(readSnapshot);

  const snapshot = useMemo(
    () =>
      createSnapshot(match, balls) ||
      storedSnapshot,

    [match, balls, storedSnapshot]
  );

  useEffect(() => {
    const goOnline = () =>
      setOnline(true);

    const goOffline = () =>
      setOnline(false);

    window.addEventListener(
      "online",
      goOnline
    );

    window.addEventListener(
      "offline",
      goOffline
    );

    return () => {
      window.removeEventListener(
        "online",
        goOnline
      );

      window.removeEventListener(
        "offline",
        goOffline
      );
    };
  }, []);

  useEffect(() => {
    if (!snapshot) {
      return;
    }

    try {
      localStorage.setItem(
        STORAGE_KEY,

        JSON.stringify(snapshot)
      );
    } catch {
      // Storage may be disabled or full.
    }
  }, [snapshot]);

  return {
    offline:
      !online || status === "offline",

    snapshot,
  };
}
