import React from "react";
import { Workflow } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import { Textarea } from "../../../components/ui/textarea";
import type { AutomationConditionRecord, AutomationStepRecord } from "../automation.types";
import { AutomationConditionEditor } from "./AutomationConditionEditor";
import { AutomationStepEditor } from "./AutomationStepEditor";

export interface AutomationCreateCardProps {
  name: string;
  onNameChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  triggerType: "incoming_message" | "manual";
  onTriggerTypeChange: (value: "incoming_message" | "manual") => void;
  messageTypeFilter: string;
  onMessageTypeFilterChange: (value: string) => void;
  conditions: AutomationConditionRecord[];
  onAddCondition: () => void;
  onRemoveCondition: (index: number) => void;
  onUpdateConditionSource: (index: number, source: string) => void;
  onUpdateConditionOperator: (index: number, operator: AutomationConditionRecord["operator"]) => void;
  onUpdateConditionValue: (index: number, value: string) => void;
  steps: AutomationStepRecord[];
  onAddStep: () => void;
  onRemoveStep: (index: number) => void;
  onUpdateStepType: (index: number, type: AutomationStepRecord["type"]) => void;
  onUpdateStepConfig: (index: number, config: Record<string, unknown>) => void;
  isCreating: boolean;
  onCreateAutomation: () => void;
}

export const AutomationCreateCard: React.FC<AutomationCreateCardProps> = ({
  name,
  onNameChange,
  description,
  onDescriptionChange,
  triggerType,
  onTriggerTypeChange,
  messageTypeFilter,
  onMessageTypeFilterChange,
  conditions,
  onAddCondition,
  onRemoveCondition,
  onUpdateConditionSource,
  onUpdateConditionOperator,
  onUpdateConditionValue,
  steps,
  onAddStep,
  onRemoveStep,
  onUpdateStepType,
  onUpdateStepConfig,
  isCreating,
  onCreateAutomation,
}) => {
  return (
    <Card className="space-y-3.5 p-4">
      <div className="flex items-center gap-2 border-b border-[#F0F0F2] pb-2.5 dark:border-[#202326]">
        <Workflow className="h-4 w-4 text-[#176B4D] dark:text-[#359B76]" />
        <h2 className="text-sm font-semibold text-foreground">Create Auto-Reply Rule</h2>
      </div>
      <div className="space-y-1">
        <label className="text-xs font-medium text-foreground">Rule Name</label>
        <Input
          placeholder="e.g. Reply to price inquiries"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
        />
      </div>
      <Textarea
        className="min-h-16 text-xs"
        placeholder="Optional note about what this rule does..."
        value={description}
        onChange={(event) => onDescriptionChange(event.target.value)}
      />
      <div className="space-y-2">
        <label className="block text-xs font-medium text-foreground">1. When this happens</label>
        <div className="grid gap-2 md:grid-cols-2">
          <select
            className="h-8.5 rounded-md border border-[#D4D4D8] bg-[#FAFAFA] px-2.5 text-xs text-foreground outline-none focus:border-primary dark:border-[#303438] dark:bg-[#17191B]"
            value={triggerType}
            onChange={(event) => onTriggerTypeChange(event.target.value as "incoming_message" | "manual")}
          >
            <option value="incoming_message">Customer sends a WhatsApp message</option>
            <option value="manual">Run manually for a customer</option>
          </select>
          {triggerType === "incoming_message" ? (
            <select
              className="h-8.5 rounded-md border border-[#D4D4D8] bg-[#FAFAFA] px-2.5 text-xs text-foreground outline-none focus:border-primary dark:border-[#303438] dark:bg-[#17191B]"
              value={messageTypeFilter}
              onChange={(event) => onMessageTypeFilterChange(event.target.value)}
            >
              <option value="">Any message type</option>
              <option value="text">Text message only</option>
              <option value="image">Photo / Image</option>
              <option value="document">Document / PDF</option>
              <option value="audio">Voice note</option>
            </select>
          ) : null}
        </div>
      </div>

      <AutomationConditionEditor
        conditions={conditions}
        onAddCondition={onAddCondition}
        onRemoveCondition={onRemoveCondition}
        onUpdateOperator={onUpdateConditionOperator}
        onUpdateSource={onUpdateConditionSource}
        onUpdateValue={onUpdateConditionValue}
      />

      <AutomationStepEditor
        onAddStep={onAddStep}
        onRemoveStep={onRemoveStep}
        onUpdateStepConfig={onUpdateStepConfig}
        onUpdateStepType={onUpdateStepType}
        steps={steps}
      />

      <Button
        className="w-full font-medium"
        disabled={!name.trim() || steps.length === 0 || isCreating}
        onClick={onCreateAutomation}
        type="button"
        variant="primary"
      >
        {isCreating ? "Saving..." : "Save Rule"}
      </Button>
    </Card>
  );
};
