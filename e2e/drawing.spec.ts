import { expect, test } from '@playwright/test'
import { dragMouse,drawStroke,openImportedScene,openProperties,pixelOf } from './helpers'
import { body,emptyExperiment } from '../src/model'

test('opens a pen palette with red, blue, white and custom colors but no black',async({page})=>{
  await page.goto('/lab?new=1')
  const tools=page.getByRole('complementary',{name:'场景工具'})
  await tools.getByRole('button',{name:'绘制',exact:true}).click()
  await tools.getByRole('button',{name:'绘制',exact:true}).click()
  const palette=page.getByRole('group',{name:'画笔颜色'})
  await expect(palette).toBeVisible()
  await expect(palette.getByRole('button',{name:'画笔颜色 红色'})).toBeVisible()
  await expect(palette.getByRole('button',{name:'画笔颜色 蓝色'})).toBeVisible()
  await expect(palette.getByRole('button',{name:'画笔颜色 白色'})).toBeVisible()
  await expect(palette.getByRole('button',{name:'画笔颜色 黑色'})).toHaveCount(0)
  await palette.getByRole('button',{name:'画笔颜色 白色'}).click()
  await expect(palette.getByRole('button',{name:'画笔颜色 白色'})).toHaveAttribute('aria-pressed','true')

  const picker=palette.getByLabel('自定义画笔颜色')
  await picker.evaluate((el:HTMLInputElement)=>{
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!
    setter.call(el,'#12ab34')
    el.dispatchEvent(new Event('input',{bubbles:true}))
    el.dispatchEvent(new Event('change',{bubbles:true}))
  })
  const custom=palette.getByRole('button',{name:'自定义画笔颜色 1'})
  await expect(custom).toBeVisible()
  await expect(custom).toHaveAttribute('aria-pressed','true')
  await expect(custom).toHaveCSS('background-color','rgb(18, 171, 52)')
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('physiclab.ink-prefs.v1')??'{}')))
    .toMatchObject({color:'#12ab34',customInks:['#12ab34']})
})

test('draws preset shapes and edits them on the canvas',async({page})=>{
  await page.goto('/lab?new=1')
  await page.getByRole('button',{name:'绘制',exact:true}).click()
  const canvas=page.getByLabel('物理场景')
  const bounds=(await canvas.boundingBox())!
  const point=(x:number,y:number)=>({x:bounds.x+x,y:bounds.y+y})
  const shape=page.getByLabel('图形',{exact:true})
  await expect(shape.locator('option', {hasText:'四分之一圆弧'})).toHaveCount(1)
  await expect(shape.locator('option', {hasText:'半圆弧'})).toHaveCount(1)
  await shape.selectOption('square')
  await drawStroke(page,[point(130,100),point(210,180)])
  await shape.selectOption('segment')
  await drawStroke(page,[point(270,100),point(430,151)])
  await shape.selectOption('arc')
  await drawStroke(page,[point(310,240),point(520,240)])
  await openProperties(page)
  const current=page.getByLabel('当前物体')
  await expect(current.locator('option:checked')).toHaveText('圆弧轨道')
  await current.selectOption({label:'正方形'})
  await expect(page.getByLabel('宽度',{exact:true})).toHaveValue('1')
  await expect(page.getByLabel('高度',{exact:true})).toHaveValue('1')
  const angle=page.getByRole('spinbutton',{name:'旋转角'})
  await angle.fill('45')
  await angle.press('Enter')
  await expect(angle).toHaveValue('45')
})

test('drags a velocity handle and adds a spring between the body and a new fixed endpoint',async({page})=>{
  const ball=body('滑块',{kind:'circle',radius:.32},0,2.2,{})
  const scene={...emptyExperiment(),camera:{x:0,y:2.2,scale:80},bodies:[ball]}
  const canvas=await openImportedScene(page,scene)
  const bounds=(await canvas.boundingBox())!
  const center=pixelOf(bounds,scene.camera,ball.position)
  await page.getByLabel('拖动矢量').selectOption('velocity')
  await dragMouse(page,center,{x:center.x+68,y:center.y})
  await openProperties(page)
  await expect(page.getByLabel('初始速度 X')).toHaveValue('5')
  await page.getByRole('button',{name:'关闭参数面板'}).click()
  await page.getByRole('button',{name:'连接工具箱',exact:true}).click()
  await expect(page.getByLabel('连接件').locator('option')).toHaveCount(5)
  const updatedBounds=(await canvas.boundingBox())!
  const updatedCenter=pixelOf(updatedBounds,scene.camera,ball.position)
  await page.mouse.click(updatedCenter.x,updatedCenter.y)
  await page.mouse.click(updatedCenter.x+100,updatedCenter.y)
  await openProperties(page)
  await expect(page.getByLabel('当前物体').locator('option:checked')).toHaveText('弹簧 1')
  await expect(page.getByLabel('当前物体').locator('option',{hasText:'固定端点'})).toHaveCount(1)
})

test('keeps a free endpoint on a light spring massless under gravity',async({page})=>{
  const anchor=body('支点',{kind:'circle',radius:.12},-1,2.2,{type:'static'})
  const scene={...emptyExperiment(),camera:{x:0,y:2.2,scale:80},bodies:[anchor]}
  const canvas=await openImportedScene(page,scene)
  const bounds=(await canvas.boundingBox())!
  const anchorPoint=pixelOf(bounds,scene.camera,anchor.position)
  const endPoint=pixelOf(bounds,scene.camera,{x:0,y:2.2})
  await page.getByRole('button',{name:'连接工具箱',exact:true}).click()
  await page.mouse.click(anchorPoint.x,anchorPoint.y)
  await page.mouse.click(endPoint.x,endPoint.y)

  await openProperties(page)
  const current=page.getByLabel('当前物体')
  await expect(current.locator('option',{hasText:'轻小端点'})).toHaveCount(1)
  await current.selectOption({label:'轻小端点'})
  await expect(page.getByText('静态物体 · 视觉标记')).toBeVisible()
  await expect(page.getByRole('spinbutton',{name:'质量'})).toHaveCount(0)

  await page.getByRole('button',{name:'关闭参数面板'}).click()
  await page.getByRole('button',{name:'运行',exact:true}).click()
  await expect(page.getByLabel('模拟时间')).not.toHaveText('0.000 s')
  await page.getByRole('button',{name:'暂停',exact:true}).click()
  await openProperties(page)
  await current.selectOption({label:'轻小端点'})
  await expect(page.getByRole('spinbutton',{name:'Y 坐标'})).toHaveValue('2.2')
})

test('selects and edits a massive rope as one connection',async({page})=>{
  const anchor=body('锚点',{kind:'circle',radius:.15},-1,2.2,{type:'static'})
  const weight=body('挂件',{kind:'circle',radius:.22},1,2.2)
  const scene={...emptyExperiment(),camera:{x:0,y:2.2,scale:80},bodies:[anchor,weight]}
  const canvas=await openImportedScene(page,scene)
  await page.getByRole('button',{name:'连接工具箱',exact:true}).click()
  await page.getByLabel('连接件').selectOption('massRope')
  const bounds=(await canvas.boundingBox())!
  for(const item of scene.bodies) {
    const p=pixelOf(bounds,scene.camera,item.position)
    await page.mouse.click(p.x,p.y)
  }
  await openProperties(page)
  await expect(page.getByLabel('当前物体').locator('option:checked')).toContainText('有质量绳')
  const length=page.getByRole('spinbutton',{name:'总绳长'})
  await length.fill('3')
  await length.press('Enter')
  await expect(length).toHaveValue('3')
  const mass=page.getByRole('spinbutton',{name:'总质量'})
  await mass.fill('0.5')
  await mass.press('Enter')
  await page.getByRole('button',{name:'质量节点'}).click()
  await expect(page.getByRole('spinbutton',{name:'节点 1 质量'})).toHaveValue('0.1')
})

test('offers eraser mode, size and auto-return that survive reload',async({page})=>{
  await page.goto('/lab?new=1')
  const tools=page.getByRole('complementary',{name:'场景工具'})
  const objects=page.getByRole('combobox',{name:'当前物体'})
  const canvas=page.getByLabel('物理场景')
  const bounds=(await canvas.boundingBox())!
  const px=(x:number,y:number)=>({x:bounds.x+x,y:bounds.y+y})

  await tools.getByRole('button',{name:'橡皮',exact:true}).click()
  await expect(tools.getByRole('group',{name:'橡皮方式'})).toBeVisible()
  await expect(tools.getByRole('group',{name:'橡皮大小'})).toBeVisible()
  await tools.getByRole('button',{name:'按拖动'}).click()
  await tools.getByRole('button',{name:'橡皮大小 大'}).click()
  await tools.getByRole('button',{name:'擦完回绘制'}).click()
  await expect(tools.getByRole('button',{name:'擦完回绘制'})).toHaveAttribute('aria-pressed','true')
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('physiclab.ink-prefs.v1')??'{}')))
    .toMatchObject({eraserMode:'drag',eraserSize:'large',eraserReturn:true})

  await page.reload()
  await tools.getByRole('button',{name:'绘制',exact:true}).click()
  await page.getByLabel('图形',{exact:true}).selectOption('segment')
  await drawStroke(page,[px(150,210),px(450,210)])
  await openProperties(page)
  await expect(objects.locator('option:checked')).toHaveText('线段')
  await page.getByRole('button',{name:'关闭参数面板'}).click()
  await tools.getByRole('button',{name:'橡皮',exact:true}).click()
  await expect(tools.getByRole('button',{name:'按拖动'})).toHaveAttribute('aria-pressed','true')
  await expect(tools.getByRole('button',{name:'橡皮大小 大'})).toHaveAttribute('aria-pressed','true')
  await expect(tools.getByRole('button',{name:'擦完回绘制'})).toHaveAttribute('aria-pressed','true')

  await page.mouse.move(bounds.x+300,bounds.y+180)
  await page.mouse.down()
  await page.mouse.move(bounds.x+300,bounds.y+235,{steps:6})
  await page.mouse.up()
  await openProperties(page)
  await expect(tools.getByRole('button',{name:'绘制',exact:true})).toBeVisible()
  await expect(tools.getByRole('button',{name:'绘制',exact:true})).toHaveAttribute('aria-pressed','true')
})
