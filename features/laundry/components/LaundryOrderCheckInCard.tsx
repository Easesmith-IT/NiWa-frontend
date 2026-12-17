"use client";

import type { Dispatch, RefObject, SetStateAction } from "react";
import { Printer } from "lucide-react";
import { DcItemsEditor } from "../DcItemsEditor";
import type { LaundryOrder, LaundrySettings } from "../laundry-api";
import {
  getServiceLabel,
  isItemizedOrderGroup,
  sanitizeOneDecimal,
  trimTrailingDecimal,
} from "../laundry-labels";
import {
  getCollectGroupEntry,
  presetReadyBy,
  type CollectGroupInput,
} from "../laundry-orders-view.utils";

interface ReadyByPickerProps {
  value: string;
  onChange: (val: string) => void;
}

function ReadyByPicker({ value, onChange }: ReadyByPickerProps) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-semibold text-muted-foreground">Ready By</div>
      <div className="flex flex-wrap gap-1.5">
        {[
          { label: "Today Evening", val: presetReadyBy(0, 18) },
          { label: "Tomorrow Evening", val: presetReadyBy(1, 18) },
          { label: "In 2 Days", val: presetReadyBy(2, 18) },
        ].map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onChange(p.val)}
            className="rounded-lg border bg-card px-2.5 py-1 text-[11px] font-semibold text-[#176B4D] hover:bg-[#EDF8F3]"
          >
            {p.label}
          </button>
        ))}
      </div>
      <input
        type="datetime-local"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-[40px] rounded-xl border px-3 py-2 text-sm text-foreground bg-background"
      />
    </div>
  );
}

interface LaundryOrderCheckInCardProps {
  order: LaundryOrder;
  settings?: LaundrySettings;
  canCheckInHere: boolean;
  highlightCheckIn: boolean;
  checkInCardRef: RefObject<HTMLDivElement | null>;
  collectPromise: string;
  onCollectPromiseChange: (val: string) => void;
  collectGroupInputs: Record<string, CollectGroupInput>;
  setCollectGroupInputs: Dispatch<SetStateAction<Record<string, CollectGroupInput>>>;
  isReceiving: boolean;
  onReceiveAndPrint: () => void;
  isCollecting: boolean;
  onConfirmCollect: () => void;
}

export function LaundryOrderCheckInCard({
  order,
  settings,
  canCheckInHere,
  highlightCheckIn,
  checkInCardRef,
  collectPromise,
  onCollectPromiseChange,
  collectGroupInputs,
  setCollectGroupInputs,
  isReceiving,
  onReceiveAndPrint,
  isCollecting,
  onConfirmCollect,
}: LaundryOrderCheckInCardProps) {
  return (
    <>
      {canCheckInHere && (
        <div
          ref={checkInCardRef}
          className={`rounded-2xl border-2 p-4 space-y-3 transition-colors ${
            highlightCheckIn
              ? "border-[#176B4D] bg-[#EDF8F3] dark:bg-emerald-950/30"
              : "border-[#C4E8DA] dark:border-border bg-[#F7F8FA] dark:bg-muted/20"
          }`}
        >
          <div className="text-sm font-bold text-foreground">
            Next Step: Confirm Weight &amp; Print Tags
          </div>
          {order.lifecycle === "REQUESTED" && (
            <ReadyByPicker value={collectPromise} onChange={onCollectPromiseChange} />
          )}
          {order.serviceGroups.map((g) => {
            const itemized = isItemizedOrderGroup(g);
            const entry = getCollectGroupEntry(g, collectGroupInputs, settings, "1");
            return (
              <div key={g.groupId} className="rounded-xl border bg-card p-3 space-y-2">
                <div className="text-xs font-bold text-foreground">
                  {getServiceLabel(g.code, settings)}
                </div>
                {itemized ? (
                  <DcItemsEditor
                    compact
                    items={entry.dcItems}
                    settings={settings}
                    serviceCode={g.code}
                    onChange={(nextDcItems) =>
                      setCollectGroupInputs((prev) => ({
                        ...prev,
                        [g.groupId]: { ...entry, dcItems: nextDcItems },
                      }))
                    }
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="font-semibold text-muted-foreground">Weight (Kg)</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={entry.weight}
                        onChange={(e) => {
                          const next = sanitizeOneDecimal(e.target.value);
                          setCollectGroupInputs((prev) => ({
                            ...prev,
                            [g.groupId]: { ...entry, weight: next },
                          }));
                        }}
                        onBlur={() =>
                          setCollectGroupInputs((prev) => ({
                            ...prev,
                            [g.groupId]: { ...entry, weight: trimTrailingDecimal(entry.weight) },
                          }))
                        }
                        placeholder="e.g. 5"
                        className="w-full min-h-[40px] rounded-lg border px-2.5 py-2 text-sm bg-background"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-muted-foreground">Clothes (Tags)</span>
                      <input
                        type="number"
                        min={1}
                        value={entry.count}
                        onChange={(e) =>
                          setCollectGroupInputs((prev) => ({
                            ...prev,
                            [g.groupId]: { ...entry, count: e.target.value },
                          }))
                        }
                        placeholder="e.g. 10"
                        className="w-full min-h-[40px] rounded-lg border px-2.5 py-2 text-sm bg-background"
                      />
                    </label>
                  </div>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={onReceiveAndPrint}
            disabled={isReceiving}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            {isReceiving ? "Saving & Preparing Tags..." : "Check In & Print Tags"}
          </button>
        </div>
      )}

      {order.lifecycle === "REQUESTED" && order.arrivalMethod === "HOME_PICKUP" && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-3">
          <div className="text-sm font-bold text-amber-950 dark:text-amber-200">
            Next Step: Confirm Clothes Picked Up
          </div>
          <ReadyByPicker value={collectPromise} onChange={onCollectPromiseChange} />
          {order.serviceGroups.map((g) => {
            const itemized = isItemizedOrderGroup(g);
            const entry = getCollectGroupEntry(g, collectGroupInputs, settings, "");
            return (
              <div key={g.groupId} className="rounded-xl border bg-card p-3 space-y-2">
                <div className="text-xs font-bold">{getServiceLabel(g.code, settings)}</div>
                {itemized ? (
                  <DcItemsEditor
                    compact
                    items={entry.dcItems}
                    settings={settings}
                    serviceCode={g.code}
                    onChange={(nextDcItems) =>
                      setCollectGroupInputs((prev) => ({
                        ...prev,
                        [g.groupId]: { ...entry, dcItems: nextDcItems },
                      }))
                    }
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={entry.weight}
                      onChange={(e) => {
                        const next = sanitizeOneDecimal(e.target.value);
                        setCollectGroupInputs((prev) => ({
                          ...prev,
                          [g.groupId]: { ...entry, weight: next },
                        }));
                      }}
                      onBlur={() =>
                        setCollectGroupInputs((prev) => ({
                          ...prev,
                          [g.groupId]: { ...entry, weight: trimTrailingDecimal(entry.weight) },
                        }))
                      }
                      placeholder="Weight (Kg)"
                      className="min-h-[40px] rounded-lg border px-2.5 py-2 text-sm bg-background"
                    />
                    <input
                      value={entry.note}
                      onChange={(e) =>
                        setCollectGroupInputs((prev) => ({
                          ...prev,
                          [g.groupId]: { ...entry, note: e.target.value },
                        }))
                      }
                      placeholder="Clothes note"
                      className="min-h-[40px] rounded-lg border px-2.5 py-2 text-sm bg-background"
                    />
                  </div>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={onConfirmCollect}
            disabled={isCollecting || !collectPromise}
            className="w-full min-h-[44px] rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
          >
            {isCollecting ? "Saving..." : "Confirm Pickup & Continue"}
          </button>
        </div>
      )}
    </>
  );
}
