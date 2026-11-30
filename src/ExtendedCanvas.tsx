import { useLayoutEffect, useRef, useState } from 'react'
import type { ExtendedSimulation } from './extended-physics'
import type { Point } from './model'
import { thinLens } from './schoolMechanics'
import { clampViewZoom,useCanvasZoom,zoomScreen } from './canvasZoom'

function render(ctx:CanvasRenderingContext2D,width:number,height:number,engine:ExtendedSimulation,planetFrame:boolean,axisMode:string,offset:Point,bodyIndex:number,view:Point,trails:boolean,zoom:number) {
  const {scene,current}=engine
  const accent='#a6bfff',white='#f5f5f2',grid='#303037'
  ctx.lineWidth=1;ctx.font=`${12/zoom}px monospace`;ctx.textBaseline='middle'
  const line=(points:[number,number][],color:string,thickness=1)=>{
    if(!points.length)return
    ctx.beginPath();ctx.moveTo(...points[0]);for(const point of points.slice(1))ctx.lineTo(...point)
    ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.stroke()
  }
  const dot=(x:number,y:number,radius:number,color:string)=>{
    ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
  }
  const label=(x:number,y:number,text:string,color=white)=>{ctx.fillStyle=color;ctx.fillText(text,x,y)}
  function axes(home:[number,number],target:[number,number],spacing?:number) {
    const [x,y]=axisMode==='body'?target:axisMode==='manual'?[home[0]+offset.x,home[1]+offset.y]:home
    if(spacing&&Number.isFinite(spacing)&&spacing>=8) {
      for(let column=(x%spacing+spacing)%spacing;column<width;column+=spacing)line([[column,0],[column,height]],grid)
      for(let row=(y%spacing+spacing)%spacing;row<height;row+=spacing)line([[0,row],[width,row]],grid)
    }
    line([[0,y],[width,y]],'#54545e');line([[x,0],[x,height]],'#54545e')
    dot(x,y,3,'#c5c8d3')
  }
  if(scene.extension==='thin-lens') {
    const {focus,distance,height:objectHeight}=scene.settings
    const image=thinLens(scene.settings)
    const span=Math.max(distance,focus,Math.min(Math.abs(image?.image??0),3*Math.max(focus,distance)))*1.15
    const originX=width/2+view.x,originY=height/2+view.y
    const scale=Math.min(width/(2*span),height*.32/Math.max(objectHeight,.24))
    const point=(x:number,y:number):[number,number]=>[originX+x*scale,originY-y*scale]
    const arrow=(x:number,y:number,color:string)=>{
      const tip=point(x,y),end=Math.sign(y)*6
      line([point(x,0),tip],color,2)
      line([[tip[0]-4,tip[1]+end],tip,[tip[0]+4,tip[1]+end]],color,2)
    }
    line([[0,originY],[width,originY]],grid)
    line([[originX,originY-height*.4],[originX,originY+height*.4]],accent,2)
    for(const x of [-focus,focus]){
      dot(...point(x,0),3,white)
      label(...point(x,-14/scale),'F')
    }
    const object=point(-distance,objectHeight)
    const rayEnd=Math.max(span,(width-originX)/scale)
    const rays=[{intercept:objectHeight,slope:-objectHeight/focus,color:'#ffd097'},{intercept:0,slope:-objectHeight/distance,color:'#90ccff'}]
    for(const {intercept,slope,color} of rays){
      const lens=point(0,intercept)
      line([object,lens,point(rayEnd,intercept+slope*rayEnd)],color,1.5)
      if(image&&image.image<0){
        ctx.setLineDash([5,4])
        const left=Math.max(image.image,-originX/scale)
        line([lens,point(left,intercept+slope*left)],color,1)
        ctx.setLineDash([])
      }
    }
    arrow(-distance,objectHeight,white)
    if(image&&Math.abs(image.image)<=span&&Math.abs(image.imageHeight)*scale<height*.45)arrow(image.image,image.imageHeight,'#f2c38b')
    return
  }
  if(scene.extension==='pulley'||scene.extension==='lever'||scene.extension==='buoyancy') {
    const x=width/2+view.x,y=height*.35+view.y,scale=Math.min(width,height)*.19
    const history=engine.history.slice(-400).concat(current)
    if(scene.extension==='pulley') {
      const radius=scale*.36
      const weight=(offset:number,side:number):[number,number]=>[x+side*radius,y+scale*(1.35+side*offset)]
      for(const side of [-1,1]){
        if(trails)line(history.map(sample=>{const [px,py]=weight(sample.y,side);return [px+side*12,py]}),accent+'88')
        const [px,py]=weight(current.y,side)
        line([[px,y],[px,py]],white,2)
        ctx.fillStyle=side<0?accent:'#f2c38b';ctx.fillRect(px-12,py,24,23)
      }
      ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);ctx.strokeStyle=white;ctx.stroke();dot(x,y,4,accent)
    } else if(scene.extension==='lever') {
      const endpoint=(angle:number,length:number):[number,number]=>[x+Math.cos(angle)*length*scale,y-Math.sin(angle)*length*scale]
      const arms=[-scene.settings.armLeft,scene.settings.armRight]
      for(const arm of arms)if(trails)line(history.map(sample=>endpoint(sample.angle,arm)),accent+'88')
      const points=arms.map(arm=>endpoint(current.angle,arm))
      line(points,white,3);dot(...points[0],8,accent);dot(...points[1],8,'#f2c38b');dot(x,y,5,white)
      line([[x-12,y+22],[x,y+2],[x+12,y+22]],'#8592a9',2)
    } else {
      const pixelsPerMeter=Math.min(scale*2,(height*.57)/(1.6+scene.settings.side/2))
      const size=scene.settings.side*pixelsPerMeter
      const block=(height:number)=>y-height*pixelsPerMeter
      ctx.fillStyle='#23689444';ctx.fillRect(x-scale*1.5,y,scale*3,(1.6+scene.settings.side/2)*pixelsPerMeter)
      line([[x-scale*1.5,y],[x+scale*1.5,y]],'#79bfec')
      if(trails)line(history.map(sample=>[x+size*.68,block(sample.y)]),accent)
      ctx.fillStyle='#f2c38b';ctx.fillRect(x-size/2,block(current.y)-size/2,size,size)
      label(x-scale*1.5,y-13,'液面',accent)
    }
    return
  }
  if(current.doublePendulum&&scene.extension==='double-pendulum') {
    const pivot:[number,number]=[width/2+view.x,height/2+view.y]
    const scale=.43*Math.min(width,height)/(scene.settings.length1+scene.settings.length2)
    const screen=(point:{x:number;y:number}):[number,number]=>[pivot[0]+point.x*scale,pivot[1]-point.y*scale]
    const history=engine.history.slice(-430).concat(current)
    const samples=current.doublePendulum
    axes(pivot,screen(bodyIndex===0?samples.base.first:samples.base.second))
    const runs=[['base',accent],['comparison','#f2c38b']] as const
    for(const [run,color] of runs) {
      if(run==='comparison')ctx.setLineDash([4,4])
      if(trails)for(const bob of ['first','second'] as const)line(history.map(sample=>screen(sample.doublePendulum![run][bob])),color+'60')
      line([pivot,screen(samples[run].first),screen(samples[run].second)],color,2)
      ctx.setLineDash([])
      dot(...screen(samples[run].first),5,color)
      dot(...screen(samples[run].second),7,color)
    }
    dot(...pivot,4,white)
    label(13,height-17,'原始轨迹',accent)
    label(86,height-17,'扰动轨迹（虚线）','#f2c38b')
    return
  }
  if(current.gravity&&engine.gravity) {
    const center=current.gravity.center, flyby=scene.extension==='gravity-assist'
    const frame=flyby?(planetFrame?1:0):undefined
    const samples=engine.history.slice(-700).concat(current)
    const point=(sample:NonNullable<typeof current.gravity>,index:number,twin=false)=>{
      const body=(twin?sample.comparison!:sample.bodies)[index]
      const origin=frame===undefined?sample.center:sample.bodies[frame]
      return {x:body.x-origin.x,y:body.y-origin.y}
    }
    const visible=flyby&&planetFrame?[1,2]:[0,1,2]
    const extent=Math.max(flyby&&planetFrame&&scene.extension==='gravity-assist'?scene.settings.measurementRadius*1.1:.05,
      ...samples.flatMap(sample=>visible.map(index=>{
        const p=point(sample.gravity!,index);return Math.hypot(p.x,p.y)
      })),current.gravity.comparison?Math.hypot(current.gravity.comparison[2].x-center.x,current.gravity.comparison[2].y-center.y):0)
    const scale=.42*Math.min(width,height)/extent
    const screen=(p:{x:number;y:number}):[number,number]=>[width/2+view.x+p.x*scale,height/2+view.y-p.y*scale]
    const colors=['#f2c38b',accent,'#a8e6cf']
    const names=flyby?['恒星','行星','航天器']:['天体 1','天体 2','天体 3']
    const origin:[number,number]=[width/2+view.x,height/2+view.y]
    axes(origin,screen(point(current.gravity,bodyIndex)))
    if(flyby&&scene.extension==='gravity-assist') {
      ctx.beginPath();ctx.arc(...screen(point(current.gravity,1)),scene.settings.measurementRadius*scale,0,Math.PI*2)
      ctx.setLineDash([5,5]);ctx.strokeStyle='#797982';ctx.stroke();ctx.setLineDash([])
    }
    if(current.gravity.comparison) {
      ctx.setLineDash([4,4])
      if(trails)line(samples.map(sample=>screen(point(sample.gravity!,2,true))),white)
      ctx.setLineDash([])
      dot(...screen(point(current.gravity,2,true)),4,white)
    }
    for(const index of visible) {
      if(trails)line(samples.map(sample=>screen(point(sample.gravity!,index))),colors[index],1.5)
      const [x,y]=screen(point(current.gravity,index))
      dot(x,y,index===0?7:5,colors[index])
      label(x+9,y-11,names[index],colors[index])
    }
    if(!flyby)dot(...origin,3,white)
    label(13,height-17,(flyby?(planetFrame?'行星系':'恒星系'):'质心系')+' · '+(50/scale).toPrecision(2)+' AU / 50 px')
    if(current.gravity.comparison)label(13,17,'虚线 · 扰动后的天体 3')
    return
  }
  if(current.induction&&scene.extension==='induction') {
    const {field,emf,current:amps}=current.induction
    const x=width/2+view.x,y=height/2+view.y,rx=Math.min(width,height)*.28,ry=rx*.53
    const projected=field*Math.cos(scene.settings.angle*Math.PI/180)
    const marker=projected>1e-12?'⊙':projected< -1e-12?'⊗':'·'
    for(let row=-2;row<=2;row++)for(let col=-2;col<=2;col++)
      label(x+col*rx*.68-4,y+row*ry-4,marker,'#a8e6cf')
    const outline=Array.from({length:97},(_,index):[number,number]=>{
      const gap=scene.settings.closed?0:.19,angle=gap+(2*Math.PI-2*gap)*index/96
      return [x+rx*Math.cos(angle),y+ry*Math.sin(angle)]
    })
    line(outline,'#8b8b93',2)
    if(!scene.settings.closed) {
      dot(...outline[0],3,white);dot(...outline.at(-1)!,3,white)
    }
    if(Math.abs(amps)>1e-12) {
      const sign=-Math.sign(amps)
      line([[x-12*sign,y-ry],[x+12*sign,y-ry]],'#f2c38b',3)
      line([[x+5*sign,y-ry-6],[x+12*sign,y-ry],[x+5*sign,y-ry+6]],'#f2c38b',2)
    }
    label(13,17,'⊙ 朝外   ⊗ 朝内','#a8e6cf')
    label(13,height-17,(scene.settings.closed?'闭合回路':'断开回路')+' · ε = '+emf.toPrecision(3)+' V')
    return
  }
  if(scene.extension==='pendulum') {
    const pivotX=width/2+view.x,pivotY=height*.38+view.y,pixels=height*.29/scene.settings.length
    const x=pivotX+current.x*pixels,y=pivotY-current.y*pixels
    axes([pivotX,pivotY],[x,y])
    if(trails)line(engine.history.slice(-480).concat(current).map(sample=>[pivotX+sample.x*pixels,pivotY-sample.y*pixels]),accent+'80')
    ctx.setLineDash([4,6]);line([[pivotX,pivotY],[pivotX,pivotY+height*.36]],grid);ctx.setLineDash([])
    line([[pivotX-45,pivotY],[pivotX+45,pivotY]],'#8b8b93',2)
    for(let i=-4;i<=4;i++)line([[pivotX+i*9,pivotY],[pivotX+i*9+5,pivotY-5]],grid)
    line([[pivotX,pivotY],[x,y]],'#9b9baa',2);dot(pivotX,pivotY,4,white);dot(x,y,11,accent)
    const displayAngle=Math.atan2(Math.sin(current.angle),Math.cos(current.angle))
    ctx.beginPath();ctx.arc(pivotX,pivotY,height*.12,Math.min(Math.PI/2,Math.PI/2-displayAngle),Math.max(Math.PI/2,Math.PI/2-displayAngle))
    ctx.strokeStyle='#f2c38b';ctx.stroke()
    label(13,height-16,'θ = '+(current.angle*180/Math.PI).toFixed(2)+'°')
    return
  }
  if(scene.extension==='rc') {
    const mid=width/2+view.x,left=width*.16+view.x,right=width*.84+view.x,top=height*.27+view.y,bottom=height*.73+view.y,half=(top+bottom)/2
    line([[left,half-8],[left,top],[mid-72,top]],grid,2)
    const resistor:[number,number][]=[[mid-72,top]]
    for(let i=1;i<=9;i++)resistor.push([mid-72+i*5,top+(i%2?7:-7)])
    resistor.push([mid-22,top]);line(resistor,'#f2c38b',2)
    line([[mid-22,top],[mid+8,top]],grid,2)
    line([[mid+8,top],[mid+52,top],[right,top],[right,half-7]],accent,2)
    dot(mid+8,top,3,white);dot(mid+52,top,3,white)
    line([[right-13,half-7],[right+13,half-7]],accent,2)
    line([[right-13,half+7],[right+13,half+7]],accent,2)
    line([[right,half+7],[right,bottom],[left,bottom],[left,half+8]],grid,2)
    line([[left-12,half-8],[left+12,half-8]],white,2)
    line([[left-7,half+8],[left+7,half+8]],white,2)
    label(mid-52,top-25,'R','#f2c38b');label(right+17,half,'C',accent)
    label(left-15,half+33,current.sourceVoltage.toFixed(2)+' V')
    label(13,height-16,engine.rcMode==='charge'?'充电回路':'放电回路')
    return
  }
  if(scene.extension==='hall') {
    const x=width/2+view.x,y=height/2+view.y,w=width*.28,h=Math.min(54,height*.17)
    const {current:amps,field}=scene.settings
    ctx.fillStyle='#233452';ctx.fillRect(x-w,y-h,w*2,h*2)
    ctx.strokeStyle='#7f99be';ctx.strokeRect(x-w,y-h,w*2,h*2)
    const dir=Math.sign(amps)
    if(dir)line([[x-dir*w*.7,y],[x+dir*w*.65,y],[x+dir*w*.42,y-7]],accent,2)
    for(const side of [-1,1]) {
      const edge=y+side*h
      line([[x,edge],[x,edge+side*13]],white)
      dot(x,edge,4,Math.sign(current.voltage)===-side?'#f2c38b':accent)
      label(x+9,edge+side*15,current.voltage===0?'0':Math.sign(current.voltage)===-side?'+':'−')
    }
    label(13,height-16,'Bz = '+field+' T  ·  横向电压 '+current.voltage.toExponential(3)+' V')
    return
  }
  if(scene.extension!=='particle')return
  const samples=engine.history.slice(-650).concat(current)
  const {mass,charge,bz,ex,ey,vx,vy,gap=0,gravity=0}=scene.settings
  const initialSpeed=Math.hypot(vx,vy), frequency=Math.abs(charge*bz/mass), acceleration=Math.abs(charge/mass)*Math.hypot(ex,ey)
  const expected=gap?gap*1.2:frequency&&acceleration===0&&gravity===0?2*initialSpeed/frequency:initialSpeed*engine.rate+.5*(acceleration+gravity)*engine.rate**2
  const extent=Math.max(expected||1,1e-20,...samples.map(sample=>Math.max(Math.abs(sample.x),Math.abs(sample.y))))
  const scale=Math.min(width,height)*.40/extent
  const screen=(x:number,y:number):[number,number]=>[width/2+view.x+x*scale,height/2+view.y-y*scale]
  const spacing=10**Math.round(Math.log10(55/scale))*scale
  if(gap>0) {
    const [start]=screen(0,0),[end]=screen(gap,0)
    ctx.fillStyle='#30466'+'f60';ctx.fillRect(start,0,end-start,height)
    label(start+5,28,'加速区')
  }
  axes(screen(0,0),screen(current.x,current.y),spacing)
  if(trails)line(samples.map(sample=>screen(sample.x,sample.y)),accent,2)
  const [px,py]=screen(current.x,current.y)
  dot(px,py,6,scene.settings.charge<0?'#d5b8f5':'#f2c38b')
  const speed=Math.hypot(current.vx,current.vy)
  if(speed>0)line([[px,py],[px+30*current.vx/speed,py-30*current.vy/speed]],'#a8e6cf',2)
  label(13,height-16,(scene.settings.bz>0?'Bz ⊙':scene.settings.bz<0?'Bz ⊗':'Bz = 0')+'  ·  '+Number((spacing/scale).toPrecision(2))+' m / 格')
}

export function ExtendedCanvas({engine,revision,planetFrame}:{engine:ExtendedSimulation;revision:number;planetFrame:boolean}) {
  const [axisMode,setAxisMode]=useState('world'),[offset,setOffset]=useState<Point>({x:0,y:0})
  const [pan,setPan]=useState<Point>({x:0,y:0})
  const [zoom,setZoom]=useState(1)
  const [trails,setTrails]=useState(true)
  const multi=engine.scene.extension==='double-pendulum'||Boolean(engine.gravity)
  const [bodyIndex,setBodyIndex]=useState(0)
  const drag=useRef<{pointer:number;x:number;y:number;offset:Point;origin:boolean}>(undefined)
  const element=useRef<HTMLCanvasElement>(null),latest=useRef({engine,planetFrame,axisMode,offset,bodyIndex,pan,trails,zoom})
  useCanvasZoom(element,()=>({zoom,pan}),(start,a,n,f)=>{
    const box=element.current!.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2
    const next=zoomScreen(start,start.pan,{x:a.x-x,y:a.y-y},{x:n.x-x,y:n.y-y},f)
    setZoom(next.zoom);setPan(next)
  },()=>{drag.current=undefined})
  function draw() {
    const canvas=element.current,ctx=canvas?.getContext('2d')
    if(!canvas||!ctx||!canvas.clientWidth||!canvas.clientHeight)return
    const width=canvas.clientWidth,height=canvas.clientHeight,pixels=Math.min(devicePixelRatio,2)
    if(canvas.width!==Math.round(width*pixels))canvas.width=Math.round(width*pixels)
    if(canvas.height!==Math.round(height*pixels))canvas.height=Math.round(height*pixels)
    ctx.setTransform(pixels,0,0,pixels,0,0)
    const view=latest.current
    ctx.fillStyle='#101012';ctx.fillRect(0,0,width,height)
    ctx.translate(width/2+view.pan.x,height/2+view.pan.y)
    ctx.scale(view.zoom,view.zoom)
    ctx.translate(-width/2,-height/2)
    render(ctx,width,height,view.engine,view.planetFrame,view.axisMode,{x:view.offset.x/view.zoom,y:view.offset.y/view.zoom},view.bodyIndex,{x:0,y:0},view.trails,view.zoom)
  }
  useLayoutEffect(()=>{latest.current={engine,planetFrame,axisMode,offset,bodyIndex,pan,trails,zoom};draw()},[engine,revision,planetFrame,axisMode,offset,bodyIndex,pan,trails,zoom])
  useLayoutEffect(()=>{
    const observer=new ResizeObserver(draw);observer.observe(element.current!)
    return ()=>observer.disconnect()
  },[])
  const schematic=['rc','induction','hall','thin-lens'].includes(engine.scene.extension)
  const usesAxes=!schematic&&!['pulley','lever','buoyancy'].includes(engine.scene.extension)
  return <>
    <div className="orbit-axis-control observation-controls">
      {usesAxes&&<select aria-label="扩展实验坐标参考" value={axisMode} onChange={event=>setAxisMode(event.target.value)}>
        <option value="world">默认原点</option><option value="manual">拖动坐标原点</option><option value="body">坐标跟随物体</option>
      </select>}
      {multi&&axisMode==='body'&&<select aria-label="跟随目标" value={bodyIndex} onChange={event=>setBodyIndex(+event.target.value)}>
        <option value={0}>{engine.gravity?'天体 1':'第一摆球'}</option>
        <option value={1}>{engine.gravity?'天体 2':'第二摆球'}</option>
        {engine.gravity&&<option value={2}>天体 3</option>}
      </select>}
      <button type="button" className="button compact" aria-label="放大实验画布" onClick={()=>setZoom(z=>clampViewZoom(z*1.3))}>＋</button>
      <button type="button" className="button compact" aria-label="缩小实验画布" onClick={()=>setZoom(z=>clampViewZoom(z/1.3))}>−</button>
      <button type="button" className="button compact" onClick={()=>{setPan({x:0,y:0});setZoom(1)}}>重置画布位置</button>
      {!schematic&&<button type="button" className="button compact" aria-pressed={trails} onClick={()=>setTrails(value=>!value)}>运动轨迹</button>}
    </div>
    <canvas ref={element} className="astronomy-canvas" aria-label="扩展实验画布" onPointerDown={event=>{
      if(drag.current||event.button!==0&&event.button!==1)return
      event.preventDefault()
      const origin=usesAxes&&axisMode==='manual'&&event.button===0&&!event.shiftKey
      drag.current={pointer:event.pointerId,x:event.clientX,y:event.clientY,offset:origin?offset:pan,origin}
      event.currentTarget.setPointerCapture(event.pointerId)
    }} onPointerMove={event=>{
      const d=drag.current
      if(d?.pointer===event.pointerId){
        const setPosition=d.origin?setOffset:setPan
        setPosition({x:d.offset.x+event.clientX-d.x,y:d.offset.y+event.clientY-d.y})
      }
    }} onLostPointerCapture={event=>{if(drag.current?.pointer===event.pointerId)drag.current=undefined}}/>
  </>
}
