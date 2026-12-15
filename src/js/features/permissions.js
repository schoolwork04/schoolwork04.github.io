// Site permissions (microphone, camera, location ...) for framed pages
"use strict";

// what framed sites may ask the browser for (the browser still shows its own prompt)
const PERMS = [
  ["mic", "Microphone", "microphone"], ["cam", "Camera", "camera"], ["loc", "Location", "geolocation"],
  ["screen", "Screen sharing", "display-capture"], ["clip", "Clipboard", "clipboard-read; clipboard-write"],
  ["motion", "Motion sensors", "accelerometer; gyroscope; magnetometer"], ["midi", "MIDI devices", "midi"],
  ["usb", "USB, serial, Bluetooth and HID devices", "usb; serial; bluetooth; hid"], ["fs", "Fullscreen", "fullscreen"],
  ["auto", "Autoplay", "autoplay"], ["drm", "Protected content (DRM)", "encrypted-media"],
  ["pip", "Picture in picture", "picture-in-picture"], ["wake", "Keep screen awake", "screen-wake-lock"],
  ["share", "Share", "web-share"], ["pay", "Payments", "payment"],
];
const allowAttr = () => PERMS.filter((p) => !S.perms || S.perms[p[0]] !== false).map((p) => p[2]).join("; ");
const applyAllow = () => tabs.forEach((t) => t.iframe && t.iframe.setAttribute("allow", allowAttr()));
