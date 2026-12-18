import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ShieldCheck, Users } from 'lucide-react'
import { orgsApi } from '../../api/client'
import { cn, errorMessage, formatDate } from '../../lib/utils'
import { Alert, PageLoader } from '../../components/ui'
import ProfileSnapshot from '../../components/ProfileSnapshot'

const STAGE = {
  shared: ['New', 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'],
  shortlisted: ['Shortlisted', 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'],
  interview_invited: ['Interview invited', 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'],
  interview_in_progress: ['Interviewing', 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'],
  interview_completed: ['Interview done', 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'],
  decision_pending: ['Decision pending', 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'],
}

export function StageBadge({ status }) {
  const [label, cls] = STAGE[status] || [status, 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400']
  return <span className={cn('badge', cls)}>{label}</span>
}

/** Candidates who opted in for one job. Only active shares ever reach this list. */
export function CandidatesPanel({ orgId, job }) {
  const { data = [], isLoading, error } = useQuery({
    queryKey: ['org-candidates', Number(orgId), job.id],
    queryFn: () => orgsApi.candidates(orgId, job.id),
    retry: false,
  })
  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold"><Users size={16} /> Candidates</h2>
        {data.length > 0 && <span className="text-sm muted">{data.length}</span>}
      </div>
      {isLoading ? <PageLoader /> : error ? <Alert>{errorMessage(error)}</Alert> : data.length === 0 ? (
        <p className="text-sm muted">
          {job.status === 'draft'
            ? 'Publish the job so candidates can share their profiles with you.'
            : 'No candidates yet. Candidates appear here only after they choose to share their profile for this job.'}
        </p>
      ) : (
        <div className="-mx-5 divide-y divider">
          {data.map((c) => (
            <Link key={c.id} to={`/org/${orgId}/jobs/${job.id}/candidates/${c.id}`}
              className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{c.full_name || 'Unnamed candidate'}</p>
                <p className="truncate text-sm muted">{c.latest_role || c.headline || c.location || '—'}</p>
                {c.skills.length > 0 && <p className="truncate text-xs muted">{c.skills.join(' · ')}</p>}
              </div>
              <div className="text-right">
                <StageBadge status={c.status} />
                <p className="mt-1 text-xs muted">Shared {formatDate(c.shared_at)}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export default function OrgCandidatePage() {
  const { orgId, jobId, candidacyId } = useParams()
  const back = `/org/${orgId}/jobs/${jobId}`
  const { data, isLoading, error } = useQuery({
    queryKey: ['org-candidate', Number(orgId), Number(jobId), Number(candidacyId)],
    queryFn: () => orgsApi.candidate(orgId, jobId, candidacyId),
    retry: false,
  })
  if (isLoading) return <PageLoader />
  if (error) {
    return (
      <div className="space-y-4">
        <Alert>{errorMessage(error, 'This candidate is not available. They may have stopped sharing their profile.')}</Alert>
        <Link to={back} className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline"><ArrowLeft size={14} /> Back to the job</Link>
      </div>
    )
  }
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link to={back} className="inline-flex items-center gap-1 text-sm muted hover:text-brand-600"><ArrowLeft size={14} /> Back to the job</Link>
      <div className="card flex flex-wrap items-center gap-3 text-sm">
        <StageBadge status={data.status} />
        <span className="muted">Shared {formatDate(data.shared_at, { dateStyle: 'medium', timeStyle: 'short' })}</span>
        <span className="ml-auto flex items-center gap-1.5 muted"><ShieldCheck size={14} /> Shared by the candidate for this job only</span>
      </div>
      <div className="card"><ProfileSnapshot snapshot={data.profile} /></div>
    </div>
  )
}
