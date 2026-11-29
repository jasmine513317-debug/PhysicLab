import { useEffect,useRef,useState } from 'react'
import { ApparatusViewport } from './ApparatusViewport'
import { opticalModel,opticalScale,pulleyAssembly,slitModel } from './apparatusModels'
import { BuilderLayout,NumberField,readNumber } from './BuilderControls'
import { interference,opticalKinds,opticalLabels,tackle,traceRays,type Optics,type Tackle } from './schoolBuilders'

export function OpticsBuilder({model,change}:{model:Optics;change:(model:Optics)=>void}) {
  const [tab,setTab]=useState<'rays'|'slits'>('rays')
  const [kind,setKind]=useState<Optics['elements'][number]['kind']>('convex')
  const [selected,select]=useState('')
  const [probe,setProbe]=useState(0)
  const dragOptics=useRef({position:0,scale:1})
  const item=model.elements.find(p=>p.id===selected)
  const rays=traceRays(model)
  const fringe=Array.from({length:401},(_,i)=>interference(model,(i-200)*.00005))
  const field=(key:Exclude<keyof Optics,'elements'>,label:string,min:number,max:number)=>
    <NumberField key={key} label={label} min={min} max={max} value={model[key]} change={value=>change({...model,[key]:value})}/>
  function update(patch:Partial<NonNullable<typeof item>>) {change({...model,elements:model.elements.map(p=>p.id===selected?{...p,...patch}:p)})}
  return <BuilderLayout stage={<>
    <div className="builder-tools" role="group" aria-label="实验模式">
      <button className="button compact" aria-pressed={tab==='rays'} onClick={()=>setTab('rays')}>几何光路</button>
      <button className="button compact" aria-pressed={tab==='slits'} onClick={()=>setTab('slits')}>双缝干涉</button>
    </div>
    {tab==='rays'?<><ApparatusViewport key="rays" model={opticalModel(model)} label="三维光路装置"
      targets={model.elements.map((element,index)=>({
        id:element.id,label:(index+1)+' · '+opticalLabels[element.kind]+'位置',axis:'x',
        point:[-9+opticalScale(model)*(element.x+model.distance),-1.1,0],
        range:{min:.1,max:20,value:element.x},active:selected===element.id,
        start:()=>{select(element.id);dragOptics.current={position:element.x,scale:opticalScale(model)}},
        move:delta=>{
          const {position,scale}=dragOptics.current
          const x=Math.round(Math.max(.1,Math.min(20,position+delta/scale))*1000)/1000
          change({...model,elements:model.elements.map(p=>p.id===element.id?{...p,x}:p)})
        },
      }))}/><p className="apparatus-hint">沿光学导轨拖动蓝圈移动元件，也可用方向键微调。光路和参数会同步更新。</p></>:<>
      <ApparatusViewport key="slits" model={slitModel(model,probe)} label="三维双缝实验装置"/><svg className="builder-diagram" viewBox="0 0 800 420" role="img" aria-label="双缝干涉相对光强分布和条纹">
      <path d="M40 255 H760 M40 255 V75" stroke="#6c8199" fill="none"/>
      <polyline points={fringe.map((intensity,i)=>(40+i*1.8)+','+(255-intensity*170)).join(' ')} fill="none" stroke="#91d9fb" strokeWidth="2"/>
      {fringe.map((intensity,i)=><rect x={40+i*1.8} y="275" width="1.85" height="42" key={i} fill="#afdfff" opacity={intensity}/>)}
      <line x1={400+probe*36} x2={400+probe*36} y1="75" y2="323" stroke="#ffc482" strokeDasharray="4 4"/>
      <text x="40" y="345">−10 mm</text><text x="400" y="345" textAnchor="middle">0</text><text x="760" y="345" textAnchor="end">10 mm</text>
      <text x="42" y="61">相对光强</text>
    </svg></>}
  </>} settings={tab==='rays'?<>
    <section><h2>点光源</h2>{field('distance','光源距原点 (m)',.1,12)}{field('height','光源高度 (m)',-2,2)}</section>
    <section><h2>光学元件</h2><label className="builder-field">元件类型<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}>
      {opticalKinds.map(k=><option key={k} value={k}>{opticalLabels[k]}</option>)}
    </select></label><button className="button compact" disabled={model.elements.length>=16} onClick={()=>{
      const id=crypto.randomUUID()
      const x=Array.from({length:40},(_,i)=>(i+1)/2).find(x=>!model.elements.some(p=>Math.abs(p.x-x)<.1))??1
      change({...model,elements:[...model.elements,{id,kind,x,size:.65,focus:1}]});select(id)
    }}>添加光学元件</button>
    <label className="builder-field">选中光学元件<select value={selected} onChange={e=>select(e.target.value)}><option value="">选择元件</option>
      {model.elements.map((p,i)=><option key={p.id} value={p.id}>{i+1} · {opticalLabels[p.kind]}</option>)}
    </select></label>
    {item&&<><NumberField label="轴向位置 (m)" value={item.x} min={.1} max={20} change={x=>update({x})}/>
      <NumberField label="有效半高 (m)" value={item.size} min={.05} max={4} change={size=>update({size})}/>
      {(item.kind==='convex'||item.kind==='concave')&&<NumberField label="焦距绝对值 (m)" value={item.focus} min={.1} max={12} change={focus=>update({focus})}/>}
      <button className="button compact" onClick={()=>{change({...model,elements:model.elements.filter(p=>p.id!==selected)});select('')}}>移除光学元件</button>
    </>}
    </section>
  </>:<section><h2>双缝与光屏</h2>{field('wavelength','波长 (nm)',380,750)}{field('slitGap','两缝中心距 (mm)',.05,2)}{field('slitWidth','单缝宽度 (mm)',.005,.04)}{field('screenDistance','光屏距离 (m)',.2,5)}
    <label className="builder-field">测量位置 (mm)<input type="range" min="-10" max="10" step=".01" value={probe} onChange={e=>setProbe(+e.target.value)}/></label>
  </section>} readings={tab==='rays'?<>
    <p>近轴薄透镜模型。光线从左向右传播，超出有效口径时被截断。</p>
    <dl><dt>到达光屏的光线</dt><dd>{rays.filter(ray=>ray.hit).length} / {rays.length}</dd>
      <dt>落点高度</dt><dd>{rays.flatMap(ray=>ray.hit?[readNumber(ray.hit.y,'m')]:[]).join(' · ')||'—'}</dd></dl>
  </>:<>
    <p>等宽双缝的夫琅禾费模型。条纹叠加在单缝衍射包络内。</p>
    <dl><dt>近轴条纹间距</dt><dd>{readNumber(model.wavelength*model.screenDistance/model.slitGap*.001,'mm')}</dd>
      <dt>测量位置</dt><dd>{readNumber(probe,'mm')}</dd><dt>相对光强</dt><dd>{readNumber(interference(model,probe*.001))}</dd></dl>
  </>}/>
}

export function PulleyBuilder({model,change}:{model:Tackle;change:(model:Tackle)=>void}) {
  const [time,setTime]=useState(0)
  const [running,setRunning]=useState(false)
  const [trails,setTrails]=useState(true)
  const dragStart=useRef(0)
  const state=tackle(model,time)
  const assembly=pulleyAssembly(model,time,trails)
  function moveWeight(delta:number,ratio:number) {
    const initialTravel=Math.max(-state.travelLimit,Math.min(state.travelLimit,dragStart.current+delta/1.6/ratio))
    setTime(0)
    change({...model,initialTravel})
  }
  const start=()=>{dragStart.current=state.loadTravel;setRunning(false)}
  const maxTime=state.maxTime
  useEffect(()=>{
    if(!running)return
    let frame=0,start:number|undefined
    function tick(now:number){
      start??=now-time*1000
      const next=(now-start)/1000
      setTime(Math.min(next,maxTime))
      if(next>=maxTime)setRunning(false)
      else frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  // Continue from the time at the start of this playback segment.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[running,maxTime])
  function update(patch:Partial<Tackle>){setRunning(false);setTime(0);change({...model,...patch})}
  return <BuilderLayout stage={<>
    <div className="builder-tools"><button className="button compact primary" disabled={time>=maxTime} onClick={()=>setRunning(!running)}>{running?'暂停':'运行'}</button>
      <button className="button compact" disabled={running||time>=maxTime} onClick={()=>setTime(Math.min(time+1/60,maxTime))}>单步</button>
      <button className="button compact" onClick={()=>{setRunning(false);setTime(0)}}>重置</button>
      <button className="button compact" aria-pressed={trails} onClick={()=>setTrails(!trails)}>运动轨迹</button></div>
    <ApparatusViewport model={assembly.model} label="三维组合滑轮组装置" targets={[
      {id:'load',label:'载荷位置',point:assembly.load,start,move:delta=>moveWeight(delta,1),
        range:{min:-state.travelLimit,max:state.travelLimit,value:state.loadTravel}},
      {id:'effort',label:'配重位置',point:assembly.effort,start,move:delta=>moveWeight(delta,-state.supports),
        range:{min:-.68,max:.68,value:-state.effortTravel}},
      ...(!model.moving?[]:[
        {id:'fixed',label:'绳端固定在支架',point:assembly.fixed,active:model.anchor==='fixed',activate:()=>{if(model.anchor!=='fixed')update({anchor:'fixed'})}},
        {id:'moving',label:'绳端固定在动滑轮组',point:assembly.moving,active:model.anchor==='moving',activate:()=>{if(model.anchor!=='moving')update({anchor:'moving'})}},
      ]),
    ]}/>
    <p className="apparatus-hint">拖动蓝圈调整挂重位置，两端会随绳长约束联动。选中挂重后也可用方向键微调。重新运行从新位置静止释放。</p>
  </>} settings={<>
    <section><h2>绳路与滑轮</h2><label className="builder-field">动滑轮数量<select value={model.moving} onChange={e=>update({moving:+e.target.value})}>
      {[0,1,2,3,4].map(n=><option value={n} key={n}>{n}</option>)}
    </select></label>
    {model.moving>0&&<label className="builder-field">轻绳固定端<select value={model.anchor} onChange={e=>update({anchor:e.target.value as Tackle['anchor']})}>
      <option value="fixed">固定支架</option><option value="moving">动滑轮组</option>
    </select></label>}</section>
    <section><h2>载荷与配重</h2><NumberField label="载荷质量 (kg)" min={.1} max={100} value={model.load} change={load=>update({load})}/>
      <NumberField label="配重质量 (kg)" min={.1} max={100} value={model.effort} change={effort=>update({effort})}/>
      <NumberField label="重力加速度 (m/s²)" min={0} max={20} value={model.gravity} change={gravity=>update({gravity})}/></section>
  </>} readings={<>
    <p>理想轻绳和无摩擦滑轮。承重绳段保持竖直，配重与载荷的位移满足绳长约束。偶数承重绳段时，顶部增设一个只改变拉绳方向的定滑轮。</p>
    <dl><dt>承重绳段 / 理想省力比</dt><dd>{state.supports} / {state.supports}:1</dd>
      <dt>绳张力</dt><dd>{readNumber(state.tension,'N')}</dd><dt>载荷加速度（向上为正）</dt><dd>{readNumber(state.acceleration,'m/s²')}</dd>
      <dt>载荷位移</dt><dd>{readNumber(state.loadTravel,'m')}</dd><dt>配重位移（向上为正）</dt><dd>{readNumber(-state.effortTravel,'m')}</dd><dt>模拟时间</dt><dd>{readNumber(time,'s')}</dd></dl>
    {time>=maxTime&&<p role="status">配重到达画布行程边界。</p>}
  </>}/>
}
