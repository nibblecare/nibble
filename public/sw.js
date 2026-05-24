/* Nibble service worker — handles Web Push notifications.
 *
 * Kept deliberately small: receive push, show notification, route the
 * click to the URL the server included in the payload.
 */

self.addEventListener("install", (event) => {
  // Activate immediately so users get notifications without waiting
  // for tabs to close.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_e) {
    payload = { title: "Nibble", body: event.data?.text() ?? "" };
  }

  const title = payload.title || "Nibble";
  const options = {
    body: payload.body || "",
    icon: "/nibble-logo-200.png",
    badge: "/favicon.png",
    tag: payload.tag || "nibble-default",
    data: { url: payload.url || "/dashboard" },
    requireInteraction: false,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/dashboard";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // If a Nibble tab is already open, focus it and navigate.
        for (const client of clientList) {
          if ("focus" in client) {
            client.focus();
            if ("navigate" in client) {
              client.navigate(targetUrl);
            }
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      }),
  );
});
