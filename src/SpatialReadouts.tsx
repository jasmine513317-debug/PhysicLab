import { useState } from 'react'
import { binaryStrain } from './blackHolePhysics'
import { sxsMerger } from './celestialMergerReplay'
import { ExperimentData, type Variable } from './ExperimentData'
import { dot, inductionMeasurements, length, subtract, type SpatialPhysics } from './spatialPhysics'
import type { DataView } from './spatialWorkspace'

// Read-only panels for the 3D workbench: special-model readings and recorded data.
export function SpecialModelStatus({engine,loadScene}:{engine:SpatialPhysics;loadScene:(id:string)=>void}) {
  const [wave,setWave]=useState(false)
  const reading=engine.modelReading
  if(!reading)return null
  const value=(n:number)=>n.toPrecision(4)
  return <details className="celestial-contacts" open>
    <summary>模型读数 · {engine.modelEnded?'已到达计算边界':'演化中可实时观察'}</summary>
    {reading.kind==='binaryPN'?<>
      <p>间距 {value(reading.radius)} m · 引力波频率 {value(reading.frequency)} Hz · 辐射功率 {value(reading.power)} W · 累计辐射能量 {value(reading.radiatedEnergy)} J</p>
      <p>角频率包含谐和坐标下的 1PN 修正，轨道收缩采用最低阶四极辐射。预设在 20 GM/c² 停止。</p>
      <label><input type="checkbox" checked={wave} onChange={e=>setWave(e.target.checked)}/> 显示引力波波形</label>
      {wave&&<BinaryWave engine={engine} frequency={reading.frequency}/>}
      {engine.modelEnded&&<button className="button compact" onClick={()=>loadScene('mergerReplay')}>查看同质量系统的合并回放</button>}
    </>:reading.kind==='collapse'
      ?<p>半径 {value(reading.radius)} m · 密度 {value(reading.density)} kg/m³ · 势能 {value(reading.potential)} J · 表面内落速率 {value(reading.surfaceSpeed)} m/s。初始球体均匀、静止且无压，计算在强场之前停止。</p>
      :reading.kind==='mergerReplay'?<>
        <p>{reading.common?'已形成共同视界':'两个独立视界'} · SXS 数值坐标时间 {reading.sourceTime.toFixed(2)} M</p>
        <p>使用数值相对论的视界中心和面积等效半径。球形标记表示面积尺度，真实视界形状可偏离球形。<a href={sxsMerger.source} target="_blank" rel="noreferrer">SXS:BBH:0180 · CC BY 4.0</a></p>
        {reading.common&&<button className="button compact" onClick={()=>loadScene('ringdown')}>打开合并残骸的振铃实验</button>}
      </>:<>
        <p>残骸质量 {value(engine.bodies[0].mass)} kg · 自旋 χ {value(reading.spin)} · 振铃频率 {value(reading.frequency)} Hz · 衰减时间 {value(reading.tau)} s</p>
        <p>等质量、初始无自旋双黑洞的数值相对论标定。约 4.838% 的初始总质量以引力波能量辐射。时间从振铃起点计，显示主模的相对应变。</p>
        <svg className="celestial-figure" viewBox="0 0 300 70" role="img" aria-label="计算的黑洞振铃波形">
          <path d="M0 35H300" stroke="#63718b"/>
          <polyline points={Array.from({length:100},(_,i)=>{
            const sample=engine.modelReadingAt(engine.time*i/99)
            return [i*300/99,35-29*(sample?.kind==='ringdown'?sample.wave:0)].join(',')
          }).join(' ')} fill="none" stroke="#a5dcff"/>
        </svg>
      </>}
  </details>
}

function BinaryWave({engine,frequency}:{engine:SpatialPhysics;frequency:number}) {
  const [a,b]=engine.bodies
  const duration=Math.min(engine.time,4/frequency)
  if(duration===0)return <p>运行或单步后显示波形。</p>
  const strains=Array.from({length:120},(_,i)=>{
    const reading=engine.modelReadingAt(engine.time-duration+duration*i/119)
    return reading?.kind==='binaryPN'?binaryStrain(a.mass,b.mass,reading.radius,reading.phase,3.085677581e22):0
  })
  const amplitude=Math.max(...strains.map(Math.abs))
  const points=strains.map((strain,i)=>[i*300/119,35-29*strain/amplitude].join(',')).join(' ')
  return <figure>
    <svg className="celestial-figure" viewBox="0 0 300 70" role="img" aria-label="计算的引力波加号偏振应变">
      <path d="M0 35H300" stroke="#63718b"/>
      <polyline points={points} fill="none" stroke="#a5dcff" strokeWidth="1.5"/>
    </svg>
    <figcaption>距离 1 Mpc，沿轨道轴观察。最近 {duration.toPrecision(3)} s，纵轴 ±{amplitude.toExponential(2)} 应变。</figcaption>
  </figure>
}

export function SpatialData({engine,settings,onSettings,focusSample}:{engine:SpatialPhysics;settings?:DataView;onSettings:(settings:DataView)=>void;focusSample?:{time:number}}) {
  const variables:Variable[]=[
    ['time','模拟时间','s'],['y','Y 坐标','m'],['x','X 坐标','m'],['z','Z 坐标','m'],
    ['vx','X 速度','m/s'],['vy','Y 速度','m/s'],['vz','Z 速度','m/s'],['speed','速率','m/s','派生'],
    ['ax','X 加速度','m/s²'],['ay','Y 加速度','m/s²'],['az','Z 加速度','m/s²'],
    ['omega','角速率','rad/s','派生'],['kinetic','平动动能','J','派生'],['gravity','均匀重力势能','J','派生'],
    ['fx','X 合力','N','派生'],['fy','Y 合力','N','派生'],['fz','Z 合力','N','派生'],
  ]
  if(engine.scene.induction)variables.push(['flux','磁通量','Wb','理论'],['emf','感应电动势','V','理论'])
  const gravity=engine.scene.mutualGravity
  const primary=engine.bodies[0],secondary=engine.bodies[1]
  const mainSamples=new Map((engine.history.get(primary?.id)??[]).map(sample=>[sample.time,sample]))
  const secondSamples=new Map((engine.history.get(secondary?.id)??[]).map(sample=>[sample.time,sample]))
  if(gravity)variables.push(['distancePrimary','到首个天体的距离','m','派生'],['speedPrimary','首天体系速率','m/s','派生'],
    ['speedSecondary','第二天体系速率','m/s','派生'])
  return <ExperimentData title={engine.scene.title} variables={variables}
    settings={settings} onSettings={onSettings} focusSample={focusSample}
    markers={engine.interventions.map(event=>event.tick*engine.stepSeconds)}
    mode={engine.interventions.some(event=>event.control.kind==='velocity')?'含人工速度覆盖':'严格物理'}
    subjects={engine.bodies.map(item=>({id:item.id,name:item.name,
    rows:(engine.history.get(item.id)??[]).map(sample=>{
      const main=mainSamples.get(sample.time),second=secondSamples.get(sample.time)
      return ({
      time:sample.time,x:sample.position[0],y:sample.position[1],z:sample.position[2],
      vx:sample.velocity[0],vy:sample.velocity[1],vz:sample.velocity[2],speed:length(sample.velocity),
      ax:sample.acceleration?.[0],ay:sample.acceleration?.[1],az:sample.acceleration?.[2],
      omega:sample.angularVelocity?length(sample.angularVelocity):undefined,kinetic:.5*item.mass*length(sample.velocity)**2,
      gravity:-item.mass*dot(engine.scene.gravity,sample.position),
      fx:sample.acceleration?sample.acceleration[0]*item.mass:undefined,fy:sample.acceleration?sample.acceleration[1]*item.mass:undefined,
      fz:sample.acceleration?sample.acceleration[2]*item.mass:undefined,
      distancePrimary:main?length(subtract(main.position,sample.position)):undefined,
      speedPrimary:main?length(subtract(main.velocity,sample.velocity)):undefined,
      speedSecondary:second?length(subtract(second.velocity,sample.velocity)):undefined,
      ...inductionMeasurements(engine.scene,sample.time),
    })}),
  }))}/>
}
