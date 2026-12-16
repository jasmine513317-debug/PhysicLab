import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

// Orthographic projection of a rotating latitude/longitude grid with two
// circular orbits. Distances are illustrative, not astronomical units.
const turn = Math.PI * 2
const radius = 112
const tracks = [
  { distance: 254, tilt: -.42, depth: .36, phase: .74, size: 14, color: '#ffb456' },
  { distance: 195, tilt: .69, depth: .45, phase: 3.72, size: 9, color: '#70f6f1' },
]
type Context = CanvasRenderingContext2D

function disc(ctx: Context, x: number, y: number, r: number, fill: string | CanvasGradient) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, turn)
  ctx.fillStyle = fill
  ctx.fill()
}

function halo(ctx: Context, x: number, y: number, r: number, color: string) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color)
  light.addColorStop(1, color.slice(0, 7) + '00')
  disc(ctx, x, y, r, light)
}

function globe(ctx: Context, time: number) {
  ctx.save()
  ctx.rotate(.33)
  const r = radius
  const light = ctx.createRadialGradient(-74, -83, 0, -34, -43, r * 1.45)
  light.addColorStop(0, '#cbfaff')
  light.addColorStop(.15, '#56c8ff')
  light.addColorStop(.43, '#196dcc')
  light.addColorStop(.72, '#0a2a64')
  light.addColorStop(1, '#05112b')
  disc(ctx, 0, 0, r, light)
  ctx.clip()
  // The pole tips toward the viewer. Only draw points on the near hemisphere.
  const pitch = .31
  const cp = Math.cos(pitch), sp = Math.sin(pitch)
  function project(lat: number, lon: number, start: boolean) {
    const ring = r * Math.cos(lat)
    const y = r * Math.sin(lat), z = ring * Math.cos(lon)
    const x = ring * Math.sin(lon), screenY = y * cp + z * sp
    if (!start && z * cp - y * sp >= 0) ctx.lineTo(x, screenY)
    else ctx.moveTo(x, screenY)
  }
  ctx.beginPath()
  for (let i = -10; i <= 10; i++) {
    for (let j = -60; j <= 60; j++) project(i * turn / 44, j * turn / 120, j === -60)
  }
  for (let i = 0; i < 40; i++) {
    const lon = i * turn / 40 + time * .048
    for (let j = -24; j <= 24; j++) project(j * turn / 96, lon, j === -24)
  }
  ctx.strokeStyle = '#a1efff64'
  ctx.lineWidth = .7
  ctx.stroke()
  const rim = ctx.createRadialGradient(0, 0, r * .76, 0, 0, r)
  rim.addColorStop(0, '#358dff00')
  rim.addColorStop(.78, '#409dff35')
  rim.addColorStop(1, '#a1f6ffde')
  disc(ctx, 0, 0, r, rim)
  ctx.restore()
}

function draw(ctx: Context, time: number) {
  ctx.clearRect(-310, -215, 620, 430)
  halo(ctx, 0, 0, 214, '#2465d5af')
  ctx.save()
  ctx.rotate(-.42)
  for (const [a,b] of [[302,128],[285,113],[225,75]]) {
    ctx.beginPath()
    ctx.ellipse(0, 0, a, b, 0, 0, turn)
    ctx.setLineDash(a === 285 ? [1,5] : [])
    ctx.strokeStyle = a === 285 ? '#a2d8ff80' : '#669fff36'
    ctx.stroke()
  }
  ctx.restore()
  for (const front of [false,true]) {
    if (front) globe(ctx, time)
    for (const track of tracks) {
      const { distance: a, depth, tilt, phase, size, color } = track
      const b = a * depth
      const angle = phase + time * .22 * (254 / a) ** 1.5
      const x = a * Math.cos(angle), y = b * Math.sin(angle)
      ctx.save()
      ctx.rotate(tilt)
      ctx.beginPath()
      ctx.ellipse(0, 0, a, b, 0, front ? 0 : Math.PI, front ? Math.PI : turn)
      ctx.strokeStyle = color + (front ? 'ce' : '70')
      ctx.lineWidth = 1.25
      ctx.stroke()
      if ((y >= 0) === front) {
        halo(ctx, x, y, size * 3.8, color + '66')
        const sheen = ctx.createRadialGradient(x-size*.35, y-size*.43, 0, x, y, size)
        sheen.addColorStop(0, '#fffdeb')
        sheen.addColorStop(.52, color)
        sheen.addColorStop(.96, color === tracks[0].color ? '#b04c18' : '#136aae')
        sheen.addColorStop(1, color)
        disc(ctx, x, y, size, sheen)
      }
      ctx.restore()
    }
  }
}

export function OrbitScene() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [paused, setPaused] = useState<boolean>()
  const [reduced, setReduced] = useState(false)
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
    ctx.setTransform(2,0,0,2,620,430)
    let frame = 0, last = 0
    function tick(now: number) {
      if (now - last >= 32) {
        if (last) elapsed.current += Math.min(now - last, 80) / 1000
        last = now
        draw(ctx!, elapsed.current)
      }
      frame = requestAnimationFrame(tick)
    }
    draw(ctx, elapsed.current)
    if (stopped) return
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      last = 0
      if (entry.isIntersecting) frame = requestAnimationFrame(tick)
    })
    observer.observe(element)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [stopped])
  const Icon = stopped ? Play : Pause
  return <div className="orbit-demo">
    <canvas width="1240" height="860" ref={canvas} role="img" aria-label="两颗卫星在不同倾角的圆轨道上绕行，内圈的卫星转得更快"/>
    <button type="button" onClick={() => setPaused(!stopped)} aria-label={stopped ? '播放轨道演示' : '暂停轨道演示'}>
      <Icon size={15} fill="currentColor" aria-hidden="true"/>轨道演示
    </button>
  </div>
}
