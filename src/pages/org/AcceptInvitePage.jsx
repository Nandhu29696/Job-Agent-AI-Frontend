import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2 } from 'lucide-react'
import { orgsApi } from '../../api/client'
import { errorMessage } from '../../lib/utils'
import { notifyError } from '../../lib/notify'
import { useAuthStore } from '../../store/authStore'
import { Alert, Button, PageLoader } from '../../components/ui'
import { ROLE_LABEL } from './orgShared'

export default function AcceptInvitePage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const navigate = useNavigate()
  const qc = useQueryClient()
  const me = useAuthStore((s) => s.user)

  const preview = useQuery({
    queryKey: ['invite-preview', token],
    queryFn: () => orgsApi.previewInvite(token),
    enabled: token.length >= 20,
    retry: false,
  })
  const accept = useMutation({
    mutationFn: () => orgsApi.acceptInvite(token),
    onSuccess: (org) => {
      qc.invalidateQueries({ queryKey: ['orgs'] })
      navigate(`/org/${org.id}`, { replace: true })
    },
    onError: notifyError,
  })

  if (token.length < 20) return <Alert>This invitation link is incomplete. Open the link from your email again.</Alert>
  if (preview.isLoading) return <PageLoader />
  if (preview.error) return <Alert>{errorMessage(preview.error, 'This invitation is invalid or has expired')}</Alert>

  const invite = preview.data
  return (
    <div className="mx-auto max-w-md">
      <div className="card space-y-5 p-6 text-center">
        <div className="mx-auto w-fit rounded-full bg-brand-50 p-3 text-brand-600 dark:bg-brand-900/30"><Building2 size={24} /></div>
        <div>
          <h1 className="text-xl font-bold">Join {invite.organization_name}</h1>
          <p className="mt-1 muted">You&apos;ve been invited as <b>{ROLE_LABEL[invite.role] || invite.role}</b>.</p>
        </div>
        {invite.email_matches ? (
          <Button className="w-full" loading={accept.isPending} onClick={() => accept.mutate()}>Accept invitation</Button>
        ) : (
          <Alert>
            This invitation was sent to <b>{invite.email}</b>, but you&apos;re signed in as <b>{me?.email}</b>.
            Sign out and sign in with {invite.email} to accept it.
          </Alert>
        )}
      </div>
    </div>
  )
}
