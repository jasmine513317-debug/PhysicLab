import { body, type BodyColor, type BodyConfig, type Point } from './model'
import { TRACK_MIN_EDGE,trackError } from './track'

export const drawnShapes = [
  ['circle','圆形'],['rectangle','矩形'],['square','正方形'],
  ['segment','线段'],['curve','光滑曲线'],['arc','圆弧轨道'],['quarter-arc','四分之一圆弧'],['semicircle','半圆弧'],
] as const
export type DrawnShape = typeof drawnShapes[number][0]

export function trackProfile(kind:'curve'|'arc',span:number,depth:number):Point[] {
  const half=span/2
  const count=Math.max(2,Math.min(48,2*Math.floor(span/TRACK_MIN_EDGE/2.02)))
  // Sample the circular arc through both ends and the signed midpoint.
  const sag=Math.max(-half,Math.min(half,depth))
  if(kind==='arc'&&Math.abs(sag)>1e-6) {
    const radius=(half*half+sag*sag)/(2*Math.abs(sag))
    const sweep=2*Math.atan(Math.abs(sag)/half)
    return Array.from({length:count+1},(_,i)=>{
      const angle=(2*i/count-1)*sweep
      return {x:radius*Math.sin(angle),y:Math.sign(sag)*(Math.abs(sag)-2*radius*Math.sin(angle/2)**2)}
    })
  }
  return Array.from({length:count+1},(_,i)=>{
    const x=2*i/count-1
    return {x:x*half,y:(kind==='arc'?0:depth)*(1-x*x)}
  })
}

export function drawnBody(kind:DrawnShape,start:Point,end:Point,color:BodyColor,id:string) {
  const dx=end.x-start.x,dy=end.y-start.y
  const width=Math.abs(dx),height=Math.abs(dy),span=Math.hypot(dx,dy)
  if(span<.04)return
  const center={x:(start.x+end.x)/2,y:(start.y+end.y)/2}
  const name=drawnShapes.find(([shape])=>shape===kind)![1]
  const make=(geometry:Parameters<typeof body>[1],angle=0,offset=0)=>body(name,geometry,
    center.x+offset*Math.sin(angle),center.y-offset*Math.cos(angle),{id,color,angle,surfaceLine:kind==='segment'||undefined})
  if(kind==='circle')return make({kind:'circle',radius:Math.min(1000,span/2)})
  if(kind==='rectangle'||kind==='square'){
    const side=Math.max(width,height)
    const w=kind==='square'?side:width,h=kind==='square'?side:height
    if(Math.min(w,h)<.02)return
    return make({kind:'rectangle',width:Math.min(1000,w),height:Math.min(1000,h)})
  }
  const angle=Math.atan2(dy,dx)
  if(kind==='segment')return make({kind:'surface',width:Math.min(1000,span),height:.02},angle,.01)
  const profile=kind==='curve'?'curve':'arc'
  const vertices=trackProfile(profile,span,-span*(kind==='quarter-arc'?Math.tan(Math.PI/8)/2:profile==='arc'?.5:.3))
  if(trackError(vertices,false))return
  return make({kind:'track',vertices,closed:false,profile},angle)
}

export function openTrack(body:BodyConfig):Point[]|undefined {
  const g=body.geometry
  if(g.kind==='track'&&!g.closed)return g.vertices
  if(g.kind==='surface'&&body.surfaceLine)return [{x:-g.width/2,y:g.height/2},{x:g.width/2,y:g.height/2}]
}

export function trackNeighbors(body:BodyConfig,bodies:BodyConfig[]) {
  const path=openTrack(body)
  if(!path||body.type!=='static')return []
  const turn=(point:Point,angle:number)=>({x:point.x*Math.cos(angle)-point.y*Math.sin(angle),y:point.x*Math.sin(angle)+point.y*Math.cos(angle)})
  const world=(b:BodyConfig,point:Point)=>{const p=turn(point,b.angle);return {x:b.position.x+p.x,y:b.position.y+p.y}}
  return [0,path.length-1].map((index,side)=>{
    const end=world(body,path[index]),inside=world(body,path[index+(side?-1:1)])
    const tangent=Math.atan2(end.y-inside.y,end.x-inside.x)
    for(const other of bodies) {
      const neighbor=openTrack(other)
      if(!neighbor||other.id===body.id||other.type!=='static'||other.role==='marker'||other.role==='field'||other.contactSide!==body.contactSide)continue
      for(const j of [0,neighbor.length-1]) {
        const vertex=world(other,neighbor[j]),next=world(other,neighbor[j===0?1:j-1])
        if(Math.hypot(vertex.x-end.x,vertex.y-end.y)>1e-5)continue
        if(Math.cos(Math.atan2(next.y-vertex.y,next.x-vertex.x)-tangent)<Math.cos(Math.PI/12))continue
        return turn({x:next.x-body.position.x,y:next.y-body.position.y},-body.angle)
      }
    }
  })
}

export function snapTrackEnds(start:Point,end:Point,bodies:BodyConfig[],distance:number) {
  const points=[start,end].map(point=>{
    let best=point,limit=distance
    for(const body of bodies) {
      const vertices=openTrack(body)
      if(!vertices||body.role==='marker'||body.role==='field')continue
      for(const local of [vertices[0],vertices.at(-1)!]) {
        const c=Math.cos(body.angle),s=Math.sin(body.angle)
        const at={x:body.position.x+c*local.x-s*local.y,y:body.position.y+s*local.x+c*local.y}
        const gap=Math.hypot(point.x-at.x,point.y-at.y)
        if(gap<=limit){best=at;limit=gap}
      }
    }
    return best
  })
  return [points[0],points[1]] as const
}
