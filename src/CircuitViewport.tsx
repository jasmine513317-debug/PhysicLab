import { useRef,useState,type PointerEvent } from 'react'
import { baseView,circuitCamera,partMesh,partPoint,shadedColor,terminalPoint,type Vector } from './circuitGeometry'
import { circuitLabels,pin,type Circuit,type CircuitPart } from './schoolBuilders'
import { useCanvasZoom,svgZoomPoint,zoomScreen } from './canvasZoom'

type Drag={id:number;x:number;y:number;mode:'orbit'|'pan'|'part';view:typeof baseView;part?:CircuitPart}
type Props={model:Circuit;selected:string;first:string;select:(id:string)=>void;connect:(id:string)=>void;move:(id:string,position:Vector)=>void;lampOn:(id:string)=>boolean}
export function CircuitViewport({model,selected,first,select,connect,move,lampOn}:Props) {
  const [view,setView]=useState(baseView)
  const [mode,setMode]=useState<'orbit'|'pan'>('orbit')
  const [preview,setPreview]=useState<{id:string;position:Vector}>()
  const drag=useRef<Drag|undefined>(undefined)
  const svg=useRef<SVGSVGElement>(null)
  function zoom(start:typeof baseView,anchor:{x:number;y:number},next:{x:number;y:number},factor:number) {
    const result=zoomScreen(start,{x:400+start.panX,y:215+start.panY},anchor,next,factor)
    setView({...start,zoom:result.zoom,panX:result.x-400,panY:result.y-215})
  }
  useCanvasZoom(svg,()=>view,(start,a,n,f)=>zoom(start,svgZoomPoint(svg.current!,a),svgZoomPoint(svg.current!,n),f),()=>{drag.current=undefined;setPreview(undefined)})
  const center={x:400,y:215}
  const {project}=circuitCamera(view)
  const parts=model.parts.map(part=>preview?.id===part.id?{...part,x:preview.position[0],y:preview.position[1],z:preview.position[2]}:part)
  const terminals=parts.flatMap((part,index)=>([0,1] as const).map(end=>({
    id:pin(part.id,end),label:'元件 '+(index+1)+' '+(end===0?'A':'B'),point:terminalPoint(part,end),
  })))
  const pins=new Map(terminals.map(t=>[t.id,t.point]))
  const projected=(points:Vector[])=>points.map(p=>{const {x,y}=project(p);return x+','+y}).join(' ')
  const faces=parts.flatMap(part=>partMesh(part.kind,part.closed,lampOn(part.id)).map((f,index)=>{
    const vertices=f.vertices.map(v=>partPoint(part,v))
    return {id:part.id,key:part.id+'-'+index,points:projected(vertices),color:shadedColor(f.color,vertices),
      depth:vertices.reduce((sum,v)=>sum+project(v).depth,0)/vertices.length}
  })).sort((a,b)=>a.depth-b.depth)
  function position(e:PointerEvent<SVGSVGElement>) {
    const matrix=e.currentTarget.getScreenCTM()
    return matrix?new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()):{x:e.clientX,y:e.clientY}
  }
  function nextPosition(active:Drag,x:number,y:number):Vector {
    const part=active.part!
    const delta=circuitCamera(active.view).drag(x-active.x,y-active.y)
    return [part.x,part.y,part.z].map((value,i)=>{
      const limit=i===2?4:8
      return Math.round(Math.max(-limit,Math.min(limit,value+delta[i]))*100)/100
    }) as Vector
  }
  return <>
    <div className="builder-tools circuit-tools" role="group" aria-label="三维视角">
      <button className="button compact" aria-pressed={mode==='orbit'} onClick={()=>setMode('orbit')}>旋转</button>
      <button className="button compact" aria-pressed={mode==='pan'} onClick={()=>setMode('pan')}>平移</button>
      <button className="button compact" aria-label="放大视角" onClick={()=>zoom(view,center,center,1.3)}>＋</button>
      <button className="button compact" aria-label="缩小视角" onClick={()=>zoom(view,center,center,1/1.3)}>−</button>
      <button className="button compact" onClick={()=>setView(baseView)}>复位</button>
    </div>
    <svg ref={svg} className="builder-diagram builder-circuit" viewBox="0 0 800 430" role="group" aria-label="三维电路和可接线端子"
      onPointerDown={e=>{
        if(e.button!==0||drag.current||!(e.target instanceof Element)||e.target.closest('[role=button]'))return
        const id=e.target.closest('[data-part]')?.getAttribute('data-part')
        const part=parts.find(p=>p.id===id)
        const {x,y}=position(e)
        drag.current={id:e.pointerId,x,y,mode:part?'part':mode,view,part}
        if(part)select(part.id)
        e.currentTarget.setPointerCapture(e.pointerId)
      }} onPointerMove={e=>{
        const d=drag.current
        if(!d||d.id!==e.pointerId)return
        const {x,y}=position(e)
        if(d.part)setPreview({id:d.part.id,position:nextPosition(d,x,y)})
        else if(d.mode==='pan')setView({...d.view,panX:d.view.panX+x-d.x,panY:d.view.panY+y-d.y})
        else setView({...d.view,yaw:d.view.yaw+(x-d.x)*.4,pitch:Math.max(-80,Math.min(80,d.view.pitch-(y-d.y)*.4))})
      }} onPointerUp={e=>{
        const d=drag.current
        if(!d||d.id!==e.pointerId)return
        const {x,y}=position(e)
        if(d.part&&Math.hypot(x-d.x,y-d.y)>2)move(d.part.id,nextPosition(d,x,y))
        drag.current=undefined;setPreview(undefined)
      }} onLostPointerCapture={()=>{drag.current=undefined;setPreview(undefined)}}>
      <g fill="none" stroke="#283e52" pointerEvents="none">
        {[-8,-6,-4,-2,0,2,4,6,8].map(n=><polyline key={n} points={projected([[n,-5,-6],[n,-5,6]])}/>)}
        {[-6,-4,-2,0,2,4,6].map(n=><polyline key={n} points={projected([[-8,-5,n],[8,-5,n]])}/>)}
      </g>
      <g fill="none" pointerEvents="none">
        {model.wires.map(([a,b],i)=>{
          const p=pins.get(a)!,q=pins.get(b)!
          const line=projected([p,[p[0],p[1]-.33,p[2]],[q[0],q[1]-.33,q[2]],q])
          return <g key={i}><polyline points={line} stroke="#101927" strokeWidth="6" strokeLinejoin="round"/><polyline points={line} stroke="#81c5e9" strokeWidth="2.8" strokeLinejoin="round"/></g>
        })}
        {parts.flatMap(p=>([0,1] as const).map(end=><polyline key={pin(p.id,end)}
          points={projected([terminalPoint(p,end),partPoint(p,[end===0?-.44:.44,0,0])])} stroke="#99aabd" strokeWidth="2.6"/>))}
      </g>
      {faces.map(f=><polygon key={f.key} data-part={f.id} points={f.points} fill={f.color} stroke={f.color} strokeWidth=".55"/>)}
      {parts.map((p,i)=>{
        const {x,y}=project(partPoint(p,[0,.9,0]))
        return <g key={p.id} pointerEvents="none">
          <text x={x} y={y-6} textAnchor="middle" style={{fill:p.id===selected?'#ffdb9f':undefined}}>{i+1} · {circuitLabels[p.kind]}</text>
        </g>
      })}
      {[...terminals].sort((a,b)=>project(a.point).depth-project(b.point).depth).map(t=>{
        const {x,y}=project(t.point)
        return <g key={t.id} role="button" tabIndex={0} aria-pressed={first===t.id} aria-label={'接线 '+t.label}
          onClick={()=>connect(t.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();connect(t.id)}}}>
          <circle cx={x} cy={y} r="13" fill="transparent"/><circle cx={x} cy={y} r="5.2" fill={first===t.id?'#ffd18b':'#86c9ff'} stroke="#101b29"/>
        </g>
      })}
      {!parts.length&&<text x="400" y="165" textAnchor="middle">添加元件，或载入串联示例</text>}
    </svg>
    <p className="builder-canvas-hint">拖动空白区{mode==='orbit'?'旋转':'平移'}视角，拖动元件摆放，点两个端子接线。</p>
  </>
}
