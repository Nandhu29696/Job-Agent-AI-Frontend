import { cn } from '../../lib/utils'

export const ROLE_LABEL = { owner: 'Owner', hr: 'HR', manager: 'Hiring manager' }

const ROLE_STYLE = {
  owner: 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300',
  hr: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  manager: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
}

export function RoleBadge({ role }) {
  return <span className={cn('badge', ROLE_STYLE[role])}>{ROLE_LABEL[role] || role}</span>
}

/** Owners and HR manage members; managers only work on assigned jobs. */
export const canManageMembers = (org) => ['owner', 'hr'].includes(org?.role)
