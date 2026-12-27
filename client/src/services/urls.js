const configuredAPI =
  import.meta.env.VITE_API_URL;

const defaultAPI =
  import.meta.env.DEV
    ? "http://localhost:5000/api"
    : `${window.location.origin}/api`;

export const API_BASE_URL = new URL(
  configuredAPI || defaultAPI,

  window.location.origin
)
  .href
  .replace(/\/+$/, "");

export function buildMatchSocketURL(
  matchId,
  since = 0
) {
  const apiOrigin =
    new URL(API_BASE_URL).origin;

  const configuredWS =
    import.meta.env.VITE_WS_URL;

  const url = new URL(
    configuredWS || "/ws",

    apiOrigin
  );

  if (url.protocol === "http:") {
    url.protocol = "ws:";
  }

  if (url.protocol === "https:") {
    url.protocol = "wss:";
  }

  url.searchParams.set(
    "matchId",
    matchId
  );

  url.searchParams.set(
    "since",
    String(since)
  );

  return url.href;
}
