import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { EyeOff, ShieldCheck } from 'lucide-react'
import { resumesApi, sharingApi } from '../api/client'
import { errorMessage } from '../lib/utils'
import { notifyError } from '../lib/notify'
import { Alert, Button, Modal, PageLoader } from './ui'
import ProfileSnapshot from './ProfileSnapshot'

/**
 * Consent step for sharing a resume with one employer job: pick a resume, see
 * exactly what the employer will see (and what is left out), then confirm.
 */
export default function ShareProfileModal({ job, open, onClose }) {
  const qc = useQueryClient()
  const [resumeId, setResumeId] = useState(null)
  const [agreed, setAgreed] = useState(false)

  const { data: resumes = [], isLoading: loadingResumes } = useQuery({
    queryKey: ['resumes'], queryFn: () => resumesApi.list(), enabled: open,
  })
  useEffect(() => {
    if (open && resumeId == null && resumes.length) setResumeId((resumes.find((r) => r.is_primary) || resumes[0]).id)
  }, [open, resumes, resumeId])
  useEffect(() => { setAgreed(false) }, [resumeId])

  const body = { job_id: job.id, resume_id: resumeId }
  const preview = useQuery({
    queryKey: ['share-preview', job.id, resumeId],
    queryFn: () => sharingApi.preview(body),
    enabled: open && resumeId != null,
    retry: false,
    staleTime: 0,
  })
  const share = useMutation({
    mutationFn: () => sharingApi.share(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['shares'] })
      qc.invalidateQueries({ queryKey: ['applications'] })
      onClose()
    },
    onError: notifyError,
  })

  const p = preview.data
  const footer = (
    <>
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button disabled={!p?.shareable || !agreed} loading={share.isPending} onClick={() => share.mutate()}>
        <ShieldCheck size={15} /> {p?.already_shared ? 'Replace shared profile' : 'Share my profile'}
      </Button>
    </>
  )

  return (
    <Modal open={open} onClose={onClose} title={`Share your profile with ${job.company}`} size="xl" footer={footer}>
      {loadingResumes ? <PageLoader /> : resumes.length === 0 ? (
        <Alert type="info">You need a resume first. <Link to="/resumes" className="font-medium underline">Create one</Link>, then come back to share it.</Alert>
      ) : (
        <div className="space-y-4">
          <p className="text-sm muted">
            The hiring team for <b>{job.title}</b> will see a copy of the resume below. Later edits to your resume are not
            sent automatically. You can stop sharing at any time from <b>Shared profiles</b>, and they lose access immediately.
          </p>
          {resumes.length > 1 && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Resume to share</span>
              <select className="input" value={resumeId ?? ''} onChange={(e) => setResumeId(Number(e.target.value))}>
                {resumes.map((r) => <option key={r.id} value={r.id}>{r.title}{r.is_primary ? ' (primary)' : ''}</option>)}
              </select>
            </label>
          )}

          {preview.isLoading && <PageLoader label="Preparing preview…" />}
          {preview.error && <Alert>{errorMessage(preview.error)}</Alert>}
          {p && (
            <>
              {p.already_shared && <Alert type="info">You already share a profile for this job. Confirming replaces it with this one.</Alert>}
              {!p.shareable && <Alert>This resume is too empty to share. Add your experience, skills or a summary first.</Alert>}
              {p.excluded.length > 0 && (
                <div className="rounded-xl border p-3 text-sm divider">
                  <p className="mb-1 flex items-center gap-1.5 font-medium"><EyeOff size={14} /> Not shared</p>
                  <p className="muted">{p.excluded.join(', ')}</p>
                </div>
              )}
              <div className="rounded-xl border p-4 divider">
                <p className="mb-3 text-xs font-medium uppercase tracking-wide muted">What the employer will see</p>
                <ProfileSnapshot snapshot={p.snapshot} />
              </div>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5 rounded" checked={agreed} disabled={!p.shareable} onChange={(e) => setAgreed(e.target.checked)} />
                <span>I agree to share this profile with {job.company}&apos;s hiring team for this job only. The job will also be added to my Applications.</span>
              </label>
            </>
          )}
        </div>
      )}
    </Modal>
  )
}
