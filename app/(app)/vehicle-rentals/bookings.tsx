"use client";

import { Inspection } from "./inspection";
import { CalendarCheck, CalendarPlus, CircleCheck, CircleX, KeyRound, MessageSquare } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "lib/api/api-client";
import { useWorkspaceDefaultCurrency } from "lib/workspace/use-workspace-currency";
import { listContacts } from "features/contacts/contact.api";
import { getWorkspaceMembers } from "features/workspace-members/workspace-members.api";

type Leg = { address: string; staffId: string; start: string; end: string };
type Inquiry = { _id: string; customer: string; contactId: string; start: string; end: string; modelName: string };
type Price = {
  due?: number;
  total: number;
  deposit: number;
  rent: number;
  deliveryFee: number;
  collectionFee: number;
  terms: string;
};
type Booking = Price & {
  customerPhone?: string;
  confirmedPhone?: boolean;
  requests?: { requestId: string; status: string; action: string; reason: string; start?: string; end?: string }[];
  _id: string;
  __v: number;
  vehicleId: string;
  registration: string;
  start: string;
  end: string;
  contactId: string;
  customer?: string;
  delivery?: Leg;
  returnVisit?: Leg;
  evidenceDispute?: boolean;
  canSettle?: boolean;
  reviewDueAt?: string;
  status: string;
};
const endpoint = "/vehicle-rentals/bookings";
const local = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
const when = (s: string) => new Date(s).toLocaleString();

export function Bookings({
  workspace,
  panel,
  button,
  onChange,
}: {
  workspace: string;
  panel: string;
  button: string;
  onChange: () => void;
}) {
  const [day, setDay] = useState(() => local(new Date()).slice(0, 10));
  const [editing, setEditing] = useState<Booking | null>();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [status, setStatus] = useState("");
  const [dates, setDates] = useState({start: "", end: ""});
  const [review, setReview] = useState<{ price: Price; payload: object }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [requestId, setRequestId] = useState("");
  const [legs, setLegs] = useState({ delivery: false, returnVisit: false });
  const { symbol } = useWorkspaceDefaultCurrency();
  const close = useQuery({
    queryKey: ["rental-day-close", workspace],
    enabled: false,
    queryFn: async () => (await apiClient.get<{ data: {
      day: string; timezone: string; receipts: Record<string, number>; refunds: number;
      advance: number; deposit: number; pending: number; unpaid: number; outstanding: { invoiceId: string; due: number }[];
    } }>(endpoint + "/day-close")).data.data,
  });
  const calendar = useQuery({
    queryKey: ["rental-calendar", workspace, day],
    enabled: !!day,
    queryFn: async () => {
      const start = new Date(day + "T00:00");
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      return (
        await apiClient.get<{ data: Booking[]; inquiries?: Inquiry[]; reviewers?: { _id: string; name: string }[]; defaultReviewerId?: string; pilot: boolean; canImportHistory: boolean; canSettle: boolean; canUploadEvidence: boolean }>(endpoint, {
          params: { start: start.toISOString(), end: end.toISOString() },
        })
      ).data;
    },
  });
  const contacts = useQuery({
    queryKey: ["rental-contacts", workspace, search],
    queryFn: () => listContacts({ search: search || undefined, limit: 100 }),
    enabled: editing === null,
  });
  const team = useQuery({
    queryKey: ["rental-team", workspace],
    queryFn: getWorkspaceMembers,
    enabled: editing !== undefined,
  });
  const fleet = useQuery({
    queryKey: ["rental-units", workspace],
    queryFn: async () =>
      (
        await apiClient.get<{ data: { _id: string; registration: string }[] }>(
          endpoint + "/vehicles",
        )
      ).data.data,
    enabled: editing !== undefined,
  });
  const [requested, setRequested] = useState<string>();
  const available = useQuery({
    queryKey: ["rental-free", workspace, dates.start, dates.end],
    enabled: editing === null && !!dates.start && dates.end > dates.start,
    queryFn: async () => (await apiClient.get<{data: {_id: string; registration: string}[]}>(
      "/vehicle-rentals/availability", {params: {
        start: new Date(dates.start).toISOString(), end: new Date(dates.end).toISOString(),
      }})).data.data,
  });
  const rows = calendar.data?.data.filter(b => (!status || b.status === status) &&
    [b.registration, b.customer, b.customerPhone].some(value => value?.toLowerCase().includes(filter.trim().toLowerCase())));
  const priority = (b: Booking) => b.status === "OUT" && Date.parse(b.end) <= Date.now() ? 0
    : b.requests?.some(r => r.status === "pending") ? 1 : ["CONFIRMED", "OUT"].includes(b.status) ? 2 : 3;
  const next = (b: Booking) => Date.parse(b.status === "OUT" ? b.end : b.start);
  rows?.sort((a,b) => priority(a) - priority(b) || next(a) - next(b));
  const proposal = editing?.requests?.find(r => r.requestId === requested);
  const rescheduling = editing?.status === "OUT" && !requested;
  function open(row?: Booking | null, customerRequestId?: string) {
    setRequested(customerRequestId);
    setDates({start: "", end: ""});
    setEditing(row);
    setReview(undefined);
    setError("");
    setSearch("");
    setRequestId(crypto.randomUUID());
    setLegs({ delivery: !!row?.delivery, returnVisit: !!row?.returnVisit });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    const instant = (key: string) => new Date(field(key)).toISOString();
    const leg = (key: "delivery" | "returnVisit") =>
      legs[key]
        ? {
            address: field(key + "Address"),
            staffId: field(key + "Staff"),
            start: instant(key + "Start"),
            end: instant(key + "End"),
          }
        : undefined;
    const cancel =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
      "cancel";
    setBusy(true);
    setError("");
    try {
      const change = editing
        ? {
            bookingId: editing._id,
            version: editing.__v,
            reason: field("reason"),
            customerRequestId: requested,
          }
        : undefined;
      if (
        cancel &&
        !window.confirm("Cancel this booking and free the vehicle?")
      )
        return;
      if (!rescheduling && !cancel && !review) {
        const schedule = {
          start: requested && editing ? editing.start : instant("start"),
          end: requested && editing ? editing.end : instant("end"),
          vehicleId: field("vehicle"),
          contactId: editing?.contactId ?? field("contact"),
          delivery: editing?.status === "OUT" ? undefined : leg("delivery"),
          returnVisit: leg("returnVisit"),
        };
        const {
          data: { data: price },
        } = await apiClient.post(endpoint, {
          action: "quote",
          schedule,
          change,
        });
        setReview({
          price,
          payload: {
            action: "confirm",
            accepted: price.accepted,
            schedule,
            change,
            requestId,
          },
        });
        return;
      }
      const saved = await apiClient.post(
        endpoint,
        rescheduling
          ? { action: "reschedule", returnVisit: leg("returnVisit"), change, requestId }
          : cancel ? { action: "cancel", change, requestId } : review!.payload,
      );
      setDay(local(new Date(saved.data.data.start)).slice(0, 10));
      setStatus("");
      setFilter("");
      open();
      onChange();
      await calendar.refetch();
    } catch (e) {
      const response = (e as { response?: { data?: { message?: string } } })
        .response;
      if (response) setReview(undefined);
      setError(
        response?.data?.message ||
          "Could not save. Check dates and your connection, then try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3">
      {calendar.data?.inquiries?.map(item => <WebsiteRequest key={item._id} item={item} button={button}
        done={() => { onChange(); void calendar.refetch(); }} />)}
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">Bookings</h2>
        <button onClick={() => setDay(local(new Date()).slice(0, 10))}>
          Today
        </button>
        <input
          aria-label="Calendar day"
          className="rounded border p-2"
          type="date"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
        <button className={button} disabled={busy} onClick={() => open(null)}>
          <CalendarPlus aria-hidden />New booking
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <input className="min-w-0 flex-1 rounded-lg border p-3" type="search" aria-label="Search bookings"
          placeholder="Name, phone or registration" value={filter} onChange={e => setFilter(e.target.value)} />
        <select className="rounded-lg border p-3" aria-label="Booking status" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All bookings</option><option value="CONFIRMED">Confirmed</option>
          <option value="OUT">With customer</option><option value="RETURNED">Returned</option><option value="CANCELLED">Cancelled</option>
        </select>
      </div>
      {calendar.data?.canImportHistory && (process.env.NODE_ENV !== "production" || !calendar.data.pilot) && <HistoryUpload key={workspace} button={button} />}
      {calendar.data?.canSettle && (process.env.NODE_ENV !== "production" || !calendar.data.pilot) && <details onToggle={e => {
        if (e.currentTarget.open) void close.refetch();
      }}>
        <summary className="cursor-pointer">Day close</summary>
        {close.isFetching ? <p>Checking payments…</p> : close.isError ? <p>Could not load day close.</p> :
          close.data && <>
            <p>Today · {close.data.day} ({close.data.timezone})</p>
            {Object.entries(close.data.receipts).map(([method, value]) =>
              <p key={method}>Received after corrections · {method.replaceAll("_", " ")} {symbol}{value}</p>)}
            <p>Refunds paid {symbol}{close.data.refunds}</p>
            <p>Currently held · Advances {symbol}{close.data.advance} · Deposits {symbol}{close.data.deposit}</p>
            {close.data.outstanding.map(i => <p key={i.invoiceId}>Invoice {i.invoiceId} · Due {symbol}{i.due}</p>)}
            <p>Pending refunds included above {symbol}{close.data.pending} · Unpaid invoices {symbol}{close.data.unpaid}</p>
          </>}
        <button className={button} disabled={close.isFetching} onClick={() => close.refetch()}>Refresh totals</button>
      </details>}
      {calendar.isError && (
        <p>
          Could not load bookings.{" "}
          <button onClick={() => calendar.refetch()}>Try again</button>
        </p>
      )}
      {!calendar.data?.data.length && calendar.isSuccess && (
        <p>No bookings this day.</p>
      )}
      {!!calendar.data?.data.length && !rows?.length && <p>No bookings match these filters.</p>}
      {rows?.map((b) => (
        <article key={b._id} className="rounded-lg border p-3">
          {priority(b) === 0 && <p className="font-semibold text-red-700">Return overdue</p>}
          <strong className="flex items-center gap-2">
            {b.status === "OUT" ? <KeyRound aria-hidden /> : b.status === "RETURNED" ? <CircleCheck aria-hidden /> :
              b.status === "CANCELLED" ? <CircleX aria-hidden /> : <CalendarCheck aria-hidden />}
            {b.customer} · {b.registration} ·{" "}
            {b.status === "CANCELLED"
              ? "Cancelled"
              : b.status === "OUT"
                ? Date.parse(b.end) <= Date.now() ? "Overdue · With customer" : "With customer"
                : b.status === "RETURNED"
                  ? "Returned"
                  : "Confirmed"}
          </strong>
          <p>
            {when(b.start)} to {when(b.end)} · {symbol}
            {b.total} including deposit
          </p>
          <p>
            {b.delivery ? "Deliver to " + b.delivery.address : "Counter pickup"}{" "}
            /{" "}
            {b.returnVisit
              ? "Collect from " + b.returnVisit.address
              : "Counter return"}
          </p>
          {b.status === "OUT" && b.returnVisit && Date.parse(b.returnVisit.end) <= Date.now() && (
            <button className="underline" disabled={busy} onClick={() => open(b)}>
              Missed collection · Reschedule
            </button>
          )}
          {b.status === "CONFIRMED" && (
            <button
              className="underline"
              disabled={busy}
              onClick={() => open(b)}
            >
              View or change
            </button>
          )}
          {b.customerPhone && (
            <details>
              <summary className="cursor-pointer">Customer access · {b.confirmedPhone ? "Confirmed" : "Needs review"}</summary>
              <p>Check that {b.customerPhone} belongs to this customer before sharing their rental history.</p>
              <button className="underline" onClick={async () => {
                if (!window.confirm(b.confirmedPhone ? "Remove access to this customer’s rentals?" :
                  "I checked this number and the customer’s identity. Allow access to their rental history?")) return;
                try {
                  await apiClient.put(endpoint + "/" + b._id + "/customer-confirmation",
                    { phone: b.customerPhone, confirmed: !b.confirmedPhone });
                  await calendar.refetch();
                } catch { window.alert("Check the customer in CRM and try again."); }
              }}>{b.confirmedPhone ? "Remove access" : "Confirm customer"}</button>
            </details>
          )}
          {b.requests?.filter(r => r.status === "pending").map(r => (
            <div key={r.requestId} className="my-2 rounded-lg bg-amber-50 p-3 text-slate-900">
              <p className="flex items-center gap-2"><MessageSquare aria-hidden />Customer wants to {r.action} · {r.reason}</p>
              <p>{r.start && when(r.start)} {r.end && "until " + when(r.end)}</p>
              <button className={button + " mr-4 min-h-12"} onClick={() => open({
                ...b, start: r.start ?? b.start, end: r.end ?? b.end,
              }, r.requestId)}>Review request</button>
              <button className="underline" onClick={async () => {
                const reason = window.prompt("Why are you declining? The customer will see this.");
                if (!reason?.trim()) return;
                try {
                  await apiClient.post(endpoint + "/" + b._id + "/requests/" + encodeURIComponent(r.requestId) + "/decline", { reason });
                  await calendar.refetch();
                } catch { window.alert("Reload the booking before deciding."); }
              }}>Decline</button>
            </div>
          ))}
          {b.canSettle && <Settlement booking={b} workspace={workspace} button={button} pilot={calendar.data?.pilot === true} />}
          {b.status !== "CANCELLED" && (
            <Inspection
              reviewers={calendar.data?.reviewers}
              defaultReviewerId={calendar.data?.defaultReviewerId}
              enabled={calendar.data?.canUploadEvidence === true}
              pilot={calendar.data?.pilot === true}
              key={b._id + b.status}
              booking={b}
              panel={panel}
              button={button}
              refresh={async () => {
                onChange();
                await calendar.refetch();
              }}
            />
          )}
        </article>
      ))}
      {editing !== undefined && (
        <form
          key={requestId}
          onSubmit={submit}
          onChange={() => setReview(undefined)}
        >
          <fieldset className={panel} disabled={busy}>
            <legend>
              {rescheduling ? "Reschedule collection · Price unchanged" : editing ? "Change booking" : "New booking"} · device time
            </legend>
            {!rescheduling && proposal?.action !== "cancel" && <>
            {(["start", "end"] as const).map((key) => (
              <label key={key}>
                {key === "start" ? "Pickup" : "Return"}
                <input
                  required
                  type="datetime-local"
                  name={key}
                  onChange={e => setDates(current => ({ ...current, [key]: e.target.value }))}
                  readOnly={!!requested}
                  defaultValue={
                    editing ? local(new Date(editing[key])) : undefined
                  }
                />
              </label>
            ))}
            <label>
              Vehicle
              {proposal?.action === "extend" ? <><input type="hidden" name="vehicle" value={editing?.vehicleId} /> {editing?.registration}</> :
              <select required name="vehicle" defaultValue={editing?.vehicleId}>
                <option value="">Choose vehicle</option>
                {(available.data ?? fleet.data)?.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.registration}
                  </option>
                ))}
              </select>}
            </label>
            {editing === null && dates.end && dates.start && <p role="status">
              {dates.end <= dates.start ? "Choose a return after pickup." : available.isFetching ? "Checking available vehicles…"
                : available.isError ? "Could not check availability. Review price to check again."
                : available.data?.length ? "Showing available vehicles. Availability is checked again when you confirm."
                : "No vehicles available. Try another time."}
            </p>}
            </>}
            {!editing && (
              <>
                <label>
                  Find customer
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <label>
                  Customer
                  <select name="contact" required>
                    <option value="">Choose customer</option>
                    {contacts.data?.data.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.displayName} {c.phoneNumber}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {(["delivery", "returnVisit"] as const).map((key) => {
              if (proposal?.action === "cancel") return null;
              if (editing?.status === "OUT" && key === "delivery") return null;
              const old = editing?.[key];
              return (
                <div className="space-y-2" key={key}>
                  <label>
                    <input
                      type="checkbox"
                      checked={legs[key]}
                      disabled={rescheduling || proposal?.action === "extend"}
                      onChange={(e) =>
                        setLegs({ ...legs, [key]: e.target.checked })
                      }
                    />
                    Doorstep {key === "delivery" ? "delivery" : "collection"}
                  </label>
                  {legs[key] && (
                    <>
                      <label>
                        Address
                        <input
                          name={key + "Address"}
                          readOnly={rescheduling}
                          required
                          defaultValue={old?.address}
                        />
                      </label>
                      <label>
                        Assigned staff
                        <select
                          required
                          name={key + "Staff"}
                          defaultValue={old?.staffId}
                        >
                          <option value="">Choose staff</option>
                          {team.data?.members
                            .filter((m) => m.status === "active")
                            .map((m) => (
                              <option key={m.userId} value={m.userId}>
                                {m.user?.name || m.user?.email}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label>
                        Travel starts
                        <input
                          type="datetime-local"
                          name={key + "Start"}
                          required
                          defaultValue={
                            old ? local(new Date(old.start)) : undefined
                          }
                        />
                      </label>
                      <label>
                        Visit and travel end
                        <input
                          type="datetime-local"
                          name={key + "End"}
                          required
                          defaultValue={
                            old ? local(new Date(old.end)) : undefined
                          }
                        />
                      </label>
                    </>
                  )}
                </div>
              );
            })}
            {editing && (
              <label>
                {requested ? "Decision for the customer" : "Reason for change"}
                <input required name="reason" />
              </label>
            )}
            {review && (
              <div className="sm:col-span-2">
                <p>
                  Rent {symbol}
                  {review.price.rent} · Delivery {symbol}
                  {review.price.deliveryFee} · Collection {symbol}
                  {review.price.collectionFee} · Deposit {symbol}
                  {review.price.deposit}
                </p>
                <strong>
                  Total {symbol}
                  {review.price.total}
                </strong>
                <p>Rental charges {symbol}{review.price.total - review.price.deposit} · Refundable deposit {symbol}{review.price.deposit}</p>
                <p>{review.price.terms}</p>
                {review.price.due !== undefined && <p>Rent and fees still due {symbol}{review.price.due}</p>}
              </div>
            )}
            {error && <p role="alert">{error}</p>}
            {proposal?.action !== "cancel" && <button className={button} type="submit">
              {rescheduling ? "Save collection" : review ? proposal ? "Approve request" : "Confirm booking" : "Review price"}
            </button>}
            {editing && !rescheduling && (!proposal || proposal.action === "cancel") && (
              <button type="submit" value="cancel" className="text-red-700">
                Cancel booking
              </button>
            )}
            <button type="button" onClick={() => open()}>
              Close
            </button>
          </fieldset>
        </form>
      )}
    </section>
  );
}

type Receipt = {
  _id: string;
  action: "receipt" | "reverse" | "reserve" | "review" | "paid" | "failed" | "charge" | "invoice" | "fine";
  invoiceId?: string;
  charge?: number;
  invoiceTotal?: number;
  dueAtIssue?: number;
  method?: string;
  refundId?: string;
  disputedAmount?: number;
  advance: number;
  deposit: number;
  reversalOf?: string;
  reason?: string;
  reference?: string;
};

function Settlement({booking, workspace, button, pilot}: {booking: Booking; workspace: string; button: string; pilot: boolean}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [requestId, setId] = useState(() => crypto.randomUUID());
  const {symbol} = useWorkspaceDefaultCurrency();
  const path = endpoint + "/" + booking._id + "/settlement";
  const history = useQuery({
    queryKey: ["rental-money", workspace, booking._id, booking.status, booking.total],
    enabled: open,
    queryFn: async () => (await apiClient.get<{ data: Receipt[]; bill: number; targets: string[]; canReview: boolean; canInvoice: boolean; totals: {advance: number; deposit: number; pending: number} }>(path)).data,
  });
  async function record(input: object) {
    setBusy(true);
    setError("");
    try {
      await apiClient.post(path, { ...input, requestId });
      setId(crypto.randomUUID());
      await history.refetch();
    } catch (e) {
      const response = (e as { response?: {data?: {message?: string}} }).response;
      setError(response?.data?.message ?? "Check the payment history before retrying.");
      await history.refetch();
    } finally {
      setBusy(false);
    }
  }
  const refund = booking.status === "CANCELLED" || booking.status === "RETURNED";
  const issued = history.data?.data.some(r => r.action === "invoice");
  const labels = { fine:"Fine invoice", charge: "Extra charge", invoice:"Invoice", receipt: "Received", reverse: "Reversed", review: "Challan checked", reserve: "Refund requested", paid: "Refund paid", failed: "Refund failed" };
  return <details onToggle={e => setOpen(e.currentTarget.open)}>
    <summary className="cursor-pointer">Payments and deposit</summary>
    {history.isFetching && <p>Checking payments…</p>}
    {history.isError && <button onClick={() => history.refetch()}>Reload payments</button>}
    {history.isSuccess && !history.isFetching && <fieldset disabled={busy} className="space-y-2">
      <p>Advance held {symbol}{history.data.totals.advance} · Deposit held {symbol}{history.data.totals.deposit} · Pending refunds {symbol}{history.data.totals.pending}</p>
      {!history.data.data.length && <p>No payments yet.</p>}
      {history.data.data.map(row => <div key={row._id}>
        <p>{labels[row.action]} · {row.method?.replace("_", " ")} {(row.action === "invoice" || row.action === "fine") ? <>{row.invoiceId} · Total {symbol}{row.invoiceTotal} · Due at issue {symbol}{row.dueAtIssue}</> :
          row.action === "charge" ? <>{symbol}{row.charge}</> : row.action === "review"
          ? <>Still disputed {symbol}{row.disputedAmount}</>
          : <>Rent {symbol}{row.advance} · Deposit {symbol}{row.deposit}</>} {row.reference} {row.reason}</p>
        {row.action === "reserve" && !history.data.data.some(r => r.refundId === row._id) && <>
          <strong>Pending · Check the transfer before retrying.</strong>
          <button className="underline" onClick={() => {
            const reference = window.prompt("Enter the verified payout reference")?.trim();
            if (reference) void record({action:"paid", refundId:row._id, reference});
          }}>Confirm payout</button>
          <button className="underline" onClick={() => {
            const reason = window.prompt("How did you verify the transfer failed?")?.trim();
            if (reason) void record({action:"failed", refundId:row._id, reason});
          }}>Mark failed</button>
        </>}
        {row.action === "receipt" && !history.data.data.some(r => r.reversalOf === row._id) &&
          <button className="underline" onClick={() => {
            const reason = window.prompt("Why is this payment entry incorrect? This does not send a refund.")?.trim();
            if (reason) void record({action: "reverse", reversalOf: row._id, reason});
          }}>Correct this entry</button>}
      </div>)}
      {issued && history.data.canReview && history.data.canInvoice && <details>
        <summary>Report a later fine</summary>
        <form key={"fine"+requestId} className="grid gap-2" onSubmit={e => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const taxCode = String(data.get("taxCode")).trim();
          if (Boolean(taxCode) === data.has("noTax")) return setError("Choose exactly one tax option.");
          void record({action:"fine", incidentAt:new Date(String(data.get("incident"))).toISOString(),
            reason:data.get("reason"), reference:data.get("reference"), charge:Number(data.get("amount")),
            approved:true, taxCode:taxCode || null, customerType:data.get("target")});
        }}>
          <label>Incident time<input type="datetime-local" name="incident" required /></label>
          <label>Fine amount<input type="number" name="amount" min="0.01" step="0.01" required /></label>
          <label>Reason<input name="reason" required /></label>
          <label>Fine reference<input name="reference" required /></label>
          <label>Bill to<select name="target" required>
            {history.data.targets.length !== 1 && <option value="">Choose customer</option>}
            {history.data.targets.map(target => <option key={target} value={target}>{target === "PERSON" ? "Person" : "Company"}</option>)}
          </select></label>
          <label>Shop tax code<input name="taxCode" /></label>
          {pilot && <label><input type="checkbox" name="noTax" /> No tax on this synthetic test bill</label>}
          <label><input type="checkbox" required /> I checked the incident and approve this separate invoice</label>
          <button className={button}>Issue fine invoice</button>
        </form>
      </details>}
      {booking.status === "RETURNED" && !issued && <>
        <p>Running bill before tax {symbol}{history.data.bill}</p>
        <form key={"charge"+requestId} className="grid gap-2" onSubmit={e => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          void record({action:"charge", reason:data.get("reason"), reference:data.get("reference"),
            charge:Number(data.get("charge")), approved:true});
        }}>
          <label>Extra charge<input name="charge" type="number" min="0.01" step="0.01" required /></label>
          <label>Reason for charge<input name="reason" required /></label>
          <label>Charge evidence<input name="reference" required /></label>
          <label><input type="checkbox" required /> Customer agreed to this charge</label>
          <button className={button}>Add charge</button>
        </form>
        {history.data.canInvoice && history.data.data.some(r => r.action === "review") && (
          !history.data.targets.length ? <p>Link this contact to a person or company in CRM before billing.</p> :
          <form key={"bill"+requestId} className="grid gap-2" onSubmit={e => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const taxCode = String(data.get("taxCode")).trim();
            if (!taxCode && !data.has("noTax")) return setError("Enter a shop tax code or select no tax.");
            if (taxCode && data.has("noTax")) return setError("Choose only one tax option.");
            void record({action:"invoice", deposit:Number(data.get("apply")), approved:true,
              taxCode:taxCode || null, customerType:data.get("target")});
          }}>
            <label>Bill to<select name="target" required>
              {history.data.targets.length>1 && <option value="">Choose customer</option>}
              {history.data.targets.map(target => <option key={target} value={target}>{target === "PERSON" ? "Person" : "Company"}</option>)}
            </select></label>
            <label>Shop tax code<input name="taxCode" /></label>
            {pilot && <label><input type="checkbox" name="noTax" /> No tax on this synthetic test bill</label>}
            <label>Deposit to apply<input required type="number" min="0" step="0.01" name="apply" /></label>
            <label><input type="checkbox" required /> I approve applying held funds and issuing this invoice</label>
            <button className={button}>Issue invoice</button>
          </form>
        )}
      </>}
      {booking.status === "RETURNED" && history.data.canReview && !issued && <form key={"check"+requestId} className="grid gap-2" onSubmit={e => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        void record({action:"review", reason:data.get("reason"), reference:data.get("reference"), disputedAmount:Number(data.get("disputed"))});
      }}>
        <strong>Check challan {booking.reviewDueAt && "by " + when(booking.reviewDueAt)}</strong>
        <label>Check result<input required name="reason" /></label>
        <label>Evidence reference<input required name="reference" /></label>
        <label>Amount still disputed<input required type="number" name="disputed" step="0.01" min="0" /></label>
        <button className={button}>Save manual check</button>
      </form>}
      {(!refund || booking.status === "CANCELLED" || history.data.data.some(r => r.action === "review")) && <form key={requestId} className="grid gap-2" onSubmit={e => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        void record({action:refund ? "reserve" : "receipt", method:data.get("method"), advance:Number(data.get("advance")),
          deposit:Number(data.get("deposit")), reference:String(data.get("reference") ?? "").trim() || undefined});
      }}>
        {(booking.status !== "RETURNED" || issued) && <label>{refund ? "Advance to refund" : "Rent received"}<input type="number" min="0" step="0.01" name="advance" defaultValue="0" required /></label>}
        <label>{refund ? "Deposit to refund" : "Deposit received"}<input type="number" min="0" step="0.01" name="deposit" defaultValue="0" required /></label>
        <label>Paid by<select name="method"><option value="CASH">Cash</option><option>UPI</option><option value="BANK_TRANSFER">Bank transfer</option></select></label>
        {!refund && <label>Payment reference<input name="reference" /></label>}
        <button className={button}>{refund ? "Reserve refund" : "Record payment"}</button>
      </form>}
    </fieldset>}
    {error && <p role="alert">{error}</p>}
  </details>;
}

function HistoryUpload({button}: {button: string}) {
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<{amount: number; count: number; timezone: string; preview?: string; committed: boolean}>();
  const {symbol} = useWorkspaceDefaultCurrency();
  async function upload() {
    if (!file || busy) return;
    setError("");
    setBusy(true);
    try {
      const rows = JSON.parse(await file.text());
      const response = await apiClient.post(endpoint + "/history", {rows, preview:summary?.preview});
      setSummary(response.data.data);
    } catch (e) {
      const response = (e as { response?: {data?: {message?: string}} }).response;
      setError(response?.data?.message ?? "Check the file and connection. Preview it again.");
      setSummary(undefined);
    } finally { setBusy(false); }
  }
  return <details className="rounded-lg border p-3">
    <summary>Upload past rentals</summary>
    <p>Use a history file for completed rentals with no outstanding balance. This will not create invoices or notify customers.</p>
    <a className="underline" download="rental-history.json" href={"data:application/json;charset=utf-8,"+encodeURIComponent(JSON.stringify([{
      sourceReference:"Original booking number",contactId:"CRM contact ID",vehicleId:"Vehicle ID",
      start:"2025-01-01T09:00:00+05:30",end:"2025-01-02T09:00:00+05:30",amount:500,
      evidenceReference:"Source receipt",reason:"Opening history"
    }],null,2))}>Download example</a>
    <input type="file" accept=".json" aria-label="Past rentals" disabled={busy}
      onChange={e=>{setFile(e.target.files?.[0]);setSummary(undefined);setError("");}} />
    {summary && <p>{summary.committed ? "Saved" : "Ready to save"} · {summary.count} rentals · {symbol}{summary.amount} · {summary.timezone}</p>}
    {error && <p role="alert">{error}</p>}
    {!summary?.committed && <button className={button} disabled={!file||busy} onClick={upload}>
      {summary?.preview ? "Save past rentals" : "Preview past rentals"}
    </button>}
  </details>;
}

function WebsiteRequest({ item, button, done }: { item: Inquiry; button: string; done: () => void }) {
  const [choices, setChoices] = useState<{ _id: string; registration: string }[]>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const path = endpoint + "/inquiries/" + item._id;
  async function decide(vehicleId?: string) {
    setBusy(true);
    setMessage("");
    try {
      if (!vehicleId) {
        setChoices((await apiClient.get(path + "/vehicles")).data.data);
        return;
      }
      if (vehicleId === "decline") {
        if (!window.confirm("Decline this website request?")) return;
        await apiClient.post(path + "/decline");
      } else {
        const { contactId, start, end } = item;
        const payload = { inquiryId: item._id, schedule: { vehicleId, contactId, start, end } };
        const quote = (await apiClient.post(endpoint, { ...payload, action: "quote" })).data.data;
        const plate = choices?.find(v => v._id === vehicleId)?.registration;
        if (!window.confirm(`Confirm ${plate} for ${item.customer}?\nRent ₹${quote.rent} + deposit ₹${quote.deposit} = ₹${quote.total}\n${quote.terms}`)) return;
        await apiClient.post(endpoint, { ...payload, action: "confirm", accepted: quote.accepted, requestId: "inquiry-" + item._id });
      }
      done();
    } catch (e) {
      setMessage((e as { response?: { data?: { message?: string } } }).response?.data?.message || "Refresh bookings to check the request.");
      setChoices(undefined);
    } finally { setBusy(false); }
  }
  return <fieldset disabled={busy} className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-slate-950">
    <strong>Website request · {item.modelName} · {item.customer}</strong>
    <p>Counter pickup · {new Date(item.start).toLocaleString()} to {new Date(item.end).toLocaleString()}</p>
    {message && <p role="alert">{message}</p>}
    {!choices ? <button className={button} onClick={() => decide()}>Find a vehicle</button>
      : !choices.length ? <p>No matching vehicle is free.</p> : choices.map(v =>
        <button key={v._id} className={button} onClick={() => decide(v._id)}>Review {v.registration}</button>)}
    <button className="ml-3 p-2 underline" onClick={() => decide("decline")}>Decline request</button>
  </fieldset>;
}
