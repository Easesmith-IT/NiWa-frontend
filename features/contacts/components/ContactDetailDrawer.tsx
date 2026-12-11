"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Pin, Tags, Trash2, X, UserCheck, Building2, UserPlus, Link2, Unlink, Loader2, Sparkles } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Textarea } from "../../../components/ui/textarea";
import {
  useAddContactLabelMutation,
  useRemoveContactLabelMutation,
} from "../contact.queries";
import type { ContactRecord } from "../contact.types";
import {
  addContactAddress,
  createPersonFromContact,
  deleteContactAddress,
  linkContactCompany,
  linkContactPerson,
  setDefaultContactAddress,
  unlinkContactCompany,
  unlinkContactPerson,
  updateContactAddress,
} from "../contact.api";
import { CustomerAddressesSection } from "../../../components/crm/CustomerAddressesSection";
import { listPeople } from "../../people/people.api";
import { listCompanies } from "../../companies/company.api";
import type { CrmPerson, CrmCompany } from "../../../lib/api/api-types";
import { withDisplayPhoneNumber } from "../../shared/mappers";
import {
  useContactNotesQuery,
  useCreateContactNoteMutation,
  useDeleteNoteMutation,
  usePatchNoteMutation,
  useSetNotePinnedMutation,
} from "../../notes";
import type { LabelRecord } from "../../labels";
import { RecordTimeline } from "../../activities/components/RecordTimeline";

interface ContactDetailDrawerProps {
  availableLabels: LabelRecord[];
  contact: ContactRecord;
  onClose: () => void;
  onDeleteContact: (contactId: string) => void;
  onOpenChat?: (phoneNumber: string) => void;
  onSaveContact: (contactId: string, payload: Partial<ContactRecord>) => void;
}

export function ContactDetailDrawer({
  availableLabels,
  contact,
  onClose,
  onDeleteContact,
  onOpenChat,
  onSaveContact,
}: ContactDetailDrawerProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [whatsappOptIn, setWhatsappOptIn] = useState(Boolean(contact.whatsappOptIn));
  const [whatsappOptInSource, setWhatsappOptInSource] = useState(contact.whatsappOptInSource || "");
  const [displayName, setDisplayName] = useState(contact.displayName);
  const [company, setCompany] = useState(contact.company ?? "");
  const [email, setEmail] = useState(contact.email ?? "");
  const [phoneNumber, setPhoneNumber] = useState(contact.phoneNumber);
  const [profileName, setProfileName] = useState(contact.profileName ?? "");
  const [avatarUrl, setAvatarUrl] = useState(contact.avatarUrl ?? "");

  const [noteContent, setNoteContent] = useState("");
  const [notePinned, setNotePinned] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteContent, setEditingNoteContent] = useState("");
  const [selectedLabelId, setSelectedLabelId] = useState("");

  const notesQuery = useContactNotesQuery(contact._id);
  const notes = notesQuery.data?.data ?? [];

  const addLabelMutation = useAddContactLabelMutation();
  const removeLabelMutation = useRemoveContactLabelMutation();
  const createNoteMutation = useCreateContactNoteMutation();
  const patchNoteMutation = usePatchNoteMutation();
  const deleteNoteMutation = useDeleteNoteMutation();
  const setNotePinnedMutation = useSetNotePinnedMutation();

  const queryClient = useQueryClient();
  const [selectedPersonLink, setSelectedPersonLink] = useState("");
  const [selectedCompanyLink, setSelectedCompanyLink] = useState("");
  const [showPersonCreateForm, setShowPersonCreateForm] = useState(false);
  const [personJobTitle, setPersonJobTitle] = useState("");
  const [personDept, setPersonDept] = useState("");

  const { data: peopleList = [] } = useQuery({
    queryKey: ["crm-people"],
    queryFn: () => listPeople(),
  });

  const { data: companiesList = [] } = useQuery<CrmCompany[]>({
    queryKey: ["crm-companies"],
    queryFn: () => listCompanies(),
  });

  const linkPersonMut = useMutation({
    mutationFn: (personId: string) => linkContactPerson(contact._id, personId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
      setSelectedPersonLink("");
    },
  });

  const unlinkPersonMut = useMutation({
    mutationFn: () => unlinkContactPerson(contact._id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
  });

  const linkCompanyMut = useMutation({
    mutationFn: (companyId: string) => linkContactCompany(contact._id, companyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
      setSelectedCompanyLink("");
    },
  });

  const unlinkCompanyMut = useMutation({
    mutationFn: () => unlinkContactCompany(contact._id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
  });

  const createPersonMut = useMutation({
    mutationFn: (payload: { jobTitle?: string; department?: string }) =>
      createPersonFromContact(contact._id, {
        displayName: contact.displayName,
        jobTitle: payload.jobTitle,
        department: payload.department,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
      queryClient.invalidateQueries({ queryKey: ["crm-people"] });
      setShowPersonCreateForm(false);
      setPersonJobTitle("");
      setPersonDept("");
    },
  });

  useEffect(() => {
    setDisplayName(contact.displayName);
    setCompany(contact.company ?? "");
    setEmail(contact.email ?? "");
    setPhoneNumber(contact.phoneNumber);
    setProfileName(contact.profileName ?? "");
    setWhatsappOptIn(Boolean(contact.whatsappOptIn));
    setWhatsappOptInSource(contact.whatsappOptInSource || "");
    setAvatarUrl(contact.avatarUrl ?? "");
    setIsEditing(false);
  }, [contact]);

  const handleSave = () => {
    onSaveContact(contact._id, {
      ...(whatsappOptIn !== Boolean(contact.whatsappOptIn) ? { whatsappOptIn, ...(whatsappOptIn ? { whatsappOptInSource } : {}) } : {}),
      avatarUrl: avatarUrl.trim() || undefined,
      company: company.trim() || undefined,
      displayName: displayName.trim(),
      email: email.trim() || undefined,
      phoneNumber: phoneNumber.trim(),
      profileName: profileName.trim() || undefined,
    });
    setIsEditing(false);
  };

  const safeLabels = Array.isArray(availableLabels) ? availableLabels : [];
  const contactLabels = safeLabels.filter((label) =>
    label && contact.labels?.includes(label._id),
  );

  return (
    <div className="flex h-full flex-col border-l border-[#E4E4E7] bg-white shadow-subtle dark:border-[#24272A] dark:bg-[#121416]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E4E4E7] px-6 py-5 dark:border-[#24272A]">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Contact details</h2>
          <p className="text-xs text-muted-foreground">CRM profile & notes context</p>
        </div>
        <div className="flex items-center gap-2">
          {onOpenChat ? (
            <Button
              className="bg-primary text-primary-foreground hover:bg-primary-hover"
              onClick={() => onOpenChat(contact.phoneNumber)}
              size="sm"
              type="button"
            >
              <MessageSquare className="mr-1.5 h-3.5 w-3.5" />
              Chat
            </Button>
          ) : null}
          <button
            className="rounded-full p-2 text-muted-foreground transition hover:bg-[#F4F4F5] hover:text-foreground dark:hover:bg-[#191C1E]"
            onClick={onClose}
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Body scroll */}
      <div className="niwa-scrollbar flex-1 overflow-y-auto p-6 space-y-6">
        {/* Profile Card */}
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-5 shadow-subtle text-center dark:border-[#292C2F] dark:bg-[#17191B]">
          {isEditing ? (
            <div className="space-y-3 text-left">
              <label className="flex gap-2 text-sm">
                <input type="checkbox" checked={whatsappOptIn} disabled={contact.whatsappOptOut} onChange={(event) => setWhatsappOptIn(event.target.checked)} />
                Customer agreed to receive invoices, updates and offers from this business through NiWa WhatsApp
              </label>
              {whatsappOptIn && <Input aria-label="Where the customer gave permission" placeholder="Where and when did the customer agree?" value={whatsappOptInSource} onChange={(event) => setWhatsappOptInSource(event.target.value)} />}
              {contact.whatsappOptOut && <p className="text-sm">This customer has stopped WhatsApp messages.</p>}
              <div>
                <label className="mb-1 block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                  Display Name
                </label>
                <Input
                  onChange={(e) => setDisplayName(e.target.value)}
                  value={displayName}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                  Phone Number
                </label>
                <Input
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  value={phoneNumber}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                  Company
                </label>
                <Input
                  onChange={(e) => setCompany(e.target.value)}
                  value={company}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                  Email
                </label>
                <Input
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  value={email}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                  WhatsApp Profile Name
                </label>
                <Input
                  onChange={(e) => setProfileName(e.target.value)}
                  value={profileName}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs uppercase tracking-[0.12em] text-muted-foreground">
                  Custom Avatar URL
                </label>
                <Input
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://example.com/avatar.jpg"
                  value={avatarUrl}
                />
              </div>
              <div className="flex gap-2 pt-2">
                <Button
                  className="flex-1"
                  disabled={!displayName.trim()}
                  onClick={handleSave}
                  size="sm"
                  type="button"
                  variant="primary"
                >
                  Save changes
                </Button>
                <Button
                  onClick={() => setIsEditing(false)}
                  size="sm"
                  type="button"
                  variant="secondary"
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              {contact.avatarUrl ? (
                <img
                  alt={contact.displayName}
                  className="h-20 w-20 rounded-full object-cover shadow-xs"
                  referrerPolicy="no-referrer"
                  src={contact.avatarUrl}
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#EDF8F3] text-xl font-bold text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
                  {contact.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <h3 className="mt-3 text-xl font-semibold text-foreground">
                {contact.displayName}
              </h3>
              <p className="mt-1 text-sm font-medium text-[#176B4D] dark:text-[#359B76]">
                {withDisplayPhoneNumber(contact.phoneNumber) ?? contact.phoneNumber}
              </p>
              {contact.company ? (
                <p className="mt-1 text-xs text-muted-foreground">{contact.company}</p>
              ) : null}
              {contact.email ? (
                <p className="mt-0.5 text-xs text-muted-foreground">{contact.email}</p>
              ) : null}

              <div className="mt-4 flex gap-2 w-full">
                <Button
                  className="flex-1"
                  onClick={() => setIsEditing(true)}
                  size="sm"
                  type="button"
                  variant="secondary"
                >
                  Edit profile
                </Button>
                <Button
                  onClick={() => onDeleteContact(contact._id)}
                  size="sm"
                  type="button"
                  variant="destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* CRM Customer Identity & Account Card */}
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-5 shadow-subtle space-y-4 dark:border-[#292C2F] dark:bg-[#17191B]">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
              CRM Customer Identity
            </h4>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
              contact.personId 
                ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                : "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300"
            }`}>
              {contact.personId ? "IDENTIFIED PERSON" : "UNIDENTIFIED ENDPOINT"}
            </span>
          </div>

          {/* Linked Person Profile */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Linked Person Profile:</span>
              {contact.personId && (
                <button
                  type="button"
                  onClick={() => unlinkPersonMut.mutate()}
                  disabled={unlinkPersonMut.isPending}
                  className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1 font-medium"
                >
                  <Unlink className="h-3 w-3" />
                  Unlink
                </button>
              )}
            </div>

            {contact.personId ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 flex items-center justify-center font-bold text-xs">
                      {(typeof contact.personId === "object" ? contact.personId.displayName : "P").slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-gray-900 dark:text-white">
                        {typeof contact.personId === "object" ? contact.personId.displayName : "Linked Person"}
                      </div>
                      {typeof contact.personId === "object" && contact.personId.jobTitle && (
                        <div className="text-[11px] text-gray-500">
                          {contact.personId.jobTitle}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200 px-2 py-0.5 rounded-full">
                    LINKED
                  </span>
                </div>
                <a
                  href={`/crm/customer-360?recordType=Person&recordId=${encodeURIComponent(
                    typeof contact.personId === "object" ? contact.personId._id : String(contact.personId)
                  )}`}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#176B4D]/30 bg-[#EDF8F3] px-3 py-1.5 text-xs font-semibold text-[#176B4D] transition hover:bg-[#176B4D] hover:text-white dark:bg-[#15271F] dark:text-[#63B592]"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Open Customer 360 Profile →
                </a>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-muted-foreground italic">
                  This contact endpoint is not yet associated with a customer Person.
                </p>

                {showPersonCreateForm ? (
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-xl border border-gray-200 dark:border-gray-700 space-y-2.5">
                    <div className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                      Create Person from "{contact.displayName}"
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        placeholder="Job Title (e.g. Director)"
                        value={personJobTitle}
                        onChange={(e) => setPersonJobTitle(e.target.value)}
                        className="text-xs h-8"
                      />
                      <Input
                        placeholder="Department"
                        value={personDept}
                        onChange={(e) => setPersonDept(e.target.value)}
                        className="text-xs h-8"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={createPersonMut.isPending}
                        onClick={() => createPersonMut.mutate({ jobTitle: personJobTitle, department: personDept })}
                        className="flex-1 text-xs h-7 bg-emerald-600 hover:bg-emerald-700"
                      >
                        {createPersonMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save & Link Person"}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setShowPersonCreateForm(false)}
                        className="text-xs h-7"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setShowPersonCreateForm(true)}
                      className="flex-1 text-xs flex items-center justify-center gap-1.5"
                    >
                      <UserPlus className="h-3.5 w-3.5 text-emerald-600" />
                      Create Person
                    </Button>
                    <div className="flex-1 flex gap-1">
                      <select
                        value={selectedPersonLink}
                        onChange={(e) => setSelectedPersonLink(e.target.value)}
                        className="flex-1 text-xs px-2 py-1 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200"
                      >
                        <option value="">Link existing...</option>
                        {peopleList.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.displayName}
                          </option>
                        ))}
                      </select>
                      <Button
                        size="sm"
                        disabled={!selectedPersonLink || linkPersonMut.isPending}
                        onClick={() => linkPersonMut.mutate(selectedPersonLink)}
                        className="text-xs px-2.5 h-8 bg-emerald-600 hover:bg-emerald-700"
                      >
                        Link
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Company Account Context */}
          <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {contact.personId ? "Organization / Company:" : "Company Account:"}
              </span>
              {!contact.personId && contact.companyId && (
                <button
                  type="button"
                  onClick={() => unlinkCompanyMut.mutate()}
                  disabled={unlinkCompanyMut.isPending}
                  className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1 font-medium"
                >
                  <Unlink className="h-3 w-3" />
                  Unlink
                </button>
              )}
            </div>

            {contact.personId ? (
              // Person is linked: company is derived via Person
              contact.companyId ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40">
                    <div className="flex items-center gap-2.5">
                      <Building2 className="w-5 h-5 text-indigo-500" />
                      <div>
                        <div className="text-xs font-semibold text-gray-900 dark:text-white">
                          {typeof contact.companyId === "object" ? contact.companyId.name : contact.company || "Company Account"}
                        </div>
                        {typeof contact.companyId === "object" && contact.companyId.gstin && (
                          <div className="text-[11px] text-gray-500">
                            GSTIN: {contact.companyId.gstin}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200 px-2 py-0.5 rounded-full">
                      DERIVED VIA PERSON
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground italic px-1">
                    Organizational affiliation is governed by the linked Person profile.
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-xl border border-gray-200 dark:border-gray-800 text-xs text-muted-foreground">
                  <p className="italic">No company associated with this Person.</p>
                  <p className="text-[11px] mt-1 text-gray-500">
                    To link a company, associate it directly with the Person profile in CRM.
                  </p>
                </div>
              )
            ) : (
              // Person is not linked: Direct company endpoint
              contact.companyId ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40">
                    <div className="flex items-center gap-2.5">
                      <Building2 className="w-5 h-5 text-indigo-500" />
                      <div>
                        <div className="text-xs font-semibold text-gray-900 dark:text-white">
                          {typeof contact.companyId === "object" ? contact.companyId.name : contact.company || "Company Account"}
                        </div>
                        {typeof contact.companyId === "object" && contact.companyId.gstin && (
                          <div className="text-[11px] text-gray-500">
                            GSTIN: {contact.companyId.gstin}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200 px-2 py-0.5 rounded-full">
                      DIRECT ENDPOINT
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground italic px-1">
                    Unidentified company endpoint. Creating or linking a Person will inherit this company association.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground italic">
                    No company account associated.
                  </p>
                  <div className="flex gap-2">
                    <select
                      value={selectedCompanyLink}
                      onChange={(e) => setSelectedCompanyLink(e.target.value)}
                      className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200"
                    >
                      <option value="">Select company to link...</option>
                      {companiesList.map((comp) => (
                        <option key={comp._id} value={comp._id}>
                          {comp.name}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      disabled={!selectedCompanyLink || linkCompanyMut.isPending}
                      onClick={() => linkCompanyMut.mutate(selectedCompanyLink)}
                      className="text-xs bg-indigo-600 hover:bg-indigo-700"
                    >
                      Link Company
                    </Button>
                  </div>
                </div>
              )
            )}
          </div>

          <CustomerAddressesSection
            addresses={
              typeof contact.personId === "object" && contact.personId !== null
                ? contact.personId.addresses ?? []
                : []
            }
            onAdd={(payload) => addContactAddress(contact._id, payload)}
            onUpdate={(addressId, payload) => updateContactAddress(contact._id, addressId, payload)}
            onSetDefault={(addressId) => setDefaultContactAddress(contact._id, addressId)}
            onDelete={(addressId) => deleteContactAddress(contact._id, addressId)}
            invalidateKeys={[["contacts"], ["crm-people"]]}
          />
        </div>

        {/* Labels Section */}
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-5 shadow-subtle space-y-3 dark:border-[#292C2F] dark:bg-[#17191B]">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Labels & Tags
            </h4>
          </div>
          <div className="flex flex-wrap gap-2">
            {contactLabels.map((label) => (
              <span
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium"
                key={label._id}
                style={{ backgroundColor: label.color, color: "#1b2521" }}
              >
                {label.name}
                <button
                  className="hover:opacity-75"
                  onClick={() =>
                    removeLabelMutation.mutate({
                      contactId: contact._id,
                      labelId: label._id,
                    })
                  }
                  type="button"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {contactLabels.length === 0 ? (
              <p className="text-xs text-muted-foreground">No labels assigned yet.</p>
            ) : null}
          </div>
          <div className="flex gap-2 pt-2">
            <select
              className="h-9 flex-1 rounded-lg border border-[#D4D4D8] bg-white px-3 text-xs text-foreground outline-none dark:border-[#303438] dark:bg-[#121416]"
              onChange={(e) => setSelectedLabelId(e.target.value)}
              value={selectedLabelId}
            >
              <option value="">Select a label to add...</option>
              {availableLabels.map((label) => (
                <option key={label._id} value={label._id}>
                  {label.name}
                </option>
              ))}
            </select>
            <Button
              disabled={!selectedLabelId || addLabelMutation.isPending}
              onClick={() =>
                addLabelMutation.mutate(
                  { contactId: contact._id, labelId: selectedLabelId },
                  { onSuccess: () => setSelectedLabelId("") },
                )
              }
              size="sm"
              type="button"
              variant="secondary"
            >
              <Tags className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Notes Section */}
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-5 shadow-subtle space-y-4 dark:border-[#292C2F] dark:bg-[#17191B]">
          <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Internal Notes
          </h4>
          <Textarea
            className="min-h-20 text-xs"
            onChange={(e) => setNoteContent(e.target.value)}
            placeholder="Add internal note for this contact..."
            value={noteContent}
          />
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs text-[#6f7f75]">
              <input
                checked={notePinned}
                onChange={(e) => setNotePinned(e.target.checked)}
                type="checkbox"
              />
              Pin note
            </label>
            <Button
              className="bg-[#2d644d] text-white hover:bg-[#255440]"
              disabled={!noteContent.trim() || createNoteMutation.isPending}
              onClick={() =>
                createNoteMutation.mutate(
                  {
                    contactId: contact._id,
                    payload: { content: noteContent.trim(), pinned: notePinned },
                  },
                  {
                    onSuccess: () => {
                      setNoteContent("");
                      setNotePinned(false);
                    },
                  },
                )
              }
              size="sm"
              type="button"
            >
              Add note
            </Button>
          </div>

          <div className="space-y-3 pt-2">
            {notes.map((note) => (
              <div className="rounded-xl border border-[#eee4d8] bg-[#fbf7f1] p-3 text-xs" key={note._id}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#25342f]">{note.authorName}</span>
                  <button
                    className="text-[#6f7f75] hover:text-[#25342f]"
                    onClick={() =>
                      setNotePinnedMutation.mutate({ noteId: note._id, pinned: !note.pinned })
                    }
                    type="button"
                  >
                    <Pin className={`h-3.5 w-3.5 ${note.pinned ? "text-[#2d644d] fill-[#2d644d]" : ""}`} />
                  </button>
                </div>
                {editingNoteId === note._id ? (
                  <div className="mt-2 space-y-2">
                    <Textarea
                      className="min-h-16 border-[#ddd2c3] bg-white text-xs"
                      onChange={(e) => setEditingNoteContent(e.target.value)}
                      value={editingNoteContent}
                    />
                    <div className="flex gap-2">
                      <Button
                        disabled={!editingNoteContent.trim()}
                        onClick={() =>
                          patchNoteMutation.mutate(
                            { noteId: note._id, payload: { content: editingNoteContent.trim() } },
                            { onSuccess: () => setEditingNoteId(null) },
                          )
                        }
                        size="sm"
                        type="button"
                      >
                        Save
                      </Button>
                      <Button onClick={() => setEditingNoteId(null)} size="sm" type="button" variant="secondary">
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1.5 whitespace-pre-wrap text-[#44534d]">{note.content}</p>
                )}
              </div>
            ))}
            {notes.length === 0 ? (
              <p className="text-xs text-[#7a8b82]">No notes recorded yet.</p>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-5 shadow-subtle space-y-4 dark:border-[#292C2F] dark:bg-[#17191B]">
          <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Activity Timeline
          </h4>
          <RecordTimeline recordType="Person" recordId={contact._id} />
        </div>
      </div>
    </div>
  );
}
