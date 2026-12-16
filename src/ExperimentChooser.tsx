import { Diagram } from './splash/Diagram'
import { useState, useEffect, useRef } from 'react'
import { ArrowUpRight, RotateCcw } from 'lucide-react'
import { appUrl } from './routes'
import { domains, type Domain } from './domains'
import { extensionUrl } from './extended-experiments'
import './experimentChooser.css'

const spatialModels=[['solar','太阳系 · J2000'],['binary','双星系统'],['three','空间三体'],['impact','行星碰撞'],
  ['tidalCapture','引力捕获 · 三体交换'],['capture','引力捕获 · 人工耗能'],['accretion','黑洞与周围天体'],['blackholes','双黑洞系统'],
  ['binaryPN','双黑洞 · 1PN 圆轨道'],['mergerReplay','双黑洞合并 · SXS 数值回放'],['ringdown','双黑洞合并残骸 · 振铃'],['collapse','均匀无压球坍缩'],
  ['orbit','倾斜双体轨道'],['escape','空间逃逸'],['assist','空间引力飞掠']] as const

const directions:{domain:Domain;href:string;label:string}[]=[
  {domain:domains[0],href:appUrl('/lab?new=1&domain=mechanics'),label:'力学'},
  {domain:domains[1],href:appUrl('/lab?new=1&domain=electromagnetism&space=electric'),label:'电磁学'},
  {domain:domains[2],href:appUrl('/lab?new=1&domain=astrophysics'),label:'天体物理'},
]

const subjects=[
  {id:'',label:'全部方向'},
  ...domains.map(domain=>({id:domain.id,label:domain.name})),
  {id:'optics',label:'光学'},
]
const searchText=(value:string)=>value.normalize('NFKC').toLowerCase()

export function ExperimentChooser({groups}:{groups:readonly {domain:Domain;items:readonly {title:string;url:string}[]}[]}) {
  const [query,setQuery]=useState(()=>new URLSearchParams(location.search).get('q') ?? '')
  const [level,setLevel]=useState(()=>{
    const value=new URLSearchParams(location.search).get('level')
    return value==='基础'||value==='进阶' ? value : ''
  })
  const [subject,setSubject]=useState(()=>{
    const value=new URLSearchParams(location.search).get('subject') ?? ''
    return subjects.some(item=>item.id===value)?value:''
  })
  const allSubjects=useRef<HTMLButtonElement>(null)
  const resetFilters=()=>{
    setQuery('')
    setLevel('')
    setSubject('')
    allSubjects.current?.focus()
  }
  useEffect(()=>{
    const url=new URL(location.href)
    for(const [key,value] of [['q',query],['level',level],['subject',subject]]) {
      if(value) url.searchParams.set(key,value)
      else url.searchParams.delete(key)
    }
    if(url.href!==location.href) history.replaceState(history.state,'',url)
  },[query,level,subject])
  useEffect(()=>{
    if(location.hash==='#experiment-models-title') {
      document.getElementById('experiment-models-title')?.scrollIntoView()
    }
  },[])
  const keywords=searchText(query).trim().split(/\s+/).filter(Boolean)
  const isFiltered=Boolean(keywords.length||level||subject)
  const opticsUrls=new Set([extensionUrl('thin-lens'),extensionUrl('optics-builder')])
  const optics=groups.flatMap(group=>group.items.filter(item=>opticsUrls.has(item.url)))
  const modelGroups=[...groups.map(({domain,items})=>({id:domain.id,name:domain.name,items:[
    ...(domain.id==='astrophysics'?spatialModels.map(([id,title])=>({title,url:appUrl('/lab?new=1&space=astronomy&spaceModel='+id)})):[]),
    ...items.filter(item=>!opticsUrls.has(item.url)),
  ]})),{id:'optics',name:'光学',items:optics}].map(group=>({...group,
    items:group.items.map(item=>({...item,level:/三体|黑洞|坍缩|捕获|飞掠|混沌|干涉|自由接线|感应|速度选择|加速器/.test(item.title)?'进阶':'基础'}))
      .filter(item=>{
        if(level&&item.level!==level)return false
        const searchIndex=searchText(item.title+' '+group.name)
        return keywords.every(keyword=>searchIndex.includes(keyword))
      }),
  }))
  const visible=modelGroups.filter(group=>(!subject||group.id===subject)&&group.items.length)
  const resultCount=visible.reduce((total,group)=>total+group.items.length,0)
  return <div className="sheet-page"><section className="experiment-chooser page-width paper" aria-labelledby="experiment-chooser-title">
    <h1 id="experiment-chooser-title">选择实验方向</h1>
    <div className="chooser-directions">
      {directions.map(({domain,href,label})=>
        <a href={href} key={domain.id} data-domain={domain.id} aria-label={label}>
          <Diagram subject={domain.id}/>
          <div><h2>{domain.name}</h2><p>{domain.description}</p></div>
          <ArrowUpRight size={19} aria-hidden="true"/>
        </a>
      )}
      <a className="chooser-space-link" href={appUrl('/lab?new=1&space=astronomy')} aria-label="三维天体物理">
        <Diagram subject="spatial"/>
        <div><h2>三维天体物理</h2><p>在三维空间中模拟天体轨道。</p></div>
        <ArrowUpRight size={19} aria-hidden="true"/>
      </a>
    </div>

    <section className="chooser-index" aria-labelledby="experiment-models-title">
      <div className="chooser-index-head">
        <h2 id="experiment-models-title">全部实验 <small aria-live="polite">{resultCount} 个模型</small></h2>
        <div className="chooser-index-filters">
          <label className="chooser-search">查找模型<input type="search" name="q" autoComplete="off" autoFocus={location.hash==='#experiment-models-title' && matchMedia('(pointer: fine)').matches} value={query} onChange={e=>setQuery(e.target.value)} placeholder="例如：浮力、电磁学 电路"/></label>
          <label className="chooser-search">模板难度<select name="level" autoComplete="off" value={level} onChange={e=>setLevel(e.target.value)}><option value="">全部</option><option>基础</option><option>进阶</option></select></label>
        </div>
      </div>
      <div className="chooser-subject-bar">
        <div className="chooser-subjects" role="group" aria-label="按实验方向筛选">
          {subjects.map(({id,label})=><button type="button" key={id} ref={id===''?allSubjects:undefined}
            aria-pressed={subject===id} onClick={()=>setSubject(id)}>{label}</button>)}
        </div>
        {isFiltered&&<button type="button" className="chooser-reset" onClick={resetFilters}>
          <RotateCcw size={15} aria-hidden="true"/>清除筛选
        </button>}
      </div>
      <div className="chooser-details">
        {visible.map(({id,name,items})=><details key={id+isFiltered} data-domain={id} open={isFiltered?true:undefined}>
          <summary>{name}<span className="chooser-detail-count" aria-hidden="true">{String(items.length).padStart(2,'0')}</span></summary>
          <div className="chooser-detail-body">
            <ul>{items.map(item=><li key={item.url}><a href={item.url}>{item.title}<ArrowUpRight size={11} aria-hidden="true"/></a></li>)}</ul>
          </div>
        </details>)}
      </div>
      {!resultCount&&<div className="chooser-empty">
        <strong>没有找到匹配的实验模型</strong>
        <p>可以试试更短的关键词，或清除筛选查看全部实验。</p>
      </div>}
    </section>
  </section></div>
}
