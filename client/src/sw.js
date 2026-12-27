import {
  precacheAndRoute,
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
} from "workbox-precaching";

import {
  registerRoute,
  NavigationRoute,
} from "workbox-routing";

precacheAndRoute(
  self.__WB_MANIFEST
);

cleanupOutdatedCaches();

self.addEventListener(
  "install",

  () => {
    self.skipWaiting();
  }
);

self.addEventListener(
  "activate",

  (event) => {
    event.waitUntil(
      self.clients.claim()
    );
  }
);

// Allow the app shell to open offline.
registerRoute(
  new NavigationRoute(
    createHandlerBoundToURL(
      "/index.html"
    ),

    {
      denylist: [
        /^\/api(?:\/|$)/,
        /^\/ws(?:\/|$)/,
      ],
    }
  )
);

// Wicket notifications.
self.addEventListener(
  "push",

  (event) => {
    let payload;

    try {
      payload =
        event.data?.json() ?? {};
    } catch {
      payload = {};
    }

    event.waitUntil(
      self.registration.showNotification(
        payload.title ||
          "Krikbuzz Live",

        {
          body:
            payload.body ||
            "New match update",

          icon: "/icon-192.png",

          badge: "/icon-192.png",

          tag:
            payload.seq != null
              ? `wicket-${payload.seq}`
              : "match-update",
        }
      )
    );
  }
);

// Open or focus the cricket app
// when a notification is clicked.
self.addEventListener(
  "notificationclick",

  (event) => {
    event.notification.close();

    event.waitUntil(
      (async () => {
        const windows =
          await self.clients.matchAll({
            type: "window",
            includeUncontrolled: true,
          });

        for (const client of windows) {
          if (
            new URL(client.url).origin ===
            self.location.origin
          ) {
            return client.focus();
          }
        }

        return self.clients.openWindow("/");
      })()
    );
  }
);
