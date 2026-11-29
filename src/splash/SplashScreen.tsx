import { ArrowRight,Atom } from 'lucide-react'
import { useEffect, useRef, useState,type ReactNode } from 'react'
import { animateSpace } from './space'
import planet from './planet.jpg'
import atmosphere from './atmosphere.jpg'
import { appUrl } from '../routes'
import './splash.css'

export const startupSteps = ['应用资源', '物理核心', '实验环境'] as const

export function SplashScreen({ completed=0, leaving=false, storageUnavailable=false, ready=false,heroContent,children }: {completed?: number; leaving?: boolean;storageUnavailable?:boolean;ready?:boolean;heroContent?:ReactNode;children?:ReactNode}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const atmosphereMotion=useRef<HTMLDivElement>(null)
  const [planetFailed,setPlanetFailed]=useState(false)
  const [atmosphereFailed,setAtmosphereFailed]=useState(false)
  useEffect(() => {
    if (canvas.current&&atmosphereMotion.current) return animateSpace(canvas.current,atmosphereMotion.current)
  }, [])
  return <main className={ready?'launch-transition launch-home':'launch-transition'} id={ready?'app-content':undefined}>
    <section className={'launch' + (leaving ? ' launch-leaving' : '')} aria-label="PhysicLab">
      <div className={'launch-space'+(atmosphereFailed?' launch-texture-failed':'')} aria-hidden="true">
        <div className="launch-nebula"/>
        {!atmosphereFailed&&<img className="launch-atmosphere" src={atmosphere} alt="" onError={()=>setAtmosphereFailed(true)}/>}
        <div className="launch-atmosphere-motion" ref={atmosphereMotion} hidden={atmosphereFailed}>
          <div className="launch-wisp launch-wisp-left" style={{backgroundImage:'url('+atmosphere+')'}}/>
          <div className="launch-wisp launch-wisp-right" style={{backgroundImage:'url('+atmosphere+')'}}/>
        </div>
        {planetFailed||atmosphereFailed?<div className={'launch-planet-fallback'+(planetFailed?' launch-no-planet':'')}/>:null}
        {!planetFailed&&
          <img className="launch-planet" src={planet} alt="" onError={()=>setPlanetFailed(true)}/>}
        <canvas className="launch-canvas" ref={canvas}/>
      </div>
      {ready?<>
        <header className="home-nav">
          <a className="home-nav-brand" href={appUrl('/')} aria-label="PhysicLab 首页"><span className="brand-mark"><Atom size={20} strokeWidth={1.5} aria-hidden="true"/></span><span>PhysicLab</span></a>
          <nav aria-label="首页导航"><a href="#domains">学科</a><a href="#recent">我的项目</a><a href={appUrl('/geometry')}>几何工作室</a></nav>
          <a className="home-nav-library" href={appUrl('/experiments')}>实验库 <ArrowRight size={15} aria-hidden="true"/></a>
        </header>
        <div className="home-hero-grid">
          <div className="launch-brand">
            <div className="launch-wordmark"><Atom aria-hidden="true" strokeWidth={1.5}/><span>PhysicLab</span></div>
            <p className="home-brand-line">让想法，成为实验。</p>
            <h1>交互式物理实验室</h1>
            <p className="home-hero-lead">在同一工作区搭建场景、运行模拟并分析实验数据。</p>
            <p className="home-hero-fact"><span aria-hidden="true"/>5 个经典实验模板可直接开始</p>
            <div className="home-hero-actions">
              <a className="launch-enter" href={appUrl('/lab?new=1&choose=1')}>创建实验<ArrowRight size={16} aria-hidden="true"/></a>
              <a className="home-secondary-link" href="#domains">选择实验学科</a>
            </div>
          </div>
          <div className="home-hero-product">{heroContent}</div>
        </div>
      </>:<div className="launch-brand">
        <div className="launch-wordmark"><Atom aria-hidden="true" strokeWidth={1.5}/><span>PhysicLab</span></div>
        <p>让想法，成为实验。</p>
      </div>}
      {!ready?
      <div className="launch-track" role="progressbar" aria-label="启动进度" aria-valuemin={0} aria-valuemax={startupSteps.length}
        aria-valuenow={completed} aria-valuetext={completed+' / '+startupSteps.length+' 启动阶段结束'+(storageUnavailable?'，实验存储暂不可用':'')}>
        <div className="launch-progress" style={{width: completed / startupSteps.length * 100 + '%'}}/>
      </div>:null}
    </section>
    {children}
  </main>
}
