import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AutomationConditionEditor } from "./components/AutomationConditionEditor";
import { AutomationStepEditor } from "./components/AutomationStepEditor";

const noop = vi.fn();

describe("automation rule editors", () => {
  it("renders condition empty state and plain-language condition fields with remove action", () => {
    const emptyHtml = renderToStaticMarkup(
      React.createElement(AutomationConditionEditor, {
        conditions: [],
        onAddCondition: noop,
        onUpdateSource: noop,
        onUpdateOperator: noop,
        onUpdateValue: noop,
      }),
    );

    expect(emptyHtml).toContain("No checks added. This rule will run every time the trigger happens.");

    const populatedHtml = renderToStaticMarkup(
      React.createElement(AutomationConditionEditor, {
        conditions: [{ source: "trigger.previewText", operator: "contains", value: "price" }],
        onAddCondition: noop,
        onRemoveCondition: noop,
        onUpdateSource: noop,
        onUpdateOperator: noop,
        onUpdateValue: noop,
      }),
    );

    expect(populatedHtml).toContain("Message text");
    expect(populatedHtml).toContain("Customer name");
    expect(populatedHtml).toContain("Contains");
    expect(populatedHtml).toContain("Exactly matches");
    expect(populatedHtml).toContain("Does not match");
    expect(populatedHtml).toContain("Is present");
    expect(populatedHtml).toContain('aria-label="Remove condition 1"');
    expect(populatedHtml).toContain('value="price"');
  });

  it("renders backend-valid step actions and removes step only when multiple steps exist", () => {
    const singleStepHtml = renderToStaticMarkup(
      React.createElement(AutomationStepEditor, {
        steps: [{ type: "send_message", config: { body: "Hi there!" } }],
        onAddStep: noop,
        onRemoveStep: noop,
        onUpdateStepType: noop,
        onUpdateStepConfig: noop,
      }),
    );

    expect(singleStepHtml).toContain("Send WhatsApp reply");
    expect(singleStepHtml).toContain("Create follow-up task");
    expect(singleStepHtml).toContain("Add note on customer");
    expect(singleStepHtml).toContain("Wait before next step");
    expect(singleStepHtml).not.toContain('aria-label="Remove step 1"');

    const multiStepHtml = renderToStaticMarkup(
      React.createElement(AutomationStepEditor, {
        steps: [
          { type: "create_task", config: { title: "Call back", priority: "high", dueInMinutes: 30 } },
          { type: "create_note", config: { content: "VIP buyer", pinned: true } },
          { type: "wait", config: { delayMinutes: 10 } },
        ],
        onAddStep: noop,
        onRemoveStep: noop,
        onUpdateStepType: noop,
        onUpdateStepConfig: noop,
      }),
    );

    expect(multiStepHtml).toContain('value="low"');
    expect(multiStepHtml).toContain('value="medium"');
    expect(multiStepHtml).toContain('value="high"');
    expect(multiStepHtml).toContain("Pin note to top");
    expect(multiStepHtml).toContain("minutes before next step");
    expect(multiStepHtml).toContain('aria-label="Remove step 1"');
    expect(multiStepHtml).toContain('aria-label="Remove step 2"');
    expect(multiStepHtml).toContain('aria-label="Remove step 3"');
  });

  it("wires condition and step removal handlers across create and edit rule views", () => {
    const shellSource = fs.readFileSync(
      path.resolve(__dirname, "./components/AutomationShell.tsx"),
      "utf8",
    );
    const createCardSource = fs.readFileSync(
      path.resolve(__dirname, "./components/AutomationCreateCard.tsx"),
      "utf8",
    );

    expect(shellSource).toContain("onRemoveCondition");
    expect(shellSource).toContain("onRemoveStep");
    expect(createCardSource).toContain("onRemoveCondition");
    expect(createCardSource).toContain("onRemoveStep");
  });
});
