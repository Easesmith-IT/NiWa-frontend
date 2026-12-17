import { Page, expect } from '@playwright/test';

export interface TestSession {
  token: string;
  workspaceId: string;
  refreshTokenCookie?: string;
}

export async function loginViaApi(
  email = 'admin@niwa.local',
  password = 'ChangeMe123!'
): Promise<TestSession> {
  const res = await fetch('http://localhost:4000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API login failed: ${res.status} ${text}`);
  }

  const data = await res.json();
  const token = data.accessToken || data.token;
  const workspaceId = data.activeWorkspaceId || data.activeMembership?.workspaceId || 'ws_prod_customer_01';
  const setCookieHeader = res.headers.get('set-cookie') || '';
  const match = /refreshToken=([^;]+)/.exec(setCookieHeader);

  return { token, workspaceId, refreshTokenCookie: match?.[1] };
}

export async function assertNoClientErrors(page: Page): Promise<void> {
  const appError = page.locator('text=Application error: a client-side exception has occurred');
  await expect(appError).not.toBeVisible();
}

export async function setupAuthenticatedContext(
  page: Page,
  email = 'admin@niwa.local',
  password = 'ChangeMe123!'
): Promise<TestSession> {
  const session = await loginViaApi(email, password);

  page.on('pageerror', (err) => {
    // Fail or log uncaught client-side JavaScript runtime exceptions
    console.error(`[Playwright Unhandled PageError on ${page.url()}]: ${err.message}\n${err.stack || ''}`);
  });

  if (session.refreshTokenCookie) {
    await page.context().addCookies([
      {
        name: 'refreshToken',
        value: session.refreshTokenCookie,
        domain: 'localhost',
        path: '/',
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);
  }

  await page.addInitScript(
    ({ workspaceId }) => {
      window.localStorage.setItem('activeWorkspaceId', workspaceId);
    },
    session
  );

  return session;
}

export async function loginViaUI(
  page: Page,
  email = 'admin@niwa.local',
  password = 'ChangeMe123!'
): Promise<void> {
  await page.goto('/login');
  await page.waitForLoadState('domcontentloaded');

  const emailInput = page.getByPlaceholder('name@company.com').or(page.getByLabel(/email/i)).or(page.locator('input[type="email"]'));
  const passwordInput = page.getByPlaceholder('••••••••').or(page.getByLabel(/password/i)).or(page.locator('input[type="password"]'));
  const submitButton = page.getByRole('button', { name: /sign in|login/i });

  await emailInput.fill(email);
  await passwordInput.fill(password);
  await submitButton.click();

  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 15000 });
}

export async function ensureWorkspaceModules(
  token: string,
  workspaceId: string,
  modules: string[] = ['products', 'inventory']
): Promise<void> {
  for (const mod of modules) {
    await fetch(`http://localhost:4000/api/modules/${mod}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'x-workspace-id': workspaceId,
      },
      body: JSON.stringify({ status: 'ENABLED' }),
    });
  }
}
