import { expect, test } from '@playwright/test'

test('draws the dashboard from the sample data', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Dashboard' }).click()

  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  for (const title of [
    'Tickets by week',
    'Time to first reply',
    'Time to solve',
    'SLA breaches',
    'Satisfaction over time',
  ]) {
    const chart = page.getByRole('region', { name: title })
    await expect(chart.getByRole('application')).toBeVisible()
  }
  await expect(page.locator('.recharts-line-curve').first()).toBeVisible()
  await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible()
})
