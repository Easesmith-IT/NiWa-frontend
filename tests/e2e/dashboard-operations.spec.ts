import { test, expect } from '@playwright/test';
import { setupAuthenticatedContext, ensureWorkspaceModules } from '../helpers/auth';

test.describe('NiWa Non-Tech Operations Dashboard & Navigation E2E', () => {
  let session: { token: string; workspaceId: string };

  test.beforeEach(async ({ page }) => {
    session = await setupAuthenticatedContext(page, 'customer@niwa.local', 'ChangeMe123!');
  });

  test('1. Main Dashboard renders 4 Business Vitals, Quick Actions, and Dual Hubs', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    // Header greeting & status pill
    await expect(page.getByRole('heading', { name: /needs your attention today/i })).toBeVisible();
    await expect(page.getByText(/whatsapp ready/i)).toBeVisible();

    // 4 Big Business Vitals (using unambiguous role & text selectors)
    await expect(page.getByRole('link', { name: /today's sales/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /orders to ship/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /items in stock/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /unread customer chats/i })).toBeVisible();

    // Quick action buttons
    await expect(page.getByRole('button', { name: /open inbox/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /customer 360/i })).toBeVisible();

    // Dual Operational Hubs
    await expect(page.getByText(/stock & product operations/i)).toBeVisible();
    await expect(page.getByText(/priority customer chats/i)).toBeVisible();

    // Floating Quick Search / Lookup button
    const quickLookupBtn = page.getByRole('button', { name: /quick search and stock lookup/i });
    await expect(quickLookupBtn).toBeVisible();

    // Click quick lookup and verify command palette opens
    await quickLookupBtn.click();
    await expect(page.getByPlaceholder(/search contacts, conversations/i)).toBeVisible();

    // Press Escape to close command palette
    await page.keyboard.press('Escape');
    await expect(page.getByPlaceholder(/search contacts, conversations/i)).not.toBeVisible();
  });

  test('2. Sidebar renders the consolidated 6 business groups when modules are enabled', async ({ page }) => {
    // Enable commerce modules for the test workspace
    await ensureWorkspaceModules(session.token, session.workspaceId, [
      'products',
      'inventory',
      'sales',
      'finance',
    ]);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    const sidebar = page.locator('aside');
    await expect(sidebar).toBeVisible();
    await expect(sidebar).toContainText('Workspace');
    await expect(sidebar).toContainText('CRM & Customers');
    await expect(sidebar).toContainText('Sales');
    await expect(sidebar).toContainText('Catalog & Stock');
    await expect(sidebar).toContainText('Finance');
    await expect(sidebar).toContainText('Automate');
    await expect(sidebar).toContainText('Settings');
  });

  test('3. WhatsApp Telemetry accordion toggles on and off without layout shifts', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    const telemetryToggle = page.getByRole('button', {
      name: /whatsapp cloud api & automation telemetry/i,
    });
    await expect(telemetryToggle).toBeVisible();

    // By default, showTelemetry is true
    await expect(page.getByText(/outbound dispatched/i)).toBeVisible();

    // Click to collapse
    await telemetryToggle.click();
    await expect(page.getByText(/outbound dispatched/i)).not.toBeVisible();

    // Click to expand again
    await telemetryToggle.click();
    await expect(page.getByText(/outbound dispatched/i)).toBeVisible();
  });
});
