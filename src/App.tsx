import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Activity, ArrowLeft, ArrowRight, ArrowUpRight, Atom, Check, CircleDot, Clock3, Copy, FolderOpen, HardDrive, Home as HomeIcon, LibraryBig, Menu, Orbit, Pencil, Plus, Shapes, Trash2, Triangle, Upload, Waves, X, Zap, type LucideIcon } from 'lucide-react'
import { emptyExperiment, type Experiment } from './model'
import { instantiate, templates, type TemplateId } from './templates'
import { deleteExperiment, duplicateExperiment, importExperiment, listExperiments, loadExperiment, renameExperiment, saveAstronomy, saveElectrostatic, saveExtended, storageFor } from './repository'
import { decodeLibraryImport } from './backup'
import { electrostaticTemplates, isElectrostatic } from './electrostatics'
import { astronomyTemplates, type SavedExperiment } from './astronomy'
import { extendedTemplates, extensionUrl, isExtension, particleTemplateUrl,particleTemplates,type Extension } from './extended-experiments'
import { downloadText } from './download'
import { SceneDiagram } from './Viewport'
import { appPath, appUrl } from './routes'
import { domains, type Domain } from './domains'
import { ExperimentChooser } from './ExperimentChooser'
import { SplashScreen } from './splash/SplashScreen'
const Lab = lazy(() => import('./Lab').then(module => ({default:module.Lab})))
const GeometryStudio = lazy(() => import('./GeometryStudio').then(module => ({default:module.GeometryStudio})))
const ElectrostaticLab = lazy(() => import('./ElectrostaticLab').then(module => ({default:module.ElectrostaticLab})))
const AstronomyLab = lazy(() => import('./AstronomyLab').then(module => ({default:module.AstronomyLab})))
const ExtendedLab = lazy(() => import('./ExtendedLab').then(module => ({default:module.ExtendedLab})))

const dates=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'long',day:'numeric'})
function useLibrary() {
  const [entries,setEntries]=useState<SavedExperiment[]>([])
  const [unreadable,setUnreadable]=useState<unknown[]>([])
  const [incomplete,setIncomplete]=useState(false)
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(true)
  async function refresh() {
    try {
      const {experiments,unreadable,incomplete}=await listExperiments()
      setEntries(experiments);setUnreadable(unreadable);setIncomplete(incomplete);setError('')
    }
    catch(e) {setError(message(e))}
    finally {setLoading(false)}
  }
  useEffect(()=>{void refresh()},[])
  return {entries,unreadable,incomplete,error,setError,refresh,loading}
}
export function message(e:unknown) { return e instanceof Error?e.message:'操作未完成，请重试。' }
const newLab=appUrl('/lab?new=1&choose=1')
function savedUrl(scene:SavedExperiment) {
  if('extension' in scene)return extensionUrl(scene.extension,scene.id)
  return appUrl('/lab?'+('domain' in scene?'domain='+scene.domain+'&':'')+'id='+encodeURIComponent(scene.id))
}
function sceneDomain(scene:SavedExperiment):Domain['id'] {
  if('extension' in scene)return extendedTemplates.find(item=>item.id===scene.extension)?.domain??'mechanics'
  if(isElectrostatic(scene))return 'electromagnetism'
  return 'domain' in scene?'astrophysics':'mechanics'
}
function SceneKind({scene}:{scene:SavedExperiment}) {
  if('extension' in scene)return <span className="preview-glyph" aria-hidden="true"><Activity size={26}/><small>{extendedTemplates.find(item=>item.id===scene.extension)?.title??'扩展实验'}</small></span>
  if(isElectrostatic(scene))return <span className="preview-glyph" aria-hidden="true"><Zap size={26}/><small>静电场</small></span>
  if('domain' in scene)return <span className="preview-glyph" aria-hidden="true"><Orbit size={26}/><small>双体轨道</small></span>
  return scene.bodies.length?<SceneDiagram scene={scene}/>:<span className="preview-empty" aria-hidden="true"><CircleDot size={22}/></span>
}
const kindLabels:{[key in Domain['id']]:string}={mechanics:'经典力学',electromagnetism:'电磁学',astrophysics:'天体物理'}

type Page='lab'|'geometry'|'library'
const sidebarTemplateGroups:readonly {domain:Domain;items:readonly {title:string;url:string}[]}[]=[
  {domain:domains[0],items:[
    ...templates.map(item=>({title:item.title,url:appUrl('/lab?template='+item.id)})),
    ...extendedTemplates.filter(item=>item.domain==='mechanics').map(item=>({title:item.title,url:extensionUrl(item.id)})),
  ]},
  {domain:domains[1],items:[
    {title:'串并联直流电路',url:appUrl('/lab?new=1&domain=electromagnetism&space=electric&spaceModel=dc')},
    {title:'三维静电粒子加速器',url:appUrl('/lab?new=1&domain=electromagnetism&space=electric&spaceModel=accelerator')},
    {title:'三维霍尔元件',url:appUrl('/lab?new=1&domain=electromagnetism&space=electric&spaceModel=hall')},
    ...electrostaticTemplates.map(item=>({title:item.title,url:appUrl('/lab?domain=electromagnetism&preset='+item.id)})),
    ...extendedTemplates.filter(item=>item.domain==='electromagnetism').map(item=>({title:item.title,url:extensionUrl(item.id)})),
    ...particleTemplates.map(([id,title])=>({title,url:particleTemplateUrl(id)})),
  ]},
  {domain:domains[2],items:[
    ...astronomyTemplates.map(item=>({title:item.title,url:appUrl('/lab?domain=astrophysics&preset='+item.id)})),
    ...extendedTemplates.filter(item=>item.domain==='astrophysics').map(item=>({title:item.title,url:extensionUrl(item.id)})),
  ]},
]
function quickTemplateIcon(title:string):LucideIcon {
  if(/弹簧|摆|振动/.test(title))return Waves
  if(/电场|电荷|电势|电路|感应|粒子/.test(title))return Zap
  if(/轨道|引力|逃逸|三体|弹弓/.test(title))return Orbit
  if(/摩擦|曲线/.test(title))return Triangle
  return CircleDot
}
function AppShell({page,entries,error,loading,children}:{page:Page;entries:SavedExperiment[];error:string;loading:boolean;children:ReactNode}) {
  const [open,setOpen]=useState(false)
  useEffect(()=>{
    setOpen(false)
  },[page])
  useEffect(()=>{
    if(!open)return
    const overflow=document.body.style.overflow
    document.body.style.overflow='hidden'
    function closeOnEscape(event:KeyboardEvent) {
      if(event.key==='Escape')setOpen(false)
    }
    window.addEventListener('keydown',closeOnEscape)
    return ()=>{
      document.body.style.overflow=overflow
      window.removeEventListener('keydown',closeOnEscape)
    }
  },[open])
  return <>
    <button className={'sidebar-scrim'+(open?' open':'')} aria-label="关闭侧边栏" tabIndex={open?0:-1} onClick={()=>setOpen(false)}/>
    <aside id="app-sidebar" className={'app-sidebar'+(open?' open':'')} aria-label="实验导航" onClick={event=>{if((event.target as Element).closest('a'))setOpen(false)}}>
      <div className="sidebar-brand-row">
        <a className="brand" href={appUrl('/')} aria-label="PhysicLab Studio 首页"><span className="brand-mark"><Atom size={23} strokeWidth={1.5} aria-hidden="true"/></span><span className="sidebar-brand-text">PhysicLab <span className="brand-studio">Studio</span></span></a>
        <button className="icon sidebar-close" aria-label="关闭侧边栏" title="关闭侧边栏" onClick={()=>setOpen(false)}><X size={18}/></button>
      </div>
      <p className="sidebar-kicker">物理沙盒 · 本地实验库</p>
      <a className="button primary sidebar-new" href={newLab} aria-label="新建实验"><Plus size={17}/><span>新建实验</span></a>
      <nav className="sidebar-nav" aria-label="主导航">
        <span className="sidebar-nav-label" aria-hidden="true">工作区</span>
        <a href={appUrl('/')} title="首页"><HomeIcon size={18}/><span>首页</span></a>
        <a className={page==='lab'?'current':''} href={appUrl('/lab')} aria-current={page==='lab'?'page':undefined} title="实验台"><Activity size={18}/><span>实验台</span></a>
        <a className={page==='geometry'?'current':''} href={appUrl('/geometry')} aria-current={page==='geometry'?'page':undefined} title="几何工作室"><Shapes size={18}/><span>几何工作室</span></a>
        <a className={page==='library'?'current':''} href={appUrl('/experiments')} aria-current={page==='library'?'page':undefined} title="实验库"><LibraryBig size={18}/><span>实验库</span><span className="nav-count" aria-hidden="true">{entries.length||''}</span></a>
      </nav>
      <div className="sidebar-scroll">
        {error&&<p className="sidebar-message">{error}</p>}
        <section className="sidebar-section" aria-label="最近实验">
          <div className="sidebar-section-title"><span>最近实验</span>{entries.length>0&&<span className="nav-count" aria-hidden="true">{entries.length}</span>}</div>
          {loading?<p className="sidebar-empty">正在读取实验库…</p>:entries.length?<div className="sidebar-recent">{entries.slice(0,5).map(scene=><a key={scene.id} href={savedUrl(scene)} title={scene.title} data-domain={sceneDomain(scene)}>
            <span className="sidebar-recent-icon">{'extension' in scene?<Activity size={15}/>:isElectrostatic(scene)?<Zap size={15}/>:'domain' in scene?<Orbit size={15}/>:<FolderOpen size={15}/>}</span>
            <span className="sidebar-recent-copy"><strong>{scene.title}</strong><small>{dates.format(new Date(scene.updatedAt))}</small></span>
            <ArrowUpRight size={13} aria-hidden="true"/>
          </a>)}</div>:<p className="sidebar-empty">保存实验后会出现在这里。</p>}
        </section>
        <section className="sidebar-section sidebar-templates" aria-label="实验模板">
          <div className="sidebar-section-title"><span>实验模板</span><span className="nav-count" aria-hidden="true">{sidebarTemplateGroups.reduce((sum,group)=>sum+group.items.length,0)}</span></div>
          {sidebarTemplateGroups.map(group=><div className="sidebar-template-group" key={group.domain.id} data-domain={group.domain.id}>
            <div className="sidebar-template-heading"><i aria-hidden="true"/><group.domain.icon size={13} aria-hidden="true"/>{group.domain.name}</div>
            {group.items.map(item=>{const Icon=quickTemplateIcon(item.title);return <a key={group.domain.id+item.title} href={item.url} title={item.title}><Icon size={14} aria-hidden="true"/><span>{item.title}</span></a>})}
          </div>)}
        </section>
      </div>
      <div className="sidebar-footer"><HardDrive size={14} aria-hidden="true"/><span>数据保存在当前浏览器</span></div>
    </aside>
    <header className="mobile-topbar">
      <button className="icon mobile-menu" aria-label="打开侧边栏" title="打开侧边栏" aria-controls="app-sidebar" aria-expanded={open} onClick={()=>setOpen(true)}><Menu size={21}/></button>
      <a className="mobile-brand" href={appUrl('/')} aria-label="PhysicLab Studio 首页"><Atom size={20} strokeWidth={1.5} aria-hidden="true"/><span>PhysicLab</span></a>
      <a className="icon" href={page==='library'?newLab:appUrl('/experiments')} aria-label={page==='library'?'新建实验':'打开实验库'} title={page==='library'?'新建实验':'打开实验库'}>{page==='library'?<Plus size={19}/>:<FolderOpen size={18}/>}</a>
    </header>
    <main className="app-content" id="app-content">{children}</main>
  </>
}
function Library({entries,unreadable,incomplete,error,setError,refresh,loading}:ReturnType<typeof useLibrary>) {
  const [editing,setEditing]=useState('')
  const [title,setTitle]=useState('')
  const [pending,setPending]=useState('')
  const [busy,setBusy]=useState(false)
  async function action(fn:()=>Promise<unknown>) {
    setBusy(true)
    try {await fn();setEditing('');setPending('');await refresh()}
    catch(e){setError(message(e))}
    finally{setBusy(false)}
  }
  async function importScene(file:File) {
    await action(async()=>{
      const result=decodeLibraryImport(await file.text(),file.size)
      if(result.kind==='electrostatic')await saveElectrostatic(result.scene,true)
      else if(result.kind==='astronomy')await saveAstronomy(result.scene,true)
      else if(result.kind==='extended')await saveExtended(result.scene,true)
      else await importExperiment(result.scene,result.replay)
    })
  }
  function exportUnreadable() {
    try {downloadText('无法打开的实验','json','application/json',JSON.stringify(unreadable,null,2))}
    catch {setError('无法导出这些记录。原始记录仍保存在实验库中。')}
  }
  return <><div className="sheet-page"><main className="page-width library paper">
    <a href={appUrl('/')} className="text-button library-back"><ArrowLeft size={15}/> 首页</a>
    <header className="page-mast">
      <div>
        <p className="page-kicker"><span>PhysicLab</span><i aria-hidden="true"/><span>本地实验库</span></p>
        <h1>实验库</h1>
        <p className="page-deck">打开和管理保存在当前浏览器中的实验。</p>
      </div>
      <dl className="page-meta">
        <div><dt>记录</dt><dd>{String(entries.length).padStart(2,'0')}</dd></div>
        <div><dt>存储</dt><dd className="meta-text">当前浏览器</dd></div>
      </dl>
    </header>
    <div className="library-bar">
      <div className="library-bar-title"><h2>全部实验</h2><span>{loading?'读取中':entries.length?String(entries.length).padStart(2,'0')+' 条':'空'}</span></div>
      <div className="library-command">
        <label className="button import-button"><Upload size={15}/> 导入实验<input type="file" accept=".json,application/json" aria-label="导入实验 JSON" disabled={busy} onChange={e=>{
          const file=e.currentTarget.files?.[0]
          e.currentTarget.value=''
          if(file)void importScene(file)
        }}/></label>
        <a href={newLab} className="button primary"><Plus size={17}/> 创建实验</a>
      </div>
    </div>
    {error&&<div className="error-banner" role="alert">{error}</div>}
    {incomplete&&<p className="library-warning error-banner" role="status">部分实验存储暂时无法读取。可以继续使用已加载的实验。</p>}
    {unreadable.length>0&&<div className="library-warning error-banner" role="status"><span>{unreadable.length} 条记录无法打开，原始记录仍保留在此浏览器中。</span><button className="text-button" onClick={exportUnreadable}>导出原始记录</button></div>}
    {loading?<p className="muted">正在加载实验…</p>:entries.length===0?<div className="empty-library"><FolderOpen size={26}/><strong>暂无保存的实验</strong><p>在实验台保存后，实验会显示在这里。</p><a className="button" href={newLab}>打开实验台 <ArrowRight size={15}/></a></div>:
      <ol className="ledger">{entries.map((scene,index)=>{
        const domain=sceneDomain(scene)
        const DomainIcon=domains.find(item=>item.id===domain)?.icon??CircleDot
        return <li key={scene.id}><article className="ledger-row" data-domain={domain}>
        <span className="ledger-num" aria-hidden="true">{String(index+1).padStart(2,'0')}</span>
        <a className="ledger-plate" href={savedUrl(scene)} aria-label={'预览：'+scene.title}>
          <span className="preview-chip" aria-hidden="true"><DomainIcon size={10}/>{kindLabels[domain]}</span>
          <SceneKind scene={scene}/>
        </a>
        <div className="ledger-body">
          {editing===scene.id?<form className="rename-form" onSubmit={e=>{e.preventDefault();void action(()=>renameExperiment(scene.id,title,storageFor(scene)))}}><input autoFocus aria-label="实验名称" maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/><button className="icon" aria-label="确认重命名" disabled={busy}><Check size={16}/></button><button className="text-button" type="button" onClick={()=>setEditing('')}>取消</button></form>:<h2 className="ledger-title">{scene.title}</h2>}
          <p className="library-meta ledger-meta"><Clock3 size={12}/> 创建于 {dates.format(new Date(scene.createdAt))} <span>·</span> <b className="ledger-domain">{kindLabels[domain]}</b> <span>·</span> {'extension' in scene?extendedTemplates.find(item=>item.id===scene.extension)?.title:isElectrostatic(scene)?`${scene.charges.length} 个电荷`:`${scene.bodies.length} 个${'domain' in scene?'天体':'物体'}`}</p>
          {pending===scene.id?<div className="ledger-actions"><span>删除此实验？</span><button className="text-button danger" disabled={busy} onClick={()=>void action(()=>deleteExperiment(scene.id,storageFor(scene)))}>删除</button><button className="text-button" onClick={()=>setPending('')}>取消</button></div>:
          <div className="ledger-actions"><a className="text-button" href={savedUrl(scene)}>打开</a>
            <button className="icon" aria-label={'重命名：'+scene.title} title="重命名" disabled={busy} onClick={()=>{setTitle(scene.title);setEditing(scene.id)}}><Pencil size={15}/></button>
            <button className="icon" aria-label={'复制：'+scene.title} title="复制" disabled={busy} onClick={()=>void action(()=>duplicateExperiment(scene))}><Copy size={15}/></button>
            <button className="icon" aria-label={'删除：'+scene.title} title="删除" disabled={busy} onClick={()=>setPending(scene.id)}><Trash2 size={15}/></button>
          </div>}
        </div>
        <a className="ledger-open" href={savedUrl(scene)} aria-hidden="true" tabIndex={-1}>进入 <ArrowUpRight size={13}/></a>
      </article></li>})}</ol>}
  </main></div></>
}
function currentDomain() {
  const params = new URLSearchParams(location.search)
  const experiment=extendedTemplates.find(candidate=>candidate.id===params.get('extension'))
  return domains.find(candidate=>candidate.id===(experiment?.domain??params.get('domain')))??domains[0]
}

function readExtension(search:string|undefined) {
  const value=new URLSearchParams(search).get('extension')
  return isExtension(value)?value:undefined
}

function Workspace() {
  const params=new URLSearchParams(location.search)
  if(params.has('choose'))return <ExperimentChooser groups={sidebarTemplateGroups}/>
  if(params.get('space')==='electric')return <MechanicsWorkspace search={location.search} active updateSavedAddress={()=>{}}/>
  return <DomainWorkspace/>
}

function DomainWorkspace() {
  const domain=currentDomain()
  const [searches,setSearches]=useState<Partial<Record<Domain['id'],string>>>(()=>({[domain.id]:location.search}))

  useEffect(()=>{
    function onBackOrForward() {
      const next=currentDomain(),search=location.search
      setSearches(previous=>previous[next.id]===undefined?{...previous,[next.id]:search}:previous)
    }
    window.addEventListener('popstate',onBackOrForward)
    return ()=>window.removeEventListener('popstate',onBackOrForward)
  },[])

  function updateSavedAddress(id:string,scope:Domain['id']='mechanics',extension?:Extension) {
    if(currentDomain().id!==scope)return
    const url=new URL(extension?extensionUrl(extension,id):appUrl('/lab'),location.origin)
    if(!extension) {
      if(scope!=='mechanics')url.searchParams.set('domain',scope)
      url.searchParams.set('id',id)
    }
    history.replaceState(null,'',url.pathname+url.search)
  }

  const inMechanics=domain.id==='mechanics'
  const mechanicsExtension=readExtension(searches.mechanics),electricExtension=readExtension(searches.electromagnetism),astronomyExtension=readExtension(searches.astrophysics)
  return <>
    {searches.mechanics!==undefined&&<div hidden={!inMechanics}>{mechanicsExtension?<Suspense fallback={<main className="page-width library"><p>正在打开实验…</p></main>}>
      <ExtendedLab search={searches.mechanics} extension={mechanicsExtension} active={inMechanics} updateSavedAddress={id=>updateSavedAddress(id,'mechanics',mechanicsExtension)}/>
    </Suspense>:<MechanicsWorkspace search={searches.mechanics} active={inMechanics} updateSavedAddress={updateSavedAddress}/>}</div>}
    {searches.electromagnetism!==undefined&&<div hidden={domain.id!=='electromagnetism'}><Suspense fallback={<main className="page-width library"><p>正在打开静电实验…</p></main>}>
      {electricExtension?<ExtendedLab search={searches.electromagnetism} extension={electricExtension} active={domain.id==='electromagnetism'} updateSavedAddress={id=>updateSavedAddress(id,'electromagnetism',electricExtension)}/>:<ElectrostaticLab search={searches.electromagnetism} updateSavedAddress={id=>updateSavedAddress(id,'electromagnetism')}/>}
    </Suspense></div>}
    {searches.astrophysics!==undefined&&<div hidden={domain.id!=='astrophysics'}><Suspense fallback={<main className="page-width library"><p>正在打开双体实验…</p></main>}>
      {astronomyExtension?<ExtendedLab search={searches.astrophysics} extension={astronomyExtension} active={domain.id==='astrophysics'} updateSavedAddress={id=>updateSavedAddress(id,'astrophysics',astronomyExtension)}/>:<AstronomyLab search={searches.astrophysics} active={domain.id==='astrophysics'} updateSavedAddress={id=>updateSavedAddress(id,'astrophysics')}/>}
    </Suspense></div>}
  </>
}

function LabFallback() {
  return <main className="lab lab-loading" aria-busy="true">
    <div className="lab-top" aria-hidden="true">
      <div className="lab-identity"><span className="skeleton skeleton-icon"/><span className="skeleton skeleton-title"/></div>
      <span className="skeleton skeleton-run"/>
      <div className="lab-actions"><span className="skeleton skeleton-actions"/></div>
    </div>
    <div className="lab-loading-stage"><Activity size={18} aria-hidden="true"/><p>正在打开实验台…</p><i aria-hidden="true"/></div>
  </main>
}

function MechanicsWorkspace({search,active,updateSavedAddress}:{search:string;active:boolean;updateSavedAddress:(id:string)=>void}) {
  const params=useRef(new URLSearchParams(search)).current
  const id=params.get('id')
  const [scene,setScene]=useState<Experiment|null>(null)
  const [error,setError]=useState('')
  useEffect(()=>{
    let mounted=true
    if(id) void loadExperiment(id).then(value=>{if(mounted)setScene(value)}).catch(e=>{if(mounted)setError(message(e))})
    else {
      const requested=params.get('template')
      const template=templates.find(t=>t.id===requested)
      setScene(params.has('new')?emptyExperiment():instantiate((template?.id??'projectile') as TemplateId,{lineSurfaces:true}))
    }
    return ()=>{mounted=false}
  },[id,params])
  return scene?<Suspense fallback={<LabFallback/>}><Lab initial={scene} initiallySaved={Boolean(id)} active={active} spaceAstronomy={params.get('space')==='astronomy'} spaceElectric={params.get('space')==='electric'} updateSavedAddress={updateSavedAddress}/></Suspense>:<main className="page-width library">
    {error?<><p className="error-banner" role="alert">{error}</p><a className="button" href={appUrl('/experiments')}><ArrowLeft size={15}/> 返回实验库</a></>:<p className="muted">正在打开实验台…</p>}
  </main>
}
class ErrorBoundary extends Component<{children:ReactNode},{error:string}> {
  state={error:''}
  static getDerivedStateFromError(e:unknown) {return {error:message(e)}}
  render() {return this.state.error?<main className="page-width library"><h1>无法打开 PhysicLab</h1><p role="alert">{this.state.error}</p><a className="button" href={appUrl('/')}>返回首页</a></main>:this.props.children}
}
function WorkspaceApp({page}:{page:Page}) {
  const library=useLibrary()
  return <AppShell page={page} entries={library.entries} error={library.error} loading={library.loading}>
    {page==='lab'?<Workspace/>:page==='library'?<Library {...library}/>:
      <Suspense fallback={<main className="page-width library"><p>正在打开几何工作室…</p></main>}><GeometryStudio/></Suspense>}
  </AppShell>
}
export function App() {
  const path=appPath(location.pathname)
  const page=path==='/lab'?'lab':path==='/experiments'?'library':path==='/geometry'?'geometry':undefined
  return <ErrorBoundary>{page?<WorkspaceApp page={page}/>:<SplashScreen ready/>}</ErrorBoundary>
}
