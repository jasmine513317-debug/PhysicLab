import { useCallback, useEffect, useRef } from 'react'
import type { SpatialWorkerReply, SpatialWorkerRequest } from './spatialWorker'

// Lazily starts the spatial background worker and routes replies to their requests.
// Returns false when workers are unavailable so callers can compute on the main thread.
export function useSpatialWorker() {
  const worker=useRef<Worker>(undefined)
  const requests=useRef(new Map<number,(reply:SpatialWorkerReply)=>void>())
  const serial=useRef(0)
  useEffect(()=>()=>{worker.current?.terminate();worker.current=undefined;requests.current.clear()},[])
  return useCallback((task:SpatialWorkerRequest,reply:(message:SpatialWorkerReply)=>void)=>{
    if(typeof Worker==='undefined')return false
    try {
      if(!worker.current) {
        const background=new Worker(new URL('./spatialWorker.ts',import.meta.url),{type:'module'})
        background.onmessage=(event:MessageEvent<SpatialWorkerReply>)=>{
          requests.current.get(event.data.id)?.(event.data)
          requests.current.delete(event.data.id)
        }
        background.onerror=()=>{
          for(const [id,receive] of requests.current)receive({id,kind:'error',error:'后台计算不可用。'})
          requests.current.clear();background.terminate();worker.current=undefined
        }
        worker.current=background
      }
      const id=++serial.current
      requests.current.set(id,reply)
      worker.current.postMessage({...task,id})
      return true
    } catch {return false}
  },[])
}
