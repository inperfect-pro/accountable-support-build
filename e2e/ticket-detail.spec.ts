import { expect, test } from '@playwright/test'

test('answers and solves a ticket, and keeps it all after a refresh', async ({ page }) => {
  await page.goto('/tickets/new')
  await page
    .getByLabel('Customer', { exact: true })
    .selectOption({ label: 'Elena Petrova, Lantern Hotels' })
  await page.getByLabel('Subject', { exact: true }).fill('Door codes are not arriving')
  await page.getByLabel('What the customer said').fill('Guests are waiting outside.')
  await page.getByRole('button', { name: 'Add ticket' }).click()
  await page.getByRole('link', { name: 'Door codes are not arriving' }).click()

  const details = page.getByRole('region', { name: 'Ticket details' })
  await details.getByLabel('Assignee').selectOption({ index: 1 })
  const conversation = page.getByRole('list', { name: 'Conversation' })
  await expect(conversation).toContainText('Assignee changed from Unassigned')

  const message = page.getByLabel('Message', { exact: true })
  await message.fill('We are checking the text service.')
  await page.getByRole('button', { name: 'Send reply' }).click()
  await expect(details.getByLabel('Status')).toHaveValue('Open')
  await page.getByRole('radio', { name: 'Internal note' }).check()
  await message.fill('The provider has an outage.')
  await page.getByRole('button', { name: 'Add note' }).click()
  await expect(conversation).toContainText('The provider has an outage.')
  await page.getByRole('radio', { name: 'Customer’s answer' }).check()
  await message.fill('They are arriving now.')
  await page.getByRole('button', { name: 'Record answer' }).click()
  await expect(conversation).toContainText('They are arriving now.')
  await details.getByLabel('Priority').selectOption('Urgent')
  await details.getByLabel('Status').selectOption('Solved')
  await expect(conversation).toContainText('Status changed from Open to Solved')

  await page.reload()
  await expect(details.getByLabel('Status')).toHaveValue('Solved')
  await expect(details.getByLabel('Priority')).toHaveValue('Urgent')
  await expect(conversation).toContainText('We are checking the text service.')
  await expect(conversation).toContainText('The provider has an outage.')
})
