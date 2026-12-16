import {test,expect} from '@playwright/test'

test('loads the lunar texture and supports keyboard speed changes', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  const texture=page.waitForResponse(/\/moon-[^/]+\.jpg$/)
  await page.goto('/')
  expect((await texture).ok()).toBe(true)
  await page.getByRole('button',{name:/轨道演示倍速，当前 1 倍/}).press('Enter')
  await expect(page.getByRole('button',{name:/轨道演示倍速，当前 2 倍/})).toBeVisible()
  await page.getByRole('button',{name:'暂停轨道演示'}).click()
  await expect(page.getByRole('button',{name:'播放轨道演示'})).toBeVisible()
})

test('opens a saved experiment from the mobile library',async ({page})=>{
  await page.setViewportSize({width:375,height:812})
  await page.goto('/experiments')
  await expect(page.getByText('暂无保存的实验')).toBeVisible()
  await page.goto('/lab?template=fall')
  await page.getByRole('button',{name:'保存实验',exact:true}).click()
  await expect(page).toHaveURL(/[?&]id=/)
  await page.goto('/experiments')
  await page.getByRole('searchbox',{name:'搜索实验'}).fill('自由落体')
  await page.getByRole('link',{name:'打开',exact:true}).click()
  await expect(page.getByLabel('实验标题')).toHaveValue('自由落体')
})

for(const width of [320,768,1280]) {
  test('keeps tools outside geometry canvas and pages within '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:820})
    for(const url of ['/','/lab?new=1&choose=1','/experiments','/geometry','/lab?new=1&space=astronomy&spaceModel=solar']) {
      await page.goto(url)
      await page.locator('#app-content').waitFor()
      if(url==='/geometry') {
        const canvas=await page.getByLabel('二维几何画布').boundingBox()
        const bar=await page.locator('.geometry-toolbar').boundingBox()
        expect(bar!.y+bar!.height).toBeLessThanOrEqual(canvas!.y+1)
      }
      if(url.includes('spaceModel'))await expect(page.getByLabel('三维实验画布')).toBeVisible()
      expect(await page.evaluate(()=>document.documentElement.scrollWidth),url).toBeLessThanOrEqual(width)
    }
  })
}
