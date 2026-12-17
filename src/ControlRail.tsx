import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function ControlRail({label,children}:{label:string;children:ReactNode}) {
  const frame=useRef<HTMLDivElement>(null)
  const track=useRef<HTMLDivElement>(null)
  const [overflow,setOverflow]=useState(false)
  const [edges,setEdges]=useState({start:true,end:false})
  useLayoutEffect(()=>{
    const outer=frame.current!, inner=track.current!
    function update(){
      setOverflow(inner.scrollWidth>outer.clientWidth+1)
      const start=inner.scrollLeft<1,end=inner.scrollLeft+inner.clientWidth>=inner.scrollWidth-1
      setEdges(prev=>prev.start===start&&prev.end===end?prev:{start,end})
    }
    const observer=new ResizeObserver(update)
    observer.observe(outer)
    observer.observe(inner)
    observer.observe(inner.firstElementChild!)
    inner.addEventListener('scroll',update)
    update()
    return ()=>{observer.disconnect();inner.removeEventListener('scroll',update)}
  },[])
  function arrow(next:boolean) {
    const name=label+(next?'下一组':'上一组')
    return <button type="button" className="rail-step" title={name} aria-label={name}
      disabled={next?edges.end:edges.start} onClick={()=>{
        const el=track.current!
        el.scrollBy({left:(next?1:-1)*Math.max(72,el.clientWidth*.75)})
      }}>{next?<ChevronRight size={18}/>:<ChevronLeft size={18}/>}</button>
  }
  return <div className="control-rail" ref={frame} role="group" aria-label={label}>
    {overflow&&arrow(false)}
    <div className="control-track" ref={track}><div>{children}</div></div>
    {overflow&&arrow(true)}
  </div>
}
