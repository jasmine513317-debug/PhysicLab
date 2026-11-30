import {useEffect,useRef,type RefObject} from 'react'
import type {Point} from './model'

export const minViewZoom=.02,maxViewZoom=256

export function clampViewZoom(value:number) {
  return Math.max(minViewZoom,Math.min(maxViewZoom,value))
}

export function zoomScreen<T extends {zoom:number}>(view:T,offset:Point,anchor:Point,nextAnchor:Point,factor:number) {
  const zoom=clampViewZoom(view.zoom*factor)
  const ratio=zoom/view.zoom
  return {zoom,x:nextAnchor.x-(anchor.x-offset.x)*ratio,y:nextAnchor.y-(anchor.y-offset.y)*ratio}
}

/** Wheel and two-finger input share an anchor in CSS pixels. */
export function useCanvasZoom<T>(ref:RefObject<HTMLElement|SVGElement|null>,view:()=>T,
  update:(start:T,anchor:Point,next:Point,factor:number)=>void,cancel?:()=>void) {
  const latest=useRef({view,update,cancel})
  latest.current={view,update,cancel}
  useEffect(()=>{
    const element:HTMLElement|SVGElement|null=ref.current
    if(!element)return
    const events:EventTarget=element
    const fingers=new Map<number,Point>()
    let pinch:{view:T;center:Point;distance:number}|undefined
    let consumed=false
    const point=(event:MouseEvent)=>({x:event.clientX,y:event.clientY})
    const geometry=()=>{
      const [a,b]=fingers.values()
      return {center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance:Math.max(5,Math.hypot(a.x-b.x,a.y-b.y))}
    }
    function wheel(event:Event) {
      const e=event as WheelEvent
      if(pinch)return
      e.preventDefault()
      const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?120:1)
      const anchor=point(e)
      latest.current.update(latest.current.view(),anchor,anchor,Math.exp(-Math.max(-240,Math.min(240,delta))*.003))
    }
    function start(event:Event) {
      const e=event as PointerEvent
      if(e.pointerType!=='touch')return
      fingers.set(e.pointerId,point(e))
      if(fingers.size<2&&!consumed)return
      e.stopPropagation()
      if(fingers.size!==2)return
      consumed=true
      latest.current.cancel?.()
      if(!element!.hasPointerCapture(e.pointerId))element!.setPointerCapture(e.pointerId)
      pinch={view:latest.current.view(),...geometry()}
    }
    function move(event:Event) {
      const e=event as PointerEvent
      if(!fingers.has(e.pointerId))return
      fingers.set(e.pointerId,point(e))
      if(!consumed)return
      e.stopPropagation()
      if(!pinch||fingers.size<2)return
      const next=geometry()
      latest.current.update(pinch.view,pinch.center,next.center,next.distance/pinch.distance)
    }
    function end(e:PointerEvent) {
      if(!fingers.delete(e.pointerId))return
      if(consumed)e.stopPropagation()
      if(fingers.size<2)pinch=undefined
      if(!fingers.size)consumed=false
    }
    events.addEventListener('wheel',wheel,{passive:false})
    events.addEventListener('pointerdown',start,true)
    events.addEventListener('pointermove',move,true)
    window.addEventListener('pointerup',end,true)
    window.addEventListener('pointercancel',end,true)
    return ()=>{
      events.removeEventListener('wheel',wheel)
      events.removeEventListener('pointerdown',start,true)
      events.removeEventListener('pointermove',move,true)
      window.removeEventListener('pointerup',end,true)
      window.removeEventListener('pointercancel',end,true)
    }
  },[ref])
}

export function svgZoomPoint(element:SVGSVGElement,point:Point):Point {
  const matrix=element.getScreenCTM()
  return matrix?new DOMPoint(point.x,point.y).matrixTransform(matrix.inverse()):point
}
