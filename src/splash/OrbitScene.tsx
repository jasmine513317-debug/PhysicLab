import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { draw, lunarTexture } from './lunar'

export function OrbitScene() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [paused, setPaused] = useState<boolean>()
  const [reduced, setReduced] = useState(false)
  const [speed,setSpeed] = useState(1)
  const elapsed = useRef(0)
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      setReduced(media.matches || document.documentElement.dataset.quiet === 'true')
      setPaused(undefined)
    }
    sync()
    media.addEventListener('change', sync)
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {attributes:true, attributeFilter:['data-quiet']})
    return () => { media.removeEventListener('change', sync); observer.disconnect() }
  }, [])
  const stopped = paused ?? reduced
  useEffect(() => {
    const element = canvas.current
    const ctx = element?.getContext('2d')
    if (!element || !ctx) return
    ctx.setTransform(2,0,0,2,820,530)
    let moon:HTMLCanvasElement|undefined
    let active=true
    void lunarTexture().then(face=>{
      if(!active)return
      moon=face
      draw(ctx,elapsed.current,moon)
    }).catch(()=>{ /* The shaded sphere remains usable offline. */ })
    let frame = 0, last = 0
    function tick(now: number) {
      if (now - last >= 32) {
        if (last) elapsed.current += speed * Math.min(now - last, 80) / 1000
        last = now
        draw(ctx!, elapsed.current,moon)
      }
      frame = requestAnimationFrame(tick)
    }
    draw(ctx, elapsed.current,moon)
    if (stopped) return () => { active=false }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      last = 0
      if (entry.isIntersecting) frame = requestAnimationFrame(tick)
    })
    observer.observe(element)
    return () => { active=false; observer.disconnect(); cancelAnimationFrame(frame) }
  }, [stopped,speed])
  const Icon = stopped ? Play : Pause
  return <div className="orbit-demo">
    <canvas width="1640" height="1060" ref={canvas} role="img" aria-label="两颗卫星在不同倾角的圆轨道上绕月运行，内圈的卫星转得更快"/>
    <div className="orbit-controls">
      <button type="button" onClick={() => setPaused(!stopped)} aria-label={stopped ? '播放轨道演示' : '暂停轨道演示'}>
        <Icon size={15} fill="currentColor" aria-hidden="true"/>轨道演示
      </button>
      <button type="button" aria-label={'轨道演示倍速，当前 '+speed+' 倍'} onClick={()=>{setSpeed(speed === 1 ? 2 : speed === 2 ? 0.5 : 1);setPaused(false)}}>{speed}×</button>
    </div>
  </div>
}
