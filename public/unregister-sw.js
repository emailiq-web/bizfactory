/* Désactive les anciens service workers et caches pour éviter un contenu périmé. */
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then(function (registrations) {
    registrations.forEach(function (registration) {
      registration.unregister();
    });
  });
}

if ("caches" in window) {
  caches.keys().then(function (names) {
    names.forEach(function (name) {
      caches.delete(name);
    });
  });
}
