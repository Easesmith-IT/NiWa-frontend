export interface CursorPagination {
  cursor: string | null;
  hasMore: boolean;
  limit: number;
}

export interface OffsetPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface ListResponse<TItem> {
  data: TItem[];
  pagination: CursorPagination;
}

export interface OffsetListResponse<TItem> {
  data: TItem[];
  pagination: OffsetPagination;
}

export interface RecordBase {
  _id: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LabelRecord extends RecordBase {
  color: string;
  description?: string | null;
  name: string;
  slug: string;
}

export interface ContactCustomFieldRecord {
  key: string;
  type: "boolean" | "date" | "number" | "text";
  value: string;
}

export interface ContactRecord extends RecordBase {
  whatsappOptIn?: boolean;
  whatsappOptInSource?: string | null;
  whatsappOptOut?: boolean;
  avatarUrl?: string | null;
  channel?: "WHATSAPP" | "PHONE" | "EMAIL" | "OTHER";
  company?: string | null;
  companyId?: string | CrmCompany | null;
  customFields?: ContactCustomFieldRecord[];
  displayName: string;
  email?: string | null;
  isArchived?: boolean;
  labels?: string[];
  personId?: string | CrmPerson | null;
  phoneNumber: string;
  phoneNumberE164?: string;
  countryCode?: string;
  dialCode?: string;
  profileName?: string | null;
  waId: string;
}

export interface CrmEmail {
  email: string;
  label?: string;
  primary?: boolean;
}

export interface CrmPhone {
  phone: string;
  countryCode?: string;
  dialCode?: string;
  label?: string;
  primary?: boolean;
}

export interface CrmAddressLocation {
  latitude?: number | null;
  longitude?: number | null;
  placeName?: string | null;
}

export interface CrmAddress {
  _id?: string;
  label?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  formattedAddress?: string;
  location?: CrmAddressLocation | null;
  isDefault?: boolean;
}

export interface CrmAddressInput {
  label?: string | null;
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  formattedAddress?: string | null;
  location?: CrmAddressLocation | null;
  isDefault?: boolean;
}

export interface CrmPerson extends RecordBase {
  firstName?: string;
  lastName?: string;
  displayName: string;
  emails?: CrmEmail[];
  phones?: CrmPhone[];
  addresses?: CrmAddress[];
  companyIds?: Array<string | CrmCompany>;
  companies?: CrmCompany[];
  contacts?: ContactRecord[];
  jobTitle?: string;
  department?: string;
  avatarUrl?: string;
  notes?: string;
  tags?: string[];
  status?: "ACTIVE" | "INACTIVE" | "LEAD";
  source?: string;
  lastVisitAt?: string | null;
  lastConnectedAt?: string | null;
  lastOrderAt?: string | null;
  isArchived?: boolean;
}

export interface CrmCompany extends RecordBase {
  name: string;
  normalizedName?: string;
  legalName?: string | null;
  gstin?: string | null;
  pan?: string | null;
  cin?: string | null;
  website?: string;
  domain?: string;
  industry?: string;
  employeeCount?: number | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  billingAddress?: string | null;
  shippingAddress?: string | null;
  primaryEmail?: string | null;
  primaryPhone?: string | null;
  notes?: string | null;
  tags?: string[];
  status?: string;
  people?: CrmPerson[];
  contacts?: ContactRecord[];
  isArchived?: boolean;
}

export interface ConversationRecord extends RecordBase {
  contactId: string;
  lastMessageAt?: string | null;
  lastReadAt?: string | null;
  lastReadMessageId?: string | null;
  lastMessageDirection?: "incoming" | "outgoing";
  lastMessageStatus?: string;
  lastMessageText: string;
  lastMessageType?: string;
  status: "archived" | "closed" | "open";
  unreadCount: number;
  waId: string;
  aiMode?: "AI_ACTIVE" | "AI_PAUSED" | "HUMAN_ONLY" | "co-pilot" | "off" | "on" | string;
  assignedAgentId?: string | { _id: string } | null;
  assignedUserId?: string | null;
  assignedAt?: string | null;
  aiDraft?: {
    text: string;
    generatedAt: string;
    model?: string;
    agentId?: string | null;
  } | null;
  metadata?: {
    aiMode?: string;
    [key: string]: unknown;
  };
}

export interface MessageRecord extends RecordBase {
  clientCorrelationId?: string;
  contactData?: Array<Record<string, unknown>>;
  conversationId?: string;
  contextData?: Record<string, unknown>;
  contactId?: string;
  direction: "incoming" | "outgoing";
  errorCode?: string | null;
  errorDetails?: string | null;
  errorTitle?: string | null;
  generatedByAI?: boolean;
  interactiveData?: Record<string, unknown>;
  interactiveType?: string | null;
  locationData?: Record<string, unknown>;
  media?: {
    caption?: string;
    filename?: string;
    metaMediaId?: string | null;
    mimeType?: string | null;
    sha256?: string | null;
    voice?: boolean;
  };
  metaMessageId?: string | null;
  metaTimestamp?: string | null;
  messageType: string;
  previewText: string;
  reactionData?: Record<string, unknown>;
  replyTo?: {
    _id: string;
    direction: "incoming" | "outgoing";
    messageType: string;
    previewText: string;
  } | null;
  replyToMessageId?: string | null;
  replyToMetaMessageId?: string | null;
  source?: "api" | "automation" | "manual" | "scheduled" | "template" | "webhook" | "ai" | string;
  status: string;
  statusTimeline?: Array<{
    at: string;
    status: string;
  }>;
  statusTimestamps?: {
    deliveredAt?: string | null;
    failedAt?: string | null;
    queuedAt?: string | null;
    readAt?: string | null;
    receivedAt?: string | null;
    sentAt?: string | null;
  };
  tempId?: string;
  templateLanguageCode?: string | null;
  templateName?: string | null;
  textBody?: string;
}

export interface NoteRecord extends RecordBase {
  authorName: string;
  contactId?: string;
  content: string;
  conversationId?: string | null;
  pinned: boolean;
}

export interface ActivityRecord extends RecordBase {
  actorName: string;
  description: string;
  entityId: string;
  entityType: string;
  type: string;
}

export interface ContactImportRecord {
  id: string;
  fileName: string;
  status: "uploaded" | "validating" | "ready" | "importing" | "completed" | "failed";
  headers: string[];
  columnMapping?: Record<string, string>;
  stats: {
    totalRows: number;
    processedRows: number;
    validRows: number;
    invalidRows: number;
    duplicateRows: number;
    existingContacts: number;
    newContacts: number;
    updatedContacts: number;
  };
  preview?: Array<{
    rowNumber: number;
    data: Record<string, unknown>;
    isValid: boolean;
    statusReason: string | null;
    normalizedPhone: string | null;
  }>;
  errorSummary?: string | null;
  failurePhase?: "validation" | "commit" | null;
  createdAt?: string;
  updatedAt?: string;
}
