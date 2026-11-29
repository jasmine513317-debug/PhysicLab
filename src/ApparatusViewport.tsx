import { useId,useRef,useState } from 'react'
import { baseView,circuitCamera,shadedColor,type Face,type Vector } from './circuitGeometry'
import './apparatus.css'

export type Apparatus={faces:Face[];lines:{points:Vector[];color:string;width?:number;dash?:string}[];labels:{point:Vector;text:string}[]}
export const apparatus=():Apparatus=>({faces:[],lines:[],labels:[]})

export function ApparatusViewport({model,label}:{model:Apparatus;label:string}) {
  const [view,setView]=useState(baseView)
  const [pan,setPan]=useState(false)
  const pointer=useRef<{id:number;x:number;y:number;initial:typeof baseView}|undefined>(undefined)
  const uid=useId()
  const {project}=circuitCamera(view)
  const path=(vertices:Vector[])=>vertices.map(v=>{const p=project(v);return p.x+','+p.y}).join(' ')
  const faces=model.faces.map(f=>({...f,depth:f.vertices.reduce((sum,v)=>sum+project(v).depth,0)/f.vertices.length})).sort((a,b)=>a.depth-b.depth)
  return <div className="apparatus">
    <div className="apparatus-tools" role="group" aria-label="装置三维视角">
      <button type="button" className="button compact" aria-pressed={!pan} onClick={()=>setPan(false)}>旋转</button>
      <button type="button" className="button compact" aria-pressed={pan} onClick={()=>setPan(true)}>平移</button>
      <button type="button" className="button compact" onClick={()=>setView({...view,yaw:0,pitch:0})}>正视</button>
      <button type="button" className="button compact" aria-label="放大装置视角" onClick={()=>setView({...view,zoom:Math.min(view.zoom*1.2,2.5)})}>＋</button>
      <button type="button" className="button compact" aria-label="缩小装置视角" onClick={()=>setView({...view,zoom:Math.max(view.zoom/1.2,.45)})}>−</button>
      <button type="button" className="button compact" onClick={()=>setView(baseView)}>复位</button>
    </div>
    <svg viewBox="0 0 800 430" role="img" aria-label={label} onPointerDown={e=>{
      if(e.button!==0||pointer.current)return
      pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY,initial:view}
      e.currentTarget.setPointerCapture(e.pointerId)
    }} onPointerMove={e=>{
      const drag=pointer.current
      if(!drag||drag.id!==e.pointerId)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      setView(pan?{...drag.initial,panX:drag.initial.panX+dx*800/e.currentTarget.clientWidth,panY:drag.initial.panY+dy*800/e.currentTarget.clientWidth}:
        {...drag.initial,yaw:drag.initial.yaw+dx*.6,pitch:Math.max(-80,Math.min(80,drag.initial.pitch-dy*.55))})
    }} onLostPointerCapture={()=>{pointer.current=undefined}}>
      <defs><radialGradient id={uid}><stop stopColor="#21364a"/><stop offset="1" stopColor="#0b131e"/></radialGradient></defs>
      <rect width="800" height="430" fill={'url(#'+uid+')'}/>
      <g fill="none" stroke="#30475a">
        {[-10,-8,-6,-4,-2,0,2,4,6,8,10].map(x=><polyline key={x} points={path([[x,-4.2,-4],[x,-4.2,4]])}/>)}
        {[-4,-3,-2,-1,0,1,2,3,4].map(z=><polyline key={z} points={path([[-10,-4.2,z],[10,-4.2,z]])}/>)}
      </g>
      {faces.map((face,i)=><polygon key={i} points={path(face.vertices)} fill={shadedColor(face.color,face.vertices)}/>)}
      {model.lines.map((line,i)=><polyline key={i} points={path(line.points)} stroke={line.color} strokeWidth={line.width??2} strokeDasharray={line.dash} strokeLinecap="round" strokeLinejoin="round" fill="none"/>)}
      {model.labels.map(({point,text},i)=>{
        const p=project(point)
        return <text key={i} x={p.x} y={p.y} textAnchor="middle">{text}</text>
      })}
    </svg>
  </div>
}
