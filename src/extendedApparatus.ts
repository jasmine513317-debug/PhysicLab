import { apparatus,type Apparatus } from './ApparatusViewport'
import { beam,pulleyModel,opticalModel } from './apparatusModels'
import { box,rounds,partMesh,type Vector } from './circuitGeometry'
import type { ExtendedSimulation } from './extended-physics'

const steel='#67859e',amber='#e3b473',blue='#5192c6'
function sphere(model:Apparatus,center:Vector,r:number,color:string) {
  rounds(model.faces,'y',center,Array.from({length:9},(_,i)=>{
    const angle=Math.PI*i/8
    return [-r*Math.cos(angle),Math.max(r*.025,r*Math.sin(angle))]
  }),color)
}
function mount(model:Apparatus,x:number,y:number) {
  box(model.faces,[x,(-3.6+y)/2,-.32],[.21,y+3.6,.29],steel)
  box(model.faces,[x,-3.58,0],[1.5,.21,1.1],'#425a71')
}
function part(model:Apparatus,kind:Parameters<typeof partMesh>[0],center:Vector,active=true) {
  for(const face of partMesh(kind,active,false))
    model.faces.push({...face,vertices:face.vertices.map(v=>[v[0]+center[0],v[1]+center[1],v[2]+center[2]])})
}

export function extendedApparatus(engine:ExtendedSimulation,trails:boolean,planetFrame:boolean) {
  const {scene,current}=engine,model=apparatus()
  const history=engine.history.slice(-170).concat(current)
  switch(scene.extension){
    case 'thin-lens':{
      const {focus,distance,height}=scene.settings
      return opticalModel({distance,height,elements:[{kind:'convex',id:'lens',x:0,focus,size:Math.max(.4,height*2.4)}],
        wavelength:550,slitGap:.3,slitWidth:.03,screenDistance:1})
    }
    case 'pulley':return pulleyModel({moving:0,anchor:'fixed',load:scene.settings.left,effort:scene.settings.right,gravity:scene.settings.gravity},current.time,trails,current.y)
    case 'lever':{
      const {armLeft,armRight}=scene.settings
      const arm=(r:number,angle:number):Vector=>[r*2.1*Math.cos(angle),r*2.1*Math.sin(angle),0]
      mount(model,0,0);sphere(model,[0,0,0],.2,steel)
      const ends=[-armLeft,armRight] as const
      beam(model,ends.map(r=>arm(r,current.angle)),'#b8cfdf',7)
      ends.forEach((r,i)=>{
        const p=arm(r,current.angle)
        sphere(model,p,.28,i?amber:blue)
        if(trails)beam(model,history.map(s=>arm(r,s.angle)),i?'#cfa76b':'#659dbe',1.6,'4 4')
      })
      return model
    }
    case 'buoyancy':{
      const scale=3
      const {side}=scene.settings
      const size=side*scale,bodyY=current.y*scale+1.6
      const floor=1.6+(-1.6-side/2)*scale
      box(model.faces,[0,floor,0],[3.85,.19,2.55],'#345a73')
      box(model.faces,[-1.92,(floor+1.62)/2,0],[.09,1.62-floor,2.55],'#345a73')
      box(model.faces,[0,(floor+1.62)/2,-1.25],[3.85,1.62-floor,.08],'#2c566c')
      beam(model,[[-1.92,1.6,-1.25],[1.92,1.6,-1.25],[1.92,1.6,1.25],[-1.92,1.6,1.25],[-1.92,1.6,-1.25]],'#71cce8',2)
      box(model.faces,[0,bodyY,0],[size,size,size],amber)
      if(trails)beam(model,history.map(s=>[.82+size/2,s.y*scale+1.6,0]),'#85dfee',2,'3 4')
      model.labels.push({point:[2.24,1.72,0],text:'液面'})
      return model
    }
    case 'pendulum':case 'double-pendulum':{
      const pivot:Vector=[0,2.6,0]
      const length=scene.extension==='pendulum'?scene.settings.length:scene.settings.length1+scene.settings.length2
      const convert=(x:number,y:number):Vector=>[x*4.5/length,2.6+y*4.5/length,0]
      mount(model,0,2.6);sphere(model,pivot,.16,steel)
      if(scene.extension==='pendulum'){
        const bob=convert(current.x,current.y)
        if(trails)beam(model,history.map(s=>convert(s.x,s.y)),blue,1.5)
        beam(model,[pivot,bob],'#b4c7d9',3);sphere(model,bob,.29,amber)
      }else if(current.doublePendulum){
        for(const run of ['base','comparison'] as const){
          const {first,second}=current.doublePendulum[run]
          const p=convert(first.x,first.y),q=convert(second.x,second.y),color=run==='base'?blue:amber
          if(trails)beam(model,history.map(s=>s.doublePendulum![run].second).map(s=>convert(s.x,s.y)),color,1.25,run==='base'?undefined:'4 4')
          beam(model,[pivot,p,q],color,2.4,run==='base'?undefined:'4 4')
          sphere(model,p,.23,color);sphere(model,q,.3,color)
        }
      }
      return model
    }
    case 'rc':{
      const charging=engine.rcMode==='charge'
      beam(model,[[-3.65,1.25,0],[-3.65,-1.55,0],[3.65,-1.55,0],[3.65,1.25,0],[2.8,1.25,0]],blue,3)
      beam(model,[[.78,1.25,0],[1.16,1.25,0]],blue,3)
      beam(model,[[-1.16,1.25,0],[-1.7,1.25,0]],blue,3)
      beam(model,[[-3.65,1.25,0],[-3.5,1.25,0]],blue,3)
      part(model,'battery',[-2.6,1.25,0])
      part(model,'resistor',[0,1.25,0])
      part(model,'switch',[2,1.25,0],charging)
      rounds(model.faces,'y',[3.65,-.65,0],[[-.54,.35],[.52,.35],[.58,.28]],'#4d81bc')
      model.labels.push({point:[-2.6,2.03,0],text:'电源'},{point:[0,1.88,0],text:'电阻'},{point:[2,2.05,0],text:'转换开关'},{point:[3.65,.28,0],text:'电容'})
      if(!charging)beam(model,[[-1.06,1.25,0],[-1.07,-1.55,0]],amber,3)
      return model
    }
    case 'hall':{
      const {current:amps,field}=scene.settings
      box(model.faces,[0,0,0],[6,.28,2.1],'#4e70a4')
      for(const side of [-1,1]){
        box(model.faces,[side*2.85,.03,0],[.39,.34,1.74],'#aa9b78')
        box(model.faces,[0,.02,side*1.05],[.47,.32,.24],'#d1a571')
        beam(model,[[0,.09,side*1.12],[0,.09,side*1.8]],amber,2.4)
        model.labels.push({point:[0,.3,side*2],text:current.voltage===0?'0':current.voltage*side>0?'+':'−'})
      }
      if(amps)beam(model,[[-2*Math.sign(amps),.25,0],[2*Math.sign(amps),.25,0]],'#91d9fa',3)
      if(field)beam(model,[[1.4,-1.4*Math.sign(field),0],[1.4,1.4*Math.sign(field),0]],'#cbb0ef',3)
      model.labels.push({point:[1.58,1.65,0],text:'B'},{point:[-1.65,.65,0],text:'I'})
      return model
    }
    case 'induction':{
      const gap=scene.settings.closed?0:.18
      const ring=Array.from({length:65},(_,i):Vector=>{
        const a=gap+(2*Math.PI-2*gap)*i/64
        return [2.7*Math.cos(a),0,2.7*Math.sin(a)]
      })
      beam(model,ring,'#b68d5d',9);beam(model,ring,'#f1bf7d',3)
      const sign=Math.sign(current.induction?.field??0)
      if(sign)for(const x of [-1.6,0,1.6])for(const z of [-1.5,0,1.5])
        beam(model,[[x,-1.6*sign,z],[x,1.6*sign,z],[x-.14,1.24*sign,z]],'#75bdd7',1.7)
      return model
    }
    case 'particle':{
      const gap=scene.settings.gap??0
      const extent=Math.max(1e-20,gap,...history.map(s=>Math.hypot(s.x,s.y)))
      const point=(x:number,y:number):Vector=>[x*6/extent,y*5/extent,0]
      if(gap)for(const x of [0,gap])box(model.faces,point(x,0),[.13,4.1,2.8],'#3c6785')
      if(trails)beam(model,history.map(s=>point(s.x,s.y)),'#85c7ee',2)
      sphere(model,point(current.x,current.y),.19,scene.settings.charge<0?'#b9a0ee':amber)
      const velocity=Math.hypot(current.vx,current.vy)
      if(velocity){
        const [x,y]=point(current.x,current.y)
        beam(model,[[x,y,0],[x+current.vx/velocity,y+current.vy/velocity,0]],'#98e6c9',2.6)
      }
      return model
    }
    case 'three-body':case 'gravity-assist':{
      if(!current.gravity)return model
      const index=scene.extension==='gravity-assist'?planetFrame?1:0:undefined
      const visible=index===1?[1,2]:[0,1,2]
      const positions=history.flatMap(s=>s.gravity?visible.map(i=>{
        const origin=index===undefined?s.gravity!.center:s.gravity!.bodies[index]
        const p=s.gravity!.bodies[i];return Math.hypot(p.x-origin.x,p.y-origin.y)
      }):[])
      const scale=6/Math.max(.035,...positions)
      const place=(sample:NonNullable<typeof current.gravity>,i:number):Vector=>{
        const origin=index===undefined?sample.center:sample.bodies[index],p=sample.bodies[i]
        return [(p.x-origin.x)*scale,0,(p.y-origin.y)*scale]
      }
      for(const i of visible){
        const color=[amber,blue,'#9ddec5'][i],p=place(current.gravity,i)
        if(trails)beam(model,history.filter(s=>s.gravity).map(s=>place(s.gravity!,i)),color,1.6)
        if(scene.extension==='gravity-assist'&&i===2){
          box(model.faces,p,[.25,.18,.24],'#a4b4bf')
          for(const side of [-1,1])box(model.faces,[p[0]+side*.22,p[1],p[2]],[.23,.05,.26],blue)
        }else sphere(model,p,i===0?.35:.23,color)
      }
      return model
    }
  }
}
