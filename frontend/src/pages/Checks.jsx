import { useEffect, useRef, useState } from 'react'
import { ArrowRight, FileImage, FlaskConical, Info, ScanLine, Upload, UserRoundSearch } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, cached } from '../api'
import { pages } from '../navigation'
import { ActionError, Field, FormButton, List, Loading, Notice, PageHead, Panel, SampleButtons, useAction, useResource } from '../ui'

const loadSamples = () => cached('samples', '/api/samples')
const checkState = () => api.get('/api/health')

function RuleResult({ result: r, scam }) {
  return <Panel className="result-panel" title={scam ? 'Scam check result' : 'Profile check result'}>
    <div className="risk-line"><span className={`risk ${r.category.toLowerCase()}`}>{r.category === 'Inconclusive' ? 'Inconclusive' : `${r.category} risk`}</span>
      <strong>{r.score} rule points</strong></div>
    <small className="muted">Low {r.thresholds.low} · Medium {r.thresholds.medium} · High {r.thresholds.high}</small>
    {r.ml_raised_category && <Notice tone="warn" title="The advisory model raised this result to Medium.">
      Rules alone rated this message {r.rule_category}.
    </Notice>}
    {r.limited_information && <Notice tone="warn" title="Limited information">Add more profile details for a more informative check.</Notice>}
    <h3>Warning signs</h3>
    {!r.findings.length && <p>No warning-sign rule matched. Confirm independently before you act.</p>}
    <div className="finding-list">{r.findings.map(finding => <article className="finding" key={finding.id}>
      <div><h4>{finding.title}</h4><span className="points">{finding.points > 0 ? '+' : ''}{finding.points} points</span></div>
      <p>{scam ? finding.explanation : finding.detail}</p>
      {!!finding.evidence?.length && <div className="evidence"><span>Matched</span>{finding.evidence.map((e, index) => <code key={index}>{e}</code>)}</div>}
    </article>)}</div>
    {!!r.links?.length && <><h3>Defanged links</h3><div className="finding-list">
      {r.links.map((link, index) => <div className="finding" key={index}><code>{link.display}</code>
        {!!link.reasons.length && <List items={link.reasons} />}</div>)}
    </div></>}
    {!!r.checks_passed?.length && <><h3>Checks passed</h3><List items={r.checks_passed} /></>}
    <h3>What to do next</h3><List items={r.recommendations} />
    {scam && <p className="method">{r.ml.available ? `Optional model signal: ${r.ml.label} (score ${r.ml.probability}).` : 'ML model unavailable for this check. Rules only.'} {r.ml.available && r.ml.note}</p>}
    <details className="disclosure"><summary>Method and limitations</summary><p>{r.method.summary}</p>
      {!!r.limitations?.length && <List items={r.limitations} />}</details>
    <p className="muted">{r.disclaimer}</p>
  </Panel>
}

export function ScamForm({ quick = false, onSuccess }) {
  const samples = useResource(loadSamples)
  const action = useAction()
  const [message, setMessage] = useState('')
  const input = useRef(null)
  const select = sample => {
    setMessage(sample.text)
    input.current?.focus()
  }
  return <>
    <form className="form-stack" noValidate onSubmit={e => {
      e.preventDefault()
      action.run(() => api.post('/api/scam/check', { message }), onSuccess)
    }}>
      {!quick && samples.data && <SampleButtons items={samples.data.scam} disabled={action.pending} onSelect={select} />}
      <ActionError error={samples.error} />
      <Field name="message" label={quick ? 'Message' : 'Message text'} as="textarea" rows={quick ? 3 : 5} ref={input}
        value={message} onChange={e => setMessage(e.target.value)} disabled={action.pending} maxLength={5000}
        placeholder="Paste a message to look for warning signs…" error={action.error?.fields?.message} />
      <div className="input-meta"><span>Text is processed in memory.</span><span>{message.length.toLocaleString('en-IN')} / 5,000</span></div>
      <ActionError error={action.error} fieldNames={['message']} />
      <div className="actions">
        <FormButton pending={action.pending} busyText="Checking message…" icon={ScanLine}>Analyse message</FormButton>
        {quick && samples.data && <button type="button" className="btn btn-soft" disabled={action.pending}
          onClick={() => select(samples.data.scam[0])}><FlaskConical size={16} aria-hidden="true" />Use sample scam</button>}
      </div>
    </form>
    <div className="results-live" aria-live="polite">
      {action.pending && <Loading>Applying scam detection rules…</Loading>}
      {!action.pending && action.data && <RuleResult result={action.data} scam />}
    </div>
  </>
}

export function Scam() {
  const health = useResource(checkState)
  return <>
    <PageHead {...pages[5]} />
    <Notice title={health.data?.ml_model_loaded ? 'Rules-led assessment with an advisory ML model' : health.data ? 'ML model unloaded · rules only' : 'Rules-led assessment'}>
      The detector looks for known scam patterns and displays links as safe text. Only the rules can produce High risk.
    </Notice>
    <Panel title="Check a message"><ScamForm /></Panel>
    <Link to="/safety" className="text-link">Learn how to respond to a suspicious message <ArrowRight size={16} /></Link>
  </>
}

const profileFields = {
  username: { label: 'Username', maxLength: 61, placeholder: '@example_handle', required: true },
  url: { label: 'Profile URL', maxLength: 500, placeholder: 'https://…', help: 'Optional. The server inspects the text of the address.' },
  description: { label: 'Profile bio', as: 'textarea', maxLength: 2000, rows: 3, placeholder: 'Paste the profile’s public bio.' },
  notes: { label: 'What seemed suspicious?', as: 'textarea', maxLength: 2000, rows: 3, placeholder: 'For example, the account asked for money.' },
  account_age_days: { label: 'Account age (days)', type: 'number', min: 0, max: 1000000000, step: 1 },
  followers: { label: 'Followers', type: 'number', min: 0, max: 1000000000, step: 1 },
  following: { label: 'Following', type: 'number', min: 0, max: 1000000000, step: 1 },
}

export function Profile() {
  const samples = useResource(loadSamples)
  const action = useAction()
  const [values, setValues] = useState({})
  const field = name => <Field key={name} name={name} {...profileFields[name]} value={values[name] ?? ''}
    onChange={e => setValues(previous => ({ ...previous, [name]: e.target.value }))} error={action.error?.fields?.[name]} />
  return <>
    <PageHead {...pages[3]} />
    <Notice title="An assessment based on the details you enter">Check with the real person or organisation through a trusted channel before acting on a result.</Notice>
    <Panel title="Profile details" description="A username is required. The remaining fields are optional.">
      <form className="form-stack" noValidate onSubmit={e => {
        e.preventDefault()
        action.run(() => api.post('/api/profile/check', Object.fromEntries(new FormData(e.currentTarget))))
      }}>
        {samples.data && <SampleButtons items={samples.data.profile} disabled={action.pending} onSelect={item => {
          setValues(item)
          action.clear()
        }} />}
        <ActionError error={samples.error} />
        <div className="fields-2">{field('username')}{field('url')}</div>
        {field('description')}{field('notes')}
        <div className="fields-3">{['account_age_days', 'followers', 'following'].map(field)}</div>
        <ActionError error={action.error} fieldNames={Object.keys(profileFields)} />
        <div className="actions"><FormButton pending={action.pending} icon={UserRoundSearch}>Check profile</FormButton></div>
      </form>
    </Panel>
    <div aria-live="polite">{action.pending ? <Loading>Applying profile rules…</Loading> : action.data && <RuleResult result={action.data} />}</div>
  </>
}

function ImageResult({ result: r, source }) {
  const m = r.measurements
  const measurements = [
    ['Format', `${m.format} · ${m.width} × ${m.height} px · ${m.file_size_kb} KB`],
    ['Camera metadata', m.exif_present ? (m.camera || 'EXIF present, camera model unavailable') : 'No EXIF metadata'],
    ['Software tag', m.software_tag || 'No software tag'],
    ['Face regions', m.face_detector_available ? m.faces_detected : 'Detector unavailable'],
    ...(m.ela ? [['ELA mean / peak ratio', `${m.ela.global_mean} / ${m.ela.ratio}`]] : []),
    ['SHA-256 fingerprint', <code>{m.sha256}</code>],
  ]
  return <Panel title="Image analysis result" className="result-panel">
    <div className="risk-line"><span className={`risk ${r.verdict === 'Indicators found' ? 'medium' : 'inconclusive'}`}>{r.verdict}</span></div>
    <p>{r.summary}</p>
    <div className="image-pair">
      <figure><img src={source} alt="Analyzed image" /><figcaption>Source image</figcaption></figure>
      {r.ela_heatmap && <figure><img src={r.ela_heatmap} alt="JPEG recompression heat map" /><figcaption>Error Level Analysis. Brighter areas recompress differently. Sharp edges and texture can also stand out.</figcaption></figure>}
    </div>
    <h3>Forensic indicators</h3>
    <div className="finding-list">{r.findings.map(item => <article className="finding" key={item.id}>
      <div><h4>{item.title}</h4><span className="points">{item.level}</span></div><p>{item.detail}</p>
    </article>)}</div>
    <h3>Measurements</h3>
    <dl className="details-grid">{measurements.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <h3>What to do next</h3><List items={r.guidance} />
    <p className="method">File-level checks by {r.method.libraries.join(', ')}. The upload was processed in memory.</p>
    <p className="muted">{r.disclaimer}</p>
  </Panel>
}

export function ImageAnalysis() {
  const action = useAction()
  const [source, setSource] = useState(null)
  const [url, setUrl] = useState(null)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  useEffect(() => {
    if (!source || source.sample) return
    const objectUrl = URL.createObjectURL(source.file)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [source])
  const select = file => {
    if (!file || action.pending) return
    action.clear()
    setError('')
    if (!['image/jpeg', 'image/png', ''].includes(file.type)) {
      setSource(null)
      setError('Choose a JPG or PNG image.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setSource(null)
      setError('Choose an image of 5 MB or less.')
      return
    }
    setSource({ file })
  }
  const preview = source?.sample ? '/api/image/sample' : source && url
  return <>
    <PageHead {...pages[4]} />
    <Notice tone="warn" title="File-level forensics only">These checks provide clues about a file. Deepfake detection and authenticity verification are outside this demo’s scope.</Notice>
    <Panel title="Choose an image" description="Upload a JPG or PNG up to 5 MB, or try the synthetic example.">
      <form className="form-stack" onSubmit={e => {
        e.preventDefault()
        if (source) action.run(() => source.sample ? api.post('/api/image/analyse-sample') : api.image(source.file))
      }}>
        <label className={`dropzone ${dragging ? 'dragging' : ''}`} onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)} onDrop={e => {
            e.preventDefault()
            setDragging(false)
            select(e.dataTransfer.files[0])
          }}>
          <Upload size={25} aria-hidden="true" /><strong>Choose an image or drop it here</strong><span>JPG or PNG · up to 5 MB</span>
          <input type="file" accept="image/jpeg,image/png,.jpeg,.jpg,.png" aria-label="Choose an image"
            disabled={action.pending} onChange={e => { select(e.target.files[0]); e.target.value = '' }} />
        </label>
        {error && <Notice tone="danger" title={error} />}
        {source && <div className="selected-image"><FileImage size={19} aria-hidden="true" /><span>{source.file?.name || 'Synthetic sample image'}</span>
          {preview && <img src={preview} alt="Selected image preview" />}</div>}
        <div className="actions">
          <FormButton pending={action.pending} busyText="Analysing image…" icon={ScanLine} disabled={action.pending || !source}>Start analysis</FormButton>
          <button className="btn btn-soft" type="button" disabled={action.pending} onClick={() => {
            setError('')
            action.clear()
            setSource({ sample: true })
          }}><FlaskConical size={16} aria-hidden="true" />Use synthetic sample image</button>
        </div>
        <ActionError error={action.error} fieldNames={['image']} />
      </form>
    </Panel>
    <div aria-live="polite">{action.pending ? <Loading>Reading metadata and image patterns…</Loading> :
      action.data && <ImageResult result={action.data} source={preview} />}</div>
    <div className="quiet-note"><Info size={16} aria-hidden="true" />Uploads are analysed in memory and discarded.</div>
  </>
}
