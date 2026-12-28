import { expect, test } from '@playwright/test'

test('a customer rates a solved ticket, and the team sees it', async ({ page }) => {
  await page.goto('/?status=Solved')
  const link = page.getByRole('link', { name: /Rating link for ticket/ }).first()
  const number = (await link.getAttribute('aria-label'))!.match(/#\d+/)![0]
  const href = (await link.getAttribute('href'))!

  await page.goto(href)
  await page.getByRole('radio', { name: /Very good/ }).check()
  await page.getByLabel('Comment (optional)').fill('Fixed while we were on the phone.')
  await page.getByRole('button', { name: 'Send rating' }).click()
  await expect(page.getByRole('status')).toContainText('5 out of 5')

  await page.reload()
  await expect(page.getByRole('status')).toContainText('5 out of 5')

  await page.goto('/?status=Solved')
  const row = page.getByRole('row', { name: new RegExp(number) })
  await expect(row).toContainText('5 / 5')
  await expect(row).toContainText('Fixed while we were on the phone.')

  // The ticket shows it too.
  await row.getByRole('link').first().click()
  const panel = page.getByRole('region', { name: 'Satisfaction' })
  await expect(panel).toContainText('5 / 5')
  await expect(panel).toContainText('Fixed while we were on the phone.')
})
