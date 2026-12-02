import { expect, type Page } from '@playwright/test'

/**
 * Respect the application's 6-logins-per-minute IP rate limit when a local
 * developer executes multiple E2E suites sequentially. Never disable the
 * security control just to make a test pass.
 */
export async function submitStaffLogin(page: Page): Promise<void> {
  async function requestLogin() {
    const responsePromise = page.waitForResponse(response =>
      response.url().includes('/api/auth/login') && response.request().method() === 'POST')
    await page.getByRole('button', { name: 'Sign in' }).click()
    return responsePromise
  }

  let response = await requestLogin()
  if (response.status() === 429) {
    await page.waitForTimeout(62000)
    response = await requestLogin()
  }
  expect(response.status(), 'Staff login HTTP status').toBe(200)
}
