import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getBaseApiUrl } from "lib/api/base-url";
import Catalogue from "./catalogue";

export const metadata = { title: "Vehicle rentals", robots: { index: false } };

export default async function RentalPage({ params }: { params: Promise<{ shopLink: string }> }) {
  const host = (await headers()).get("host") ?? "";
  const { shopLink } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(shopLink)) notFound();
  const api = new URL(getBaseApiUrl());
  if (process.env.NODE_ENV === "production") {
    if (process.env.RENTAL_CATALOGUE_ENABLED !== "true" || api.protocol !== "https:") notFound();
  } else if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
    || !["localhost", "127.0.0.1", "[::1]"].includes(api.hostname)) notFound();
  return <Catalogue key={shopLink} endpoint={api.href.replace(/\/$/, "") + "/rentals/" + shopLink} />;
}
