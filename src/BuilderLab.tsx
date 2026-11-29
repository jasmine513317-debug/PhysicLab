import { useState } from 'react'
import { Download,Save } from 'lucide-react'
import { createExtendedExperiment,extendedTemplates,extensionUrl,type BuilderScene } from './extended-experiments'
import { saveExtended } from './repository'
import { downloadText } from './download'
import { appUrl } from './routes'
import { CircuitBuilder } from './CircuitBuilder'
import { OpticsBuilder,PulleyBuilder } from './OpticsPulleyBuilder'
import './builderLab.css'

export function BuilderLab({initial,updateSavedAddress}:{initial:BuilderScene;updateSavedAddress:(id:string)=>void}) {
  const [scene,setScene]=useState(initial)
  const [message,setMessage]=useState('')
  const [saving,setSaving]=useState(false)
  const [generation,reset]=useState(0)
  const template=extendedTemplates.find(item=>item.id===scene.extension)!
  const challenge={
    'circuit-builder':'载入串联示例，断开一根导线，比较断开前后的电流。',
    'optics-builder':'沿导轨移动凸透镜，观察光屏落点怎样变化。',
    'pulley-builder':'调高载荷，再切换绳端固定点，比较配重位移和绳张力。',
  }[scene.extension]
  async function save() {
    setSaving(true);setMessage('')
    try {await saveExtended(scene);updateSavedAddress(scene.id);setMessage('已保存到实验库。')}
    catch(error){setMessage(error instanceof Error?error.message:'保存失败。')}
    finally{setSaving(false)}
  }
  return <main className="astronomy-lab builder-lab page-width" data-domain={scene.extension==='optics-builder'?'optics':scene.domain}>
    <header className="page-mast"><div>
      <a className="builder-back" href={appUrl('/lab?new=1&choose=1')}>← 实验方向与模型</a>
      <h1>{template.title}</h1><p className="page-deck">{template.description}</p>
      <details className="builder-challenge"><summary>试做任务</summary><p>{challenge}</p></details>
    </div></header>
    <div className="builder-actions">
      <label>实验名称<input maxLength={100} value={scene.title} onChange={e=>setScene({...scene,title:e.target.value})}/></label>
      {scene.extension==='optics-builder'&&<a className="button compact" href={extensionUrl('thin-lens')}>凸透镜单镜实验</a>}
      <button className="button compact" onClick={()=>downloadText(scene.title,'json','application/json',JSON.stringify(scene,null,2))}><Download size={15}/>导出 JSON</button>
      <button className="button compact" disabled={saving} onClick={()=>{
        const fresh=createExtendedExperiment(scene.extension)
        if(fresh.extension==='circuit-builder'||fresh.extension==='optics-builder'||fresh.extension==='pulley-builder')
          setScene({...fresh,id:scene.id,title:scene.title,createdAt:scene.createdAt})
        reset(value=>value+1);setMessage('已恢复模板初始条件。')
      }}>恢复模板初始条件</button>
      <button className="button compact primary" disabled={saving||!scene.title.trim()} onClick={()=>void save()}><Save size={15}/>{saving?'保存中…':'保存实验'}</button>
    </div>
    {message&&<p className="builder-message" role="status">{message}</p>}
    {scene.extension==='circuit-builder'?<CircuitBuilder key={generation} model={scene.settings} change={settings=>setScene({...scene,settings})}/>:
      scene.extension==='optics-builder'?<OpticsBuilder key={generation} model={scene.settings} change={settings=>setScene({...scene,settings})}/>:
      <PulleyBuilder key={generation} model={scene.settings} change={settings=>setScene({...scene,settings})}/>}
  </main>
}
