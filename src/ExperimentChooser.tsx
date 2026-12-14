import type { CSSProperties } from 'react'
import { useState } from 'react'
import { ArrowUpRight, Box } from 'lucide-react'
import { appUrl } from './routes'
import { domains, type Domain } from './domains'
import { extensionUrl } from './extended-experiments'
import './experimentChooser.css'

const spatialModels=[['solar','太阳系 · J2000'],['binary','双星系统'],['three','空间三体'],['impact','行星碰撞'],
  ['tidalCapture','引力捕获 · 三体交换'],['capture','引力捕获 · 人工耗能'],['accretion','黑洞与周围天体'],['blackholes','双黑洞系统'],
  ['binaryPN','双黑洞 · 1PN 圆轨道'],['mergerReplay','双黑洞合并 · SXS 数值回放'],['ringdown','双黑洞合并残骸 · 振铃'],['collapse','均匀无压球坍缩'],
  ['orbit','倾斜双体轨道'],['escape','空间逃逸'],['assist','空间引力飞掠']] as const

const directions:{domain:Domain;href:string;index:string;code:string;note:string;label:string}[]=[
  {domain:domains[0],href:appUrl('/lab?new=1&domain=mechanics'),index:'01',code:'Mechanics',note:'刚体 · 斜面 · 弹簧 · 绳杆',label:'力学'},
  {domain:domains[1],href:appUrl('/lab?new=1&domain=electromagnetism&space=electric'),index:'02',code:'Electromagnetism',note:'三维电磁工作台',label:'电磁学'},
  {domain:domains[2],href:appUrl('/lab?new=1&domain=astrophysics'),index:'03',code:'Astrophysics',note:'轨道 · 双体 · 多体系统',label:'天体物理'},
]

export function ExperimentChooser({groups}:{groups:readonly {domain:Domain;items:readonly {title:string;url:string}[]}[]}) {
  const [query,setQuery]=useState('')
  const [level,setLevel]=useState('')
  const keyword=query.trim().toLowerCase()
  const opticsUrls=new Set([extensionUrl('thin-lens'),extensionUrl('optics-builder')])
  const optics=groups.flatMap(group=>group.items.filter(item=>opticsUrls.has(item.url)))
  const modelGroups=[...groups.map(({domain,items})=>({id:domain.id,name:domain.name,items:[
    ...(domain.id==='astrophysics'?spatialModels.map(([id,title])=>({title,url:appUrl('/lab?new=1&space=astronomy&spaceModel='+id)})):[]),
    ...items.filter(item=>!opticsUrls.has(item.url)),
  ]})),{id:'optics',name:'光学',items:optics}].map(group=>({...group,
    items:group.items.map(item=>({...item,level:/三体|黑洞|坍缩|捕获|飞掠|混沌|干涉|自由接线|感应|速度选择|加速器/.test(item.title)?'进阶':'基础'}))
      .filter(item=>(!level||item.level===level)&&(item.title.toLowerCase().includes(keyword)||group.name.toLowerCase().includes(keyword))),
  }))
  const visible=modelGroups.filter(group=>group.items.length)
  return <div className="sheet-page"><section className="experiment-chooser page-width paper" aria-labelledby="experiment-chooser-title">
    <header className="page-mast">
      <div>
        <p className="page-kicker"><span>PhysicLab</span><i aria-hidden="true"/><span>新建实验</span></p>
        <h1 id="experiment-chooser-title">选择实验方向</h1>
      </div>
    </header>

    <div className="chooser-triptych">
      {directions.map(({domain,href,index,code,note,label},position)=>{
        const Icon=domain.icon
        return <article className="chooser-column" key={domain.id} data-domain={domain.id} style={{'--i':position} as CSSProperties}>
          <a className="chooser-column-hit" href={href} aria-hidden="true" tabIndex={-1}/>
          <div className="chooser-column-body">
            <span className="chooser-head">
              <span className="chooser-figure" aria-hidden="true">{index}</span>
              <span className="chooser-code" aria-hidden="true">{code}</span>
            </span>
            <span className={'chooser-scene chooser-scene-'+domain.id} aria-hidden="true">
              {domain.id==='mechanics'?<svg viewBox="0 0 180 150" fill="none">
                <path className="scene-axis" d="M18 128H164M28 139V16"/>
                <path className="scene-trail" d="M30 121C52 119 57 57 88 48C119 39 127 87 158 25"/>
                <circle className="scene-point" cx="88" cy="48" r="5"/><circle className="scene-point scene-point-end" cx="158" cy="25" r="3"/>
              </svg>:domain.id==='electromagnetism'?<svg viewBox="0 0 180 150" fill="none">
                <g className="scene-field"><ellipse cx="90" cy="76" rx="22" ry="13"/><ellipse cx="90" cy="76" rx="43" ry="25"/><ellipse cx="90" cy="76" rx="66" ry="39"/><ellipse cx="90" cy="76" rx="87" ry="52"/></g>
                <circle className="scene-charge" cx="90" cy="76" r="11"/><path className="scene-plus" d="M90 70V82M84 76H96"/>
              </svg>:<svg viewBox="0 0 180 150" fill="none">
                <g className="scene-orbit"><ellipse cx="90" cy="76" rx="76" ry="29"/><ellipse cx="90" cy="76" rx="55" ry="18" transform="rotate(-28 90 76)"/><ellipse cx="90" cy="76" rx="38" ry="12" transform="rotate(34 90 76)"/></g>
                <circle className="scene-star" cx="90" cy="76" r="8"/><circle className="scene-planet" cx="151" cy="57" r="4"/><circle className="scene-planet scene-planet-small" cx="64" cy="43" r="3"/>
              </svg>}
            </span>
            <span className="chooser-title"><span className="chooser-icon" aria-hidden="true"><Icon size={15}/></span>{domain.name}</span>
            <p className="chooser-desc">{domain.description}</p>
            <span className="chooser-note" aria-hidden="true">{note}</span>
          </div>
          <a className="chooser-enter" href={href} aria-label={label}>
            <span>进入</span><i aria-hidden="true"/><ArrowUpRight size={13} aria-hidden="true"/>
          </a>
        </article>
      })}
    </div>

    <div className="chooser-spatial">
      <a className="chooser-spatial-link" href={appUrl('/lab?new=1&space=astronomy')} aria-label="三维天体物理">
        <span className="chooser-spatial-figure" aria-hidden="true">3D</span>
        <span className="chooser-spatial-main">
          <span className="chooser-title"><span className="chooser-icon" aria-hidden="true"><Box size={15}/></span>三维天体物理</span>
          <span className="chooser-spatial-caption">空间轨道模拟</span>
        </span>
        <span className="chooser-enter" aria-hidden="true"><span>打开</span><i/><ArrowUpRight size={13}/></span>
      </a>
    </div>

    <section className="chooser-index" aria-labelledby="experiment-models-title">
      <div className="chooser-index-head">
        <h2 id="experiment-models-title">全部实验</h2>
        <div className="chooser-index-filters">
          <label className="chooser-search">查找模型<input type="search" autoFocus={location.hash==='#experiment-models-title'} value={query} onChange={e=>setQuery(e.target.value)} placeholder="例如 浮力、滑轮、电路"/></label>
          <label className="chooser-search">模板难度<select value={level} onChange={e=>setLevel(e.target.value)}><option value="">全部</option><option>基础</option><option>进阶</option></select></label>
        </div>
      </div>
      <div className="chooser-details">
        {visible.map(({id,name,items},index)=><details key={id+Boolean(keyword||level)} data-domain={id} open={keyword||level?true:undefined}>
          <summary><span className="chooser-detail-index" aria-hidden="true">{String(index+1).padStart(2,'0')}</span>{name}<span className="chooser-detail-count" aria-hidden="true">{String(items.length).padStart(2,'0')}</span></summary>
          <div className="chooser-detail-body">
            <ul>{items.map((item,itemIndex)=><li key={item.url} style={{'--item-index':itemIndex} as CSSProperties}><a href={item.url}>{item.title}<span className="chooser-level" data-level={item.level} aria-hidden="true" title={'难度：'+item.level}><i/><i/></span><ArrowUpRight size={11} aria-hidden="true"/></a></li>)}</ul>
          </div>
        </details>)}
      </div>
      {modelGroups.every(group=>!group.items.length)&&<p role="status">没有找到匹配的实验模型。</p>}
    </section>
  </section></div>
}
