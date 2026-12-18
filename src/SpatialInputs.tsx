import type { Vec3 } from './spatialPhysics'

const axis=['X','Y','Z'] as const

// Number inputs for the 3D inspector. They commit on blur or Enter and revert invalid entries.
export function VectorInput({label,value,commit}:{label:string;value:Vec3;commit:(vector:Vec3)=>void}) {
  return <fieldset className="spatial-vector"><legend>{label}</legend>
    {axis.map((name,i)=><label key={name}>{name}<input aria-label={label+' '+name} type="number" step="any" key={value[i]} defaultValue={value[i]} onBlur={e=>{
      if(e.target.value.trim()===''||!Number.isFinite(e.target.valueAsNumber)) {e.target.value=String(value[i]);return}
      if(e.target.valueAsNumber===value[i])return
      const next=[...value] as Vec3
      next[i]=e.target.valueAsNumber
      commit(next)
    }} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></label>)}
  </fieldset>
}

export function DimensionField({label,value,commit,min=.002,max}:{label:string;value:number;commit:(value:number)=>void;min?:number;max?:number}) {
  return <label>{label}<input key={value} type="number" min={min} max={max} step="any" defaultValue={value}
    onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{
      const input=e.currentTarget
      if(!Number.isFinite(input.valueAsNumber)||!input.validity.valid)input.value=String(value)
      else if(input.valueAsNumber!==value)commit(input.valueAsNumber)
    }}/></label>
}
