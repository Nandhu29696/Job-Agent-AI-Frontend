import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Briefcase, ChevronLeft, ChevronRight, History, Mail, Pencil, Users, X } from 'lucide-react'
import { orgsApi } from '../../api/client'
import { formatDate, timeAgo } from '../../lib/utils'
import { notifyError } from '../../lib/notify'
import { useAuthStore } from '../../store/authStore'
import { Alert, Button, Field, Modal, PageLoader, Tabs } from '../../components/ui'
import { ROLE_LABEL, RoleBadge, canManageMembers } from './orgShared'
import { OrgJobsPanel } from './OrgJobs'

// ── Header ───────────────────────────────────────────────────────────────────

function RenameModal({ org, open, onClose }) {
  const qc = useQueryClient()
  const [name, setName] = useState(org.name)
  const save = useMutation({
    mutationFn: () => orgsApi.update(org.id, { name: name.trim() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org', String(org.id)] })
      qc.invalidateQueries({ queryKey: ['orgs'] })
      onClose()
    },
    onError: notifyError,
  })
  return (
    <Modal open={open} onClose={onClose} title="Rename organization"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={save.isPending} disabled={name.trim().length < 2} onClick={() => save.mutate()}>Save</Button>
      </>}>
      <Field label="Company name">
        <input className="input" maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
    </Modal>
  )
}

// ── Members ──────────────────────────────────────────────────────────────────

function InviteForm({ org }) {
  const qc = useQueryClient()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('hr')
  const invite = useMutation({
    mutationFn: () => orgsApi.invite(org.id, { email: email.trim(), role }),
    onSuccess: () => {
      setEmail('')
      qc.invalidateQueries({ queryKey: ['org-invites', org.id] })
      qc.invalidateQueries({ queryKey: ['org-audit', org.id] })
    },
    onError: notifyError,
  })
  return (
    <form className="card flex flex-col gap-2 p-4 sm:flex-row sm:items-end"
      onSubmit={(e) => { e.preventDefault(); if (email.trim()) invite.mutate() }}>
      <Field label="Invite by email" className="flex-1">
        <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@company.com" />
      </Field>
      <Field label="Role" className="sm:w-48">
        <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="hr">HR</option>
          <option value="manager">Hiring manager</option>
        </select>
      </Field>
      <Button type="submit" loading={invite.isPending}><Mail size={16} /> Send invite</Button>
    </form>
  )
}

function PendingInvites({ org }) {
  const qc = useQueryClient()
  const { data: invites = [] } = useQuery({ queryKey: ['org-invites', org.id], queryFn: () => orgsApi.invites(org.id) })
  const revoke = useMutation({
    mutationFn: (id) => orgsApi.revokeInvite(org.id, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org-invites', org.id] })
      qc.invalidateQueries({ queryKey: ['org-audit', org.id] })
    },
    onError: notifyError,
  })
  if (!invites.length) return null
  return (
    <div className="card p-0">
      <p className="border-b px-4 py-3 text-sm font-semibold divider">Pending invitations</p>
      {invites.map((i) => (
        <div key={i.id} className="flex items-center gap-3 border-t px-4 py-3 text-sm first:border-t-0 divider">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{i.email}</p>
            <p className="text-xs muted">Expires {formatDate(i.expires_at)}</p>
          </div>
          <RoleBadge role={i.role} />
          <Button size="sm" variant="secondary" loading={revoke.isPending && revoke.variables === i.id}
            onClick={() => revoke.mutate(i.id)} aria-label={`Revoke invitation for ${i.email}`}>
            <X size={14} /> Revoke
          </Button>
        </div>
      ))}
    </div>
  )
}

function MembersTable({ org }) {
  const qc = useQueryClient()
  const me = useAuthStore((s) => s.user)
  const { data: members = [], isLoading } = useQuery({ queryKey: ['org-members', org.id], queryFn: () => orgsApi.members(org.id) })
  const update = useMutation({
    mutationFn: ({ id, d }) => orgsApi.updateMember(org.id, id, d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org-members', org.id] })
      qc.invalidateQueries({ queryKey: ['org-audit', org.id] })
    },
    onError: notifyError,
  })
  // Mirrors the server rules; the server enforces them regardless
  const editable = (m) => m.user_id !== me?.id && (org.role === 'owner' || m.role !== 'owner')
  const roleOptions = org.role === 'owner' ? ['owner', 'hr', 'manager'] : ['hr', 'manager']

  if (isLoading) return <PageLoader />
  return (
    <div className="card overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide muted dark:bg-slate-800/50">
            <tr><th className="px-4 py-3 font-medium">Member</th><th className="px-4 py-3 font-medium">Role</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Since</th><th className="px-4 py-3" /></tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id} className="border-t divider">
                <td className="px-4 py-3">
                  <p className="font-medium">{m.full_name || '—'}{m.user_id === me?.id && <span className="ml-1 text-xs muted">(you)</span>}</p>
                  <p className="text-xs muted">{m.email}</p>
                </td>
                <td className="px-4 py-3">
                  {editable(m) && m.is_active ? (
                    <select className="input py-1" value={m.role} aria-label={`Role for ${m.email}`}
                      onChange={(e) => update.mutate({ id: m.id, d: { role: e.target.value } })}>
                      {roleOptions.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                    </select>
                  ) : <RoleBadge role={m.role} />}
                </td>
                <td className="px-4 py-3">
                  {m.is_active ? <span className="badge bg-emerald-100 text-emerald-700">Active</span>
                    : <span className="badge bg-slate-100 text-slate-600">Removed</span>}
                </td>
                <td className="px-4 py-3 muted">{formatDate(m.created_at)}</td>
                <td className="px-4 py-3 text-right">
                  {editable(m) && (m.is_active ? (
                    <Button size="sm" variant="secondary"
                      onClick={() => window.confirm(`Remove ${m.email} from ${org.name}? They lose access immediately.`) && update.mutate({ id: m.id, d: { is_active: false } })}>
                      Remove
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => update.mutate({ id: m.id, d: { is_active: true } })}>Restore</Button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Activity ─────────────────────────────────────────────────────────────────

const ACTION_LABEL = {
  'org.created': 'Created the organization',
  'org.updated': 'Renamed the organization',
  'member.invited': 'Sent an invitation',
  'invite.revoked': 'Revoked an invitation',
  'member.joined': 'Joined the organization',
  'member.updated': 'Changed a membership',
  'admin.org_update': 'Platform admin changed the organization status',
  'job.created': 'Created a job draft',
  'job.updated': 'Edited a job',
  'job.published': 'Published a job',
  'job.closed': 'Closed a job',
  'job.manager_assigned': 'Assigned a hiring manager',
  'job.manager_unassigned': 'Removed a hiring manager from a job',
  'consent.granted': 'Shared their profile for a job',
  'consent.withdrawn': 'Stopped sharing their profile',
  'candidacy.shortlisted': 'Shortlisted a candidate',
  'candidacy.unshortlisted': 'Moved a candidate back to review',
  'interview.invited': 'Invited a candidate to an interview',
  'interview.cancelled': 'Cancelled an interview invitation',
  'interview.started': 'Started their interview',
  'interview.completed': 'Submitted their interview',
  'interview.evaluation_retried': 'Retried the AI feedback for an interview',
  'interview.reviewed': 'Marked an interview as reviewed',
}

function describe(entry) {
  const d = entry.detail || {}
  switch (entry.action) {
    case 'member.invited': return `${d.email} as ${ROLE_LABEL[d.role] || d.role}`
    case 'invite.revoked': return d.email
    case 'member.joined': return `as ${ROLE_LABEL[d.role] || d.role}`
    case 'org.updated': return Array.isArray(d.name) ? `${d.name[0]} → ${d.name[1]}` : ''
    case 'member.updated': {
      const parts = []
      if (d.before?.role !== d.after?.role) parts.push(`${ROLE_LABEL[d.before?.role]} → ${ROLE_LABEL[d.after?.role]}`)
      if (d.before?.is_active !== d.after?.is_active) parts.push(d.after?.is_active ? 'restored' : 'removed')
      return parts.join(', ')
    }
    case 'admin.org_update': return d.is_active ? 'reactivated' : 'deactivated'
    case 'job.created': case 'job.published': case 'job.closed': return d.title || ''
    case 'job.updated': return (d.fields || []).map((f) => f.replace(/_/g, ' ')).join(', ')
    case 'consent.granted': return d.replaced ? 'Replaced their earlier shared profile' : ''
    case 'candidacy.shortlisted': return d.fit_score != null ? `Job fit ${d.fit_score}, ATS ${d.ats_score}${d.result_was_stale ? ' (out-of-date result)' : ''}` : ''
    default: return ''
  }
}

function ActivityLog({ org }) {
  const [page, setPage] = useState(1)
  const { data, isLoading } = useQuery({
    queryKey: ['org-audit', org.id, page],
    queryFn: () => orgsApi.auditLogs(org.id, { page, page_size: 25 }),
    placeholderData: (p) => p,
  })
  if (isLoading) return <PageLoader />
  const pages = Math.max(1, Math.ceil((data?.total || 0) / 25))
  return (
    <div className="card p-0">
      {data.items.map((e) => (
        <div key={e.id} className="flex items-start gap-3 border-t px-4 py-3 text-sm first:border-t-0 divider">
          <div className="min-w-0 flex-1">
            <p><span className="font-medium">{e.actor === 'candidate' ? 'A candidate' : e.user_email || 'System'}</span> · {ACTION_LABEL[e.action] || e.action}</p>
            {describe(e) && <p className="text-xs muted">{describe(e)}</p>}
          </div>
          <span className="shrink-0 text-xs muted" title={formatDate(e.created_at, { dateStyle: 'medium', timeStyle: 'short' })}>{timeAgo(e.created_at)}</span>
        </div>
      ))}
      <div className="flex items-center justify-between border-t px-4 py-3 text-sm divider">
        <span className="muted">Page {page} of {pages}</span>
        <div className="flex gap-1">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft size={14} /></Button>
          <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight size={14} /></Button>
        </div>
      </div>
    </div>
  )
}

// ── Page ─────────────────────────────────────────────────────────────────────

function Unavailable({ error }) {
  const status = error?.response?.status
  const message = status === 403
    ? error.response.data?.detail || "You don't have access to this organization."
    : "This organization doesn't exist or you're not a member of it."
  return (
    <div className="space-y-4">
      <Alert>{message}</Alert>
      <Link to="/organizations" className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline"><ArrowLeft size={14} /> All organizations</Link>
    </div>
  )
}

export default function OrgWorkspacePage() {
  const { orgId } = useParams()
  const [tab, setTab] = useState('jobs')
  const [renaming, setRenaming] = useState(false)
  const { data: org, isLoading, error } = useQuery({
    queryKey: ['org', orgId], queryFn: () => orgsApi.get(orgId), retry: false,
  })

  if (isLoading) return <PageLoader />
  if (error) return <Unavailable error={error} />

  return (
    <div className="space-y-6">
      <div>
        <Link to="/organizations" className="inline-flex items-center gap-1 text-sm muted hover:text-brand-600"><ArrowLeft size={14} /> Organizations</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="page-title">{org.name}</h1>
          <RoleBadge role={org.role} />
          {org.role === 'owner' && (
            <Button size="sm" variant="secondary" onClick={() => setRenaming(true)}><Pencil size={14} /> Rename</Button>
          )}
        </div>
      </div>

      {canManageMembers(org) ? (
        <>
          <Tabs value={tab} onChange={setTab} className="w-fit" tabs={[
            { value: 'jobs', label: 'Jobs', icon: Briefcase },
            { value: 'members', label: 'Members', icon: Users },
            { value: 'activity', label: 'Activity', icon: History },
          ]} />
          {tab === 'jobs' && <OrgJobsPanel org={org} />}
          {tab === 'members' && (
            <div className="space-y-4">
              <InviteForm org={org} />
              <PendingInvites org={org} />
              <MembersTable org={org} />
            </div>
          )}
          {tab === 'activity' && <ActivityLog org={org} />}
        </>
      ) : (
        <div className="space-y-4">
          <Alert type="info">You&apos;re a hiring manager in {org.name}. You can see the jobs HR has assigned to you.</Alert>
          <OrgJobsPanel org={org} />
        </div>
      )}
      {renaming && <RenameModal org={org} open onClose={() => setRenaming(false)} />}
    </div>
  )
}
