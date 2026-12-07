import { ArrowRight, BookOpen, CircleHelp, Database, Fingerprint, Globe2, Languages, LockKeyhole, Phone, ScanLine, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, cached } from '../api'
import { pages, statusLabels } from '../navigation'
import { ActionError, Badge, IconTile, List, Loading, Notice, PageHead, Panel, useResource } from '../ui'

const recommendations = () => cached('safety', '/api/recommendations')
const how = [
  [BookOpen, 'Enter the details', 'Paste a message, describe a suspicious profile or choose a JPG or PNG.'],
  [ScanLine, 'Review the findings', 'Message and profile checks explain the rules that fired. The image tool shows file-level measurements and clues.'],
  [ArrowRight, 'Choose a safer next step', 'Verify through an independent channel, keep evidence where appropriate, and use trusted reporting channels.'],
]

export function Safety() {
  const state = useResource(recommendations)
  const data = state.data
  return <>
    <PageHead {...pages[7]} />
    {state.loading && <Loading>Loading safety advice…</Loading>}
    <ActionError error={state.error} />
    {data && <>
      <div className="help-banner">
        <IconTile icon={Phone} />
        <div><h2>National Cyber Crime Helpline</h2><p>In India, report online financial fraud quickly. Keep payment details and screenshots for the official complaint.</p></div>
        <div className="actions"><a className="btn btn-primary" href={`tel:${data.helpline.number}`}>Call {data.helpline.number}</a>
          <a className="btn btn-hero" href={data.helpline.portal} target="_blank" rel="noreferrer">Official reporting portal <ArrowRight size={16} /></a></div>
      </div>
      <Panel title="Advice by topic">
        <div className="accordion">
          {data.sections.map((section, index) => <details className="disclosure" key={section.id} open={index === 0}>
            <summary>{section.title}</summary><List items={section.items} />
          </details>)}
        </div>
      </Panel>
      <Panel title="Three questions before you act"><List items={data.quick_check} /></Panel>
    </>}
  </>
}

export function How() {
  return <>
    <PageHead {...pages[8]} status="working" description="See how checks, demo identities and local report tracking work." />
    <Panel title="From suspicion to action">
      <div className="three-cards">{how.map(([Icon, title, description]) => <article key={title}>
        <IconTile icon={Icon} /><h3>{title}</h3><p>{description}</p></article>)}</div>
    </Panel>
    <Panel title="Feature labels">
      <dl className="feature-labels">
        {Object.entries({
          working: 'The tool runs on the server. File measurements, HMAC tokens and SQLite activity counts are computed from actual inputs.',
          rule: 'Transparent rules evaluate the information you type. Findings describe why the result received its score.',
          simulated: 'Verification and report review use scripted demo steps. Demo identities, account links and local reports are saved in SQLite.',
          future: 'These are planned extensions for later evaluation and development.',
        }).map(([status, text]) => <div key={status}><dt aria-label={statusLabels[status]}><Badge status={status} /></dt><dd>{text}</dd></div>)}
      </dl>
    </Panel>
    <div className="fields-2">
      <Panel title="Privacy and persistence"><IconTile icon={Database} tone="teal" /><p>Messages, profile-check inputs and image uploads are processed in memory. The database stores demo identities, account links, reports, report history and usage totals.</p></Panel>
      <Panel title="Limits of the checks"><IconTile icon={CircleHelp} tone="violet" /><p>Risk scores are preliminary and mainly cover English and some Hinglish. A trusted local SMS model can optionally raise a result to Medium. File-level clues can guide investigation.</p></Panel>
    </div>
    <Notice title="Official support is available separately">For help with real fraud or impersonation, use the platform’s report tools and the official resources on the <Link to="/safety">safety recommendations</Link> page.</Notice>
  </>
}

const roadmap = [
  [Fingerprint, 'Authorised identity verification', 'Evaluate approved identity providers, consent flows and privacy-preserving credentials.'],
  [Languages, 'Multilingual scam checks', 'Build and independently evaluate larger datasets for Indian languages.'],
  [Globe2, 'Platform reporting integrations', 'Work with platforms on reporting, human review and appeals through authorised APIs.'],
  [ScanLine, 'Image provenance tools', 'Evaluate Content Credentials and deepfake research using measured error rates.'],
  [LockKeyhole, 'Deployment security', 'Add stronger authentication, reviewed key management, managed storage and independent security testing.'],
  [Sparkles, 'Real-world usability studies', 'Validate the workflows with students, families and small businesses using consented research.'],
]

export function Future() {
  return <>
    <PageHead {...pages[9]} status="future" description="Planned work for a more accessible and rigorously evaluated digital safety service." />
    <div className="tool-grid">{roadmap.map(([Icon, title, description]) =>
      <article className="tool-card roadmap" key={title}><IconTile icon={Icon} tone="violet" /><h2>{title}</h2><p>{description}</p><Badge status="future" /></article>)}</div>
  </>
}
