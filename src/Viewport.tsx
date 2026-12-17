import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { Check, ChevronsUpDown, Crosshair, Eraser, Grid2X2, LocateFixed, Magnet, Minus, MousePointer2, MoveUpRight, PenLine, Plus, Spline, Trash2, Waves, Zap } from 'lucide-react'
import { displayPoint, polarPosition, rotate, screenPoint, worldPoint, zoomAt } from './coordinates'
import { coordinateGridStep } from './coordinateOverlay'
import { body, type BodyConfig, type Camera, type Coordinates, type Experiment, type Point, type Spring } from './model'
import { defaultDisplay, drawScene, extraVectors, forceLabels, forceScale, velocityScale, type Display, type EraseView, type ExtraVector, type Overlay, type ReplayView } from './render'
import { springGeometry } from './springs'
import type { Sample } from './analysis'
import type { Physics } from './physics'
import { containsPoint } from './freeform'
import { INK_COLORS } from './ink'
import { eraseBodies, type EraserMode, type EraseResult } from './eraser'
import { INK_WIDTHS, MAX_CUSTOM_INKS, type EraserSize, type InkPrefs } from './inkPrefs'
import { findSurfaceSnap, type SurfaceSnap } from './surfaceSnap'
import { findObjectSnap } from './objectSnap'
import { resizeBody, resizeCursor, resizeHandleAt } from './resizeBody'
import { pointerBearing, rotationGuide, turnBetween } from './rotationHandle'
import type { PhysicalInput } from './interventions'
import { drawnBody, drawnShapes, snapTrackEnds, type DrawnShape } from './drawnShapes'
import { connectionAssembly,connectionGroupName,connectionName,connectionTools,makeConnection,setConnectionChainPose,setConnectionPose,type ConnectionTool } from './springs'

const displayLabels = {velocity:'速度矢量',acceleration:'加速度矢量',forces:'力矢量',trails:'运动轨迹',reference:'理论轨迹'} as const
const widthLabels = ['细','中','粗'] as const
export type Tool = 'select'|'draw'|'eraser'|'spring'
const tools = [
  ['select','选择',MousePointer2],['draw','绘制',PenLine],['eraser','橡皮',Eraser],['spring','连接工具箱',Waves],
] as const
type ToolsProps = {
  locked?:boolean; tool:Tool; setTool:(t:Tool)=>void; display:Display; toggle:(key:'forces'|'trails')=>void
  ink:InkPrefs; setInk:(patch:Partial<InkPrefs>)=>void
  addPrimitive:(kind:Primitive)=>void
  drawShape:DrawnShape; setDrawShape:(shape:DrawnShape)=>void
  setVectorEdit:(mode:string)=>void
  connectionTool:ConnectionTool;setConnectionTool:(kind:ConnectionTool)=>void
  connectionAngle?:number;setConnectionAngle:(degrees:number|undefined)=>void
}
export type Primitive='circle'|'rectangle'|'floor'|'ramp'
export function Tools({tool,setTool,display,toggle,locked=false,ink,setInk,addPrimitive,drawShape,setDrawShape,setVectorEdit,connectionTool,setConnectionTool,connectionAngle,setConnectionAngle}:ToolsProps) {
  const [paletteOpen,setPaletteOpen]=useState(false)
  const [eraserOpen,setEraserOpen]=useState(false)
  const [connectionAngleText,setConnectionAngleText]=useState(connectionAngle===undefined?'':String(connectionAngle))
  useEffect(()=>setConnectionAngleText(connectionAngle===undefined?'':String(connectionAngle)),[connectionAngle])
  useEffect(()=>{
    if(tool!=='draw')setPaletteOpen(false)
    if(tool!=='eraser')setEraserOpen(false)
  },[tool])
  function choose(key:Tool) {
    if(key==='draw'&&tool==='draw') {setPaletteOpen(open=>!open);return}
    if(key==='eraser'&&tool==='eraser') {setEraserOpen(open=>!open);return}
    setTool(key)
  }
  function addCustomInk(color:string) {
    const value=color.toLowerCase()
    setInk({color:value,customInks:[...new Set([...ink.customInks.filter(item=>item!==value),value])].slice(-MAX_CUSTOM_INKS)})
  }
  const custom=ink.customInks.filter(color=>!INK_COLORS.some(base=>base.value.toLowerCase()===color.toLowerCase()))
  const currentCustom=custom.find(color=>color.toLowerCase()===ink.color.toLowerCase())
  return <aside className="tools" aria-label="场景工具">
    <div className="tool-strip">
      {tools.map(([key,label,Icon])=><button key={key} className={tool===key?'tool active':'tool'} aria-pressed={tool===key} aria-expanded={key==='draw'&&tool==='draw'?paletteOpen:key==='eraser'&&tool==='eraser'?eraserOpen:undefined}
        title={key==='select'?'选择 · 拖物体移动，拖空白平移，右键查看操作':key==='draw'?'绘制 · 选择图形后拖动放置':key==='eraser'?'橡皮 · 右侧可调方式和大小':'连接工具箱 · 放置连接件'} disabled={locked} onClick={()=>choose(key)}><Icon size={17}/><span>{label}</span></button>)}
    </div>
    <div className="tool-rule"/>
    <div className="tool-strip tool-display">
      <button className={display.forces?'tool toggled':'tool'} aria-pressed={display.forces} disabled={locked} onClick={()=>toggle('forces')}><Zap size={17}/><span>矢量</span></button>
      <button className={display.trails?'tool toggled':'tool'} aria-pressed={display.trails} onClick={()=>toggle('trails')}><Spline size={17}/><span>轨迹</span></button>
    </div>
    <div className="tool-context">
      {tool==='select'&&<select aria-label="添加几何体或表面" value="" disabled={locked} onChange={e=>{
        if(e.target.value)addPrimitive(e.target.value as Primitive)
      }}><option value="">添加物体</option><option value="circle">圆形刚体</option><option value="rectangle">矩形刚体</option>
        <option value="floor">线段地面</option><option value="ramp">线段斜面</option></select>}
      {tool==='select'&&<select aria-label="拖动矢量" value={display.editVelocity?'velocity':display.editForce?'force':''} disabled={locked} onChange={e=>{
        setVectorEdit(e.target.value)
      }}><option value="">拖动矢量</option><option value="velocity">速度</option><option value="force">持续外力</option></select>}
      {tool==='draw'&&<>
        <select aria-label="图形" value={drawShape} disabled={locked} onChange={e=>setDrawShape(e.target.value as DrawnShape)}>
          {drawnShapes.map(([kind,label])=><option key={kind} value={kind}>{label}</option>)}
        </select>
        <div className="context-group" role="group" aria-label="快捷颜色">
          <span className="context-label">颜色</span>
          {INK_COLORS.map(color=><button key={color.value} type="button" className={'context-swatch'+(ink.color.toLowerCase()===color.value?' chosen':'')}
            style={{background:color.value}} aria-label={'快捷颜色 '+color.label} aria-pressed={ink.color.toLowerCase()===color.value}
            title={color.label} disabled={locked} onClick={()=>setInk({color:color.value})}/>)}
          {currentCustom&&<button type="button" className="context-swatch chosen" style={{background:currentCustom}}
            aria-label="当前自定义颜色" aria-pressed="true" title="当前自定义颜色" disabled={locked} onClick={()=>setInk({color:currentCustom})}/>}
          <button type="button" className="context-more" aria-expanded={paletteOpen} disabled={locked} onClick={()=>setPaletteOpen(open=>!open)}>更多</button>
        </div>
        <span className="context-sep"/>
        <div className="context-group" role="group" aria-label="画笔粗细">
          <span className="context-label">粗细</span>
          {INK_WIDTHS.map((width,index)=><button key={width} type="button" className={'context-chip'+(ink.width===width?' chosen':'')}
            aria-label={'画笔粗细 '+widthLabels[index]} aria-pressed={ink.width===width} title={widthLabels[index]+' · '+width+' px'}
            disabled={locked} onClick={()=>setInk({width})}><i className={'width-bar w'+(index+1)}/>{widthLabels[index]}</button>)}
        </div>
      </>}
      {tool==='eraser'&&<>
        <div className="context-group" role="group" aria-label="橡皮方式">
          <span className="context-label">方式</span>
          <button type="button" className={'context-chip'+(ink.eraserMode==='stroke'?' chosen':'')} aria-pressed={ink.eraserMode==='stroke'}
            disabled={locked} onClick={()=>setInk({eraserMode:'stroke'})}>按笔画</button>
          <button type="button" className={'context-chip'+(ink.eraserMode==='drag'?' chosen':'')} aria-pressed={ink.eraserMode==='drag'}
            disabled={locked} onClick={()=>setInk({eraserMode:'drag'})}>按拖动</button>
        </div>
        <span className="context-sep"/>
        <div className="context-group" role="group" aria-label="橡皮大小">
          <span className="context-label">大小</span>
          {(['small','medium','large'] as const).map((size,index)=><button key={size} type="button" className={'context-chip'+(ink.eraserSize===size?' chosen':'')}
            aria-label={'橡皮大小 '+['小','中','大'][index]} aria-pressed={ink.eraserSize===size} disabled={locked} onClick={()=>setInk({eraserSize:size})}>{['小','中','大'][index]}</button>)}
        </div>
        <span className="context-sep"/>
        <button type="button" className={'context-toggle'+(ink.eraserReturn?' chosen':'')} aria-pressed={ink.eraserReturn}
          disabled={locked} onClick={()=>setInk({eraserReturn:!ink.eraserReturn})}><Check size={12}/>擦完回绘制</button>
      </>}
      {tool==='select'&&<span className="context-hint">{locked?'回放中不可编辑':'单击变换 · 双击属性'}</span>}
      {tool==='spring'&&<>
        <select aria-label="连接件" value={connectionTool} disabled={locked} onChange={e=>setConnectionTool(e.target.value as ConnectionTool)}>
          {connectionTools.map(([kind,label])=><option key={kind} value={kind}>{kind==='rod'?'刚性杆（轻杆）':label}</option>)}
        </select>
        {(connectionTool==='rope'||connectionTool==='massRope')&&<label className="context-angle">绳角
          <input aria-label="新建绳子的角度" type="number" min={-360} max={360} step="any" placeholder="自动" value={connectionAngleText}
            disabled={locked} onChange={e=>setConnectionAngleText(e.target.value)} onBlur={()=>{
              if(connectionAngleText.trim()===''){setConnectionAngle(undefined);return}
              const degrees=Number(connectionAngleText)
              if(Number.isFinite(degrees)&&degrees>=-360&&degrees<=360)setConnectionAngle(degrees)
              else setConnectionAngleText(connectionAngle===undefined?'':String(connectionAngle))
            }} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/><span>°</span>
        </label>}
        <span className="context-hint">先点物体或空白固定点，再点目标物体；也可点空白留出活动端</span>
      </>}
    </div>
    {paletteOpen&&tool==='draw'&&<div className="ink-palette" role="group" aria-label="画笔颜色">
      <span className="palette-title">画笔颜色 · 自定义色会自动收藏</span>
      <div className="ink-swatches">
        {INK_COLORS.map(color=><button key={color.value} type="button" className={'ink-swatch'+(ink.color.toLowerCase()===color.value?' chosen':'')}
          style={{background:color.value}} aria-label={'画笔颜色 '+color.label} aria-pressed={ink.color.toLowerCase()===color.value} title={color.label}
          onClick={()=>setInk({color:color.value})}/>)}
        {custom.map((color,index)=><button key={color} type="button" className={'ink-swatch'+(ink.color.toLowerCase()===color.toLowerCase()?' chosen':'')}
          style={{background:color}} aria-label={'自定义画笔颜色 '+(index+1)} aria-pressed={ink.color.toLowerCase()===color.toLowerCase()}
          title={'自定义颜色 '+(index+1)} onClick={()=>setInk({color})}/>)}
        <label className="ink-swatch custom" title="自定义颜色">
          <Plus size={11}/>
          <input type="color" aria-label="自定义画笔颜色" value={/^#[0-9a-fA-F]{6}$/.test(ink.color)?ink.color:'#ff5a5a'}
            onChange={e=>addCustomInk(e.target.value)}/>
        </label>
      </div>
    </div>}
    {eraserOpen&&tool==='eraser'&&<div className="eraser-menu">
      <span className="palette-title">橡皮设置</span>
      <div className="eraser-mode-row" role="group" aria-label="橡皮模式">
        <button type="button" className={ink.eraserMode==='stroke'?'chosen':''} aria-pressed={ink.eraserMode==='stroke'} onClick={()=>setInk({eraserMode:'stroke'})}>按笔画擦除</button>
        <button type="button" className={ink.eraserMode==='drag'?'chosen':''} aria-pressed={ink.eraserMode==='drag'} onClick={()=>setInk({eraserMode:'drag'})}>按拖动擦除</button>
      </div>
      <span className="context-label">橡皮大小</span>
      <div className="context-segmented" role="group" aria-label="橡皮大小设置">
        {(['small','medium','large'] as const).map((size,index)=><button key={size} type="button" className={'context-chip'+(ink.eraserSize===size?' chosen':'')}
          aria-pressed={ink.eraserSize===size} onClick={()=>setInk({eraserSize:size})}>{['小','中','大'][index]}</button>)}
      </div>
      <button type="button" className={'eraser-return'+(ink.eraserReturn?' chosen':'')} aria-pressed={ink.eraserReturn}
        onClick={()=>setInk({eraserReturn:!ink.eraserReturn})}><Check size={12}/>擦完回到绘制</button>
    </div>}
  </aside>
}

type ResizeHandle = NonNullable<ReturnType<typeof resizeHandleAt>>
type Drag = {pointer:number;from:Point;pixel:Point;now:Point;camera:Camera;type:Tool|'pan'|'resize'|'rotate'|'erase'|'origin'|'force';positions:Map<string,Point>;moved?:boolean;body?:BodyConfig;target?:Target;connectionTarget?:Target;snap?:SurfaceSnap;handle?:ResizeHandle;rotation?:{angle:number;bearing:number};erase?:EraseResult;force?:{id:string;value:Point;scale:number}}
type Target = {id:string;name:string;at:Point;body?:BodyConfig;joint?:Spring}
type TargetMenu = {target:Target;pixel:Point;confirmConnection?:boolean}
const interaction: Record<Tool,string> = {
  select:'拖物体移动 · 拖空白平移 · 右键操作',
  draw:'按住鼠标左键绘制 · 触屏/触控笔直接画',
  eraser:'按住鼠标左键擦除 · 右侧可调方式和大小',
  spring:'点击物体上的连接点',
}
const eraserRadii:Record<EraserSize,Record<EraserMode,number>>={
  small:{stroke:0.09,drag:0.16},
  medium:{stroke:0.13,drag:0.22},
  large:{stroke:0.19,drag:0.30},
}
const eraserRadius=(mode:EraserMode,size:EraserSize)=>eraserRadii[size][mode]

function local(point:Point,position:Point,angle:number) {
  return rotate({x:point.x-position.x,y:point.y-position.y},-angle)
}

interface ViewportProps {
  startDrop:()=>void
  scene:Experiment
  active:boolean
  camera:Camera
  setCamera:(value:Camera)=>void
  physics:Physics
  resetCamera:()=>void
  tool:Tool
  setTool:(tool:Tool)=>void
  selected:string
  running:boolean
  pause:()=>void
  display:Display
  setDisplay:(display:Display)=>void
  trailSince:number
  baseline?:Sample[]
  replay?:ReplayView
  select:(id:string)=>void
  change:(changes:Partial<Experiment>,freePlacement?:boolean)=>boolean
  remove:(id:string)=>void
  report:(message:string)=>void
  ink:InkPrefs
  drawShape:DrawnShape
  connectionTool:ConnectionTool
  connectionAngle?:number
  applyInput:(id:string,input:PhysicalInput)=>void
  applyVelocity:(id:string,value:Point)=>void
  anglePreview?:{id:string;from:number;to:number;start:number}
  openProperties?:(id:string)=>void
}
export function Viewport(props:ViewportProps) {
  const {scene,camera,setCamera,physics,tool,selected,display,setDisplay,change,select,remove,report}=props
  const canvas=useRef<HTMLCanvasElement>(null)
  const latest=useRef(props)
  latest.current=props
  const drag=useRef<Drag|null>(null)
  const pointerKnown=useRef(false)
  const touches=useRef(new Map<number,Point>())
  const pinch=useRef<{distance:number;center:Point;camera:Camera}|undefined>(undefined)
  const space=useRef(false)
  const hold=useRef<ReturnType<typeof setTimeout>|null>(null)
  const eraserPath=useRef<Point[]>([])
  const menuRef=useRef<HTMLDivElement>(null)
  const [targetMenu,setTargetMenu]=useState<TargetMenu|null>(null)
  const [snapLabel,setSnapLabel]=useState<string>()
  const [ropeAngle,setRopeAngle]=useState<number>()
  const [ropeConnectCandidate,setRopeConnectCandidate]=useState<{bodyId:string;endpointId:string}|undefined>()
  const [editingId,setEditingId]=useState('')
  const editing=tool==='select' && selected===editingId && !props.running && !props.replay ? editingId : ''
  const [cursor,setCursor]=useState('')
  const lastTap=useRef<{id:string;pixel:Point;time:number;single?:()=>void;timer?:ReturnType<typeof setTimeout>}|null>(null)
  const [position,setPosition]=useState<Point>({x:0,y:0})
  const [multiSelect,setMultiSelect]=useState(false)
  const [selection,setSelection]=useState<ReadonlySet<string>>(()=>new Set())
  const [anchor,setAnchor]=useState<{id:string; local:Point; world:Point;body?:BodyConfig}|null>(null)
  const [inkPreview,setInkPreview]=useState<BodyConfig>()
  const [forcePreview,setForcePreview]=useState<Point>()
  const [erasePreview,setErasePreview]=useState<EraseResult>()
  const isReplay=Boolean(props.replay)
  const [displayMenu,setDisplayMenu]=useState(false)
  useEffect(()=>{
    if(!displayMenu)return
    function outside(event:PointerEvent) {
      if(event.target instanceof Element&&!event.target.closest('.view-menu,[aria-label="显示选项"]'))setDisplayMenu(false)
    }
    function close(event:KeyboardEvent) {
      if(event.key==='Escape') {
        setDisplayMenu(false)
        document.querySelector<HTMLElement>('[aria-label="显示选项"]')?.focus()
        event.preventDefault()
      }
    }
    document.addEventListener('pointerdown',outside)
    document.addEventListener('keydown',close)
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',close)}
  },[displayMenu])
  const [originEditing,setOriginEditing]=useState(false)
  const [originPreview,setOriginPreview]=useState<Coordinates>()
  const [originTarget,setOriginTarget]=useState('')
  const originBody=originTarget&&physics.bodies.get(originTarget)
  const liveOrigin=originBody?{...originBody.getPosition()}:scene.coordinates.origin
  const observedVelocity=originBody?originBody.getLinearVelocity():undefined
  const stageState=useRef({anchor,position,targetMenu,editing,erasePreview,originPreview,originTarget,inkPreview,forcePreview,selection})
  stageState.current={anchor,position,targetMenu,editing,erasePreview,originPreview,originTarget,inkPreview,forcePreview,selection}
  useEffect(()=>{
    if(!editing)setEditingId('')
    setCursor('')
  },[editing])
  useEffect(()=>{
    cancelDrag()
    setAnchor(null);setTargetMenu(null);setErasePreview(undefined);setOriginEditing(false);setOriginPreview(undefined)
    return clearTap
  },[tool,physics,isReplay,props.connectionTool])
  useEffect(()=>setRopeConnectCandidate(undefined),[tool,isReplay])
  useEffect(()=>{
    if(props.running) {clearTap();cancelDrag();setEditingId('')}
  },[props.running])
  useEffect(()=>{
    function flushPlacement(e:PointerEvent) {
      const tap=lastTap.current
      if(!tap?.single)return
      const rect=canvas.current!.getBoundingClientRect()
      if(e.target===canvas.current && e.button===0 && Math.hypot(e.clientX-rect.left-tap.pixel.x,e.clientY-rect.top-tap.pixel.y)<12)return
      clearTap()
      flushSync(tap.single)
    }
    window.addEventListener('pointerdown',flushPlacement,true)
    return ()=>window.removeEventListener('pointerdown',flushPlacement,true)
  },[])
  useEffect(()=>{
    if(!targetMenu)return
    const dismiss=(e:PointerEvent)=>{
      if(!menuRef.current?.contains(e.target as Node))setTargetMenu(null)
    }
    window.addEventListener('pointerdown',dismiss)
    return ()=>window.removeEventListener('pointerdown',dismiss)
  },[targetMenu])
  useEffect(()=>{
    if(!props.active)return
    const el=canvas.current!
    const ctx=el.getContext('2d')
    if (!ctx) {latest.current.report('当前浏览器无法使用画布渲染。');return}
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame=0, failed=false, lastDraw=0, previousTime=-1
    let previousProps:ViewportProps|undefined, previousStage:typeof stageState.current|undefined, previousDrag:Drag|null=null
    let previousAngleProgress=1
    function draw(now:number) {
      const current=latest.current
      const {camera,scene,physics,display,selected,trailSince,baseline,replay}=current
      const view={width:el.clientWidth,height:el.clientHeight}
      const dpr=Math.min(2,window.devicePixelRatio||1)
      const w=Math.round(view.width*dpr),h=Math.round(view.height*dpr)
      const resized=el.width!==w||el.height!==h
      const d=drag.current
      const stage=stageState.current
      const time=replay?replay.index:physics.time
      // Idle views only repaint on changes. Busy scenes keep physics at 60 Hz and paint at up to 30 Hz.
      const highlight=stage.targetMenu?.target.id
      const anglePreview=current.anglePreview
      const progress=anglePreview?Math.min(1,Math.max(0,(now-anglePreview.start)/260)):1
      const animate=Boolean(highlight&&!reducedMotion.matches)||progress<1
      const dirty=resized||animate||progress!==previousAngleProgress||current!==previousProps||stage!==previousStage||d!==previousDrag||time!==previousTime
      if(!dirty||(scene.bodies.length>=40&&current.running&&!resized&&now-lastDraw<32)) {
        frame=requestAnimationFrame(draw)
        return
      }
      if(resized) {el.width=w;el.height=h}
      previousProps=current;previousStage=stage;previousDrag=d;previousTime=time;lastDraw=now
      previousAngleProgress=progress
      const {anchor,position,erasePreview}=stageState.current
      let overlay:Overlay|undefined
      if(anchor) overlay={points:[anchor.world,position],color:'#e8b779',dash:[5,4]}
      const move=d?.type==='select'&&d.moved?draggedPositions(d,d.now):undefined
      const centerHints=centerHintsAt(position,move,d)
      const turning=anglePreview&&progress<1&&!reducedMotion.matches
        ?scene.bodies.find(b=>b.id===anglePreview.id&&b.angle===anglePreview.to):undefined
      const edit=d?.body&&d.moved?transformBody(d,d.now):turning&&anglePreview
        ?{body:{...turning,angle:anglePreview.from+(anglePreview.to-anglePreview.from)*(1-(1-progress)**3)}}:undefined
      const eraserView:EraseView|undefined=current.tool==='eraser'&&!current.replay?{
        segments:erasePreview?.segments??[],cursor:position,radius:eraserRadius(current.ink.eraserMode,current.ink.eraserSize),
      }:undefined
      try {
        ctx!.setTransform(dpr,0,0,dpr,0,0)
        const tracked=stage.originTarget&&!replay?physics.bodies.get(stage.originTarget):undefined
        const coordinates=originPreview??(tracked?{...scene.coordinates,origin:tracked.getPosition()}:scene.coordinates)
        drawScene(ctx!,view,camera,{...scene,coordinates},display,{physics:replay?undefined:physics,selected,selection:replay?undefined:stage.selection,overlay,trailSince,baseline,replay,move,snap:d?.snap,editing:stage.editing,edit,rotating:Boolean(d?.type==='rotate'&&d.moved||turning),highlight,dash:animate?-(now*.034)%14:0,hidden:erasePreview?.hidden,erase:eraserView,inkPreview:stage.inkPreview,forcePreview:stage.forcePreview,centerHints})
      } catch {
        if(!failed) latest.current.report('无法绘制当前场景。请重置视图或重新加载实验。')
        failed=true
        return
      }
      frame=requestAnimationFrame(draw)
    }
    frame=requestAnimationFrame(draw)
    function wheel(e:WheelEvent) {
      e.preventDefault()
      const r=el.getBoundingClientRect()
      const {camera,setCamera}=latest.current
      setCamera(zoomAt(camera,r,{x:e.clientX-r.left,y:e.clientY-r.top},Math.exp(-Math.max(-150,Math.min(150,e.deltaY))*0.002)))
    }
    const down=(e:KeyboardEvent)=>{
      if(e.target instanceof HTMLElement && e.target.closest('input, textarea, select, button, [contenteditable]')) return
      if(e.code==='Space') {space.current=true;e.preventDefault()}
      if(e.key==='Escape') {cancelDrag();clearTap();setEditingId('');setAnchor(null);setTargetMenu(null);setOriginEditing(false);setOriginPreview(undefined)}
      if(e.key==='Alt'&&drag.current?.moved&&drag.current.body) {
        e.preventDefault()
        updateSnap(drag.current.now,true)
      }
    }
    const up=(e:KeyboardEvent)=>{
      if(e.code==='Space')space.current=false
      if(e.key==='Alt'&&drag.current?.moved&&drag.current.body)updateSnap(drag.current.now,e.altKey)
    }
    const blur=()=>{space.current=false;cancelDrag()}
    el.addEventListener('wheel',wheel,{passive:false})
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur)
    return ()=>{
      cancelHold();cancelAnimationFrame(frame);el.removeEventListener('wheel',wheel)
      window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur)
    }
  },[props.active])
  function points(e:ReactMouseEvent<HTMLCanvasElement>) {
    const rect=e.currentTarget.getBoundingClientRect(), pixel={x:e.clientX-rect.left,y:e.clientY-rect.top}
    return {pixel,world:worldPoint(pixel,camera,rect)}
  }
  function centerHintsAt(pointer:Point,move:Map<string,Point>|undefined,d:Drag|null) {
    const hints=new Set<string>()
    if(!pointerKnown.current)return hints
    const tolerance=15/camera.scale
    const pose=(body:BodyConfig)=>{
      const live=physics.bodies.get(body.id)
      return {position:move?.get(body.id)??live?.getPosition()??body.position,angle:live?.getAngle()??body.angle}
    }
    const anchors=scene.joints.map(joint=>{
      const a=scene.bodies.find(body=>body.id===joint.a),b=scene.bodies.find(body=>body.id===joint.b)
      if(!a||!b)return undefined
      const pa=pose(a),pb=pose(b),oa=rotate(joint.anchorA,pa.angle),ob=rotate(joint.anchorB,pb.angle)
      return {joint,a:{x:pa.position.x+oa.x,y:pa.position.y+oa.y},b:{x:pb.position.x+ob.x,y:pb.position.y+ob.y}}
    }).filter((item):item is NonNullable<typeof item>=>Boolean(item))
    for(const body of scene.bodies) {
      const current=pose(body)
      if(containsPoint({...body,...current},pointer,tolerance))hints.add(body.id)
    }
    for(const {joint,a,b} of anchors) {
      if(pointSegmentDistance(pointer,a,b)<=tolerance) {hints.add(joint.a);hints.add(joint.b)}
    }
    if(d?.type==='select'&&d.moved&&d.body) {
      const moving=scene.bodies.find(body=>body.id===d.body!.id)
      const position=move?.get(d.body.id)
      if(moving&&position) {
        const radius=geometryRadius(moving),at=position
        for(const other of scene.bodies) {
          if(other.id===moving.id)continue
          const otherPose=pose(other)
          if(Math.hypot(at.x-otherPose.position.x,at.y-otherPose.position.y)<=radius+geometryRadius(other)+tolerance) {
            hints.add(moving.id);hints.add(other.id)
          }
        }
        for(const {joint,a,b} of anchors)if(pointSegmentDistance(at,a,b)<=radius+tolerance) {
          hints.add(moving.id);hints.add(joint.a);hints.add(joint.b)
        }
      }
    }
    return hints
  }
  function cancelHold() {
    if(hold.current!==null)clearTimeout(hold.current)
    hold.current=null
  }
  function cancelDrag() {
    const active=drag.current
    drag.current=null
    setSnapLabel(undefined)
    setRopeAngle(undefined)
    cancelHold()
    if(active?.type==='draw') {
      setInkPreview(undefined)
    }
    if(active?.type==='erase') {
      eraserPath.current=[]
      setErasePreview(undefined)
    }
    if(active?.type==='origin')setOriginPreview(undefined)
    if(active?.type==='force')setForcePreview(undefined)
  }
  function clearTap() {
    if(lastTap.current?.timer!==undefined)clearTimeout(lastTap.current.timer)
    lastTap.current=null
  }
  function editBody(id:string) {
    if(latest.current.running)latest.current.pause()
    latest.current.setTool('select')
    select(id)
    setTargetMenu(null)
    if(latest.current.openProperties)latest.current.openProperties(id)
    else setEditingId(id)
  }
  function beginTransform(id:string) {
    if(latest.current.running)latest.current.pause()
    latest.current.setTool('select')
    select(id)
    setEditingId(id)
    setTargetMenu(null)
    canvas.current?.focus()
  }
  function tapBody(id:string,pixel:Point,single?:()=>void) {
    const previous=lastTap.current
    const now=performance.now()
    if(previous?.id===id && now-previous.time<400 && Math.hypot(pixel.x-previous.pixel.x,pixel.y-previous.pixel.y)<12) {
      clearTap()
      editBody(id)
      return
    }
    clearTap()
    // Defer a placement on an existing body until we know whether this is a double tap.
    const timer=single?setTimeout(()=>{lastTap.current=null;single()},400):undefined
    lastTap.current={id,pixel,time:now,timer,single}
  }
  function tapConnection(target:Target,pixel:Point) {
    const previous=lastTap.current,now=performance.now()
    if(previous?.id===target.id&&now-previous.time<400&&Math.hypot(pixel.x-previous.pixel.x,pixel.y-previous.pixel.y)<12) {
      clearTap()
      select(target.id)
      setTargetMenu({target,pixel,confirmConnection:true})
      return
    }
    clearTap()
    lastTap.current={id:target.id,pixel,time:now}
  }
  function editingBody() {
    const b=editing && scene.bodies.find(body=>body.id===editing)
    if(!b)return
    const live=physics.bodies.get(b.id)
    return live?{...b,position:{...live.getPosition()},angle:live.getAngle()}:b
  }
  function hitsRotation(body:BodyConfig,point:Point,tolerance:number) {
    const {handle}=rotationGuide(body,camera.scale)
    return Math.hypot(point.x-handle.x,point.y-handle.y)*camera.scale<=tolerance
  }
  function snapAt(d:Drag, point:Point, bypass:boolean) {
    const {scene,camera}=latest.current
    if(bypass||!d.body)return
    const liveBodies=scene.bodies.map(body=>{
      const live=latest.current.physics.bodies.get(body.id)
      return live?{...body,position:live.getPosition(),angle:live.getAngle()}:body
    })
    const edit=transformBody(d,point)
    if(edit) {
      return findSurfaceSnap(edit.body,edit.body.position,scene.bodies,camera.scale,{overlapOnly:true,keepAngle:true,previousPosition:d.body.position})??
        (scene.environment.objectSnapping===false?undefined:findObjectSnap(edit.body,edit.body.position,liveBodies,camera.scale))
    }
    if(d.type!=='select')return
    const start=d.positions.get(d.body.id)
    if(start) {
      const position=translatedPosition(d,point,start)
      return findSurfaceSnap(d.body,position,scene.bodies,camera.scale,{previousPosition:start,overlapOnly:scene.kind!=='custom'})??
        (scene.environment.objectSnapping===false?undefined:findObjectSnap(d.body,position,liveBodies,camera.scale))
    }
  }
  function updateSnap(point:Point,bypass:boolean) {
    const d=drag.current
    if(!d?.body||!d.moved)return
    const snap=snapAt(d,point,bypass)
    drag.current={...d,snap}
    setSnapLabel(snap?snap.kind==='object'?'与 '+snap.surfaceName+' 贴合':snap.surfaceName+(snap.side==='above'?'上表面':'下表面'):undefined)
  }
  function updateRopeAngle(d:Drag,point:Point) {
    if(!['select','rotate'].includes(d.type)||!d.moved||(!d.positions.size&&!d.body)) {setRopeAngle(undefined);return}
    const moved=d.type==='select'?draggedPositions(d,point):new Map<string,Point>()
    const edited=d.type==='rotate'?transformBody(d,point)?.body:undefined
    const ids=new Set([...d.positions.keys(),...(d.body?[d.body.id]:[])])
    const bodies=scene.bodies.map(body=>{
      const live=physics.bodies.get(body.id)
      const position=moved.get(body.id)??live?.getPosition()??body.position
      const angle=live?.getAngle()??body.angle
      return edited?.id===body.id?edited:{...body,position:{x:position.x,y:position.y},angle}
    })
    const ropes=scene.joints.filter(joint=>joint.connection==='rope'&&(ids.has(joint.a)||ids.has(joint.b)))
    const joint=ropes[0]
    if(!joint){setRopeAngle(undefined);return}
    const a=bodies.find(body=>body.id===joint.a),b=bodies.find(body=>body.id===joint.b)
    if(!a||!b)return
    const {direction}=springGeometry(a,b,joint)
    setRopeAngle(Math.atan2(direction.x,-direction.y)*180/Math.PI)
  }
  function findRopeConnectCandidate(d:Drag,point:Point) {
    if(d.type!=='select'||!d.moved||!d.body||d.body.name==='轻小端点')return
    const movingConfig=scene.bodies.find(body=>body.id===d.body!.id)
    if(!movingConfig)return
    const position=draggedPositions(d,point).get(movingConfig.id)
    if(!position)return
    const moving={...movingConfig,position,angle:d.body.angle}
    for(const endpoint of scene.bodies.filter(body=>body.name==='轻小端点')) {
      const links=scene.joints.filter(joint=>joint.connection==='rope'&&(joint.a===endpoint.id||joint.b===endpoint.id))
      if(links.length!==1)continue
      const otherId=links[0].a===endpoint.id?links[0].b:links[0].a
      const other=scene.bodies.find(body=>body.id===otherId)
      if(!other||(moving.type==='static'&&other.type==='static'))continue
      const live=physics.bodies.get(endpoint.id)
      const at=live?.getPosition()??endpoint.position
      if(containsPoint(moving,at,.18))return {bodyId:moving.id,endpointId:endpoint.id}
    }
  }
  function connectRopeEndpoint(candidate:NonNullable<typeof ropeConnectCandidate>) {
    const endpoint=scene.bodies.find(body=>body.id===candidate.endpointId)
    const moving=scene.bodies.find(body=>body.id===candidate.bodyId)
    if(!endpoint||!moving)return
    const endpointLinks=scene.joints.filter(joint=>joint.a===endpoint.id||joint.b===endpoint.id)
    if(endpointLinks.length!==1||endpointLinks[0].connection!=='rope')return
    const links=endpointLinks
    const link=links[0],live=physics.bodies.get(endpoint.id)
    const at=live?.getPosition()??endpoint.position
    const anchorPoint=local(at,moving.position,moving.angle)
    const joints=scene.joints.map(joint=>joint.id!==link.id?joint:joint.a===endpoint.id
      ?{...joint,a:moving.id,anchorA:anchorPoint}:{...joint,b:moving.id,anchorB:anchorPoint})
    if(change({bodies:scene.bodies.filter(body=>body.id!==endpoint.id),joints},true)) {
      setRopeConnectCandidate(undefined)
      select(link.group??link.id)
    }
  }
  function disconnectConnection(id:string) {
    const connections=scene.joints.filter(joint=>joint.id===id||joint.group===id)
    if(!connections.length)return
    const remaining=scene.joints.filter(joint=>!connections.includes(joint))
    const removed=new Set(connectionAssembly(scene,id)?.nodes.map(node=>node.id)??[])
    const endpoints=new Set(connections.flatMap(joint=>[joint.a,joint.b]))
    for(const endpointId of endpoints) {
      const endpoint=scene.bodies.find(body=>body.id===endpointId)
      if(endpoint&&['轻小端点','固定端点'].includes(endpoint.name)&&!remaining.some(joint=>joint.a===endpointId||joint.b===endpointId))removed.add(endpointId)
    }
    if(change({bodies:scene.bodies.filter(body=>!removed.has(body.id)),joints:remaining},true)) {
      select('')
    }
  }
  function targetById(id:string):Target|undefined {
    const config=scene.bodies.find(b=>b.id===id)
    if(config) {
      const at=physics.bodies.get(id)?.getPosition()??config.position
      return {id,name:config.name,at,body:config}
    }
    const index=scene.joints.findIndex(j=>j.id===id||j.group===id)
    const jointConfig=scene.joints[index]
    const joint=jointConfig&&physics.springJoints.get(jointConfig.id)
    if(index===-1||!joint)return
    const a=joint.getAnchorA(),b=joint.getAnchorB()
    return {id,name:(jointConfig.group===id?connectionGroupName(jointConfig):connectionName(jointConfig))+' '+(index+1),at:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},joint:jointConfig}
  }
  function hitTarget(world:Point,bodiesOnly=false):Target|undefined {
    for(let i=scene.bodies.length-1;i>=0;i--) {
      const body=scene.bodies[i]
      const live=physics.bodies.get(body.id)
      const at=live?.getPosition()??body.position
      if(containsPoint({...body,position:at,angle:live?.getAngle()??body.angle},world,4/camera.scale)) {
        if(!bodiesOnly) {
          const groups=scene.joints.filter(j=>j.group&&(j.a===body.id||j.b===body.id))
          if(groups.length>1&&groups.every(j=>j.group===groups[0].group))return targetById(groups[0].group!)
        }
        return {id:body.id,name:body.name,at,body}
      }
    }
    if(bodiesOnly)return
    for(const j of scene.joints) {
      const joint=physics.springJoints.get(j.id)!
      const a=joint.getAnchorA(),b=joint.getAnchorB(),dx=b.x-a.x,dy=b.y-a.y
      const lengthSquared=dx*dx+dy*dy
      const t=lengthSquared?Math.max(0,Math.min(1,((world.x-a.x)*dx+(world.y-a.y)*dy)/lengthSquared)):0
      if(Math.hypot(world.x-a.x-t*dx,world.y-a.y-t*dy)<9/camera.scale)return targetById(j.group??j.id)
    }
  }
  function hitConnectionPoint(world:Point):Target|undefined {
    let closest=11/camera.scale,best:Target|undefined
    for(const config of scene.joints) {
      const joint=physics.springJoints.get(config.id)
      if(!joint)continue
      const [a,b]=[joint.getAnchorA(),joint.getAnchorB()]
      for(const at of [a,b]) {
        const distance=Math.hypot(world.x-at.x,world.y-at.y)
        if(distance<closest) {
          const target=targetById(config.group??config.id)
          if(target){closest=distance;best=target}
        }
      }
    }
    return best
  }
  function showTarget(target:Target,pixel:Point) {
    select(target.id)
    setDisplayMenu(false)
    setTargetMenu({target,pixel})
  }
  function onContext(e:ReactMouseEvent<HTMLCanvasElement>) {
    if(isReplay)return
    if(tool==='draw') {e.preventDefault();return}
    if(tool!=='select')return
    e.preventDefault()
    const {pixel,world}=points(e)
    const target=hitTarget(world)
    if(target)showTarget(target,pixel)
    else {select('');setTargetMenu(null)}
  }
  function attachSpring(hit:BodyConfig,world:Point) {
    if(!anchor) {setAnchor({id:hit.id,world,local:local(world,hit.position,hit.angle)});return}
    if(anchor.id===hit.id)return
    commitConnection(hit,world)
  }
  function commitConnection(hit:BodyConfig,world:Point,created?:BodyConfig) {
    if(!anchor)return
    const connection=makeConnection(props.connectionTool,anchor,{id:hit.id,world,local:local(world,hit.position,hit.angle)})
    if(!connection){report('两个连接点相隔至少 0.1 m。');return}
    const {nodes,joints}=connection
    let bodies=[...scene.bodies,...(anchor.body?[anchor.body]:[]),...(created?[created]:[]),...nodes]
    if(props.connectionAngle!==undefined&&joints[0].connection==='rope') {
      const radians=props.connectionAngle*Math.PI/180
      const angle=Math.atan2(Math.sin(radians),-Math.cos(radians))
      const assembly=joints[0].group?setConnectionChainPose(bodies,joints,connection.joints.reduce((sum,joint)=>sum+joint.restLength,0),angle):undefined
      if(assembly)bodies=assembly
      else {
        const a=bodies.find(item=>item.id===joints[0].a),b=bodies.find(item=>item.id===joints[0].b)
        if(a&&b) {
          const moved=setConnectionPose(a,b,joints[0],joints[0].restLength,angle)
          if(moved)bodies=bodies.map(item=>item.id===moved.id?moved:item)
        }
      }
    }
    if(change({bodies,joints:[...scene.joints,...joints]},true)) {setAnchor(null);select(joints[0].group??joints[0].id)}
  }
  function onDown(e:ReactPointerEvent<HTMLCanvasElement>) {
    if(e.pointerType==='touch') {
      const {pixel}=points(e)
      touches.current.set(e.pointerId,pixel)
      if(touches.current.size>=2) {
        cancelDrag();clearTap()
        const [a,b]=touches.current.values()
        pinch.current={distance:Math.max(5,Math.hypot(a.x-b.x,a.y-b.y)),center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},camera}
        e.currentTarget.setPointerCapture(e.pointerId)
        e.preventDefault()
        return
      }
    }
    if(drag.current)return
    const drawPointer=tool==='draw'&&!isReplay&&e.button===0
    const erasePointer=tool==='eraser'&&!isReplay&&e.button===0
    if(!drawPointer&&!erasePointer&&e.button!==0&&e.button!==1)return
    e.preventDefault()
    e.currentTarget.focus()
    const {pixel,world}=points(e)
    pointerKnown.current=true
    setRopeConnectCandidate(undefined)
    const forcedPan=e.button===1||e.shiftKey||space.current||isReplay
    const type=forcedPan?'pan':originEditing?'origin':drawPointer?'draw':erasePointer?'erase':tool
    const forceBody=type==='select'&&(display.editForce||display.editVelocity)&&physics.samples.has(selected)?physics.bodies.get(selected):undefined
    if(forceBody) {
      const at=forceBody.getPosition()
      const value=display.editVelocity?{...forceBody.getLinearVelocity()}:physics.externalForceAt(selected)??{x:0,y:0}
      const scale=display.editVelocity?velocityScale(display):forceScale(display)
      if(Math.hypot(world.x-at.x-value.x*scale,world.y-at.y-value.y*scale)*camera.scale<(e.pointerType==='touch'?22:12)) {
        clearTap()
        drag.current={pointer:e.pointerId,from:world,now:world,pixel,camera,type:'force',positions:new Map(),force:{id:selected,value,scale}}
        setForcePreview(value)
        e.currentTarget.setPointerCapture(e.pointerId)
        return
      }
    }
    const edited=type==='select'?editingBody():undefined
    if(edited&&hitsRotation(edited,world,e.pointerType==='touch'?16:11)) {
      clearTap()
      drag.current={pointer:e.pointerId,from:world,now:world,pixel,camera,type:'rotate',positions:new Map(),body:edited,
        rotation:{angle:edited.angle,bearing:pointerBearing(edited.position,world)}}
      setCursor('grabbing')
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    const handle=edited&&resizeHandleAt(edited,world,(e.pointerType==='touch'?13:7)/camera.scale)
    if(edited&&handle) {
      clearTap()
      drag.current={pointer:e.pointerId,from:world,now:world,pixel,camera,type:'resize',positions:new Map(),body:edited,handle}
      setCursor(resizeCursor(handle,edited.angle))
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    if(props.running&&type!=='select'&&type!=='pan'&&type!=='origin') {report('请先暂停模拟，再编辑场景。');return}
    if(type==='origin') {
      drag.current={pointer:e.pointerId,from:world,now:world,pixel,camera,type:'origin',positions:new Map()}
      setCursor('crosshair')
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    if(type==='draw') {
      drag.current={pointer:e.pointerId,from:world,now:world,pixel,camera,type:'draw',positions:new Map()}
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    if(type==='erase') {
      eraserPath.current=[world]
      drag.current={pointer:e.pointerId,from:world,now:world,pixel,camera,type:'erase',positions:new Map()}
      const preview=eraseBodies(scene.bodies,eraserPath.current,eraserRadius(props.ink.eraserMode,props.ink.eraserSize),props.ink.eraserMode)
      setErasePreview(preview.changed?preview:undefined)
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    if(type==='spring') {
      const hit=hitTarget(world,true)?.body
      if(hit)attachSpring(hit,world)
      else if(anchor) {
        const fixed=scene.bodies.find(b=>b.id===anchor.id)?.type==='static'
        const end=body(fixed?'轻小端点':'固定端点',{kind:'circle',radius:fixed ? .08 : .04},world.x,world.y,{
          type:'static',mass:fixed?0:.05,color:'amber',...(fixed?{role:'marker' as const}:{}),
        })
        commitConnection(end,world,end)
      } else if(props.connectionTool==='rope'||props.connectionTool==='massRope') {
        const fixed=body('固定端点',{kind:'circle',radius:.04},world.x,world.y,{type:'static',mass:.05,color:'amber'})
        setAnchor({id:fixed.id,world,local:{x:0,y:0},body:fixed})
      }
      return
    }
    const insideEdited=edited&&containsPoint(edited,world)
    const target=type==='select'?(insideEdited?targetById(edited!.id):hitTarget(world)):undefined
    const connectionTarget=type==='select'?hitConnectionPoint(world):undefined
    const selectionTarget=target??connectionTarget
    if(type==='select'&&target?.body&&(e.shiftKey||multiSelect)) {
      if(e.pointerType==='touch')e.currentTarget.setPointerCapture(e.pointerId)
      const next=new Set(selection)
      if(selected&&!next.size&&selected!==target.id&&physics.bodies.has(selected))next.add(selected)
      if(next.has(target.id))next.delete(target.id)
      else next.add(target.id)
      setSelection(next)
      select(next.has(target.id)?target.id:next.values().next().value??'')
      return
    }
    if(type==='select'&&!selection.has(selectionTarget?.id??''))setSelection(new Set())
    if(type==='select')select(selectionTarget?.id??'')
    const positions=new Map<string,Point>()
    if(selectionTarget) {
      const ids=selectionTarget.joint?(connectionAssembly(scene,selectionTarget.id)?.ids??[selectionTarget.joint.a,selectionTarget.joint.b]):selection.has(selectionTarget.id)?[...selection]:[selectionTarget.id]
      for(const id of ids) {
        const at=physics.bodies.get(id)?.getPosition()
        if(at)positions.set(id,{x:at.x,y:at.y})
      }
    }
    drag.current={pointer:e.pointerId,from:world,now:world,pixel,camera,
      type:type==='select'&&!selectionTarget?'pan':type,positions,
      body:target?.body?{...target.body,angle:physics.bodies.get(target.id)?.getAngle()??target.body.angle}:undefined,target:selectionTarget,connectionTarget}
    e.currentTarget.setPointerCapture(e.pointerId)
    if(target&&e.pointerType==='touch') hold.current=setTimeout(()=>{
      drag.current=null
      hold.current=null
      if(target.body)beginTransform(target.id)
      else showTarget(target,pixel)
    },500)
  }
  function onMove(e:ReactPointerEvent<HTMLCanvasElement>) {
    if(e.pointerType==='touch'&&touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId,points(e).pixel)
      const gesture=pinch.current
      if(gesture&&touches.current.size>=2) {
        const [a,b]=touches.current.values()
        const rect=e.currentTarget.getBoundingClientRect()
        const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2}
        const ratio=Math.hypot(a.x-b.x,a.y-b.y)/gesture.distance
        const zoomed=zoomAt(gesture.camera,rect,gesture.center,ratio)
        setCamera({...zoomed,x:zoomed.x-(center.x-gesture.center.x)/zoomed.scale,y:zoomed.y+(center.y-gesture.center.y)/zoomed.scale})
        return
      }
    }
    const {pixel,world}=points(e)
    pointerKnown.current=true
    setPosition(world)
    const d=drag.current
    if(!d && editing) {
      const body=editingBody()
      const handle=body&&resizeHandleAt(body,world,7/camera.scale)
      setCursor(body&&hitsRotation(body,world,11)?'grab':handle&&body?resizeCursor(handle,body.angle):'')
    }
    if(!d||d.pointer!==e.pointerId)return
    d.now=world
    if(d.force) {
      setForcePreview(dragForce(d.force,d.from,world))
      return
    }
    if(d.type==='origin') {
      if(Math.hypot(pixel.x-d.pixel.x,pixel.y-d.pixel.y)>5)d.moved=true
      if(d.moved)setOriginPreview({...latest.current.scene.coordinates,origin:{
        x:latest.current.scene.coordinates.origin.x+(world.x-d.from.x),
        y:latest.current.scene.coordinates.origin.y+(world.y-d.from.y),
      }})
      return
    }
    if(d.type==='draw') {
      const ends=(!e.altKey&&['curve','segment','arc','quarter-arc','semicircle'].includes(props.drawShape))
        ?snapTrackEnds(d.from,world,scene.bodies,12/camera.scale):[d.from,world] as const
      setInkPreview(drawnBody(props.drawShape,...ends,props.ink.color,'draft'))
      return
    }
    if(d.type==='erase') {
      const last=eraserPath.current.at(-1)
      if(!last||Math.hypot(world.x-last.x,world.y-last.y)>=1.5/d.camera.scale) {
        eraserPath.current.push(world)
        const preview=eraseBodies(scene.bodies,eraserPath.current,eraserRadius(props.ink.eraserMode,props.ink.eraserSize),props.ink.eraserMode)
        setErasePreview(preview.changed?preview:undefined)
      }
      return
    }
    if(Math.hypot(pixel.x-d.pixel.x,pixel.y-d.pixel.y)>5&&!d.moved) {
      d.moved=true
      clearTap()
      if(d.type==='select'&&props.running)props.pause()
    }
    if(d.rotation&&d.body&&d.moved)d.rotation=rotationAt(d.body,d.rotation,world,d.camera.scale)
    if(d.type==='pan'&&d.moved) setCamera({...d.camera,x:d.camera.x-(pixel.x-d.pixel.x)/d.camera.scale,y:d.camera.y+(pixel.y-d.pixel.y)/d.camera.scale})
    if(d.type==='select'||d.type==='resize'||d.type==='rotate')updateSnap(world,e.altKey)
    updateRopeAngle(d,world)
    setRopeConnectCandidate(findRopeConnectCandidate(d,world))
  }
  function add(config:BodyConfig,freePlacement=false) {
    if(!change({bodies:[...scene.bodies,config]},freePlacement))return false
    select(config.id)
    return true
  }
  function onUp(e:ReactPointerEvent<HTMLCanvasElement>) {
    touches.current.delete(e.pointerId)
    if(pinch.current) {
      if(touches.current.size<2)pinch.current=undefined
      return
    }
    const d=drag.current
    if(!d||d.pointer!==e.pointerId)return
    const {pixel,world:b}=points(e)
    if(d.force) {
      const vector=dragForce(d.force,d.from,b)
      cancelDrag()
      if(Math.hypot(pixel.x-d.pixel.x,pixel.y-d.pixel.y)>2) {
        if(display.editVelocity)props.applyVelocity(d.force.id,vector)
        else props.applyInput(d.force.id,{kind:'continuous',vector})
      }
      return
    }
    if(d.type==='origin') {
      const base=latest.current.scene.coordinates
      const coordinates={...base,origin:{x:base.origin.x+b.x-d.from.x,y:base.origin.y+b.y-d.from.y}}
      cancelDrag()
      if(Math.hypot(pixel.x-d.pixel.x,pixel.y-d.pixel.y)>5) {
        change({coordinates:{...coordinates,origin:{
          x:Math.round(coordinates.origin.x*1e9)/1e9,
          y:Math.round(coordinates.origin.y*1e9)/1e9,
        }}})
      }
      setOriginEditing(false)
      return
    }
    if(d.type==='draw') {
      cancelDrag()
      if(Math.hypot(pixel.x-d.pixel.x,pixel.y-d.pixel.y)<4)return
      const ends=(!e.altKey&&['curve','segment','arc','quarter-arc','semicircle'].includes(props.drawShape))
        ?snapTrackEnds(d.from,b,scene.bodies,12/camera.scale):[d.from,b] as const
      const result=drawnBody(props.drawShape,...ends,props.ink.color,crypto.randomUUID())
      if(result)add({...result,strokeWidth:props.ink.width},true)
      else report('图形太小，请在画布上拖出更大的范围。')
      return
    }
    if(d.type==='erase') {
      const path=[...eraserPath.current]
      const mode=props.ink.eraserMode
      const result=eraseBodies(scene.bodies,path,eraserRadius(mode,props.ink.eraserSize),mode)
      cancelDrag()
      if(result.changed) {
        const joints=scene.joints.filter(j=>!result.removed.has(j.a)&&!result.removed.has(j.b))
        if(change({bodies:result.bodies,joints},true)) {
          if(result.removed.has(selected))select('')
          if(props.ink.eraserReturn)props.setTool('draw')
        }
      }
      return
    }
    cancelDrag()
    if(d.type==='pan') {
      if(Math.hypot(pixel.x-d.pixel.x,pixel.y-d.pixel.y)>5) {
        setCamera({...d.camera,x:d.camera.x-(pixel.x-d.pixel.x)/d.camera.scale,y:d.camera.y+(pixel.y-d.pixel.y)/d.camera.scale})
      }
      return
    }
    const moved=Math.hypot(pixel.x-d.pixel.x,pixel.y-d.pixel.y)>5
    if(d.type==='resize'||d.type==='rotate') {
      if(!moved)return
      const edit=transformBody(d,b)
      if(!edit)return
      const snap=snapAt(d,b,e.altKey)
      const body={...edit.body,position:snap?.position??edit.body.position}
      const bodies=scene.bodies.map(original=>original.id===body.id?body:original)
      const affected=new Map(d.positions)
      affected.set(body.id,body.position)
      const scaleAnchor=edit.scaleAnchor
      if(scaleAnchor) {
        const joints=scene.joints.map(j=>{
          if(j.a===body.id)return {...j,anchorA:scaleAnchor(j.anchorA)}
          if(j.b===body.id)return {...j,anchorB:scaleAnchor(j.anchorB)}
          return j
        })
        change({bodies, joints:updateRopeLengths(bodies,joints,affected)},e.altKey)
      } else change({bodies,joints:updateRopeLengths(bodies,scene.joints,affected)},e.altKey)
      setCursor('')
    } else if(d.type==='select') {
      if(moved) {
        const positions=draggedPositions(d,b)
        const snap=snapAt(d,b,e.altKey)
        const bodies=scene.bodies.map(body=>{
          if(snap?.bodyId===body.id)return {...body,position:snap.position,angle:snap.angle}
          const position=positions.get(body.id)
          return position?{...body,position,angle:d.body?.id===body.id?d.body.angle:body.angle}:body
        })
        change({bodies,joints:updateRopeLengths(bodies,scene.joints,d.positions)},e.altKey)
      } else if(d.connectionTarget?.joint)tapConnection(d.connectionTarget,pixel)
      else if(d.body) {
        tapBody(d.body.id,pixel)
        if(!props.running)setEditingId(d.body.id)
      } else if(d.target?.joint)tapBody(d.target.id,pixel)
      else clearTap()
    }
  }
  function doZoom(factor:number) {
    const el=canvas.current!
    const view={width:el.clientWidth,height:el.clientHeight}
    setCamera(zoomAt(camera,view,{x:view.width/2,y:view.height/2},factor))
  }
  const coordinates=originPreview??{...scene.coordinates,origin:isReplay?scene.coordinates.origin:liveOrigin}
  const displayPosition=displayPoint(position,coordinates.origin)
  const cursorPolar=polarPosition(position,coordinates.origin)
  const coordinateReadout=coordinates.mode==='none'?'无坐标系':coordinates.mode==='polar'
    ?<>θ {cursorPolar.theta===undefined?'—':(cursorPolar.theta*180/Math.PI).toFixed(1)+'°'} &nbsp; r {cursorPolar.r.toFixed(2)} m</>
    :<>X {displayPosition.x.toFixed(2)} &nbsp; Y {displayPosition.y.toFixed(2)} m</>
  return <section className="viewport stage-bezel" aria-label="模拟视图">
    <canvas ref={canvas} tabIndex={0} aria-label="物理场景" data-tool={isReplay?'pan':originEditing?'origin':tool}
      style={tool==='draw'?{cursor:'crosshair'}:tool==='eraser'?{cursor:'none'}:originEditing||editing&&cursor?{cursor:originEditing?'crosshair':cursor}:undefined}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={()=>{pointerKnown.current=false}} onPointerCancel={e=>{
        touches.current.delete(e.pointerId);pinch.current=undefined;cancelDrag()
      }}
      onLostPointerCapture={e=>{
        touches.current.delete(e.pointerId)
        if(touches.current.size<2)pinch.current=undefined
        if(drag.current?.pointer===e.pointerId)cancelDrag()
      }}
      onContextMenu={onContext} onKeyDown={e=>{
        if(e.key==='Enter'&&tool==='select'&&!isReplay&&targetById(selected)?.body) {
          e.preventDefault()
          editBody(selected)
          return
        }
        if((e.key!=='ContextMenu'&&!(e.shiftKey&&e.key==='F10'))||tool!=='select'||isReplay)return
        const target=targetById(selected)
        if(!target)return
        e.preventDefault()
        showTarget(target,screenPoint(target.at,camera,{width:e.currentTarget.clientWidth,height:e.currentTarget.clientHeight}))
        requestAnimationFrame(()=>menuRef.current?.querySelector('button')?.focus())
      }}/>
    {targetMenu&&<div ref={menuRef} className="target-menu" role="group" aria-label="目标操作"
      style={{left:'clamp(8px, '+(targetMenu.pixel.x+12)+'px, calc(100% - '+(targetMenu.confirmConnection?190:123)+'px))',top:'clamp(48px, '+(targetMenu.pixel.y+12)+'px, calc(100% - 48px))'}}
      onKeyDown={e=>{if(e.key==='Escape'){setTargetMenu(null);canvas.current?.focus()}}}>
      {targetMenu.confirmConnection?<>
        <span className="target-confirm-text">取消这段连接？</span>
        <button type="button" aria-label="取消连接" onClick={()=>{disconnectConnection(targetMenu.target.id);setTargetMenu(null);canvas.current?.focus()}}><Trash2 size={16}/> 取消连接</button>
        <button type="button" aria-label="保留连接" onClick={()=>{setTargetMenu(null);canvas.current?.focus()}}><Check size={16}/> 保留连接</button>
      </>:<>
        {!targetMenu.target.body&&<button type="button" aria-label={'删除 '+targetMenu.target.name} onClick={()=>{
          remove(targetMenu.target.id)
          setTargetMenu(null)
          canvas.current?.focus()
        }}><Trash2 size={16}/> 删除目标</button>}
        {targetMenu.target.body&&<button type="button" aria-label="变换物体" onClick={()=>beginTransform(targetMenu.target.id)}><MoveUpRight size={16}/> 变换物体</button>}
      </>}
    </div>}
    <div className="view-heading"><div className="view-heading-left">
      <span className="view-tag"><Crosshair size={13}/> {isReplay?'历史回放':'模拟视图'}</span>
      <label className="coordinate-picker"><span>坐标系</span><select aria-label="坐标系" disabled={isReplay} value={scene.coordinates.mode} onChange={e=>{
        change({coordinates:{...scene.coordinates,mode:e.target.value as Coordinates['mode']}})
        setOriginEditing(false);setOriginPreview(undefined);setDisplayMenu(false)
      }}>
        <option value="cartesian">直角坐标</option><option value="polar">极坐标</option><option value="none">无坐标系</option>
      </select></label>
      {scene.coordinates.mode!=='none'&&!isReplay&&<button type="button" className={'icon coordinate-origin'+(originEditing?' on':'')} title="移动坐标原点" aria-label="移动坐标原点" aria-pressed={originEditing}
        onClick={()=>{setOriginTarget('');setOriginEditing(value=>!value);setOriginPreview(undefined);setDisplayMenu(false)}}><LocateFixed size={15}/></button>}
      {scene.coordinates.mode!=='none'&&!isReplay&&<button type="button" className="icon" aria-label="坐标跟随物体" title="坐标跟随物体" aria-pressed={Boolean(originBody)} disabled={!originBody&&!physics.bodies.has(selected)}
        onClick={()=>{setOriginEditing(false);setOriginPreview(undefined);setOriginTarget(originBody?'':selected)}}><Magnet size={15}/></button>}
    </div>
      <div className="view-actions">
        {scene.coordinates.mode!=='none'&&<button className={display.grid?'icon on':'icon'} title="切换坐标网格" aria-label="切换坐标网格" aria-pressed={display.grid} onClick={()=>setDisplay({...display,grid:!display.grid})}><Grid2X2 size={16}/></button>}
        <button className={displayMenu?'icon on':'icon'} title="显示选项" aria-label="显示选项" aria-expanded={displayMenu} onClick={()=>setDisplayMenu(!displayMenu)}><ChevronsUpDown size={16}/></button>
      </div>
    </div>
    {displayMenu&&<div className="view-menu">
      {(['velocity','acceleration','forces','trails','reference'] as const).map(key=><label key={key}><input type="checkbox" disabled={isReplay&&key==='forces'} checked={display[key]} onChange={e=>setDisplay({...display,[key]:e.target.checked})}/>{displayLabels[key]}</label>)}
      <label><input type="checkbox" disabled={isReplay} checked={display.editForce??false} onChange={e=>{
        if(e.target.checked)props.setTool('select')
        setDisplay({...display,editForce:e.target.checked,editVelocity:false});setDisplayMenu(false)
      }}/>拖动持续外力</label>
      <label><input type="checkbox" disabled={isReplay} checked={multiSelect} onChange={e=>{
        setMultiSelect(e.target.checked)
        if(!e.target.checked)setSelection(new Set())
      }}/>逐个点选多个物体</label>
      {(Object.entries(extraVectors) as [ExtraVector,string][]).map(([key,label])=><label key={key}><input type="checkbox" checked={display.extraVectors?.[key]??false}
        onChange={e=>setDisplay({...display,extraVectors:{...display.extraVectors,[key]:e.target.checked}})}/>{label}</label>)}
      {display.forces&&<details><summary>分力显示</summary>{forceLabels.map(name=><label key={name}>
        <input type="checkbox" checked={!display.hiddenForces?.includes(name)} onChange={e=>setDisplay({...display,
          hiddenForces:e.target.checked?display.hiddenForces?.filter(item=>item!==name):[...(display.hiddenForces??[]),name]})}/>{name}
      </label>)}</details>}
      <label>矢量标签 <select value={display.vectorLabels??'name'} onChange={e=>setDisplay({...display,vectorLabels:e.target.value as Display['vectorLabels']})}>
        <option value="none">隐藏</option><option value="name">名称</option><option value="magnitude">名称与大小</option><option value="components">名称与分量</option>
      </select></label>
      {(['m','m/s','m/s²','kg·m/s','N','N·s','N/C'] as const).map(unit=><label key={unit}>比例 ({unit}) <input aria-label={'矢量比例 '+unit} type="range" min=".1" max="3" step=".1"
        value={display.unitScale?.[unit]??1} onChange={e=>setDisplay({...display,unitScale:{...display.unitScale,[unit]:+e.target.value}})}/></label>)}
    </div>}
    <div className="viewport-footer" style={{right: Math.max(48,Math.min(1,coordinateGridStep(camera.scale))*camera.scale+34)}}>
      <div className="coordinates" aria-label="坐标读数">{coordinateReadout}</div>
      <div className="zoom">
        <button className="icon" aria-label="缩小" title="缩小视图" onClick={()=>doZoom(0.8)}><Minus size={16}/></button>
        <span>{Math.round(camera.scale/80*100)}%</span>
        <button className="icon" aria-label="放大" title="放大视图" onClick={()=>doZoom(1.25)}><Plus size={16}/></button>
        <button className="icon" aria-label="重置视图" title="重置视图" onClick={props.resetCamera}><LocateFixed size={17}/></button>
      </div>
    </div>
    {!isReplay&&originEditing&&<div className="tool-hint" role="status">移动坐标原点 · 拖动改变测量基准，不移动物体</div>}
    {!isReplay&&observedVelocity&&<output className="tool-hint" aria-label="跟随状态">
      {scene.bodies.find(body=>body.id===originTarget)?.name} · X {liveOrigin.x.toFixed(2)} m · Y {liveOrigin.y.toFixed(2)} m · {Math.hypot(observedVelocity.x,observedVelocity.y).toFixed(2)} m/s
    </output>}
    {!isReplay&&(display.editForce||display.editVelocity)&&tool==='select'&&<div className="tool-hint" role="status">{forcePreview
      ?forcePreview.x.toFixed(2)+', '+forcePreview.y.toFixed(2)+(display.editVelocity?' m/s':' N')
      :physics.samples.has(selected)?display.editVelocity?'拖动蓝色圆点调整速度':'拖动粉色圆点调整持续外力':'选择可运动的物体以调整矢量'}</div>}
    {!isReplay&&!originEditing&&tool!=='select'&&<div className="tool-hint">{anchor?'点击另一个物体或空白处':interaction[tool]}
      {tool==='draw'&&<span className="ink-status">选好图形，在画布上拖出大小和方向</span>}
      {tool==='eraser'&&<span className="ink-status" role="status">{props.ink.eraserMode==='stroke'?'整笔删除':'拖动擦除可切断曲线'} · {props.ink.eraserSize==='small'?'小':props.ink.eraserSize==='medium'?'中':'大'}号</span>}
    </div>}
    {!isReplay&&!originEditing&&tool==='select'&&scene.bodies.length>0&&<span className="select-hint">{editing
      ?scene.bodies.some(b=>b.id===editing&&b.geometry.kind==='track'&&b.geometry.profile)
        ?'拖端点调开口 · 拖金色点调弯曲 · 拖外侧手柄旋转':'拖内部移动 · 拖边缘缩放 · 拖圆形手柄旋转'
      :'拖物体移动 · 单击变换 · 双击属性'}</span>}
    {snapLabel&&<div className="snap-hint" role="status"><Magnet size={14}/> 松手贴合 {snapLabel}</div>}
    {ropeConnectCandidate&&<button type="button" className="rope-connect-hint" onPointerDown={e=>e.stopPropagation()} onClick={()=>connectRopeEndpoint(ropeConnectCandidate)}><Waves size={15}/>连接绳端</button>}
    {ropeAngle!==undefined&&<output className="rope-angle-hint" role="status" aria-label="绳子与竖直方向夹角">相对竖直向下 <strong>{ropeAngle.toFixed(1)}°</strong></output>}
    {!isReplay&&scene.bodies.length===0&&tool==='select'&&!originEditing&&!display.editVelocity&&!display.editForce&&<div className="canvas-empty">
      <svg className="drop-sketch" viewBox="0 0 156 70" fill="none" aria-hidden="true">
        <path d="M8 58H148M15 62H141" stroke="#828e99"/>
        <path d="M40 12V50Q69 -12 98 50Q113 22 128 50" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 4"/>
        <circle cx="40" cy="12" r="8" fill="currentColor"/><circle cx="40" cy="50" r="8" stroke="currentColor"/>
        <circle cx="98" cy="50" r="8" stroke="currentColor" opacity=".65"/>
        <circle cx="128" cy="50" r="8" stroke="currentColor" opacity=".4"/>
      </svg>
      <strong>当前场景为空</strong>
      <span>放入小球和地面，或自行绘制物体</span>
      <div className="start-tools">
        <button className="button primary" onClick={props.startDrop}><Plus size={16}/>搭建落球实验</button>
        <button className="button" onClick={()=>props.setTool('draw')}><PenLine size={16}/>自由绘制</button>
      </div>
    </div>}
  </section>
}

function dragForce(force:{value:Point;scale:number},from:Point,to:Point):Point {
  const bounded=(value:number)=>Math.max(-10000,Math.min(10000,value))
  return {x:bounded(force.value.x+(to.x-from.x)/force.scale),y:bounded(force.value.y+(to.y-from.y)/force.scale)}
}

function rotationAt(body:BodyConfig,rotation:{angle:number;bearing:number},point:Point,scale:number) {
  if(Math.hypot(point.x-body.position.x,point.y-body.position.y)*scale<8)return rotation
  const bearing=pointerBearing(body.position,point)
  return {angle:rotation.angle+turnBetween(rotation.bearing,bearing),bearing}
}

function transformBody(drag:Drag,point:Point):{body:BodyConfig;scaleAnchor?:(anchor:Point)=>Point}|undefined {
  const {body,handle,rotation}=drag
  if(!body)return
  if(handle)return resizeBody(body,handle,drag.from,point)
  if(rotation) {
    const raw=rotationAt(body,rotation,point,drag.camera.scale).angle
    const special=Math.round(raw/(Math.PI/4))*(Math.PI/4)
    const angle=Math.abs(raw-special)<Math.PI/60?special:raw
    return {body:{...body,angle:Math.abs(angle)>10000?angle%(2*Math.PI):angle}}
  }
}

function translatedPosition(drag:Drag,point:Point,start:Point) {
  return {x:start.x+point.x-drag.from.x,y:start.y+point.y-drag.from.y}
}
function draggedPositions(drag:Drag,point:Point) {
  return new Map([...drag.positions].map(([id,p])=>[id,translatedPosition(drag,point,p)]))
}

function geometryRadius(body:BodyConfig) {
  const geometry=body.geometry
  if(geometry.kind==='circle')return geometry.radius
  if(geometry.kind==='ellipse')return Math.max(geometry.radiusX,geometry.radiusY)
  if(geometry.kind==='rectangle'||geometry.kind==='surface')return Math.hypot(geometry.width,geometry.height)/2
  return Math.max(.03,...geometry.vertices.map(point=>Math.hypot(point.x,point.y)))
}

function pointSegmentDistance(point:Point,a:Point,b:Point) {
  const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy
  const t=length?Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/length)):0
  return Math.hypot(point.x-a.x-t*dx,point.y-a.y-t*dy)
}

function updateRopeLengths(bodies:BodyConfig[],joints:Spring[],moved:Map<string,Point>) {
  if(!moved.size)return joints
  return joints.map(joint=>{
    if(joint.connection!=='rope'||(!moved.has(joint.a)&&!moved.has(joint.b)))return joint
    const a=bodies.find(body=>body.id===joint.a),b=bodies.find(body=>body.id===joint.b)
    if(!a||!b)return joint
    const length=springGeometry(a,b,joint).length
    return length>.001?{...joint,restLength:length}:joint
  })
}

export function SceneDiagram({scene,scale=1}:{scene:Experiment;scale?:number}) {
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const el=canvas.current!,ctx=el.getContext('2d')
    if(!ctx)return
    const draw=()=>{
      const view={width:el.clientWidth,height:el.clientHeight}
      const dpr=Math.min(2,window.devicePixelRatio||1)
      el.width=view.width*dpr;el.height=view.height*dpr
      ctx.setTransform(dpr,0,0,dpr,0,0)
      const camera={...scene.camera,x:scene.camera.x,
        y:scene.kind==='projectile'?1.75:scene.camera.y,
        scale:Math.min(view.width/11,view.height/(scene.kind==='fall'?11.5:4.8))*scale}
      if(camera.scale>0) drawScene(ctx,view,camera,scene,defaultDisplay,{diagram:true})
    }
    const observer=new ResizeObserver(draw)
    observer.observe(el);draw()
    return ()=>observer.disconnect()
  },[scene,scale])
  return <canvas ref={canvas} className="scene-diagram" aria-hidden="true"/>
}
