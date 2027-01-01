"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "lib/api/api-client";
import { productsApi } from "lib/api/products-api";
import { useWorkspaceExperience } from "lib/workspace/use-workspace-experience";

import { activePages } from "../vehicle-rentals/active-pages";

type Website = {
  shopLink?: string;
  appearance?: { logo?: string; banner?: string; color?: string; headline?: string;
    models?: { productId: string; category?: string; description?: string; photos: string[] }[] };
  shopName?: string;
  whatsappNumber?: string;
  published?: boolean;
  publishedProductIds?: string[];
  rates: { productId: string }[];
};
const base = "/vehicle-rentals";
const panel =
  "grid gap-4 rounded-xl border p-5 sm:grid-cols-2 [&_input]:block [&_select]:block [&_input]:w-full [&_select]:w-full [&_input]:rounded [&_select]:rounded [&_input]:border [&_select]:border [&_input]:p-2 [&_select]:p-2";
const button =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 font-medium text-white disabled:opacity-50";

export default function MyWebsitePage() {
  const { activeWorkspaceId, onboarding, canManage, isModuleEnabled, modulesLoading, onboardingLoading } = useWorkspaceExperience();
  if (modulesLoading || onboardingLoading) return <p>Loading…</p>;
  if (activeWorkspaceId && canManage && onboarding?.businessTypeId === "salon" && isModuleEnabled("salon")) {
    return (
      <div className="rounded-xl border p-6 space-y-3">
        <h1 className="text-lg font-semibold">Online Booking Page</h1>
        <p className="text-sm text-muted-foreground">Manage your salon booking link, branding, and publish status in Salon Settings.</p>
        <Link href="/salon/settings" className={button}>Open Salon Settings</Link>
      </div>
    );
  }
  if (!activeWorkspaceId || !canManage || onboarding?.businessTypeId !== "vehicle_rentals" || !isModuleEnabled("vehicle_rentals")) {
    return <p>Website settings are unavailable in this workspace.</p>;
  }
  return <RentalWebsite key={activeWorkspaceId} workspace={activeWorkspaceId} />;
}

function RentalWebsite({ workspace }: { workspace: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const setup = useQuery({
    queryKey: ["my-website", workspace],
    queryFn: async () => {
      const { data } = await apiClient.get<{ data: Website | null; canPublish: boolean; pilot: boolean }>(base + "/settings");
      const products = data.canPublish && data.data ? await activePages(productsApi.getProducts) : [];
      return { ...data, products };
    },
  });
  const settings = setup.data?.data;
  const style = settings?.appearance;
  const domain = useQuery({
    queryKey: ["rental-domain", workspace], enabled: !!setup.data?.pilot && !!settings,
    queryFn: async () => (await apiClient.get<{ data: { hostname: string; challenge: string; verifiedAt?: string } | null }>(base + "/domain")).data.data,
  });
  async function changeDomain(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    const hostname = domain.data?.hostname ?? new FormData(event.currentTarget).get("hostname");
    if (action === "remove" && !window.confirm("Remove this domain from the shop?")) return;
    setBusy(true);
    setMessage("");
    try {
      await apiClient.put(base + "/domain", { action, hostname });
      await domain.refetch({ throwOnError: true });
    } catch (e) {
      setMessage((e as { response?: { data?: { message?: string } } }).response?.data?.message || "Check the domain and try again.");
    } finally { setBusy(false); }
  }
  const modelName = (id: string) => setup.data?.products.find(p => p.productId === id)?.name ?? id;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    setBusy(true);
    setMessage("");
    try {
      const hide = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("name") === "hide";
      await apiClient.put(base + "/settings", hide ? { published: false } : {
        appearance: {
          color: field("color"), headline: field("headline") || undefined,
          logo: field("logo") || undefined, banner: field("banner") || undefined,
          models: data.getAll("publishedProductIds").map(productId => ({
            productId, category: field("category-" + productId) || undefined,
            description: field("description-" + productId) || undefined,
            photos: field("photos-" + productId).split(/\s+/).filter(Boolean),
          })),
        },
        published: true, shopLink: field("shopLink"), shopName: field("shopName"),
        whatsappNumber: field("whatsappNumber"), publishedProductIds: data.getAll("publishedProductIds"),
      });
      await setup.refetch({ throwOnError: true });
      setMessage(hide ? "Website hidden. Your bookings are safe." : "Website saved.");
    } catch (error) {
      const failure = error as { response?: { data?: { message?: string } } };
      setMessage(failure.response?.data?.message ?? "Could not confirm the change. Refresh and check your website.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-5 p-5">
      <h1 className="text-2xl font-semibold">My Website</h1>
      {message && <p role="status">{message}</p>}
      {setup.isError ? <button onClick={() => setup.refetch()}>Could not load your website. Try again</button>
        : !setup.data ? <p>Loading…</p>
        : !setup.data.canPublish ? <p>Website publishing is currently turned off.</p>
        : !settings ? <Link className="underline" href="/vehicle-rentals">Add your first vehicle in Fleet to get started</Link>
        : <>
          <p>Customer page · {settings.published ? setup.data.pilot ? "Visible locally" : "Published" : "Hidden"}</p>
          <p>Only selected models appear. Hiding your website keeps your bookings.</p>
          <form name="publication" className={panel} onSubmit={submit} key={settings.shopLink}>
            <label>Shop name<input name="shopName" required defaultValue={settings.shopName} /></label>
            <label>WhatsApp number<input name="whatsappNumber" type="tel" required defaultValue={settings.whatsappNumber} /></label>
            <label>Shop link · /rentals/
              <input name="shopLink" required pattern="[a-z0-9]+(-[a-z0-9]+)*" readOnly={!!settings.shopLink}
                defaultValue={settings.shopLink} placeholder="my-bike-shop" />
              This link stays yours when you hide the page.
            </label>
            <details className="space-y-3 rounded-xl border p-4 sm:col-span-2">
              <summary className="cursor-pointer font-semibold">Website design</summary>
              <label>Headline<input name="headline" maxLength={90} placeholder="Find your ride" defaultValue={style?.headline} /></label>
              <label>Brand colour<input type="color" className="h-12" name="color" defaultValue={style?.color || "#065f46"} /></label>
              <label>Logo link<input name="logo" type="url" pattern="https://.+" placeholder="https://" defaultValue={style?.logo} /></label>
              <label>Banner photo link<input name="banner" type="url" pattern="https://.+" placeholder="https://" defaultValue={style?.banner} /></label>
            </details>
            <fieldset className="space-y-3 sm:col-span-2"><legend className="font-semibold">Models to show</legend>
              {settings.rates.map(({ productId }) => {
                const info = style?.models?.find(m => m.productId === productId);
                return <div key={productId} className="rounded-xl border p-4">
                  <label className="flex items-center gap-3">
                    <input type="checkbox" style={{ width: "auto" }} name="publishedProductIds" value={productId}
                      defaultChecked={settings.publishedProductIds?.includes(productId)} />{modelName(productId)}
                  </label>
                  <details className="mt-2 space-y-2">
                    <summary className="cursor-pointer text-sm underline">Add details and photos</summary>
                    <label>Category<input maxLength={40} placeholder="Scooters" name={"category-" + productId} defaultValue={info?.category} /></label>
                    <label>Description<textarea className="block w-full rounded border p-2" maxLength={600} name={"description-" + productId} defaultValue={info?.description} /></label>
                    <label>Up to 6 extra photo links, one HTTPS link per line<textarea className="block w-full rounded border p-2" name={"photos-" + productId} defaultValue={info?.photos.join("\n")} /></label>
                  </details>
                </div>;
              })}
            </fieldset>
            <button disabled={busy} className={button}>{settings.published ? "Update page" : setup.data.pilot ? "Publish locally" : "Publish customer page"}</button>
            {settings.published && <>
              <a href={"/rentals/" + settings.shopLink} target="_blank" rel="noopener noreferrer" className="underline">View customer page</a>
              <button disabled={busy} name="hide" formNoValidate className="underline">Hide page</button>
            </>}
          </form>
          {setup.data.pilot && <details className="rounded-xl border p-4">
            <summary className="cursor-pointer font-semibold">Custom domain · ownership check only</summary>
            <p>This check does not connect your public site or enable HTTPS.</p>
            {domain.isError ? <button onClick={() => domain.refetch()}>Retry loading domain</button> :
              !domain.isPending && <form className="mt-4 space-y-3 break-all" onSubmit={changeDomain}>
              {!domain.data ? <>
                <label>Domain name<input className="block w-full rounded border p-3" name="hostname" required placeholder="rent.example.com" /></label>
                <button disabled={busy} className={button} value="add">Get verification code</button>
              </> : <>
                <p>{domain.data.hostname} · {domain.data.verifiedAt ? "Verified" : "Waiting for verification"}</p>
                <p>Add this TXT record at your domain provider.</p>
                <p>Name <code>_niwa.{domain.data.hostname}</code></p><p>Value <code>{domain.data.challenge}</code></p>
                <button disabled={busy} className={button} value="verify">Check ownership</button>
                <button disabled={busy} className="ml-4 underline" value="remove">Remove domain</button>
              </>}
            </form>}
          </details>}
        </>}
    </main>
  );
}
