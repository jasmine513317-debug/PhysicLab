import type { Domain } from '../domains'

export function Diagram({subject}: {subject: Domain['id'] | 'geometry'}) {
  return <svg className="subject-diagram" viewBox="0 0 120 80" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {subject === 'mechanics' && <>
      <path d="M12 67H108M19 67V12" opacity=".45"/>
      <path d="M19 65Q59 -33 99 65" strokeDasharray="4 4"/>
      <path d="M19 65Q31 36 43 24" strokeWidth="2"/>
      <circle cx="43" cy="24" r="6" fill="currentColor"/>
      <path d="M53 18L68 9L61 8M68 9L66 16"/>
      <circle cx="99" cy="65" r="3"/>
    </>}
    {subject === 'electromagnetism' && <>
      {[false,true].map(lower => <g key={String(lower)} transform={lower?'translate(0 80) scale(1 -1)':undefined}>
        <path d="M33 33C37 -1 83 -1 87 33M39 35Q60 11 81 35M26 35Q18 26 9 26M94 35Q102 26 111 26"/>
        <path d="M57 8L62 11L57 14"/>
      </g>)}
      <circle cx="33" cy="40" r="9"/><circle cx="87" cy="40" r="9"/>
      <path d="M30 40H36M33 37V43M84 40H90M42 40H78"/>
    </>}
    {subject === 'astrophysics' && <g transform="rotate(-24 60 40)">
      <circle cx="60" cy="40" r="24" fill="currentColor" fillOpacity=".1"/>
      <path d="M38 31C2 35 5 53 60 53S118 35 82 31M37 34C12 38 23 48 60 48S108 38 83 34"/>
      <circle cx="96" cy="25" r="4" fill="currentColor"/>
    </g>}
    {subject === 'geometry' && <>
      <path d="M60 6L94 25V56L60 74L26 56V25Z" fill="currentColor" fillOpacity=".08"/>
      <path d="M26 25L60 43L94 25M60 43V74M26 56L60 6L94 56Z"/>
      <path d="M26 56L60 37L94 56M60 6V37" strokeDasharray="3 4" opacity=".6"/>
    </>}
  </svg>
}
