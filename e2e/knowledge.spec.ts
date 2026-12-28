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
