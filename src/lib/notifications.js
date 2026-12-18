/**
 * Success notifications for every write request (POST / PATCH / PUT / DELETE),
 * shown by the API client's response interceptor. One place to edit the wording.
 *
 * Each rule: [method, url regex, (data, body, match) => string | {message, action} | null]
 * Return null to stay silent (e.g. the result is already shown on screen).
 */

const STATUS_LABEL = {
  saved: 'Saved', applied: 'Applied', interviewing: 'Interviewing', offered: 'Offered', rejected: 'Rejected',
}

const parse = (body) => {
  if (!body || typeof body !== 'string') return body || {}
  try {
    return JSON.parse(body)
  } catch {
    return {}
  }
}

const RULES = [
  // ── Auth ─────────────────────────────────────────────────────────────────
  ['post', /^\/auth\/login$/, (d) => `Welcome back${d?.user?.full_name ? `, ${d.user.full_name.split(' ')[0]}` : ''}!`],
  ['post', /^\/auth\/register$/, () => 'Account created — check your email for the verification code'],
  ['post', /^\/auth\/verify-email$/, () => 'Email verified — welcome aboard!'],
  ['post', /^\/auth\/resend-otp/, () => 'A new code is on its way'],
  ['post', /^\/auth\/refresh$/, () => null],
  ['post', /^\/auth\/logout$/, () => 'Signed out'],
  ['post', /^\/auth\/logout-all$/, () => 'Signed out from all devices'],
  ['post', /^\/auth\/forgot-password$/, () => 'If an account exists, a reset code has been sent'],
  ['post', /^\/auth\/reset-password$/, () => 'Password updated — please sign in'],
  ['post', /^\/auth\/change-password$/, (_d, b) =>
    b.current_password ? 'Password changed — other devices were signed out' : 'Password set — you can now sign in with email too'],

  // ── Profile ──────────────────────────────────────────────────────────────
  ['patch', /^\/users\/me$/, () => 'Profile updated'],
  ['patch', /^\/employees\/me$/, () => 'Career profile saved'],

  // ── Resumes ──────────────────────────────────────────────────────────────
  ['post', /^\/resumes\/$/, () => 'Resume created'],
  ['post', /^\/resumes\/import$/, () => 'Resume imported — review the details AI extracted'],
  ['patch', /^\/resumes\/\d+$/, (_d, b) => (b.is_primary ? 'Set as your primary resume' : 'Resume saved')],
  ['delete', /^\/resumes\/\d+$/, () => 'Resume deleted'],
  ['post', /^\/resumes\/\d+\/duplicate$/, () => 'Resume duplicated'],
  ['post', /^\/resumes\/\d+\/ats$/, (d) => `ATS scan complete — score ${d?.score}/100`],
  ['post', /^\/resumes\/\d+\/adapt-country$/, (d) => `${d?.rules?.name || 'Country'} format preview ready`],
  ['post', /^\/resumes\/\d+\/download$/, () => 'Preparing your PDF…'],

  // ── Resume AI ────────────────────────────────────────────────────────────
  ['post', /^\/resume-ai\/enhance-summary$/, () => 'AI summary suggestions ready'],
  ['post', /^\/resume-ai\/enhance-bullets$/, () => 'AI bullet suggestions ready'],
  ['post', /^\/resume-ai\/suggest-skills$/, () => 'Suggested skills added'],
  ['post', /^\/resume-ai\/tailor$/, (d) => `Tailored preview ready — ATS ${d?.ats_before} → ${d?.ats_after}`],
  ['post', /^\/resume-ai\/ats-check/, (d) => `ATS scan complete — score ${d?.score}/100`],
  ['post', /^\/resume-ai\/cover-letter$/, () => 'Cover letter generated'],

  // ── Agent ────────────────────────────────────────────────────────────────
  ['post', /^\/agent\/chat$/, (d) => {
    const acted = d?.steps?.find((s) => ['save_job', 'update_application_status'].includes(s.tool))
    return acted ? `AI agent: ${acted.summary}` : null // plain replies are already visible in the chat
  }],
  ['post', /^\/agent\/cover-letter\/\d+$/, () => 'Cover letter generated'],
  ['post', /^\/agent\/match-score\/\d+$/, (d) => `Match score: ${Math.round(d?.score ?? 0)}%`],

  // ── Jobs & applications ──────────────────────────────────────────────────
  ['post', /^\/jobs\/$/, () => 'Job posted'],
  ['patch', /^\/jobs\/\d+$/, () => 'Job updated'],
  ['delete', /^\/jobs\/\d+$/, () => 'Job deleted'],
  ['post', /^\/applications\/$/, () => ({ message: 'Saved to your applications', action: { to: '/applications', label: 'View' } })],
  ['patch', /^\/applications\/\d+$/, (d, b) =>
    b.status ? `Moved to ${STATUS_LABEL[b.status] || b.status}` : b.notes !== undefined ? 'Notes saved' : 'Application updated'],
  ['delete', /^\/applications\/\d+$/, () => 'Application removed'],

  // ── Payments ─────────────────────────────────────────────────────────────
  ['post', /^\/payments\/orders$/, () => null], // checkout window opens
  ['post', /^\/payments\/verify$/, (d) => (d?.item_type === 'pro_plan' ? 'Payment successful — welcome to Pro! 🎉' : 'Payment successful — template unlocked! 🎉')],

  // ── Organizations ────────────────────────────────────────────────────────
  ['post', /^\/orgs\/$/, (d) => `${d?.name || 'Organization'} created`],
  ['patch', /^\/orgs\/\d+$/, () => 'Organization renamed'],
  ['patch', /^\/orgs\/\d+\/members\/\d+$/, (_d, b) =>
    b.is_active === false ? 'Member removed' : b.is_active === true ? 'Member restored' : 'Role updated'],
  ['post', /^\/orgs\/\d+\/invites$/, (d) =>
    d?.email_sent ? `Invitation sent to ${d.invite.email}` : `Invitation created for ${d?.invite?.email}, but the email could not be sent`],
  ['delete', /^\/orgs\/\d+\/invites\/\d+$/, () => 'Invitation revoked'],
  ['post', /^\/orgs\/invites\/preview$/, () => null],
  ['post', /^\/orgs\/invites\/accept$/, (d) => `You joined ${d?.name || 'the organization'}`],
  ['post', /^\/orgs\/\d+\/jobs$/, () => 'Draft job created'],
  ['patch', /^\/orgs\/\d+\/jobs\/\d+$/, () => 'Job saved'],
  ['post', /^\/orgs\/\d+\/jobs\/\d+\/publish$/, () => 'Job published — candidates can now find it'],
  ['post', /^\/orgs\/\d+\/jobs\/\d+\/close$/, () => 'Job closed — it no longer appears on the job board'],
  ['post', /^\/orgs\/\d+\/jobs\/\d+\/assignments$/, () => 'Hiring manager assigned'],
  ['delete', /^\/orgs\/\d+\/jobs\/\d+\/assignments\/\d+$/, () => 'Hiring manager removed from the job'],
  ['post', /^\/orgs\/\d+\/jobs\/\d+\/assessments\/refresh$/, (d) =>
    (d?.updated ? `Updated ${d.updated} ${d.updated === 1 ? 'result' : 'results'} to the current requirements` : 'All results are already up to date')],
  ['post', /^\/orgs\/\d+\/jobs\/\d+\/candidates\/\d+\/shortlist$/, () => 'Candidate shortlisted'],
  ['delete', /^\/orgs\/\d+\/jobs\/\d+\/candidates\/\d+\/shortlist$/, () => 'Candidate moved back to review'],
  ['post', /^\/orgs\/\d+\/jobs\/\d+\/candidates\/\d+\/interview$/, () => 'Interview invitation sent'],
  ['delete', /^\/orgs\/\d+\/jobs\/\d+\/candidates\/\d+\/interview$/, () => 'Interview invitation cancelled'],
  ['post', /^\/orgs\/\d+\/jobs\/\d+\/candidates\/\d+\/interview\/evaluation\/retry$/, (d) =>
    (d?.evaluation?.status === 'ok' ? 'AI feedback is ready' : 'AI feedback is still unavailable — you can review the answers yourself or try again later')],
  ['post', /^\/orgs\/\d+\/jobs\/\d+\/candidates\/\d+\/interview\/review$/, () => 'Interview marked as reviewed'],

  // ── Profile sharing ──────────────────────────────────────────────────────
  ['post', /^\/sharing\/preview$/, () => null],
  ['post', /^\/sharing\/$/, (d) => ({ message: `Profile shared with ${d?.company || 'the employer'}`, action: { to: '/shares', label: 'Manage' } })],
  ['post', /^\/sharing\/\d+\/withdraw$/, (d) => `You stopped sharing with ${d?.company || 'the employer'} — they can no longer see your profile`],

  // ── Interviews (candidate) ───────────────────────────────────────────────
  ['post', /^\/interviews\/\d+\/start$/, () => null],
  ['put', /^\/interviews\/\d+\/answers\/[\w-]+$/, () => null], // autosave stays quiet
  ['post', /^\/interviews\/\d+\/finish$/, () => 'Interview submitted — thank you! The hiring team will be in touch.'],

  // ── Admin ────────────────────────────────────────────────────────────────
  ['patch', /^\/admin\/organizations\/\d+$/, (d) => (d?.is_active ? 'Organization reactivated' : 'Organization deactivated')],
  ['patch', /^\/admin\/users\/\d+$/, () => 'User updated'],
  ['delete', /^\/admin\/users\/\d+$/, () => 'User deleted'],
  ['post', /^\/admin\/users\/\d+\/force-logout$/, () => 'User signed out from all devices'],
  ['post', /^\/admin\/users\/\d+\/grant-template$/, () => 'Template granted'],
  ['patch', /^\/admin\/templates\/\d+$/, () => 'Template saved'],
  ['put', /^\/admin\/settings$/, () => 'Settings saved'],
]

const FALLBACK = { post: 'Done', patch: 'Changes saved', put: 'Changes saved', delete: 'Deleted' }

export function successNotification(config, data) {
  const method = (config.method || 'get').toLowerCase()
  if (method === 'get' || config.silent) return null
  const url = (config.url || '').split('?')[0]
  const body = config.data instanceof FormData ? {} : parse(config.data)
  for (const [m, re, fn] of RULES) {
    if (m === method && re.test(url)) {
      const out = fn(data, body)
      if (!out) return null
      return typeof out === 'string' ? { message: out } : out
    }
  }
  return FALLBACK[method] ? { message: FALLBACK[method] } : null
}
