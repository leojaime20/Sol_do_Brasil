// Catalog validation guarantees that spotifyUrl is a Spotify track URL.
export function openScannedTrack(spotifyUrl: string) {
  const track = new URL(spotifyUrl);
  const agent = navigator.userAgent;
  const isAndroidChrome = /Android/.test(agent) && /Chrome\//.test(agent);
  const isIOS = /iPad|iPhone|iPod/.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  if (!isIOS && !isAndroidChrome) {
    window.location.assign(spotifyUrl);
    return;
  }

  const appUrl = isAndroidChrome
    ? `intent://${track.host}${track.pathname}#Intent;scheme=https;package=com.spotify.music;S.browser_fallback_url=${encodeURIComponent(spotifyUrl)};end`
    : `spotify:track:${track.pathname.slice('/track/'.length)}`;

  // If the browser ignores the app link, continue to the same track on the web.
  // Cancel on app switch or navigation so returning to the game stays in the game.
  const timer = window.setTimeout(() => {
    cancelFallback();
    if (!document.hidden) window.location.assign(spotifyUrl);
  }, 2200);

  function cancelFallback() {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', cancelFallback);
  }

  function onVisibilityChange() {
    if (document.hidden) cancelFallback();
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', cancelFallback);
  try {
    window.location.assign(appUrl);
  } catch {
    cancelFallback();
    window.location.assign(spotifyUrl);
  }
}
