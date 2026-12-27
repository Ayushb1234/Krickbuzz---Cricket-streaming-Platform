import { test } from "node:test";

import assert from "node:assert/strict";

import {
  sleep,
  getMatchSnapshot,
  openProbe,
  closeProbe,
  waitUntil,
} from "../scripts/ws-probe.mjs";

const BASE =
  process.env.TEST_BASE_URL;

test(
  "Disconnected fan receives every missed ball before live updates",

  {
    skip: !BASE,
    timeout: 90_000,
  },

  async () => {
    let first;
    let reconnected;

    try {
      const initial =
        await getMatchSnapshot(BASE);

      first = openProbe(
        BASE,
        initial.lastSeq,
        "original-client"
      );

      await waitUntil(
        () =>
          first.ready &&
          first.lastSeq >
            initial.lastSeq,

        [first]
      );

      const lastSeen =
        first.lastSeq;

      closeProbe(first);

      console.log(
        `Disconnected at sequence ${lastSeen}`
      );

      let offlineWatermark =
        lastSeen;

      const startedAt = Date.now();

      // Wait until at least three deliveries
      // were committed while disconnected.
      while (
        offlineWatermark < lastSeen + 3
      ) {
        if (
          Date.now() - startedAt >
          30_000
        ) {
          throw new Error(
            "Demo simulator is not advancing"
          );
        }

        await sleep(500);

        const match =
          await getMatchSnapshot(BASE);

        offlineWatermark =
          match.lastSeq;
      }

      reconnected = openProbe(
        BASE,
        lastSeen,
        "reconnected-client"
      );

      await waitUntil(
        () => reconnected.ready,

        [reconnected]
      );

      for (
        let seq = lastSeen + 1;
        seq <= offlineWatermark;
        seq++
      ) {
        assert.ok(
          reconnected.beforeReady.has(seq),

          `Missing replay before ready: ${seq}`
        );
      }

      const replayFinishedAt =
        reconnected.lastSeq;

      // Also verify live delivery resumes.
      await waitUntil(
        () =>
          reconnected.lastSeq >
          replayFinishedAt,

        [reconnected],

        15_000
      );

      assert.equal(
        reconnected.error,
        null
      );

      console.log(
        "Replay verified:",

        {
          lastSeen,
          offlineWatermark,

          missedBalls:
            offlineWatermark - lastSeen,

          currentSeq:
            reconnected.lastSeq,
        }
      );
    } finally {
      if (first) {
        closeProbe(first);
      }

      if (reconnected) {
        closeProbe(reconnected);
      }
    }
  }
);
