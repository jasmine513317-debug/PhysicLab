import { ChevronUp,Maximize2,Minimize2 } from 'lucide-react'
import { useEffect,useId,useRef,useState,type ReactNode } from 'react'

const minimum=88
const maximum=560
function sizeLimit() {
  return Math.max(minimum,Math.min(maximum,Math.floor(window.innerHeight*(window.innerWidth<=760?.42:.52))))
}

export function DataDock({title,children,open,onToggle,unmountOnClose=false,defaultOpen=false,preferenceKey}:{
  title:string;children:ReactNode;open?:boolean;onToggle?:(open:boolean)=>void;unmountOnClose?:boolean;defaultOpen?:boolean;preferenceKey?:string
}) {
  const [expanded,setExpanded]=useState(defaultOpen)
  const storageKey=preferenceKey&&'physiclab:data-height:'+preferenceKey
  const [preferredHeight,setPreferredHeight]=useState<number|undefined>(()=>{
    try {
      const height=Number(storageKey&&localStorage.getItem(storageKey))
      if(Number.isFinite(height)&&height>=minimum&&height<=maximum)return height
    } catch {/* layout remains usable without storage */}
  })
  const [large,setLarge]=useState(false)
  const [limit,setLimit]=useState(sizeLimit)
  const body=useRef<HTMLDivElement>(null)
  const dialog=useRef<HTMLDialogElement>(null)
  const zoom=useRef<HTMLButtonElement>(null)
  const close=useRef<HTMLButtonElement>(null)
  const drag=useRef<{pointer:number;y:number;height:number}|undefined>(undefined)
  const dirty=useRef(false)
  const visible=open??expanded,id=useId()
  const height=preferredHeight===undefined?undefined:Math.min(preferredHeight,limit)
  useEffect(()=>{
    const resize=()=>setLimit(sizeLimit())
    window.addEventListener('resize',resize)
    return ()=>window.removeEventListener('resize',resize)
  },[])
  const currentHeight=()=>height??body.current?.offsetHeight??minimum
  const defaultHeight=Math.min(limit,Math.max(minimum,Math.round(limit*.78)))
  function resize(next:number|undefined) {
    dirty.current=true
    setPreferredHeight(next===undefined?undefined:Math.min(limit,Math.max(minimum,Math.round(next))))
  }
  useEffect(()=>{
    if(!storageKey||!dirty.current)return
    try {
      if(preferredHeight===undefined)localStorage.removeItem(storageKey)
      else localStorage.setItem(storageKey,String(preferredHeight))
    } catch {/* layout remains usable without storage */}
  },[preferredHeight,storageKey])
  function enlarge() {
    const panel=dialog.current!
    panel.removeAttribute('open')
    panel.showModal()
    setLarge(true)
  }
  useEffect(()=>{if(large)close.current?.focus()},[large])
  function restore() {
    const panel=dialog.current!
    panel.close()
    panel.setAttribute('open','')
    setLarge(false)
    zoom.current?.focus({preventScroll:true})
  }
  return <section className="data-dock" aria-label={title}>
    {visible&&<div className="data-dock-resizer" role="separator" tabIndex={0} aria-label="调整数据区高度"
      aria-controls={id} aria-orientation="horizontal" aria-valuemin={minimum} aria-valuemax={limit}
      aria-valuenow={height??defaultHeight} aria-valuetext={height===undefined?'自动高度':height+' 像素'}
      title="拖动调整高度 · 方向键微调 · Home 恢复自动"
      onPointerDown={e=>{
        if(e.button!==0||drag.current)return
        drag.current={pointer:e.pointerId,y:e.clientY,height:currentHeight()}
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={e=>{
        const start=drag.current
        if(start?.pointer===e.pointerId&&start.y!==e.clientY)resize(start.height+start.y-e.clientY)
      }}
      onLostPointerCapture={()=>{drag.current=undefined}}
      onDoubleClick={()=>resize(undefined)}
      onKeyDown={e=>{
        if(e.key==='Home')resize(undefined)
        else if(e.key==='End')resize(limit)
        else if(e.key==='ArrowUp'||e.key==='ArrowDown')resize(currentHeight()+(e.key==='ArrowUp'?24:-24))
        else return
        e.preventDefault()
      }}/>}
    <div className="data-dock-header">
      <button type="button" className="data-dock-toggle" aria-controls={id} aria-expanded={visible}
        onClick={()=>onToggle?onToggle(!visible):setExpanded(!visible)}>
        {title}<ChevronUp size={16} aria-hidden="true"/>
      </button>
      {visible&&<button ref={zoom} type="button" className="icon" aria-label="放大数据视图" title="放大数据视图" onClick={enlarge}><Maximize2 size={16}/></button>}
    </div>
    <div hidden={!visible}><dialog ref={dialog} open className="data-dock-dialog" role={large?'dialog':'presentation'} aria-label={large?title:undefined}
      onKeyDown={e=>{if(large&&e.key==='Escape')e.stopPropagation()}}
      onCancel={e=>{e.preventDefault();restore()}}>
      {large&&<header className="data-dock-large-header">
        <strong>{title}</strong>
        <button ref={close} type="button" className="button compact" onClick={restore}><Minimize2 size={16}/>返回数据区</button>
      </header>}
    <div ref={body} id={id} className="data-dock-body"
      style={{height,maxHeight:height??defaultHeight}}>
      {(visible||!unmountOnClose)&&children}
    </div>
    </dialog></div>
  </section>
}
