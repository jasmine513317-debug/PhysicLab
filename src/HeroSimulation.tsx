import { useEffect, useRef } from 'react'

/**
 * 首页仪器屏中的斜抛运动预览。
 * 所有颜色与字体均从 :root 的 CSS 变量读取；除一条轨迹和一个质点外不绘制任何装饰性粒子。
 * 减少动态效果（媒体查询或 data-quiet）开启时只绘制一个静止姿态。
 */

const velocity = 10
const angle = Math.PI / 4
const gravity = 9.81
const vx = velocity * Math.cos(angle)
const vy = velocity * Math.sin(angle)
const flightTime = 2 * vy / gravity
const horizontalRange = vx * flightTime
const apexHeight = vy * vy / (2 * gravity)

export const heroPreview = {
  speed: velocity.toFixed(2),
  angle: (angle * 180 / Math.PI).toFixed(1),
  gravity: gravity.toFixed(2),
  apex: apexHeight.toFixed(2),
  flight: flightTime.toFixed(2),
  range: horizontalRange.toFixed(2),
} as const

type Palette = {
  line: string
  dim: string
  subtle: string
  energy: string
  accent: string
  mono: string
}

type PlotBounds = { left: number; right: number; top: number; bottom: number }

const fallbackPalette: Palette = {
  line: '#3A4E61',
  dim: '#A3B1C2',
  subtle: '#8798AB',
  energy: '#E9BB70',
  accent: '#9BD9E8',
  mono: '"JetBrains Mono Variable", monospace',
}

function cssToken(style: CSSStyleDeclaration, name: string, fallback: string) {
  return style.getPropertyValue(name).trim() || fallback
}

export function HeroSimulation() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const root = document.documentElement
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let palette = fallbackPalette
    let width = 0
    let height = 0
    let ratio = 1
    let frame = 0
    let start = performance.now()
    let last = 0

    const quiet = () => root.dataset.quiet === 'true' || reducedMotion.matches

    const readPalette = () => {
      const style = getComputedStyle(root)
      palette = {
        line: cssToken(style, '--line-strong', fallbackPalette.line),
        dim: cssToken(style, '--dim', fallbackPalette.dim),
        subtle: cssToken(style, '--subtle', fallbackPalette.subtle),
        energy: cssToken(style, '--energy', fallbackPalette.energy),
        accent: cssToken(style, '--accent', fallbackPalette.accent),
        mono: cssToken(style, '--font-mono', fallbackPalette.mono),
      }
    }

    const pointAt = (time: number, bounds: PlotBounds) => ({
      x: bounds.left + (vx * time / horizontalRange) * (bounds.right - bounds.left),
      y: bounds.bottom - ((vy * time - 0.5 * gravity * time * time) / apexHeight) * (bounds.bottom - bounds.top),
    })

    const draw = (now: number) => {
      if (!width || !height) return
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      const compact = width < 440
      const bounds: PlotBounds = {
        left: compact ? 30 : 42,
        right: width - 14,
        top: 16,
        bottom: height - (compact ? 22 : 28),
      }
      const plotWidth = bounds.right - bounds.left
      const plotHeight = bounds.bottom - bounds.top
      const monoFont = '9px ' + palette.mono

      // 坐标轴与刻度
      ctx.globalAlpha = 0.46
      ctx.strokeStyle = palette.line
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(bounds.left, bounds.bottom + 0.5)
      ctx.lineTo(bounds.right, bounds.bottom + 0.5)
      ctx.moveTo(bounds.left + 0.5, bounds.bottom)
      ctx.lineTo(bounds.left + 0.5, bounds.top)
      ctx.stroke()

      for (let tick = 0; tick <= 5; tick += 1) {
        const x = bounds.left + plotWidth * tick / 5
        const y = bounds.bottom - plotHeight * tick / 5
        ctx.beginPath()
        ctx.moveTo(x, bounds.bottom)
        ctx.lineTo(x, bounds.bottom + (tick % 5 === 0 ? 5 : 3))
        ctx.moveTo(bounds.left, y)
        ctx.lineTo(bounds.left - (tick % 5 === 0 ? 5 : 3), y)
        ctx.stroke()
      }

      // 最高点辅助线与标签
      const apexPoint = pointAt(flightTime / 2, bounds)
      ctx.globalAlpha = 0.34
      ctx.strokeStyle = palette.accent
      ctx.setLineDash([2, 5])
      ctx.beginPath()
      ctx.moveTo(apexPoint.x, apexPoint.y)
      ctx.lineTo(apexPoint.x, bounds.bottom)
      ctx.moveTo(bounds.left, apexPoint.y)
      ctx.lineTo(apexPoint.x, apexPoint.y)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.globalAlpha = 0.78
      ctx.fillStyle = palette.dim
      ctx.font = monoFont
      ctx.textAlign = 'left'
      ctx.textBaseline = 'bottom'
      ctx.fillText('APEX', apexPoint.x + 6, apexPoint.y - 4)

      // 理论轨迹
      ctx.strokeStyle = palette.energy
      ctx.globalAlpha = 0.38
      ctx.lineWidth = 1.1
      ctx.setLineDash([3, 5])
      ctx.beginPath()
      for (let step = 0; step <= 72; step += 1) {
        const p = pointAt(flightTime * step / 72, bounds)
        if (step === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      }
      ctx.stroke()
      ctx.setLineDash([])

      // 当前运动段与质点
      const cycle = quiet() ? flightTime * 0.72 : Math.min(((now - start) % 6400) / 4600, 1) * flightTime
      const current = pointAt(cycle, bounds)
      ctx.globalAlpha = 1
      ctx.strokeStyle = palette.energy
      ctx.lineWidth = 1.45
      ctx.beginPath()
      for (let step = 0; step <= 64; step += 1) {
        const p = pointAt(cycle * step / 64, bounds)
        if (step === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      }
      ctx.stroke()

      const speedX = vx
      const speedY = vy - gravity * cycle
      const speed = Math.hypot(speedX, speedY) || 1
      const arrow = compact ? 20 : 26
      const arrowX = current.x + speedX / speed * arrow
      const arrowY = current.y - speedY / speed * arrow
      ctx.strokeStyle = palette.accent
      ctx.globalAlpha = 0.8
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(current.x, current.y)
      ctx.lineTo(arrowX, arrowY)
      ctx.stroke()
      const heading = Math.atan2(arrowY - current.y, arrowX - current.x)
      ctx.beginPath()
      ctx.moveTo(arrowX, arrowY)
      ctx.lineTo(arrowX - Math.cos(heading - 0.5) * 4.5, arrowY - Math.sin(heading - 0.5) * 4.5)
      ctx.moveTo(arrowX, arrowY)
      ctx.lineTo(arrowX - Math.cos(heading + 0.5) * 4.5, arrowY - Math.sin(heading + 0.5) * 4.5)
      ctx.stroke()

      ctx.globalAlpha = 0.22
      ctx.beginPath()
      ctx.arc(current.x, current.y, 6.5, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
      ctx.fillStyle = palette.energy
      ctx.beginPath()
      ctx.arc(current.x, current.y, 3, 0, Math.PI * 2)
      ctx.fill()

      // 时间读数与轴标签（单位）
      ctx.fillStyle = palette.dim
      ctx.globalAlpha = 0.82
      ctx.font = monoFont
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'left'
      ctx.fillText(cycle.toFixed(2) + ' s', Math.min(current.x + 11, bounds.right - 34), Math.max(current.y - 11, bounds.top + 8))
      ctx.textAlign = 'right'
      ctx.fillText('x / m', bounds.right, bounds.bottom + (compact ? 12 : 16))
      ctx.textAlign = 'left'
      ctx.fillText('y / m', bounds.left - (compact ? 4 : 8), bounds.top - 2)
      ctx.globalAlpha = 1
    }

    const loop = (now: number) => {
      if (now - last >= 33) {
        draw(now)
        last = now
      }
      frame = requestAnimationFrame(loop)
    }

    const restart = () => {
      cancelAnimationFrame(frame)
      if (quiet()) {
        draw(performance.now())
        return
      }
      start = performance.now()
      last = 0
      frame = requestAnimationFrame(loop)
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      ratio = Math.min(2, window.devicePixelRatio || 1)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      readPalette()
      draw(performance.now())
    }

    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    const motionObserver = new MutationObserver(restart)
    motionObserver.observe(root, { attributes: true, attributeFilter: ['data-quiet', 'data-theme'] })
    reducedMotion.addEventListener('change', restart)
    resize()
    if (!quiet()) frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      motionObserver.disconnect()
      reducedMotion.removeEventListener('change', restart)
    }
  }, [])

  return <canvas ref={canvasRef} className="hero-simulation" aria-hidden="true" />
}
