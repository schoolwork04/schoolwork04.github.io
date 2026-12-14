// SHIM PART - Audio and recording indicators, mute. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
  var realRegP = null;
  // audio + recording indicators, tab mute
  var MUTED = false, mutedByUs = [], streams = [], ctxs = [], lastMedia = "";
  function mediaEls() { return [].slice.call(document.querySelectorAll("audio,video")); }
  function applyMute() {
    mediaEls().forEach(function (m) { if (!m.muted) { m.muted = true; mutedByUs.push(m); } });
    ctxs.forEach(function (c) { try { c.suspend(); } catch (e) {} });
  }
  try {
    var md = navigator.mediaDevices;
    if (md && md.getUserMedia) { var gum = md.getUserMedia.bind(md); md.getUserMedia = function (c) { return gum(c).then(function (s) { streams.push({ s: s, d: 0 }); return s; }); }; }
    if (md && md.getDisplayMedia) { var gdm = md.getDisplayMedia.bind(md); md.getDisplayMedia = function (c) { return gdm(c).then(function (s) { streams.push({ s: s, d: 1 }); return s; }); }; }
  } catch (e) {}
  ["AudioContext", "webkitAudioContext"].forEach(function (n) {
    var O = window[n];
    if (!O) return;
    var W = function (o) { var c = o === undefined ? new O() : new O(o); ctxs.push(c); if (MUTED) { try { c.suspend(); } catch (e) {} } return c; };
    W.prototype = O.prototype;
    window[n] = W;
  });
  document.addEventListener("play", function () { if (MUTED) applyMute(); }, true);
  setInterval(function () {
    if (MUTED) applyMute();
    var a = mediaEls().some(function (m) {
      var snd = !m.muted || mutedByUs.indexOf(m) >= 0;
      var hasA = m.tagName === "AUDIO" || !("webkitAudioDecodedByteCount" in m) || m.webkitAudioDecodedByteCount > 0;
      return !m.paused && !m.ended && m.readyState > 2 && m.volume > 0 && snd && hasA;
    });
    var r = { mic: 0, cam: 0, screen: 0 };
    streams = streams.filter(function (x) { return x.s.getTracks().some(function (t) { return t.readyState === "live"; }); });
    streams.forEach(function (x) { x.s.getTracks().forEach(function (t) { if (t.readyState !== "live") return; if (x.d) r.screen = 1; else if (t.kind === "audio") r.mic = 1; else r.cam = 1; }); });
    var k = a + "|" + r.mic + r.cam + r.screen;
    if (k !== lastMedia) { lastMedia = k; toParent({ type: "px-media", audio: a, rec: r }); }
  }, 700);
