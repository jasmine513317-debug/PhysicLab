import { Atom } from 'lucide-react'
import { useEffect, useRef, useState,type ReactNode } from 'react'
import { animateSpace } from './space'
import planet from './planet.jpg'
import atmosphere from './atmosphere.jpg'
import { HomeHeader } from './HomeHeader'
import './splash.css'
import './home.css'

export const startupSteps = ['应用资源', '物理核心', '实验环境'] as const

export function SplashScreen({ completed=0, leaving=false, storageUnavailable=false, ready=false,subjects,children }: {completed?: number; leaving?: boolean;storageUnavailable?:boolean;ready?:boolean;subjects?:ReactNode;children?:ReactNode}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const atmosphereMotion=useRef<HTMLDivElement>(null)
  const [planetFailed,setPlanetFailed]=useState(false)
  const [atmosphereFailed,setAtmosphereFailed]=useState(false)
  useEffect(() => {
    if (canvas.current&&atmosphereMotion.current) return animateSpace(canvas.current,atmosphereMotion.current,ready)
  }, [ready])
  return <main className={ready?'launch-transition launch-home':'launch-transition'} id={ready?'app-content':undefined}>
    <section className={'launch' + (leaving ? ' launch-leaving' : '')} aria-label="PhysicLab">
      <div className={'launch-space'+(atmosphereFailed?' launch-texture-failed':'')} aria-hidden="true">
        <div className="launch-nebula"/>
        {!atmosphereFailed&&<img className="launch-atmosphere" width="1672" height="941" fetchPriority="high" src={atmosphere} alt="" onError={()=>setAtmosphereFailed(true)}/>}
        <div className="launch-atmosphere-motion" ref={atmosphereMotion} hidden={atmosphereFailed}>
          <div className="launch-wisp launch-wisp-left" style={{backgroundImage:'url('+atmosphere+')'}}/>
          <div className="launch-wisp launch-wisp-right" style={{backgroundImage:'url('+atmosphere+')'}}/>
        </div>
        {planetFailed||atmosphereFailed?<div className={'launch-planet-fallback'+(planetFailed?' launch-no-planet':'')}/>:null}
        {!ready&&!planetFailed&&
          <img className="launch-planet" width="1536" height="1024" src={planet} alt="" onError={()=>setPlanetFailed(true)}/>}
        <canvas className="launch-canvas" ref={canvas}/>
      </div>
      {ready?<><HomeHeader/>{subjects}</>:<div className="launch-brand">
        <div className="launch-wordmark"><Atom aria-hidden="true" strokeWidth={1.5}/><span>PhysicLab</span></div>
        <p>让想法，成为实验。</p>
      </div>}
      {!ready?
      <div className="launch-track" role="progressbar" aria-label="启动进度" aria-valuemin={0} aria-valuemax={startupSteps.length}
        aria-valuenow={completed} aria-valuetext={completed+' / '+startupSteps.length+' 启动阶段结束'+(storageUnavailable?'，实验存储暂不可用':'')}>
        <div className="launch-progress" style={{transform: `scaleX(${completed / startupSteps.length})`}}/>
      </div>:null}
    </section>
    {children}
  </main>
}
