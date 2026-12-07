import { useState } from 'react'
import { Check, Copy, Flag, Search } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { api, cached, store } from '../api'
import { pages } from '../navigation'
import { ActionError, Field, FormButton, Loading, Notice, PageHead, Panel, SampleButtons, formatDate, useAction, useResource } from '../ui'

const loadMeta = () => cached('meta', '/api/meta')
const loadSamples = () => cached('samples', '/api/samples')

function ReportStatus({ report, onChange }) {
  const advance = useAction()
  const [copyStatus, setCopyStatus] = useState('')
  return <Panel title="Local report status" className="result-panel">
    <div className="report-reference">
      <div><small>Reference number</small><code>{report.reference_id}</code></div>
      <button type="button" className="btn btn-soft btn-small" onClick={async () => {
        try { await navigator.clipboard.writeText(report.reference_id); setCopyStatus('Reference copied.') }
        catch { setCopyStatus('Select the reference number to copy it manually.') }
      }}><Copy size={15} aria-hidden="true" />Copy reference</button>
    </div>
    <p role="status">{copyStatus}</p>
    <p><strong>Current status</strong> · {report.status}</p>
    <ol className="timeline">{report.timeline.map(item => <li key={item.status} className={item.reached ? 'reached' : ''}>
      <span className="timeline-dot">{item.reached && <Check size={13} aria-hidden="true" />}</span>
      <div><strong>{item.status}</strong><p>{item.reached ? item.note : 'Awaiting simulation'}</p>
        {item.at && <small>{formatDate(item.at)}</small>}</div>
    </li>)}</ol>
    <ActionError error={advance.error} />
    {report.can_simulate_next_step && <button className="btn btn-soft" type="button" disabled={advance.pending}
      onClick={() => advance.run(() => api.post(`/api/reports/${report.reference_id}/simulate-next`), onChange)}>
      {advance.pending ? 'Updating…' : 'Simulate next review step'}</button>}
  </Panel>
}

export function Report() {
  const [params] = useSearchParams()
  const [ref, setRef] = useState(params.get('ref') || '')
  const [report, setReport] = useState(null)
  const [refs, setRefs] = useState(() => store.reports)
  const [values, setValues] = useState({})
  const meta = useResource(loadMeta)
  const samples = useResource(loadSamples)
  const submit = useAction()
  const lookup = useAction()
  const fields = ['username', 'platform', 'profile_url', 'report_type', 'description', 'evidence_description']
  const field = (key, props) => <Field name={key} value={values[key] ?? ''}
    onChange={e => setValues(previous => ({ ...previous, [key]: e.target.value }))} error={submit.error?.fields?.[key]} {...props} />
  const find = reference => {
    setRef(reference)
    if (lookup.pending || submit.pending) return
    setReport(null)
    lookup.run(() => api.get(`/api/reports/${encodeURIComponent(reference)}`), setReport)
  }
  return <>
    <PageHead {...pages[6]} />
    <Notice tone="warn" title="Reports stay in the local demo database">
      Review steps are simulated. For an official complaint, use the <a href="https://cybercrime.gov.in/" target="_blank" rel="noreferrer">National Cyber Crime Reporting Portal</a> or call <a href="tel:1930">1930</a> in India.
    </Notice>
    <div className="report-grid">
      <Panel title="Prepare a local report" description="Use a fictional profile and describe what happened.">
        {meta.loading && <Loading />}
        <ActionError error={meta.error || samples.error} />
        {meta.data && <form noValidate className="form-stack" onSubmit={e => {
          e.preventDefault()
          if (lookup.pending) return
          lookup.clear()
          submit.run(() => api.post('/api/reports', values), data => {
            store.addReport(data.reference_id)
            setRefs(store.reports)
            setRef(data.reference_id)
            setReport(data)
            setValues({})
          })
        }}>
          {samples.data && <SampleButtons items={[samples.data.report]} disabled={submit.pending}
            onSelect={({ label, ...sample }) => { setValues(sample); submit.clear() }} />}
          <div className="fields-2">
            {field('username', { label: 'Impersonating username', maxLength: 61, required: true })}
            {field('platform', { label: 'Platform', options: meta.data.report_platforms, required: true })}
          </div>
          {field('profile_url', { label: 'Profile URL (optional)', maxLength: 500, placeholder: 'https://…' })}
          {field('report_type', { label: 'Type of impersonation', options: meta.data.report_types, required: true })}
          {field('description', { label: 'What happened?', as: 'textarea', rows: 4, maxLength: 2000, required: true,
            help: 'Use at least 20 characters. Keep personal details, government IDs, passwords and codes out of the report.' })}
          {field('evidence_description', { label: 'Evidence notes (optional)', as: 'textarea', rows: 3, maxLength: 2000 })}
          <ActionError error={submit.error} fieldNames={fields} />
          <div className="actions"><FormButton icon={Flag} pending={submit.pending} disabled={submit.pending || lookup.pending}>Save local report</FormButton></div>
        </form>}
      </Panel>
      <Panel title="Track a report" description="Look up a saved demo report with its reference number.">
        <form noValidate className="form-stack" onSubmit={e => {
          e.preventDefault()
          find(ref.trim())
        }}>
          <Field name="reference_id" label="Reference number" placeholder="DKA-YYYYMMDD-XXXXXXXXXX" value={ref}
            onChange={e => setRef(e.target.value)} maxLength={40} autoCapitalize="characters"
            error={lookup.error?.fields?.reference_id} />
          <ActionError error={lookup.error} fieldNames={['reference_id']} />
          <FormButton icon={Search} pending={lookup.pending} disabled={lookup.pending || submit.pending || !ref.trim()}>Check status</FormButton>
        </form>
        {!!refs.length && <div className="recent-reports"><h3>Recent references</h3>
          {refs.map(item => <button className="ref-button" type="button" key={item} disabled={lookup.pending || submit.pending} onClick={() => find(item)}>{item}</button>)}
        </div>}
      </Panel>
    </div>
    <div aria-live="polite">
      {submit.pending && <Loading>Saving your report locally…</Loading>}
      {report && <ReportStatus key={report.reference_id} report={report} onChange={setReport} />}
    </div>
  </>
}
