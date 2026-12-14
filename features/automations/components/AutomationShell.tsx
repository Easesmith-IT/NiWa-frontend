import React from "react";
import type { useAutomationOrchestration } from "../hooks/useAutomationOrchestration";
import { AutomationCreateCard } from "./AutomationCreateCard";
import { AutomationHeader } from "./AutomationHeader";
import { AutomationRegistryCard } from "./AutomationRegistryCard";

export interface AutomationShellProps {
  orchestration: ReturnType<typeof useAutomationOrchestration>;
}

export const AutomationShell: React.FC<AutomationShellProps> = ({ orchestration }) => {
  const {
    statusFilter,
    setStatusFilter,
    name,
    setName,
    description,
    setDescription,
    triggerType,
    setTriggerType,
    messageTypeFilter,
    setMessageTypeFilter,
    conditions,
    steps,
    testContactId,
    setTestContactId,
    createAutomationMutation,
    testAutomationMutation,
    automations,
    handleAddCondition,
    handleRemoveCondition,
    handleUpdateConditionSource,
    handleUpdateConditionOperator,
    handleUpdateConditionValue,
    handleAddStep,
    handleRemoveStep,
    handleUpdateStepType,
    handleUpdateStepConfig,
    handleCreateAutomation,
    handleActivateAutomation,
    handlePauseAutomation,
    handleArchiveAutomation,
    handleRunTest,
    lifecycleMutation,
  } = orchestration;

  const actionError =
    (createAutomationMutation.error as any)?.response?.data?.message ||
    (createAutomationMutation.error as Error | null)?.message ||
    (lifecycleMutation.error as any)?.response?.data?.message ||
    (lifecycleMutation.error as Error | null)?.message ||
    (testAutomationMutation.error as any)?.response?.data?.message ||
    (testAutomationMutation.error as Error | null)?.message ||
    null;

  return (
    <div className="space-y-4">
      <AutomationHeader />

      {actionError ? (
        <div
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
          role="alert"
        >
          {actionError}
        </div>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-[430px_minmax(0,1fr)]">
        <AutomationCreateCard
          conditions={conditions}
          description={description}
          isCreating={createAutomationMutation.isPending}
          messageTypeFilter={messageTypeFilter}
          name={name}
          onAddCondition={handleAddCondition}
          onRemoveCondition={handleRemoveCondition}
          onAddStep={handleAddStep}
          onRemoveStep={handleRemoveStep}
          onCreateAutomation={handleCreateAutomation}
          onDescriptionChange={setDescription}
          onMessageTypeFilterChange={setMessageTypeFilter}
          onNameChange={setName}
          onTriggerTypeChange={setTriggerType}
          onUpdateConditionOperator={handleUpdateConditionOperator}
          onUpdateConditionSource={handleUpdateConditionSource}
          onUpdateConditionValue={handleUpdateConditionValue}
          onUpdateStepConfig={handleUpdateStepConfig}
          onUpdateStepType={handleUpdateStepType}
          steps={steps}
          triggerType={triggerType}
        />

        <AutomationRegistryCard
          automations={automations}
          isTesting={testAutomationMutation.isPending}
          onActivateAutomation={handleActivateAutomation}
          onArchiveAutomation={handleArchiveAutomation}
          onPauseAutomation={handlePauseAutomation}
          onRunTest={handleRunTest}
          onStatusFilterChange={setStatusFilter}
          onTestContactIdChange={setTestContactId}
          statusFilter={statusFilter}
          testContactId={testContactId}
        />
      </section>
    </div>
  );
};
