import { expect, test } from '@playwright/test'

test('lands on the ticket list with sample data', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Tickets' })).toBeVisible()
  await expect(page.getByText(/^\d+ tickets$/)).toBeVisible()
  expect(await page.getByRole('row').count()).toBeGreaterThan(100)
})

test('adds a ticket that survives a refresh, then finds it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'New ticket' }).click()
  await expect(page.getByRole('heading', { name: 'New ticket' })).toBeVisible()
  await page
    .getByLabel('Customer', { exact: true })
    .selectOption({ label: 'Sam Carter, Harbor & Pine' })
  await page.getByLabel('Subject', { exact: true }).fill('Till will not open')
  await page.getByLabel('What the customer said').fill('The drawer is stuck shut.')
  await page.getByLabel('Priority', { exact: true }).selectOption('Urgent')
  await page.getByRole('button', { name: 'Add ticket' }).click()
  await expect(page.getByRole('status')).toContainText('added')

  await page.reload()
  await page.getByLabel('Search', { exact: true }).fill('till will not')
  await page.getByLabel('Status', { exact: true }).selectOption('New')
  await page.getByLabel('Assignee', { exact: true }).selectOption('Unassigned')

  const row = page.getByRole('row', { name: /Till will not open/ })
  await expect(row).toContainText('Harbor & Pine')
  await expect(row).toContainText('Urgent')

  // The search and filters are in the address, so a refresh keeps them.
  await page.reload()
  await expect(page.getByLabel('Search', { exact: true })).toHaveValue('till will not')
  await expect(row).toBeVisible()
})

test('shows SLA targets and filters to breached tickets', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText(/^\d+ tickets$/)).toBeVisible()

  await page.getByLabel('SLA', { exact: true }).selectOption('Breached')

  await expect(page.getByText(/^\d+ of \d+ tickets$/)).toBeVisible()
  const rows = page.locator('tbody tr')
  expect(await rows.count()).toBeGreaterThan(5)
  await expect(rows.filter({ hasNotText: 'Breached' })).toHaveCount(0)
})

test('shows the SLA targets on a ticket', async ({ page }) => {
  await page.goto('/?sla=breached')

  await page.locator('tbody tr a').first().click()

  const sla = page.getByRole('region', { name: 'SLA targets' })
  await expect(sla).toContainText('Reply')
  await expect(sla).toContainText('Breached')
})
