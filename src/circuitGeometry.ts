import type { CircuitPart } from './schoolBuilders'

export type Vector=[number,number,number]
export type Face={vertices:Vector[];color:string}
export const baseView={yaw:24,pitch:22,zoom:1,panX:0,panY:0}
export type CircuitView=typeof baseView

export function circuitCamera(view:CircuitView) {
  const yaw=view.yaw*Math.PI/180,pitch=view.pitch*Math.PI/180
  const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const screenRight:Vector=[c,0,s],screenUp:Vector=[s*sp,cp,-c*sp]
  const scale=31*view.zoom
  function project([x,y,z]:Vector) {
    const rz=-s*x+c*z
    return {x:400+view.panX+scale*(c*x+s*z),y:215+view.panY-scale*(cp*y-sp*rz),depth:sp*y+cp*rz}
  }
  function drag(dx:number,dy:number):Vector {
    return [0,1,2].map(i=>(dx*screenRight[i]-dy*screenUp[i])/scale) as Vector
  }
  return {project,drag}
}

export function partPoint(part:CircuitPart,[x,y,z]:Vector):Vector {
  const yaw=(part.rotation??0)*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw)
  return [part.x+c*x+s*z,part.y+y,part.z-s*x+c*z]
}
export function terminalPoint(part:CircuitPart,end:0|1):Vector {
  return partPoint(part,[end===0?-1.04:1.04,0,0])
}

export function box(faces:Face[],center:Vector,size:Vector,color:string) {
  const [x,y,z]=center,[a,b,c]=size.map(n=>n/2)
  const vertices:Vector[]=[[x-a,y-b,z-c],[x+a,y-b,z-c],[x+a,y+b,z-c],[x-a,y+b,z-c],
    [x-a,y-b,z+c],[x+a,y-b,z+c],[x+a,y+b,z+c],[x-a,y+b,z+c]]
  for(const indices of [[3,2,1,0],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])
    faces.push({color,vertices:indices.map(i=>vertices[i])})
}

export function rounds(faces:Face[],axis:'x'|'y',center:Vector,profile:[number,number][],color:string) {
  const n=12
  const rings=profile.map(([along,r])=>Array.from({length:n},(_,i):Vector=>{
    const t=2*Math.PI*i/n,a=r*Math.cos(t),b=r*Math.sin(t)
    return axis==='x'?[center[0]+along,center[1]+a,center[2]+b]:[center[0]+b,center[1]+along,center[2]+a]
  }))
  for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
    const next=(i+1)%n
    faces.push({color,vertices:[rings[j-1][i],rings[j-1][next],rings[j][next],rings[j][i]]})
  }
  faces.push({color,vertices:[...rings[0]].reverse()},{color,vertices:rings.at(-1)!})
}

export function partMesh(kind:CircuitPart['kind'],closed:boolean,lit:boolean) {
  const faces:Face[]=[]
  if(kind==='battery'){
    rounds(faces,'x',[0,0,0],[[-.76,.28],[.72,.28]],'#477ba9')
    rounds(faces,'x',[0,0,0],[[-.82,.24],[-.75,.28]],'#e2b16e')
    rounds(faces,'x',[0,0,0],[[.72,.22],[.8,.22]],'#95a8ba')
  }else if(kind==='resistor'){
    rounds(faces,'x',[0,0,0],[[-.72,.1],[-.58,.22],[.58,.22],[.72,.1]],'#b99b74')
    for(const [x,color] of [[-.38,'#78564a'],[-.17,'#365e74'],[.16,'#96434f']] as const)
      rounds(faces,'x',[0,0,0],[[x-.04,.222],[x+.04,.222]],color)
  }else if(kind==='lamp'){
    box(faces,[0,0,0],[1.3,.19,.76],'#3b5568')
    rounds(faces,'y',[0,0,0],[[.09,.22],[.32,.22]],'#a28b70')
    rounds(faces,'y',[0,0,0],[[.3,.23],[.42,.31],[.58,.33],[.72,.25],[.8,.08]],lit?'#ffd081':'#b5cbd9')
  }else if(kind==='switch'){
    box(faces,[0,0,0],[1.5,.2,.75],'#52617d')
    for(const x of [-.49,.49])box(faces,[x,.18,0],[.19,.17,.26],'#d4bd84')
    const height=closed?.18:.52
    faces.push({color:'#eed393',vertices:[[-.49,.29,-.07],[.51,height+.11,-.07],[.51,height+.11,.07],[-.49,.29,.07]]})
    faces.push({color:'#c8a567',vertices:[[-.49,.29,.07],[.51,height+.11,.07],[.51,height+.04,.07],[-.49,.22,.07]]})
  }else{
    box(faces,[0,0,0],[1.44,1,.63],'#4b6588')
    box(faces,[0,.08,.32],[1.13,.5,.035],'#152a3a')
    box(faces,[0,-.29,.32],[.32,.13,.035],kind==='ammeter'?'#bd875e':'#77a4a1')
  }
  return faces
}

export function shadedColor(color:string,vertices:Vector[]) {
  const [a,b,c]=vertices
  const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i])
  const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  const lighting=Math.abs((normal[0]*-.35+normal[1]*.82+normal[2]*.44)/(Math.hypot(...normal)||1))
  const shade=.62+.38*lighting
  return 'rgb('+[1,3,5].map(i=>Math.round(parseInt(color.slice(i,i+2),16)*shade)).join(',')+')'
}
