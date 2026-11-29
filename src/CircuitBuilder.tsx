import { useMemo,useState } from 'react'
import { BuilderLayout,NumberField,readNumber } from './BuilderControls'
import { circuitKinds,circuitLabels,pin,solveCircuit,type Circuit,type CircuitPart } from './schoolBuilders'

import { CircuitViewport } from './CircuitViewport'

const pinName=(end:0|1)=>end===0?'A':'B'
type Terminal={id:string;part:CircuitPart;end:0|1}

export function CircuitBuilder({model,change}:{model:Circuit;change:(model:Circuit)=>void}) {
  const [kind,setKind]=useState<CircuitPart['kind']>('battery')
  const [selected,select]=useState('')
  const [first,setFirst]=useState('')
  const [notice,setNotice]=useState('')
  const part=model.parts.find(p=>p.id===selected)
  const result=useMemo(()=>solveCircuit(model),[model])
  const readingById=new Map(result.readings?.map(reading=>[reading.id,reading]))
  const terminals:Terminal[]=model.parts.flatMap(part=>([0,1] as const).map(end=>({id:pin(part.id,end),part,end})))
  const byId=new Map(terminals.map(t=>[t.id,t]))
  function connect(id:string) {
    if(!first){setFirst(id);setNotice('已选端子 '+label(id)+'，请选择另一端。');return}
    setFirst('')
    if(first===id){setNotice('已取消接线。');return}
    if(model.wires.some(([a,b])=>a===first&&b===id||a===id&&b===first)){setNotice('这两个端子已经连接。');return}
    if(model.wires.length>=96){setNotice('已达到 96 根导线的上限。');return}
    change({...model,wires:[...model.wires,[first,id]]});setNotice('导线已连接。')
  }
  function label(id:string) {
    const terminal=byId.get(id)
    return terminal?'元件 '+(model.parts.indexOf(terminal.part)+1)+' '+pinName(terminal.end):'端子'
  }
  function update(patch:Partial<CircuitPart>) {change({...model,parts:model.parts.map(p=>p.id===selected?{...p,...patch}:p)})}
  function add() {
    const n=model.parts.length
    const value=kind==='battery'?6:kind==='lamp'?20:10
    const id=crypto.randomUUID()
    change({...model,parts:[...model.parts,{id,kind,value,closed:true,x:(n%4-1.5)*3.4,y:3-Math.floor(n/4)%3*3,z:n>=12?3:0}]})
    select(id)
  }
  function example() {
    if(model.parts.length)return
    const make=(kind:CircuitPart['kind'],x:number,y:number,value:number):CircuitPart=>({id:crypto.randomUUID(),kind,x,y,z:0,value,closed:true})
    const [battery,resistor,switchPart]=[make('battery',-3,1,6),make('resistor',3,1,12),make('switch',0,-2,1)]
    change({parts:[battery,resistor,switchPart],wires:[[pin(battery.id,0),pin(resistor.id,0)],[pin(resistor.id,1),pin(switchPart.id,1)],[pin(switchPart.id,0),pin(battery.id,1)]]})
    select(resistor.id)
  }
  return <BuilderLayout stage={<CircuitViewport model={model} selected={selected} first={first} select={select} connect={connect}
    lampOn={id=>Math.abs(readingById.get(id)?.power??0)>.001}
    move={(id,[x,y,z])=>change({...model,parts:model.parts.map(p=>p.id===id?{...p,x,y,z}:p)})}/>
  } settings={<>
    <section><h2>元件库</h2><label className="builder-field">元件类型<select value={kind} onChange={e=>setKind(e.target.value as CircuitPart['kind'])}>
      {circuitKinds.map(k=><option key={k} value={k}>{circuitLabels[k]}</option>)}
    </select></label><div className="builder-buttons"><button className="button compact" disabled={model.parts.length>=24} onClick={add}>添加元件</button>
      {!model.parts.length&&<button className="button compact" onClick={example}>载入串联示例</button>}</div></section>
    {model.parts.length>0&&<section><h2>编辑元件</h2>
      <label className="builder-field">选中元件<select value={selected} onChange={e=>select(e.target.value)}><option value="">选择元件</option>
        {model.parts.map((p,i)=><option key={p.id} value={p.id}>{i+1} · {circuitLabels[p.kind]}</option>)}
      </select></label>
      {part&&<>
        {(part.kind==='battery'||part.kind==='resistor'||part.kind==='lamp')&&<NumberField label={part.kind==='battery'?'电压 (V)':'阻值 (Ω)'} value={part.value} min={.01} max={1e5} change={value=>update({value})}/>}
        {part.kind==='switch'&&<label><input type="checkbox" checked={part.closed} onChange={e=>update({closed:e.target.checked})}/> 闭合开关</label>}
        <div className="builder-columns">{(['x','y','z'] as const).map(axis=><NumberField key={axis} label={axis.toUpperCase()} value={part[axis]} min={axis==='z'?-4:-8} max={axis==='z'?4:8} change={value=>update({[axis]:value})}/>)}</div>
        <NumberField label="绕 Y 轴转角 (°)" value={part.rotation??0} min={-180} max={180} change={rotation=>update({rotation})}/>
        <button className="button compact" onClick={()=>{
          const removed=new Set([pin(part.id,0),pin(part.id,1)])
          change({parts:model.parts.filter(p=>p.id!==part.id),wires:model.wires.filter(([a,b])=>!removed.has(a)&&!removed.has(b))})
          select('');setFirst('');setNotice('元件及其导线已移除。')
        }}>移除元件</button>
      </>}
    </section>}
    {terminals.length>0&&<section><h2>接线</h2><label className="builder-field">选择导线端子<select value="" onChange={e=>connect(e.target.value)}>
      <option value="">{first?'选择另一端':'选择起点'}</option>{terminals.map(t=><option key={t.id} value={t.id}>{label(t.id)}</option>)}
    </select></label><p role="status">{notice||'依次点选两个端子即可连接。'}</p>
      {model.wires.map(([a,b],i)=><div className="builder-wire" key={a+b}><span>{label(a)} ↔ {label(b)}</span><button className="button compact" aria-label={'移除导线 '+(i+1)} onClick={()=>change({...model,wires:model.wires.filter((_,index)=>i!==index)})}>移除</button></div>)}
    </section>}
  </>} readings={'error' in result?<p role="alert">{result.error}</p>:!model.parts.length?<p>接入元件后查看各端电压和电流。</p>:<>
    <p>电压按 A 对 B 计，电流以 A 流向 B 为正。未形成共同参考电位时显示「—」。</p>
    <table><thead><tr><th>元件</th><th>电压</th><th>电流</th><th>功率</th></tr></thead><tbody>
      {result.readings.map((r,i)=><tr key={r.id}><th scope="row">{i+1} · {circuitLabels[model.parts[i].kind]}</th><td>{readNumber(r.voltage,'V')}</td><td>{readNumber(r.current,'A')}</td><td>{readNumber(r.power,'W')}</td></tr>)}
    </tbody></table>
  </>}/>
}
