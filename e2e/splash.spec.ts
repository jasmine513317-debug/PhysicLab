import { expect,test } from '@playwright/test'

test('shows a live instrument preview on the home page and honours reduced motion',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.setViewportSize({width:390,height:844})
  await page.goto('/')
  const enter=page.getByRole('link',{name:'开始实验',exact:true})
  await expect(enter).toBeVisible()
  await expect(page.locator('.home-workbench')).toBeVisible()
  const canvas=page.locator('.hero-simulation')
  await expect(canvas).toBeVisible()
  const firstFrame=await canvas.evaluate((el:HTMLCanvasElement)=>el.toDataURL())
  await expect.poll(()=>canvas.evaluate((el:HTMLCanvasElement)=>el.toDataURL()),{timeout:8000}).not.toBe(firstFrame)
  await page.emulateMedia({reducedMotion:'reduce'})
  await expect.poll(()=>canvas.evaluate((el:HTMLCanvasElement)=>{
    const first=el.toDataURL()
    return new Promise<string>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(first===el.toDataURL()?'still':'moving'))))
  })).toBe('still')
  await expect(enter).toBeVisible()
})

test('reports completed startup tasks before revealing the application and skips the intro on reload',async({page})=>{
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  let unblock=()=>{}
  const blocked=new Promise<void>(resolve=>{unblock=resolve})
  await page.route(/\/assets\/App-[^/]+\.js$/,async route=>{await blocked;await route.continue()})
  try {
    await page.goto('/',{waitUntil:'domcontentloaded'})
    const progress=page.getByRole('progressbar',{name:'启动进度'})
    await expect(progress).toHaveAttribute('aria-valuenow','2')
    await expect(page.getByText('让想法，成为实验。',{exact:true})).toBeVisible()
    await expect(page.getByRole('link',{name:'开始实验'})).toHaveCount(0)
    unblock()
    await expect(page.getByRole('link',{name:'开始实验'})).toBeVisible()
    await expect(progress).toHaveCount(0)
    expect(errors).toEqual([])
    await page.reload()
    await expect(progress).toHaveCount(0)
    await page.getByRole('link',{name:'开始实验'}).click()
    await page.getByRole('link',{name:'力学',exact:true}).click()
    await expect(page.getByLabel('物理场景')).toBeVisible()
    await expect(progress).toHaveCount(0)
  } finally {unblock()}
})

test('renders a still startup at mobile while the application chunk is delayed',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:390,height:844})
  let unblock=()=>{}
  const blocked=new Promise<void>(resolve=>{unblock=resolve})
  await page.route(/\/assets\/App-[^/]+\.js$/,async route=>{await blocked;await route.continue()})
  try {
    await page.goto('/lab?new=1',{waitUntil:'domcontentloaded'})
    const boot=page.locator('.launch-boot')
    await expect(boot).toBeVisible()
    await expect(page.getByRole('progressbar',{name:'启动进度'})).toBeVisible()
    const first=await boot.boundingBox()
    await page.waitForTimeout(120)
    expect(await boot.boundingBox()).toEqual(first)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
    unblock()
    await expect(page.getByLabel('物理场景')).toBeVisible()
    await expect(boot).toHaveCount(0)
    await expect(page.getByRole('progressbar',{name:'启动进度'})).toHaveCount(0)
  } finally {unblock()}
})
