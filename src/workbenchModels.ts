import { apparatus,type Apparatus } from './ApparatusViewport'
import { beam } from './apparatusModels'
import { box,rounds,type Face,type Vector } from './circuitGeometry'
import { rotate } from './coordinates'
import { sampleElectricField,type ElectrostaticExperiment } from './electrostatics'
import type { BodyConfig,Experiment,Point } from './model'
import type { Physics } from './physics'

const palette={mint:'#68adac',blue:'#5f94c5',amber:'#d6a568',slate:'#788ea9'}
function extrude(faces:Face[],vertices:Vector[],depth:number,color:string) {
  const rear=vertices.map(([x,y,z]):Vector=>[x,y,z-depth/2])
  const front=vertices.map(([x,y,z]):Vector=>[x,y,z+depth/2])
  faces.push({vertices:rear,color},{vertices:front,color})
  front.forEach((v,i)=>{const n=(i+1)%front.length;faces.push({vertices:[v,front[n],rear[n],rear[i]],color})})
}

function bodyModel(model:Apparatus,body:BodyConfig,world:(p:Point,z?:number)=>Vector,scale:number) {
  const geometry=body.geometry
  const color=body.color.startsWith('#')?body.color:palette[body.color as keyof typeof palette]
  if(geometry.kind==='track'||geometry.kind==='freeform'&&!geometry.closed){
    const points=geometry.vertices.map(v=>world(v))
    if(geometry.closed)points.push(points[0])
    for(let i=1;i<points.length;i++){
      const [a,b]=points.slice(i-1,i+1)
      const length=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(length===0)continue
      const dx=(b[1]-a[1])/length*.065,dy=(a[0]-b[0])/length*.065
      extrude(model.faces,[[a[0]+dx,a[1]+dy,0],[b[0]+dx,b[1]+dy,0],[b[0]-dx,b[1]-dy,0],[a[0]-dx,a[1]-dy,0]],.35,color)
    }
    return
  }
  let shape:Point[]
  if(geometry.kind==='circle'||geometry.kind==='ellipse'){
    const rx=geometry.kind==='circle'?geometry.radius:geometry.radiusX
    const ry=geometry.kind==='circle'?geometry.radius:geometry.radiusY
    shape=Array.from({length:28},(_,i)=>({x:rx*Math.cos(i*Math.PI/14),y:ry*Math.sin(i*Math.PI/14)}))
  }else if(geometry.kind==='rectangle'||geometry.kind==='surface'){
    const w=geometry.width/2,h=body.surfaceLine?.07/scale:geometry.height/2
    shape=[{x:-w,y:-h},{x:w,y:-h},{x:w,y:h},{x:-w,y:h}]
  }else shape=geometry.vertices
  extrude(model.faces,shape.map(v=>world(v)),geometry.kind==='surface'?.65:.34,color)
}

export function planarModel(scene:Experiment,engine:Physics,trailSince:number,trails:boolean) {
  const model=apparatus()
  const scale=Math.max(.035,Math.min(1.4,scene.camera.scale/45))
  const poses=new Map(scene.bodies.map(b=>{
    const live=engine.bodies.get(b.id)
    return [b.id,{position:live?.getPosition()??b.position,angle:live?.getAngle()??b.angle}]
  }))
  const coord=(p:Point,z=0):Vector=>[(p.x-scene.camera.x)*scale,(p.y-scene.camera.y)*scale,z]
  function at(id:string,local:Point) {
    const p=poses.get(id)!
    const rotated=rotate(local,p.angle)
    return {x:p.position.x+rotated.x,y:p.position.y+rotated.y}
  }
  for(const body of scene.bodies){
    bodyModel(model,body,(p,z)=>coord(at(body.id,p),z),scale)
    const history=engine.samples.get(body.id)
    if(trails&&history)beam(model,history.slice(-110).filter(p=>p.time>=trailSince).map(p=>coord(p,.22)),'#8cd4ed',1.5)
  }
  for(const j of scene.joints){
    const a=at(j.a,j.anchorA),b=at(j.b,j.anchorB),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
    if(!len)continue
    const path=!j.connection?Array.from({length:37},(_,i):Vector=>{
      const f=i/36,r=.115*Math.sin(Math.PI*f)**.5,t=f*Math.PI*14
      return coord({x:a.x+dx*f-r*dy/len*Math.cos(t),y:a.y+dy*f+r*dx/len*Math.cos(t)},r*Math.sin(t))
    }):[coord(a),coord(b)]
    beam(model,path,j.connection==='rod'?'#b6c1cb':'#d6ad78',j.connection==='rod'?4:2.2)
  }
  return model
}

export function staticFieldModel(scene:ElectrostaticExperiment) {
  const model=apparatus()
  const draw=(p:Point):Vector=>[(p.x-scene.camera.x)*scene.camera.scale/46,0,(p.y-scene.camera.y)*scene.camera.scale/46]
  const fieldAt=(v:Vector,y:number)=>sampleElectricField(scene.charges,{x:scene.camera.x+v[0]*46/scene.camera.scale,y})
  for(const source of scene.charges){
    const p=draw(source.position),r=.28+Math.min(80,Math.abs(source.nanocoulombs))*.004
    rounds(model.faces,'y',p,[[-r,.03],[-r*.69,r*.72],[0,r],[r*.69,r*.72],[r,.03]],source.nanocoulombs>0?'#d99173':source.nanocoulombs<0?'#6ea9e1':'#8d99a8')
    model.labels.push({point:[p[0],r+.32,p[2]],text:(source.nanocoulombs>0?'+':'')+source.nanocoulombs+' nC'})
  }
  const probe=draw(scene.probe)
  box(model.faces,probe,[.28,.28,.28],'#92c9a3')
  model.labels.push({point:[probe[0],.42,probe[2]],text:'探针'})
  const field=fieldAt(probe,scene.probe.y)
  if(field?.magnitude)beam(model,[probe,[probe[0]+field.x/field.magnitude,0,probe[2]+field.y/field.magnitude]],'#9ce9b9',3)
  if(scene.layers.vectors||scene.layers.lines)for(let i=-4;i<=4;i++)for(let k=-3;k<=3;k++){
    const p:Vector=[i*1.35,0,k*1.35],f=fieldAt(p,scene.camera.y+p[2]*46/scene.camera.scale)
    if(!f?.magnitude)continue
    const [dx,dz]=[f.x/f.magnitude,f.y/f.magnitude]
    beam(model,[p,[p[0]+dx*.48,0,p[2]+dz*.48],[p[0]+dx*.31-dz*.11,0,p[2]+dz*.31+dx*.11]],'#659ebf',1)
  }
  return model
}

export function orbitModel(bodies:readonly {position:Point;name:string;mass:number}[],history:readonly (readonly Point[])[]) {
  const model=apparatus()
  const extent=Math.max(.0001,...bodies.map(b=>Math.hypot(b.position.x,b.position.y)))
  const place=(p:Point):Vector=>[p.x*6/extent,0,p.y*6/extent]
  bodies.forEach((body,i)=>{
    const center=place(body.position)
    const r=.15+.36*Math.min(1,body.mass**.18)
    const color=['#ecc18c','#6399cb','#89bbad','#b78a91'][i%4]
    rounds(model.faces,'y',center,[[-r,.02],[-r*.75,r*.65],[0,r],[r*.75,r*.65],[r,.02]],color)
    if(history.length)beam(model,[...history.flatMap(sample=>sample[i]?[place(sample[i])]:[]),center],color,1.5)
    model.labels.push({point:[center[0],r+.4,center[2]],text:body.name})
  })
  return model
}
