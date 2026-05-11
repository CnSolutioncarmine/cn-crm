/**
 * Mappa brand stampante → home path della console web (EWS / TopAccess / Web Image Monitor).
 * Usato da `PrinterWebConsoleDialog` per pre-impostare l'URL iniziale evitando
 * di doverlo digitare a mano.
 */
const MAP: Array<{ match: RegExp; path: string }> = [
  { match: /epson/i,                          path: "/PRESENTATION/HTML/TOP/INDEX.HTML" },
  { match: /toshiba/i,                        path: "/?MAIN=TOPACCESS" },
  { match: /kyocera/i,                        path: "/startwlm/Start_Wlm.htm" },
  { match: /\bhp\b|hewlett[\s-]?packard/i,    path: "/hp/device/info_deviceStatus.html" },
  { match: /brother/i,                        path: "/general/status.html" },
  { match: /canon/i,                          path: "/portal_top.html" },
  { match: /xerox/i,                          path: "/properties/index.dhtml" },
  { match: /lexmark/i,                        path: "/cgi-bin/dynamic/topbar.html" },
  { match: /konica|minolta/i,                 path: "/wcd/system_device.xml" },
  { match: /ricoh|nashuatec|gestetner|lanier/i, path: "/web/guest/en/websys/webArch/getStatus.cgi" },
  { match: /samsung/i,                        path: "/sws/mainpage.sws" },
  { match: /oki/i,                            path: "/main.htm" },
  { match: /sharp/i,                          path: "/cgi-bin/menu.cgi" },
];

export function getPrinterHomePath(brand?: string | null, model?: string | null): string {
  const hay = `${brand || ""} ${model || ""}`.trim();
  if (!hay) return "/";
  const hit = MAP.find((m) => m.match.test(hay));
  return hit ? hit.path : "/";
}