// The shop opens at midnight Ghana time (= UTC) on 10 December 2026. Until then the storefront
// shows a countdown and the studio refuses to start payments, unless the request carries the
// preview key (RMS_PREVIEW_KEY on the studio). Keep this file identical in rms-admin/shared and
// rms-app/src/shared: the server locks checkout from it and the storefront counts down to it.

export const launchAt = Date.parse("2026-12-10T00:00:00.000Z");

export const launched = (now = Date.now()) => now >= launchAt;

/** Header the storefront sends with a saved preview key. */
export const previewHeader = "x-rms-preview";
