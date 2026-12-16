import { useId } from 'react'
import type { Domain } from '../domains'

export function Insignia() {
  return <svg width="38" height="38" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <g stroke="currentColor" strokeWidth="1.7" transform="rotate(-34 20 20)">
      <circle cx="20" cy="20" r="13"/>
      <ellipse cx="20" cy="20" rx="20" ry="6"/>
      <path d="M7 20h26M9 13h22M9 27h22" strokeWidth="1"/>
    </g>
    <circle cx="32" cy="6" r="3.5" fill="var(--accent)"/>
  </svg>
}

export function Diagram({subject}: {subject: Domain['id'] | 'geometry' | 'spatial'}) {
  const id=useId()
  const ball='url(#'+id+')'
  const lines=Array.from({length:15},(_,i)=>i-7)
  return <svg className="subject-diagram" viewBox="0 0 220 128" fill="none" stroke="currentColor" strokeWidth="1.05" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <defs>
      <pattern id={id} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
        <path d="M0 0V3" strokeWidth="1.7"/>
      </pattern>
    </defs>
    {subject==='mechanics' && <>
      <path d="M36 13H181M36 16H181" strokeWidth="1.6"/>
      {Array.from({length:5},(_,i)=>71+i*21).map((x,i)=>
        <g key={x} transform={i===0?'rotate(38 71 16)':undefined}>
          <path d={`M${x-4} 16l4 75 4-75`}/>
          <circle cx={x} cy="94" r="10.4" fill={i===0?'var(--mark)':ball}/>
        </g>)}
      <path d="M22 77A78 78 0 0 0 71 94V16M155 94A78 78 0 0 0 199 80" strokeDasharray="3 4"/>
      <path d="M191 79l8 1-3 7"/>
    </>}
    {subject==='electromagnetism' && <>
      {[-1,1].map(side=><g key={side} transform={`translate(110 65) scale(1 ${side})`}>
        {[16,32,51,70,87,103,121].map((w,i)=>
          <path key={w} d={`M-45 0C${-w} ${-13-i*10.5} ${w} ${-13-i*10.5} 45 0`}/>)}
        <path d="M-45 0Q-66-30-95-28M45 0Q66-30 95-28M-45 0L-98-11M45 0L98-11"/>
      </g>)}
      <path d="M15 65H205M106 35l6-3-6-3M106 100l6-3-6-3"/>
      <circle cx="65" cy="65" r="11" fill="var(--mark)"/><circle cx="155" cy="65" r="11" fill="var(--paper)"/>
      <path d="M60 65h10m-5-5v10M150 65h10" strokeWidth="1.8"/>
    </>}
    {subject==='astrophysics' && <g transform="rotate(-23 110 64)">
      <circle cx="110" cy="64" r="39" fill={ball}/>
      {lines.map(i=><path key={i} d={`M${110-Math.sqrt(1521-i*i*25)} ${64+i*5}q${Math.sqrt(1521-i*i*25)} 13 ${2*Math.sqrt(1521-i*i*25)} 0`} strokeWidth=".7"/>)}
      {[70,74,78,86,90].map(r=><path key={r} d={`M74 49A${r} 17 0 1 0 146 49`}/>)}
      <circle cx="174" cy="33" r="5" fill="var(--mark)"/>
    </g>}
    {subject==='geometry' && <>
      {[-1,1].map(side=><g key={side} transform={`translate(110 65) scale(${side} 1)`}>
        {lines.map(i=><path key={i} d={Array.from({length:33},(_,j)=>{
          const u=j/16-1, v=i/7
          return (j?'L':'M')+((u+v)*46).toFixed(2)+' '+((u-v)*12+(u*u-v*v)*37).toFixed(2)
        }).join('')}/>)}
      </g>)}
      <path d="M110 10V114" strokeDasharray="3 4"/><circle cx="110" cy="65" r="4" fill="var(--mark)"/>
    </>}
    {subject==='spatial' && <>
      {lines.filter(i=>i%2===0).map(i=><ellipse key={i} cx="110" cy="65" rx="72" ry="24" transform={`rotate(${i*8} 110 65)`}/>)}
      <circle cx="110" cy="65" r="14" fill="var(--mark)"/>
    </>}
  </svg>
}
