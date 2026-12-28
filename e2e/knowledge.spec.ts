import { expect, test } from '@playwright/test'

test('writes and edits an article that survives a refresh, then finds it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Knowledge base' }).click()
  await expect(page.getByText(/^\d+ articles$/)).toBeVisible()

  await page.getByRole('link', { name: 'New article' }).click()
  await page.getByLabel('Title', { exact: true }).fill('Clearing a stuck till drawer')
  await page.getByLabel('Category', { exact: true }).fill('Online ordering')
  await page.getByLabel('Body', { exact: true }).fill('Unplug the till.')
  await page.getByRole('button', { name: 'Save article' }).click()
  await expect(page.getByRole('heading', { name: 'Clearing a stuck till drawer' })).toBeVisible()

  await page.getByRole('link', { name: 'Edit article' }).click()
  await page.getByLabel('Body', { exact: true }).fill('Unplug the till, then use the key.')
  await page.getByRole('button', { name: 'Save article' }).click()
  await expect(page.getByText('Unplug the till, then use the key.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Unplug the till, then use the key.')).toBeVisible()

  await page.goto('/articles')
  await page.getByLabel('Search articles').fill('stuck drawer')
  await expect(page.getByRole('link', { name: /Clearing a stuck till drawer/ })).toBeVisible()
})

test('links an article from a ticket, and the article shows the ticket', async ({ page }) => {
  await page.goto('/tickets/new')
  await page
    .getByLabel('Customer', { exact: true })
    .selectOption({ label: 'Sam Carter, Harbor & Pine' })
  await page.getByLabel('Subject', { exact: true }).fill('Home workers cannot connect')
  await page.getByLabel('What the customer said').fill('The VPN stops at Connecting.')
  await page.getByRole('button', { name: 'Add ticket' }).click()
  await page.getByRole('link', { name: 'Home workers cannot connect' }).click()

  const panel = page.getByRole('region', { name: 'Help articles' })
  await panel.getByLabel('Search articles to link').fill('vpn')
  await panel.getByRole('button', { name: 'Link Connecting to the VPN from home' }).click()
  const linked = panel.getByRole('list', { name: 'Linked articles' })
  await expect(linked).toContainText('Connecting to the VPN from home')
  await page.reload()

  await linked.getByRole('link', { name: 'Connecting to the VPN from home' }).click()
  await page.getByRole('link', { name: 'Home workers cannot connect' }).click()
  await expect(page.getByRole('heading', { name: 'Home workers cannot connect' })).toBeVisible()
})
