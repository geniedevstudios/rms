// Launch emails for everyone on the waitlist, scheduled by scripts/schedule-launch.mjs:
// "open" at midnight on 10 December and a gentle "reminder" at 9am the same morning.
// Same look as the invitation (invitation-mail.mjs).
import { offerDates, readProjectFile } from "./invitation-mail.mjs";

// Ghana time = GMT. launchAt matches rms-app/src/shared/launch.mjs.
export const launchAt = "2026-12-10T00:00:00.000Z";
export const launchWaves = {
  open: { at: launchAt, lateSend: true },
  reminder: { at: "2026-12-10T09:00:00.000Z", lateSend: false },
};

const site = "https://rivermindstyle.com";
const instagram = "https://www.instagram.com/rivermindstyle_/";

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character],
  );
}

const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "";

const copy = {
  open: {
    eyebrow: "THE INNER CIRCLE",
    headline: "The shop is open.",
    greeting: (first) => (first ? `The wait is over, ${first}.` : "The wait is over."),
    body: "You joined us before anyone else, so you're the first to know. The collection is ready for you.",
    codeIntro: "Enter it at checkout with this email address",
    preview: (offer) => (offer ? `The shop is open. Your ${offer.percent}% code is ready.` : "The shop is open. You're the first to know."),
    subject: (offer) => (offer ? `The shop is open. Your ${offer.percent}% code is ready` : "RIVERMINDSTYLE is open"),
  },
  reminder: {
    eyebrow: "THE SHOP IS OPEN",
    headline: "You haven't missed it.",
    greeting: (first) => (first ? `Good morning, ${first}.` : "Good morning."),
    body: "RIVERMINDSTYLE opened at midnight, and the collection is still waiting for you. If you've already shopped with us, thank you.",
    codeIntro: "Your code is still yours. Enter it at checkout with this email address",
    preview: (offer) => (offer ? `Your ${offer.percent}% code is still waiting for you.` : "The collection is waiting for you."),
    subject: (offer) => (offer ? `You haven't missed it: your ${offer.percent}% code is still waiting` : "You haven't missed it: RIVERMINDSTYLE is open"),
  },
};

/** offer: { code, percent, validFrom, validUntil } for members holding an unused code, else null. */
export function launchMessage({ name, offer = null, wave = "open" }) {
  const words = copy[wave] || copy.open;
  const first = firstName(name);
  const greeting = words.greeting(first);
  const body = words.body;
  const offerLine = offer
    ? `Your personal code ${offer.code} takes ${offer.percent}% off at checkout, ${offerDates(offer)}. Use it with this email address. One use, just for you.`
    : "";
  const year = new Date().getFullYear();
  const text = [
    "RIVERMINDSTYLE",
    "",
    words.headline,
    "",
    greeting,
    body,
    ...(offer ? ["", offerLine] : []),
    "",
    `Shop now: ${site}`,
    `Instagram: ${instagram}`,
    "",
    "You're receiving this because you joined the RIVERMINDSTYLE waitlist.",
  ].join("\n");
  const preview = words.preview(offer);
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(words.headline)}</title>
    <style>
      @media only screen and (max-width: 480px) {
        .email-shell { padding:0 !important; }
        .hero, .hero-link { height:200px !important; }
        .gutter { width:16px !important; }
        .panel-padding { padding:36px 16px 32px !important; }
        .headline { font-size:30px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:#f0efed;">
    <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(preview)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0efed;">
      <tr><td align="center" class="email-shell" style="padding:28px 12px;">
        <!--[if mso]><table role="presentation" width="600" align="center"><tr><td><![endif]-->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#f7f6f4;">
          <tr>
            <td class="hero" height="240" align="center" valign="middle" background="cid:invitation-hero" bgcolor="#ecd8d7" role="img" aria-label="RIVERMINDSTYLE" style="height:240px;background-color:#ecd8d7;background-image:url('cid:invitation-hero');background-position:center;background-size:cover;background-repeat:no-repeat;">
              <!--[if gte mso 9]><v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:600px;height:240px;"><v:fill type="frame" src="cid:invitation-hero" color="#ecd8d7" aspect="atleast" /><v:textbox inset="0,0,0,0"><![endif]-->
              <a href="${site}" aria-label="RIVERMINDSTYLE shop" class="hero-link" style="display:block;height:240px;text-decoration:none;">&nbsp;</a>
              <!--[if gte mso 9]></v:textbox></v:rect><![endif]-->
            </td>
          </tr>
          <tr><td>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td class="gutter" width="28" bgcolor="#ecd8d7" style="width:28px;">&nbsp;</td>
                <td height="32" bgcolor="#ffffff" style="height:32px;line-height:32px;">&nbsp;</td>
                <td class="gutter" width="28" bgcolor="#ecd8d7" style="width:28px;">&nbsp;</td>
              </tr>
              <tr>
                <td class="gutter" width="28" style="width:28px;">&nbsp;</td>
                <td class="panel-padding" bgcolor="#ffffff" style="padding:8px 32px 40px;">
                  <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:9px;font-weight:bold;letter-spacing:3px;text-align:center;color:#555149;">${words.eyebrow}</p>
                  <h1 class="headline" style="margin:12px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:36px;font-weight:normal;line-height:1.15;letter-spacing:-1px;color:#24231f;text-align:center;">${escapeHtml(words.headline)}</h1>
                  <p style="margin:18px auto 0;max-width:340px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#77746d;text-align:center;">${escapeHtml(greeting)} ${escapeHtml(body)}</p>${offer ? `
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:26px 0 0;border-top:1px solid #dedbd5;border-bottom:1px solid #dedbd5;"><tr><td align="center" style="padding:22px 8px;">
                    <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:9px;font-weight:bold;letter-spacing:3px;color:#555149;">YOUR CODE &nbsp;/&nbsp; ${offer.percent}% OFF</p>
                    <p style="margin:12px 0 0;font-family:'Courier New',Courier,monospace;font-size:22px;letter-spacing:3px;color:#24231f;">${escapeHtml(offer.code)}</p>
                    <p style="margin:12px auto 0;max-width:330px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.7;color:#77746d;">${words.codeIntro}, ${escapeHtml(offerDates(offer))}. One use, just for you.</p>
                  </td></tr></table>` : ""}
                  <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:28px auto 0;"><tr><td align="center" bgcolor="#252620" style="background:#252620;">
                    <a href="${site}" style="display:inline-block;padding:16px 46px;border:1px solid #252620;color:#ffffff;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:10px;letter-spacing:2px;">SHOP NOW</a>
                  </td></tr></table>
                </td>
                <td class="gutter" width="28" style="width:28px;">&nbsp;</td>
              </tr>
            </table>
          </td></tr>
          <tr><td align="center" style="padding:32px 24px 0;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.5;color:#77746d;">Rooted in identity. Open to the world.</td></tr>
          <tr><td align="center" style="padding:14px 24px 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:#96928b;">Connect with us<br /><a href="${instagram}" style="color:#77746d;text-decoration:none;">@rivermindstyle_</a></td></tr>
          <tr><td align="center" style="padding:24px 40px 28px;"><div style="border-top:1px solid #dedbd5;padding-top:18px;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.8;color:#96928b;">You're receiving this because you joined the RIVERMINDSTYLE waitlist.<br />© ${year} RIVERMINDSTYLE. All rights reserved.<br /><a href="${site}" style="color:#77746d;text-decoration:none;">rivermindstyle.com</a></div></td></tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td></tr>
    </table>
  </body>
</html>`;
  return {
    subject: words.subject(offer),
    text,
    html,
  };
}

/** The hero photograph, attached inline exactly as the invitation does. */
export async function launchAttachments() {
  const hero = await readProjectFile("../public/invitation-hero.jpg");
  return [{ filename: "invitation-hero.jpg", content: hero.toString("base64"), content_type: "image/jpeg", content_id: "invitation-hero" }];
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Books both launch emails for someone who joins before launch, so late sign-ups are covered
 * without re-running scripts/schedule-launch.mjs. Never throws: the sign-up has already worked.
 * Returns the waves that were booked.
 */
export async function bookLaunchEmails({ fetchImpl = fetch, apiKey, from, to, name, offer = null, now = Date.now(), gapMs = 600 }) {
  // Too close to midnight to schedule; the script's late-send run covers anyone this misses.
  if (now >= Date.parse(launchAt) - 120_000) return [];
  const booked = [];
  let attachments;
  try {
    attachments = await launchAttachments();
  } catch (error) {
    console.error("Launch emails not booked: the hero image could not be read.", error?.message || error);
    return booked;
  }
  for (const [wave, { at }] of Object.entries(launchWaves)) {
    const message = launchMessage({ name, offer, wave });
    const send = () =>
      fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject: message.subject, html: message.html, text: message.text, attachments, scheduled_at: at }),
      });
    try {
      await pause(gapMs); // Resend allows a few requests a second; the invitation just went out.
      let response = await send();
      if (response.status === 429) {
        await pause(1200);
        response = await send();
      }
      if (response.ok) booked.push(wave);
      else console.error(`The ${wave} launch email was not booked (${response.status}).`);
    } catch (error) {
      console.error(`The ${wave} launch email was not booked.`, error?.message || error);
    }
  }
  return booked;
}
