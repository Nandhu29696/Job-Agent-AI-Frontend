import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, MessagesSquare } from 'lucide-react'
import { interviewsApi } from '../../api/client'
import { cn, formatDate } from '../../lib/utils'
import { EmptyState, PageLoader } from '../../components/ui'

export const INTERVIEW_STATUS = {
  invited: ['Not started', 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'],
  in_progress: ['In progress', 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'],
  completed: ['Submitted', 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'],
}

export function InterviewStatusBadge({ status }) {
  const [label, cls] = INTERVIEW_STATUS[status] || [status, 'bg-slate-100 text-slate-600']
  return <span className={cn('badge', cls)}>{label}</span>
}

export default function InterviewsPage() {
  const { data = [], isLoading } = useQuery({ queryKey: ['interviews'], queryFn: () => interviewsApi.list() })
  if (isLoading) return <PageLoader />
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Interviews</h1>
        <p className="muted">Written first-round interviews that hiring teams have invited you to.</p>
      </div>
      {data.length === 0 ? (
        <EmptyState icon={MessagesSquare} title="No interview invitations"
          description="When a hiring team you shared your profile with invites you to an interview, it appears here." />
      ) : (
        <div className="card divide-y p-0 divider">
          {data.map((i) => (
            <Link key={i.id} to={`/interviews/${i.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{i.job_title}</p>
                <p className="text-sm muted">
                  {i.company} · invited {formatDate(i.invited_at)}
                  {i.status === 'in_progress' && <> · {i.answered_count} of {i.question_count} answered</>}
                  {i.status === 'completed' && <> · submitted {formatDate(i.completed_at)}</>}
                </p>
              </div>
              <InterviewStatusBadge status={i.status} />
              <ChevronRight size={16} className="muted" />
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
