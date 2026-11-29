import type { ExtendedExperiment } from './extended-experiments'

type Settings<K extends ExtendedExperiment['extension']>=Extract<ExtendedExperiment,{extension:K}>['settings']

export function thinLens({focus,distance,height}:Settings<'thin-lens'>) {
  if(Math.abs(distance-focus)<1e-10)return
  const image=focus*distance/(distance-focus)
  const magnification=-image/distance
  return {image,magnification,imageHeight:height*magnification}
}

export function pulleyValues({left,right,gravity}:Settings<'pulley'>) {
  const acceleration=gravity*(right-left)/(left+right)
  return {acceleration,tension:left*(gravity+acceleration)}
}

export function leverValues({left,right,armLeft,armRight,gravity}:Settings<'lever'>,angle=0) {
  const leftTorque=left*gravity*armLeft*Math.cos(angle)
  const rightTorque=right*gravity*armRight*Math.cos(angle)
  return {leftTorque,rightTorque,acceleration:(leftTorque-rightTorque)/(left*armLeft**2+right*armRight**2)}
}

export function buoyancyValues({density,blockDensity,side,gravity}:Settings<'buoyancy'>,y:number) {
  const volume=side**2*Math.max(0,Math.min(side,side/2-y))
  return {volume,force:density*gravity*volume,mass:blockDensity*side**3}
}
