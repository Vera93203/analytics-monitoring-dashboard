export const trackingScript = `
(function() {
  if (window.__pa_loaded) return;
  window.__pa_loaded = true;

  var scriptTag = document.currentScript;
  var siteId = scriptTag ? scriptTag.getAttribute('data-site-id') || 'default' : 'default';
  var endpoint = scriptTag ? scriptTag.getAttribute('data-endpoint') || '/api/collect' : '/api/collect';

  // 1. Generate or retrieve permanent anonymous User ID
  var userId = localStorage.getItem('__pa_uid');
  if (!userId) {
    userId = 'u_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now().toString(36);
    localStorage.setItem('__pa_uid', userId);
  }

  // 2. Generate or retrieve Session ID (disappears when tab/browser closes)
  var sessionId = sessionStorage.getItem('__pa_sid');
  if (!sessionId) {
    sessionId = 's_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now().toString(36);
    sessionStorage.setItem('__pa_sid', sessionId);
  }

  // Helper to parse query parameters (UTM parameters)
  function getQueryParam(name) {
    var match = RegExp('[?&]' + name + '=([^&]*)').exec(window.location.search);
    return match && decodeURIComponent(match[1].replace(/\\+/g, ' '));
  }

  // 3. Heart of Ingestion Dispatcher
  function sendPayload(eventName, properties) {
    var referrer = document.referrer;
    var payload = {
      id: 'ev_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now().toString(36),
      siteId: siteId,
      n: eventName || 'pageview',
      u: window.location.href,
      r: referrer,
      uid: userId,
      sid: sessionId,
      t: new Date().toISOString(),
      ua: navigator.userAgent,
      utm_s: getQueryParam('utm_source') || undefined,
      utm_m: getQueryParam('utm_medium') || undefined,
      utm_c: getQueryParam('utm_campaign') || undefined,
      p: properties || {}
    };

    // Use navigator.sendBeacon if supported (non-blocking on unload), fallback to traditional fetch
    var dataString = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      var blob = new Blob([dataString], { type: 'application/json' });
      navigator.sendBeacon(endpoint, blob);
    } else {
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: dataString,
        keepalive: true
      }).catch(function() {});
    }
  }

  // Expose Global SDK API
  window.pa = {
    track: function(eventName, properties) {
      sendPayload(eventName, properties);
    }
  };

  // 4. Automated Tracking of standard actions
  // Pageview
  sendPayload('pageview');

  // SPA tracking support (History API wrapper)
  var originalPushState = history.pushState;
  if (originalPushState) {
    history.pushState = function() {
      originalPushState.apply(this, arguments);
      // Trigger short delay to allow DOM/Title updates
      setTimeout(function() {
        sendPayload('pageview');
      }, 50);
    };
  }

  var originalReplaceState = history.replaceState;
  if (originalReplaceState) {
    history.replaceState = function() {
      originalReplaceState.apply(this, arguments);
      setTimeout(function() {
        sendPayload('pageview');
      }, 50);
    };
  }

  window.addEventListener('popstate', function() {
    sendPayload('pageview');
  });

  // Track page exit intent (optional interaction)
  var exitTriggered = false;
  window.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'hidden' && !exitTriggered) {
      window.pa.track('page_exit_intent', { lastPath: window.location.pathname });
    }
  });

})();
`;
