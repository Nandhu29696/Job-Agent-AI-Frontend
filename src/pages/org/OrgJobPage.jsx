import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Lock, Send, UserMinus, UserPlus } from 'lucide-react'
import { orgsApi } from '../../api/client'
import { errorMessage, formatDate } from '../../lib/utils'
import { notifyError } from '../../lib/notify'
import { Alert, Button, Field, PageLoader } from '../../components/ui'
import { canManageMembers } from './orgShared'
import { JOB_TYPES, JobStatusBadge, SkillsInput } from './OrgJobs'
import { CandidatesPanel } from './OrgCandidates'

const EMPTY = {
  title: '', location: '', job_type: 'full-time', remote: false, salary_min: '', salary_max: '',
  min_experience_years: '', required_skills: [], preferred_skills: [], description: '', requirements: '',
}

const toForm = (job) => ({
  ...EMPTY,
  ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, job[k] ?? EMPTY[k]])),
})

const numberOrNull = (v) => (v === '' || v == null ? null : Number(v))

const toBody = (form) => ({
  ...form,
  title: form.title.trim(),
  location: form.location.trim() || null,
  description: form.description.trim() || null,
  requirements: form.requirements.trim() || null,
  salary_min: numberOrNull(form.salary_min),
  salary_max: numberOrNull(form.salary_max),
  min_experience_years: numberOrNull(form.min_experience_years),
})

function ReadOnlyJob({ job }) {
  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <p className="text-sm muted">{[job.location, job.job_type, job.remote && 'Remote'].filter(Boolean).join(' · ')}</p>
        {job.required_skills.length > 0 && <p className="text-sm"><b>Required:</b> {job.required_skills.join(', ')}</p>}
        {job.preferred_skills.length > 0 && <p className="text-sm"><b>Nice to have:</b> {job.preferred_skills.join(', ')}</p>}
        {job.min_experience_years != null && <p className="text-sm"><b>Experience:</b> {job.min_experience_years}+ years</p>}
      </div>
      {job.description && <div className="card"><h2 className="mb-2 font-semibold">About the role</h2><p className="whitespace-pre-wrap text-sm">{job.description}</p></div>}
      {job.requirements && <div className="card"><h2 className="mb-2 font-semibold">Requirements</h2><p className="whitespace-pre-wrap text-sm">{job.requirements}</p></div>}
    </div>
  )
}

function ManagerAssignments({ org, job }) {
  const qc = useQueryClient()
  const [userId, setUserId] = useState('')
  const { data: members = [] } = useQuery({ queryKey: ['org-members', org.id], queryFn: () => orgsApi.members(org.id) })
  const assigned = new Set(job.assigned_managers.map((a) => a.user_id))
  const available = members.filter((m) => m.is_active && m.role === 'manager' && !assigned.has(m.user_id))
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['org-job', org.id, String(job.id)] })
    qc.invalidateQueries({ queryKey: ['org-jobs', org.id] })
  }
  const assign = useMutation({
    mutationFn: () => orgsApi.assignManager(org.id, job.id, Number(userId)),
    onSuccess: () => { setUserId(''); refresh() },
    onError: notifyError,
  })
  const unassign = useMutation({
    mutationFn: (uid) => orgsApi.unassignManager(org.id, job.id, uid),
    onSuccess: refresh,
    onError: notifyError,
  })

  return (
    <div className="card space-y-3">
      <div>
        <h2 className="font-semibold">Hiring managers</h2>
        <p className="text-sm muted">Assigned managers can see this job and, later, its candidates. Nobody else in the manager role can.</p>
      </div>
      {job.assigned_managers.length === 0 && <p className="text-sm muted">No managers assigned.</p>}
      {job.assigned_managers.map((a) => (
        <div key={a.user_id} className="flex items-center gap-3 text-sm">
          <div className="min-w-0 flex-1"><p className="truncate font-medium">{a.full_name || a.email}</p><p className="truncate text-xs muted">{a.email}</p></div>
          <Button size="sm" variant="secondary" loading={unassign.isPending && unassign.variables === a.user_id}
            onClick={() => unassign.mutate(a.user_id)} aria-label={`Unassign ${a.email}`}><UserMinus size={14} /> Remove</Button>
        </div>
      ))}
      {available.length > 0 ? (
        <div className="flex gap-2">
          <select className="input" value={userId} onChange={(e) => setUserId(e.target.value)} aria-label="Manager to assign">
            <option value="">Choose a hiring manager…</option>
            {available.map((m) => <option key={m.user_id} value={m.user_id}>{m.full_name ? `${m.full_name} (${m.email})` : m.email}</option>)}
          </select>
          <Button variant="secondary" disabled={!userId} loading={assign.isPending} onClick={() => assign.mutate()}><UserPlus size={14} /> Assign</Button>
        </div>
      ) : (
        <p className="text-xs muted">To assign someone, invite them to the organization as a hiring manager first.</p>
      )}
    </div>
  )
}

export default function OrgJobPage() {
  const { orgId, jobId } = useParams()
  const isNew = jobId === 'new'
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [form, setForm] = useState(EMPTY)

  const orgQuery = useQuery({ queryKey: ['org', orgId], queryFn: () => orgsApi.get(orgId), retry: false })
  const jobQuery = useQuery({
    queryKey: ['org-job', Number(orgId), jobId], queryFn: () => orgsApi.getJob(orgId, jobId),
    enabled: !isNew, retry: false,
  })
  const job = jobQuery.data
  useEffect(() => { if (job) setForm(toForm(job)) }, [job])
  const dirty = useMemo(() => (isNew ? true : job ? JSON.stringify(toForm(job)) !== JSON.stringify(form) : false), [isNew, job, form])

  const afterChange = (saved) => {
    qc.invalidateQueries({ queryKey: ['org-jobs', Number(orgId)] })
    qc.setQueryData(['org-job', Number(orgId), String(saved.id)], saved)
  }
  const save = useMutation({
    mutationFn: () => (isNew ? orgsApi.createJob(orgId, toBody(form)) : orgsApi.updateJob(orgId, jobId, toBody(form))),
    onSuccess: (saved) => {
      afterChange(saved)
      if (isNew) navigate(`/org/${orgId}/jobs/${saved.id}`, { replace: true })
    },
    onError: notifyError,
  })
  const publish = useMutation({ mutationFn: () => orgsApi.publishJob(orgId, jobId), onSuccess: afterChange, onError: notifyError })
  const close = useMutation({ mutationFn: () => orgsApi.closeJob(orgId, jobId), onSuccess: afterChange, onError: notifyError })

  if (orgQuery.isLoading || (!isNew && jobQuery.isLoading)) return <PageLoader />
  if (orgQuery.error || jobQuery.error) {
    return (
      <div className="space-y-4">
        <Alert>{errorMessage(orgQuery.error || jobQuery.error, 'This job does not exist or you do not have access to it.')}</Alert>
        <Link to={`/org/${orgId}`} className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline"><ArrowLeft size={14} /> Back</Link>
      </div>
    )
  }

  const org = orgQuery.data
  const manage = canManageMembers(org)
  if (isNew && !manage) return <Alert>Only owners and HR can create jobs.</Alert>
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  return (
    <div className="space-y-6">
      <div>
        <Link to={`/org/${orgId}`} className="inline-flex items-center gap-1 text-sm muted hover:text-brand-600"><ArrowLeft size={14} /> {org.name}</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="page-title">{isNew ? 'New job' : job.title}</h1>
          {!isNew && <JobStatusBadge status={job.status} />}
          {!isNew && job.posted_at && <span className="text-sm muted">Posted {formatDate(job.posted_at)}</span>}
        </div>
      </div>

      {!isNew && <CandidatesPanel orgId={orgId} job={job} />}

      {!manage ? <ReadOnlyJob job={job} /> : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
            <Field label="Job title"><input className="input" required minLength={2} maxLength={255} value={form.title} onChange={set('title')} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Location"><input className="input" maxLength={255} value={form.location} onChange={set('location')} placeholder="City or region" /></Field>
              <Field label="Job type">
                <select className="input" value={form.job_type || ''} onChange={set('job_type')}>
                  {JOB_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Minimum salary"><input className="input" type="number" min={0} value={form.salary_min} onChange={set('salary_min')} /></Field>
              <Field label="Maximum salary"><input className="input" type="number" min={0} value={form.salary_max} onChange={set('salary_max')} /></Field>
              <Field label="Minimum years of experience"><input className="input" type="number" min={0} max={50} step="0.5" value={form.min_experience_years} onChange={set('min_experience_years')} /></Field>
              <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" className="rounded" checked={form.remote} onChange={set('remote')} /> Remote friendly</label>
            </div>
            <Field label="Required skills" hint="Used to match candidates. Press Enter or comma after each skill.">
              <SkillsInput id="required-skills" value={form.required_skills} onChange={(v) => setForm((f) => ({ ...f, required_skills: v }))} placeholder="e.g. Python" />
            </Field>
            <Field label="Nice-to-have skills">
              <SkillsInput id="preferred-skills" value={form.preferred_skills} onChange={(v) => setForm((f) => ({ ...f, preferred_skills: v }))} placeholder="e.g. Kubernetes" />
            </Field>
            <Field label="About the role and responsibilities">
              <textarea className="input min-h-[140px]" maxLength={20000} value={form.description} onChange={set('description')} />
            </Field>
            <Field label="Other requirements">
              <textarea className="input min-h-[100px]" maxLength={10000} value={form.requirements} onChange={set('requirements')} />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" loading={save.isPending} disabled={!dirty || form.title.trim().length < 2}>{isNew ? 'Create draft' : 'Save changes'}</Button>
            </div>
          </form>

          {!isNew && (
            <div className="space-y-4">
              <div className="card space-y-3">
                <h2 className="font-semibold">Status</h2>
                {job.status === 'draft' && <p className="text-sm muted">Drafts are visible only to your organization.</p>}
                {job.status === 'published' && <p className="text-sm muted">This job is on the public job board.</p>}
                {job.status === 'closed' && <p className="text-sm muted">Closed jobs are hidden from the job board. Candidates who saved it can still see it.</p>}
                {dirty && <p className="text-xs text-amber-600">Save your changes before publishing or closing.</p>}
                <div className="flex flex-wrap gap-2">
                  {job.status !== 'published' && (
                    <Button disabled={dirty} loading={publish.isPending} onClick={() => publish.mutate()}><Send size={14} /> {job.status === 'closed' ? 'Reopen' : 'Publish'}</Button>
                  )}
                  {job.status !== 'closed' && (
                    <Button variant="secondary" disabled={dirty} loading={close.isPending}
                      onClick={() => window.confirm('Close this job? It will disappear from the job board.') && close.mutate()}><Lock size={14} /> Close</Button>
                  )}
                </div>
                <p className="text-xs muted">Matching criteria revision {job.requirements_revision}</p>
              </div>
              <ManagerAssignments org={org} job={job} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
