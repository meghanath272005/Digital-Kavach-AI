import { useCallback, useState } from 'react'
import { ArrowRight, Check, Copy, Fingerprint, Link2, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, cached } from '../api'
import { pages } from '../navigation'
import { ActionError, Badge, Field, FormButton, IconTile, List, Loading, Notice, PageHead, Panel, SampleButtons, formatDate, useAction, useResource } from '../ui'

const loadMeta = () => cached('meta', '/api/meta')
const loadSamples = () => cached('samples', '/api/samples')

function CopyToken({ token }) {
  const [message, setMessage] = useState('')
  return <span className="copy-token">
    <code>{token}</code><button type="button" title="Copy token" aria-label={`Copy token ${token}`} className="icon-button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(token); setMessage('Token copied.') }
        catch { setMessage('Select the token to copy it manually.') }
      }}><Copy size={15} aria-hidden="true" /></button>
    <span role="status">{message}</span>
  </span>
}

export function Identity({ identity, setIdentity }) {
  const saved = useResource(useCallback(() => identity ? api.get(`/api/identity/${identity}`) : Promise.resolve(null), [identity]))
  const action = useAction()
  const detail = identity && (action.data?.id === identity ? action.data : saved.data)
  return <>
    <PageHead {...pages[1]} />
    <Notice tone="warn" title="Identity verification is simulated">Use a fictional nickname. The demo uses local consent and generates a random identity and a private signing secret.</Notice>
    {identity && saved.loading && !detail && <Loading>Loading demo identity…</Loading>}
    <ActionError error={saved.error} />
    {!identity && <Panel title="Create a demo identity" description="This identity can hold multiple accounts for different roles.">
      <form className="form-stack" noValidate onSubmit={e => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        action.run(() => api.post('/api/identity/start', { alias: form.get('alias'), consent: form.has('consent') }),
          data => setIdentity(data.id))
      }}>
        <Field name="alias" label="Nickname (optional)" placeholder="e.g. Demo Asha" maxLength={30}
          error={action.error?.fields?.alias} />
        <label className="checkbox">
          <input type="checkbox" name="consent" aria-invalid={!!action.error?.fields?.consent}
            aria-describedby={action.error?.fields?.consent ? 'consent-error' : undefined} />
          <span>I understand this is a simulation and will enter fictional details only.</span>
        </label>
        {action.error?.fields?.consent && <small id="consent-error" className="field-error">{action.error.fields.consent}</small>}
        <ActionError error={action.error} fieldNames={['alias', 'consent']} />
        <div className="actions"><FormButton pending={action.pending} icon={Fingerprint}>Create demo identity</FormButton></div>
      </form>
    </Panel>}
    {detail && <Panel title="Demo identity ready" action={<Badge status="simulated" />}>
      <div className="identity-summary"><IconTile icon={ShieldCheck} tone="teal" /><div><code>{detail.id}</code>
        <p>{detail.alias ? `${detail.alias} · ` : ''}{detail.account_count} linked accounts · {formatDate(detail.created_at)}</p></div></div>
      <h3>Simulated verification steps</h3>
      <ol className="step-list">{detail.steps.map(({ step, detail: explanation }, index) =>
        <li key={step}><span>{index + 1}</span><div><strong>{step}</strong><p>{explanation}</p></div></li>)}</ol>
      <div className="fields-2"><div><h3>What a platform would see</h3><List items={detail.platform_sees} /></div>
        <div><h3>Details kept private</h3><List items={detail.platform_does_not_see} /></div></div>
      <div className="actions">
        <Link to="/accounts" className="btn btn-primary"><Link2 size={17} />Link demo accounts</Link>
        <button className="btn btn-soft" type="button" onClick={() => { setIdentity(null); action.clear() }}>Start over in this browser</button>
      </div>
    </Panel>}
    <Panel title="Data this demo keeps out of the form"><p>Government ID numbers and images, biometrics, identity documents and OTPs.</p></Panel>
  </>
}

export function Accounts({ identity }) {
  const [revision, setRevision] = useState(0)
  const [values, setValues] = useState({})
  const [confirmId, setConfirmId] = useState(null)
  const [feedback, setFeedback] = useState('')
  const meta = useResource(loadMeta)
  const samples = useResource(loadSamples)
  const path = identity && `/api/identity/${identity}/accounts`
  const list = useResource(useCallback(() => path ? api.get(path) : Promise.resolve(null), [path, revision]))
  const add = useAction()
  const change = useAction()
  const refresh = message => {
    setFeedback(message)
    setConfirmId(null)
    setRevision(previous => previous + 1)
  }
  const field = (key, options) => <Field name={key} value={values[key] ?? ''}
    onChange={e => setValues(previous => ({ ...previous, [key]: e.target.value }))} error={add.error?.fields?.[key]} {...options} />
  return <>
    <PageHead {...pages[2]} />
    <Notice title="Platform-specific HMAC tokens">The demo generates real HMAC-SHA256 tokens locally. Each platform and handle pair gets a separate pseudonym.</Notice>
    {!identity ? <Panel title="Create a demo identity first" description="A demo identity lets you link accounts and manage their tokens.">
      <Link className="btn btn-primary" to="/identity"><Fingerprint size={17} />Create demo identity <ArrowRight size={16} /></Link>
    </Panel> : <>
      <Panel title="Link an account" description={`Demo identity ${identity} · up to 20 accounts`}>
        {meta.loading && <Loading />}
        <ActionError error={meta.error || samples.error} />
        {meta.data && <form className="form-stack" noValidate onSubmit={e => {
          e.preventDefault()
          add.run(() => api.post(path, values), () => {
            setValues({})
            refresh('Account linked and token generated.')
          })
        }}>
          {samples.data && <SampleButtons disabled={add.pending} items={samples.data.accounts.map(item => ({ ...item, label: item.platform }))}
            onSelect={({ label, ...sample }) => { setValues(sample); add.clear() }} label="Fictional demo accounts" />}
          <div className="fields-3">
            {field('category', { label: 'Account purpose', options: Object.entries(meta.data.categories) })}
            {field('platform', { label: 'Platform', options: meta.data.platforms })}
            {field('handle', { label: 'Fictional handle', maxLength: 61, placeholder: '@demo.handle' })}
          </div>
          <ActionError error={add.error} fieldNames={['category', 'platform', 'handle']} />
          <div className="actions"><FormButton pending={add.pending} icon={Link2}>Link demo account</FormButton></div>
        </form>}
      </Panel>
      <Panel title="Linked demo accounts" description="View the tokens, pause a link or remove it from your demo identity.">
        <div className="quiet-note" role="status">{feedback && <><Check size={15} />{feedback}</>}</div>
        <ActionError error={list.error || change.error} />
        {list.loading && <Loading>Loading accounts…</Loading>}
        {list.data && (list.data.accounts.length ? <div className="account-list">{list.data.accounts.map(account => {
          const paused = account.status === 'Paused (demo)'
          return <article className="account-row" key={account.id}>
            <div><h3>@{account.handle}</h3><p>{account.platform} · {account.category_label}</p><CopyToken token={account.pseudonym} /></div>
            <div className="account-controls">
              <span className={`badge ${paused ? 'future' : 'working'}`}>{account.status}</span>
              <div className="actions">
                <button className="btn btn-soft btn-small" type="button" disabled={change.pending}
                  onClick={() => change.run(() => api.patch(`${path}/${account.id}`, {
                    status: paused ? 'Active (demo)' : 'Paused (demo)',
                  }), () => refresh(paused ? 'Link resumed.' : 'Link paused.'))}>{paused ? 'Resume' : 'Pause'}</button>
                <button className="btn btn-soft btn-small" type="button" disabled={change.pending}
                  onClick={() => setConfirmId(account.id)}>Remove</button>
              </div>
            </div>
            {confirmId === account.id && <div className="remove-confirm">
              <span>Remove @{account.handle} from this demo identity?</span>
              <div className="actions">
                <button className="btn btn-danger btn-small" type="button" disabled={change.pending}
                  onClick={() => change.run(() => api.del(`${path}/${account.id}`), () => refresh('Link removed.'))}>Confirm removal</button>
                <button className="btn btn-soft btn-small" type="button" onClick={() => setConfirmId(null)}>Cancel</button>
              </div>
            </div>}
          </article>
        })}</div> : <p className="empty-state">Link your first demo account to see its token here.</p>)}
      </Panel>
    </>}
  </>
}
