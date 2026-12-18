import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { adminApi } from '../../api/client'
import { formatDate } from '../../lib/utils'
import { notifyError } from '../../lib/notify'
import { Alert, Button, PageLoader } from '../../components/ui'

const PAGE_SIZE = 25

export default function AdminOrganizations() {
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    const t = setTimeout(() => { setSearch(q); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [q])

  const { data, isLoading } = useQuery({
    queryKey: ['admin-orgs', search, page],
    queryFn: () => adminApi.organizations({ q: search || undefined, page, page_size: PAGE_SIZE }),
    placeholderData: (p) => p,
  })
  const toggle = useMutation({
    mutationFn: (o) => adminApi.updateOrganization(o.id, { is_active: !o.is_active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-orgs'] }),
    onError: notifyError,
  })
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Organizations</h1>
        <p className="mt-1 muted">{data?.total ?? '…'} recruiting workspaces</p>
      </div>
      <Alert type="info">
        You can deactivate a workspace here, but platform admin roles give no access to an organization&apos;s jobs, members or candidates.
      </Alert>
      <div className="card p-4">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {isLoading ? <PageLoader /> : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide muted dark:bg-slate-800/50">
                <tr><th className="px-4 py-3 font-medium">Organization</th><th className="px-4 py-3 font-medium">Members</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Created</th><th className="px-4 py-3" /></tr>
              </thead>
              <tbody>
                {data.items.map((o) => (
                  <tr key={o.id} className="border-t divider">
                    <td className="px-4 py-3"><p className="font-medium">{o.name}</p><p className="text-xs muted">{o.slug}</p></td>
                    <td className="px-4 py-3">{o.member_count}</td>
                    <td className="px-4 py-3">
                      {o.is_active ? <span className="badge bg-emerald-100 text-emerald-700">Active</span>
                        : <span className="badge bg-red-100 text-red-700">Deactivated</span>}
                    </td>
                    <td className="px-4 py-3 muted">{formatDate(o.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant={o.is_active ? 'danger' : 'secondary'}
                        loading={toggle.isPending && toggle.variables?.id === o.id}
                        onClick={() => (!o.is_active || window.confirm(`Deactivate ${o.name}? All its members lose access until you reactivate it.`)) && toggle.mutate(o)}>
                        {o.is_active ? 'Deactivate' : 'Reactivate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t px-4 py-3 text-sm divider">
            <span className="muted">Page {page} of {pages}</span>
            <div className="flex gap-1">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft size={14} /></Button>
              <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight size={14} /></Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
