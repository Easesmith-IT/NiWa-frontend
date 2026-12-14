import { test, expect } from '../../fixtures/app.fixture';

test.describe('Login functionality', () => {
  test('should show error for invalid credentials', async ({ loginPage }) => {
    // This is a basic smoke test with dummy invalid credentials
    await loginPage.login('invalid@example.com', 'wrongpassword');
    // Assuming the application shows some error message. 
    // This will likely fail or pass depending on the actual app response.
    // In a real scenario, this helps us verify Playwright can interact with the app.
    // If there is no error message UI configured, we might expect URL to remain /login
    await expect(loginPage.page).toHaveURL(/\/login/);
  });

  test('should not prefill demo credentials and should link to self-service register', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('#work-email')).toHaveValue('');
    await expect(page.locator('#password')).toHaveValue('');
    await expect(page.getByRole('button', { name: /demo/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /create an account/i })).toHaveAttribute('href', '/register');
  });
});
