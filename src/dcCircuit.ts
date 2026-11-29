import type { SpatialScene } from './spatialPhysics'

export function dcReadings(circuit:NonNullable<SpatialScene['dc']>) {
  const {first,second,voltage,wiring,closed}=circuit
  const series=wiring==='series'
  const resistance=series?first+second:1/(1/first+1/second)
  const total=closed?voltage/resistance:0
  const currents=series?[total,total]:closed?[voltage/first,voltage/second]:[0,0]
  return {resistance,total,currents,voltages:[currents[0]*first,currents[1]*second],power:voltage*total}
}
