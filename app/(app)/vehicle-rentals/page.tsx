"use client";

import { Bookings } from "./bookings";
import { ArrowLeft, CarFront, Plus, Search, Volume2 } from "lucide-react";
import { getStoredInterfaceLanguage } from "lib/i18n/ui-copy";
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
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 font-medium text-white disabled:opacity-50";

async function activePages<T>(read: (params: {status: string; limit: number; page: number}) =>
  Promise<{data: T[]; pagination: {pages: number}}>) {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const result = await read({ status: "ACTIVE", limit: 100, page });
    rows.push(...result.data);
    if (!result.data.length || page >= result.pagination.pages) return rows;
  }
}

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
  const [fleetOpen, setFleetOpen] = useState(false);
  const [help, setHelp] = useState("");
  function listen() {
    const english = getStoredInterfaceLanguage(workspace) === "english";
    const steps = manage && !fleetOpen && vehicles?.length === 0
      ? english ? "Choose Add your first vehicle to start setting up your fleet."
        : "पहली गाड़ी जोड़ने के लिए ऐड योर फर्स्ट व्हीकल दबाएँ।"
      : fleetOpen
      ? english ? "Choose Add vehicle. Pick the model and pickup point. Enter the number plate. Check the price and document dates before saving."
        : "गाड़ी जोड़ने के लिए ऐड व्हीकल दबाएँ। मॉडल और जगह चुनें। गाड़ी का नंबर भरें। किराया और कागज़ों की तारीखें जाँच कर सेव करें।"
      : book ? english ? "Choose New booking. Pick the pickup and return times, then the vehicle and customer. Check the rent and deposit before confirming."
        : "नई बुकिंग के लिए न्यू बुकिंग दबाएँ। गाड़ी देने और वापस लेने का समय चुनें। गाड़ी और ग्राहक चुनें। किराया और जमा राशि जाँच कर बुकिंग पक्की करें।"
      : english ? "Choose pickup and return times. Select Check availability to see which vehicles are free."
        : "गाड़ी देने और वापस लेने का समय चुनें। खाली गाड़ियाँ देखने के लिए चेक अवेलेबिलिटी दबाएँ।";
    setHelp(steps);
    if (!window.speechSynthesis) return;
    const speech = new SpeechSynthesisUtterance(steps);
    speech.lang = english ? "en-IN" : "hi-IN";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
  }
  const [filter, setFilter] = useState("");
  const [mode, setMode] = useState<"add" | "settings" | "edit" | null>(null);
  const [documents, setDocuments] = useState("Insurance");
  const [product, setProduct] = useState("");
  const setup = useQuery({
    queryKey: ["vehicle-rentals", workspace],
    enabled: manage,
    queryFn: async () => {
      const [settings, vehicles, locations, products] = await Promise.all([
        apiClient.get<{ data: Settings | null; canPublish: boolean; pilot: boolean }>(base + "/settings"),
        apiClient.get<{ data: Vehicle[] }>(base + "/vehicles"),
        activePages(getLocations),
        activePages(productsApi.getProducts),
      ]);
      return {
        settings: settings.data.data,
        canPublish: settings.data.canPublish,
        pilot: settings.data.pilot,
        vehicles: vehicles.data.data,
        locations,
        products,
      };
    },
  });
  const { settings, vehicles, locations, products } = setup.data ?? {};
  const rate = settings?.rates.find((item) => item.productId === product);
  const adding = mode === "add";
  const required = settings?.requiredDocuments ?? documents.split(",").map(name => name.trim()).filter(Boolean);
  const vehicle = vehicles?.find((item) => item.registration === registration);
  const modelName = (id: string) =>
    products?.find((item) => item.productId === id)?.name ?? id;
  const matches = vehicles?.filter(v =>
    (v.registration + " " + modelName(v.productId)).toLowerCase().includes(filter.trim().toLowerCase()));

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
        const shop = {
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
          requiredDocuments: field("documents").split(",").map(name => name.trim()),
        };
        const price = {dailyRate: Number(field("rate")), deposit: Number(field("deposit")), photo: field("photo")};
        if (adding) {
          await apiClient.post(base + "/vehicles", {
            registration: field("number"), productId: product,
            setup: settings ? undefined : shop, rate: rate ? undefined : price,
            serviceBlocks: [],
            documents: required.map((name, i) => ({name, expiresOn: field("expiry" + i)})).filter(d => d.expiresOn),
          });
          setMode(null);
        } else {
          await apiClient.put(base + "/settings", {...shop, rates: [...rates, {productId: product, ...price}]});
        }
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
        await apiClient.put(base + "/vehicles", {
          registration,
          productId: field("model"),
          serviceBlocks,
          documents: settings.requiredDocuments
            .map((name, index) => ({
              name,
              expiresOn: field("expiry" + index),
            }))
            .filter((doc) => doc.expiresOn),
        });
        setMode(null);
        setRegistration("");
        form.reset();
      }
      await setup.refetch();
      setMessage("Saved.");
    } catch (error) {
      if (form.name === "publication" || adding) {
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
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{fleetOpen ? "Fleet" : "Vehicles"}</h1>
        {manage && <button className={button} onClick={() => { setHelp(""); setFleetOpen(!fleetOpen); }}>
          {fleetOpen ? <><ArrowLeft aria-hidden />Back to bookings</> : <><CarFront aria-hidden />Fleet</>}
        </button>}
      </div>
      <button type="button" className="inline-flex min-h-12 items-center gap-2 underline" onClick={listen}>
        <Volume2 aria-hidden />Listen to steps · सुनें
      </button>
      {help && <p role="status">{help}</p>}
      {manage && !fleetOpen && vehicles?.length === 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-slate-900">
          <h2 className="font-semibold">Set up your fleet</h2>
          <p className="mb-3">Choose a pickup point and a model, then save the registration and price.</p>
          <button className={button} onClick={() => {
            setProduct(products?.length === 1 ? products[0].productId : "");
            setMode("add");
            setHelp("");
            setFleetOpen(true);
          }}><Plus aria-hidden />Add your first vehicle</button>
        </div>
      )}
      {manage && settings && (
        <form name="pause" onSubmit={submit} className="flex flex-wrap items-center gap-3">
          <button disabled={busy} className="rounded-lg border px-4 py-2">
            {settings.bookingsPaused ? "Resume new bookings" : "Pause new bookings"}
          </button>
          {settings.bookingsPaused && <p role="status">New bookings paused. You can still manage existing rentals.</p>}
        </form>
      )}
      <div hidden={fleetOpen} className="space-y-5">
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
          <Search aria-hidden />Check availability
        </button>
        {result && (
          <p role="status">
            {result.map((v) => v.registration).join(", ") ||
              "No vehicles available"}
          </p>
        )}
      </form>
      </div>
      <p role="status" className="sticky top-2 bg-white text-black">
        {message}
      </p>
      {setup.isError && (
        <p>
          Could not load fleet settings.{" "}
          <button onClick={() => setup.refetch()}>Try again</button>
        </p>
      )}
      {fleetOpen && setup.data && (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <button className={button} disabled={busy} onClick={() => {
              setProduct(products?.length === 1 ? products[0].productId : "");
              setMode("add");
              setMessage("");
            }}><Plus aria-hidden />Add vehicle</button>
            <button className="underline" disabled={busy} onClick={() => {
              setProduct(settings?.rates[0]?.productId ?? "");
              setMode("settings");
            }}>Pickup and rates</button>
            {mode && <button onClick={() => setMode(null)} disabled={busy}>Cancel</button>}
          </div>
          {!mode && !!vehicles?.length && <input type="search" aria-label="Search fleet"
            className="w-full rounded-lg border p-3" placeholder="Search registration or model"
            value={filter} onChange={e => setFilter(e.target.value)} />}
          {!mode && !!vehicles?.length && !matches?.length && <p>No matching vehicles. Try another number or model.</p>}
          {!mode && <ul className="divide-y rounded-xl border">
            {matches?.map(v => <li key={v.registration}>
              <button className="flex w-full justify-between gap-3 p-4 text-left" onClick={() => {
                setRegistration(v.registration);
                setMode("edit");
              }}>
                <span><strong>{v.registration}</strong> · {modelName(v.productId)}
                  {required.map(name => {
                    const expiry = v.documents.find(d => d.name === name)?.expiresOn;
                    return <span key={name} className="block text-sm">{name} · {expiry ? "Expires " + expiry : "Add expiry date"}</span>;
                  })}
                  {v.serviceBlocks.map(block => <span key={block.start} className="block text-sm">
                    Service · {block.note} · {new Date(block.start).toLocaleString()} – {new Date(block.end).toLocaleString()}
                  </span>)}
                </span>
                <span className="underline">Edit</span>
              </button>
            </li>)}
          </ul>}
          {!mode && !vehicles?.length && <p>Your fleet is empty. Add your first vehicle to start taking bookings.</p>}
          {(adding || mode === "settings") && <>
          <h2 className="text-xl font-semibold">{adding ? "Vehicle details" : "Pickup and rates"}</h2>
          {(!products?.length || !locations?.length) && <div className="space-y-2 rounded-lg border p-4">
            <p>Complete these steps in a new tab, then come back and refresh this list.</p>
            {!locations?.length && <Link className="block underline" target="_blank" rel="noopener" href="/inventory/locations">Add a pickup point</Link>}
            {!products?.length && <Link className="block underline" target="_blank" rel="noopener" href="/products">Add a vehicle model</Link>}
            <button className={button} disabled={setup.isFetching} onClick={() => setup.refetch()}>Refresh list</button>
          </div>}
          <form key={mode} className={panel} name="settings" onSubmit={submit}>
            {adding && <label>Registration number<input required name="number" placeholder="DL 01 AB 1234" /></label>}
            {(!adding || !settings) && <>
            <label>
              Pickup point
              <select
                required
                name="location"
                defaultValue={settings?.locationId ?? (locations?.length === 1 ? locations[0].locationId : "")}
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
                defaultValue={settings?.preparationMinutes ?? 30}
              />
            </label>
            <label>
              Challan review (hours)
              <input
                name="review"
                type="number"
                required
                min="0"
                defaultValue={settings?.challanReviewHours ?? 24}
              />
            </label>
            <label>
              Documents to check (separate names with commas)
              <input
                required
                name="documents"
                defaultValue={settings?.requiredDocuments.join(", ") ?? documents} onChange={e => setDocuments(e.target.value)}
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
                  defaultValue={settings ? settings[key] : 100}
                />
              </label>
            ))}
            <label>
              Rental terms
              <input required name="terms" defaultValue={settings?.terms} />
            </label>
            </>}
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
            {adding && rate ? <p>Using saved pricing · {rate.dailyRate} per 24 hours · {rate.deposit} deposit</p> : <>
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
                defaultValue={rate?.dailyRate ?? 500}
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
                defaultValue={rate?.deposit ?? 2000}
              />
            </label>
            </>}
            {adding && required.map((name,i) => <label key={name + i}>{name} expires
              <input type="date" name={"expiry" + i} /></label>)}
            {adding && <p>Missing expiry dates keep the vehicle unavailable.</p>}
            <button className={button} disabled={busy}>
              {adding ? "Save vehicle" : "Save settings and rate"}
            </button>
          </form>
          </>}
          {settings && setup.data.canPublish && (
            <details className="rounded-xl border p-4">
              <summary className="cursor-pointer font-semibold">
                Customer page · {settings.published ? setup.data.pilot ? "Visible locally" : "Published" : "Hidden"}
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
                <button disabled={busy} className={button}>{settings.published ? "Update page" : setup.data.pilot ? "Publish locally" : "Publish customer page"}</button>
                {settings.published && <>
                  <a href={"/rentals/" + settings.shopLink} target="_blank" rel="noopener noreferrer" className="underline">View customer page</a>
                  <button disabled={busy} name="hide" formNoValidate className="underline">Hide page</button>
                </>}
              </form>
            </details>
          )}
          {mode === "edit" && settings && vehicle && (
            <>
              <h2 className="text-xl font-semibold">Edit {registration}</h2>
              <form
                key={registration}
                name="vehicle"
                className={panel}
                onSubmit={submit}
              >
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
