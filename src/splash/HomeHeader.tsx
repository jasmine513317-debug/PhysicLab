import { ArrowRight, Atom, FolderOpen, LayoutGrid, Menu, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { appUrl } from '../routes'
import { OrbitScene } from './OrbitScene'

export function HomeHeader() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const MenuIcon = open ? X : Menu
  return <>
    <a href="#home-title" className="home-skip">跳到主要内容</a>
    <header className="home-nav" onKeyDown={event => {
      if (open && event.key === 'Escape') {
        setOpen(false)
        toggle.current?.focus()
      }
    }} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }}>
      <a className="home-nav-brand" translate="no" href={appUrl('/')} aria-label="PhysicLab 首页">
        <Atom size={33} strokeWidth={1.65} aria-hidden="true"/>PhysicLab
      </a>
      <button type="button" ref={toggle} aria-label={open ? '关闭导航' : '打开导航'}
        aria-expanded={open} aria-controls="home-links" onClick={() => setOpen(!open)}>
        <MenuIcon aria-hidden="true"/>
      </button>
      <nav id="home-links" aria-label="首页导航" data-open={open} onClick={() => setOpen(false)}>
        <a href="#domains">实验方向</a>
        <a href="#featured">精选实验</a>
        <a href="#recent">最近项目</a>
        <a href={appUrl('/geometry')}>几何工作室</a>
      </nav>
      <a className="home-nav-library" href={appUrl('/experiments')}><FolderOpen size={18} aria-hidden="true"/>实验库</a>
    </header>
    <div className="home-hero-grid">
      <div className="launch-brand">
        <h1 id="home-title" tabIndex={-1}>交互式物理实验室</h1>
        <p>模拟小球碰撞、行星公转等物理现象。<br/>调整参数，实时查看轨迹和实验数据。</p>
        <div className="home-hero-actions">
          <a className="launch-enter" href={appUrl('/lab?new=1&choose=1')}>开始实验<ArrowRight size={19} aria-hidden="true"/></a>
          <a href={appUrl('/lab?new=1&choose=1#experiment-models-title')}><LayoutGrid size={17} aria-hidden="true"/>浏览实验模板</a>
        </div>
      </div>
      <OrbitScene/>
    </div>
  </>
}
