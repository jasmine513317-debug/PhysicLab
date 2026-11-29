import { z } from 'zod'
import { appUrl } from './routes'
import { SOLAR_GRAVITY } from './astronomy'
import { circuitSettings,opticsSettings,tackleSettings } from './schoolBuilders'

const header={version:z.literal(1),id:z.string().min(1),title:z.string().trim().min(1).max(100),createdAt:z.iso.datetime(),updatedAt:z.iso.datetime()}
const range=(min:number,max:number)=>z.number().min(min).max(max)
const orbitBody=z.object({mass:range(1e-15,10),x:range(-20,20),y:range(-20,20),vx:range(-100,100),vy:range(-100,100)})
const triple=z.tuple([orbitBody,orbitBody,orbitBody])
export const extendedSchema=z.discriminatedUnion('extension',[
  z.object({...header,domain:z.literal('electromagnetism'),extension:z.literal('circuit-builder'),settings:circuitSettings}),
  z.object({...header,domain:z.literal('mechanics'),extension:z.literal('optics-builder'),settings:opticsSettings}),
  z.object({...header,domain:z.literal('mechanics'),extension:z.literal('pulley-builder'),settings:tackleSettings}),
  z.object({...header,domain:z.literal('mechanics'),extension:z.literal('thin-lens'),settings:z.object({
    focus:range(.1,2),distance:range(.05,8),height:range(.03,.5),
  })}),
  z.object({...header,domain:z.literal('mechanics'),extension:z.literal('pulley'),settings:z.object({
    left:range(.1,20),right:range(.1,20),gravity:range(0,20),
  })}),
  z.object({...header,domain:z.literal('mechanics'),extension:z.literal('lever'),settings:z.object({
    left:range(.1,20),right:range(.1,20),armLeft:range(.1,2),armRight:range(.1,2),gravity:range(0,20),
  })}),
  z.object({...header,domain:z.literal('mechanics'),extension:z.literal('buoyancy'),settings:z.object({
    density:range(100,5000),blockDensity:range(100,5000),side:range(.05,.5),depth:range(0,1),gravity:range(0,20),drag:range(0,20),
  })}),
  z.object({...header,domain:z.literal('mechanics'),extension:z.literal('pendulum'),settings:z.object({
    length:range(.05,30),mass:range(.001,1000),gravity:range(0,100),angle:range(-179,179),angularSpeed:range(-30,30),
  })}),
  z.object({...header,domain:z.literal('electromagnetism'),extension:z.literal('particle'),settings:z.object({
    mass:range(1e-32,100),charge:range(-10,10),ex:range(-100,100),ey:range(-100,100),bz:range(-10,10),vx:range(-1e7,1e7),vy:range(-1e7,1e7),
    gravity:range(0,100).optional(),gap:range(0,100).optional(),
  })}),
  z.object({...header,domain:z.literal('electromagnetism'),extension:z.literal('hall'),settings:z.object({
    current:range(-5,5),field:range(-10,10),density:range(1e19,1e30),thickness:range(.000001,.05),carrier:z.enum(['electron','hole']),
  })}),
  z.object({...header,domain:z.literal('electromagnetism'),extension:z.literal('rc'),settings:z.object({
    voltage:range(-100,100),resistance:range(10,100000),capacitance:range(1,10000),initialVoltage:range(-100,100),mode:z.enum(['charge','discharge']),
  })}),
  z.object({...header,domain:z.literal('mechanics'),extension:z.literal('double-pendulum'),settings:z.object({
    length1:range(.1,10),length2:range(.1,10),mass1:range(.05,50),mass2:range(.05,50),gravity:range(0,30),
    angle1:range(-180,180),angle2:range(-180,180),speed1:range(-10,10),speed2:range(-10,10),perturbation:range(0,5),
  })}),
  z.object({...header,domain:z.literal('electromagnetism'),extension:z.literal('induction'),settings:z.object({
    area:range(.001,10),field:range(-10,10),slope:range(-10,10),angle:range(-180,180),resistance:range(.1,100000),closed:z.boolean(),
  })}),
  z.object({...header,domain:z.literal('astrophysics'),extension:z.literal('three-body'),settings:z.object({
    bodies:triple,perturbation:range(0,.5),
  })}),
  z.object({...header,domain:z.literal('astrophysics'),extension:z.literal('gravity-assist'),settings:z.object({
    bodies:triple,measurementRadius:range(.005,2),
  })}),
])

export type ExtendedExperiment=z.infer<typeof extendedSchema>
export type PendulumSettings=Extract<ExtendedExperiment,{extension:'pendulum'}>['settings']
export type ParticleSettings=Extract<ExtendedExperiment,{extension:'particle'}>['settings']
export type HallSettings=Extract<ExtendedExperiment,{extension:'hall'}>['settings']
export type RcSettings=Extract<ExtendedExperiment,{extension:'rc'}>['settings']
export type DoublePendulumSettings=Extract<ExtendedExperiment,{extension:'double-pendulum'}>['settings']
export type InductionSettings=Extract<ExtendedExperiment,{extension:'induction'}>['settings']
export type GravityExperiment=Extract<ExtendedExperiment,{extension:'three-body'|'gravity-assist'}>
export type GravityBody=z.infer<typeof orbitBody>
export type Extension=ExtendedExperiment['extension']
export type BuilderScene=Extract<ExtendedExperiment,{extension:'circuit-builder'|'optics-builder'|'pulley-builder'}>
export type StandardScene=Exclude<ExtendedExperiment,BuilderScene>
export type StandardExtension=StandardScene['extension']

export const extendedTemplates=[
  {id:'circuit-builder',domain:'electromagnetism',title:'三维自由接线',description:'用电源、开关、电阻、灯泡和电表搭建直流电路。'},
  {id:'optics-builder',domain:'mechanics',title:'光路搭建与双缝干涉',description:'布置透镜、光阑和光屏，或测量双缝条纹。'},
  {id:'pulley-builder',domain:'mechanics',title:'组合滑轮组',description:'改变固定端与动滑轮数量，观察承重绳段和省力比。'},
  {id:'thin-lens',domain:'mechanics',title:'凸透镜成像',description:'调整焦距和物距，观察实像、虚像和放大率。'},
  {id:'pulley',domain:'mechanics',title:'定滑轮与双挂重',description:'用轻绳连接两侧挂重，比较张力和加速度。'},
  {id:'lever',domain:'mechanics',title:'轻杆杠杆平衡',description:'改变挂重和力臂，比较支点两侧的力矩。'},
  {id:'buoyancy',domain:'mechanics',title:'浮力与浮沉',description:'改变液体密度和方块密度，观察浸没体积和合力。'},
  {id:'pendulum',domain:'mechanics',title:'单摆',description:'比较摆长、重力和振幅如何影响周期。'},
  {id:'particle',domain:'electromagnetism',title:'带电粒子运动',description:'观察均匀电场和磁场如何改变粒子的运动。'},
  {id:'hall',domain:'electromagnetism',title:'霍尔元件',description:'改变磁场、电流和载流子，测量横向电压。'},
  {id:'rc',domain:'electromagnetism',title:'RC 电路暂态',description:'切换充电与放电，测量电容电压和电流。'},
  {id:'double-pendulum',domain:'mechanics',title:'双摆与混沌',description:'改变微小的初始摆角，比较两次运动和步长误差。'},
  {id:'induction',domain:'electromagnetism',title:'电磁感应',description:'在变化的磁场中测量固定回路的磁通与感应电动势。'},
  {id:'three-body',domain:'astrophysics',title:'三体引力',description:'从等质量八字轨道出发，比较轨迹、质心和守恒量。'},
  {id:'gravity-assist',domain:'astrophysics',title:'引力弹弓',description:'在恒星和行星参考系中比较航天器飞掠前后的速度与动能。'},
] as const

export function isExtension(value:unknown):value is Extension {
  return extendedTemplates.some(template=>template.id===value)
}

export function extensionUrl(extension:Extension,id?:string) {
  const domain=extendedTemplates.find(template=>template.id===extension)!.domain
  return appUrl('/lab?domain='+domain+'&extension='+extension+(id?'&id='+encodeURIComponent(id):''))
}

export const particleTemplates=[
  ['accelerator','静电粒子加速器'],['selector','速度选择器'],['electric-balance','带电粒子重力平衡'],
] as const

export function particleTemplateUrl(id:string) {return extensionUrl('particle')+'&model='+id}

export function createExtendedExperiment(extension:Extension,variant?:string|null):ExtendedExperiment {
  const now=new Date().toISOString()
  const title=extendedTemplates.find(template=>template.id===extension)!.title
  const header={version:1 as const,id:crypto.randomUUID(),title,createdAt:now,updatedAt:now}
  switch(extension) {
    case 'circuit-builder':return {...header,domain:'electromagnetism',extension,settings:{parts:[],wires:[]}}
    case 'optics-builder':return {...header,domain:'mechanics',extension,settings:{distance:2,height:.15,elements:[
      {id:crypto.randomUUID(),kind:'convex',x:.1,size:.65,focus:1},
      {id:crypto.randomUUID(),kind:'screen',x:2,size:.8,focus:1},
    ],wavelength:550,slitGap:.3,slitWidth:.03,screenDistance:1}}
    case 'pulley-builder':return {...header,domain:'mechanics',extension,settings:{load:3,effort:1.4,gravity:9.81,moving:1,anchor:'fixed'}}
    case 'thin-lens':return {...header,domain:'mechanics',extension,settings:{focus:.8,distance:1.5,height:.26}}
    case 'pulley':return {...header,domain:'mechanics',extension,settings:{left:1,right:1.4,gravity:9.81}}
    case 'lever':return {...header,domain:'mechanics',extension,settings:{left:1,right:2,armLeft:1.2,armRight:.6,gravity:9.81}}
    case 'buoyancy':return {...header,domain:'mechanics',extension,settings:{density:1000,blockDensity:700,side:.24,depth:.3,gravity:9.81,drag:3}}
    case 'pendulum':return {...header,domain:'mechanics',extension,settings:{length:1,mass:1,gravity:9.81,angle:20,angularSpeed:0}}
    case 'particle':{
      const settings:ParticleSettings={mass:1,charge:1,ex:0,ey:0,bz:2,vx:3,vy:0,gravity:0,gap:0}
      if(variant==='accelerator')Object.assign(settings,{mass:1.67262192595e-27,charge:1.602176634e-19,ex:80,bz:0,vx:5000,gap:.5})
      if(variant==='selector')Object.assign(settings,{ey:6})
      if(variant==='electric-balance')Object.assign(settings,{ey:9.81,bz:0,gravity:9.81})
      return {...header,title:particleTemplates.find(([id])=>id===variant)?.[1]??title,domain:'electromagnetism',extension,settings}
    }
    case 'hall':return {...header,domain:'electromagnetism',extension,settings:{current:.02,field:.5,density:1e22,thickness:.0001,carrier:'electron'}}
    case 'rc':return {...header,domain:'electromagnetism',extension,settings:{voltage:5,resistance:1000,capacitance:1000,initialVoltage:0,mode:'charge'}}
    case 'double-pendulum':return {...header,domain:'mechanics',extension,settings:{
      length1:1,length2:1,mass1:1,mass2:1,gravity:9.81,angle1:120,angle2:-20,speed1:0,speed2:0,perturbation:.05,
    }}
    case 'induction':return {...header,domain:'electromagnetism',extension,settings:{
      area:.25,field:.2,slope:.4,angle:30,resistance:2,closed:true,
    }}
    case 'three-body': {
      const vx=.466203685*Math.sqrt(SOLAR_GRAVITY),vy=.43236573*Math.sqrt(SOLAR_GRAVITY)
      return {...header,domain:'astrophysics',extension,settings:{perturbation:.005,bodies:[
        {mass:1,x:-.97000436,y:.24308753,vx,vy},
        {mass:1,x:.97000436,y:-.24308753,vx,vy},
        {mass:1,x:0,y:0,vx:-2*vx,vy:-2*vy},
      ]}}
    }
    case 'gravity-assist': {
      const speed=Math.sqrt(SOLAR_GRAVITY/1.001)
      return {...header,domain:'astrophysics',extension,settings:{measurementRadius:.05,bodies:[
        {mass:1,x:0,y:0,vx:0,vy:-.001*speed},
        {mass:.001,x:1,y:0,vx:0,vy:speed},
        {mass:1e-8,x:.935,y:.02,vx:1,vy:speed-.8},
      ]}}
    }
  }
}
