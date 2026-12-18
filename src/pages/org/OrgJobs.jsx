import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Briefcase, ChevronRight, Plus, X } from 'lucide-react'
import { orgsApi } from '../../api/client'
import { cn, formatDate } from '../../lib/utils'
import { EmptyState, PageLoader } from '../../components/ui'
import { canManageMembers } from './orgShared'

export const JOB_TYPES = ['full-time', 'part-time', 'contract', 'internship']

const STATUS_STYLE = {
  draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  published: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  closed: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
}

export function JobStatusBadge({ status }) {
  return <span className={cn('badge capitalize', STATUS_STYLE[status])}>{status}</span>
}

/** Chip input for skill lists: Enter or comma adds, Backspace on empty removes the last. */
export function SkillsInput({ value, onChange, placeholder, max = 30, id }) {
  const [draft, setDraft] = useState('')
  const add = (raw) => {
    const skill = raw.trim().slice(0, 60)
    if (!skill || value.length >= max || value.some((s) => s.toLowerCase() === skill.toLowerCase())) return
    onChange([...value, skill])
  }
  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      add(draft)
      setDraft('')
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1))
    }
  }
  return (
    <div className="input flex min-h-[42px] flex-wrap items-center gap-1.5 py-1.5">
      {value.map((s) => (
        <span key={s} className="badge flex items-center gap-1 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
          {s}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== s))} aria-label={`Remove ${s}`} className="hover:text-brand-900">
            <X size={12} />
          </button>
        </span>
      ))}
      <input id={id} className="min-w-[8rem] flex-1 bg-transparent text-sm outline-none" value={draft}
        placeholder={value.length ? '' : placeholder} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown}
        onBlur={() => { add(draft); setDraft('') }} />
    </div>
  )
}

export function OrgJobsPanel({ org }) {
  const [status, setStatus] = useState('')
  const manage = canManageMembers(org)
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ['org-jobs', org.id, status],
    queryFn: () => orgsApi.jobs(org.id, { status: status || undefined }),
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className="input w-40" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="closed">Closed</option>
        </select>
        <div className="flex-1" />
        {manage && <Link to={`/org/${org.id}/jobs/new`} className="btn-primary"><Plus size={16} /> New job</Link>}
      </div>

      {isLoading ? <PageLoader /> : jobs.length === 0 ? (
        <EmptyState icon={Briefcase}
          title={manage ? 'No jobs yet' : 'No jobs assigned to you'}
          description={manage ? 'Create a draft, add its required skills, then publish it to the job board.'
            : 'When HR assigns you to a job, it appears here.'}
          action={manage && <Link to={`/org/${org.id}/jobs/new`} className="btn-primary"><Plus size={16} /> New job</Link>} />
      ) : (
        <div className="card p-0">
          {jobs.map((j) => (
            <Link key={j.id} to={`/org/${org.id}/jobs/${j.id}`}
              className="flex items-center gap-3 border-t px-4 py-3 first:border-t-0 hover:bg-slate-50 divider dark:hover:bg-slate-800/50">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{j.title}</p>
                <p className="text-xs muted">
                  {[j.location, j.job_type, j.posted_at ? `Posted ${formatDate(j.posted_at)}` : `Created ${formatDate(j.created_at)}`].filter(Boolean).join(' · ')}
                  {manage && j.assigned_managers.length > 0 && ` · ${j.assigned_managers.length} manager${j.assigned_managers.length > 1 ? 's' : ''}`}
                </p>
              </div>
              <JobStatusBadge status={j.status} />
              <ChevronRight size={16} className="text-slate-400" />
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
