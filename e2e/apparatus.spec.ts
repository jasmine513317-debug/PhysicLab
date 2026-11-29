import { expect,test } from '@playwright/test'

test('shows the live apparatus for every extended experiment',async({page})=>{
  for(const extension of ['thin-lens','pulley','lever','buoyancy','pendulum','double-pendulum','rc','hall','induction','particle','three-body','gravity-assist']){
    await page.goto('/lab?extension='+extension)
    await page.getByRole('button',{name:'三维装置',exact:true}).click()
    const model=page.getByRole('img',{name:/三维装置/})
    await expect(model).toBeVisible()
    expect(await model.locator('polygon,polyline').count(),extension).toBeGreaterThan(12)
    await page.getByRole('button',{name:'教学视图'}).click()
    await expect(page.getByLabel('扩展实验画布')).toBeVisible()
  }
})

test('inspects independent 3D models on the mechanics, electric and orbital benches',async({page})=>{
  for(const [url,name] of [
    ['/lab?template=spring','经典力学三维模型'],
    ['/lab?domain=electromagnetism&preset=dipole','电荷和电场探针三维装置'],
    ['/lab?domain=astrophysics','天体轨道三维模型'],
  ]){
    await page.goto(url)
    await page.getByRole('button',{name:'立体观察',exact:true}).click()
    const view=page.getByRole('img',{name,exact:true})
    await expect(view).toBeVisible()
    const face=view.locator('polygon').first()
    const before=await face.getAttribute('points')
    await page.getByRole('button',{name:'放大装置视角'}).click()
    expect(await face.getAttribute('points')).not.toBe(before)
  }
})

test('switches between the two optical models on mobile',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto('/lab?extension=optics-builder')
  await expect(page.getByRole('group',{name:'三维光路装置'})).toBeVisible()
  await page.getByRole('button',{name:'双缝干涉',exact:true}).click()
  await expect(page.getByRole('img',{name:'三维双缝实验装置'})).toBeVisible()
  const left=await page.getByRole('img',{name:'三维双缝实验装置'}).boundingBox()
  expect(left!.x+left!.width).toBeLessThanOrEqual(390)
})
