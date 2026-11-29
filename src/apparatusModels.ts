import { apparatus,type Apparatus } from './ApparatusViewport'
import { box,rounds,type Vector } from './circuitGeometry'
import { interference,opticalLabels,tackle,traceRays,type Optics,type Tackle } from './schoolBuilders'

export function beam(model:Apparatus,points:Vector[],color='#eac78c',width=2,dash?:string) {
  model.lines.push({points,color,width,dash})
}
export function pulleyAssembly(settings:Tackle,time:number,trails:boolean,atwoodDisplacement?:number) {
  const model=apparatus(),state=tackle(settings,time)
  const radius=.42,high=2.8,low=-1.4+(atwoodDisplacement??state.loadTravel)*1.6
  const x0=-state.supports*radius-1.2,startLow=state.supports%2===1
  let x=x0,from=startLow?low:high
  const route:Vector[]=[[x,from,0]]
  const mobile:number[]=[]
  box(model.faces,[0,3.42,0],[state.supports*2*radius+3.4,.22,.8],'#526c84')
  const wheelCount=state.supports+(startLow?0:1)
  for(let i=0;i<wheelCount;i++){
    const moving=from===high,y=moving?low:high,cx=x+radius
    route.push([x,y,0])
    for(let j=1;j<=16;j++){
      const a=Math.PI*(1-j/16)
      route.push([cx+radius*Math.cos(a),y+(moving?-1:1)*radius*Math.sin(a),0])
    }
    const start=model.faces.length
    rounds(model.faces,'x',[0,0,0],[[-.16,.39],[.16,.39]],moving?'#3d83a0':'#617c9e')
    for(const face of model.faces.slice(start))face.vertices=face.vertices.map(([u,v,w])=>[cx+w,y+v,u])
    box(model.faces,[cx,y,.18],[.19,.19,.18],'#c3d2e0')
    if(moving)mobile.push(cx)
    else box(model.faces,[cx,(high+3.32)/2,-.24],[.15,3.32-high,.2],'#7893aa')
    x+=2*radius;from=y
  }
  const loadX=mobile.length?(mobile[0]+mobile.at(-1)!)/2:x0
  const end=-.25-(atwoodDisplacement??state.effortTravel)*1.6
  route.push([x,end,0]);beam(model,route)
  beam(model,[[x0,startLow?low-.52:3.32,0],[x0,startLow?low:high,0]])
  if(!mobile.length)beam(model,[[x0,low-.62,0],[x0,low,0]])
  for(const px of mobile)box(model.faces,[px,low-.28,-.17],[.14,.57,.19],'#648da4')
  if(mobile.length)box(model.faces,[loadX,low-.54,-.16],[Math.max(.64,mobile.at(-1)!-mobile[0]+.4),.14,.34],'#4d839d')
  box(model.faces,[loadX,low-.94,0],[.85,.66,.68],'#2882a3')
  box(model.faces,[x,end-.36,0],[.69,.59,.59],'#b78959')
  model.labels.push({point:[loadX,low-1.52,0],text:'载荷'},{point:[x,end-.9,0],text:'配重'})
  if(trails){
    beam(model,[[loadX-.62,-2.34+state.start*1.6,0],[loadX-.62,low-.94,0]],'#86dfeb',2,'4 4')
    beam(model,[[x+.56,-.61-state.start*state.supports*1.6,0],[x+.56,end-.36,0]],'#f4cb96',2,'4 4')
  }
  return {model,load:[loadX,low-.94,.34] as Vector,effort:[x,end-.36,.3] as Vector,
    fixed:[x0,3.32,.2] as Vector,moving:[x0,low-.52,.25] as Vector}
}

export function pulleyModel(settings:Tackle,time:number,trails:boolean,atwoodDisplacement?:number) {
  return pulleyAssembly(settings,time,trails,atwoodDisplacement).model
}

export function opticalScale(settings:Optics) {
  return 18/(Math.max(7,...settings.elements.map(p=>p.x+1))+settings.distance)
}
export function opticalModel(settings:Optics) {
  const model=apparatus()
  const x=(distance:number)=>-9+opticalScale(settings)*(distance+settings.distance)
  const yScale=Math.min(1,2.7/Math.max(1,...settings.elements.map(p=>p.size),Math.abs(settings.height)))
  box(model.faces,[0,-3.5,0],[19,.24,1.32],'#4e6479')
  beam(model,[[-9,0,0],[9,0,0]],'#617b91',1,'5 5')
  box(model.faces,[-9,settings.height*yScale,0],[.52,.55,.55],'#cf8c42')
  model.labels.push({point:[-9,settings.height*yScale+.75,0],text:'点光源'})
  for(const [i,item] of settings.elements.entries()){
    const px=x(item.x),r=item.size*yScale
    box(model.faces,[px,(-3.4-r)/2,0],[.13,Math.max(.12,3.4-r),.18],'#648299')
    if(item.kind==='screen')box(model.faces,[px,0,0],[.16,2*r,2*r],'#8ca2b3')
    else if(item.kind==='aperture'){
      const w=Math.max(.18,r*.26)
      for(const side of [-1,1]){
        box(model.faces,[px,side*(r+w/2),0],[.16,w,2*(r+w)],'#546874')
        box(model.faces,[px,0,side*(r+w/2)],[.16,2*r,w],'#546874')
      }
    }else{
      const convex=item.kind==='convex'
      rounds(model.faces,'x',[px,0,0],convex?[[-.22,r*.08],[-.15,r*.7],[-.08,r],[.08,r],[.15,r*.7],[.22,r*.08]]:
        [[-.05,r*.025],[-.08,r*.55],[-.18,r],[.18,r],[.08,r*.55],[.05,r*.025]],convex?'#397f9f':'#596eb3')
    }
    model.labels.push({point:[px,r+.44,0],text:(i+1)+' · '+opticalLabels[item.kind]})
  }
  for(const [i,ray] of traceRays(settings).entries())
    beam(model,ray.points.map(([px,y])=>[x(px),Math.max(-8,Math.min(8,y*yScale)),0]),i===2?'#ffd298':'#7edfe9')
  return model
}

export function slitModel(settings:Optics,probe:number) {
  const model=apparatus()
  const screenX=1+settings.screenDistance
  const halfGap=.13+settings.slitGap*.26,slitWidth=.03+settings.slitWidth*2
  const edge=1.28,cuts=[-edge,-halfGap-slitWidth/2,-halfGap+slitWidth/2,halfGap-slitWidth/2,halfGap+slitWidth/2,edge]
  box(model.faces,[0,-2.27,0],[17,.23,1.1],'#405b70')
  rounds(model.faces,'x',[-5,0,0],[[-.62,.38],[.47,.38],[.64,.22]],'#92653d')
  for(const i of [0,2,4]){
    const [a,b]=cuts.slice(i,i+2)
    box(model.faces,[0,0,(a+b)/2],[.16,2.6,b-a],'#536880')
  }
  box(model.faces,[screenX,0,0],[.16,2.8,3],'#7895ad')
  const rayColor=settings.wavelength<500?'#8aafff':settings.wavelength<580?'#a5e58b':'#ffab8a'
  for(let i=0;i<=100;i++){
    const mm=(i-50)/5,z=mm*.133
    const intensity=interference(settings,mm*.001)
    beam(model,[[screenX-.095,-1.03,z],[screenX-.095,1.03,z]],rayColor+Math.round(intensity*240).toString(16).padStart(2,'0'),1.55)
  }
  beam(model,[[screenX-.1,-1.16,probe*.133],[screenX-.1,1.16,probe*.133]],'#ffcf99',1,'3 3')
  for(const z of [-halfGap,halfGap]){
    beam(model,[[-4.35,0,0],[0,0,z]],rayColor,2)
    for(const target of [-1,0,1])beam(model,[[0,0,z],[screenX-.11,0,target]],rayColor,1,'3 5')
  }
  model.labels.push({point:[-5,.95,0],text:'光源'},{point:[0,1.7,0],text:'双缝板'},{point:[screenX,1.72,0],text:'光屏'})
  return model
}
