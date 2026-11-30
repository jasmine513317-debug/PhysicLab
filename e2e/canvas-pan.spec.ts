import { expect,test,type Locator,type Page } from '@playwright/test'

async function dragBlank(page:Page,canvas:Locator) {
  const box=(await canvas.boundingBox())!
  const x=box.x+box.width*.18,y=box.y+box.height*.66
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x+65,y-38,{steps:8})
  await page.mouse.up()
}

test('pans the 3D sky by default and rotates in the chosen mode without advancing physics',async({page})=>{
  await page.goto('/lab?new=1&space=astronomy&spaceModel=solar')
  const canvas=page.getByLabel('三维实验画布'),mode=page.getByLabel('三维画布拖动方式')
  await expect(mode).toHaveValue('pan')
  const save=page.getByRole('button',{name:'保存三维实验'})
  const snapshot=async()=>{
    await save.click()
    return page.evaluate(()=>{
      const value=JSON.parse(localStorage.getItem('physiclab-spatial-v1:'+new URL(location.href).searchParams.get('spatial'))!)
      return {camera:value.view.camera,physical:value.spatial}
    })
  }
  const original=await snapshot()
  await dragBlank(page,canvas)
  const panned=await snapshot()
  expect(panned.camera.focus).not.toEqual(original.camera.focus)
  expect(panned.camera.yaw).toBe(original.camera.yaw)
  expect(panned.physical).toEqual(original.physical)
  await mode.selectOption('rotate')
  await dragBlank(page,canvas)
  const rotated=await snapshot()
  expect(rotated.camera.yaw).not.toBe(panned.camera.yaw)
  expect(rotated.camera.focus).toEqual(panned.camera.focus)
  expect(rotated.physical).toEqual(panned.physical)
  await page.getByLabel('选中天体显示倍率').selectOption('4')
  const enlarged=await snapshot()
  expect(enlarged.camera).toEqual(rotated.camera)
  expect(enlarged.physical).toEqual(rotated.physical)
})

for(const [route,name] of [
  ['/lab?new=1&domain=electromagnetism','电场画布'],
  ['/lab?domain=astrophysics&preset=ellipse','轨道画布'],
  ['/lab?domain=mechanics&extension=pendulum','扩展实验画布'],
] as const)test('pans the '+name+' by dragging empty space',async({page})=>{
  await page.goto(route)
  const canvas=page.getByLabel(name)
  await expect(canvas).toBeVisible()
  await expect.poll(()=>canvas.evaluate(el=>(el as HTMLCanvasElement).width)).toBeGreaterThan(300)
  const pixels=()=>canvas.evaluate(el=>(el as HTMLCanvasElement).toDataURL())
  const before=await pixels()
  await dragBlank(page,canvas)
  await expect.poll(pixels).not.toBe(before)
})

test('zooms past the old limit and keeps the point under the mouse fixed',async({page})=>{
  await page.goto('/lab?extension=pulley-builder')
  const load=page.getByRole('slider',{name:'载荷位置'})
  const marker=load.locator('circle').last()
  const effort=page.getByRole('slider',{name:'配重位置'}).locator('circle').last()
  await marker.scrollIntoViewIfNeeded()
  const center=(circle:Locator)=>circle.evaluate(element=>{
    const marker=element as SVGCircleElement
    const point=new DOMPoint(marker.cx.baseVal.value,marker.cy.baseVal.value).matrixTransform(marker.getScreenCTM()!)
    return {x:point.x,y:point.y}
  })
  const anchor=await center(marker),other=await center(effort)
  const cursor={x:Math.round(anchor.x),y:Math.round(anchor.y)}
  const before=Math.hypot(other.x-anchor.x,other.y-anchor.y)
  const value=await load.getAttribute('aria-valuenow')
  await page.mouse.move(cursor.x,cursor.y)
  for(let i=1;i<=3;i++) {
    await page.mouse.wheel(0,-220)
    await expect.poll(async()=>{
      const [a,b]=await Promise.all([center(marker),center(effort)])
      return Math.hypot(a.x-b.x,a.y-b.y)/before
    }).toBeCloseTo(Math.exp(.66*i),1)
  }
  const fixed=await center(marker)
  const factor=Math.exp(.66*3)
  expect(Math.hypot(
    cursor.x+(anchor.x-cursor.x)*factor-fixed.x,
    cursor.y+(anchor.y-cursor.y)*factor-fixed.y,
  )).toBeLessThan(1)
  await expect(load).toHaveAttribute('aria-valuenow',value!)
})

test.describe('single-finger canvas panning',()=>{
  test.use({hasTouch:true,viewport:{width:390,height:844}})
  test('moves the 3D scene without using a keyboard or tool switch',async({page})=>{
    await page.goto('/lab?new=1&space=astronomy&spaceModel=solar')
    const canvas=page.getByLabel('三维实验画布')
    await expect(canvas).toBeVisible()
    const pixels=()=>canvas.evaluate(el=>(el as HTMLCanvasElement).toDataURL())
    await expect.poll(()=>canvas.evaluate(el=>(el as HTMLCanvasElement).width)).toBeGreaterThan(300)
    const before=await pixels()
    const bounds=(await canvas.boundingBox())!
    const x=Math.round(bounds.x+bounds.width*.2),y=Math.round(bounds.y+bounds.height*.66)
    const cdp=await page.context().newCDPSession(page)
    try {
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+54,y:y-31}]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    } finally {await cdp.detach()}
    await expect.poll(pixels).not.toBe(before)
    await expect(page.getByLabel('三维模拟时间')).toHaveText('0.000 s')
  })

  test('pinches the apparatus without editing the load',async({page})=>{
    await page.goto('/lab?extension=pulley-builder')
    const load=page.getByRole('slider',{name:'载荷位置'})
    const svg=load.locator('xpath=ancestor::*[local-name()="svg"]')
    await svg.scrollIntoViewIfNeeded()
    const xy=async(name:string)=>page.getByRole('slider',{name}).locator('circle').last().evaluate(el=>[
      Number(el.getAttribute('cx')),Number(el.getAttribute('cy')),
    ])
    const separation=async()=>{
      const [a,b]=await Promise.all([xy('载荷位置'),xy('配重位置')])
      return Math.hypot(a[0]-b[0],a[1]-b[1])
    }
    const before=await separation(),value=await load.getAttribute('aria-valuenow')
    const box=(await svg.boundingBox())!,x=Math.round(box.x+box.width*.5),y=Math.round(box.y+box.height*.5)
    const cdp=await page.context().newCDPSession(page)
    try {
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-36,y,id:1},{x:x+36,y,id:2}]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-80,y,id:1},{x:x+80,y,id:2}]})
      await expect.poll(async()=>await separation()/before).toBeCloseTo(160/72,1)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    } finally {await cdp.detach()}
    await expect(load).toHaveAttribute('aria-valuenow',value!)
  })
})
