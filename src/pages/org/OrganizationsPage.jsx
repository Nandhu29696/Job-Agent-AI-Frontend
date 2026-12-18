import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, ChevronRight, Plus } from 'lucide-react'
import { orgsApi } from '../../api/client'
import { notifyError } from '../../lib/notify'
import { Button, EmptyState, Field, Modal, PageLoader } from '../../components/ui'
import { RoleBadge } from './orgShared'

function CreateOrgModal({ open, onClose }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const create = useMutation({
    mutationFn: () => orgsApi.create({ name: name.trim() }),
    onSuccess: (org) => {
      qc.invalidateQueries({ queryKey: ['orgs'] })
      setName('')
      onClose()
      navigate(`/org/${org.id}`)
    },
    onError: notifyError,
  })
  return (
    <Modal open={open} onClose={onClose} title="Create a company workspace"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button loading={create.isPending} disabled={name.trim().length < 2} onClick={() => create.mutate()}>Create</Button>
      </>}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim().length >= 2) create.mutate() }} className="space-y-4">
        <Field label="Company name" hint="You become the workspace owner and can invite HR and hiring managers.">
          <input className="input" autoFocus maxLength={150} value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Corp" />
        </Field>
      </form>
    </Modal>
  )
}

export default function OrganizationsPage() {
  const [creating, setCreating] = useState(false)
  const { data: orgs = [], isLoading } = useQuery({ queryKey: ['orgs'], queryFn: orgsApi.list })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Organizations</h1>
          <p className="mt-1 muted">Company workspaces where you recruit with your team.</p>
        </div>
        <Button onClick={() => setCreating(true)}><Plus size={16} /> New organization</Button>
      </div>

      {isLoading ? <PageLoader /> : orgs.length === 0 ? (
        <EmptyState icon={Building2} title="You're not part of any organization yet"
          description="Create a workspace for your company, or accept an invitation from a colleague."
          action={<Button onClick={() => setCreating(true)}><Plus size={16} /> Create organization</Button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {orgs.map((o) => (
            <Link key={o.id} to={`/org/${o.id}`} className="card flex items-center gap-3 p-4 transition hover:border-brand-300">
              <div className="rounded-lg bg-brand-50 p-2.5 text-brand-600 dark:bg-brand-900/30"><Building2 size={20} /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{o.name}</p>
                <div className="mt-1 flex items-center gap-2">
                  <RoleBadge role={o.role} />
                  {!o.is_active && <span className="badge bg-red-100 text-red-700">Deactivated</span>}
                </div>
              </div>
              <ChevronRight size={18} className="text-slate-400" />
            </Link>
          ))}
        </div>
      )}
      <CreateOrgModal open={creating} onClose={() => setCreating(false)} />
    </div>
  )
}
