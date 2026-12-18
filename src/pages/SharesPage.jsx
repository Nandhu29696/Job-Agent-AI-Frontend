import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, Share2, ShieldOff } from 'lucide-react'
import { sharingApi } from '../api/client'
import { cn, formatDate } from '../lib/utils'
import { notifyError } from '../lib/notify'
import { Button, EmptyState, Modal, PageLoader } from '../components/ui'
import ProfileSnapshot from '../components/ProfileSnapshot'

// What candidates see; employers' internal pipeline stages stay vague on purpose
const SHARE_STATUS = {
  shared: ['Shared', 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'],
  shortlisted: ['Under review', 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'],
  interview_invited: ['Interview invitation', 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'],
  interview_in_progress: ['Interview in progress', 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'],
  interview_completed: ['Interview completed', 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'],
  decision_pending: ['Under review', 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'],
  withdrawn: ['Not shared', 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'],
}

function ShareStatus({ status }) {
  const [label, cls] = SHARE_STATUS[status] || [status, SHARE_STATUS.withdrawn[1]]
  return <span className={cn('badge', cls)}>{label}</span>
}

function ShareDetail({ id, onClose }) {
  const { data, isLoading } = useQuery({ queryKey: ['share', id], queryFn: () => sharingApi.get(id) })
  return (
    <Modal open onClose={onClose} title={data ? `Shared with ${data.company}` : 'Shared profile'} size="xl">
      {isLoading ? <PageLoader /> : data.snapshot ? (
        <div className="space-y-3">
          <p className="text-sm muted">This is exactly what the hiring team for <b>{data.job_title}</b> can see.</p>
          <div className="rounded-xl border p-4 divider"><ProfileSnapshot snapshot={data.snapshot} /></div>
        </div>
      ) : <p className="text-sm muted">You are no longer sharing a profile for this job.</p>}
    </Modal>
  )
}

export default function SharesPage() {
  const qc = useQueryClient()
  const [viewing, setViewing] = useState(null)
  const { data: shares = [], isLoading } = useQuery({ queryKey: ['shares'], queryFn: () => sharingApi.mine() })
  const withdraw = useMutation({
    mutationFn: (id) => sharingApi.withdraw(id),
    onSuccess: (_d, id) => {
      qc.invalidateQueries({ queryKey: ['shares'] })
      qc.removeQueries({ queryKey: ['share', id] })
    },
    onError: notifyError,
  })

  if (isLoading) return <PageLoader />
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Shared profiles</h1>
        <p className="muted">Employers you have shared your resume with. Stop sharing at any time — they lose access immediately.</p>
      </div>

      {shares.length === 0 ? (
        <EmptyState icon={Share2} title="You have not shared your profile yet"
          description="Open a job posted by a hiring team on JobAgent and choose “Share my profile”."
          action={<Link to="/jobs" className="btn-primary">Find jobs</Link>} />
      ) : (
        <div className="card divide-y p-0 divider">
          {shares.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <Link to={`/jobs/${s.job_id}`} className="font-medium hover:text-brand-600">{s.job_title}</Link>
                <p className="text-sm muted">
                  {s.company}
                  {s.active && s.resume_title && <> · {s.resume_title}</>}
                  {s.active && s.shared_at && <> · shared {formatDate(s.shared_at)}</>}
                  {!s.active && <> · stopped {formatDate(s.status_changed_at)}</>}
                  {s.job_status === 'closed' && <> · job closed</>}
                </p>
              </div>
              <ShareStatus status={s.status} />
              {['interview_invited', 'interview_in_progress'].includes(s.status) && (
                <Link to="/interviews" className="btn-primary px-3 py-1.5 text-sm">Go to interview</Link>
              )}
              {s.active && (
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setViewing(s.id)}><Eye size={14} /> View</Button>
                  <Button size="sm" variant="secondary" loading={withdraw.isPending && withdraw.variables === s.id}
                    onClick={() => window.confirm(`Stop sharing your profile with ${s.company}? They will no longer be able to see it.`) && withdraw.mutate(s.id)}>
                    <ShieldOff size={14} /> Stop sharing
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {viewing && <ShareDetail id={viewing} onClose={() => setViewing(null)} />}
    </div>
  )
}
