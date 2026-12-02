(function () {
  'use strict';

  // Keep the upstream TizenTube features, but pin the exact userscript release.
  var ORIGINAL_USERSCRIPT =
    'https://cdn.jsdelivr.net/npm/@foxreis/tizentube@1.15.2/dist/userScript.js';
  var SPONSORBLOCK_API = 'https://sponsor.ajay.app/api';

  var activeVideoId = '';
  var lastEnabled = null;
  var segments = [];
  var video = null;
  var scheduledTimer = null;
  var scheduledKey = '';
  var videoPoller = null;
  var requestGeneration = 0;

  function readConfig() {
    try {
      var raw = window.localStorage.getItem('ytaf-configuration') ||
        window.localStorage['ytaf-configuration'];
      return raw ? JSON.parse(raw) : {};
    } catch (error) {
      console.warn('[TizenTube SponsorBlock] Could not read settings', error);
      return {};
    }
  }

  function isSponsorAutoSkipEnabled() {
    var config = readConfig();
    return config.enableSponsorBlock !== false &&
      config.enableSponsorBlockSponsor !== false;
  }

  // Sponsor segments are automatic in this patch. Remove an old manual-only
  // sponsor selection before the upstream TizenTube script reads its config.
  function normalizeManualSponsorSetting() {
    try {
      var config = readConfig();
      if (Array.isArray(config.sponsorBlockManualSkips)) {
        config.sponsorBlockManualSkips = config.sponsorBlockManualSkips.filter(function (category) {
          return category !== 'sponsor';
        });
        window.localStorage.setItem('ytaf-configuration', JSON.stringify(config));
      }
    } catch (error) {
      console.warn('[TizenTube SponsorBlock] Could not normalize manual settings', error);
    }
  }

  // TizenTube's own tiny SHA-256 implementation. Video IDs are ASCII strings.
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    var mathPow = Math.pow;
    var maxWord = mathPow(2, 32);
    var lengthProperty = 'length';
    var i;
    var j;
    var result = '';
    var words = [];
    var asciiBitLength = ascii[lengthProperty] * 8;
    var hash = sha256.h = sha256.h || [];
    var k = sha256.k = sha256.k || [];
    var primeCounter = k[lengthProperty];
    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii[lengthProperty] % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii[lengthProperty]; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
    words[words[lengthProperty]] = asciiBitLength;
    for (j = 0; j < words[lengthProperty];) {
      var w = words.slice(j, j += 16);
      var oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15];
        var w2 = w[i - 2];
        var a = hash[0];
        var e = hash[4];
        var temp1 = hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ ((~e) & hash[6])) +
          k[i] +
          (w[i] = (i < 16) ? w[i] : (
            w[i - 16] +
            (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
            w[i - 7] +
            (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var byteValue = (hash[i] >> (j * 8)) & 255;
        result += (byteValue < 16 ? '0' : '') + byteValue.toString(16);
      }
    }
    return result;
  }

  function getVideoId() {
    var hash = window.location.hash || '';
    var match = /[?&]v=([^&]+)/.exec(hash);
    if (!match) return '';
    try {
      return decodeURIComponent(match[1]);
    } catch (_) {
      return match[1];
    }
  }

  function clearScheduledSkip() {
    if (scheduledTimer !== null) {
      clearTimeout(scheduledTimer);
      scheduledTimer = null;
    }
    scheduledKey = '';
  }

  function fetchSponsorSegments(videoId) {
    var generation = ++requestGeneration;
    var prefix = sha256(videoId).substring(0, 4);
    if (!prefix) return Promise.resolve([]);

    var categories = encodeURIComponent(JSON.stringify(['sponsor']));
    var url = SPONSORBLOCK_API + '/skipSegments/' + prefix + '?categories=' + categories;

    return window.fetch(url).then(function (response) {
      if (!response.ok) throw new Error('SponsorBlock API HTTP ' + response.status);
      return response.json();
    }).then(function (results) {
      if (generation !== requestGeneration || videoId !== activeVideoId) return [];
      var match = Array.isArray(results) ? results.find(function (item) {
        return item && item.videoID === videoId;
      }) : null;
      var found = match && Array.isArray(match.segments) ? match.segments : [];
      return found.filter(function (segment) {
        return segment && segment.category === 'sponsor' &&
          Array.isArray(segment.segment) &&
          segment.segment.length >= 2 &&
          isFinite(segment.segment[0]) &&
          isFinite(segment.segment[1]) &&
          segment.segment[1] > segment.segment[0];
      });
    }).catch(function (error) {
      if (generation === requestGeneration) {
        console.warn('[TizenTube SponsorBlock] Segment lookup failed', error);
      }
      return [];
    });
  }

  function getNextSponsorSegment(currentTime) {
    var next = segments.filter(function (segment) {
      return segment.segment[1] > currentTime + 0.05;
    }).sort(function (a, b) {
      return a.segment[0] - b.segment[0];
    });
    return next.length ? next[0] : null;
  }

  function scheduleSponsorSkip() {
    if (!isSponsorAutoSkipEnabled() || !activeVideoId || !video ||
        video.paused || !segments.length || !isFinite(video.currentTime)) {
      clearScheduledSkip();
      return;
    }

    var currentTime = video.currentTime;
    var segment = getNextSponsorSegment(currentTime);
    if (!segment) {
      clearScheduledSkip();
      return;
    }

    var start = segment.segment[0];
    var end = segment.segment[1];
    var key = segment.UUID || ('sponsor:' + start + ':' + end);

    // Keep the same timer alive. timeupdate fires frequently and must not
    // continually restart the countdown to the sponsor boundary.
    if (scheduledTimer !== null && scheduledKey === key) return;

    clearScheduledSkip();
    scheduledKey = key;
    var expectedVideo = video;
    var expectedVideoId = activeVideoId;

    scheduledTimer = setTimeout(function () {
      scheduledTimer = null;
      scheduledKey = '';

      if (video !== expectedVideo || activeVideoId !== expectedVideoId ||
          !isSponsorAutoSkipEnabled() || !video || video.paused) return;

      var playbackTime = video.currentTime;
      if (playbackTime >= end - 0.05 || playbackTime < start - 0.35) {
        scheduleSponsorSkip();
        return;
      }

      console.info('[TizenTube SponsorBlock] Skipping sponsor segment', start, end);
      if (video.duration - end < 1) {
        video.currentTime = Math.max(0, end - 1);
      } else {
        video.currentTime = end;
      }
      scheduleSponsorSkip();
    }, Math.max(0, (start - currentTime) * 1000));
  }

  function onVideoEvent() {
    scheduleSponsorSkip();
  }

  function bindVideo() {
    var nextVideo = document.querySelector('video');
    if (nextVideo !== video) {
      if (video) {
        video.removeEventListener('play', onVideoEvent);
        video.removeEventListener('pause', onVideoEvent);
        video.removeEventListener('timeupdate', onVideoEvent);
        video.removeEventListener('seeking', onVideoEvent);
        video.removeEventListener('seeked', onVideoEvent);
        video.removeEventListener('loadedmetadata', onVideoEvent);
      }
      video = nextVideo;
      clearScheduledSkip();
      if (video) {
        video.addEventListener('play', onVideoEvent);
        video.addEventListener('pause', onVideoEvent);
        video.addEventListener('timeupdate', onVideoEvent);
        video.addEventListener('seeking', onVideoEvent);
        video.addEventListener('seeked', onVideoEvent);
        video.addEventListener('loadedmetadata', onVideoEvent);
      }
    }
    scheduleSponsorSkip();
  }

  function syncVideo() {
    var nextId = getVideoId();
    var enabled = isSponsorAutoSkipEnabled();
    if (nextId !== activeVideoId || enabled !== lastEnabled) {
      activeVideoId = nextId;
      lastEnabled = enabled;
      segments = [];
      requestGeneration++;
      clearScheduledSkip();
      if (activeVideoId && enabled) {
        fetchSponsorSegments(activeVideoId).then(function (found) {
          if (activeVideoId && enabled === isSponsorAutoSkipEnabled()) {
            segments = found;
            scheduleSponsorSkip();
          }
        });
      }
    }
    bindVideo();
  }

  function startSponsorBlockFallback() {
    window.addEventListener('hashchange', syncVideo);
    window.addEventListener('popstate', syncVideo);
    syncVideo();
    if (videoPoller !== null) clearInterval(videoPoller);
    videoPoller = setInterval(syncVideo, 750);
    console.info('[TizenTube SponsorBlock] Automatic sponsor skipping enabled');
  }

  function loadUpstreamTizenTube() {
    normalizeManualSponsorSetting();
    var script = document.createElement('script');
    script.async = false;
    script.src = ORIGINAL_USERSCRIPT;
    script.onload = startSponsorBlockFallback;
    script.onerror = function () {
      console.error('[TizenTube] Could not load the pinned upstream userscript');
      startSponsorBlockFallback();
    };
    (document.head || document.documentElement).appendChild(script);
  }

  loadUpstreamTizenTube();
})();
