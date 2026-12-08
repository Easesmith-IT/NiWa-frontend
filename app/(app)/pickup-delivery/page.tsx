"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Truck, UserCheck, AlertTriangle, CheckCircle2, XCircle, Plus, CalendarClock } from "lucide-react";
import {
  useLaundryOrders,
  usePickupDeliveryVisits,
} from "../../../features/laundry/laundry.queries";
import {
  createPickupDeliveryVisit,
  assignPickupDeliveryVisit,
  dispatchPickupDeliveryVisit,
  recordVisitAttempt,
  reschedulePickupDeliveryVisit,
} from "../../../features/laundry/laundry-api";
import { useWorkspace } from "../../../lib/workspace/workspace-context";
import { apiClient } from "../../../lib/api/api-client";

export default function PickupDeliveryPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const qc = useQueryClient();

  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [assigneeByVisit, setAssigneeByVisit] = useState<Record<string, string>>({});
  const [warnings, setWarnings] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create visit state
  const [showCreate, setShowCreate] = useState(false);
  const [visitType, setVisitType] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const [subjectId, setSubjectId] = useState("");
  const [addressSnapshot, setAddressSnapshot] = useState("");
  const [scheduledStart, setScheduledStart] = useState("");

  // Failed / reschedule state
  const [failReason, setFailReason] = useState("Customer unavailable");
  const [failCustody, setFailCustody] = useState<"WITH_DRIVER" | "RETURNED_TO_LAUNDRY">("WITH_DRIVER");
  const [rescheduleDate, setRescheduleDate] = useState("");

  const { data: ordersData } = useLaundryOrders({ limit: 50 });
  const { data: visitsData, isLoading } = usePickupDeliveryVisits({
    type: typeFilter || undefined,
    status: statusFilter || undefined,
  });

  const { data: membersData } = useQuery({
    queryKey: ["workspace-members-list", workspaceId],
    queryFn: async () => {
      const res = await apiClient.get("/workspace/members");
      return res.data?.data?.members || res.data?.data || [];
    },
    enabled: Boolean(workspaceId),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["pickup-delivery", workspaceId] });

  const createMutation = useMutation({
    mutationFn: () =>
      createPickupDeliveryVisit({
        type: visitType,
        subjectType: "LAUNDRY_ORDER",
        subjectId,
        addressSnapshot: addressSnapshot || undefined,
        scheduledStart: scheduledStart ? new Date(scheduledStart).toISOString() : undefined,
      }),
    onSuccess: () => {
      setShowCreate(false);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Create failed"),
  });

  const assignMutation = useMutation({
    mutationFn: ({ visitId, memberId, expectedRevision }: { visitId: string; memberId: string; expectedRevision: number }) =>
      assignPickupDeliveryVisit(visitId, { memberId, expectedRevision }),
    onSuccess: (res) => {
      setWarnings(res.attendanceWarnings || []);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Assignment failed"),
  });

  const dispatchMutation = useMutation({
    mutationFn: ({ visitId, expectedRevision }: { visitId: string; expectedRevision: number }) =>
      dispatchPickupDeliveryVisit(visitId, { expectedRevision }),
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Dispatch failed"),
  });

  const attemptMutation = useMutation({
    mutationFn: ({
      visitId,
      expectedRevision,
      outcome,
    }: {
      visitId: string;
      expectedRevision: number;
      outcome: "COMPLETED" | "FAILED";
    }) =>
      recordVisitAttempt(visitId, {
        expectedRevision,
        outcome,
        reason: outcome === "FAILED" ? failReason : undefined,
        custodyResult: outcome === "FAILED" ? failCustody : undefined,
      }),
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Update failed"),
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({ visitId, expectedRevision }: { visitId: string; expectedRevision: number }) =>
      reschedulePickupDeliveryVisit(visitId, {
        expectedRevision,
        scheduledStart: new Date(rescheduleDate).toISOString(),
        reason: failReason || "Rescheduled by staff",
      }),
    onSuccess: () => {
      setRescheduleDate("");
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Reschedule failed"),
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Truck className="h-6 w-6" /> Pickup & Delivery Visits
          </h1>
          <p className="text-sm text-muted-foreground">
            Create visits, assign staff with Attendance warnings, dispatch ready packages, and record outcomes or reschedules.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
          >
            <Plus className="h-4 w-4" /> New Visit
          </button>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded border px-3 py-1.5 text-sm bg-background"
          >
            <option value="">All types</option>
            <option value="PICKUP">Pickup</option>
            <option value="DELIVERY">Delivery</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded border px-3 py-1.5 text-sm bg-background"
          >
            <option value="">All statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="DISPATCHED">Dispatched</option>
            <option value="ATTEMPTED">Attempted</option>
            <option value="RESCHEDULED">Rescheduled</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
      </div>

      {showCreate && (
        <div className="rounded-lg border bg-card p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-sm">
          <select
            value={visitType}
            onChange={(e) => setVisitType(e.target.value as any)}
            className="rounded border px-2 py-1.5 bg-background"
          >
            <option value="PICKUP">Pickup</option>
            <option value="DELIVERY">Delivery</option>
          </select>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="rounded border px-2 py-1.5 bg-background"
          >
            <option value="">Select laundry order...</option>
            {(ordersData?.items || []).map((o) => (
              <option key={o._id} value={o._id}>
                {o.orderNumber} — {o.customer.displayName}
              </option>
            ))}
          </select>
          <input
            value={addressSnapshot}
            onChange={(e) => setAddressSnapshot(e.target.value)}
            placeholder="Address (optional if on order)"
            className="rounded border px-2 py-1.5"
          />
          <div className="flex gap-2">
            <input
              type="datetime-local"
              value={scheduledStart}
              onChange={(e) => setScheduledStart(e.target.value)}
              className="flex-1 rounded border px-2 py-1.5 text-xs"
            />
            <button
              onClick={() => createMutation.mutate()}
              disabled={!subjectId || createMutation.isPending}
              className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
            >
              Create
            </button>
          </div>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div>{warnings.join(" • ")}</div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{errorMsg}</div>
      )}

      <div className="flex flex-wrap gap-3 text-xs items-center">
        <span className="font-medium text-muted-foreground">Failure / Reschedule defaults:</span>
        <input
          value={failReason}
          onChange={(e) => setFailReason(e.target.value)}
          placeholder="Failure/reschedule reason"
          className="rounded border px-2 py-1"
        />
        <select
          value={failCustody}
          onChange={(e) => setFailCustody(e.target.value as any)}
          className="rounded border px-2 py-1 bg-background"
        >
          <option value="WITH_DRIVER">Custody: With Driver</option>
          <option value="RETURNED_TO_LAUNDRY">Custody: Returned to Laundry</option>
        </select>
        <input
          type="datetime-local"
          value={rescheduleDate}
          onChange={(e) => setRescheduleDate(e.target.value)}
          className="rounded border px-2 py-1"
        />
      </div>

      <div className="rounded-lg border bg-card divide-y">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Loading visits...</div>
        ) : (visitsData?.items || []).length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">No visits scheduled.</div>
        ) : (
          (visitsData?.items || []).map((v) => (
            <div key={v._id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
              <div>
                <div className="font-semibold">
                  {v.visitNumber} · {v.type} · <span className="text-xs font-normal border rounded px-2 py-0.5">{v.status}</span>
                </div>
                <div className="text-xs text-muted-foreground mt-1">{v.addressSnapshot}</div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={assigneeByVisit[v._id] ?? v.assignedUserId ?? ""}
                  onChange={(e) => setAssigneeByVisit((prev) => ({ ...prev, [v._id]: e.target.value }))}
                  className="rounded border px-2 py-1 text-xs bg-background"
                >
                  <option value="">Assign member...</option>
                  {(membersData || []).map((m: any) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name || m.email || m.userId}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    const memberId = assigneeByVisit[v._id] ?? v.assignedUserId;
                    if (memberId) assignMutation.mutate({ visitId: v._id, memberId, expectedRevision: v.revision });
                  }}
                  className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium hover:bg-muted"
                >
                  <UserCheck className="h-3.5 w-3.5" /> Assign
                </button>

                {["SCHEDULED", "ASSIGNED", "RESCHEDULED"].includes(v.status) && (
                  <button
                    onClick={() => dispatchMutation.mutate({ visitId: v._id, expectedRevision: v.revision })}
                    className="rounded bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
                  >
                    Dispatch
                  </button>
                )}

                {v.status === "DISPATCHED" && (
                  <>
                    <button
                      onClick={() =>
                        attemptMutation.mutate({
                          visitId: v._id,
                          expectedRevision: v.revision,
                          outcome: "COMPLETED",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded bg-emerald-600 px-3 py-1 text-xs font-medium text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                    </button>
                    <button
                      onClick={() =>
                        attemptMutation.mutate({
                          visitId: v._id,
                          expectedRevision: v.revision,
                          outcome: "FAILED",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Failed
                    </button>
                  </>
                )}

                {rescheduleDate && v.status !== "COMPLETED" && (
                  <button
                    onClick={() => rescheduleMutation.mutate({ visitId: v._id, expectedRevision: v.revision })}
                    className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs hover:bg-muted"
                  >
                    <CalendarClock className="h-3.5 w-3.5" /> Reschedule
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
