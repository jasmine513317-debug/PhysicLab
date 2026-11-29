import type { ReactNode } from 'react'
export function BuilderLayout({stage,settings,readings}:{stage:ReactNode;settings:ReactNode;readings:ReactNode}) {
  return <div className="builder-layout">
    <div className="builder-main"><section className="astronomy-stage" aria-label="实验画布">{stage}</section>
      <section className="astronomy-analysis builder-readings" aria-label="实时读数"><h2>实时读数</h2>{readings}</section>
    </div>
    <aside className="astronomy-sidebar builder-settings" aria-label="模型设置">{settings}</aside>
  </div>
}

export function NumberField({label,value,min,max,change}:{label:string;value:number;min:number;max:number;change:(value:number)=>void}) {
  return <label className="builder-field">{label}
    <input key={value} type="number" step="any" min={min} max={max} defaultValue={value}
      onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
      onBlur={e=>{
        const n=e.currentTarget.valueAsNumber
        if(Number.isFinite(n)&&n>=min&&n<=max)change(n)
        else e.currentTarget.value=String(value)
      }}/>
  </label>
}

export function readNumber(value:number|undefined,unit='') {
  return value===undefined?'—':String(Number(value.toPrecision(5)))+(unit?' '+unit:'')
}
