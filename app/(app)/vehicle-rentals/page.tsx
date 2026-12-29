"use client";

import { Bookings } from "./bookings";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "lib/api/api-client";
import { productsApi } from "lib/api/products-api";
import { getLocations } from "lib/api/inventory-api";
import { useWorkspaceExperience } from "lib/workspace/use-workspace-experience";

type Rate = {
  productId: string;
  dailyRate: number;
  deposit: number;
  photo: string;
};
type Settings = {
  bookingsPaused?: boolean;
  shopLink?: string;
  shopName?: string;
  whatsappNumber?: string;
  published?: boolean;
  publishedProductIds?: string[];
  locationId: string;
  timezone: string;
  preparationMinutes: number;
  challanReviewHours: number;
  terms: string;
  deliveryFee?: number;
  collectionFee?: number;
  requiredDocuments: string[];
  rates: Rate[];
};
type Vehicle = {
  registration: string;
  productId: string;
  documents: { name: string; expiresOn: string }[];
  serviceBlocks: { start: string; end: string; note: string }[];
};
const base = "/vehicle-rentals";
const panel =
  "grid gap-4 rounded-xl border p-5 sm:grid-cols-2 [&_input]:block [&_select]:block [&_input]:w-full [&_select]:w-full [&_input]:rounded [&_select]:rounded [&_input]:border [&_select]:border [&_input]:p-2 [&_select]:p-2";
const button =
  "rounded-lg bg-emerald-800 px-4 py-2 font-medium text-white disabled:opacity-50";

export default function VehiclesPage() {
  const {
    activeWorkspaceId,
    onboarding,
    isModuleEnabled,
    canManage,
    canBook,
    onboardingLoading,
    modulesLoading,
  } = useWorkspaceExperience();
  if (onboardingLoading || modulesLoading) return <p>Loading...</p>;
  if (
    !activeWorkspaceId ||
    onboarding?.businessTypeId !== "vehicle_rentals" ||
    !isModuleEnabled("vehicle_rentals")
  )
    return <p>Vehicles are unavailable in this workspace.</p>;
  return (
    <Fleet
      key={activeWorkspaceId}
      workspace={activeWorkspaceId}
      book={canBook}
      manage={canManage}
    />
  );
}

function Fleet({
  workspace,
  manage,
  book,
}: {
  workspace: string;
  manage: boolean;
  book: boolean;
}) {
  const [result, setResult] =
    useState<Pick<Vehicle, "registration" | "productId">[]>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [registration, setRegistration] = useState("");
  const [product, setProduct] = useState("");
  const setup = useQuery({
    queryKey: ["vehicle-rentals", workspace],
    enabled: manage,
    queryFn: async () => {
      const [settings, vehicles, locations, products] = await Promise.all([
        apiClient.get<{ data: Settings | null }>(base + "/settings"),
        apiClient.get<{ data: Vehicle[] }>(base + "/vehicles"),
        getLocations({ status: "ACTIVE", limit: 100 }),
        productsApi.getProducts({ status: "ACTIVE", limit: 100 }),
      ]);
      return {
        settings: settings.data.data,
        vehicles: vehicles.data.data,
        locations: locations.data,
        products: products.data,
      };
    },
  });
  const { settings, vehicles, locations, products } = setup.data ?? {};
  const rate = settings?.rates.find((item) => item.productId === product);
  const vehicle = vehicles?.find((item) => item.registration === registration);
  const modelName = (id: string) =>
    products?.find((item) => item.productId === id)?.name ?? id;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    const instant = (key: string) => new Date(field(key)).toISOString();
    setBusy(true);
    setMessage("");
    setResult(undefined);
    try {
      if (form.name === "availability") {
        const response = await apiClient.get(base + "/availability", {
          params: { start: instant("start"), end: instant("end") },
        });
        setResult(response.data.data);
        return;
      }
      if (form.name === "pause") {
        await apiClient.put(base + "/settings", { bookingsPaused: !settings?.bookingsPaused });
      } else if (form.name === "publication") {
        const hide = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("name") === "hide";
        await apiClient.put(base + "/settings", hide ? { published: false } : {
          published: true, shopLink: field("shopLink"), shopName: field("shopName"),
          whatsappNumber: field("whatsappNumber"), publishedProductIds: data.getAll("publishedProductIds"),
        });
      } else if (form.name === "settings") {
        const rates = (settings?.rates ?? []).filter(
          (item) => item.productId !== product,
        );
        await apiClient.put(base + "/settings", {
          locationId: field("location"),
          timezone: field("timezone"),
          terms: field("terms"),
          deliveryFee: field("deliveryFee")
            ? Number(field("deliveryFee"))
            : undefined,
          collectionFee: field("collectionFee")
            ? Number(field("collectionFee"))
            : undefined,
          preparationMinutes: Number(field("preparation")),
          challanReviewHours: Number(field("review")),
          requiredDocuments: field("documents")
            .split(",")
            .map((name) => name.trim()),
          rates: [
            ...rates,
            {
              productId: product,
              dailyRate: Number(field("rate")),
              deposit: Number(field("deposit")),
              photo: field("photo"),
            },
          ],
        });
      } else if (settings) {
        const serviceBlocks = (vehicle?.serviceBlocks ?? []).filter(
          (_, index) => !data.has("clear" + index),
        );
        if (field("note") || field("start") || field("end"))
          serviceBlocks.push({
            start: instant("start"),
            end: instant("end"),
            note: field("note"),
          });
        if (
          !registration &&
          vehicles?.some(
            (v) =>
              v.registration ===
              field("number").toUpperCase().replace(/[ -]/g, ""),
          )
        ) {
          setMessage(
            "This number is already in the fleet. Choose it above to edit.",
          );
          return;
        }
        await apiClient.put(base + "/vehicles", {
          registration: registration || field("number"),
          productId: field("model"),
          serviceBlocks,
          documents: settings.requiredDocuments
            .map((name, index) => ({
              name,
              expiresOn: field("expiry" + index),
            }))
            .filter((doc) => doc.expiresOn),
        });
        setRegistration("");
        form.reset();
      }
      await setup.refetch();
      setMessage("Saved.");
    } catch (error) {
      if (form.name === "publication") {
        const failure = error as { response?: { data?: { message?: string } } };
        setMessage(failure.response?.data?.message ?? "Check the link, phone number and selected models.");
        return;
      }
      setMessage(
        "Could not finish. Check your connection, dates and required details.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 p-5">
      <h1 className="text-2xl font-semibold">Vehicles</h1>
      {manage && settings && (
        <form name="pause" onSubmit={submit} className="flex flex-wrap items-center gap-3">
          <button disabled={busy} className="rounded-lg border px-4 py-2">
            {settings.bookingsPaused ? "Resume new bookings" : "Pause new bookings"}
          </button>
          {settings.bookingsPaused && <p role="status">New bookings paused. You can still manage existing rentals.</p>}
        </form>
      )}
      {book && (
        <Bookings
          workspace={workspace}
          panel={panel}
          button={button}
          onChange={() => setResult(undefined)}
        />
      )}
      <form
        className={panel}
        name="availability"
        onSubmit={submit}
        onChange={() => setResult(undefined)}
      >
        <label>
          Pickup (device time)
          <input required type="datetime-local" name="start" />
        </label>
        <label>
          Return (device time)
          <input required type="datetime-local" name="end" />
        </label>
        <button className={button} disabled={busy}>
          Check availability
        </button>
        {result && (
          <p role="status">
            {result.map((v) => v.registration).join(", ") ||
              "No vehicles available"}
          </p>
        )}
      </form>
      <p role="status" className="sticky top-2 bg-white text-black">
        {message}
      </p>
      {setup.isError && (
        <p>
          Could not load fleet settings.{" "}
          <button onClick={() => setup.refetch()}>Try again</button>
        </p>
      )}
      {manage && setup.data && (
        <>
          <h2 className="text-xl font-semibold">Pickup and rates</h2>
          <p>
            Add a{" "}
            <Link className="underline" href="/inventory/locations">
              pickup point
            </Link>{" "}
            and a{" "}
            <Link className="underline" href="/products">
              vehicle model
            </Link>{" "}
            before setting prices.
          </p>
          <form className={panel} name="settings" onSubmit={submit}>
            <label>
              Pickup point
              <select
                required
                name="location"
                defaultValue={settings?.locationId}
              >
                <option value="">Choose a location</option>
                {locations?.map((l) => (
                  <option key={l.locationId} value={l.locationId}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Time zone
              <input
                name="timezone"
                required
                defaultValue={
                  settings?.timezone ??
                  Intl.DateTimeFormat().resolvedOptions().timeZone
                }
              />
            </label>
            <label>
              Preparation (minutes)
              <input
                name="preparation"
                type="number"
                required
                min="0"
                defaultValue={settings?.preparationMinutes}
              />
            </label>
            <label>
              Challan review (hours)
              <input
                name="review"
                type="number"
                required
                min="0"
                defaultValue={settings?.challanReviewHours}
              />
            </label>
            <label>
              Required documents, separated by commas
              <input
                required
                name="documents"
                defaultValue={settings?.requiredDocuments.join(", ")}
              />
            </label>
            {(["deliveryFee", "collectionFee"] as const).map((key) => (
              <label key={key}>
                {key === "deliveryFee" ? "Delivery fee" : "Collection fee"}{" "}
                (leave blank to disable)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  name={key}
                  defaultValue={settings?.[key]}
                />
              </label>
            ))}
            <label>
              Rental terms
              <input required name="terms" defaultValue={settings?.terms} />
            </label>
            <label>
              Model
              <select
                required
                value={product}
                onChange={(e) => setProduct(e.target.value)}
              >
                <option value="">Choose a model</option>
                {products?.map((p) => (
                  <option key={p.productId} value={p.productId}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label key={"photo" + product}>
              Photo link (https)
              <input
                required
                type="url"
                name="photo"
                defaultValue={rate?.photo}
              />
            </label>
            <label key={"rate" + product}>
              Price per 24 hours
              <input
                required
                name="rate"
                min="0.01"
                step="0.01"
                type="number"
                defaultValue={rate?.dailyRate}
              />
            </label>
            <label key={"deposit" + product}>
              Refundable deposit
              <input
                required
                name="deposit"
                min="0"
                step="0.01"
                type="number"
                defaultValue={rate?.deposit}
              />
            </label>
            <button className={button} disabled={busy}>
              Save settings and rate
            </button>
          </form>
          {settings && process.env.NODE_ENV !== "production" && (
            <details className="rounded-xl border p-4">
              <summary className="cursor-pointer font-semibold">
                Customer page · {settings.published ? "Visible locally" : "Hidden"}
              </summary>
              <form name="publication" className={panel} onSubmit={submit} key={settings.shopLink}>
                <label>Shop name<input name="shopName" required defaultValue={settings.shopName} /></label>
                <label>WhatsApp number<input name="whatsappNumber" type="tel" required defaultValue={settings.whatsappNumber} /></label>
                <label>Shop link · /rentals/
                  <input name="shopLink" required pattern="[a-z0-9]+(-[a-z0-9]+)*" readOnly={!!settings.shopLink}
                    defaultValue={settings.shopLink} placeholder="my-bike-shop" />
                  This link stays yours when you hide the page.
                </label>
                <fieldset><legend>Models to show</legend>
                  {settings.rates.map(r => <label key={r.productId} className="flex items-center gap-2">
                    <input type="checkbox" style={{ width: "auto" }} name="publishedProductIds" value={r.productId}
                      defaultChecked={settings.publishedProductIds?.includes(r.productId)} />{modelName(r.productId)}
                  </label>)}
                </fieldset>
                <button disabled={busy} className={button}>{settings.published ? "Update page" : "Publish locally"}</button>
                {settings.published && <>
                  <a href={"/rentals/" + settings.shopLink} target="_blank" rel="noopener noreferrer" className="underline">View customer page</a>
                  <button disabled={busy} name="hide" formNoValidate className="underline">Hide page</button>
                </>}
              </form>
            </details>
          )}
          {settings && (
            <>
              <h2 className="text-xl font-semibold">Fleet and servicing</h2>
              <select
                className="rounded border p-2"
                aria-label="Choose vehicle"
                value={registration}
                onChange={(e) => setRegistration(e.target.value)}
              >
                <option value="">Add vehicle</option>
                {vehicles?.map((v) => (
                  <option key={v.registration}>{v.registration}</option>
                ))}
              </select>
              <form
                key={registration}
                name="vehicle"
                className={panel}
                onSubmit={submit}
              >
                {!vehicle && (
                  <label>
                    Registration number
                    <input required name="number" />
                  </label>
                )}
                <label>
                  Model
                  <select
                    required
                    name="model"
                    defaultValue={vehicle?.productId}
                  >
                    {settings.rates.map((r) => (
                      <option key={r.productId} value={r.productId}>
                        {modelName(r.productId)}
                      </option>
                    ))}
                  </select>
                </label>
                {settings.requiredDocuments.map((name, index) => (
                  <label key={name}>
                    {name} valid through
                    <input
                      type="date"
                      name={"expiry" + index}
                      defaultValue={
                        vehicle?.documents.find((d) => d.name === name)
                          ?.expiresOn
                      }
                    />
                  </label>
                ))}
                <p className="sm:col-span-2">
                  Missing expiry dates keep the vehicle unavailable.
                </p>
                {vehicle?.serviceBlocks.map((block, index) => (
                  <label key={index}>
                    Clear {block.note} ({new Date(block.start).toLocaleString()}{" "}
                    to {new Date(block.end).toLocaleString()})
                    <input type="checkbox" name={"clear" + index} />
                  </label>
                ))}
                <label>
                  Service starts (optional, device time)
                  <input name="start" type="datetime-local" />
                </label>
                <label>
                  Service ends
                  <input name="end" type="datetime-local" />
                </label>
                <label>
                  Service note
                  <input name="note" />
                </label>
                <Link className="underline" href="/finance/expenses">
                  Record service expense
                </Link>
                <button className={button} disabled={busy}>
                  Save vehicle
                </button>
              </form>
            </>
          )}
        </>
      )}
    </main>
  );
}
