import { test, expect } from '@playwright/test'

for (const id of [
  'statusbadge--running', 'statusbadge--completed', 'statusbadge--failed',
  'emptystate--initial', 'emptystate--filtered', 'pageheading--default', 'pageheading--action',
  'auditlist--single', 'auditlist--mixed',
]) {
  test(id, async ({ page }) => {
    await page.goto('/iframe.html?id=' + id + '&viewMode=story')
    const story = page.locator('#storybook-root')
    await expect(story).toContainText(/[А-Яа-я]/)
    await expect(story).toHaveScreenshot(id + '.png', { animations: 'disabled' })
  })
}
