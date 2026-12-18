import { Globe, Linkedin, Github, Mail, MapPin, Phone } from 'lucide-react'

/**
 * Read-only rendering of a shared resume snapshot. The same component shows the
 * candidate's preview and the employer's view, so both see exactly the same thing.
 * Snapshot keys come from the server; anything absent was excluded or empty.
 */

const SIMPLE_SECTIONS = [
  ['certifications', 'Certifications'],
  ['licenses', 'Licenses'],
  ['publications', 'Publications'],
  ['awards', 'Awards'],
  ['volunteer', 'Volunteering'],
]

const nonEmpty = (v) => (Array.isArray(v) ? v.length > 0 : !!v)
const dates = (a, b, current) => [a, current ? 'Present' : b].filter(Boolean).join(' – ')

function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h3 className="border-b pb-1 text-xs font-semibold uppercase tracking-wide text-brand-600 divider">{title}</h3>
      {children}
    </section>
  )
}

function Bullets({ items }) {
  if (!items?.length) return null
  return <ul className="ml-4 list-disc space-y-0.5 text-sm text-slate-700 dark:text-slate-300">{items.filter(Boolean).map((b, i) => <li key={i}>{b}</li>)}</ul>
}

function Contact({ icon: Icon, children, href }) {
  if (!children) return null
  const body = <span className="flex items-center gap-1"><Icon size={13} /> {children}</span>
  return href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-brand-600">{body}</a> : body
}

// Only http(s) links are rendered as links; anything else is shown as text.
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : undefined)

export default function ProfileSnapshot({ snapshot }) {
  if (!snapshot) return null
  const p = snapshot.personal || {}
  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-xl font-bold">{p.full_name || 'Unnamed candidate'}</h2>
        {p.headline && <p className="font-medium text-brand-600">{p.headline}</p>}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm muted">
          <Contact icon={Mail} href={p.email ? `mailto:${p.email}` : undefined}>{p.email}</Contact>
          <Contact icon={Phone}>{p.phone}</Contact>
          <Contact icon={MapPin}>{p.location}</Contact>
          <Contact icon={Linkedin} href={safeUrl(p.linkedin)}>{p.linkedin && 'LinkedIn'}</Contact>
          <Contact icon={Github} href={safeUrl(p.github)}>{p.github && 'GitHub'}</Contact>
          <Contact icon={Globe} href={safeUrl(p.website)}>{p.website && 'Website'}</Contact>
        </div>
        {p.visa_status && <p className="mt-1 text-sm muted">Work authorization: {p.visa_status}</p>}
      </header>

      {snapshot.summary && <Section title="Summary"><p className="whitespace-pre-wrap text-sm">{snapshot.summary}</p></Section>}

      {nonEmpty(snapshot.experience) && (
        <Section title="Experience">
          {snapshot.experience.map((e, i) => (
            <div key={e.id || i}>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <p><b>{e.title}</b>{e.company && <> · {e.company}</>}{e.location && <span className="muted"> · {e.location}</span>}</p>
                <span className="muted">{dates(e.start, e.end, e.current)}</span>
              </div>
              <Bullets items={e.bullets} />
            </div>
          ))}
        </Section>
      )}

      {nonEmpty(snapshot.education) && (
        <Section title="Education">
          {snapshot.education.map((e, i) => (
            <div key={e.id || i} className="text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <p><b>{e.degree}</b>{e.institution && <> · {e.institution}</>}</p>
                <span className="muted">{dates(e.start, e.end)}</span>
              </div>
              {e.grade && <p className="muted">{e.grade}</p>}
              {e.details && <p className="whitespace-pre-wrap">{e.details}</p>}
            </div>
          ))}
        </Section>
      )}

      {nonEmpty(snapshot.skills) && (
        <Section title="Skills">
          {snapshot.skills.map((g, i) => (
            <p key={g.id || i} className="text-sm">{g.name && <b>{g.name}: </b>}{(g.items || []).join(', ')}</p>
          ))}
        </Section>
      )}

      {nonEmpty(snapshot.projects) && (
        <Section title="Projects">
          {snapshot.projects.map((pr, i) => (
            <div key={pr.id || i} className="text-sm">
              <p><b>{pr.name}</b>{pr.role && <> · {pr.role}</>}</p>
              {pr.description && <p className="whitespace-pre-wrap">{pr.description}</p>}
              <Bullets items={pr.bullets} />
            </div>
          ))}
        </Section>
      )}

      {SIMPLE_SECTIONS.filter(([k]) => nonEmpty(snapshot[k])).map(([k, title]) => (
        <Section key={k} title={title}>
          {snapshot[k].map((it, i) => (
            <div key={it.id || i} className="text-sm">
              <p><b>{it.name}</b>{it.issuer && <> · {it.issuer}</>}{it.date && <span className="muted"> · {it.date}</span>}</p>
              {it.detail && <p className="whitespace-pre-wrap muted">{it.detail}</p>}
            </div>
          ))}
        </Section>
      ))}

      {nonEmpty(snapshot.languages) && (
        <Section title="Languages">
          <p className="text-sm">{snapshot.languages.map((l) => [l.name, l.level && `(${l.level})`].filter(Boolean).join(' ')).join(', ')}</p>
        </Section>
      )}

      {nonEmpty(snapshot.interests) && <Section title="Interests"><p className="text-sm">{snapshot.interests.join(', ')}</p></Section>}

      {(snapshot.custom_sections || []).filter((s) => s.items?.length).map((s, i) => (
        <Section key={s.id || i} title={s.title || 'Other'}><Bullets items={s.items} /></Section>
      ))}
    </div>
  )
}
