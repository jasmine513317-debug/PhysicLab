import { expect, it } from 'vitest'
import { dcReadings } from '../src/dcCircuit'
import { createExtendedExperiment, extendedSchema } from '../src/extended-experiments'
import { ExtendedSimulation } from '../src/extended-physics'
import { buoyancyValues, leverValues, pulleyValues, thinLens } from '../src/schoolMechanics'
import { spatialPreset } from '../src/spatialTemplates'
import { spatialSceneSchema } from '../src/spatialPhysics'

it('enforces the same rope tension and equal-and-opposite travel in the ideal pulley',()=>{
  const scene=extendedSchema.parse(createExtendedExperiment('pulley'))
  if(scene.extension!=='pulley')throw new Error('Wrong template')
  const {left,right,gravity}=scene.settings
  const {acceleration,tension}=pulleyValues(scene.settings)
  expect(acceleration).toBeGreaterThan(0)
  expect((tension-left*gravity)/left).toBeCloseTo(acceleration)
  expect((right*gravity-tension)/right).toBeCloseTo(acceleration)
  const run=new ExtendedSimulation(scene)
  for(let n=0;n<60;n++)run.step()
  expect(run.current.y).toBeCloseTo(acceleration*run.current.time**2/2)
  expect(run.current.vy).toBeCloseTo(acceleration*run.current.time)
})

it('balances a lever and turns it toward the greater moment when the mass changes',()=>{
  const scene=createExtendedExperiment('lever')
  if(scene.extension!=='lever')throw new Error('Wrong template')
  expect(leverValues(scene.settings).acceleration).toBeCloseTo(0)
  const run=new ExtendedSimulation({...scene,settings:{...scene.settings,right:3}})
  expect(run.step().angle).toBeLessThan(0)
})

it('computes Archimedes force at partial and full immersion and allows a light cube to rise',()=>{
  const scene=createExtendedExperiment('buoyancy')
  if(scene.extension!=='buoyancy')throw new Error('Wrong template')
  const {side,density,gravity}=scene.settings
  expect(buoyancyValues(scene.settings,0).force).toBeCloseTo(density*gravity*side**3/2)
  expect(buoyancyValues(scene.settings,side).volume).toBe(0)
  expect(buoyancyValues(scene.settings,-side).volume).toBeCloseTo(side**3)
  expect(new ExtendedSimulation(scene).step().vy).toBeGreaterThan(0)
})

it('distinguishes signed real, virtual and focal-plane images',()=>{
  expect(thinLens({focus:1,distance:2,height:.1})).toEqual({image:2,magnification:-1,imageHeight:-.1})
  expect(thinLens({focus:1,distance:.5,height:.1})).toEqual({image:-1,magnification:2,imageHeight:.2})
  expect(thinLens({focus:1,distance:1,height:.1})).toBeUndefined()
})

it('preserves circuit settings and satisfies the voltage and current laws',()=>{
  const model=spatialSceneSchema.parse(spatialPreset('dc')).dc!
  const series=dcReadings(model)
  expect(series.currents).toEqual([.2,.2])
  expect(series.voltages[0]+series.voltages[1]).toBeCloseTo(model.voltage)
  const parallel=dcReadings({...model,wiring:'parallel'})
  parallel.voltages.forEach(voltage=>expect(voltage).toBeCloseTo(6))
  expect(parallel.currents[0]+parallel.currents[1]).toBeCloseTo(parallel.total)
  expect(dcReadings({...model,closed:false}).total).toBe(0)
})
