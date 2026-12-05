import { ArrowUpRight, Calendar, CheckCircle2, ShoppingBag } from "lucide-react";
import { launchAt } from "../../../shared/launch.mjs";
import { saleRunning, saleWindow } from "../../../shared/sale.mjs";
import type { Sale } from "../../../shared/content.types";
import { money } from "../revenue/revenue.model";
import "./attention.styles.css";

export type AttentionOrder = {
  id: string;
  date: string;
  name: string;
  total: number;
  paid?: boolean;
  status?: string;
  address?: { country?: string };
  items?: { quantity: number }[];
};

export type AttentionConsultation = {
  id: string;
  date?: string;
  name?: string;
  service?: string;
  status?: string;
  appointment?: string;
  scheduledAt?: string;
  paid?: boolean;
};

const steps: Record<string, string> = {
  confirmed: "Payment confirmed",
  preparing: "Preparing",
  courier: "With the courier",
  "on-the-way": "Courier on the way",
};

/** Orders opened from here are picked up by the Orders page. */
export const openOrderKey = "rms-open-order";

const day = 86_400_000;
const shortDay = (value: string | number) =>
  new Intl.DateTimeFormat("en-GH", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(value));
const shortTime = (value: string) =>
  new Intl.DateTimeFormat("en-GH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(
    new Date(value),
  );
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** One line on where the shop stands: the countdown before launch, then the sale. */
function shopLine(sales: Sale[], now: number) {
  if (now < launchAt) {
    const left = launchAt - now;
    const when = left >= day ? plural(Math.ceil(left / day), "day") : plural(Math.max(1, Math.ceil(left / 3_600_000)), "hour");
    return `The shop opens in ${when}, at midnight on ${shortDay(launchAt)}.`;
  }
  const running = sales.find((sale) => saleRunning(sale, now));
  if (running) {
    const period = saleWindow(running)!;
    return `${running.name} is on · ${running.percent}% off until ${shortDay(period.end)}.`;
  }
  const next = sales
    .filter((sale) => sale.active !== false && (saleWindow(sale)?.start ?? 0) > now)
    .sort((a, b) => saleWindow(a)!.start - saleWindow(b)!.start)[0];
  if (next) return `The shop is open. ${next.name} starts ${shortDay(saleWindow(next)!.start)}.`;
  return "The shop is open.";
}

function consultationTime(item: AttentionConsultation) {
  return item.scheduledAt || item.appointment || "";
}

export function Attention({
  orders,
  consultations,
  sales,
  loading,
  navigate,
}: {
  orders: AttentionOrder[];
  consultations: AttentionConsultation[];
  sales: Sale[];
  loading: boolean;
  navigate: (page: string) => void;
}) {
  const now = Date.now();
  const waitingOrders = orders
    .filter((order) => order.paid !== false && order.status !== "delivered")
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const today = new Date(now).toISOString().slice(0, 10);
  const waitingConsultations = consultations
    .filter(
      (item) =>
        item.paid !== false &&
        (item.status === "requested" ||
        (item.status === "confirmed" && consultationTime(item).slice(0, 10) >= today)),
    )
    .sort((a, b) => {
      // Requests still needing a time first, then the soonest appointment.
      const waiting = Number(b.status === "requested") - Number(a.status === "requested");
      return waiting || consultationTime(a).localeCompare(consultationTime(b));
    });
  const caughtUp = !loading && !waitingOrders.length && !waitingConsultations.length;

  function openOrder(id: string) {
    try {
      sessionStorage.setItem(openOrderKey, id);
    } catch {
      /* The Orders page still opens. */
    }
    navigate("orders");
  }

  return (
    <section className="panel attention">
      <div className="panel-heading">
        <h2>Needs your attention</h2>
        <span className="muted">WHAT’S WAITING</span>
      </div>
      <p className="attention-shop">{shopLine(sales, now)}</p>
      {caughtUp ? (
        <div className="attention-clear">
          <CheckCircle2 size={20} />
          <div>
            <strong>You’re all caught up.</strong>
            <p>New orders and appointment requests will appear here.</p>
          </div>
        </div>
      ) : (
        <div className="attention-columns">
          <div className="attention-group">
            <div className="attention-group-head">
              <span className="eyebrow">ORDERS TO ARRANGE</span>
              <span className="attention-count">{loading ? "…" : waitingOrders.length}</span>
            </div>
            {loading ? (
              <p className="attention-empty">Loading orders…</p>
            ) : waitingOrders.length ? (
              <>
                {waitingOrders.slice(0, 5).map((order) => {
                  const pieces = (order.items ?? []).reduce((sum, item) => sum + (item.quantity || 0), 0);
                  return (
                    <button key={order.id} type="button" className="attention-row" onClick={() => openOrder(order.id)}>
                      <span className="attention-icon">
                        <ShoppingBag size={15} />
                      </span>
                      <span className="attention-main">
                        <strong>{order.name}</strong>
                        <small>
                          {[order.address?.country, pieces ? plural(pieces, "piece") : "", shortDay(order.date)]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </span>
                      <span className="attention-side">
                        <strong>{money(order.total)}</strong>
                        <small className={`attention-step is-${order.status || "confirmed"}`}>
                          {steps[order.status || "confirmed"] || "Payment confirmed"}
                        </small>
                      </span>
                    </button>
                  );
                })}
                {waitingOrders.length > 5 && (
                  <button type="button" className="attention-more" onClick={() => navigate("orders")}>
                    See all {waitingOrders.length} orders <ArrowUpRight size={13} />
                  </button>
                )}
              </>
            ) : (
              <p className="attention-empty">Every order has been delivered.</p>
            )}
          </div>
          <div className="attention-group">
            <div className="attention-group-head">
              <span className="eyebrow">CONSULTATIONS</span>
              <span className="attention-count">{waitingConsultations.length}</span>
            </div>
            {waitingConsultations.length ? (
              <>
                {waitingConsultations.slice(0, 4).map((item) => {
                  const time = consultationTime(item);
                  return (
                    <button key={item.id} type="button" className="attention-row" onClick={() => navigate("consultations")}>
                      <span className="attention-icon">
                        <Calendar size={15} />
                      </span>
                      <span className="attention-main">
                        <strong>{item.name || "Appointment request"}</strong>
                        <small>{item.service || "Consultation"}</small>
                      </span>
                      <span className="attention-side">
                        <small className={`attention-step${item.status === "requested" ? " is-confirmed" : ""}`}>
                          {item.status === "requested"
                            ? "Needs a time"
                            : time.length > 10
                              ? shortTime(time)
                              : shortDay(time)}
                        </small>
                      </span>
                    </button>
                  );
                })}
                {waitingConsultations.length > 4 && (
                  <button type="button" className="attention-more" onClick={() => navigate("consultations")}>
                    See all {waitingConsultations.length} <ArrowUpRight size={13} />
                  </button>
                )}
              </>
            ) : (
              <p className="attention-empty">No appointments waiting.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
