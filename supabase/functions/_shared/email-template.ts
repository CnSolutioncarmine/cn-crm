// Shared email template renderer for CN Solution transactional emails.
// Uniform branding: navy header (#004A93), logo, corporate footer.

export const EMAIL_FROM = "CN Solution <no-reply@cnsolution.it>";
export const EMAIL_LOGO_URL = "https://crm.cnsolution.it/logo-cn-solution.png";
export const EMAIL_LOGO_WHITE_URL =
  "https://rfkvdqxtgozshtmypwis.supabase.co/storage/v1/object/public/company-logos/logo-cn-white.png";
export const APP_URL = "https://crm.cnsolution.it";
export const PORTAL_URL = "https://portale.cnsolution.it";

export interface RenderEmailOpts {
  title: string;
  preheader?: string;
  bodyHtml: string;
  ctaUrl?: string;
  ctaLabel?: string;
  accentColor?: string;
}

export function renderEmail(opts: RenderEmailOpts): string {
  const accent = opts.accentColor || "#004A93";
  const cta = opts.ctaUrl && opts.ctaLabel
    ? `<div style="text-align:center;margin:28px 0;">
         <a href="${opts.ctaUrl}" style="display:inline-block;background:${accent};color:#ffffff;text-decoration:none;padding:13px 28px;border-radius:8px;font-weight:600;font-size:14px;">${opts.ctaLabel}</a>
       </div>` : "";

  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#eef2f7;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
${opts.preheader ? `<div style="display:none;max-height:0;overflow:hidden;color:transparent;">${opts.preheader}</div>` : ""}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef2f7;padding:24px 12px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
      <tr>
        <td style="background:${accent};padding:24px 28px;text-align:center;">
          <img src="${EMAIL_LOGO_WHITE_URL}" alt="CN Solution" style="max-height:48px;max-width:200px;margin-bottom:8px;display:inline-block;" /><br/>
          <h1 style="color:#ffffff;margin:6px 0 0;font-size:18px;font-weight:600;letter-spacing:0.3px;">${opts.title}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;background:#F8FAFD;">
          ${opts.bodyHtml}
          ${cta}
        </td>
      </tr>
      <tr>
        <td style="background:#0b2444;padding:18px 24px;text-align:center;">
          <p style="color:#cbd5e1;font-size:11px;margin:0 0 4px;line-height:1.55;">
            <strong style="color:#ffffff;">CN SOLUTION S.R.L.</strong> &mdash; Viale della Resistenza 227, 80145 Napoli (NA)<br/>
            P.IVA 10553711218 &mdash; Tel. +39 366 715 7421<br/>
            <a href="mailto:amministrazione@cnsolution.it" style="color:#93c5fd;text-decoration:none;">amministrazione@cnsolution.it</a> &mdash;
            PEC: <a href="mailto:cnsolution@pec.it" style="color:#93c5fd;text-decoration:none;">cnsolution@pec.it</a> &mdash;
            <a href="https://www.cnsolution.it" style="color:#93c5fd;text-decoration:none;">www.cnsolution.it</a>
          </p>
          <p style="color:#64748b;font-size:10px;margin:6px 0 0;">Email automatica &mdash; non rispondere a questo indirizzo.</p>
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

export function escapeHtml(s: string | null | undefined): string {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export async function attachPdfFromUrl(url: string, filename = "rapportino.pdf") {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const buf = new Uint8Array(await r.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    const b64 = btoa(bin);
    return { filename, content: b64 };
  } catch (e) {
    console.warn("attachPdfFromUrl failed", url, e);
    return null;
  }
}