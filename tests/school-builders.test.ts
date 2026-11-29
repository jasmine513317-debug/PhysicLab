import { expect,it } from 'vitest'
import { circuitSettings,interference,pin,solveCircuit,tackle,traceRays,type CircuitPart } from '../src/schoolBuilders'
import { createExtendedExperiment,extendedSchema } from '../src/extended-experiments'

const part=(id:string,kind:CircuitPart['kind'],value=1):CircuitPart=>({id,kind,value,x:0,y:0,z:0,closed:true})
it('solves a multi-branch circuit with ideal meters and an open branch',()=>{
  const parts=[part('B','battery',6),part('R','resistor',12),part('S','resistor',6),part('A','ammeter'),part('V','voltmeter'),part('K','switch')]
  const wires:[string,string][]=[['B:0','A:0'],['A:1','R:0'],['R:1','B:1'],['B:0','S:0'],['S:1','K:0'],['K:1','B:1'],['V:0','B:0'],['V:1','B:1']]
  const run=()=>solveCircuit(circuitSettings.parse({parts,wires})).readings!
  expect(run()[3].current).toBeCloseTo(.5)
  expect(run()[4].voltage).toBeCloseTo(6)
  expect(run()[0].current).toBeCloseTo(-1.5)
  parts[5].closed=false
  expect(run()[0].current).toBeCloseTo(-.5)
  expect(run()[5].voltage).toBeCloseTo(6)
})
it('detects a shorted ideal source and rejects malformed persisted wiring',()=>{
  const parts=[part('B','battery',9)]
  expect(solveCircuit({parts,wires:[[pin('B',0),pin('B',1)]]}).error).toMatch(/短路/)
  expect(circuitSettings.safeParse({parts,wires:[['B:0','missing:0']]}).success).toBe(false)
})
it('focuses two rays at the calculated image plane and resolves double-slit minima',()=>{
  const scene=createExtendedExperiment('optics-builder')
  if(scene.extension!=='optics-builder')throw new Error('Wrong template')
  const optics={...scene.settings,distance:1.9,height:0,elements:[
    {id:'L',kind:'convex' as const,x:.1,focus:1,size:2},
    {id:'S',kind:'screen' as const,x:2.1,focus:1,size:2},
  ]}
  const rays=traceRays(optics)
  expect(rays.every(ray=>Math.abs(ray.hit?.y??Infinity)<1e-12)).toBe(true)
  expect(interference(optics,0)).toBe(1)
  const sine=optics.wavelength*1e-9/(2*optics.slitGap*1e-3)
  const position=optics.screenDistance*sine/Math.sqrt(1-sine*sine)
  expect(interference(optics,position)).toBeCloseTo(0,10)
})
it('conserves rope length, force and energy in ideal tackle configurations',()=>{
  const scene=createExtendedExperiment('pulley-builder')
  if(scene.extension!=='pulley-builder')throw new Error('Wrong template')
  expect(extendedSchema.parse(scene)).toEqual(scene)
  for(const anchor of ['fixed','moving'] as const)for(const moving of [0,1,2,3,4]){
    const model={...scene.settings,anchor,moving}
    const r=tackle(model,.1)
    expect(r.supports).toBe(moving===0?1:2*moving+Number(anchor==='moving'))
    expect(r.effortTravel).toBeCloseTo(r.loadTravel*r.supports)
    expect(r.supports*r.tension-model.load*model.gravity).toBeCloseTo(model.load*r.acceleration)
    const v=r.acceleration*.1
    expect((model.load+model.effort*r.supports**2)*v*v/2).toBeCloseTo(model.gravity*(model.effort*r.effortTravel-model.load*r.loadTravel))
  }
})

it('releases a repositioned pulley from rest and respects the remaining travel',()=>{
  const start={load:3,effort:2,gravity:9.81,moving:1,anchor:'moving' as const,initialTravel:.08}
  const before=tackle(start)
  expect(before.loadTravel).toBe(.08)
  expect(before.effortTravel).toBeCloseTo(.24)
  const end=tackle(start,before.maxTime+1)
  expect(end.effortTravel).toBeCloseTo(.68)
  expect(tackle({...start,initialTravel:0},0).loadTravel).toBe(0)
})
