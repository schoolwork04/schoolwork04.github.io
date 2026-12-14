// Ad and tracker host lists. adKind(host) says "ads", "trk" or "" for a hostname.

export const AD_HOSTS = "doubleclick.net googlesyndication.com googleadservices.com googletagservices.com adservice.google.com pagead2.googlesyndication.com amazon-adsystem.com adnxs.com adsrvr.org taboola.com outbrain.com criteo.com criteo.net rubiconproject.com pubmatic.com openx.net casalemedia.com indexww.com 33across.com moatads.com adform.net advertising.com adcolony.com applovin.com unityads.unity3d.com smartadserver.com sharethrough.com teads.tv yieldmo.com triplelift.com bidswitch.net mathtag.com media.net contextweb.com lijit.com sovrn.com spotxchat.com spotx.tv improvedigital.com revcontent.com mgid.com zemanta.com adsafeprotected.com serving-sys.com sizmek.com flashtalking.com adroll.com rlcdn.com bluekai.com demdex.net everesttech.net adtechus.com yahoo-ads.com ads.yahoo.com popads.net popcash.net propellerads.com exoclick.com juicyads.com trafficjunky.net adsterra.com clickadu.com hilltopads.net onclickads.net ad.gt adskeeper.com richaudience.com seedtag.com 360yield.com gumgum.com connatix.com primis.tv adthrive.com mediavine.com ezoic.net ezodn.com carbonads.com buysellads.com adblade.com pagead.l.google.com ads.linkedin.com ads.twitter.com ads.pinterest.com ads.tiktok.com analytics.tiktok.com";
export const TRK_HOSTS = "google-analytics.com googletagmanager.com scorecardresearch.com quantserve.com quantcount.com chartbeat.com chartbeat.net hotjar.com hotjar.io mixpanel.com amplitude.com segment.io segment.com fullstory.com mouseflow.com crazyegg.com luckyorange.com heap.io heapanalytics.com newrelic.com nr-data.net bugsnag.com sentry-cdn.com hs-analytics.net hs-scripts.com marketo.net munchkin.marketo.net pardot.com omtrdc.net 2o7.net adobedtm.com branch.io appsflyer.com adjust.com kochava.com comscore.com imrworldwide.com nielsen.com krxd.net tapad.com liadm.com id5-sync.com permutive.com parsely.com pingdom.net stats.wp.com clarity.ms px.ads.linkedin.com bat.bing.com snap.licdn.com ct.pinterest.com analytics.twitter.com optimizely.com vwo.com abtasty.com tealiumiq.com tiqcdn.com ensighten.com mookie1.com mc.yandex.ru";
export const AD_SETS = (() => { const m = new Map(); for (const h of AD_HOSTS.split(" ")) m.set(h, "ads"); for (const h of TRK_HOSTS.split(" ")) m.set(h, "trk"); return m; })();
// ad / tracker host? walks up the domain (a.b.example.com -> b.example.com -> example.com)
export function adKind(host) {
  let h = String(host || "").toLowerCase();
  while (h) {
    const k = AD_SETS.get(h);
    if (k) return k;
    const i = h.indexOf(".");
    if (i < 0) break;
    h = h.slice(i + 1);
  }
  return "";
}
