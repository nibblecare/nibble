/* Nibble service worker — handles incoming web pushes + click-to-focus. */

self.addEventListener("install", (event) => {
  // Take over from any previous SW immediately.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "Nibble", body: event.data ? event.data.text() : "" };
  }

  const title = data.title || "A message from baby 💗";
  const options = {
    body: data.body || "",
    icon: "/nibble-logo-200.png",
    badge: "/nibble-logo-200.png",
    tag: data.tag || "nibble-daily",
    // Replace previous notification with the same tag rather than stacking
    renotify: false,
    data: { url: data.url || "/dashboard" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/dashboard";

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      // If a Nibble tab is already open, focus it and navigate.
      for (const client of allClients) {
        if ("focus" in client) {
          try {
            await client.focus();
            if ("navigate" in client) await client.navigate(url);
            return;
          } catch {
            // fall through to open
          }
        }
      }
      // Otherwise open a new tab.
      if (self.clients.openWindow) {
        await self.clients.openWindow(url);
      }
    })(),
  );
});
