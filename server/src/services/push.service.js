import * as webpush from "web-push";

import PushSubscription from
  "../models/PushSubscription.js";

import matchEvents from "./matchEvents.js";

const BATCH_SIZE = 8;
const MAX_QUEUE_SIZE = 20;
const MAX_EVENT_AGE_MS = 60_000;

let publicKey = null;

let running = false;
let pushJob = null;

const queue = [];

export function configurePush() {
  const {
    VAPID_SUBJECT,
    VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY,
  } = process.env;

  if (
    !VAPID_SUBJECT ||
    !VAPID_PUBLIC_KEY ||
    !VAPID_PRIVATE_KEY
  ) {
    console.warn(
      "[Push] Disabled: missing VAPID configuration"
    );

    return;
  }

  try {
    webpush.setVapidDetails(
      VAPID_SUBJECT,
      VAPID_PUBLIC_KEY,
      VAPID_PRIVATE_KEY
    );

    publicKey = VAPID_PUBLIC_KEY;
  } catch {
    console.error(
      "[Push] Invalid VAPID configuration"
    );
  }
}

export function getPushPublicKey() {
  return publicKey;
}

export function normalizeEndpoint(endpoint) {
  if (
    typeof endpoint !== "string" ||
    endpoint.length > 2048
  ) {
    return null;
  }

  try {
    const url = new URL(endpoint);

    const host = url.hostname;

    const trustedHost =
      host === "fcm.googleapis.com" ||
      host === "updates.push.services.mozilla.com" ||
      host === "web.push.apple.com" ||
      host.endsWith(".push.apple.com") ||
      host.endsWith(".notify.windows.com");

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.hash ||
      (url.port && url.port !== "443") ||
      !trustedHost
    ) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

export function validatePushSubscription(
  subscription
) {
  const endpoint =
    normalizeEndpoint(
      subscription?.endpoint
    );

  const p256dh =
    subscription?.keys?.p256dh;

  const auth =
    subscription?.keys?.auth;

  if (
    !endpoint ||
    typeof p256dh !== "string" ||
    typeof auth !== "string" ||
    !/^[A-Za-z0-9_-]{1,100}={0,2}$/.test(p256dh) ||
    !/^[A-Za-z0-9_-]{1,40}={0,2}$/.test(auth)
  ) {
    return null;
  }

  const publicBytes =
    Buffer.from(p256dh, "base64url");

  const authBytes =
    Buffer.from(auth, "base64url");

  if (
    publicBytes.length !== 65 ||
    publicBytes[0] !== 4 ||
    authBytes.length !== 16
  ) {
    return null;
  }

  return {
    endpoint,

    keys: {
      p256dh,
      auth,
    },
  };
}

async function sendOne(
  subscription,
  payload
) {
  try {
    await webpush.sendNotification(
      {
        endpoint:
          subscription.endpoint,

        keys:
          subscription.keys,
      },

      payload,

      {
        TTL: 60,
        urgency: "high",
        timeout: 5000,
      }
    );
  } catch (error) {
    // Expired or revoked browser subscription.
    if (
      error.statusCode === 404 ||
      error.statusCode === 410
    ) {
      await PushSubscription.deleteOne({
        _id: subscription._id,
      });
    }

    // Do not log secret subscription URLs.
  }
}

async function sendForWicket(
  { ball, queuedAt }
) {
  const payload = JSON.stringify({
    title: "Wicket! 🏏",

    body:
      `${ball.battingTeam} ` +
      `${ball.scoreAfter.runs}/` +
      `${ball.scoreAfter.wickets}. ` +
      `Wicket recorded on the latest delivery.`,

    seq: ball.seq,
  });

  const cursor =
    PushSubscription.find({
      matchId: ball.matchId,
    })
      .lean()
      .cursor();

  let batch = [];

  try {
    for await (
      const subscription of cursor
    ) {
      if (
        !running ||
        Date.now() - queuedAt >
          MAX_EVENT_AGE_MS
      ) {
        break;
      }

      batch.push(subscription);

      if (batch.length === BATCH_SIZE) {
        await Promise.allSettled(
          batch.map((item) =>
            sendOne(item, payload)
          )
        );

        batch = [];
      }
    }

    if (
      running &&
      batch.length &&
      Date.now() - queuedAt <=
        MAX_EVENT_AGE_MS
    ) {
      await Promise.allSettled(
        batch.map((item) =>
          sendOne(item, payload)
        )
      );
    }
  } finally {
    await cursor.close();
  }
}

function pumpQueue() {
  if (!running || pushJob) {
    return;
  }

  pushJob = Promise.resolve()
    .then(async () => {
      while (
        running &&
        queue.length
      ) {
        const item =
          queue.shift();

        if (
          Date.now() - item.queuedAt >
          MAX_EVENT_AGE_MS
        ) {
          continue;
        }

        await sendForWicket(item);
      }
    })
    .catch((error) => {
      console.error(
        "[Push] Worker error:",
        error.message
      );
    })
    .finally(() => {
      pushJob = null;

      if (
        running &&
        queue.length
      ) {
        pumpQueue();
      }
    });
}

function handleBall(ball) {
  if (
    !running ||
    !ball.wicket
  ) {
    return;
  }

  if (
    queue.length >=
    MAX_QUEUE_SIZE
  ) {
    queue.shift();
  }

  queue.push({
    ball,
    queuedAt: Date.now(),
  });

  pumpQueue();
}

export function startWicketPush() {
  if (!publicKey || running) {
    return;
  }

  running = true;

  matchEvents.on(
    "ball",
    handleBall
  );

  console.log(
    "[Push] Wicket worker started"
  );
}

export async function stopWicketPush() {
  running = false;

  matchEvents.off(
    "ball",
    handleBall
  );

  queue.length = 0;

  await pushJob;
}
