import { useEffect, useRef } from 'react'
import type { Experiment } from './model'
import { defaultDisplay, drawScene } from './render'

// Static thumbnail of a mechanics scene. Kept separate from Viewport so the
// library and sidebar can render previews without loading the full editor.
export function SceneDiagram({scene,scale=1}:{scene:Experiment;scale?:number}) {
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const el=canvas.current!,ctx=el.getContext('2d')
    if(!ctx)return
    let frame=0
    const draw=()=>{
      frame=0
      const view={width:el.clientWidth,height:el.clientHeight}
      if(!view.width||!view.height)return
      const dpr=Math.min(2,window.devicePixelRatio||1)
      el.width=view.width*dpr;el.height=view.height*dpr
      ctx.setTransform(dpr,0,0,dpr,0,0)
      const camera={...scene.camera,x:scene.camera.x,
        y:scene.kind==='projectile'?1.75:scene.camera.y,
        scale:Math.min(view.width/11,view.height/(scene.kind==='fall'?11.5:4.8))*scale}
      if(camera.scale>0) drawScene(ctx,view,camera,scene,defaultDisplay,{diagram:true})
    }
    // Coalesce bursts of resize notifications into one paint per frame.
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw)}
    const observer=new ResizeObserver(schedule)
    observer.observe(el);draw()
    return ()=>{observer.disconnect();if(frame)cancelAnimationFrame(frame)}
  },[scene,scale])
  return <canvas ref={canvas} className="scene-diagram" aria-hidden="true"/>
}
