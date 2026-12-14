import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Textarea } from "../../../components/ui/textarea";
import type { AutomationStepRecord } from "../automation.types";

const STEP_TYPE_OPTIONS: Array<{ value: AutomationStepRecord["type"]; label: string }> = [
  { value: "send_message", label: "Send WhatsApp reply" },
  { value: "create_task", label: "Create follow-up task" },
  { value: "create_note", label: "Add note on customer" },
  { value: "wait", label: "Wait before next step" },
];

export interface AutomationStepEditorProps {
  steps: AutomationStepRecord[];
  onAddStep: () => void;
  onRemoveStep?: (index: number) => void;
  onUpdateStepType: (index: number, type: AutomationStepRecord["type"]) => void;
  onUpdateStepConfig: (index: number, config: Record<string, unknown>) => void;
}

export const AutomationStepEditor: React.FC<AutomationStepEditorProps> = ({
  steps,
  onAddStep,
  onRemoveStep,
  onUpdateStepType,
  onUpdateStepConfig,
}) => {
  return (
    <div className="space-y-2.5 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] p-3 dark:border-[#292C2F] dark:bg-[#17191B]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground">3. Then do this ({steps.length})</span>
        <Button onClick={onAddStep} size="sm" type="button" variant="secondary">
          <Plus className="mr-1 h-3 w-3" />
          Add Step
        </Button>
      </div>

      <div className="space-y-2.5">
        {steps.map((step, index) => {
          const config = step.config || {};
          return (
            <div
              key={index}
              className="space-y-2 rounded-md border border-[#E4E4E7] bg-white p-2.5 dark:border-[#292C2F] dark:bg-[#121416]"
            >
              <div className="flex items-center justify-between gap-2">
                <select
                  aria-label={`Step ${index + 1} action`}
                  className="h-8 flex-1 rounded-md border border-[#D4D4D8] bg-background px-2 text-xs font-medium text-foreground"
                  onChange={(event) =>
                    onUpdateStepType(index, event.target.value as AutomationStepRecord["type"])
                  }
                  value={step.type}
                >
                  {STEP_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      Step {index + 1}: {opt.label}
                    </option>
                  ))}
                </select>
                {onRemoveStep && steps.length > 1 ? (
                  <button
                    aria-label={`Remove step ${index + 1}`}
                    className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                    onClick={() => onRemoveStep(index)}
                    type="button"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              {step.type === "send_message" ? (
                <Textarea
                  aria-label={`Step ${index + 1} message`}
                  className="min-h-16 text-xs"
                  onChange={(event) => onUpdateStepConfig(index, { ...config, body: event.target.value })}
                  placeholder="Write the WhatsApp reply to send..."
                  value={String(config.body ?? "")}
                />
              ) : null}

              {step.type === "create_task" ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Input
                      aria-label={`Step ${index + 1} task title`}
                      className="h-8 text-xs"
                      onChange={(event) => onUpdateStepConfig(index, { ...config, title: event.target.value })}
                      placeholder="Reminder title (e.g. Call customer back)"
                      value={String(config.title ?? "")}
                    />
                  </div>
                  <select
                    aria-label={`Step ${index + 1} priority`}
                    className="h-8 rounded-md border border-[#D4D4D8] bg-background px-2 text-xs text-foreground"
                    onChange={(event) => onUpdateStepConfig(index, { ...config, priority: event.target.value })}
                    value={String(config.priority ?? "medium").toLowerCase()}
                  >
                    <option value="low">Low priority</option>
                    <option value="medium">Normal priority</option>
                    <option value="high">Urgent priority</option>
                  </select>
                  <Input
                    aria-label={`Step ${index + 1} due minutes`}
                    className="h-8 text-xs"
                    min={1}
                    onChange={(event) =>
                      onUpdateStepConfig(index, {
                        ...config,
                        dueInMinutes: Math.max(1, Number(event.target.value || 60)),
                      })
                    }
                    placeholder="Due in minutes"
                    type="number"
                    value={Number(config.dueInMinutes ?? 60)}
                  />
                </div>
              ) : null}

              {step.type === "create_note" ? (
                <div className="space-y-2">
                  <Textarea
                    aria-label={`Step ${index + 1} note`}
                    className="min-h-14 text-xs"
                    onChange={(event) => onUpdateStepConfig(index, { ...config, content: event.target.value })}
                    placeholder="Note to save on the customer profile..."
                    value={String(config.content ?? "")}
                  />
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      checked={Boolean(config.pinned)}
                      onChange={(event) =>
                        onUpdateStepConfig(index, { ...config, pinned: event.target.checked })
                      }
                      type="checkbox"
                    />
                    Pin note to top
                  </label>
                </div>
              ) : null}

              {step.type === "wait" ? (
                <div className="flex items-center gap-2">
                  <Input
                    aria-label={`Step ${index + 1} wait minutes`}
                    className="h-8 w-32 text-xs"
                    min={1}
                    onChange={(event) =>
                      onUpdateStepConfig(index, {
                        ...config,
                        delayMinutes: Math.max(1, Number(event.target.value || 5)),
                      })
                    }
                    type="number"
                    value={Number(config.delayMinutes ?? 5)}
                  />
                  <span className="text-xs text-muted-foreground">minutes before next step</span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};
