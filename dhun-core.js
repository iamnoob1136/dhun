/* DHUN core — helpers shared by index.html and bajao-style.html.
   Plain browser JS, no build step. Exposes one global: window.DHUN. */
(function (global) {
  'use strict';

  var VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

  /* True only for real YouTube hosts. "youtube.com.evil.example" must fail. */
  function isYouTubeHost(host) {
    host = String(host || '').toLowerCase();
    if (host === 'youtu.be') return true;
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') return true;
    return host.endsWith('.youtube.com') || host.endsWith('.youtube-nocookie.com');
  }

  /* Accepts a bare video id or a youtube.com / youtu.be / music.youtube.com link.
     Returns {type:'video', id, listId} | {type:'playlist', id, listId} | null. */
  function parseYouTubeLink(input) {
    var value = String(input || '').trim();
    if (!value) return null;
    if (VIDEO_ID.test(value)) return { type: 'video', id: value, listId: null };

    var url;
    try { url = new URL(value); } catch (e) { return null; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

    var host = url.hostname.toLowerCase();
    if (!isYouTubeHost(host)) return null;

    if (host === 'youtu.be') {
      var shortId = url.pathname.split('/').filter(Boolean)[0] || '';
      return VIDEO_ID.test(shortId) ? { type: 'video', id: shortId, listId: null } : null;
    }

    var videoId = url.searchParams.get('v');
    var listId = url.searchParams.get('list');
    if (videoId && VIDEO_ID.test(videoId)) {
      return { type: 'video', id: videoId, listId: listId || null };
    }
    if (listId) return { type: 'playlist', id: listId, listId: listId };

    var parts = url.pathname.split('/').filter(Boolean);
    if (['shorts', 'embed', 'live', 'v'].indexOf(parts[0]) !== -1 && VIDEO_ID.test(parts[1] || '')) {
      return { type: 'video', id: parts[1], listId: null };
    }
    return null;
  }

  /* mm:ss */
  function formatTime(seconds) {
    var s = Math.max(0, Math.floor(Number(seconds) || 0));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  var PLAYER_ERRORS = {
    2: 'Invalid YouTube link.',
    5: 'This video cannot play in the browser.',
    100: 'Video unavailable or private.',
    101: 'The owner does not allow embedded playback.',
    150: 'The owner does not allow embedded playback.',
    153: 'YouTube could not verify this page origin.'
  };
  function playerErrorMessage(code) {
    return PLAYER_ERRORS[code] || 'YouTube could not play this video. Try another result.';
  }

  /* On file:// the origin is "null" and the iframe API rejects the page, so
     the origin param is left out there. Served over http(s), it is sent. */
  function playerOrigin() {
    var o = global.location && global.location.origin;
    return o && o !== 'null' ? o : null;
  }

  var apiPromise = null;
  function loadYouTubeAPI() {
    if (global.YT && global.YT.Player) return Promise.resolve(global.YT);
    if (apiPromise) return apiPromise;
    apiPromise = new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        apiPromise = null;
        reject(new Error('YouTube player API did not load. Check your connection or content blockers.'));
      }, 15000);
      var previous = global.onYouTubeIframeAPIReady;
      global.onYouTubeIframeAPIReady = function () {
        if (typeof previous === 'function') previous();
        clearTimeout(timer);
        resolve(global.YT);
      };
      var script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = function () {
        clearTimeout(timer);
        apiPromise = null;
        reject(new Error('Could not load the YouTube player API.'));
      };
      document.head.appendChild(script);
    });
    return apiPromise;
  }

  /* Creates the official iframe player inside elementId.
     handlers: {onReady(event), onStateChange(event), onError(event, message)}
     Resolves with the player once it is ready; rejects if it errors first. */
  function createYouTubePlayer(elementId, handlers) {
    handlers = handlers || {};
    var ready = false;
    return loadYouTubeAPI().then(function (YT) {
      return new Promise(function (resolve, reject) {
        var vars = { autoplay: 0, controls: 1, playsinline: 1, rel: 0, enablejsapi: 1 };
        var origin = playerOrigin();
        if (origin) vars.origin = origin;
        new YT.Player(elementId, {
          width: '100%',
          height: '390',
          videoId: '',
          playerVars: vars,
          events: {
            onReady: function (e) {
              ready = true;
              if (handlers.onReady) handlers.onReady(e);
              resolve(e.target);
            },
            onStateChange: function (e) {
              if (handlers.onStateChange) handlers.onStateChange(e);
            },
            onError: function (e) {
              var message = playerErrorMessage(e.data);
              if (handlers.onError) handlers.onError(e, message);
              if (!ready) reject(new Error(message));
            }
          }
        });
      });
    });
  }

  /* YouTube Data API v3 search. Throws Error with the API's own message. */
  function searchYouTubeVideos(query, apiKey, options) {
    options = options || {};
    if (!query || !apiKey) return Promise.reject(new Error('A search query and a YouTube Data API key are required.'));
    var params = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      maxResults: String(options.maxResults || 12),
      regionCode: options.regionCode || 'IN',
      relevanceLanguage: options.relevanceLanguage || 'hi',
      videoEmbeddable: 'true',
      q: query,
      key: apiKey
    });
    return fetch('https://www.googleapis.com/youtube/v3/search?' + params.toString())
      .then(function (res) {
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (body) {
            var msg = body && body.error && body.error.message;
            throw new Error(msg || 'YouTube search failed (' + res.status + ').');
          });
        }
        return res.json();
      })
      .then(function (payload) {
        return (payload.items || []).map(function (item) {
          var id = item.id && item.id.videoId;
          var sn = item.snippet || {};
          var thumbs = sn.thumbnails || {};
          var thumb = (thumbs.medium || thumbs.high || thumbs.default || {}).url || '';
          return {
            videoId: id,
            title: sn.title || 'YouTube video',
            artist: sn.channelTitle || 'YouTube',
            thumbnail: thumb
          };
        }).filter(function (x) { return x.videoId; });
      });
  }

  global.DHUN = {
    parseYouTubeLink: parseYouTubeLink,
    isYouTubeHost: isYouTubeHost,
    formatTime: formatTime,
    playerErrorMessage: playerErrorMessage,
    loadYouTubeAPI: loadYouTubeAPI,
    createYouTubePlayer: createYouTubePlayer,
    searchYouTubeVideos: searchYouTubeVideos
  };
})(window);
