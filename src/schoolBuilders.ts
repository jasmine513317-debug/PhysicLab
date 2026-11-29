import { z } from 'zod'

const bounded=(minimum:number,maximum:number)=>z.number().min(minimum).max(maximum)
export const circuitKinds=['battery','resistor','switch','lamp','ammeter','voltmeter'] as const
export const circuitLabels={battery:'直流电源',resistor:'电阻',switch:'开关',lamp:'灯泡（定阻）',ammeter:'理想电流表',voltmeter:'理想电压表'}
const part=z.object({id:z.string().min(1),kind:z.enum(circuitKinds),value:bounded(.01,1e5),closed:z.boolean(),x:bounded(-8,8),y:bounded(-8,8),z:bounded(-4,4),rotation:bounded(-180,180).optional()})
export const circuitSettings=z.object({parts:z.array(part).max(24),wires:z.array(z.tuple([z.string(),z.string()])).max(96)}).superRefine(({parts,wires},ctx)=>{
  const ids=new Set(parts.map(p=>p.id))
  const pins=new Set(parts.flatMap(p=>[pin(p.id,0),pin(p.id,1)]))
  if(ids.size!==parts.length||wires.some(([a,b])=>a===b||!pins.has(a)||!pins.has(b)))ctx.addIssue({code:'custom',message:'电路含无效元件或接线。'})
})
export type Circuit=z.infer<typeof circuitSettings>
export type CircuitPart=z.infer<typeof part>
export function pin(id:string,end:0|1){return id+':'+end}

export function solveCircuit({parts,wires}:Circuit) {
  const parent=new Map(parts.flatMap(p=>[0,1].map(end=>{const id=pin(p.id,end as 0|1);return [id,id] as const})))
  function root(id:string):string {
    const next=parent.get(id)!
    if(next===id)return id
    const result=root(next);parent.set(id,result);return result
  }
  for(const [a,b] of wires)parent.set(root(a),root(b))
  for(const p of parts)if(p.kind==='switch'&&p.closed)parent.set(root(pin(p.id,0)),root(pin(p.id,1)))
  const edges=parts.map(p=>({...p,a:root(pin(p.id,0)),b:root(pin(p.id,1))}))
  const sources=edges.filter(p=>p.kind==='battery'||p.kind==='ammeter')
  const conductive=edges.filter(p=>p.kind==='battery'||p.kind==='ammeter'||p.kind==='resistor'||p.kind==='lamp')
  const nodes=[...new Set(parent.values())].filter(id=>root(id)===id)
  const groups=new Map(nodes.map(n=>[n,n]))
  const group=(id:string):string=>groups.get(id)===id?id:group(groups.get(id)!)
  for(const {a,b} of conductive)groups.set(group(a),group(b))
  const refs=new Set(nodes.map(group))
  const index=new Map(nodes.filter(n=>!refs.has(n)).map((n,i)=>[n,i]))
  const count=index.size+sources.length
  const rows=Array.from({length:count},()=>Array<number>(count+1).fill(0))
  function add(i:number|undefined,j:number|undefined,n:number){if(i!==undefined&&j!==undefined)rows[i][j]+=n}
  for(const p of conductive){
    const a=index.get(p.a),b=index.get(p.b)
    if(p.kind==='resistor'||p.kind==='lamp'){
      const g=1/p.value
      add(a,a,g);add(b,b,g);add(a,b,-g);add(b,a,-g)
    }else{
      const row=index.size+sources.findIndex(source=>source.id===p.id)
      add(row,a,1);add(row,b,-1);add(a,row,1);add(b,row,-1)
      rows[row][count]=p.kind==='battery'?p.value:0
    }
  }
  for(let col=0;col<count;col++){
    let pivot=col
    for(let i=col+1;i<count;i++)if(Math.abs(rows[i][col])>Math.abs(rows[pivot][col]))pivot=i
    if(Math.abs(rows[pivot][col])<1e-11)return {error:'理想电源或电流表形成短路或冗余回路，请检查接线。'} as const
    ;[rows[col],rows[pivot]]=[rows[pivot],rows[col]]
    const factor=rows[col][col]
    for(let j=col;j<=count;j++)rows[col][j]/=factor
    for(let i=0;i<count;i++)if(i!==col){
      const ratio=rows[i][col]
      for(let j=col;j<=count;j++)rows[i][j]-=ratio*rows[col][j]
    }
  }
  const voltage=(id:string)=>rows[index.get(id)??-1]?.[count]??0
  return {readings:edges.map(p=>{
    const v=group(p.a)===group(p.b)?voltage(p.a)-voltage(p.b):undefined
    const j=sources.findIndex(s=>s.id===p.id)
    const current=p.kind==='resistor'||p.kind==='lamp'?(v??0)/p.value:j>=0?rows[index.size+j][count]:p.kind==='voltmeter'||!p.closed?0:undefined
    return {id:p.id,voltage:v,current,power:v===undefined||current===undefined?undefined:v*current}
  })}
}

export const opticalKinds=['convex','concave','aperture','screen'] as const
export const opticalLabels={convex:'凸透镜',concave:'凹透镜',aperture:'光阑',screen:'光屏'}
export const opticsSettings=z.object({distance:bounded(.1,12),height:bounded(-2,2),elements:z.array(z.object({
  id:z.string(),kind:z.enum(opticalKinds),x:bounded(.1,20),size:bounded(.05,4),focus:bounded(.1,12),
})).max(16),wavelength:bounded(380,750),slitGap:bounded(.05,2),slitWidth:bounded(.005,.04),screenDistance:bounded(.2,5)})
export type Optics=z.infer<typeof opticsSettings>
export function traceRays({distance,height,elements}:Optics) {
  const ordered=[...elements].sort((a,b)=>a.x-b.x)
  const end=Math.max(7,(ordered.at(-1)?.x??0)+1)
  return [-.35,-.18,0,.18,.35].map(initial=>{
    let slope=initial,x=-distance,y=height
    const points=[[x,y]]
    for(const item of ordered){
      y+=slope*(item.x-x);x=item.x;points.push([x,y])
      if((item.kind!=='screen'&&Math.abs(y)>item.size)||item.kind==='screen')return {points,hit:item.kind==='screen'&&Math.abs(y)<=item.size?{id:item.id,y}:undefined}
      if(item.kind==='convex'||item.kind==='concave')slope-=y/(item.kind==='convex'?item.focus:-item.focus)
    }
    return {points:[...points,[end,y+slope*(end-x)]],hit:undefined}
  })
}

export function interference({wavelength,slitGap,slitWidth,screenDistance}:Optics,y:number) {
  const sine=y/Math.hypot(screenDistance,y),lambda=wavelength*1e-9
  const b=Math.PI*slitWidth*1e-3*sine/lambda
  const phase=Math.PI*slitGap*1e-3*sine/lambda
  return (b===0?1:Math.sin(b)/b)**2*Math.cos(phase)**2
}

export const tackleSettings=z.object({load:bounded(.1,100),effort:bounded(.1,100),gravity:bounded(0,20),moving:z.number().int().min(0).max(4),anchor:z.enum(['fixed','moving']),initialTravel:bounded(-.68,.68).optional()})
export type Tackle=z.infer<typeof tackleSettings>
export function tackle({load,effort,gravity,moving,anchor,initialTravel=0}:Tackle,time=0) {
  const supports=moving===0?1:2*moving+Number(anchor==='moving')
  const acceleration=gravity*(supports*effort-load)/(load+effort*supports**2)
  const tension=effort*(gravity-supports*acceleration)
  const travelLimit=.68/supports
  const start=Math.max(-travelLimit,Math.min(travelLimit,initialTravel))
  const remaining=travelLimit-Math.sign(acceleration)*start
  const maxTime=acceleration===0?Infinity:Math.sqrt(2*remaining/Math.abs(acceleration))
  const travel=Math.min(time,maxTime)
  const loadTravel=start+acceleration*travel**2/2
  return {supports,acceleration,tension,loadTravel,effortTravel:supports*loadTravel,maxTime,travelLimit,start}
}
