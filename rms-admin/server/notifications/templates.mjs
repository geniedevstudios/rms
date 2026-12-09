export const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (value) =>
  `GH₵ ${Number(value || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const localDelivery = "Our team will contact you to schedule delivery.";
const localHandover = "Arriving at the time arranged with our team.";
// Customer-only emails when the studio moves an order along.
const orderStepMail = (kind) => kind === "order-on-the-way" || kind === "order-delivered";
const consultationMail = (kind) =>
  kind === "consultation" ||
  kind === "consultation-confirmed" ||
  kind === "consultation-rescheduled";
function appointmentWhen(record, withTime) {
  const value = withTime ? record.scheduledAt || record.appointment : record.scheduledAt || record.appointment;
  if (!value) return "";
  const day = String(value).slice(0, 10);
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) return "";
  const stamp = new Date(
    Date.UTC(
      year,
      month - 1,
      date,
      withTime ? Number(String(value).slice(11, 13)) || 0 : 12,
      withTime ? Number(String(value).slice(14, 16)) || 0 : 0,
    ),
  );
  return new Intl.DateTimeFormat("en-GH", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit", timeZone: "Africa/Accra" } : { timeZone: "UTC" }),
  }).format(stamp);
}
function accraDay(now) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Accra",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
function whenPhrase(record, now) {
  const day = String(record.scheduledAt || record.appointment || "").slice(0, 10);
  const today = accraDay(now);
  const [year, month, date] = today.split("-").map(Number);
  const tomorrow = new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10);
  const relation = day === today ? "today" : day === tomorrow ? "tomorrow" : "";
  const written = appointmentWhen(record, false);
  const clock = record.scheduledAt
    ? new Intl.DateTimeFormat("en-GH", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Africa/Accra",
      }).format(new Date(record.scheduledAt))
    : "";
  if (relation && clock) return `${clock} ${relation}`;
  if (clock && written) return `${clock} on ${written}`;
  return written || clock || "the arranged time";
}
function appointmentLead(kind, record, now) {
  const when = whenPhrase(record, now);
  const online = record.meeting === "Online meeting";
  if (kind === "consultation-rescheduled")
    return online
      ? `The studio has moved your appointment. Kindly join the meeting at ${when}.`
      : `The studio has moved your appointment to ${when} at the studio.`;
  return online
    ? `Kindly join the meeting at ${when}.`
    : `Your appointment is confirmed for ${when} at the studio.`;
}
const paragraph = (value) =>
  `<p style="margin:14px 0 0;font:14px/1.7 Arial,Helvetica,sans-serif;color:#77746d;">${escapeHtml(value)}</p>`;
export function notificationMessage(
  kind,
  record,
  audience,
  config,
  imageSources = [],
  now = new Date(),
) {
  if (kind === "gift-card" || kind === "gift-card-bought") return giftCardMessage(kind, record, audience, config);
  const admin = audience === "admin";
  const titles = {
    order: ["Your next chapter, confirmed.", "A new paid order."],
    "order-on-the-way": ["Your courier is on the way.", "A courier is on the way with an order."],
    "order-delivered": ["Your order has arrived.", "An order was delivered."],
    consultation: [
      "A conversation starts here.",
      "A new consultation request.",
    ],
    "consultation-confirmed": ["Your day is confirmed.", "An appointment was confirmed."],
    "consultation-rescheduled": ["Your appointment has a new day.", "An appointment was rescheduled."],
    abandoned: ["Still on your mind?", "A selection left behind."],
    failed: ["Let’s make it yours.", "A payment needs attention."],
    interrupted: [
      "Your checkout is still open.",
      "A checkout was interrupted.",
    ],
  };
  const title = titles[kind][admin ? 1 : 0];
  const detail = {
    order:
      "Your payment is confirmed. Your considered pieces are now in our hands, ready for their next chapter.",
    "order-on-the-way":
      "Your pieces are on their way. A courier is bringing them to you now.",
    "order-delivered":
      "Your pieces have been delivered. We hope they feel like yours from the first wear.",
    consultation:
      `Your payment of ${money(record.fee || 300)} is confirmed. The day you asked for is with the studio. This is not yet a confirmed appointment. The studio may reschedule this day based on availability, and will email you when it is confirmed or if it needs to move.`,
    "consultation-confirmed": appointmentLead("consultation-confirmed", record, now),
    "consultation-rescheduled": appointmentLead("consultation-rescheduled", record, now),
    abandoned:
      "The pieces you chose are waiting. Return when you’re ready; we’ll check current prices and availability when you do.",
    failed:
      "Paystack reported this payment attempt as unsuccessful. Return to your bag to try again, or reply for help. If your bank shows a debit, please contact us before retrying.",
    interrupted:
      "Checkout closed before we could confirm your payment. Your selection is saved. If you completed payment or your bank shows a debit, please wait for confirmation or reply for help before trying again.",
  }[kind];
  const adminDetail = {
    order:
      "A verified payment has been received. The pieces and delivery details are below.",
    "order-on-the-way": "The courier is on the way to the customer.",
    "order-delivered": "The order was marked as delivered.",
    consultation: "A customer has paid for a consultation and chosen a day.",
    "consultation-confirmed": "The appointment day was confirmed.",
    "consultation-rescheduled": "The appointment was moved.",
    abandoned: "This checkout has been inactive for 24 hours.",
    failed: "Paystack reports this payment attempt as failed.",
    interrupted:
      "The customer closed checkout or reported an interruption. Payment is not confirmed; this is not a verified payment failure.",
  }[kind];
  const eyebrow = {
    order: "YOUR RMS ORDER",
    "order-on-the-way": "YOUR RMS ORDER",
    "order-delivered": "YOUR RMS ORDER",
    consultation: "MADE FOR YOU",
    "consultation-confirmed": "YOUR APPOINTMENT",
    "consultation-rescheduled": "YOUR APPOINTMENT",
    abandoned: "YOUR CONSIDERED SELECTION",
    failed: "A LITTLE HELP WITH CHECKOUT",
    interrupted: "HERE WHEN YOU’RE READY",
  }[kind];
  const base = config.storefrontUrl.replace(/\/$/, "");
  const link = admin
    ? `${config.adminUrl.replace(/\/$/, "")}/#/${kind === "consultation" ? "consultations" : kind === "order" || orderStepMail(kind) ? "orders" : "overview"}`
    : kind === "order" || orderStepMail(kind)
      ? `${base}/#/orders`
      : consultationMail(kind)
        ? `${base}/#/custom`
        : `${base}/#/checkout?recovery=${encodeURIComponent(record.token)}`;
  const cta = admin
    ? "OPEN THE STUDIO"
    : kind === "order" || orderStepMail(kind)
      ? "VIEW YOUR ORDERS"
      : consultationMail(kind)
        ? "EXPLORE CUSTOM"
        : "RETURN TO YOUR BAG";
  const optout =
    !admin && kind === "abandoned"
      ? `${base}/#/checkout?stopReminder=${encodeURIComponent(record.token)}`
      : "";
  const lines = [
    admin
      ? `Customer: ${record.name || "Customer"} · ${record.email}`
      : `Hello ${record.name || "there"},`,
    admin ? adminDetail : detail,
  ];
  if (record.id) lines.push(`Reference: ${record.id}`);
  if (consultationMail(kind)) {
    const when = appointmentWhen(record, kind !== "consultation" && Boolean(record.scheduledAt));
    const whenLabel =
      kind === "consultation-rescheduled" ? "New time" : record.scheduledAt ? "Time" : "Day";
    lines.push(
      `Service: ${record.service}`,
      `Meeting: ${record.meeting}`,
      ...(when ? [`${whenLabel}: ${when}`] : []),
      ...(record.meetLink && kind !== "consultation" ? [`Google Meet: ${record.meetLink}`] : []),
      ...(admin && record.vision ? [`Note: ${record.vision}`] : []),
    );
  }
  const products = (record.items || [])
    .map((item, index) => {
      lines.push(
        `${item.name || item.productId} · ${item.color ? `${item.color} · ` : ""}Size ${item.size} · Qty ${item.quantity} · ${money(item.price * item.quantity)}${item.preorder ? ` · Pre-order, delivered in about ${item.preorderDays || 21} days` : ""}`,
      );
      const src = imageSources[index];
      return `<tr><td style="padding:20px 0;border-bottom:1px solid #eee8e3;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${src ? `<td width="112" valign="top"><img src="${escapeHtml(src)}" alt="${escapeHtml(item.name || item.productId)}" width="112" style="display:block;width:112px;max-width:112px;height:auto;border:0;" /></td>` : ""}<td valign="middle" style="padding-left:${src ? "20" : "0"}px;"><p style="margin:0;font:normal 22px/1.25 Georgia,'Times New Roman',serif;color:#34272d;">${escapeHtml(item.name || item.productId)}</p><p style="margin:10px 0 0;font:11px/1.8 Arial,sans-serif;letter-spacing:1px;color:#8a7d80;">${item.color ? `${escapeHtml(item.color)} &nbsp; / &nbsp; ` : ""}SIZE ${escapeHtml(item.size)} &nbsp; / &nbsp; QTY ${item.quantity}</p>${item.preorder ? `<p style="margin:6px 0 0;font:11px/1.6 Arial,sans-serif;letter-spacing:1px;color:#4c2938;">PRE-ORDER &nbsp;·&nbsp; DELIVERED IN ABOUT ${Number(item.preorderDays) || 21} DAYS</p>` : ""}<p style="margin:14px 0 0;font:14px Arial,sans-serif;color:#4c2938;">${money(item.price * item.quantity)}</p></td></tr></table></td></tr>`;
    })
    .join("");
  let details = "";
  if (consultationMail(kind)) {
    const when = appointmentWhen(record, kind !== "consultation" && Boolean(record.scheduledAt));
    const whenLabel =
      kind === "consultation-rescheduled" ? "New time" : record.scheduledAt ? "Time" : "Day";
    const meet =
      record.meetLink && kind !== "consultation"
        ? `<p style="margin:18px 0 0;font:14px/1.7 Arial,Helvetica,sans-serif;"><a href="${escapeHtml(record.meetLink)}" style="color:#4c2938;">Join the Google meeting</a></p>`
        : "";
    details = `<div style="margin-top:26px;padding:22px;background:#f7f6f4;text-align:left;">${when ? paragraph(`${whenLabel}: ${when}`) : ""}${paragraph(`Service: ${record.service}`)}${paragraph(`Meeting: ${record.meeting}`)}${meet}${admin && record.vision ? paragraph(`Note: ${record.vision}`) : ""}</div>`;
  }
  if (kind === "order") {
    if (record.discount) lines.push(`Subtotal: ${money(record.subtotal)}`, `Discount (${record.promoCode}): −${money(record.discount)}`);
    if (record.giftAmount) lines.push(`Gift card (${record.giftCard}): −${money(record.giftAmount)}`);
    if (admin && record.giftCardShort) lines.push(`Check this order: the gift card no longer covered ${money(record.giftAmount)} when payment was confirmed.`);
    lines.push(`Total paid: ${money(record.total)}`);
    const address = [
      record.address?.street,
      record.address?.city,
      record.address?.country,
    ]
      .filter(Boolean)
      .join(", ");
    if (address) lines.push(`Deliver to: ${address}`);
    // Our team contacts every customer to arrange delivery.
    if (!admin) lines.push(`Delivery: ${localDelivery}`);
    if (admin && record.note) lines.push(`Note: ${record.note}`);
    const deliveryNote = admin && record.note ? paragraph(`Note: ${record.note}`) : "";
    const carrier = admin ? "" : paragraph(`Delivery: ${localDelivery}`);
    details = `<table role="presentation" width="100%" style="margin-top:22px;"><tr><td style="font:12px Arial;color:#77746d;">TOTAL PAID</td><td align="right" style="font:24px Georgia;color:#4c2938;">${money(record.total)}</td></tr></table>${address || deliveryNote || carrier ? `<div style="margin-top:24px;padding:20px;background:#f7f6f4;text-align:left;">${address ? `<p style="margin:0;font:9px Arial;letter-spacing:2px;color:#8a7d80;">DELIVER TO</p>${paragraph(record.name)}${paragraph(address)}` : ""}${carrier}${deliveryNote}</div>` : ""}`;
  }
  if (kind === "order-on-the-way") {
    lines.push(`Delivery: ${localHandover}`);
    details = `<div style="margin-top:24px;padding:20px;background:#f7f6f4;text-align:left;">${paragraph(`Delivery: ${localHandover}`)}</div>`;
  }
  if (kind === "order" && record.giftAmount)
    details = paragraph(`Gift card (${record.giftCard}): −${money(record.giftAmount)}`) +
      (admin && record.giftCardShort ? paragraph(`Check this order: the gift card no longer covered ${money(record.giftAmount)} when payment was confirmed.`) : "") + details;
  if (kind === "order" && record.discount)
    details = paragraph(`Subtotal: ${money(record.subtotal)} · Discount (${record.promoCode}): −${money(record.discount)}`) + details;
  if (admin && record.phone) lines.push(`Phone: ${record.phone}`);
  const subject =
    kind === "order"
      ? `RIVERMINDSTYLE · ${admin ? "New paid order" : "Order confirmed"} ${record.id}`
      : orderStepMail(kind)
      ? `RIVERMINDSTYLE · ${kind === "order-on-the-way" ? "On the way" : "Delivered"} ${record.id}`
      : `RIVERMINDSTYLE · ${title}`;
  return {
    subject,
    text: [
      "RIVERMINDSTYLE",
      title,
      ...lines,
      `${cta}: ${link}`,
      ...(optout ? [`Stop cart reminders: ${optout}`] : []),
    ].join("\n\n"),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title><style>@media only screen and (max-width:480px){.email-shell{padding:0!important}.hero,.hero-link{height:200px!important}.gutter{width:16px!important}.panel-padding{padding:0 18px 32px!important}.headline{font-size:28px!important}}</style></head><body style="margin:0;padding:0;background:#f0efed;"><div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(admin ? adminDetail : detail)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0efed;"><tr><td align="center" class="email-shell" style="padding:28px 12px;">
<!--[if mso]><table role="presentation" width="600" align="center"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#f7f6f4;">
<tr><td class="hero" height="240" align="center" valign="middle" background="cid:invitation-hero" bgcolor="#ecd8d7" role="img" aria-label="RIVERMINDSTYLE" style="height:240px;background-color:#ecd8d7;background-image:url('cid:invitation-hero');background-position:center;background-size:cover;background-repeat:no-repeat;">
<!--[if gte mso 9]><v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:600px;height:240px;"><v:fill type="frame" src="cid:invitation-hero" color="#ecd8d7" aspect="atleast" /><v:textbox inset="0,0,0,0"><![endif]--><a href="${escapeHtml(base)}" aria-label="RIVERMINDSTYLE website" class="hero-link" style="display:block;height:240px;text-decoration:none;">&nbsp;</a><!--[if gte mso 9]></v:textbox></v:rect><![endif]--></td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="gutter" width="28" bgcolor="#ecd8d7">&nbsp;</td><td height="32" bgcolor="#ffffff">&nbsp;</td><td class="gutter" width="28" bgcolor="#ecd8d7">&nbsp;</td></tr><tr><td class="gutter" width="28">&nbsp;</td><td class="panel-padding" bgcolor="#ffffff" style="padding:0 32px 40px;">
<p style="margin:0;font:9px Arial,sans-serif;font-weight:bold;letter-spacing:3px;text-align:center;color:#555149;">${eyebrow}</p><h1 class="headline" style="margin:12px 0 0;font:normal 34px/1.15 Georgia,'Times New Roman',serif;letter-spacing:-1px;color:#24231f;text-align:center;">${escapeHtml(title)}</h1><div style="text-align:center;">${paragraph(admin ? `${record.name || "Customer"} · ${record.email}${record.phone ? " · " + record.phone : ""}` : `Hello ${record.name || "there"},`)}${paragraph(admin ? adminDetail : detail)}${record.id ? `<p style="margin:20px 0 4px;font:10px Arial;letter-spacing:1.5px;color:#88847a;">${escapeHtml(record.id)}</p>` : ""}</div>
${products ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">${products}</table>` : ""}${details}
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:28px auto 0;"><tr><td align="center" bgcolor="#4c2938"><a href="${escapeHtml(link)}" style="display:inline-block;padding:16px 32px;border:1px solid #4c2938;color:#fff;text-decoration:none;font:10px Arial;letter-spacing:2px;">${cta}</a></td></tr></table><p style="margin:22px 0 0;font:12px/1.7 Arial;color:#96928b;text-align:center;">${admin ? "A note from your RMS studio." : "Questions? Reply to this email. We’re here to help."}</p>${optout ? `<p style="text-align:center"><a href="${escapeHtml(optout)}" style="font:11px Arial;color:#88717c;">Stop cart reminders</a></p>` : ""}</td><td class="gutter" width="28">&nbsp;</td></tr></table></td></tr>
<tr><td align="center" style="padding:32px 24px 0;font:16px/1.5 Georgia;color:#77746d;">Rooted in identity. Open to the world.</td></tr><tr><td align="center" style="padding:14px 24px 0;font:11px/1.6 Arial;color:#96928b;">Connect with us<br><a href="https://www.instagram.com/rivermindstyle_/" style="color:#77746d;text-decoration:none;">@rivermindstyle_</a></td></tr><tr><td align="center" style="padding:24px 40px 28px;"><div style="border-top:1px solid #dedbd5;padding-top:18px;font:10px/1.8 Arial;color:#96928b;">© ${new Date().getFullYear()} RIVERMINDSTYLE. All rights reserved.<br><a href="${escapeHtml(base)}" style="color:#77746d;text-decoration:none;">rivermindstyle.com</a></div></td></tr></table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`,
  };
}

export function verificationMessage({ name, code, storefrontUrl }) {
  const base = String(storefrontUrl || "https://rivermindstyle.com").replace(/\/$/, "");
  const safeName = name || "there";
  const detail = "Enter this 6-digit code to finish creating your RMS. It expires in 15 minutes.";
  const subject = "RIVERMINDSTYLE · Your verification code";
  return {
    subject,
    text: ["RIVERMINDSTYLE", "Confirm it's you.", `Hello ${safeName},`, detail, `Code: ${code}`, `Website: ${base}`].join("\n\n"),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title><style>@media only screen and (max-width:480px){.email-shell{padding:0!important}.hero,.hero-link{height:200px!important}.gutter{width:16px!important}.panel-padding{padding:0 18px 32px!important}.headline{font-size:28px!important}}</style></head><body style="margin:0;padding:0;background:#f0efed;"><div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(detail)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0efed;"><tr><td align="center" class="email-shell" style="padding:28px 12px;">
<!--[if mso]><table role="presentation" width="600" align="center"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#f7f6f4;">
<tr><td class="hero" height="240" align="center" valign="middle" background="cid:invitation-hero" bgcolor="#ecd8d7" role="img" aria-label="RIVERMINDSTYLE" style="height:240px;background-color:#ecd8d7;background-image:url('cid:invitation-hero');background-position:center;background-size:cover;background-repeat:no-repeat;">
<!--[if gte mso 9]><v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:600px;height:240px;"><v:fill type="frame" src="cid:invitation-hero" color="#ecd8d7" aspect="atleast" /><v:textbox inset="0,0,0,0"><![endif]--><a href="${escapeHtml(base)}" aria-label="RIVERMINDSTYLE website" class="hero-link" style="display:block;height:240px;text-decoration:none;">&nbsp;</a><!--[if gte mso 9]></v:textbox></v:rect><![endif]--></td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="gutter" width="28" bgcolor="#ecd8d7">&nbsp;</td><td height="32" bgcolor="#ffffff">&nbsp;</td><td class="gutter" width="28" bgcolor="#ecd8d7">&nbsp;</td></tr><tr><td class="gutter" width="28">&nbsp;</td><td class="panel-padding" bgcolor="#ffffff" style="padding:0 32px 40px;">
<p style="margin:0;font:9px Arial,sans-serif;font-weight:bold;letter-spacing:3px;text-align:center;color:#555149;">YOUR RMS</p><h1 class="headline" style="margin:12px 0 0;font:normal 34px/1.15 Georgia,'Times New Roman',serif;letter-spacing:-1px;color:#24231f;text-align:center;">Confirm it's you.</h1><div style="text-align:center;">${paragraph(`Hello ${safeName},`)}${paragraph(detail)}<p style="margin:28px 0 0;font:32px/1 Georgia,'Times New Roman',serif;letter-spacing:10px;text-align:center;color:#24231f;">${escapeHtml(code)}</p></div>
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:28px auto 0;"><tr><td align="center" bgcolor="#4c2938"><a href="${escapeHtml(base)}" style="display:inline-block;padding:16px 32px;border:1px solid #4c2938;color:#fff;text-decoration:none;font:10px Arial;letter-spacing:2px;">VISIT RIVERMINDSTYLE</a></td></tr></table><p style="margin:22px 0 0;font:12px/1.7 Arial;color:#96928b;text-align:center;">Questions? Reply to this email. We’re here to help.</p></td><td class="gutter" width="28">&nbsp;</td></tr></table></td></tr>
<tr><td align="center" style="padding:32px 24px 0;font:16px/1.5 Georgia;color:#77746d;">Rooted in identity. Open to the world.</td></tr><tr><td align="center" style="padding:14px 24px 0;font:11px/1.6 Arial;color:#96928b;">Connect with us<br><a href="https://www.instagram.com/rivermindstyle_/" style="color:#77746d;text-decoration:none;">@rivermindstyle_</a></td></tr><tr><td align="center" style="padding:24px 40px 28px;"><div style="border-top:1px solid #dedbd5;padding-top:18px;font:10px/1.8 Arial;color:#96928b;">© ${new Date().getFullYear()} RIVERMINDSTYLE. All rights reserved.<br><a href="${escapeHtml(base)}" style="color:#77746d;text-decoration:none;">rivermindstyle.com</a></div></td></tr></table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`,
  };
}

function dayWritten(day) {
  return new Intl.DateTimeFormat("en-GH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${day}T12:00:00Z`));
}
const label = (value) =>
  `<p style="margin:0;font:9px Arial,sans-serif;letter-spacing:2px;color:#8a7d80;">${escapeHtml(value)}</p>`;

/** The gift card itself (to the person it's for), and the buyer's and studio's notes. */
function giftCardMessage(kind, record, audience, config) {
  const admin = audience === "admin";
  const base = config.storefrontUrl.replace(/\/$/, "");
  const from = record.purchaserName || "Someone";
  const sending = record.deliverOn ? `On ${dayWritten(record.deliverOn)}` : "Right after payment";
  // 90 days from reaching the recipient. Emails queued before expiry existed carry no date.
  const validUntil = /^\d{4}-\d{2}-\d{2}/.test(record.expiresAt || "") ? dayWritten(record.expiresAt.slice(0, 10)) : "";
  // The buyer of a gift for someone else never sees the code: it stays the recipient's surprise.
  const showCode = admin || kind === "gift-card" || record.forSelf;
  const card = giftCardHtml(record) + (showCode ? giftCodeHtml(record.code) : "");
  const note = record.message
    ? `<div style="margin-top:22px;padding:22px;background:#f7f6f4;text-align:left;">${label(admin || kind === "gift-card-bought" ? "THE MESSAGE" : `A NOTE FROM ${from.toUpperCase()}`)}<p style="margin:12px 0 0;font:italic 17px/1.6 Georgia,'Times New Roman',serif;color:#34272d;white-space:pre-line;">${escapeHtml(record.message)}</p></div>`
    : "";
  let subject, eyebrow, title, lead, details, cta, link;
  const lines = [];
  if (kind === "gift-card") {
    subject = record.forSelf ? "RIVERMINDSTYLE · Your gift card" : `RIVERMINDSTYLE · A gift from ${from}`;
    eyebrow = "A GIFT FOR YOU";
    title = record.forSelf ? "Your gift card is ready." : "Something chosen, just for you.";
    lead = record.forSelf
      ? `Your RIVERMINDSTYLE gift card of ${money(record.amount)} is ready to use.`
      : `${from} has sent you a RIVERMINDSTYLE gift card of ${money(record.amount)}.`;
    const how = `Enter the code under Gift card at checkout on rivermindstyle.com. Use it over one order or several until the balance runs out${validUntil ? `. It’s valid until ${validUntil}.` : "."}`;
    details = card + note + paragraph(how);
    lines.push(`Hello ${record.recipientName || "there"},`, lead);
    if (record.message) lines.push(`${record.forSelf ? "Message" : `A note from ${from}`}: ${record.message}`);
    lines.push(`Gift card: ${money(record.amount)}`, `Code: ${record.code}`, how);
    cta = "DISCOVER THE COLLECTION";
    link = `${base}/#/shop`;
  } else {
    subject = admin ? `RIVERMINDSTYLE · Gift card bought · ${money(record.amount)}` : "RIVERMINDSTYLE · Your gift card order";
    eyebrow = admin ? "A GIFT CARD" : "YOUR RMS GIFT CARD";
    title = admin ? "A gift card was bought." : record.deliverOn ? `Your gift is set for ${dayWritten(record.deliverOn)}.` : "Your gift is on its way.";
    lead = admin
      ? `${record.purchaserName} · ${record.purchaserEmail} bought a gift card${record.forSelf ? " for themself" : ""}.`
      : record.deliverOn
        ? `Your payment is confirmed. We’ll email the gift card to ${record.recipientName} on the morning of ${dayWritten(record.deliverOn)}.`
        : `Your payment is confirmed. We’ve emailed the gift card to ${record.recipientName}.`;
    const facts = [
      ["FOR", `${record.recipientName} · ${record.recipientEmail}`],
      ["SENDING", sending],
      ...(validUntil ? [["VALID UNTIL", validUntil]] : []),
      ["REFERENCE", record.id],
    ];
    details = card + note + `<div style="margin-top:22px;padding:22px;background:#f7f6f4;text-align:left;">${facts.map(([k, v], i) => `<div style="${i ? "margin-top:16px;" : ""}">${label(k)}${paragraph(v)}</div>`).join("")}</div>` +
      (admin ? "" : paragraph(`The code goes only to ${record.recipientName}, so the gift stays a surprise.`));
    lines.push(admin ? lead : `Hello ${record.purchaserName || "there"},`, ...(admin ? [] : [lead]),
      `Gift card: ${money(record.amount)}`, ...(showCode ? [`Code: ${record.code}`] : []), `For: ${record.recipientName} · ${record.recipientEmail}`, `Sending: ${sending}`, ...(validUntil ? [`Valid until: ${validUntil}`] : []));
    if (record.message) lines.push(`Message: ${record.message}`);
    lines.push(`Reference: ${record.id}`);
    cta = admin ? "OPEN THE STUDIO" : "VISIT RIVERMINDSTYLE";
    link = admin ? `${config.adminUrl.replace(/\/$/, "")}/#/promotions` : base;
  }
  const greeting = kind === "gift-card" ? `Hello ${record.recipientName || "there"},` : admin ? "" : `Hello ${record.purchaserName || "there"},`;
  return {
    subject,
    text: ["RIVERMINDSTYLE", title, ...lines, `${cta}: ${link}`].join("\n\n"),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title><style>@media only screen and (max-width:480px){.email-shell{padding:0!important}.hero,.hero-link{height:200px!important}.gutter{width:16px!important}.panel-padding{padding:0 18px 32px!important}.headline{font-size:28px!important}}</style></head><body style="margin:0;padding:0;background:#f0efed;"><div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(lead)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0efed;"><tr><td align="center" class="email-shell" style="padding:28px 12px;">
<!--[if mso]><table role="presentation" width="600" align="center"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#f7f6f4;">
<tr><td class="hero" height="240" align="center" valign="middle" background="cid:invitation-hero" bgcolor="#ecd8d7" role="img" aria-label="RIVERMINDSTYLE" style="height:240px;background-color:#ecd8d7;background-image:url('cid:invitation-hero');background-position:center;background-size:cover;background-repeat:no-repeat;">
<!--[if gte mso 9]><v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:600px;height:240px;"><v:fill type="frame" src="cid:invitation-hero" color="#ecd8d7" aspect="atleast" /><v:textbox inset="0,0,0,0"><![endif]--><a href="${escapeHtml(base)}" aria-label="RIVERMINDSTYLE website" class="hero-link" style="display:block;height:240px;text-decoration:none;">&nbsp;</a><!--[if gte mso 9]></v:textbox></v:rect><![endif]--></td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="gutter" width="28" bgcolor="#ecd8d7">&nbsp;</td><td height="32" bgcolor="#ffffff">&nbsp;</td><td class="gutter" width="28" bgcolor="#ecd8d7">&nbsp;</td></tr><tr><td class="gutter" width="28">&nbsp;</td><td class="panel-padding" bgcolor="#ffffff" style="padding:0 32px 40px;">
<p style="margin:0;font:9px Arial,sans-serif;font-weight:bold;letter-spacing:3px;text-align:center;color:#555149;">${eyebrow}</p><h1 class="headline" style="margin:12px 0 0;font:normal 34px/1.15 Georgia,'Times New Roman',serif;letter-spacing:-1px;color:#24231f;text-align:center;">${escapeHtml(title)}</h1><div style="text-align:center;">${greeting ? paragraph(greeting) : ""}${paragraph(lead)}</div>
${details}
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:28px auto 0;"><tr><td align="center" bgcolor="#4c2938"><a href="${escapeHtml(link)}" style="display:inline-block;padding:16px 32px;border:1px solid #4c2938;color:#fff;text-decoration:none;font:10px Arial;letter-spacing:2px;">${cta}</a></td></tr></table><p style="margin:22px 0 0;font:12px/1.7 Arial;color:#96928b;text-align:center;">${admin ? "A note from your RMS studio." : "Questions? Reply to this email. We’re here to help."}</p></td><td class="gutter" width="28">&nbsp;</td></tr></table></td></tr>
<tr><td align="center" style="padding:32px 24px 0;font:16px/1.5 Georgia;color:#77746d;">Rooted in identity. Open to the world.</td></tr><tr><td align="center" style="padding:14px 24px 0;font:11px/1.6 Arial;color:#96928b;">Connect with us<br><a href="https://www.instagram.com/rivermindstyle_/" style="color:#77746d;text-decoration:none;">@rivermindstyle_</a></td></tr><tr><td align="center" style="padding:24px 40px 28px;"><div style="border-top:1px solid #dedbd5;padding-top:18px;font:10px/1.8 Arial;color:#96928b;">© ${new Date().getFullYear()} RIVERMINDSTYLE. All rights reserved.<br><a href="${escapeHtml(base)}" style="color:#77746d;text-decoration:none;">rivermindstyle.com</a></div></td></tr></table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`,
  };
}

const giftFinishes = {
  burgundy: {
    bg: "#3a1f2b",
    gradient: "linear-gradient(125deg,#5d3445 0%,#3a1f2b 38%,#1f1017 78%,#4a2836 100%)",
    ink: "#e8d6a8", soft: "#c7a3ad", rule: "rgba(232,214,168,0.35)",
  },
  pearl: {
    bg: "#e6dfd2",
    gradient: "linear-gradient(125deg,#f6f2ea 0%,#ddd4c4 45%,#f0eadf 73%,#cbc2b1 100%)",
    ink: "#4c2938", soft: "#8a7377", rule: "rgba(76,41,56,0.25)",
  },
};
/** The gift card as it appears in email: the same card the buyer designed on the shop. */
function giftCardHtml(record) {
  const f = giftFinishes[record.design] || giftFinishes.burgundy;
  const small = (text) => `<p style="margin:0;font:8px/1 Arial,sans-serif;letter-spacing:2.5px;color:${f.soft};">${escapeHtml(text)}</p>`;
  const name = (text) => `<p style="margin:7px 0 0;font:12px/1.2 Arial,sans-serif;letter-spacing:2px;color:${f.ink};text-transform:uppercase;">${escapeHtml(text)}</p>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:28px;"><tr><td bgcolor="${f.bg}" style="background:${f.bg};background-image:${f.gradient};border-radius:18px;padding:28px 30px;box-shadow:0 18px 40px -22px rgba(31,16,23,.6);">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td valign="top"><p style="margin:0;font:normal 42px/0.9 Georgia,'Times New Roman',serif;letter-spacing:-2px;color:${f.ink};">RMS</p><p style="margin:10px 0 0;font:7px/1 Arial,sans-serif;letter-spacing:2.6px;color:${f.soft};">RIVERMINDSTYLE</p></td>
<td valign="top" align="right">${small("GIFT CARD")}</td></tr></table>
<p style="margin:34px 0 0;font:normal 38px/1 Georgia,'Times New Roman',serif;color:${f.ink};">${money(record.amount)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:26px;border-top:1px solid ${f.rule};"><tr>
<td valign="top" style="padding-top:14px;">${small(record.forSelf ? "RESERVED FOR" : "FOR")}${name(record.recipientName)}</td>
${record.forSelf ? "" : `<td valign="top" align="right" style="padding-top:14px;">${small("FROM")}${name(record.purchaserName)}</td>`}
</tr></table></td></tr></table>`;
}
function giftCodeHtml(code) {
  return `<div style="margin-top:14px;padding:16px;border:1px dashed #c9b9bd;text-align:center;">${label("YOUR CODE")}<p style="margin:10px 0 0;font:20px/1.3 'Courier New',Courier,monospace;letter-spacing:3px;color:#24231f;">${escapeHtml(code)}</p></div>`;
}
