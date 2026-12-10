import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Product, PromoCode, PromotionAdvert, Promotions as PromotionSettings, Sale } from "../../../shared/content.types";
import { defaultPromotions, emptyAdvert } from "../../../shared/promotions";
import { useContent } from "../../app/content.context";
import { Field, Modal, PageHeading, Thumb } from "../../components/ui";
import { SelectMenu } from "../../components/select-menu/select-menu";
import { MediaField } from "../media/media-picker";
import { DestinationPicker } from "../../components/destination-picker";
import { discounted, saleWindow } from "../../../shared/sale.mjs";
import { createContentHandle } from "../../lib/content-handle";
import { GiftCardsEditor } from "./gift-cards";
import { FestiveLooks } from "./festive-looks";
import "./promotions.styles.css";

const pieceNames = (ids: string[], pieces: Product[]) => pieces.filter(p => ids.includes(p.id)).map(p => p.name).join(", ") || "chosen pieces";
/** Sets or clears (blank) a use limit on a code. */
const withLimit = (code: PromoCode, key: "maxUses" | "maxPerCustomer", raw: string): PromoCode => {
  const next = { ...code };
  if (raw.trim() === "") delete next[key]; else next[key] = Number(raw);
  return next;
};
const usesText = (code: PromoCode) => [
  code.maxUses ? `Up to ${code.maxUses} ${code.maxUses === 1 ? "use" : "uses"}` : "",
  code.maxPerCustomer ? (code.maxPerCustomer === 1 ? "Once per customer" : `${code.maxPerCustomer} per customer`) : "",
].filter(Boolean).join(" · ");
const freshCode = (): PromoCode => ({ code: "", type: "percentage", value: 10, minimumSpend: 0, expiresOn: "", active: true });

export function Promotions() {
  const { content, update } = useContent();
  const settings = content.promotions ?? defaultPromotions;
  const [editing, setEditing] = useState<PromoCode | null>(null);
  const [original, setOriginal] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const [tab, setTab] = useState<"discounts" | "site" | "gift-cards" | "festive">("discounts");
  function change(fn: (settings: PromotionSettings) => void) {
    update(c => { c.promotions ??= structuredClone(defaultPromotions); fn(c.promotions); });
  }
  function edit(code?: PromoCode) {
    setOriginal(code?.code ?? null);
    setEditing(code ? { ...code } : freshCode());
    setError("");
  }
  function saveCode() {
    if (!editing) return;
    const next = { ...editing, code: editing.code.trim().toUpperCase() };
    if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(next.code)) {
      setError("Use 3–32 letters, numbers, hyphens or underscores for the code."); return;
    }
    if (settings.codes.some(c => c.code === next.code && c.code !== original)) {
      setError("That promo code already exists."); return;
    }
    if (!Number.isFinite(next.value) || next.value <= 0 || next.value > (next.type === "percentage" ? 99 : 1e7) || !Number.isFinite(next.minimumSpend) || next.minimumSpend < 0) {
      setError("Enter a positive discount and a valid minimum spend. Percentage discounts can be up to 99%."); return;
    }
    for (const limit of [next.maxUses, next.maxPerCustomer])
      if (limit !== undefined && !(Number.isInteger(limit) && limit >= 1 && limit <= 100000)) { setError("Enter whole numbers of uses from 1 to 100000, or leave them blank."); return; }
    if (next.pieces && !next.pieces.length) { setError("Choose at least one piece, or let the code work on every piece."); return; }
    change(s => { s.codes = original ? s.codes.map(c => c.code === original ? next : c) : [...s.codes, next]; });
    setEditing(null);
  }
  const today = new Date().toISOString().slice(0, 10);
  const activeCodes = settings.codes.filter(c => c.active && (!c.expiresOn || c.expiresOn >= today)).length;
  const showing = [settings.banner, settings.popup, ...(settings.morePopups ?? [])].filter(ad => ad?.enabled).length;
  const giftCardsOn = content.giftCards?.enabled ?? false;
  const festiveOn = (content.festive ?? []).some((look) => look.enabled && look.until >= today);
  return <>
    <div className="tabs centered" aria-label="Promotions">
      <button className={tab === "discounts" ? "active" : ""} aria-current={tab === "discounts" ? "page" : undefined} onClick={() => setTab("discounts")}>
        Discounts <span>{(content.promotions?.sales?.length ?? 0) + settings.codes.length}</span></button>
      <button className={tab === "site" ? "active" : ""} aria-current={tab === "site" ? "page" : undefined} onClick={() => setTab("site")}>
        Banner &amp; pop-ups <span>{showing ? `${showing} on` : "Off"}</span></button>
      <button className={tab === "gift-cards" ? "active" : ""} aria-current={tab === "gift-cards" ? "page" : undefined} onClick={() => setTab("gift-cards")}>
        Gift cards <span>{giftCardsOn ? "On" : "Off"}</span></button>
      <button className={tab === "festive" ? "active" : ""} aria-current={tab === "festive" ? "page" : undefined} onClick={() => setTab("festive")}>
        Festive look <span>{festiveOn ? "On" : "Off"}</span></button>
    </div>
    <PageHeading eyebrow="A LITTLE MORE TO LOVE" title={tab === "discounts" ? "Offers that feel like a gift." : tab === "site" ? "A word before they browse." : tab === "festive" ? "Dressed for the season." : "For someone they love."}
      description={tab === "discounts" ? "Sales take a percent off chosen pieces for set days. Promo codes are typed in at checkout." : tab === "site" ? "The slim bar above the logo, and the pop-ups that greet a visit. Save and publish to make changes live." : tab === "festive" ? "A velvet bow and a gentle drift of snow for the holidays. Save and publish to make changes live." : "Let people buy a gift card for someone, or for themselves. Save and publish to make changes live."} />
    {tab === "discounts" && <>
    <SalesEditor />
    <section className="panel promotion-codes">
      <div className="promotion-section-heading"><div><h2>Promo codes</h2><p className="muted">{activeCodes ? `${activeCodes} active` : "None active"} · One code per order, on every piece or only the ones you choose.</p></div>
        <button className="button" onClick={() => edit()}><Plus size={16} /> Create code</button></div>
      {!settings.codes.length ? <p className="promotion-empty">No codes yet.</p> :
        <div className="promotion-code-list">{[...settings.codes].reverse().map(code => {
          const expired = !!code.expiresOn && code.expiresOn < new Date().toISOString().slice(0, 10);
          return <div className="promotion-code" key={code.code}>
            <div><strong>{code.code}</strong><p>{code.type === "percentage" ? `${code.value}%` : `GH₵ ${code.value.toFixed(2)}`} off{code.minimumSpend ? ` · Spend GH₵ ${code.minimumSpend.toFixed(2)}` : " · No minimum spend"}</p>{usesText(code) ? <p>{usesText(code)}</p> : null}{code.pieces?.length ? <p>Only on {pieceNames(code.pieces, [...content.products, ...content.customDesigns])}</p> : null}<small>{code.expiresOn ? `Expires ${code.expiresOn} at the end of the day (Ghana time)` : "No expiry date"}</small></div>
            <span className={`badge ${code.active && !expired ? "green" : ""}`}>{expired ? "Expired" : code.active ? "Active" : "Inactive"}</span>
            <div className="row-actions"><button className="button secondary" onClick={() => edit(code)}>Edit</button><button className="button secondary" onClick={() => change(s => { s.codes.find(c => c.code === code.code)!.active = !code.active; })}>{code.active ? "Deactivate" : "Activate"}</button><button className="icon-button" aria-label={`Delete ${code.code}`} onClick={() => setRemoving(code.code)}><Trash2 size={16} /></button></div>
          </div>;
        })}</div>}
    </section>
    </>}
    {tab === "gift-cards" && <GiftCardsEditor />}
    {tab === "festive" && <FestiveLooks />}
    {tab === "site" && <>
    <AdvertEditor kind="banner" value={settings.banner} onChange={value => change(s => { s.banner = value; })} />
    <PopupList />
    </>}
    {editing && <Modal title={original ? "Edit promo code" : "Create a promo code"} onClose={() => setEditing(null)}>
      <Field label="Promo code"><input maxLength={32} placeholder="WELCOME10" value={editing.code} onChange={e => setEditing({ ...editing, code: e.target.value.toUpperCase() })} /></Field>
      <Field label="Discount type"><SelectMenu label="Discount type" value={editing.type} options={[{ value: "percentage", label: "Percentage off" }, { value: "fixed", label: "Fixed amount off (GH₵)" }]} onChange={type => setEditing({ ...editing, type: type as PromoCode["type"] })} /></Field>
      <div className="form-grid"><Field label={editing.type === "percentage" ? "Discount (%)" : "Discount (GH₵)"}><input type="number" min="0.01" max={editing.type === "percentage" ? 99 : 1e7} step="0.01" value={editing.value} onChange={e => setEditing({ ...editing, value: e.target.valueAsNumber })} /></Field>
      <Field label="Minimum spend (GH₵)"><input type="number" min="0" step="0.01" value={editing.minimumSpend} onChange={e => setEditing({ ...editing, minimumSpend: e.target.valueAsNumber })} /></Field></div>
      <Field label="Expiry date" hint="Optional. Valid until the end of this day in Ghana."><input type="date" value={editing.expiresOn} onChange={e => setEditing({ ...editing, expiresOn: e.target.value })} /></Field>
      <div className="form-grid">
        <Field label="Total uses" hint="Optional. How many orders can use it altogether. Blank means no limit.">
          <input type="number" min="1" step="1" placeholder="No limit" value={editing.maxUses ?? ""} onChange={e => setEditing(withLimit(editing, "maxUses", e.target.value))} /></Field>
        <Field label="Uses per customer" hint="Optional. How many orders each email can use it on. 1 means once each.">
          <input type="number" min="1" step="1" placeholder="No limit" value={editing.maxPerCustomer ?? ""} onChange={e => setEditing(withLimit(editing, "maxPerCustomer", e.target.value))} /></Field>
      </div>
      <Field label="Works on"><SelectMenu label="Works on" value={editing.pieces ? "chosen" : "all"} options={[{ value: "all", label: "Every piece in the bag" }, { value: "chosen", label: "Only pieces I choose" }]}
        onChange={value => { const next = { ...editing }; if (value === "chosen") next.pieces = editing.pieces ?? []; else delete next.pieces; setEditing(next); }} /></Field>
      {editing.pieces && <CodePieces chosen={editing.pieces} onChange={pieces => setEditing({ ...editing, pieces })} />}
      <label className="promotion-toggle"><input type="checkbox" checked={editing.active} onChange={e => setEditing({ ...editing, active: e.target.checked })} /> Active when published</label>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="modal-actions"><button className="button secondary" onClick={() => setEditing(null)}>Cancel</button><button className="button" onClick={saveCode}>Apply to draft</button></div>
    </Modal>}
    {removing && <Modal title="Delete this promo code?" onClose={() => setRemoving(null)}><p>{removing} will stop being available after you publish. Existing paid orders keep their discount.</p><div className="modal-actions"><button className="button secondary" onClick={() => setRemoving(null)}>Keep code</button><button className="button" onClick={() => { change(s => { s.codes = s.codes.filter(c => c.code !== removing); }); setRemoving(null); }}>Delete code</button></div></Modal>}
  </>;
}

function AdvertEditor({ kind, value, onChange, bare = false }: { kind: "banner" | "popup"; value: PromotionAdvert; onChange: (value: PromotionAdvert) => void; bare?: boolean }) {
  const [removing, setRemoving] = useState(false);
  const popup = kind === "popup";
  const patch = (next: Partial<PromotionAdvert>) => onChange({ ...value, ...next });
  const fields = <>
    <label className="promotion-toggle"><input type="checkbox" checked={value.enabled} onChange={e => patch({ enabled: e.target.checked })} /> Show on the storefront</label>
    {popup && <Field label="Top line" hint="The small title above the pop-up. Leave it empty to show only the close button."><input maxLength={80} value={value.topLine ?? "An invitation from RMS"} onChange={e => patch({ topLine: e.target.value })} /></Field>}
    {popup && <Field label="Headline"><input maxLength={120} value={value.title} onChange={e => patch({ title: e.target.value })} /></Field>}
    <Field label="Message"><textarea rows={popup ? 3 : 2} maxLength={1000} value={value.message} onChange={e => patch({ message: e.target.value })} /></Field>
    <Field label="Button text" hint="Leave blank for a message without a link."><input maxLength={60} value={value.buttonLabel} onChange={e => patch({ buttonLabel: e.target.value })} /></Field>
    <Field label="Button destination" hint="Choose a store page or a piece, collection or story ready to publish."><DestinationPicker value={value.buttonHref} onChange={buttonHref => patch({ buttonHref })} /></Field>
    {popup && <><MediaField label="Photograph (optional)" value={value.image} onChange={m => patch({ image: m.url, imageAlt: m.alt })} />{value.image && <><Field label="Image description"><input value={value.imageAlt} onChange={e => patch({ imageAlt: e.target.value })} /></Field><button className="text-button" onClick={() => patch({ image: "", imageAlt: "" })}>Remove photograph</button></>}</>}
    {popup && <><MediaField label="Corner picture (optional)" value={value.cornerImage ?? ""} onChange={m => patch({ cornerImage: m.url })} />
      <p className="muted promotion-hint">A small cut-out with a see-through background (PNG or WebP), like a wrapped gift. It sits in a bottom corner of the pop-up.</p>
      {value.cornerImage && <><Field label="Corner"><SelectMenu label="Corner" value={value.cornerSide ?? "left"} options={[{ value: "left", label: "Bottom left" }, { value: "right", label: "Bottom right" }]} onChange={side => patch({ cornerSide: side as "left" | "right" })} /></Field>
        <button className="text-button" onClick={() => { const next = { ...value }; delete next.cornerImage; delete next.cornerSide; onChange(next); }}>Remove corner picture</button></>}</>}
    <div className={`promotion-preview ${popup ? "is-popup" : "is-banner"}`} aria-label={`${popup ? "Popup" : "Banner"} preview`}>
      {popup && (value.topLine ?? "An invitation from RMS").trim() && <small className="promotion-preview-topline">{value.topLine ?? "An invitation from RMS"}</small>}
      {popup && value.image && <img src={value.image} alt={value.imageAlt} />}
      {popup && <h3>{value.title || "Your headline goes here"}</h3>}
      <p>{value.message || "Your message goes here"}</p>
      {value.buttonLabel && <span>{value.buttonLabel} →</span>}
      {popup && value.cornerImage && <img className={`promotion-preview-corner is-${value.cornerSide ?? "left"}`} src={value.cornerImage} alt="" />}
    </div>
  </>;
  if (bare) return fields;
  return <section className="panel form-panel promotion-advert">
    <div className="promotion-section-heading"><div><h2>Announcement bar</h2>
      <p className="muted">The slim line above the RIVERMINDSTYLE logo, on every page.</p></div>
      <span className={`badge ${value.enabled ? "green" : ""}`}>{value.enabled ? "On" : "Off"}</span></div>
    <div className="promotion-banner-fields">{fields}</div>
    <button className="button secondary" onClick={() => setRemoving(true)}><Trash2 size={15} /> Clear banner</button>
    {removing && <Modal title="Clear the banner?" onClose={() => setRemoving(false)}><p>This empties the announcement bar in your draft. Publish to remove it from the storefront.</p><div className="modal-actions"><button className="button secondary" onClick={() => setRemoving(false)}>Keep banner</button><button className="button" onClick={() => { onChange({ ...emptyAdvert }); setRemoving(false); }}>Clear banner</button></div></Modal>}
  </section>;
}

/** All pop-ups as one short list; each opens on its own to edit. They take turns on the shop. */
function PopupList() {
  const { content, update } = useContent();
  const settings = content.promotions ?? defaultPromotions;
  const [open, setOpen] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const change = (fn: (s: PromotionSettings) => void) =>
    update(c => { c.promotions ??= structuredClone(defaultPromotions); fn(c.promotions); });
  // The first pop-up lives in `popup`, the rest in `morePopups`; to the studio they are one list.
  const popups = [{ id: "main", ad: settings.popup }, ...(settings.morePopups ?? []).map(({ id, ...ad }) => ({ id, ad: ad as PromotionAdvert }))];
  const on = popups.filter(p => p.ad.enabled).length;
  const save = (id: string, value: PromotionAdvert) => change(s => {
    if (id === "main") s.popup = value;
    else s.morePopups = (s.morePopups ?? []).map(item => item.id === id ? { ...value, id } : item);
  });
  function remove(id: string) {
    change(s => {
      const more = s.morePopups ?? [];
      if (id === "main") {
        // The next pop-up moves up; with none left, the first slot is simply emptied.
        if (more.length) { const [{ id: _, ...next }, ...rest] = more; s.popup = next as PromotionAdvert; s.morePopups = rest; }
        else s.popup = { ...emptyAdvert };
      } else s.morePopups = more.filter(item => item.id !== id);
      if (!s.morePopups?.length) delete s.morePopups;
    });
  }
  function add() {
    const id = crypto.randomUUID();
    change(s => { s.morePopups = [...(s.morePopups ?? []), { ...emptyAdvert, id }]; });
    setOpen(id);
  }
  const editing = popups.find(p => p.id === open);
  const position = editing ? popups.indexOf(editing) + 1 : 0;
  const removingIndex = popups.findIndex(p => p.id === removing);
  return <section className="panel promotion-popups">
    <div className="promotion-section-heading"><div><h2>Pop-ups</h2>
      <p className="muted">{on ? `${on} switched on` : "None switched on"} · Each visit shows one. With several on, they take turns, so a returning visitor sees the next. Never on checkout.</p></div>
      {popups.length < 10 && <button className="button" onClick={add}><Plus size={16} /> Add pop-up</button>}</div>
    <div className="promotion-code-list">{popups.map((p, index) => {
      const empty = !p.ad.title.trim() && !p.ad.message.trim();
      return <div className="promotion-code promotion-popup-row" key={p.id}>
        <div className="promotion-popup-thumb">{p.ad.image ? <Thumb src={p.ad.image} /> : <span aria-hidden="true">{index + 1}</span>}</div>
        <div><strong className="promotion-sale-name">{p.ad.title.trim() || (empty ? "Empty pop-up" : "No headline")}</strong>
          <p>{p.ad.message.trim() ? p.ad.message.trim().slice(0, 90) + (p.ad.message.trim().length > 90 ? "…" : "") : "No message yet"}</p>
          <small>Pop-up {index + 1}{p.ad.buttonLabel ? ` · Button: ${p.ad.buttonLabel}` : ""}</small></div>
        <span className={`badge ${p.ad.enabled ? "green" : ""}`}>{p.ad.enabled ? "On" : "Off"}</span>
        <div className="row-actions">
          <button className="button secondary" onClick={() => setOpen(p.id)}>Edit</button>
          <button className="button secondary" onClick={() => save(p.id, { ...p.ad, enabled: !p.ad.enabled })}>{p.ad.enabled ? "Switch off" : "Switch on"}</button>
          {!(popups.length === 1 && empty) && <button className="icon-button" aria-label={`Delete pop-up ${index + 1}`} onClick={() => setRemoving(p.id)}><Trash2 size={16} /></button>}
        </div>
      </div>;
    })}</div>
    {editing && <Modal title={`Pop-up ${position}`} onClose={() => setOpen(null)} wide>
      <AdvertEditor bare kind="popup" value={editing.ad} onChange={value => save(editing.id, value)} />
      <div className="modal-actions"><button className="button" onClick={() => setOpen(null)}>Done</button></div>
    </Modal>}
    {removing && removingIndex >= 0 && <Modal title={`Delete pop-up ${removingIndex + 1}?`} onClose={() => setRemoving(null)}>
      <p>It leaves your draft now, and the shop when you publish.</p>
      <div className="modal-actions"><button className="button secondary" onClick={() => setRemoving(null)}>Keep pop-up</button>
        <button className="button" onClick={() => { remove(removing); setRemoving(null); }}>Delete pop-up</button></div>
    </Modal>}
  </section>;
}

const dayLabel = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
/** "10–13 December" within one month, otherwise "28 November – 2 December". */
const dayRange = (from: string, to: string) =>
  from.slice(0, 7) === to.slice(0, 7) ? `${Number(from.slice(8))}–${dayLabel(to)}` : `${dayLabel(from)} – ${dayLabel(to)}`;
const cedis = (value: number) => value.toLocaleString("en-GH", { minimumFractionDigits: 2 });

function saleStatus(sale: Sale, now = Date.now()) {
  const range = saleWindow(sale);
  if (!sale.active) return { label: "Off", live: false };
  if (!range) return { label: "Check the dates", live: false };
  if (now < range.start) return { label: `Starts ${dayLabel(sale.startsOn)}`, live: false };
  if (now > range.end) return { label: "Ended", live: false };
  return { label: `Live · ends ${dayLabel(sale.endsOn)}`, live: true };
}

/** How many pieces a sale touches; colour-only entries count once per piece. */
const pieceCount = (sale: Sale) => new Set(sale.pieces.map(id => id.split("/")[0])).size;

function freshSale(): Sale {
  return { id: "", name: "", percent: 20, startsOn: "", endsOn: "", pieces: [], active: true };
}

/** Sales take a percent off chosen pieces for whole days; prices switch on and off by themselves. */
function SalesEditor() {
  const { content, update } = useContent();
  const sales = content.promotions?.sales ?? [];
  const [editing, setEditing] = useState<Sale | null>(null);
  const [original, setOriginal] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Sale | null>(null);
  const [error, setError] = useState("");
  const change = (fn: (sales: Sale[]) => Sale[]) =>
    update(c => { c.promotions ??= structuredClone(defaultPromotions); c.promotions.sales = fn(c.promotions.sales ?? []); });
  function open(sale?: Sale) {
    setOriginal(sale?.id ?? null);
    setEditing(sale ? { ...sale, pieces: [...sale.pieces] } : freshSale());
    setError("");
  }
  function save() {
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) return setError("Name the sale, for example “December sale”.");
    if (!(Number.isInteger(editing.percent) && editing.percent >= 1 && editing.percent <= 90)) return setError("Enter a whole percent from 1 to 90.");
    if (!saleWindow(editing)) return setError("Choose the first and last day. The last day can’t be before the first.");
    if (!editing.pieces.length) return setError("Choose at least one piece.");
    const id = original ?? createContentHandle(name, sales.map(s => s.id), "sale");
    const next = { ...editing, id, name };
    change(list => original ? list.map(s => s.id === original ? next : s) : [...list, next]);
    setEditing(null);
  }
  return <section className="panel promotion-sales">
    <div className="promotion-section-heading"><div><h2>Sales</h2>
      <p className="muted">A percent off chosen pieces for whole days, Ghana time. Waitlist codes give 25% on the same pieces instead.</p></div>
      <button className="button" onClick={() => open()}><Plus size={16} /> Create sale</button></div>
    {!sales.length ? <p className="promotion-empty">No sales yet.</p> :
      <div className="promotion-code-list">{sales.map(sale => {
        const status = saleStatus(sale);
        return <div className="promotion-code" key={sale.id}>
          <div><strong className="promotion-sale-name">{sale.name}</strong>
            <p>{sale.percent}% off · {saleWindow(sale) ? dayRange(sale.startsOn, sale.endsOn) : "No dates"} · {pieceCount(sale)} {pieceCount(sale) === 1 ? "piece" : "pieces"}</p></div>
          <span className={`badge ${status.live ? "green" : ""}`}>{status.label}</span>
          <div className="row-actions"><button className="button secondary" onClick={() => open(sale)}>Edit</button>
            <button className="icon-button" aria-label={`Delete ${sale.name}`} onClick={() => setRemoving(sale)}><Trash2 size={16} /></button></div>
        </div>;
      })}</div>}
    {editing && <Modal title={original ? "Edit sale" : "Create a sale"} onClose={() => setEditing(null)}>
      <div className="form-grid">
        <Field label="Name"><input maxLength={80} placeholder="December sale" value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /></Field>
        <Field label="Percent off"><input type="number" min="1" max="90" step="1" value={Number.isFinite(editing.percent) ? editing.percent : ""} onChange={e => setEditing({ ...editing, percent: e.target.valueAsNumber })} /></Field>
      </div>
      <div className="form-grid">
        <Field label="First day"><input type="date" value={editing.startsOn} onChange={e => setEditing({ ...editing, startsOn: e.target.value, endsOn: editing.endsOn && editing.endsOn >= e.target.value ? editing.endsOn : e.target.value })} /></Field>
        <Field label="Last day" hint="Runs to the end of this day."><input type="date" min={editing.startsOn || undefined} value={editing.endsOn} onChange={e => setEditing({ ...editing, endsOn: e.target.value })} /></Field>
      </div>
      <SalePieces sale={editing} onChange={pieces => setEditing({ ...editing, pieces })} />
      <label className="promotion-toggle"><input type="checkbox" checked={editing.active} onChange={e => setEditing({ ...editing, active: e.target.checked })} /> On when published</label>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="modal-actions"><button className="button secondary" onClick={() => setEditing(null)}>Cancel</button><button className="button" onClick={save}>Apply to draft</button></div>
    </Modal>}
    {removing && <Modal title={`Delete ${removing.name}?`} onClose={() => setRemoving(null)}><p>Its prices go back to normal after you publish. Paid orders keep their discount.</p>
      <div className="modal-actions"><button className="button secondary" onClick={() => setRemoving(null)}>Keep sale</button>
        <button className="button" onClick={() => { change(list => list.filter(s => s.id !== removing.id)); setRemoving(null); }}>Delete sale</button></div></Modal>}
  </section>;
}

/** Piece picker like a collection's; pieces with several colours can be limited to some of them. */
function SalePieces({ sale, onChange }: { sale: Sale; onChange: (pieces: string[]) => void }) {
  const { content } = useContent();
  const pieces = [...content.products, ...content.customDesigns];
  const others = (id: string) => sale.pieces.filter(entry => entry !== id && !entry.startsWith(`${id}/`));
  const colours = (piece: Product) => piece.colourways ?? [];
  const chosenColours = (piece: Product) =>
    sale.pieces.includes(piece.id) ? colours(piece).map(way => way.id) : colours(piece).filter(way => sale.pieces.includes(`${piece.id}/${way.id}`)).map(way => way.id);
  function togglePiece(piece: Product, on: boolean) {
    onChange(on ? [...others(piece.id), piece.id] : others(piece.id));
  }
  function toggleColour(piece: Product, colourId: string) {
    const current = new Set(chosenColours(piece));
    if (current.has(colourId)) current.delete(colourId); else current.add(colourId);
    const all = colours(piece).every(way => current.has(way.id));
    onChange([...others(piece.id), ...(all ? [piece.id] : colours(piece).filter(way => current.has(way.id)).map(way => `${piece.id}/${way.id}`))]);
  }
  const count = pieceCount(sale);
  return <div className="promotion-sale-pieces">
    <h3>Pieces <span className="muted">{count ? `${count} chosen` : ""}</span></h3>
    {pieces.length > 0 && <div className="promotion-sale-quick">
      <button type="button" className="text-button" onClick={() => onChange(content.products.map(piece => piece.id))}>Select all ready to wear</button>
      <button type="button" className="text-button" onClick={() => onChange(pieces.map(piece => piece.id))}>Select everything</button>
      {sale.pieces.length > 0 && <button type="button" className="text-button" onClick={() => onChange([])}>Clear</button>}
    </div>}
    {!pieces.length ? <p className="muted">Add a piece in Catalog first.</p> :
      <div className="product-checklist">{pieces.map(piece => {
        const picked = chosenColours(piece);
        const selected = sale.pieces.includes(piece.id) || picked.length > 0;
        const multi = colours(piece).length > 1;
        const percent = Number.isFinite(sale.percent) ? sale.percent : 0;
        return <div key={piece.id} className="promotion-sale-piece">
          <label>
            <input type="checkbox" checked={selected} onChange={e => togglePiece(piece, e.target.checked)} />
            <Thumb src={piece.image} />
            <span>{piece.name}
              <small>{piece.category}{piece.status === "draft" ? " · Draft" : ""}{selected && multi ? ` · ${picked.length === colours(piece).length ? "All colours" : `${picked.length} of ${colours(piece).length} colours`}` : ""}</small></span>
            <span className="promotion-sale-price">{selected && percent ? <><s>{cedis(piece.price)}</s> {cedis(discounted(piece.price, percent))}</> : cedis(piece.price)}</span>
          </label>
          {selected && multi && <div className="promotion-colours" role="group" aria-label={`${piece.name} colours`}>
            {colours(piece).map(way => <button type="button" key={way.id} aria-pressed={picked.includes(way.id)} onClick={() => toggleColour(piece, way.id)}>
              {way.swatch && <i style={{ background: way.swatch }} />}{way.color || way.id}</button>)}
          </div>}
        </div>;
      })}</div>}
  </div>;
}

/** Pieces a promo code is limited to: search by name and tick. */
function CodePieces({ chosen, onChange }: { chosen: string[]; onChange: (ids: string[]) => void }) {
  const { content } = useContent();
  const [query, setQuery] = useState("");
  const pieces = [...content.products, ...content.customDesigns];
  const words = query.trim().toLowerCase();
  const shown = words ? pieces.filter(piece => piece.name.toLowerCase().includes(words)) : pieces;
  return <div className="promotion-code-pieces">
    <p className="muted">{chosen.length ? `Only on: ${pieceNames(chosen, pieces)}. Other pieces in the bag stay full price.` : "Tick the pieces this code takes money off."}</p>
    <input type="search" placeholder="Find pieces, for example Jaga" value={query} onChange={e => setQuery(e.target.value)} aria-label="Find pieces" />
    <div className="product-checklist">{shown.map(piece => <label key={piece.id}>
      <input type="checkbox" checked={chosen.includes(piece.id)} onChange={e => onChange(e.target.checked ? [...chosen, piece.id] : chosen.filter(id => id !== piece.id))} />
      <Thumb src={piece.image} />
      <span>{piece.name}<small>{content.products.includes(piece) ? "Ready to wear" : "Made to order"}</small></span>
    </label>)}{!shown.length && <p className="muted">No pieces match.</p>}</div>
  </div>;
}
