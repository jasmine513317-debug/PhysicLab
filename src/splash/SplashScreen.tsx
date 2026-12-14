import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { BrandMark } from '../BrandMark'
import { HeroSimulation, heroPreview } from '../HeroSimulation'
import { appUrl } from '../routes'
import './splash.css'

export const startupSteps = ['应用资源', '物理核心', '实验环境'] as const

export function SplashScreen({ completed=0, leaving=false, storageUnavailable=false, ready=false,children }: {completed?: number; leaving?: boolean;storageUnavailable?:boolean;ready?:boolean;children?:ReactNode}) {
  return <main className={ready?'launch-transition launch-home':'launch-transition'} id={ready?'app-content':undefined}>
    <section className={'launch' + (leaving ? ' launch-leaving' : '')} aria-label="PhysicLab">
      <div className="launch-space" aria-hidden="true"/>
      {ready?<>
        <header className="home-nav">
          <a className="home-nav-brand" href={appUrl('/')} aria-label="PhysicLab 首页"><span className="brand-mark"><BrandMark size={20} /></span><span>PhysicLab</span></a>
          <nav aria-label="首页导航"><a href="#domains">学科</a><a href="#recent">我的项目</a><a href={appUrl('/geometry')}>几何工作室</a></nav>
          <a className="home-nav-library" href={appUrl('/experiments')}>实验库 <ArrowRight size={15} aria-hidden="true"/></a>
        </header>
        <div className="home-hero-grid">
          <div className="launch-brand">
            <p className="home-brand-line"><span>PhysicLab</span><i aria-hidden="true"/><span>交互式物理实验室</span></p>
            <h1 aria-label="让想法，成为实验。"><span>让想法，</span><span>成为实验。</span></h1>
            <p className="home-hero-lead">搭建场景，运行模拟，分析数据。</p>
            <div className="home-hero-actions">
              <a className="launch-enter" href={appUrl('/lab?new=1&choose=1')}>开始实验<ArrowRight size={16} aria-hidden="true"/></a>
              <a className="home-secondary-link" href="#domains">浏览实验方向</a>
            </div>
            <p className="home-hero-fact"><i aria-hidden="true"/>本地计算 · SI 单位 · Planck 引擎</p>
          </div>
          <div className="home-hero-product">
            <section className="home-workbench" aria-label="斜抛运动实时预览">
              <div className="home-workbench-top">
                <span className="home-workbench-live"><i className="status-dot" aria-hidden="true"/>实时模拟</span>
                <span>斜抛运动</span>
                <span className="home-workbench-id">EXP · 001<b>/</b>60 Hz</span>
              </div>
              <div className="home-workbench-canvas">
                <HeroSimulation />
              </div>
              <div className="home-workbench-readout">
                <div><span>最高点</span><strong>{heroPreview.apex}<small>m</small></strong></div>
                <div><span>滞空时间</span><strong>{heroPreview.flight}<small>s</small></strong></div>
                <div><span>水平射程</span><strong>{heroPreview.range}<small>m</small></strong></div>
              </div>
              <div className="home-workbench-params">
                <span>v₀ {heroPreview.speed} m/s</span>
                <span>θ {heroPreview.angle}°</span>
                <span>g {heroPreview.gravity} m/s²</span>
              </div>
            </section>
          </div>
        </div>
      </>:<div className="launch-brand launch-boot">
        <div className="launch-boot-head">
          <span className="launch-boot-mark"><BrandMark size={40}/></span>
          <div className="launch-boot-title"><span className="launch-caption">PHYSICLAB</span><span className="launch-wordmark"><span>PhysicLab</span></span></div>
        </div>
        <p>让想法，成为实验。</p>
        <div className="launch-boot-panel">
          <ol className="launch-checks" aria-hidden="true">
            {startupSteps.map((step,index)=><li key={step} data-state={index<completed?'done':index===completed?'active':'waiting'}><i/><span>{step}</span></li>)}
          </ol>
          <div className="launch-track" role="progressbar" aria-label="启动进度" aria-valuemin={0} aria-valuemax={startupSteps.length}
            aria-valuenow={completed} aria-valuetext={completed+' / '+startupSteps.length+' 启动阶段结束'+(storageUnavailable?'，实验存储暂不可用':'')}>
            <div className="launch-progress" style={{width: completed / startupSteps.length * 100 + '%'}}/>
          </div>
          <p className="launch-boot-meta"><span>系统自检</span><span>{String(completed).padStart(2,'0')} / {String(startupSteps.length).padStart(2,'0')}{storageUnavailable?' · 存储离线':''}</span></p>
        </div>
      </div>}
    </section>
    {children}
  </main>
}
