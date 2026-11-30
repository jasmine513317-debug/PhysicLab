import { useId,useRef,useState } from 'react'
import { baseView,circuitCamera,shadedColor,type Face,type Vector } from './circuitGeometry'
import './apparatus.css'
import { useCanvasZoom,svgZoomPoint,zoomScreen } from './canvasZoom'
import type {Point} from './model'

export type Apparatus={faces:Face[];lines:{points:Vector[];color:string;width?:number;dash?:string}[];labels:{point:Vector;text:string}[]}
export const apparatus=():Apparatus=>({faces:[],lines:[],labels:[]})

export type ApparatusTarget={id:string;label:string;point:Vector;active?:boolean;activate?:()=>void;start?:()=>void;axis?:'x'|'y'|'z';move?:(meters:number)=>void;range?:{min:number;max:number;value:number}}

export function ApparatusViewport({model,label,targets=[]}:{model:Apparatus;label:string;targets?:ApparatusTarget[]}) {
  const [view,setView]=useState(baseView)
  const [pan,setPan]=useState(false)
  const pointer=useRef<{id:number;x:number;y:number;initial:typeof baseView;target?:string;svgScale:number;moved:boolean}|undefined>(undefined)
  const uid=useId()
  const svg=useRef<SVGSVGElement>(null)
  function zoom(start:typeof baseView,anchor:Point,next:Point,factor:number) {
    const result=zoomScreen(start,{x:400+start.panX,y:215+start.panY},anchor,next,factor)
    setView({...start,zoom:result.zoom,panX:result.x-400,panY:result.y-215})
  }
  useCanvasZoom(svg,()=>view,(start,a,n,f)=>zoom(start,svgZoomPoint(svg.current!,a),svgZoomPoint(svg.current!,n),f),()=>{pointer.current=undefined})
  const center={x:400,y:215}
  const {project}=circuitCamera(view)
  const path=(vertices:Vector[])=>vertices.map(v=>{const p=project(v);return p.x+','+p.y}).join(' ')
  const faces=model.faces.map(f=>({...f,depth:f.vertices.reduce((sum,v)=>sum+project(v).depth,0)/f.vertices.length})).sort((a,b)=>a.depth-b.depth)
  return <div className="apparatus">
    <div className="apparatus-tools" role="group" aria-label="装置三维视角">
      <button type="button" className="button compact" aria-pressed={!pan} onClick={()=>setPan(false)}>旋转</button>
      <button type="button" className="button compact" aria-pressed={pan} onClick={()=>setPan(true)}>平移</button>
      <button type="button" className="button compact" onClick={()=>setView({...view,yaw:0,pitch:0})}>正视</button>
      <button type="button" className="button compact" aria-label="放大装置视角" onClick={()=>zoom(view,center,center,1.3)}>＋</button>
      <button type="button" className="button compact" aria-label="缩小装置视角" onClick={()=>zoom(view,center,center,1/1.3)}>−</button>
      <button type="button" className="button compact" onClick={()=>setView(baseView)}>复位</button>
    </div>
    <svg ref={svg} viewBox="0 0 800 430" role={targets.length?'group':'img'} aria-label={label} onPointerDown={e=>{
      if(e.button!==0||pointer.current)return
      const node=(e.target as Element).closest('[data-apparatus-target]')
      const target=targets.find(t=>t.id===node?.getAttribute('data-apparatus-target'))
      if(target&&!target.move)return
      pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY,initial:view,target:target?.id,svgScale:e.currentTarget.getScreenCTM()?.d||1,moved:false}
      e.currentTarget.setPointerCapture(e.pointerId)
    }} onPointerMove={e=>{
      const drag=pointer.current
      if(!drag||drag.id!==e.pointerId)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(drag.target){
        const target=targets.find(t=>t.id===drag.target)
        if(!target)return
        const transform=circuitCamera(drag.initial).project
        const axis=target.axis??'y',origin=transform([0,0,0])
        const end=transform(axis==='x'?[1,0,0]:axis==='z'?[0,0,1]:[0,1,0])
        const ax=end.x-origin.x,ay=end.y-origin.y
        const length=Math.hypot(ax,ay)
        if(length<1)return
        const along=(dx*ax+dy*ay)/length
        if(!drag.moved){
          if(Math.abs(along)<3)return
          drag.moved=true
          target?.start?.()
        }
        target.move?.(along/(length*drag.svgScale))
        return
      }
      setView(pan?{...drag.initial,panX:drag.initial.panX+dx/drag.svgScale,panY:drag.initial.panY+dy/drag.svgScale}:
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
      {targets.map(t=>{
        const p=project(t.point)
        return <g key={t.id} data-apparatus-target={t.id} data-draggable={Boolean(t.move)} tabIndex={0} role={t.move?'slider':'button'} aria-label={t.label} aria-pressed={t.move?undefined:t.active} data-selected={t.active}
          aria-valuemin={t.range?.min} aria-valuemax={t.range?.max} aria-valuenow={t.range?.value}
          aria-valuetext={t.range&&t.range.value.toFixed(3)} aria-orientation={t.move?(t.axis&&t.axis!=='y'?'horizontal':'vertical'):undefined}
          onClick={t.activate} onKeyDown={e=>{
            if(t.activate&&(e.key==='Enter'||e.key===' ')){e.preventDefault();t.activate()}
            if(t.move&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
              e.preventDefault();t.start?.();t.move(e.key==='ArrowUp'||e.key==='ArrowRight'?.04:-.04)
            }
          }}>
          <circle cx={p.x} cy={p.y} r={t.move?19:16} fill="transparent"/>
          <circle cx={p.x} cy={p.y} r={t.move?7:6} fill={t.active?'#ffd08d':'#172637'} stroke="#b9d9f4" strokeWidth="2"/>
        </g>
      })}
    </svg>
  </div>
}
