"use client";

import { useState, type FormEvent } from "react";
import { apiClient } from "lib/api/api-client";

type Reading = { odometer: number; fuelOrCharge: number; accessories: string; safe: boolean };
type Booking = {
  pickupInspection?: Reading;
  returnInspection?: Reading;
  _id: string;
  terms: string;
  status: string;
  evidenceDispute?: boolean;
  delivery?: unknown;
  returnVisit?: unknown;
};
type Evidence = { _id: string; kind: string; mime: string; expiresAt?: string };

export function Inspection({
  enabled, pilot, reviewers, defaultReviewerId,
  booking,
  refresh,
  panel,
  button,
}: {
  booking: Booking;
  reviewers?: { _id: string; name: string }[];
  defaultReviewerId?: string;
  enabled: boolean;
  pilot: boolean;
  refresh: () => Promise<void>;
  panel: string;
  button: string;
}) {
  const [files, setFiles] = useState<Evidence[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const pickup = booking.status === "CONFIRMED";
  const active = pickup || booking.status === "OUT";
  const base = "/vehicle-rentals/bookings/" + booking._id;
  const path = base + (pickup ? "/pickup" : "/return");
  const doorstep = pickup ? booking.delivery : booking.returnVisit;
  const [history, setHistory] = useState(path);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (e) {
      setMessage(
        (e as { response?: { data?: { message?: string } } }).response?.data
          ?.message ||
          "Could not finish. Check the booking before trying again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function list(target: string) {
    setHistory(target);
    setFiles([]);
    const res = await apiClient.get(target + "/evidence");
    setFiles(res.data.data);
  }
  async function download(file: Evidence) {
    const res = await apiClient.get(history + "/evidence/" + file._id, {
      responseType: "blob",
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.kind + "." + file.mime.split("/")[1];
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const upload = async (kind: string) => {
      const data = new FormData();
      data.append("file", form.get(kind)!);
      return (await apiClient.post(path + "/evidence/" + kind, data)).data.data
        .id;
    };
    void run(async () => {
      if (pickup) await upload("document");
      const photoId = await upload("photo");
      await apiClient.post(path + "/inspection", {
        photoId,
        odometer: Number(form.get("odometer")),
        fuelOrCharge: Number(form.get("fuel")),
        accessories: form.get("accessories"),
        notes: form.get("notes"),
        safe: form.get("safety") === "safe",
        ...(!pickup && form.has("reviewerId") && { reviewerId: form.get("reviewerId") }),
        ...(pickup
          ? {
              verified: form.has("verified"),
              acceptedTerms: form.has("terms") ? booking.terms : "",
            }
          : {}),
      });
      await refresh();
    });
  }
  return (
    <details className="mt-3">
      <summary className="cursor-pointer font-medium">
        {active
          ? pickup
            ? "Pickup inspection"
            : "Return inspection"
          : "Inspection records"}
      </summary>
      {active &&
        (!enabled ? <p>Inspection uploads are not enabled. Contact the shop owner before transferring the vehicle.</p> : doorstep ? (
          <p>
            The assigned staff member can complete this visit in the NiWa app.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-3">
            <fieldset disabled={busy} className={panel}>
              <legend>{pilot ? "Pilot only · use test files up to 5 MB each" : "Use files up to 5 MB each"}</legend>
              {pickup && (
                <>
                  <label>
                    Verification document
                    <input
                      name="document"
                      type="file"
                      required
                      accept="image/jpeg,image/png,application/pdf"
                    />
                  </label>
                  <label>
                    <input type="checkbox" required name="verified" />I checked
                    the customer’s documents in person.
                  </label>
                  <p>{booking.terms}</p>
                  <label>
                    <input type="checkbox" required name="terms" />
                    The customer accepted these terms.
                  </label>
                </>
              )}
              <label>
                Vehicle photo
                <input
                  name="photo"
                  type="file"
                  required
                  accept="image/jpeg,image/png"
                />
              </label>
              <label>
                Odometer (km)
                <input
                  required
                  name="odometer"
                  type="number"
                  min="0"
                  step="any"
                />
              </label>
              <label>
                Fuel or battery (%)
                <input required name="fuel" type="number" min="0" max="100" />
              </label>
              <label>
                Accessories checked
                <input
                  name="accessories"
                  placeholder="Helmet, keys or none"
                  required
                />
              </label>
              <label>
                Notes
                <input name="notes" />
              </label>
              <label>
                Vehicle safety
                <select name="safety" required>
                  <option value="">Choose after inspection</option>
                  <option value="safe">Safe to ride or drive</option>
                  {!pickup && (
                    <option value="unsafe">Unsafe · keep unavailable</option>
                  )}
                </select>
              </label>
              {!pickup && reviewers && <label>
                Who will check challans?
                <select name="reviewerId" required defaultValue={defaultReviewerId ?? ""}>
                  <option value="">{reviewers.length ? "Choose a manager" : "No eligible manager. Contact the owner."}</option>
                  {reviewers.map(u => <option key={u._id} value={u._id}>{u.name}</option>)}
                </select>
              </label>}
              <button className={button}>
                {busy
                  ? "Saving..."
                  : pickup
                    ? "Confirm handover"
                    : "Record return"}
              </button>
            </fieldset>
          </form>
        ))}
      {[booking.pickupInspection, booking.returnInspection].map((reading, index) => reading && (
        <p key={index}>
          {index ? "Return" : "Pickup"} · {reading.odometer} km · Fuel or battery {reading.fuelOrCharge}% · {reading.accessories} · {reading.safe ? "Safe" : "Unsafe"}
        </p>
      ))}
      <div className="mt-3 flex flex-wrap gap-4">
        {["pickup", "return"].map((action) => (
          <button
            key={action}
            disabled={busy}
            className="underline"
            onClick={() => run(() => list(base + "/" + action))}
          >
            View {action} files
          </button>
        ))}
        <button
          disabled={busy}
          className="underline"
          onClick={() =>
            run(async () => {
              await apiClient.put(base + "/evidence-dispute", {
                open: !booking.evidenceDispute,
              });
              await refresh();
              await list(history);
            })
          }
        >
          {booking.evidenceDispute
            ? "Resolve dispute and resume expiry"
            : "Keep files for a dispute"}
        </button>
      </div>
      {files.map((file) => (
        <p key={file._id}>
          <button
            disabled={busy}
            className="underline"
            onClick={() => run(() => download(file))}
          >
            Download {file.kind}
          </button>{" "}
          ·{" "}
          {file.expiresAt
            ? "Expires " + new Date(file.expiresAt).toLocaleDateString()
            : "Held for dispute"}
        </p>
      ))}
      {message && <p role="alert">{message}</p>}
    </details>
  );
}
