import { rotate } from './coordinates'
import type { BodyConfig, Point } from './model'
import type { SurfaceSnap } from './surfaceSnap'

const EPS=1e-8

function outline(body:BodyConfig,position:Point):Point[]|undefined {
  const geometry=body.geometry
  if(geometry.kind==='surface'||geometry.kind==='track'||geometry.kind==='freeform'&&!geometry.closed)return
  let local:Point[]
  if(geometry.kind==='circle'||geometry.kind==='ellipse') {
    local=Array.from({length:32},(_,i)=>{
      const angle=i*Math.PI/16
      return {x:(geometry.kind==='circle'?geometry.radius:geometry.radiusX)*Math.cos(angle),
        y:(geometry.kind==='circle'?geometry.radius:geometry.radiusY)*Math.sin(angle)}
    })
  } else if(geometry.kind==='rectangle') {
    local=[{x:-geometry.width/2,y:-geometry.height/2},{x:geometry.width/2,y:-geometry.height/2},
      {x:geometry.width/2,y:geometry.height/2},{x:-geometry.width/2,y:geometry.height/2}]
  } else local=geometry.vertices
  return local.map(point=>{
    const offset=rotate(point,body.angle)
    return {x:position.x+offset.x,y:position.y+offset.y}
  })
}

function boundingRadius(points:Point[],center:Point) {
  return Math.max(...points.map(point=>Math.hypot(point.x-center.x,point.y-center.y)))
}

function project(points:Point[],axis:Point) {
  let min=Infinity,max=-Infinity
  for(const point of points) {
    const value=point.x*axis.x+point.y*axis.y
    min=Math.min(min,value);max=Math.max(max,value)
  }
  return {min,max}
}

function support(points:Point[],axis:Point,maximum:boolean) {
  let best=maximum?-Infinity:Infinity,result=points[0]
  for(const point of points) {
    const value=point.x*axis.x+point.y*axis.y
    if(maximum?value>best:value<best){best=value;result=point}
  }
  return result
}

/** Finds a small separation gap or shallow overlap and moves the edited object flush to its neighbor. */
export function findObjectSnap(body:BodyConfig,position:Point,bodies:readonly BodyConfig[],scale:number):SurfaceSnap|undefined {
  if(body.role==='marker'||body.role==='field')return
  const moving=outline(body,position)
  if(!moving?.length)return
  const tolerance=Math.min(10/scale,.25)
  const movingRadius=boundingRadius(moving,position)
  let best:{snap:SurfaceSnap;distance:number}|undefined
  for(const target of bodies) {
    if(target.id===body.id||target.role==='marker'||target.role==='field')continue
    const fixed=outline(target,target.position)
    if(!fixed?.length)continue
    const rawCenter={x:target.position.x-position.x,y:target.position.y-position.y}
    if(Math.hypot(rawCenter.x,rawCenter.y)>movingRadius+boundingRadius(fixed,target.position)+tolerance)continue
    const center=Math.hypot(rawCenter.x,rawCenter.y)<EPS?{x:1,y:0}:rawCenter
    let gapBest=Infinity,overlapBest=Infinity,gapAxis:Point|undefined,overlapAxis:Point|undefined
    let distantOnAnotherAxis=false
    const edges=(points:Point[])=>points.flatMap((point,index)=>{
      const next=points[(index+1)%points.length]
      const dx=next.x-point.x,dy=next.y-point.y,length=Math.hypot(dx,dy)
      if(length<EPS)return []
      let axis={x:-dy/length,y:dx/length}
      if(axis.x*center.x+axis.y*center.y<0)axis={x:-axis.x,y:-axis.y}
      return [axis]
    })
    const axes=[...edges(moving),...edges(fixed),{x:center.x/Math.hypot(center.x,center.y),y:center.y/Math.hypot(center.x,center.y)}]
    for(const axis of axes) {
      const a=project(moving,axis),b=project(fixed,axis)
      const gap=b.min-a.max
      if(gap>EPS) {
        if(gap>tolerance)distantOnAnotherAxis=true
        if(gap<gapBest){gapBest=gap;gapAxis=axis}
      } else {
        const overlap=Math.min(a.max,b.max)-Math.max(a.min,b.min)
        if(overlap<overlapBest){overlapBest=overlap;overlapAxis=axis}
      }
    }
    const separated=gapAxis!==undefined
    if(separated&&distantOnAnotherAxis)continue
    const distance=separated?gapBest:overlapBest
    const axis=separated?gapAxis:overlapAxis
    if(!axis||!Number.isFinite(distance)||distance>tolerance||best&&distance>=best.distance)continue
    const delta=separated?{x:axis.x*distance,y:axis.y*distance}:{x:-axis.x*distance,y:-axis.y*distance}
    const movingContact=support(moving,axis,true)
    const fixedContact=support(fixed,axis,false)
    const contactA={x:movingContact.x+delta.x,y:movingContact.y+delta.y}
    const contactB={...fixedContact}
    best={distance,snap:{kind:'object',bodyId:body.id,surfaceName:target.name,side:'above',
      position:{x:position.x+delta.x,y:position.y+delta.y},angle:body.angle,contact:[contactA,contactB]}}
  }
  return best?.snap
}
