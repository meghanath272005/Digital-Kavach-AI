import { useCallback, useState } from 'react'
import { ArrowDown, ArrowRight, Fingerprint, Flag, Image, Link2, MessageSquareWarning, ScanLine, ShieldCheck, UserRoundSearch } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { pages } from '../navigation'
import { ActionError, Badge, FormButton, IconTile, Loading, Panel, useResource } from '../ui'
import { ScamForm } from './Checks'

const statsList = [
  ['Messages checked', MessageSquareWarning, 'amber', d => d.checks_run.scam_messages],
  ['Profiles checked', UserRoundSearch, 'violet', d => d.checks_run.profiles],
  ['Images checked', Image, 'teal', d => d.checks_run.images],
  ['Demo identities', Fingerprint, 'amber', d => d.demo_identities],
  ['Linked accounts', Link2, 'violet', d => d.linked_accounts],
  ['Local reports', Flag, 'rose', d => d.reports_saved],
]

export function Dashboard() {
  const [version, setVersion] = useState(0)
  const stats = useResource(useCallback(() => api.get('/api/dashboard/stats'), [version]))
  const update = () => setVersion(previous => previous + 1)
  const tools = [pages[5], pages[3], pages[4], pages[1], pages[2], pages[6]]
  return <>
    <section className="hero">
      <div className="hero-art" aria-hidden="true"><ShieldCheck size={142} strokeWidth={1.15} /></div>
      <div className="hero-copy">
        <div className="hero-kicker"><span /> Digital safety workspace</div>
        <h1>Check before<br />you <em>trust.</em></h1>
        <p>Spot warning signs in messages, profiles and images. Know what to check and what to do next.</p>
        <div className="actions">
          <a href="#quick-check" className="btn btn-primary">Check a message <ArrowDown size={17} aria-hidden="true" /></a>
          <Link to="/how" className="btn btn-hero">How the demo works <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
    <div className="dashboard-grid" id="quick-check">
      <div className="min-w-0">
        <Panel title="Quick scam check" description="Paste a suspicious SMS, WhatsApp message or email."
          action={<IconTile icon={ScanLine} />} className="quick-panel">
          <ScamForm quick onSuccess={update} />
        </Panel>
      </div>
      <Panel title="Local activity" description="Live counts from this demo’s database."
        action={<Badge status="working" />} className="activity-panel">
        {stats.loading && <Loading>Loading activity…</Loading>}
        <ActionError error={stats.error} />
        {stats.error && <button type="button" className="btn btn-soft" onClick={update}>Retry</button>}
        {stats.data && <dl className="metrics">{statsList.map(([label, Icon, tone, value]) =>
          <div key={label}><dt><span className={`metric-icon ${tone}`}><Icon size={15} aria-hidden="true" /></span>{label}</dt><dd>{value(stats.data).toLocaleString('en-IN')}</dd></div>)}
        </dl>}
      </Panel>
    </div>
    <section className="tool-section">
      <div className="section-title"><h2>Safety tools</h2><Link to="/safety">Read the safety guide <ArrowRight size={16} aria-hidden="true" /></Link></div>
      <div className="tool-grid">
        {tools.map(item => <Link to={item.path} className="tool-card" key={item.path}>
          <div className="tool-card-top"><IconTile icon={item.icon} tone={item.tone} /><ArrowRight size={17} aria-hidden="true" /></div>
          <h3>{item.title}</h3><p>{item.description}</p><Badge status={item.status} />
        </Link>)}
      </div>
    </section>
  </>
}
