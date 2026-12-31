"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

type Visit = { address: string; start: string; end: string };
type Booking = {
  _id: string; start: string; end: string; terms: string; status: string;
  rent: number; deposit: number; total: number; delivery?: Visit; returnVisit?: Visit;
  invoices: { invoiceId: string; grandTotal: number; balanceDue: number;
    lines: { productName: string; quantity: number; unitPrice: number }[] }[];
  requests?: { action: string; status: string; decision?: string; reason: string }[];
};
const when = (value: string) => new Date(value).toLocaleString();
const button = "rounded-lg bg-emerald-800 px-4 py-2 text-white disabled:opacity-50";

type Choice = { name: string; modelKey: string; start: string; end: string; total?: number };
export default function MyBookings({ endpoint, choice, clear }: { endpoint: string; choice?: Choice; clear: () => void }) {
  const panel = useRef<HTMLDetailsElement>(null);
  const [inquiries, setInquiries] = useState<{ _id: string; modelName: string; start: string; end: string; status: string }[]>([]);
  useEffect(() => {
    if (choice && panel.current) {
      panel.current.open = true;
      panel.current.scrollIntoView({ block: "start" });
    }
  }, [choice]);
  const [phone, setPhone] = useState("");
  const [rows, setRows] = useState<Booking[]>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [expires, setExpires] = useState(0);
  useEffect(() => {
    if (!expires) return;
    const timer = window.setTimeout(() => { setRows(undefined); setPhone(""); setMessage("Please sign in again."); }, expires - Date.now());
    return () => window.clearTimeout(timer);
  }, [expires]);

  async function call(path: string, body?: object) {
    const response = await fetch(endpoint + path, {
      cache: "no-store", credentials: "include",
      ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    if ([401, 403, 404].includes(response.status)) setRows(undefined);
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Please check the details.");
    return result;
  }
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try { await task(); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Please try again."); }
    finally { setBusy(false); }
  }
  async function refresh() {
    const result = await call("/bookings");
    setRows(result.data);
    setInquiries(result.inquiries ?? []);
    setExpires(result.expiresAt);
  }
  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      if (phone) {
        await call("/verify", { phone, code: form.get("code") });
        setPhone("");
        await refresh();
      } else {
        const number = String(form.get("phone"));
        await call("/login", { phone: number });
        setPhone(number);
      }
    });
  }
  return <details ref={panel} id="account" className="rounded-xl border bg-white p-4" onToggle={e => {
    if (e.currentTarget.open && !rows && !phone) void run(async () => {
      try { await refresh(); } catch { setRows(undefined); }
    });
  }}>
    <summary className="cursor-pointer font-semibold">My bookings</summary>
    <fieldset disabled={busy} className="mt-3 space-y-4 [&_input]:block [&_input]:rounded [&_input]:border [&_input]:p-2">
      {message && <p role="alert">{message}</p>}
      {choice && <div className="space-y-2 rounded-lg bg-stone-100 p-4">
        <strong>Counter pickup · {choice.name}</strong>
        <p>{when(choice.start)} to {when(choice.end)} · ₹{choice.total} with deposit</p>
        {!rows ? <p>Sign in with your verified number to send this request.</p> :
          !inquiries.some(i => i.status === "pending") && <button className={button} onClick={() => run(async () => {
            await call("/bookings/inquiries", { modelKey: choice.modelKey, start: new Date(choice.start).toISOString(), end: new Date(choice.end).toISOString() });
            clear();
            setMessage("Request sent. Wait for the shop to confirm.");
            await refresh();
          })}>Send booking request</button>}
        <button className="ml-4 underline" onClick={clear}>Go back</button>
      </div>}
      {!rows ? <form onSubmit={signIn} className="space-y-3">
        {phone ? <>
          <label>Code sent to {phone}<input key="code" name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" /></label>
          <button className={button}>Sign in</button>
          <button type="button" className="ml-4 underline" onClick={() => setPhone("")}>Request another code</button>
        </> : <>
          <label>Mobile number<input key="phone" name="phone" type="tel" required /></label>
          <button className={button}>Send sign-in code</button>
        </>}
      </form> : <>
        <button className="underline" onClick={() => run(refresh)}>Refresh bookings</button>
        <button className="ml-5 underline" onClick={() => run(async () => {
          setRows(undefined); setExpires(0); await call("/sign-out", {});
        })}>Sign out</button>
        {inquiries.map(i => <p key={i._id}>{i.modelName} · {when(i.start)} to {when(i.end)} · {i.status === "pending" ? "Waiting for the shop" : "Declined"}</p>)}
        {!rows.length && !inquiries.length && <p>No bookings found.</p>}
        {rows.map(row => <article key={row._id} className="space-y-2 border-t py-3">
          <h3 className="font-semibold">{row.status === "OUT" ? "With you" : row.status.toLowerCase()} · {when(row.start)} to {when(row.end)}</h3>
          <p>Rent ₹{row.rent} · Deposit ₹{row.deposit} · Total with fees ₹{row.total}</p>
          {[row.delivery, row.returnVisit].map((visit, index) => visit && <p key={index}>
            {index ? "Collection" : "Delivery"} · {visit.address} · {when(visit.start)} to {when(visit.end)}
          </p>)}
          <details><summary>Rental agreement</summary><p className="whitespace-pre-line">{row.terms}</p></details>
          {row.invoices.map(invoice => <details key={invoice.invoiceId}>
            <summary>Invoice {invoice.invoiceId}</summary>
            {invoice.lines.map((line, i) => <p key={i}>{line.productName} · {line.quantity} × ₹{line.unitPrice}</p>)}
            <p>Total ₹{invoice.grandTotal} · Due ₹{invoice.balanceDue}</p>
          </details>)}
          {row.requests?.map((request, i) => <p key={i}>Request to {request.action} · {request.status} · {request.decision || request.reason}</p>)}
          {["CONFIRMED", "OUT"].includes(row.status) && !row.requests?.some(r => r.status === "pending") &&
            <Change booking={row} submit={payload => run(async () => {
              await call("/bookings/" + row._id + "/requests", payload);
              await refresh();
            })} />}
        </article>)}
      </>}
    </fieldset>
  </details>;
}

function Change({ booking, submit }: { booking: Booking; submit: (payload: object) => Promise<void> }) {
  const [action, setAction] = useState("extend");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  return <form className="space-y-2" onChange={() => setRequestId(crypto.randomUUID())} onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const instant = (key: string) => new Date(String(data.get(key))).toISOString();
    void submit({ action, requestId, reason: data.get("reason"), ...(action === "reschedule" && { start: instant("start") }),
      ...(action !== "cancel" && { end: instant("end") }) });
  }}>
    <label>Request a change <select className="rounded border p-2" value={action} onChange={e => setAction(e.target.value)}>
      <option value="extend">Extend rental</option>
      {booking.status === "CONFIRMED" && <><option value="reschedule">Change dates</option><option value="cancel">Cancel booking</option></>}
    </select></label>
    {action === "reschedule" && <label>New pickup<input required name="start" type="datetime-local" /></label>}
    {action !== "cancel" && <label>New return<input required name="end" type="datetime-local" /></label>}
    <label>Reason<input required name="reason" /></label>
    <p>Your booking stays the same until the shop approves.</p>
    <button className={button}>Send request</button>
  </form>;
}
