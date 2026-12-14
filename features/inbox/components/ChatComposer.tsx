import { KeyboardEvent } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  Command,
  Lock,
  Plus,
  Send,
  Smile,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Textarea } from "../../../components/ui/textarea";
import { cn } from "../../../lib/utils";

export interface QuickReplyItem {
  _id: string;
  body: string;
  isActive: boolean;
  shortcut: string;
  title: string;
  variables: string[];
}

export interface ChatComposerProps {
  outboundOnly?: boolean;
  composerBody: string;
  onComposerBodyChange: (value: string) => void;
  onSendMessage: () => void;
  isSending: boolean;
  composerMenuOpen: boolean;
  onComposerMenuOpenChange: (updater: boolean | ((prev: boolean) => boolean)) => void;
  composerFeedback: { message: string; tone: "error" | "success" } | null;
  selectedQuickReply: QuickReplyItem | null;
  selectedQuickReplyId: string;
  onSelectQuickReplyId: (id: string) => void;
  selectedQuickReplyVariables: string[];
  quickReplyVariableValues: Record<string, string>;
  onQuickReplyVariableValuesChange: (updater: (prev: Record<string, string>) => Record<string, string>) => void;
  quickReplyPanelOpen: boolean;
  onQuickReplyPanelOpenChange: (updater: boolean | ((prev: boolean) => boolean)) => void;
  quickReplyPreview: string;
  quickReplySuggestions: QuickReplyItem[];
  onInsertQuickReply: (id?: string) => void;
  onPatchQuickReplyVars: (id: string, vars: string[]) => void;
  isPatchingQuickReply: boolean;
  scheduleDialogOpen: boolean;
  onScheduleDialogOpenChange: (open: boolean) => void;
  scheduledDate: string;
  onScheduledDateChange: (val: string) => void;
  scheduledType: "one_time" | "recurring";
  onScheduledTypeChange: (val: "one_time" | "recurring") => void;
  scheduledRule: "daily" | "monthly" | "weekly";
  onScheduledRuleChange: (val: "daily" | "monthly" | "weekly") => void;
  onScheduleMessage: () => void;
  isScheduling: boolean;
  quickReplies: QuickReplyItem[];
  contactId?: string;
  aiDraft?: { text: string; generatedAt?: string | Date; model?: string } | null;
  onUseAiDraft?: (text: string) => void;
  onDismissAiDraft?: () => void;
  isWindowExpired?: boolean;
  customerName?: string;
  onOpenTemplatePicker?: () => void;
}

export function ChatComposer({
  outboundOnly,
  composerBody,
  onComposerBodyChange,
  onSendMessage,
  isSending,
  composerMenuOpen,
  onComposerMenuOpenChange,
  composerFeedback,
  selectedQuickReply,
  selectedQuickReplyId,
  onSelectQuickReplyId,
  selectedQuickReplyVariables,
  quickReplyVariableValues,
  onQuickReplyVariableValuesChange,
  quickReplyPanelOpen,
  onQuickReplyPanelOpenChange,
  quickReplyPreview,
  quickReplySuggestions,
  onInsertQuickReply,
  onPatchQuickReplyVars,
  isPatchingQuickReply,
  scheduleDialogOpen,
  onScheduleDialogOpenChange,
  scheduledDate,
  onScheduledDateChange,
  scheduledType,
  onScheduledTypeChange,
  scheduledRule,
  onScheduledRuleChange,
  onScheduleMessage,
  isScheduling,
  quickReplies,
  contactId,
  aiDraft,
  onUseAiDraft,
  onDismissAiDraft,
  isWindowExpired = false,
  customerName = "",
  onOpenTemplatePicker,
}: ChatComposerProps) {
  if (outboundOnly) return (
    <div className="border-t p-4 space-y-3">
      <p className="text-sm text-muted-foreground">Sent using NiWa WhatsApp. Customer replies are not shown here.</p>
      <Button onClick={onOpenTemplatePicker} type="button">Send approved message</Button>
      <a className="ml-3 text-sm underline" href="/settings?tab=whatsapp">Connect your own WhatsApp to chat</a>
    </div>
  );
  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!isWindowExpired) {
        onSendMessage();
      }
    }
  };

  return (
    <div className="border-t border-[#E4E4E7] bg-white px-4 py-2.5 dark:border-[#24272A] dark:bg-[#121416]">
      {/* Stitch Design: Empathetic 24-Hour WhatsApp Policy Guardrail Banner */}
      {isWindowExpired ? (
        <div className="mb-3 rounded-xl border border-rose-200 bg-gradient-to-r from-amber-50/90 via-rose-50/80 to-amber-50/90 p-3.5 shadow-xs dark:border-rose-900/60 dark:from-rose-950/30 dark:to-amber-950/30">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300 shrink-0 mt-0.5">
              <Lock className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  WhatsApp 24-Hour Reply Window Ended
                </h4>
                <span className="text-[10px] font-semibold text-rose-700 bg-rose-100/90 dark:bg-rose-900/50 dark:text-rose-300 px-2 py-0.5 rounded-full">
                  Meta Policy Rule
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                More than 24 hours have passed since {customerName || "this customer"}&apos;s last reply. WhatsApp policy requires sending an approved template message to restart the conversation.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={onOpenTemplatePicker}
                  type="button"
                  className="h-8 gap-2 bg-[#176B4D] hover:bg-[#135940] text-white text-xs font-semibold shadow-xs transition-all active:scale-95"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Choose Approved Template to Reconnect
                </Button>
              </div>

              <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#176B4D] dark:text-[#63B592] font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>Protected by Meta&apos;s 1,000 monthly free tier allowance. Free-form messaging unlocks once customer replies back.</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {selectedQuickReply && quickReplyPanelOpen ? (
        <div className="mb-2.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-[#176B4D]" />
              Quick reply variables
            </div>
            <Button
              className="h-7 border-[#E4E4E7] bg-white text-xs hover:bg-[#F4F4F5]"
              disabled={isPatchingQuickReply}
              onClick={() => onPatchQuickReplyVars(selectedQuickReply._id, selectedQuickReplyVariables)}
              size="sm"
              type="button"
              variant="secondary"
            >
              Sync vars
            </Button>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {selectedQuickReplyVariables.map((variable) => (
              <div key={variable}>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                  {variable}
                </label>
                <Input
                  className="h-8 border-[#E4E4E7] bg-white text-xs"
                  onChange={(event) =>
                    onQuickReplyVariableValuesChange((current) => ({
                      ...current,
                      [variable]: event.target.value,
                    }))
                  }
                  value={quickReplyVariableValues[variable] ?? ""}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 rounded-md bg-[#F4F4F5] px-2.5 py-1.5 text-xs text-[#52525B]">
            {quickReplyPreview || "Resolved quick reply preview appears here."}
          </div>
        </div>
      ) : null}

      {aiDraft?.text ? (
        <div className="mb-2.5 rounded-lg border border-purple-200 bg-purple-50/90 p-3 text-xs text-purple-950 dark:border-purple-900/60 dark:bg-purple-950/30 dark:text-purple-200 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="flex items-center gap-1.5 font-semibold text-purple-700 dark:text-purple-300">
              <Sparkles className="h-3.5 w-3.5" />
              Suggested AI Reply Draft
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="h-6 px-2.5 text-[11px] border-purple-300 bg-white hover:bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200 font-medium"
                onClick={() =>
                  onUseAiDraft ? onUseAiDraft(aiDraft.text) : onComposerBodyChange(aiDraft.text)
                }
              >
                Use Draft
              </Button>
              {onDismissAiDraft ? (
                <button
                  type="button"
                  onClick={onDismissAiDraft}
                  className="rounded p-1 text-purple-500 hover:text-purple-800 transition-colors"
                  title="Dismiss AI Draft"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>
          <p className="line-clamp-3 text-purple-900/90 dark:text-purple-300/90 whitespace-pre-wrap font-normal">
            {aiDraft.text}
          </p>
        </div>
      ) : null}

      {quickReplySuggestions.length > 0 ? (
        <div className="mb-2.5 rounded-lg border border-[#E4E4E7] bg-white shadow-floating">
          {quickReplySuggestions.slice(0, 6).map((reply) => (
            <button
              className="block w-full border-b border-[#F0F0F2] px-3 py-2 text-left last:border-b-0 hover:bg-[#FAFAFA]"
              key={reply._id}
              onClick={() => onInsertQuickReply(reply._id)}
              type="button"
            >
              <p className="text-xs font-semibold text-foreground">{reply.shortcut}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{reply.title}</p>
            </button>
          ))}
        </div>
      ) : null}

      <div className={cn("flex items-end gap-2", isWindowExpired && "opacity-75")}>
        <div className="relative">
          <button
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-[#F4F4F5] hover:text-foreground"
            onClick={() => onComposerMenuOpenChange((current) => !current)}
            type="button"
          >
            <Plus className="h-4 w-4" />
          </button>
          {composerMenuOpen ? (
            <div className="absolute bottom-10 left-0 z-20 w-48 rounded-md border border-[#E4E4E7] bg-white p-1 shadow-floating">
              <button
                className="block w-full rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-[#F4F4F5]"
                onClick={() => {
                  onQuickReplyPanelOpenChange(true);
                  onComposerMenuOpenChange(false);
                  if (!selectedQuickReplyId && quickReplies[0]) {
                    onSelectQuickReplyId(quickReplies[0]._id);
                  }
                }}
                type="button"
              >
                Quick reply
              </button>
              <button
                className="block w-full rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-[#F4F4F5]"
                onClick={() => {
                  onScheduleDialogOpenChange(true);
                  onComposerMenuOpenChange(false);
                }}
                type="button"
              >
                Schedule message
              </button>
            </div>
          ) : null}
        </div>
        <button
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-[#F4F4F5] hover:text-foreground"
          type="button"
        >
          <Smile className="h-4 w-4" />
        </button>
        <div className="relative min-w-0 flex-1">
          <Textarea
            className={cn(
              "min-h-[44px] rounded-md border-[#D4D4D8] bg-white px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15",
              isWindowExpired && "bg-[#F8FAFC] dark:bg-[#15171A] cursor-not-allowed"
            )}
            disabled={isSending || isWindowExpired}
            onChange={(event) => onComposerBodyChange(event.target.value)}
            onKeyDown={handleComposerKeyDown}
            placeholder={
              isWindowExpired
                ? "Standard replies paused. Choose an approved template above to reconnect with customer..."
                : "Type a message..."
            }
            value={composerBody}
          />
        </div>
        <button
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-[#F4F4F5] hover:text-foreground"
          onClick={() => {
            onQuickReplyPanelOpenChange((current) => !current);
            if (!selectedQuickReplyId && quickReplies[0]) {
              onSelectQuickReplyId(quickReplies[0]._id);
            }
          }}
          type="button"
        >
          <Command className="h-4 w-4" />
        </button>
        {isWindowExpired ? (
          <Button
            className="h-9 rounded-md px-3 font-medium bg-[#176B4D] hover:bg-[#135940] text-white"
            onClick={onOpenTemplatePicker}
            size="sm"
            type="button"
            title="Choose Approved WhatsApp Template"
          >
            <Sparkles className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button
            className="h-9 rounded-md px-3 font-medium"
            disabled={isSending || !composerBody.trim()}
            onClick={onSendMessage}
            size="sm"
            type="button"
            variant="primary"
          >
            {isSending ? (
              <Clock3 className="h-3.5 w-3.5 animate-pulse" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </Button>
        )}
      </div>

      {composerFeedback ? (
        <div
          className={cn(
            "mt-3 rounded-md px-3 py-2 text-xs font-medium",
            composerFeedback.tone === "success"
              ? "bg-[#EDF8F3] text-[#16803C] border border-[#C4E8DA]"
              : "bg-[#FEF2F2] text-[#C2413A] border border-[#FEE2E2]"
          )}
        >
          {composerFeedback.message}
        </div>
      ) : null}

      {scheduleDialogOpen ? (
        <div className="mt-3 rounded-2xl border border-[#e2d8ca] bg-[#fffdf9] p-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#25342f]">Schedule message</h3>
              <p className="mt-1 text-xs text-[#7a8b82]">
                Keep scheduling contextual instead of permanent in the composer.
              </p>
            </div>
            <button
              className="rounded-full p-1.5 text-[#6f7f75] transition hover:bg-[#f3ede4] hover:text-[#25342f]"
              onClick={() => onScheduleDialogOpenChange(false)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid gap-2 md:grid-cols-[minmax(0,1fr)_150px_130px_auto]">
            <Input
              className="border-[#ddd2c3] bg-white text-[#25342f]"
              onChange={(event) => onScheduledDateChange(event.target.value)}
              placeholder="Schedule date"
              type="date"
              value={scheduledDate}
            />
            <select
              className="h-10 rounded-lg border border-[#ddd2c3] bg-white px-3 text-sm text-[#25342f] outline-none"
              onChange={(event) => onScheduledTypeChange(event.target.value as "one_time" | "recurring")}
              value={scheduledType}
            >
              <option value="one_time">One time</option>
              <option value="recurring">Recurring</option>
            </select>
            <select
              className="h-10 rounded-lg border border-[#ddd2c3] bg-white px-3 text-sm text-[#25342f] outline-none"
              disabled={scheduledType !== "recurring"}
              onChange={(event) => onScheduledRuleChange(event.target.value as "daily" | "monthly" | "weekly")}
              value={scheduledRule}
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
            <Button
              className="border-[#ddd2c3] bg-white text-[#25342f] hover:bg-[#f6f1e9]"
              disabled={!contactId || !composerBody.trim() || !scheduledDate || isScheduling}
              onClick={onScheduleMessage}
              type="button"
              variant="secondary"
            >
              <CalendarClock className="h-4 w-4" />
              Schedule
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
