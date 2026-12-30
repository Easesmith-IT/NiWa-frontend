"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "lib/api/api-client";
import { Bookings } from "./bookings";

type Task = { bookingId: string; registration: string } & (
  { action: "review"; due: string } |
  { action: "pickup" | "return"; visit: { start: string; address: string } }
);

export function RentalToday({workspace, canBook}: {workspace: string; canBook: boolean}) {
  const tasks = useQuery({
    queryKey: ["rental-tasks", workspace],
    queryFn: async () => (await apiClient.get<{data: Task[]}>("/vehicle-rentals/tasks")).data.data,
    refetchOnWindowFocus: true,
  });
  return <main className="mx-auto max-w-4xl space-y-5 p-5">
    <header className="flex items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">Today</h1>
      <Link className="rounded-lg border px-4 py-2" href="/vehicle-rentals">Vehicles</Link>
    </header>
    <section className="space-y-2 rounded-xl border p-4">
      <div className="flex justify-between gap-3">
        <h2 className="font-semibold">My visits and deposit checks</h2>
        <button className="underline" disabled={tasks.isFetching} onClick={() => tasks.refetch()}>Refresh</button>
      </div>
      {tasks.isLoading && <p>Loading tasks…</p>}
      {tasks.isError && <p role="alert">Could not load tasks. Check your connection and refresh.</p>}
      {tasks.data?.length === 0 && <p>No tasks assigned.</p>}
      {tasks.data?.map(t => <div key={t.bookingId} className="border-t py-3">
        <strong>{t.registration} · {t.action === "review" ? "Check challan" : t.action === "pickup" ? "Deliver vehicle" : "Collect vehicle"}</strong>
        {t.action === "review" ? <p>Due {new Date(t.due).toLocaleString()} · Open Payments and deposit on the returned booking.</p>
          : <p>{new Date(t.visit.start).toLocaleString()} · {t.visit.address} · Complete in the NiWa app.</p>}
      </div>)}
    </section>
    {canBook && <Bookings workspace={workspace} panel="grid gap-4 rounded-xl border p-5 sm:grid-cols-2 [&_input:not([type=checkbox])]:block [&_select]:block [&_input]:rounded [&_select]:rounded [&_input]:border [&_select]:border [&_input]:p-2 [&_select]:p-2"
      button="rounded-lg bg-emerald-800 px-4 py-2 font-medium text-white disabled:opacity-50"
      onChange={() => { void tasks.refetch(); }} />}
  </main>;
}
