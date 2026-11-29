import { useEffect,useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { downloadText } from './download'
import { formatNumber } from './numberFormat'
import type { DataView } from './spatialWorkspace'

export type DataRow=Record<string,number|undefined>
export type Variable=readonly [key:string,label:string,unit:string,source?:'理论'|'误差'|'派生']
export type DataSeries={id:string;name:string;rows:readonly DataRow[]}
const colors=['#b3cced','#e8be83','#c6b7df','#8acfb8']
const pageSize=25

export function ExperimentData({title,variables,subjects,axis=variables[0][0],mode='严格物理',markers=[],settings,onSettings,focusSample}:{
  title:string;variables:readonly Variable[];subjects:readonly DataSeries[];axis?:string;mode?:string;markers?:readonly number[];
  settings?:DataView;onSettings?:(settings:DataView)=>void;focusSample?:{time:number;unit?:string}
}) {
  const [abscissa,setAbscissa]=useState(settings?.abscissa??axis)
  const [subjectId,setSubject]=useState(settings?.subjectId??'')
  const [compareId,setCompare]=useState(settings?.compareId??'')
  const [ordinate,setOrdinate]=useState(settings?.ordinate??variables[1]?.[0]??axis)
  const [extra,setExtra]=useState<string[]>(settings?.extra??[])
  const [start,setStart]=useState(settings?.start??'')
  const [end,setEnd]=useState(settings?.end??'')
  const [view,setView]=useState<'plot'|'table'>('plot')
  const [page,setPage]=useState(0)
  useEffect(()=>{setPage(0)},[abscissa,subjectId,compareId,start,end])
  useEffect(()=>{onSettings?.({abscissa,ordinate,subjectId,compareId,extra,start,end})},
    [onSettings,abscissa,ordinate,subjectId,compareId,extra,start,end])
  const subject=subjects.find(item=>item.id===subjectId)??subjects[0]
  const x=variables.find(variable=>variable[0]===abscissa)??variables[0]
  const y=variables.find(variable=>variable[0]===ordinate)??variables[1]??x
  const lines=[y,...variables.filter(variable=>extra.includes(variable[0])&&variable[0]!==x[0]&&variable[0]!==y[0]&&variable[2]===y[2])].slice(0,4)
  const from=start===''?-Infinity:Number(start),to=end===''?Infinity:Number(end)
  const compare=axis==='time'&&x[0]===axis?subjects.find(item=>item.id===compareId&&item.id!==subject?.id):undefined
  const comparison=new Map(compare?.rows.map(row=>[row[axis],row[y[0]]]))
  const samples=(subject?.rows.filter(row=>Number.isFinite(row[x[0]])&&row[x[0]]!>=from&&row[x[0]]!<=to)??[])
    .map(row=>compare?{...row,comparison:comparison.get(row[axis])}:row)
  const stride=Math.max(1,Math.ceil(samples.length/900))
  const plotted=view==='plot'?samples.filter((_,i)=>i%stride===0||i===samples.length-1):[]
  const label=([,name,unit,source]:Variable)=>name+(unit?' ('+unit+')':'')+(source?' · '+source:'')
  const comparisonLabel=compare?.name+' · '+label(y)
  const columns=[x,...lines.filter(line=>line[0]!==x[0])].map(v=>({key:v[0],name:label(v)}))
  if(compare)columns.push({key:'comparison',name:comparisonLabel})
  const totalPages=Math.max(1,Math.ceil(samples.length/pageSize))
  const currentPage=Math.min(page,totalPages-1)
  const offset=currentPage*pageSize
  const focused=focusSample?.time
  const exact=focused===undefined?undefined:samples.findIndex(row=>row.time===focused)
  const lastBefore=focused===undefined?-1:samples.reduce((last,row,index)=>(row.time??Infinity)<focused?index:last,-1)
  const firstAfter=focused===undefined?-1:samples.findIndex(row=>(row.time??-Infinity)>focused)
  const focusIndex=exact!==undefined&&exact>=0?exact:lastBefore>=0?lastBefore:firstAfter
  useEffect(()=>{
    if(!focusSample)return
    setAbscissa('time');setStart('');setEnd('');setView('table')
  },[focusSample])
  useEffect(()=>{
    if(focusSample&&focusIndex>=0)setPage(Math.floor(focusIndex/pageSize))
  },[focusSample,focusIndex])
  function exportCsv() {
    const escape=(value:string)=>'"'+value.replaceAll('"','""')+'"'
    const header=['对象','模式',...columns.map(column=>column.name)].map(escape).join(',')
    const rows=samples.map(row=>[escape(subject!.name),escape(mode),...columns.map(({key})=>row[key]??'')].join(','))
    downloadText(title,'csv','text/csv;charset=utf-8',[header,...rows].join('\r\n'))
  }
  return <section className="experiment-data" aria-label="统一变量分析">
    <div className="data-view-switch" role="group" aria-label="数据呈现方式">
      <button type="button" className="button compact" aria-pressed={view==='plot'} onClick={()=>setView('plot')}>曲线</button>
      <button type="button" className="button compact" aria-pressed={view==='table'} onClick={()=>setView('table')}>数值表</button>
    </div>
    <div className="data-controls">
      {subjects.length>1&&<label>对象<select value={subject?.id??''} onChange={e=>setSubject(e.target.value)}>
        {subjects.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>}
      {subjects.length>1&&axis==='time'&&x[0]===axis&&<label>叠加对象<select value={compare?.id??''} onChange={e=>setCompare(e.target.value)}>
        <option value="">无</option>{subjects.filter(item=>item.id!==subject?.id).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>}
      <label>横轴<select value={x[0]} onChange={e=>{setAbscissa(e.target.value);setStart('');setEnd('')}}>
        {variables.map(variable=><option key={variable[0]} value={variable[0]}>{label(variable)}</option>)}
      </select></label>
      <label>纵轴<select value={y[0]} onChange={e=>{setOrdinate(e.target.value);setExtra([])}}>
        {variables.map(variable=><option key={variable[0]} value={variable[0]}>{label(variable)}</option>)}
      </select></label>
      <label>横轴下限 <input type="number" step="any" value={start} onChange={e=>setStart(e.target.value)}/></label>
      <label>横轴上限 <input type="number" step="any" value={end} onChange={e=>setEnd(e.target.value)}/></label>
      <button type="button" className="button compact" disabled={!samples.length} onClick={exportCsv}>导出选区 CSV</button>
    </div>
    <div className="data-controls" role="group" aria-label="叠加同单位曲线">
      {variables.filter(variable=>variable[2]===y[2]&&variable[0]!==y[0]&&variable[0]!==x[0]).map(variable=><label key={variable[0]}>
        <input type="checkbox" disabled={extra.length>=3&&!extra.includes(variable[0])} checked={extra.includes(variable[0])}
          onChange={e=>setExtra(e.target.checked?[...extra,variable[0]]:extra.filter(key=>key!==variable[0]))}/>{label(variable)}
      </label>)}
    </div>
    {from>to&&<p className="muted" role="status">横轴上限应大于或等于下限。</p>}
    {focusSample&&<p className="muted">事件时间 {formatNumber(focusSample.time)} {focusSample.unit??'s'} · {lastBefore>=0?'前一采样 '+formatNumber(samples[lastBefore].time!):'无事件前样本'} · {firstAfter>=0?'后一采样 '+formatNumber(samples[firstAfter].time!):'无事件后样本'}</p>}
    {focusSample&&(lastBefore>=0||firstAfter>=0)&&<div className="data-samples-scroll event-samples" tabIndex={0} role="region" aria-label="事件前后采样对照">
      <table aria-label="事件前后采样对照"><thead><tr><th scope="col">采样时点</th>{columns.map(({key,name})=><th key={key} scope="col">{name}</th>)}</tr></thead>
        <tbody>{([['事件前',lastBefore],['事件后',firstAfter]] as const).map(([name,index])=><tr key={name}><th scope="row">{name}</th>
          {columns.map(({key})=><td key={key}>{Number.isFinite(samples[index]?.[key])?formatNumber(samples[index][key]!):'—'}</td>)}</tr>)}</tbody>
      </table>
    </div>}
    {view==='table'&&samples.length>0?<div className="data-samples">
      <div className="data-samples-scroll" tabIndex={0} role="region" aria-label="样本表滚动区域">
        <table aria-label="实验样本"><thead><tr><th scope="col">序号</th>{columns.map(({key,name})=><th key={key} scope="col">{name}</th>)}</tr></thead>
          <tbody>{samples.slice(offset,offset+pageSize).map((row,index)=><tr key={offset+index} data-event-sample={focusSample&&(offset+index===focusIndex||offset+index===firstAfter)||undefined}>
            <th scope="row">{offset+index+1}</th>{columns.map(({key})=><td key={key}>{Number.isFinite(row[key])?String(row[key]):'—'}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
      {totalPages>1&&<div className="data-page-controls" role="group" aria-label="样本分页">
        <button type="button" className="button compact" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>上一页</button>
        <span>第 {currentPage+1} / {totalPages} 页</span>
        <button type="button" className="button compact" disabled={currentPage===totalPages-1} onClick={()=>setPage(currentPage+1)}>下一页</button>
      </div>}
    </div>:plotted.length>0?<div className="data-plot">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={plotted} margin={{top:8,right:16,bottom:3,left:3}}>
          <CartesianGrid stroke="var(--line)" vertical={false} strokeDasharray="3 4"/>
          <XAxis dataKey={x[0]} type="number" domain={['dataMin','dataMax']} tickFormatter={value=>formatNumber(value)}/>
          <YAxis unit={y[2]?' '+y[2]:''} width={76} tickFormatter={value=>formatNumber(value)} domain={['auto','auto']}/>
          <Tooltip labelFormatter={value=>label(x)+' '+formatNumber(Number(value))} formatter={value=>formatNumber(Number(value))}
            contentStyle={{background:'var(--raised)',border:'1px solid var(--line-strong)'}}/>
          <Legend wrapperStyle={{fontSize:11}}/>
          {lines.map((variable,i)=><Line key={variable[0]} dataKey={variable[0]} name={label(variable)} stroke={colors[i]}
            strokeDasharray={i===0?undefined:`${5+i} ${3+i}`} dot={plotted.length<2} connectNulls={false} isAnimationActive={false}/>)}
          {compare&&<Line dataKey="comparison" name={comparisonLabel} stroke="#eee" strokeDasharray="2 5"
            dot={plotted.length<2} connectNulls={false} isAnimationActive={false}/>}
          {x[0]===axis&&axis==='time'&&markers.slice(-100).map((time,i)=><ReferenceLine key={i} x={time} stroke="#9ba0ad" strokeDasharray="2 4"/>)}
          {x[0]==='time'&&focused!==undefined&&<ReferenceLine x={focused} stroke="#e9bb70" strokeWidth={2}/>}
        </LineChart>
      </ResponsiveContainer>
    </div>:<p className="muted">当前区间没有样本。</p>}
    <small>{mode} · {samples.length} 个样本</small>
  </section>
}
