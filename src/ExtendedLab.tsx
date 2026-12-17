import { ControlRail } from './ControlRail'
import { useEffect, useId, useMemo, useState } from 'react'
import { runFixedSolver } from './simulation'
import { ExperimentData,type Variable } from './ExperimentData'
import { Download, Pause, Play, RotateCcw, Save, StepForward } from 'lucide-react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { createExtendedExperiment, extendedSchema, extendedTemplates, extensionUrl, particleTemplates,particleTemplateUrl,type ExtendedExperiment,type StandardScene,type StandardExtension,type Extension, type GravityBody } from './extended-experiments'
import { BuilderLab } from './BuilderLab'
import { ExtendedSimulation, extendedCsv, pendulumPeriods } from './extended-physics'
import { ExtendedCanvas } from './ExtendedCanvas'
import { DataDock } from './DataDock'
import { ApparatusViewport } from './ApparatusViewport'
import { extendedApparatus } from './extendedApparatus'
import { loadExtended, saveExtended } from './repository'
import { downloadText } from './download'
import { appUrl } from './routes'
import { formatNumber } from './numberFormat'
import './astronomy.css'
import './extended.css'
import { buoyancyValues,leverValues,pulleyValues,thinLens } from './schoolMechanics'

type Field=readonly [key:string,label:string,unit:string,min:number,max:number]
const fields:Record<StandardExtension,readonly Field[]>={
  'thin-lens':[['focus','焦距','m',.1,2],['distance','物距','m',.05,8],['height','物高','m',.03,.5]],
  pulley:[['left','左侧质量','kg',.1,20],['right','右侧质量','kg',.1,20],['gravity','重力加速度','m/s²',0,20]],
  lever:[['left','左侧质量','kg',.1,20],['right','右侧质量','kg',.1,20],['armLeft','左力臂','m',.1,2],['armRight','右力臂','m',.1,2],['gravity','重力加速度','m/s²',0,20]],
  buoyancy:[['density','液体密度','kg/m³',100,5000],['blockDensity','方块密度','kg/m³',100,5000],['side','方块边长','m',.05,.5],['depth','初始中心深度','m',0,1],['gravity','重力加速度','m/s²',0,20],['drag','线性阻力系数','kg/s',0,20]],
  pendulum:[['length','摆长','m',.05,30],['mass','摆球质量','kg',.001,1000],['gravity','重力加速度','m/s²',0,100],['angle','初始角度','°',-179,179],['angularSpeed','初始角速度','rad/s',-30,30]],
  particle:[['mass','粒子质量','kg',1e-32,100],['charge','电荷量','C',-10,10],['ex','电场 X','V/m',-100,100],['ey','电场 Y','V/m',-100,100],['bz','磁场 Z','T',-10,10],['vx','初速度 X','m/s',-1e7,1e7],['vy','初速度 Y','m/s',-1e7,1e7],
    ['gap','轴向加速区长度','m',0,100],['gravity','向下重力加速度','m/s²',0,100]],
  hall:[['current','纵向电流','A',-5,5],['field','垂直磁场','T',-10,10],['density','载流子浓度','m⁻³',1e19,1e30],['thickness','元件厚度','m',.000001,.05]],
  rc:[['voltage','电源电压','V',-100,100],['resistance','电阻','Ω',10,100000],['capacitance','电容','µF',1,10000],['initialVoltage','电容初始电压','V',-100,100]],
  'double-pendulum':[['length1','第一摆长','m',.1,10],['length2','第二摆长','m',.1,10],['mass1','第一摆球质量','kg',.05,50],['mass2','第二摆球质量','kg',.05,50],
    ['gravity','重力加速度','m/s²',0,30],['angle1','第一摆初始角度','°',-180,180],['angle2','第二摆初始角度','°',-180,180],
    ['speed1','第一摆初始角速度','rad/s',-10,10],['speed2','第二摆初始角速度','rad/s',-10,10],['perturbation','对照组第二摆角扰动','°',0,5]],
  induction:[['area','回路面积','m²',.001,10],['field','初始磁场','T',-10,10],['slope','磁场变化率','T/s',-10,10],
    ['angle','磁场与回路法线夹角','°',-180,180],['resistance','回路电阻','Ω',.1,100000]],
  'three-body':[['perturbation','对照组天体 3 的 X 位移','AU',0,.5]],
  'gravity-assist':[['measurementRadius','飞掠测量半径','AU',.005,2]],
}
const bodyFields=[
  ['mass','质量','M☉',1e-15,10],['x','位置 X','AU',-20,20],['y','位置 Y','AU',-20,20],
  ['vx','初速度 X','AU/年',-100,100],['vy','初速度 Y','AU/年',-100,100],
] as const satisfies readonly (Field & readonly [keyof GravityBody,string,string,number,number])[]
const descriptions:Record<StandardExtension,string>={
  'thin-lens':'近轴薄透镜模型。虚像由折射光线的反向延长线确定。物体位于焦点时，出射光平行。',
  pulley:'两侧挂重通过不可伸长的轻绳绕过理想定滑轮。左侧向上为位移正方向。',
  lever:'轻质刚杆绕固定支点转动，两端挂重作为质点。平衡时两侧重力矩大小相同。',
  buoyancy:'保持方块竖直，根据排开液体的体积计算浮力，阻力采用线性近似。水面高度固定。',
  pendulum:'理想点质量摆。周期测量取同方向经过最低点的时间间隔。',
  particle:'二维非相对论模型，叠加洛伦兹力与重力。设定加速区长度后，轴向电场仅在该区间作用。长度为零表示均匀轴向电场。',
  hall:'单一载流子、均匀磁场的稳态霍尔模型。切换电子与空穴可比较横向电压的极性。',
  rc:'理想直流电源、单电阻和电容。运行时开关在恒定电压源与放电回路之间切换。',
  'double-pendulum':'两个理想点质量由轻杆连接。四阶积分以半步长结果检查数值误差。两条轨迹的差距接近步长误差时，当前结果不足以判断初值敏感性。',
  induction:'固定单匝回路。均匀磁场在 10 秒内线性变化。忽略自感和磁场反馈，断开回路时仍有感应电动势。',
  'three-body':'平面中的三个牛顿点质量。近距离自动缩小积分步长，任意一对距离接近 0.002 AU 时暂停。天体大小仅用于标记。',
  'gravity-assist':'恒星、行星和航天器共同参与牛顿引力计算。进出同一行星距离时采样，比动能按各参考系的相对速度计算。轨迹为教学场景。',
}

function number(value:number|undefined,digits=4) {
  if(value===undefined||!Number.isFinite(value))return '—'
  if(value!==0&&(Math.abs(value)<.001||Math.abs(value)>=100000))return value.toExponential(3)
  return String(Number(value.toFixed(digits)))
}

function FieldInput({field,value,change}:{field:Field;value:number;change:(value:number)=>void}) {
  const [,label,unit,min,max]=field
  const id=useId(),[error,setError]=useState(false),display=formatNumber(value)
  return <div className="astronomy-field"><label htmlFor={id}>{label} <small>{unit}</small></label>
    <input id={id} key={value} type="number" step="any" min={min} max={max} defaultValue={display} aria-invalid={error}
      aria-describedby={error?id+'-error':undefined} onChange={()=>setError(false)} onKeyDown={event=>{if(event.key==='Enter')event.currentTarget.blur()}}
      onBlur={event=>{
        const next=event.currentTarget.valueAsNumber
        if(!Number.isFinite(next)||next<min||next>max){setError(true);return}
        if(next!==Number(display))change(next)
      }}/>{error&&<small id={id+'-error'} className="astronomy-field-error">请输入 {min} 至 {max} {unit}。</small>}
  </div>
}

function readings(engine:ExtendedSimulation):[string,string][] {
  const {scene,current}=engine
  switch(scene.extension) {
    case 'thin-lens':{
      const value=thinLens(scene.settings)
      return [['成像类型',!value?'出射光平行':value.image>0?'倒立实像':'正立虚像'],['像距',value?number(value.image)+' m':'无穷远'],['放大率',number(value?.magnification)]]
    }
    case 'pulley':{
      const value=pulleyValues(scene.settings)
      return [['左侧向上加速度',number(value.acceleration)+' m/s²'],['轻绳张力',number(value.tension)+' N'],['左侧位移',number(current.y)+' m']]
    }
    case 'lever':{
      const value=leverValues(scene.settings,current.angle)
      return [['左侧力矩',number(value.leftTorque)+' N·m'],['右侧力矩',number(value.rightTorque)+' N·m'],['合力矩',number(value.leftTorque-value.rightTorque)+' N·m']]
    }
    case 'buoyancy':{
      const value=buoyancyValues(scene.settings,current.y)
      const weight=value.mass*scene.settings.gravity
      return [['排液体积',number(value.volume)+' m³'],['浮力',number(value.force)+' N'],['重力',number(weight)+' N'],['合力（向上为正）',number(value.force-weight-scene.settings.drag*current.vy)+' N']]
    }
    case 'pendulum': {
      const periods=pendulumPeriods(scene.settings)
      return [['实测摆动周期',number(engine.measuredPeriod)+' s'],['小角度周期',number(periods.smallAngle)+' s'],
        ['有限振幅理论周期',number(periods.finiteAmplitude)+' s'],['机械能',number(current.energy)+' J']]
    }
    case 'particle': {
      const {mass,charge,bz,ex,ey,vx,vy}=scene.settings,frequency=Math.abs(charge*bz/mass)
      const radius=frequency&&ex===0&&ey===0?Math.hypot(vx,vy)/frequency:undefined
      return [['速率',number(Math.hypot(current.vx,current.vy))+' m/s'],['动能',number(current.energy)+' J'],
        ['回旋半径（纯磁场）',number(radius)+' m'],['回旋频率',number(frequency/(2*Math.PI))+' Hz']]
    }
    case 'hall':return [['霍尔电压',number(current.voltage)+' V'],['纵向电流',number(scene.settings.current)+' A'],['载流子',scene.settings.carrier==='electron'?'电子':'空穴']]
    case 'rc': {
      const ideal=current.sourceVoltage+(engine.rcStartVoltage-current.sourceVoltage)/Math.E
      return [['电容电压',number(current.voltage)+' V'],['电流',number(current.current*1000)+' mA'],['时间常数 RC',number(engine.timeConstant())+' s'],
        ['一倍时间常数理论电压',number(ideal)+' V'],['一倍时间常数实测电压',number(engine.rcTauVoltage)+' V']]
    }
    case 'double-pendulum': {
      const sample=current.doublePendulum!
      return [['第二摆球与对照组的距离',number(sample.divergence)+' m'],['半步长轨迹差',number(sample.resolutionError)+' m'],
        ['机械能',number(sample.energy)+' J'],['归一化能量漂移',number(100*sample.energyDrift)+'%']]
    }
    case 'induction': {
      const sample=current.induction!
      return [['磁感应强度',number(sample.field)+' T'],['磁通量',number(sample.flux)+' Wb'],
        ['感应电动势',number(sample.emf)+' V'],['感应电流',number(sample.current)+' A']]
    }
    case 'three-body':
    case 'gravity-assist': {
      const sample=current.gravity!
      const rows:[string,string][]=[
        ['质心坐标',number(sample.center.x)+'，'+number(sample.center.y)+' AU'],
        ['总能量',number(sample.energy)+' M☉·AU²/年²'],['归一化能量漂移',number(100*sample.energyDrift)+'%'],
        ['总线动量漂移',number(sample.momentumDrift)+' M☉·AU/年'],['总角动量漂移',number(sample.angularMomentumDrift)+' M☉·AU²/年'],
      ]
      return scene.extension==='three-body'?[
        ['天体 3 与对照组的距离',number(sample.divergence)+' AU'],['任意两天体最小距离',number(engine.gravity!.minimumDistance)+' AU'],...rows,
      ]:[
        ['行星与航天器最近距离',number(engine.gravity!.minimumDistance)+' AU'],...rows,
      ]
    }
  }
}

type Series=readonly [dataKey:string,name:string,axis?:'right']
const charts:Record<Exclude<StandardExtension,'thin-lens'>,{title:string;series:readonly Series[]}>={
  pulley:{title:'左侧挂重位移',series:[['y','位移（m）']]},
  lever:{title:'杆的转角',series:[['angleDeg','转角（°）']]},
  buoyancy:{title:'方块中心高度',series:[['y','相对水面高度（m）']]},
  pendulum:{title:'摆角随时间变化',series:[['angleDeg','摆角（°）']]},
  particle:{title:'速度分量随时间变化',series:[['vx','X 速度（m/s）'],['vy','Y 速度（m/s）']]},
  hall:{title:'霍尔电压',series:[['voltage','横向电压（V）']]},
  rc:{title:'电压与电流',series:[['voltage','电容电压（V）'],['currentMa','电流（mA）','right']]},
  'double-pendulum':{title:'初值敏感性与步长误差',series:[['divergence','对照组分离距离（m）'],['resolutionError','半步长轨迹差（m）']]},
  induction:{title:'磁通量与感应电动势',series:[['flux','磁通量（Wb）'],['emf','感应电动势（V）','right']]},
  'three-body':{title:'三体轨迹差与能量漂移',series:[['divergence','天体 3 分离距离（AU）'],['energyDrift','归一化能量漂移（%）','right']]},
  'gravity-assist':{title:'航天器相对速度',series:[['starSpeed','恒星系（km/s）'],['planetSpeed','行星系（km/s）']]},
}

function SampleChart({engine,focusSample}:{engine:ExtendedSimulation;focusSample?:{time:number;unit:string}}) {
  const [variables,setVariables]=useState(false)
  if(engine.scene.extension==='thin-lens')return null
  const chart=charts[engine.scene.extension],unit=engine.gravity?' 年':' s'
  const history=engine.history.at(-1)===engine.current?engine.history:[...engine.history,engine.current]
  const stride=Math.max(1,Math.ceil(history.length/500))
  const normalized=history.map(sample=>({
      time:sample.time,angleDeg:sample.angle*180/Math.PI,vx:sample.vx,vy:sample.vy,voltage:sample.voltage,currentMa:sample.current*1000,
      divergence:sample.doublePendulum?.divergence??sample.gravity?.divergence,resolutionError:sample.doublePendulum?.resolutionError,
      flux:sample.induction?.flux,emf:sample.induction?.emf,energyDrift:sample.gravity&&sample.gravity.energyDrift*100,
      starSpeed:sample.gravity?.starSpeed,planetSpeed:sample.gravity?.planetSpeed,
      x:sample.x,y:sample.y,energy:sample.energy,
    }))
  const data=normalized.filter((_,index)=>index%stride===0||index===history.length-1)
  const descriptors:Variable[]=chart.series.map(([key,name])=>{
    const match=name.match(/^(.*)（(.*)）$/)
    return [key,match?.[1]??name,match?.[2]??'',key==='energyDrift'||key==='resolutionError'?'误差':undefined]
  })
  return <section className="astronomy-analysis" aria-label="扩展实验图表">
    <h2>{chart.title}</h2>
    <button className="button compact" onClick={()=>setVariables(!variables)} aria-expanded={variables}>变量分析</button>
    {(variables||focusSample)&&<ExperimentData title={engine.scene.title} focusSample={focusSample} variables={[[ 'time','模拟时间',unit.trim()],...descriptors,
      ...(engine.scene.extension==='particle'?[['x','X 坐标','m'],['y','Y 坐标','m'],['energy','动能','J']] as Variable[]:[])]}
      subjects={[{id:engine.scene.id,name:engine.scene.title,rows:normalized}]}/>}
    <div className="extended-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{top:6,right:4,bottom:1,left:6}}>
      <CartesianGrid stroke="var(--line)" vertical={false} strokeDasharray="3 4"/>
      <XAxis dataKey="time" type="number" domain={[data[0].time,data.at(-1)!.time||engine.dt]} tickFormatter={value=>number(value)+unit} tick={{fill:'var(--dim)',fontSize:10}}/>
      <YAxis yAxisId="left" width={48} tickFormatter={value=>number(value,2)} tick={{fill:'var(--dim)',fontSize:10}}/>
      {chart.series.some(([, ,axis])=>axis==='right')&&<YAxis yAxisId="right" orientation="right" width={48} tickFormatter={value=>number(value,2)} tick={{fill:'var(--dim)',fontSize:10}}/>}
      <Tooltip labelFormatter={time=>number(Number(time))+unit} formatter={value=>number(Number(value))} contentStyle={{background:'var(--raised)',border:'1px solid var(--line-strong)'}}/>
      <Legend wrapperStyle={{fontSize:11}}/>
      {chart.series.map(([dataKey,name,axis],index)=><Line key={dataKey} yAxisId={axis??'left'} dataKey={dataKey} name={name}
        stroke={index===0?'#a6bfff':'#f2c38b'} strokeDasharray={index===0?undefined:'5 3'} dot={false} isAnimationActive={false}/>)}
    </LineChart></ResponsiveContainer></div>
  </section>
}

function FlybyTable({engine,onFocus}:{engine:ExtendedSimulation;onFocus:(time:number)=>void}) {
  const {incoming,outgoing}=engine.gravity!
  const rows=[
    ['恒星系速度（km/s）',incoming?.starSpeed,outgoing?.starSpeed],
    ['行星系速度（km/s）',incoming?.planetSpeed,outgoing?.planetSpeed],
    ['恒星系比动能（km²/s²）',incoming?.starEnergy,outgoing?.starEnergy],
    ['行星系比动能（km²/s²）',incoming?.planetEnergy,outgoing?.planetEnergy],
  ] as const
  return <section className="astronomy-analysis" aria-label="飞掠测量">
    <h2>飞掠前后对比</h2>
    <p className="muted">{outgoing?'已记录进入和离开测量半径的读数。':incoming?'已记录入站，等待航天器离开测量半径。':'等航天器从测量半径外进入，再比较出站读数。'}</p>
    {incoming&&<button type="button" className="button compact" onClick={()=>onFocus(incoming.time)}>查看入站样本</button>}
    {outgoing&&<button type="button" className="button compact" onClick={()=>onFocus(outgoing.time)}>查看出站样本</button>}
    <div className="astronomy-table-wrap"><table>
      <thead><tr><th scope="col">观测量</th><th scope="col">入站</th><th scope="col">出站</th><th scope="col">变化</th></tr></thead>
      <tbody>{rows.map(([label,before,after])=><tr key={label}><th scope="row">{label}</th><td>{number(before)}</td><td>{number(after)}</td>
        <td>{before===undefined||after===undefined?'—':number(after-before)}</td></tr>)}</tbody>
    </table></div>
  </section>
}

export function ExtendedLab({search,extension,active,updateSavedAddress}:{search:string;extension:Extension;active:boolean;updateSavedAddress:(id:string)=>void}) {
  const id=new URLSearchParams(search).get('id')
  const variant=new URLSearchParams(search).get('model')
  const [scene,setScene]=useState<ExtendedExperiment>()
  const [error,setError]=useState('')
  useEffect(()=>{
    let mounted=true
    if(id)void loadExtended(id).then(record=>{
      if(record.extension!==extension)throw new Error('实验链接与保存的类型不符。')
      if(mounted)setScene(record)
    }).catch(reason=>{if(mounted)setError(reason instanceof Error?reason.message:'无法读取实验。')})
    else setScene(createExtendedExperiment(extension,variant))
    return ()=>{mounted=false}
  },[extension,id,variant])
  if(!scene)return <main className="page-width library">{error?<p role="alert" className="error-banner">{error}</p>:<p className="muted">正在打开实验…</p>}</main>
  if(scene.extension==='circuit-builder'||scene.extension==='optics-builder'||scene.extension==='pulley-builder')
    return <BuilderLab key={scene.id} initial={scene} updateSavedAddress={updateSavedAddress}/>
  return <Editor initial={scene} initiallySaved={Boolean(id)} active={active} updateSavedAddress={updateSavedAddress}/>
}

function Editor({initial,initiallySaved,active,updateSavedAddress}:{initial:StandardScene;initiallySaved:boolean;active:boolean;updateSavedAddress:(id:string)=>void}) {
  const [scene,setScene]=useState(initial)
  const [saved,setSaved]=useState(initiallySaved?initial:undefined)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const [running,setRunning]=useState(false)
  const [speed,setSpeed]=useState(1)
  const [generation,reset]=useState(0)
  const [revision,redraw]=useState(0)
  const [planetFrame,setPlanetFrame]=useState(true)
  const [focusedSample,focusSample]=useState<{time:number;unit:string}>()
  const [spatialView,setSpatialView]=useState(false)
  const [spatialTrails,setSpatialTrails]=useState(true)
  const engine=useMemo(()=>new ExtendedSimulation(scene),[scene.settings,scene.extension,generation])
  useEffect(()=>focusSample(undefined),[engine])
  const currentSettings=scene.settings as unknown as Record<string,number>
  const template=extendedTemplates.find(candidate=>candidate.id===scene.extension)!

  useEffect(()=>{
    if(!active){if(running)setRunning(false);return}
    if(!running)return
    return runFixedSolver({dt:engine.dt,step:()=>{engine.step();return !engine.stopped}},
      {speed:speed*engine.rate,maxDelta:.05,maxSteps:240,updated:()=>redraw(value=>value+1),stopped:()=>setRunning(false)})
  },[active,engine,running,speed])

  function updateSetting(key:string,value:number|string|boolean) {
    setRunning(false)
    setScene(current=>extendedSchema.parse({...current,settings:{...current.settings,[key]:value}}) as StandardScene)
  }
  function updateBody(index:number,key:keyof GravityBody,value:number) {
    setRunning(false)
    setScene(current=>{
      if(!('bodies' in current.settings))return current
      const bodies=current.settings.bodies.map((body,offset)=>offset===index?{...body,[key]:value}:body)
      return extendedSchema.parse({...current,settings:{...current.settings,bodies}}) as StandardScene
    })
  }
  async function save() {
    setSaving(true);setError('')
    try {await saveExtended(scene);setSaved(scene);updateSavedAddress(scene.id)}
    catch(reason){setError(reason instanceof Error?reason.message:'无法保存实验。')}
    finally {setSaving(false)}
  }
  const domainHome={
    mechanics:['/lab?template=spring','弹簧振子'],
    electromagnetism:['/lab?domain=electromagnetism','静电实验'],
    astrophysics:['/lab?domain=astrophysics','双体轨道'],
  }[scene.domain]
  const timeUnit=engine.gravity?' 年':' s'
  const staticLens=scene.extension==='thin-lens'
  const domainLabel=staticLens?'光学':{mechanics:'经典力学',electromagnetism:'电磁学',astrophysics:'天体物理'}[scene.domain]

  return <main className="astronomy-lab extended-lab page-width" data-domain={scene.domain}>
    <header className="page-mast">
      <div>
        <p className="page-kicker"><span>PhysicLab</span><i aria-hidden="true"/><span>{domainLabel}</span></p>
        <h1>{scene.title}</h1>
        <p className="page-deck">{descriptions[scene.extension]}</p>
        <label className="astronomy-name">实验名称
          <input aria-label="扩展实验名称" key={scene.title} defaultValue={scene.title} maxLength={100}
            onKeyDown={event=>{if(event.key==='Enter')event.currentTarget.blur()}} onBlur={event=>{
              const title=event.currentTarget.value.trim()
              event.currentTarget.value=title||scene.title
              if(title&&title!==scene.title)setScene(current=>({...current,title}))
            }}/></label>
      </div>
      <dl className="page-meta">
        <div><dt>模型</dt><dd className="meta-text">{template.title}</dd></div>
        {!staticLens&&<div><dt>步长</dt><dd>{engine.gravity?'自适应':'固定'}</dd></div>}
      </dl>
    </header>
    <div className="lab-command">
      <nav className="astronomy-presets rail" aria-label="同领域实验"><ControlRail label="切换模板">
        <span className="rail-label" aria-hidden="true">同领域</span>
        <a className="button compact" href={appUrl(domainHome[0])}>{domainHome[1]}</a>
        {extendedTemplates.filter(item=>item.id!==scene.extension&&(staticLens?item.id==='optics-builder':item.domain===scene.domain&&item.id!=='thin-lens'&&item.id!=='optics-builder')).map(item=><a key={item.id} className="button compact" href={extensionUrl(item.id)}>{item.title}</a>)}
        {scene.domain==='electromagnetism'&&particleTemplates.map(([id,label])=><a key={id} className="button compact" href={particleTemplateUrl(id)}>{label}</a>)}
        {scene.domain==='electromagnetism'&&<a className="button compact" href={appUrl('/lab?template=charged-spring')}>带电弹簧振子</a>}
      </ControlRail></nav>
      <div className="astronomy-actions">
        <button className="button compact" onClick={()=>downloadText(scene.title,'json','application/json',JSON.stringify(scene,null,2))}><Download size={15}/> 导出场景 JSON</button>
        <button className="button compact primary" disabled={saving} onClick={()=>void save()}><Save size={15}/> {saving?'保存中…':saved===scene?'已保存':'保存实验'}</button>
      </div>
    </div>
    {error&&<p className="error-banner" role="alert">{error}</p>}
    <div className="astronomy-workbench">
      <div className="astronomy-main">
        <section className="astronomy-stage" aria-label="实验视图">
          {!staticLens&&<div className="astronomy-toolbar">
            <button className="button primary compact" disabled={Boolean(engine.stopped)} onClick={()=>setRunning(!running)}>{running?<Pause size={15}/>:<Play size={15}/>} {running?'暂停':'运行'}</button>
            <button className="icon framed" aria-label="单步推进" disabled={Boolean(engine.stopped)} onClick={()=>{setRunning(false);engine.step();redraw(value=>value+1)}}><StepForward size={17}/></button>
            <button className="icon framed" aria-label="重置实验" onClick={()=>{setRunning(false);reset(value=>value+1)}}><RotateCcw size={16}/></button>
            <select aria-label="扩展实验播放速度" value={speed} onChange={event=>setSpeed(+event.target.value)}>{[.25,1,2,4,8].map(value=><option key={value} value={value}>{value}×</option>)}</select>
            {scene.extension==='gravity-assist'&&<select aria-label="画布参考系" value={planetFrame?'planet':'star'} onChange={event=>setPlanetFrame(event.target.value==='planet')}>
              <option value="planet">行星参考系</option><option value="star">恒星参考系</option>
            </select>}
            <button className="button compact" disabled={!engine.current.time} onClick={()=>downloadText(scene.title,'csv','text/csv;charset=utf-8',extendedCsv(engine))}><Download size={15}/> 导出数据 CSV</button>
          </div>}
          <div className="apparatus-tools" role="group" aria-label="实验画布模式">
            <button className="button compact" aria-pressed={!spatialView} onClick={()=>setSpatialView(false)}>教学视图</button>
            <button className="button compact" aria-pressed={spatialView} onClick={()=>setSpatialView(true)}>三维装置</button>
            {spatialView&&!staticLens&&!['rc','hall','induction'].includes(scene.extension)&&<button className="button compact" aria-pressed={spatialTrails}
              onClick={()=>setSpatialTrails(value=>!value)}>运动轨迹</button>}
          </div>
          {spatialView?<ApparatusViewport model={extendedApparatus(engine,spatialTrails,planetFrame)} label={template.title+'三维装置'}/>:
            <div className="astronomy-viewport extended-viewport"><ExtendedCanvas engine={engine} revision={revision} planetFrame={planetFrame}/></div>}
          {!staticLens&&<div className="astronomy-status"><span>模拟时间 <output aria-label="扩展实验时间">{number(engine.current.time,6)}{timeUnit}</output></span><span>{engine.gravity?'基准步长':'积分步长'} {number(engine.dt,6)}{timeUnit}</span></div>}
          {engine.stopped&&<p role="status" className="astronomy-stop">{engine.stopped}</p>}
        </section>
      </div>
      <aside className="astronomy-sidebar" aria-label="扩展实验参数">
        <section><h2>初始参数</h2>
          {fields[scene.extension].map(field=><FieldInput key={field[0]} field={field} value={currentSettings[field[0]]??0} change={value=>updateSetting(field[0],value)}/>)}
          {scene.extension==='hall'&&<label className="astronomy-field">载流子<select aria-label="载流子" value={scene.settings.carrier} onChange={e=>updateSetting('carrier',e.target.value)}>
            <option value="electron">电子</option><option value="hole">空穴</option>
          </select></label>}
          {scene.extension==='rc'&&<label className="astronomy-field">初始开关状态<select value={scene.settings.mode} onChange={event=>updateSetting('mode',event.target.value)}>
            <option value="charge">充电</option><option value="discharge">放电</option>
          </select></label>}
          {scene.extension==='induction'&&<label className="astronomy-field">回路状态<select value={scene.settings.closed?'closed':'open'} onChange={event=>updateSetting('closed',event.target.value==='closed')}>
            <option value="closed">闭合</option><option value="open">断开</option>
          </select></label>}
          {'bodies' in scene.settings&&scene.settings.bodies.map((body,index)=>{
            const label=scene.extension==='gravity-assist'?['恒星','行星','航天器'][index]:'天体 '+(index+1)
            return <details key={label} className="extended-body" open={index===2}>
              <summary>{label}</summary>
              <div role="group" aria-label={label} className="astronomy-pair">{bodyFields.map(field=><FieldInput key={field[0]} field={field}
                value={body[field[0]]} change={value=>updateBody(index,field[0],value)}/>)}</div>
            </details>
          })}
        </section>
        {scene.extension==='rc'&&<section><h2>运行时开关</h2><div className="astronomy-add" role="group" aria-label="运行时开关">
          {(['charge','discharge'] as const).map(mode=><button key={mode} className="button compact" aria-pressed={engine.rcMode===mode}
            onClick={()=>{engine.switchCircuit(mode);redraw(value=>value+1)}}>{mode==='charge'?'切换充电':'切换放电'}</button>)}
        </div></section>}
        <section aria-label="测量读数"><h2>测量读数</h2><dl className="astronomy-invariants">{readings(engine).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
      </aside>
    </div>
    {!staticLens&&<DataDock title="实验数据" preferenceKey="extended">
      {scene.extension==='gravity-assist'&&<FlybyTable engine={engine} onFocus={time=>focusSample({time,unit:'年'})}/>}
      <SampleChart engine={engine} focusSample={focusedSample}/>
    </DataDock>}
  </main>
}
