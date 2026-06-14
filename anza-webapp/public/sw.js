// Service worker logs appear in the SW inspector, not the page console.
// Easiest: open in a new tab: chrome://inspect/#service-workers
// Then click "inspect" under your localhost service worker to open its console.

function parseUsernameFromTitle(title) {
  // console.log("[SW] parseUsernameFromTitle called", { title: title });
  if (!title || typeof title !== "string") {
    // console.log("[SW] parseUsernameFromTitle: empty/invalid title, returning      ''");
    return "";
  }
  var match = title.trim().split(/\s+/);
  var result = match.length ? match[0].toLowerCase() : "";
  // console.log("[SW] parseUsernameFromTitle result", { result: result });
  return result;
}

self.addEventListener("install", function () {
  // Activate updated SW immediately (no waiting for tab close).
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", function (event) {
  if (event && event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("push", function (event) {
  // console.log("[SW] push event received", { event: event });

  var payload = event.data?.json() || {};
  // console.log("[SW] push payload parsed", { payload: payload });

  var data = payload.data || payload;
  var target = data.target || (payload.data && payload.data.target);
  var username = data.username || parseUsernameFromTitle(payload.title);
  var title = payload.title || "New Notification";
  var body = payload.body || "";
  var trustToken = data.trustToken;

  // console.log("[SW] push parsed data", {
  //   target: target,
  //   username: username,
  //   title: title,
  //   body: body,
  //   targetType: data.targetType,
  // });

  var notificationOptions = {
    body: body,
    icon: payload.icon || "https://myanza.com/assets/192.png",
    badge: payload.badge || "https://myanza.com/assets/72.png",
    data: {
      target: target,
      username: username,
      targetType: data.targetType,
      type: data.type,
      trustToken: trustToken,
    },
  };
  // console.log("[SW] showing notification", { title: title, options: notificationOptions });

  event.waitUntil(
    self.registration.showNotification(title, notificationOptions).then(
      function () {
        // console.log("[SW] notification shown successfully");
      },
      function (err) {
        // console.error("[SW] notification show failed", err);
      }
    )
  );
});

self.addEventListener("notificationclick", function (event) {
  // console.log("[SW] notificationclick", { event: event, notification: event.notification });

  event.notification.close();

  var notificationData = event.notification.data;
  // console.log("[SW] notificationclick data", { notificationData: notificationData });

  if (!notificationData) {
    // console.log("[SW] notificationclick: no data, exiting");
    return;
  }

  var target = notificationData.target;
  var username = notificationData.username;
  var targetType = notificationData.targetType;
  var notifType = notificationData.type;
  var trustToken = notificationData.trustToken;
  var baseUrl = self.registration.scope.replace(/\/$/, "");
  // console.log("[SW] notificationclick parsed", {
  //   target: target,
  //   username: username,
  //   targetType: targetType,
  //   type: notifType,
  //   baseUrl: baseUrl,
  // });

  // New device login approval
  if (trustToken) {
    var reviewUrl = baseUrl + "/security/new-device?token=" + encodeURIComponent(trustToken);
    event.waitUntil(
      clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then(function (clientList) {
          // Prefer focusing an existing tab and messaging it (no full refresh).
          for (var i = 0; i < clientList.length; i++) {
            var client = clientList[i];
            try {
              var url = new URL(client.url);
              // Same origin as SW scope
              if (url.origin === new URL(baseUrl).origin) {
                if ("focus" in client) client.focus();
                try {
                  if ("postMessage" in client) {
                    client.postMessage({
                      type: "OPEN_NEW_DEVICE_REVIEW",
                      trustToken: trustToken,
                    });
                    return;
                  }
                } catch (e) {}
              }
            } catch (e) {}
          }
          return clients.openWindow(reviewUrl);
        })
    );
    return;
  }

  // ENTITY_FOLLOWED + USER -> open profile of that user
  if (targetType === "USER" && notifType === "ENTITY_FOLLOWED" && target) {
    var profileUrl = baseUrl + "/profile/" + target;
    // console.log("[SW] opening profile URL (ENTITY_FOLLOWED)", { profileUrl: profileUrl });
    event.waitUntil(clients.openWindow(profileUrl));
    return;
  }

  // CHAT -> open specific conversation
  if (targetType === "CHAT" && target) {
    var chatUrl = baseUrl + "/messages/" + target;
    // console.log("[SW] opening chat URL", { chatUrl: chatUrl });
    event.waitUntil(clients.openWindow(chatUrl));
    return;
  }

  // POST_CREATED -> open post (username/status/slug)
  if (target && username) {
    // console.log("[SW] opening post URL new Url", { username: username, target: target });
    var postUrl = baseUrl + "/" + username + "/status/" + target;
    // console.log("[SW] opening post URL", { postUrl: postUrl });
    event.waitUntil(clients.openWindow(postUrl));
  } else if (typeof notificationData === "string") {
    // console.log("[SW] opening data as URL (string)", { url: notificationData });
    event.waitUntil(clients.openWindow(notificationData));
  } else {
    // console.log("[SW] notificationclick: missing target or username, not opening");
  }
});
  