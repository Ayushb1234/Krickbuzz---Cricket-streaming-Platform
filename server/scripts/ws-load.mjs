import assert from "node:assert/strict";

import {
  getJSON,
  getMatchSnapshot,
  calibrateClock,
  openProbe,
  closeProbe,
  waitUntil,
} from "./ws-probe.mjs";

const BASE =
  process.env.TEST_BASE_URL ||
  "http://localhost:5000";

const CLIENTS = Number(
  process.env.CLIENTS || 50
);

const BALLS = Number(
  process.env.BALLS || 10
);

assert.ok(
  Number.isInteger(CLIENTS) &&
    CLIENTS >= 1 &&
    CLIENTS <= 100
);

assert.ok(
  Number.isInteger(BALLS) &&
    BALLS >= 1 &&
    BALLS <= 50
);

function percentile(values, fraction) {
  const sorted = [...values].sort(
    (a, b) => a - b
  );

  const index = Math.max(
    0,

    Math.ceil(
      sorted.length * fraction
    ) - 1
  );

  return sorted[index];
}

async function main() {
  const probes = [];

  try {
    console.log(
      `Testing ${BASE}`
    );

    const health = await getJSON(
      BASE,
      "/api/health"
    );

    assert.equal(
      health.status,
      "ok"
    );

    const clock =
      await calibrateClock(BASE);

    console.log(
      "Clock calibration:",
      clock
    );

    const match =
      await getMatchSnapshot(BASE);

    for (
      let i = 0;
      i < CLIENTS;
      i++
    ) {
      probes.push(
        openProbe(
          BASE,
          match.lastSeq,
          `fan-${i + 1}`
        )
      );
    }

    await waitUntil(
      () =>
        probes.every(
          (probe) => probe.ready
        ),

      probes
    );

    console.log(
      `${CLIENTS} clients are connected and replay is complete`
    );

    // Only test balls generated after
    // every client has completed replay.
    const startSeq =
      Math.max(
        ...probes.map(
          (probe) => probe.lastSeq
        )
      ) + 1;

    const sequences = Array.from(
      { length: BALLS },

      (_, index) =>
        startSeq + index
    );

    const endSeq =
      sequences[sequences.length - 1];

    await waitUntil(
      () =>
        probes.every(
          (probe) =>
            probe.lastSeq >= endSeq
        ),

      probes,

      (BALLS + 1) * 4000 + 15_000
    );

    const latencies = [];
    const spreads = [];

    let deliveries = 0;

    for (const seq of sequences) {
      const frames = probes.map(
        (probe) => {
          const frame =
            probe.frames.get(seq);

          assert.ok(
            frame,
            `${probe.name} missed ball ${seq}`
          );

          return frame;
        }
      );

      const arrivalTimes =
        frames.map(
          (frame) =>
            frame.monotonicTime
        );

      const spread =
        Math.max(...arrivalTimes) -
        Math.min(...arrivalTimes);

      spreads.push(spread);

      for (const frame of frames) {
        const broadcastAt =
          frame.event.broadcastAt;

        assert.ok(
          Number.isFinite(broadcastAt),

          "Live event missing broadcastAt"
        );

        const estimate =
          frame.receivedAt -
          broadcastAt +
          clock.offset;

        latencies.push(estimate);

        deliveries++;
      }
    }

    const maxLatency =
      Math.max(...latencies);

    const uncertainty =
      clock.rtt / 2;

    const latencyUpperBound =
      Math.max(
        0,
        maxLatency + uncertainty
      );

    const report = {
      clients: CLIENTS,
      balls: BALLS,

      expectedDeliveries:
        CLIENTS * BALLS,

      receivedDeliveries:
        deliveries,

      deliveryRate:
        `${(
          deliveries /
          (CLIENTS * BALLS) *
          100
        ).toFixed(2)}%`,

      estimatedP50Ms:
        percentile(
          latencies,
          0.50
        ).toFixed(2),

      estimatedP95Ms:
        percentile(
          latencies,
          0.95
        ).toFixed(2),

      estimatedP99Ms:
        percentile(
          latencies,
          0.99
        ).toFixed(2),

      estimatedMaxMs:
        maxLatency.toFixed(2),

      clockUncertaintyMs:
        uncertainty.toFixed(2),

      estimatedMaxUpperBoundMs:
        latencyUpperBound.toFixed(2),

      maximumFanoutSpreadMs:
        Math.max(
          ...spreads
        ).toFixed(2),
    };

    console.table(report);

    assert.equal(
      deliveries,
      CLIENTS * BALLS
    );

    assert.ok(
      latencyUpperBound <= 1000,

      "Could not demonstrate delivery to all clients within 1 second"
    );

    console.log(
      "PASS: load test completed"
    );
  } finally {
    probes.forEach(closeProbe);
  }
}

main().catch((error) => {
  console.error(
    "FAIL:",
    error.message
  );

  process.exitCode = 1;
});
