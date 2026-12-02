import {test,expect} from '@playwright/test'
for (const role of ['Admin','Doctor','Nurse']) {
 test('Quick login as '+role,async({page})=>{
  await page.goto('/')
  const panel=page.getByRole('region',{name:'Development quick login'})
  await expect(panel).toBeVisible()
  await expect(page.locator('input[type=email]')).toHaveValue('')
  await expect(page.locator('input[type=password]')).toHaveValue('')
  const pending=page.waitForResponse(r=>r.url().endsWith('/api/auth/dev-login')&&r.request().method()==='POST')
  await panel.getByRole('button',{name:role,exact:true}).click()
  const response=await pending
  expect(response.status()).toBe(200)
  expect((await response.json()).roles).toEqual([role])
  await expect(page.getByRole('heading',{name:'Hospital Overview'})).toBeVisible()
  const nav=page.getByRole('navigation',{name:'Hospital navigation'})
  await expect(nav.getByRole('link',{name:'My Profile'})).toBeVisible()
  await expect(nav.getByRole('link',{name:'Staff',exact:true})).toHaveCount(role==='Admin'?1:0)
 })
}
