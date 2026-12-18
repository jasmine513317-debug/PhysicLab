import { useEffect, useState } from 'react'
import { Check, Eraser, MousePointer2, PenLine, Plus, Spline, Waves, Zap } from 'lucide-react'
import type { Display } from './render'
import { INK_COLORS } from './ink'
import { INK_WIDTHS, MAX_CUSTOM_INKS, type InkPrefs } from './inkPrefs'
import { drawnShapes, type DrawnShape } from './drawnShapes'
import { connectionTools, type ConnectionTool } from './springs'

// Scene toolbar for the planar editor: tool strip, display toggles and the
// context bar for drawing, erasing and connecting bodies.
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
  useEffect(()=>{
    if(!paletteOpen&&!eraserOpen)return
    function dismiss(event:PointerEvent) {
      if(event.target instanceof Element&&!event.target.closest('.tools')) {setPaletteOpen(false);setEraserOpen(false)}
    }
    function escape(event:KeyboardEvent) {
      if(event.key!=='Escape'||event.isComposing||event.defaultPrevented)return
      event.preventDefault()
      setPaletteOpen(false);setEraserOpen(false)
    }
    document.addEventListener('pointerdown',dismiss)
    document.addEventListener('keydown',escape)
    return ()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape)}
  },[paletteOpen,eraserOpen])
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
