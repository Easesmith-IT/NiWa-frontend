"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Compass, Plus, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import {
  useAttendancePermissions,
  useGeofencesQuery,
  useMemberPoliciesQuery,
} from "../attendance.queries";
import { attendanceApi } from "../attendance.api";
import { PunchLocationMap } from "./PunchLocationMap";

export const GeofenceManagementView: React.FC = () => {
  const perms = useAttendancePermissions();
  const qc = useQueryClient();
  const { data: geoData } = useGeofencesQuery(perms.canViewTeamOperations);
  const { data: policyData } = useMemberPoliciesQuery(perms.canViewTeamOperations);

  const [name, setName] = useState("");
  const [addressLabel, setAddressLabel] = useState("");
  const [latitude, setLatitude] = useState("12.9716");
  const [longitude, setLongitude] = useState("77.5946");
  const [radiusMeters, setRadiusMeters] = useState(200);
  const [error, setError] = useState<string | null>(null);

  const createMut = useMutation({
    mutationFn: attendanceApi.createGeofence,
    onSuccess: () => {
      setName("");
      setAddressLabel("");
      qc.invalidateQueries({ queryKey: ["attendance", "geofences"] });
    },
    onError: (err: any) => setError(err?.response?.data?.message || "Failed to create geofence"),
  });

  const deleteMut = useMutation({
    mutationFn: attendanceApi.deleteGeofence,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attendance", "geofences"] }),
    onError: (err: any) => setError(err?.response?.data?.message || "Cannot delete geofence"),
  });

  const updatePolicyMut = useMutation({
    mutationFn: ({ userId, payload }: { userId: string; payload: Record<string, unknown> }) =>
      attendanceApi.updateMemberPolicy(userId, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attendance", "member-policies"] }),
  });

  if (!perms.canViewTeamOperations) {
    return (
      <Card className="p-6 text-xs text-muted-foreground">
        Access restricted to Workspace Owners, Admins, and Attendance Managers.
      </Card>
    );
  }

  const areas = geoData?.areas || [];
  const policies = policyData?.policies || [];

  return (
    <div className="space-y-5">
      {perms.canConfigurePolicyAndGeofences && (
        <Card className="p-4 space-y-4">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Compass className="h-4 w-4 text-primary" />
            Add Office / Branch Geofence Area (Owner / Admin)
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              createMut.mutate({
                name,
                addressLabel,
                latitude: Number(latitude),
                longitude: Number(longitude),
                radiusMeters: Number(radiusMeters),
                isActive: true,
              });
            }}
            className="grid gap-3 text-xs sm:grid-cols-5 items-end"
          >
            <div>
              <label className="mb-1 block font-medium">Area Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="HQ Office" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Address Label</label>
              <Input value={addressLabel} onChange={(e) => setAddressLabel(e.target.value)} required placeholder="MG Road, Bengaluru" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Latitude</label>
              <Input value={latitude} onChange={(e) => setLatitude(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block font-medium">Longitude</label>
              <Input value={longitude} onChange={(e) => setLongitude(e.target.value)} required />
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="mb-1 block font-medium">Radius (m)</label>
                <Input type="number" min={10} value={radiusMeters} onChange={(e) => setRadiusMeters(Number(e.target.value))} />
              </div>
              <Button type="submit" size="sm" variant="primary" disabled={createMut.isPending}>
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
          </form>
          {error && <div className="rounded bg-rose-50 p-2 text-xs text-rose-700">{error}</div>}
          {areas.some((a: any) => a.latitude !== undefined) && (
            <PunchLocationMap
              heightClass="h-52"
              pins={areas
                .filter((a: any) => a.latitude !== undefined)
                .map((a: any) => ({
                  id: a._id,
                  label: `${a.name} (${a.radiusMeters}m)`,
                  latitude: a.latitude,
                  longitude: a.longitude,
                }))}
            />
          )}
        </Card>
      )}

      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Configured Geofence Areas</h2>
        {!perms.canConfigurePolicyAndGeofences && (
          <p className="text-xs text-muted-foreground">
            Attendance Managers can view active area names for operational assignment; exact coordinates are restricted to Owners and Admins.
          </p>
        )}
        <div className="space-y-2 text-xs">
          {areas.map((a: any) => (
            <div key={a._id} className="flex items-center justify-between rounded border border-border px-3 py-2">
              <div>
                <div className="font-medium text-foreground">{a.name}</div>
                <div className="text-muted-foreground">
                  {a.addressLabel}
                  {a.radiusMeters ? ` · Radius ${a.radiusMeters}m` : ""}
                </div>
              </div>
              {perms.canConfigurePolicyAndGeofences && (
                <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => deleteMut.mutate(a._id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}
          {areas.length === 0 && <p className="text-muted-foreground">No geofence areas configured.</p>}
        </div>
      </Card>

      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Member Attendance &amp; Geofence Policies</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="pb-2 font-medium">Member</th>
                <th className="pb-2 font-medium">Geofence Mode</th>
                <th className="pb-2 font-medium">Exempt (Not Expected)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {policies.map((p: any) => (
                <tr key={p.userId}>
                  <td className="py-2 pr-2 font-medium">
                    {p.name} <span className="text-muted-foreground">({p.role})</span>
                  </td>
                  <td className="py-2 pr-2">
                    <select
                      className="rounded border border-input bg-background px-2 py-1 text-xs"
                      value={p.geofenceMode}
                      onChange={(e) =>
                        updatePolicyMut.mutate({
                          userId: p.userId,
                          payload: { geofenceMode: e.target.value },
                        })
                      }
                    >
                      <option value="INHERIT">Inherit from Shift</option>
                      <option value="NO_GEOFENCE_REQUIRED">No Geofence Required (WFH)</option>
                      <option value="AREAS">Specific Areas</option>
                    </select>
                  </td>
                  <td className="py-2">
                    <input
                      type="checkbox"
                      disabled={!perms.canConfigurePolicyAndGeofences}
                      checked={Boolean(p.notExpectedForAttendance)}
                      onChange={(e) =>
                        updatePolicyMut.mutate({
                          userId: p.userId,
                          payload: { notExpectedForAttendance: e.target.checked },
                        })
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
