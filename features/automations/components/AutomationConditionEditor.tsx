import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import type { AutomationConditionRecord } from "../automation.types";

const CONDITION_SOURCES = [
  { value: "trigger.previewText", label: "Message text" },
  { value: "contact.displayName", label: "Customer name" },
  { value: "contact.phoneNumber", label: "Phone number" },
  { value: "contact.company", label: "Business / company name" },
  { value: "message.type", label: "Message type" },
] as const;

const CONDITION_OPERATORS: Array<{
  value: AutomationConditionRecord["operator"];
  label: string;
}> = [
  { value: "contains", label: "Contains" },
  { value: "equals", label: "Exactly matches" },
  { value: "not_equals", label: "Does not match" },
  { value: "exists", label: "Is present" },
];

export interface AutomationConditionEditorProps {
  conditions: AutomationConditionRecord[];
  onAddCondition: () => void;
  onRemoveCondition?: (index: number) => void;
  onUpdateSource: (index: number, source: string) => void;
  onUpdateOperator: (index: number, operator: AutomationConditionRecord["operator"]) => void;
  onUpdateValue: (index: number, value: string) => void;
}

export const AutomationConditionEditor: React.FC<AutomationConditionEditorProps> = ({
  conditions,
  onAddCondition,
  onRemoveCondition,
  onUpdateSource,
  onUpdateOperator,
  onUpdateValue,
}) => {
  return (
    <div className="space-y-2.5 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] p-3 dark:border-[#292C2F] dark:bg-[#17191B]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground">2. Check these conditions (optional)</span>
        <Button onClick={onAddCondition} size="sm" type="button" variant="secondary">
          <Plus className="mr-1 h-3 w-3" />
          Add Check
        </Button>
      </div>

      {conditions.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No checks added. This rule will run every time the trigger happens.
        </p>
      ) : (
        <div className="space-y-2">
          {conditions.map((condition, index) => {
            const isKnownSource = CONDITION_SOURCES.some((s) => s.value === condition.source);
            return (
              <div
                key={index}
                className="space-y-2 rounded-md border border-[#E4E4E7] bg-white p-2.5 dark:border-[#292C2F] dark:bg-[#121416]"
              >
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Condition ${index + 1} field`}
                    className="h-8 flex-1 rounded-md border border-[#D4D4D8] bg-background px-2 text-xs text-foreground"
                    onChange={(event) => onUpdateSource(index, event.target.value)}
                    value={condition.source}
                  >
                    {CONDITION_SOURCES.map((src) => (
                      <option key={src.value} value={src.value}>
                        {src.label}
                      </option>
                    ))}
                    {!isKnownSource && condition.source ? (
                      <option value={condition.source}>{condition.source}</option>
                    ) : null}
                  </select>

                  <select
                    aria-label={`Condition ${index + 1} rule`}
                    className="h-8 rounded-md border border-[#D4D4D8] bg-background px-2 text-xs text-foreground"
                    onChange={(event) =>
                      onUpdateOperator(index, event.target.value as AutomationConditionRecord["operator"])
                    }
                    value={condition.operator}
                  >
                    {CONDITION_OPERATORS.map((op) => (
                      <option key={op.value} value={op.value}>
                        {op.label}
                      </option>
                    ))}
                  </select>

                  {onRemoveCondition ? (
                    <button
                      aria-label={`Remove condition ${index + 1}`}
                      className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                      onClick={() => onRemoveCondition(index)}
                      type="button"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>

                {condition.operator !== "exists" ? (
                  <Input
                    aria-label={`Condition ${index + 1} value`}
                    className="h-8 text-xs"
                    onChange={(event) => onUpdateValue(index, event.target.value)}
                    placeholder="Word or value to match (e.g. price, rate)"
                    value={condition.value ?? ""}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
