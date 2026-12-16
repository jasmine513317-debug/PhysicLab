// Equirectangular LROC texture, NASA Scientific Visualization Studio, Ernie Wright.
// https://svs.gsfc.nasa.gov/4720/ • Lunar Reconnaissance Orbiter, NASA/GSFC/ASU.
import mapUrl from './moon.jpg'

const tau = Math.PI * 2
const radius = 145
const orbits = [
  { a: 350, b: 91, tilt: -.39, phase: 2.39, color: '#ffae5c', size: 6 },
  { a: 230, b: 103, tilt: .97, phase: .18, color: '#fff7e7', size: 4 },
]

// The camera and light are fixed, so compute the illuminated hemisphere once.
let surface: Promise<HTMLCanvasElement> | undefined
export function lunarTexture() {
  return surface ??= renderMoon()
}
async function renderMoon() {
  const image = new Image()
  image.src = mapUrl
  await image.decode()
  const face = document.createElement('canvas')
  const ctx = face.getContext('2d')!
  const { width, height } = image
  face.width = width
  face.height = height
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0,0,width,height).data
  const size = 896
  face.width = face.height = size
  const output = ctx.createImageData(size,size)
  for (let i = 0; i < size*size; i++) {
    const x = ((i%size)+.5)*2/size-1
    const y = (Math.floor(i/size)+.5)*2/size-1
    const depth = 1-x*x-y*y
    if (depth < 0) continue
    const z = Math.sqrt(depth)
    const u = Math.floor(width*(.51+Math.atan2(x,z)/tau))
    const v = Math.floor(height*(.5+Math.asin(y)/Math.PI))
    const k = (v*width+u)*4
    const albedo = (pixels[k]+pixels[k+1]+pixels[k+2])/3
    const sun = Math.max(0, -.81*x-.42*y+.41*z)
    const light = .055 + 1.16*Math.pow(sun,.58)
    const value = Math.max(0,(albedo-98)*1.5+95)*light
    output.data[i*4] = value*1.04 + 5
    output.data[i*4+1] = value + 6
    output.data[i*4+2] = value*.92 + 7
    output.data[i*4+3] = Math.min(255,depth*size*64)
  }
  ctx.putImageData(output,0,0)
  return face
}

type Pen = CanvasRenderingContext2D
function circle(ctx:Pen,x:number,y:number,r:number,fill:string|CanvasGradient) {
  ctx.beginPath()
  ctx.arc(x,y,r,0,tau)
  ctx.fillStyle = fill
  ctx.fill()
}

// Orbital periods scale with a^(3/2); radii and time are illustrative.
export function draw(ctx:Pen,time:number,moon?:HTMLCanvasElement) {
  ctx.clearRect(-410,-265,820,530)
  ctx.save()
  ctx.rotate(-.39)
  ctx.lineWidth = .65
  ctx.strokeStyle = '#f7f2dd40'
  for (const [a,b] of [[384,112],[326,83],[287,68]]) {
    ctx.setLineDash(a===326 ? [3,5] : [])
    ctx.beginPath()
    ctx.ellipse(0,0,a,b,0,0,tau)
    ctx.stroke()
  }
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = '#ede4d636'
  ctx.lineWidth = .75
  for(let i=0;i<180;i++) {
    if(i<22 || i>154 || (i>66 && i<92)) continue
    const t=tau*i/180
    const r=i%5===0?186:181
    ctx.beginPath()
    ctx.moveTo(178*Math.cos(t),178*Math.sin(t))
    ctx.lineTo(r*Math.cos(t),r*Math.sin(t))
    ctx.stroke()
  }
  ctx.restore()
  for(const near of [false,true]) {
    if (near) {
      const r = radius
      ctx.save()
      ctx.rotate(.19)
      const glow=ctx.createRadialGradient(-90,-94,5,-6,-8,r*1.52)
      glow.addColorStop(0,'#fff4db75')
      glow.addColorStop(1,'#ffebd000')
      circle(ctx,0,0,r*1.6,glow)
      if(moon) ctx.drawImage(moon,-r,-r,r*2,r*2)
      else {
        const shade = ctx.createRadialGradient(-94,-114,0,-62,-70,233)
        shade.addColorStop(0,'#ebe2d2')
        shade.addColorStop(.76,'#232320')
        shade.addColorStop(1,'#0c0e0f')
        circle(ctx,0,0,r,shade)
      }
      ctx.restore()
    }
    for(const {a,b,tilt,phase,color,size} of orbits) {
      ctx.save()
      ctx.rotate(tilt)
      const angle=phase+time*.17*(350/a)**1.5
      const x=a*Math.cos(angle),y=b*Math.sin(angle)
      ctx.beginPath()
      ctx.ellipse(0,0,a,b,0,near?0:Math.PI,near?Math.PI:tau)
      ctx.strokeStyle=color+(near?'c8':'7a')
      ctx.lineWidth=near?1.05:.85
      ctx.stroke()
      if ((y>=0)===near) {
        const aura=ctx.createRadialGradient(x,y,0,x,y,size*4)
        aura.addColorStop(0,color+'66')
        aura.addColorStop(1,color+'00')
        circle(ctx,x,y,size*4,aura)
        circle(ctx,x,y,size,color)
        ctx.beginPath()
        ctx.arc(x,y,size+4,0,tau)
        ctx.strokeStyle=color+'8c'
        ctx.stroke()
      }
      ctx.restore()
    }
  }
}
