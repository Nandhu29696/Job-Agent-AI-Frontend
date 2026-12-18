import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, Check, FileCheck2, Filter, MessagesSquare, RefreshCw, ShieldCheck, Star, Target, Undo2, Users, X } from 'lucide-react'
import { orgsApi } from '../../api/client'
import { cn, errorMessage, formatDate, scoreColor } from '../../lib/utils'
import { notifyError } from '../../lib/notify'
import { Alert, Button, PageLoader, ScoreRing } from '../../components/ui'
import ProfileSnapshot from '../../components/ProfileSnapshot'
import { canManageMembers } from './orgShared'

const STAGE = {
  shared: ['New', 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'],
  shortlisted: ['Shortlisted', 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'],
  interview_invited: ['Interview invited', 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'],
  interview_in_progress: ['Interviewing', 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'],
  interview_completed: ['Interview done', 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'],
  decision_pending: ['Decision pending', 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'],
}

const SECTION_LABEL = {
  skills: 'skills', experience: 'experience', projects: 'projects',
  certifications: 'certifications', education: 'education', summary: 'summary',
}

export function StageBadge({ status }) {
  const [label, cls] = STAGE[status] || [status, 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400']
  return <span className={cn('badge', cls)}>{label}</span>
}

function Score({ label, value, title }) {
  return (
    <div className="text-center" title={title}>
      <p className={cn('text-lg font-bold leading-none', value == null ? 'muted' : scoreColor(value))}>{value ?? '—'}</p>
      <p className="mt-1 text-[11px] uppercase tracking-wide muted">{label}</p>
    </div>
  )
}

const years = (y) => (y == null ? 'unknown' : `${y} ${y === 1 ? 'year' : 'years'}`)

// ── Candidate list ───────────────────────────────────────────────────────────

const NO_FILTERS = { skill: [], min_fit: '', meets_experience: false, status: '', sort: 'fit' }

function Filters({ job, value, onChange }) {
  const skills = [...job.required_skills, ...job.preferred_skills]
  const set = (k, v) => onChange({ ...value, [k]: v })
  const toggleSkill = (s) => set('skill', value.skill.includes(s) ? value.skill.filter((x) => x !== s) : [...value.skill, s])
  return (
    <div className="space-y-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/40">
      {skills.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 muted">Must show:</span>
          {skills.map((s) => (
            <button key={s} type="button" onClick={() => toggleSkill(s)} aria-pressed={value.skill.includes(s)}
              className={cn('badge border', value.skill.includes(s)
                ? 'border-brand-500 bg-brand-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300')}>
              {s}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-1.5">
          <span className="muted">Job fit at least</span>
          <select className="input w-auto py-1" value={value.min_fit} onChange={(e) => set('min_fit', e.target.value)}>
            <option value="">any</option>
            {[50, 70, 85].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        {job.min_experience_years != null && (
          <label className="flex items-center gap-1.5">
            <input type="checkbox" className="rounded" checked={value.meets_experience} onChange={(e) => set('meets_experience', e.target.checked)} />
            Meets {job.min_experience_years}+ years
          </label>
        )}
        <label className="flex items-center gap-1.5">
          <span className="muted">Stage</span>
          <select className="input w-auto py-1" value={value.status} onChange={(e) => set('status', e.target.value)}>
            <option value="">all</option>
            {Object.entries(STAGE).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          <span className="muted">Sort by</span>
          <select className="input w-auto py-1" value={value.sort} onChange={(e) => set('sort', e.target.value)}>
            <option value="fit">job fit</option>
            <option value="ats">ATS score</option>
            <option value="recent">most recent</option>
          </select>
        </label>
      </div>
    </div>
  )
}

/** Candidates who opted in for one job. Only active shares ever reach this list. */
export function CandidatesPanel({ orgId, job }) {
  const qc = useQueryClient()
  const [filters, setFilters] = useState(NO_FILTERS)
  const [showFilters, setShowFilters] = useState(false)
  const key = ['org-candidates', Number(orgId), job.id]
  const { data, isLoading, error } = useQuery({
    queryKey: [...key, filters],
    queryFn: () => orgsApi.candidates(orgId, job.id, filters),
    placeholderData: (prev) => prev,
    retry: false,
  })
  const refresh = useMutation({
    mutationFn: () => orgsApi.refreshAssessments(orgId, job.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: notifyError,
  })
  const items = data?.items || []
  const total = data?.total || 0
  const filtered = JSON.stringify({ ...filters, sort: 'fit' }) !== JSON.stringify(NO_FILTERS)
  const anyStale = items.some((c) => c.stale)

  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold"><Users size={16} /> Candidates {total > 0 && <span className="text-sm font-normal muted">({total})</span>}</h2>
        {total > 0 && (
          <Button size="sm" variant={showFilters || filtered ? 'primary' : 'secondary'} onClick={() => setShowFilters((v) => !v)}>
            <Filter size={14} /> Filters{filtered ? ' on' : ''}
          </Button>
        )}
      </div>

      {showFilters && total > 0 && <Filters job={job} value={filters} onChange={setFilters} />}

      {anyStale && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          <AlertTriangle size={15} className="shrink-0" />
          <span className="flex-1">Some results were calculated before the job&apos;s requirements changed.</span>
          <Button size="sm" variant="secondary" loading={refresh.isPending} onClick={() => refresh.mutate()}><RefreshCw size={14} /> Update results</Button>
        </div>
      )}

      {isLoading ? <PageLoader /> : error ? <Alert>{errorMessage(error)}</Alert> : total === 0 ? (
        <p className="text-sm muted">
          {job.status === 'draft'
            ? 'Publish the job so candidates can share their profiles with you.'
            : 'No candidates yet. Candidates appear here only after they choose to share their profile for this job.'}
        </p>
      ) : (
        <>
          {filtered && (
            <p className="text-xs muted">
              Showing {items.length} of {total}. Filters only hide candidates from this view — nobody is rejected and no status changes.{' '}
              <button type="button" className="text-brand-600 hover:underline" onClick={() => setFilters(NO_FILTERS)}>Clear filters</button>
            </p>
          )}
          {items.length === 0 ? <p className="py-4 text-center text-sm muted">No candidates match these filters.</p> : (
            <div className="-mx-5 divide-y divider">
              {items.map((c) => (
                <Link key={c.id} to={`/org/${orgId}/jobs/${job.id}/candidates/${c.id}`}
                  className="flex flex-wrap items-center gap-4 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-medium">
                      {c.full_name || 'Unnamed candidate'} <StageBadge status={c.status} />
                      {c.stale && <span className="badge bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" title="Calculated against older requirements">out of date</span>}
                    </p>
                    <p className="truncate text-sm muted">{c.latest_role || c.headline || '—'}</p>
                    <p className="text-xs muted">
                      {c.required_total > 0 && <>{c.required_matched}/{c.required_total} required skills · </>}
                      {years(c.experience_years)} experience · shared {formatDate(c.shared_at)}
                    </p>
                  </div>
                  <div className="flex gap-4">
                    <Score label="Job fit" value={c.fit_score} title="How the resume meets this job's criteria" />
                    <Score label="ATS" value={c.ats_score} title="Resume quality and keyword coverage" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── Candidate detail ─────────────────────────────────────────────────────────

function SkillList({ title, rows }) {
  if (!rows?.length) return null
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium uppercase tracking-wide muted">{title}</p>
      <ul className="space-y-1 text-sm">
        {rows.map((r) => (
          <li key={r.skill} className="flex items-start gap-2">
            {r.matched ? <Check size={15} className="mt-0.5 shrink-0 text-emerald-600" /> : <X size={15} className="mt-0.5 shrink-0 text-red-500" />}
            <span>
              <b className="font-medium">{r.skill}</b>
              <span className="muted"> — {r.matched ? `found in ${r.evidence.map((e) => SECTION_LABEL[e] || e).join(', ')}` : 'not found in the resume'}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FitPanel({ assessment }) {
  const fit = assessment.fit
  const exp = fit.experience || {}
  return (
    <div className="card space-y-4">
      <div className="flex items-center gap-4">
        {assessment.fit_score == null ? <p className="text-2xl font-bold muted">—</p> : <ScoreRing score={assessment.fit_score} size={76} stroke={7} />}
        <div>
          <h2 className="flex items-center gap-1.5 font-semibold"><Target size={16} /> Job fit</h2>
          <p className="text-xs muted">How this resume meets the job&apos;s criteria. Weights: {Object.entries(fit.weights || {}).map(([k, w]) => `${k.replace(/_/g, ' ')} ${w}`).join(', ') || 'none'}.</p>
        </div>
      </div>
      <SkillList title="Required skills" rows={fit.required_skills} />
      <SkillList title="Nice-to-have skills" rows={fit.preferred_skills} />
      {exp.required_years != null && (
        <div className="text-sm">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide muted">Experience</p>
          <p className="flex items-start gap-2">
            {exp.meets ? <Check size={15} className="mt-0.5 text-emerald-600" /> : <X size={15} className="mt-0.5 text-red-500" />}
            <span>{years(exp.candidate_years)} across dated roles; the job asks for {exp.required_years}+.</span>
          </p>
          {exp.undated_roles > 0 && <p className="mt-1 text-xs muted">{exp.undated_roles} role(s) had dates we couldn&apos;t read and were not counted — check the resume.</p>}
        </div>
      )}
      <p className="text-xs muted">Uses only: {(fit.inputs || []).join(', ')}. Personal details are never used.</p>
    </div>
  )
}

function AtsPanel({ assessment }) {
  const ats = assessment.ats
  return (
    <div className="card space-y-4">
      <div className="flex items-center gap-4">
        <ScoreRing score={assessment.ats_score} size={76} stroke={7} />
        <div>
          <h2 className="flex items-center gap-1.5 font-semibold"><FileCheck2 size={16} /> ATS resume check</h2>
          <p className="text-xs muted">Resume quality and keyword coverage against this job&apos;s text. Separate from job fit.</p>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {ats.breakdown.map((b) => (
          <li key={b.key}>
            <div className="flex justify-between"><span>{b.label}</span><span className="muted">{b.score}/{b.max}</span></div>
            <div className="mt-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
              <div className={cn('h-1.5 rounded-full', b.status === 'good' ? 'bg-emerald-500' : b.status === 'warn' ? 'bg-amber-500' : 'bg-red-500')}
                style={{ width: `${Math.round((100 * b.score) / b.max)}%` }} />
            </div>
          </li>
        ))}
      </ul>
      {ats.keywords?.coverage != null && (
        <p className="text-xs muted">Job keywords found: {ats.keywords.matched.length} of {ats.keywords.matched.length + ats.keywords.missing.length}</p>
      )}
      <p className="text-xs muted">Not scored for employers: {(ats.not_scored || []).join(', ')}.</p>
    </div>
  )
}

function Decision({ org, data, orgId, jobId }) {
  const qc = useQueryClient()
  const after = () => {
    qc.invalidateQueries({ queryKey: ['org-candidate', Number(orgId), Number(jobId), data.id] })
    qc.invalidateQueries({ queryKey: ['org-candidates', Number(orgId), Number(jobId)] })
  }
  const shortlist = useMutation({ mutationFn: () => orgsApi.shortlist(orgId, jobId, data.id), onSuccess: after, onError: notifyError })
  const undo = useMutation({ mutationFn: () => orgsApi.undoShortlist(orgId, jobId, data.id), onSuccess: after, onError: notifyError })
  const canDecide = canManageMembers(org)
  const stale = data.assessment.stale

  return (
    <div className="card flex flex-wrap items-center gap-3 text-sm">
      <StageBadge status={data.status} />
      {data.shortlisted_by && (
        <span className="muted">Shortlisted by {data.shortlisted_by.name || data.shortlisted_by.email} · {formatDate(data.shortlisted_at, { dateStyle: 'medium', timeStyle: 'short' })}</span>
      )}
      {!data.shortlisted_by && <span className="muted">Shared {formatDate(data.shared_at, { dateStyle: 'medium', timeStyle: 'short' })}</span>}
      <div className="ml-auto flex flex-wrap gap-2">
        {canDecide && data.status === 'shared' && (
          <Button loading={shortlist.isPending}
            onClick={() => (!stale || window.confirm('These results predate the current job requirements. Shortlist anyway?')) && shortlist.mutate()}>
            <Star size={15} /> Shortlist
          </Button>
        )}
        {canDecide && data.status === 'shortlisted' && (
          <Button variant="secondary" loading={undo.isPending} onClick={() => undo.mutate()}><Undo2 size={15} /> Move back to review</Button>
        )}
        {!canDecide && <span className="muted">Only owners and HR can shortlist.</span>}
      </div>
    </div>
  )
}

// ── Interview (REQ-013, REQ-016, REQ-017) ────────────────────────────────────

const RATING = {
  strong: ['Strong', 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'],
  adequate: ['Adequate', 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'],
  limited: ['Limited', 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'],
  no_evidence: ['No evidence', 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'],
}
const when = (d) => formatDate(d, { dateStyle: 'medium', timeStyle: 'short' })

function Evaluation({ evaluation, questions, canDecide, onRetry, retrying }) {
  const number = (id) => questions.findIndex((q) => q.id === id) + 1
  if (!evaluation || evaluation.status === 'pending') {
    return <p className="text-sm muted">AI feedback is being prepared…{evaluation?.can_retry && canDecide && <> It seems stuck — <button type="button" className="text-brand-600 hover:underline" onClick={onRetry}>try again</button>.</>}</p>
  }
  if (evaluation.status === 'failed') {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
        <AlertTriangle size={15} className="shrink-0" />
        <span className="flex-1">AI feedback isn&apos;t available ({evaluation.error || 'unknown error'}). This says nothing about the candidate — the answers below can be reviewed as they are.</span>
        {canDecide && <Button size="sm" variant="secondary" loading={retrying} onClick={onRetry}><RefreshCw size={14} /> Try again</Button>}
      </div>
    )
  }
  return (
    <div className="space-y-3">
      {evaluation.summary && <p className="text-sm">{evaluation.summary}</p>}
      <ul className="space-y-2">
        {evaluation.findings.map((f, i) => {
          const [label, cls] = RATING[f.rating] || [f.rating, RATING.no_evidence[1]]
          return (
            <li key={i} className="rounded-lg border p-3 text-sm divider">
              <p className="flex flex-wrap items-center gap-2"><b className="font-medium">{f.criterion}</b><span className={cn('badge', cls)}>{label}</span></p>
              <p className="mt-1 text-slate-700 dark:text-slate-300">{f.explanation}</p>
              <p className="mt-1 text-xs muted">Based on {f.question_ids.map((id) => `question ${number(id)}`).join(', ')}</p>
            </li>
          )
        })}
      </ul>
      <p className="text-xs muted">Generated by {evaluation.model} · {when(evaluation.updated_at)}</p>
    </div>
  )
}

function InterviewPanel({ org, orgId, jobId, candidate }) {
  const qc = useQueryClient()
  const key = ['org-interview', Number(orgId), Number(jobId), candidate.id]
  const { data: interview, isLoading } = useQuery({
    queryKey: key, queryFn: () => orgsApi.interview(orgId, jobId, candidate.id), retry: false,
  })
  const after = (next) => {
    qc.setQueryData(key, next)
    qc.invalidateQueries({ queryKey: ['org-candidate', Number(orgId), Number(jobId), candidate.id] })
    qc.invalidateQueries({ queryKey: ['org-candidates', Number(orgId), Number(jobId)] })
  }
  const opts = { onSuccess: after, onError: notifyError }
  const invite = useMutation({ mutationFn: () => orgsApi.inviteInterview(orgId, jobId, candidate.id), ...opts })
  const cancel = useMutation({ mutationFn: () => orgsApi.cancelInterview(orgId, jobId, candidate.id), ...opts })
  const retry = useMutation({ mutationFn: () => orgsApi.retryEvaluation(orgId, jobId, candidate.id), ...opts })
  const review = useMutation({ mutationFn: () => orgsApi.reviewInterview(orgId, jobId, candidate.id), ...opts })
  const canDecide = canManageMembers(org)

  let body
  if (isLoading) body = <PageLoader />
  else if (!interview) {
    body = candidate.status === 'shortlisted' ? (
      <div className="space-y-2 text-sm">
        <p className="muted">Invite the candidate to a written first-round interview. Google Gemini writes about six questions from this job&apos;s requirements; the candidate&apos;s answers then get AI feedback for your team to review.</p>
        {!candidate.interviews_available && <Alert type="info">AI interviews aren&apos;t configured on this server yet.</Alert>}
        {canDecide
          ? <Button disabled={!candidate.interviews_available} loading={invite.isPending} onClick={() => invite.mutate()}><MessagesSquare size={15} /> Invite to interview</Button>
          : <p className="muted">Only owners and HR can send invitations.</p>}
      </div>
    ) : <p className="text-sm muted">Shortlist the candidate to invite them to an interview.</p>
  } else {
    const done = interview.status === 'completed'
    body = (
      <div className="space-y-4">
        <p className="text-sm muted">
          Invited {interview.invited_by && <>by {interview.invited_by.name || interview.invited_by.email} </>}{when(interview.invited_at)}
          {interview.status === 'invited' && ' · not started yet'}
          {interview.started_at && <> · started {when(interview.started_at)}</>}
          {interview.completed_at && <> · submitted {when(interview.completed_at)}</>}
        </p>
        {interview.status === 'invited' && canDecide && (
          <Button size="sm" variant="secondary" loading={cancel.isPending}
            onClick={() => window.confirm('Cancel this interview invitation?') && cancel.mutate()}><X size={14} /> Cancel invitation</Button>
        )}
        {interview.status === 'in_progress' && <p className="text-sm">The candidate is answering the questions.</p>}
        {done && (
          <>
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
              AI feedback is advisory. It never shortlists, rejects or hires anyone — your team decides.
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">AI feedback</h3>
              <Evaluation evaluation={interview.evaluation} questions={interview.questions} canDecide={canDecide}
                onRetry={() => retry.mutate()} retrying={retry.isPending} />
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Questions and answers</h3>
              {interview.questions.map((q, i) => (
                <div key={q.id} className="rounded-lg border p-3 text-sm divider">
                  <p className="text-xs muted">Question {i + 1}{q.criterion && <> · {q.criterion}</>}</p>
                  <p className="font-medium">{q.text}</p>
                  <p className="mt-2 whitespace-pre-wrap text-slate-700 dark:text-slate-300">{q.answer}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t pt-3 text-sm divider">
              {interview.reviewed_at
                ? <span className="flex items-center gap-1.5 muted"><Check size={15} className="text-emerald-600" /> Reviewed by {interview.reviewed_by?.name || interview.reviewed_by?.email} · {when(interview.reviewed_at)}</span>
                : canDecide
                  ? <Button loading={review.isPending} onClick={() => review.mutate()}><Check size={15} /> Mark as reviewed</Button>
                  : <span className="muted">Waiting for HR to review.</span>}
            </div>
          </>
        )}
      </div>
    )
  }
  return (
    <div className="card space-y-3">
      <h2 className="flex items-center gap-2 font-semibold"><MessagesSquare size={16} /> L1 interview</h2>
      {body}
    </div>
  )
}

export default function OrgCandidatePage() {
  const { orgId, jobId, candidacyId } = useParams()
  const qc = useQueryClient()
  const back = `/org/${orgId}/jobs/${jobId}`
  const orgQuery = useQuery({ queryKey: ['org', orgId], queryFn: () => orgsApi.get(orgId), retry: false })
  const { data, isLoading, error } = useQuery({
    queryKey: ['org-candidate', Number(orgId), Number(jobId), Number(candidacyId)],
    queryFn: () => orgsApi.candidate(orgId, jobId, candidacyId),
    retry: false,
  })
  const refresh = useMutation({
    mutationFn: () => orgsApi.refreshAssessments(orgId, jobId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org-candidate', Number(orgId), Number(jobId)] })
      qc.invalidateQueries({ queryKey: ['org-candidates', Number(orgId), Number(jobId)] })
    },
    onError: notifyError,
  })

  if (isLoading || orgQuery.isLoading) return <PageLoader />
  if (error || orgQuery.error) {
    return (
      <div className="space-y-4">
        <Alert>{errorMessage(error || orgQuery.error, 'This candidate is not available. They may have stopped sharing their profile.')}</Alert>
        <Link to={back} className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline"><ArrowLeft size={14} /> Back to the job</Link>
      </div>
    )
  }
  const a = data.assessment
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link to={back} className="inline-flex items-center gap-1 text-sm muted hover:text-brand-600"><ArrowLeft size={14} /> Back to the job</Link>
      <Decision org={orgQuery.data} data={data} orgId={orgId} jobId={jobId} />
      <InterviewPanel org={orgQuery.data} orgId={orgId} jobId={jobId} candidate={data} />
      {a.stale && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          <AlertTriangle size={15} className="shrink-0" />
          <span className="flex-1">These results were calculated against an earlier version of the job&apos;s requirements (revision {a.requirements_revision}; current is {a.current_revision}).</span>
          <Button size="sm" variant="secondary" loading={refresh.isPending} onClick={() => refresh.mutate()}><RefreshCw size={14} /> Update results</Button>
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <FitPanel assessment={a} />
        <AtsPanel assessment={a} />
      </div>
      <div className="card">
        <p className="mb-3 flex items-center gap-1.5 text-xs muted"><ShieldCheck size={14} /> Shared by the candidate for this job only</p>
        <ProfileSnapshot snapshot={data.profile} />
      </div>
    </div>
  )
}
