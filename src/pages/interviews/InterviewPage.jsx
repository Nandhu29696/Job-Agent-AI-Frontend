import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, CheckCircle2, Info, Send } from 'lucide-react'
import { interviewsApi } from '../../api/client'
import { cn, errorMessage, formatDate } from '../../lib/utils'
import { notifyError } from '../../lib/notify'
import { Alert, Button, PageLoader } from '../../components/ui'
import { InterviewStatusBadge } from './InterviewsPage'

function Notice({ interview, onStarted }) {
  const [accepted, setAccepted] = useState(false)
  const start = useMutation({
    mutationFn: () => interviewsApi.start(interview.id, interview.disclosure.version),
    onSuccess: onStarted,
  })
  return (
    <div className="card space-y-4">
      <h2 className="flex items-center gap-2 font-semibold"><Info size={17} /> Before you start</h2>
      <ul className="ml-5 list-disc space-y-2 text-sm text-slate-700 dark:text-slate-300">
        {interview.disclosure.points.map((p, i) => <li key={i}>{p}</li>)}
      </ul>
      {!interview.available && <Alert type="info">Interviews are temporarily unavailable. Please check back later.</Alert>}
      {start.error && (
        <Alert>{errorMessage(start.error)} You have not been marked as failed — please try again in a moment.</Alert>
      )}
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-0.5 rounded" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
        <span>I have read this notice and agree that my answers are processed as described.</span>
      </label>
      <div className="flex items-center gap-3">
        <Button disabled={!accepted || !interview.available} loading={start.isPending} onClick={() => start.mutate()}>
          Start interview <ArrowRight size={15} />
        </Button>
        {start.isPending && <span className="text-sm muted">Preparing your questions — this can take up to a minute…</span>}
      </div>
    </div>
  )
}

function Answering({ interview, onSubmitted }) {
  const qc = useQueryClient()
  const questions = interview.questions
  const [index, setIndex] = useState(() => Math.max(0, questions.findIndex((q) => !(interview.answers[q.id] || '').trim())))
  const [drafts, setDrafts] = useState(() => ({ ...interview.answers }))
  const saved = useRef({ ...interview.answers })
  const q = questions[index]

  const save = useMutation({
    mutationFn: ({ id, text }) => interviewsApi.answer(interview.id, id, text),
    onSuccess: (_d, { id, text }) => { saved.current[id] = text },
    onError: notifyError,
  })
  const persist = async () => {
    const text = drafts[q.id] || ''
    if (text !== (saved.current[q.id] || '')) await save.mutateAsync({ id: q.id, text })
  }
  const go = async (next) => {
    try { await persist() } catch { return }
    setIndex(next)
  }
  const finish = useMutation({
    mutationFn: async () => { await persist(); return interviewsApi.finish(interview.id) },
    onSuccess: (data) => {
      qc.setQueryData(['interview', interview.id], data)
      qc.invalidateQueries({ queryKey: ['interviews'] })
      qc.invalidateQueries({ queryKey: ['shares'] })
      onSubmitted?.()
    },
    onError: notifyError,
  })
  const unanswered = questions.filter((x) => !(drafts[x.id] || '').trim())
  const last = index === questions.length - 1

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5" aria-label="Questions">
        {questions.map((x, i) => (
          <button key={x.id} type="button" onClick={() => go(i)} aria-current={i === index}
            className={cn('h-8 w-8 rounded-full text-xs font-medium',
              i === index ? 'bg-brand-600 text-white'
                : (drafts[x.id] || '').trim() ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>
            {i + 1}
          </button>
        ))}
      </div>
      <div className="card space-y-3">
        <p className="text-xs font-medium uppercase tracking-wide muted">Question {index + 1} of {questions.length}</p>
        <p className="font-medium leading-relaxed">{q.text}</p>
        <textarea className="input min-h-[200px]" maxLength={interview.max_answer_chars} value={drafts[q.id] || ''}
          onChange={(e) => setDrafts((d) => ({ ...d, [q.id]: e.target.value }))} onBlur={() => persist().catch(() => {})}
          placeholder="Write your answer. Concrete examples help." aria-label={`Answer to question ${index + 1}`} />
        <div className="flex justify-between text-xs muted">
          <span>{save.isPending ? 'Saving…' : (drafts[q.id] || '') === (saved.current[q.id] || '') && drafts[q.id] ? 'Saved' : ''}</span>
          <span>{(drafts[q.id] || '').length}/{interview.max_answer_chars}</span>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="secondary" disabled={index === 0} onClick={() => go(index - 1)}><ArrowLeft size={15} /> Previous</Button>
          {!last && <Button onClick={() => go(index + 1)}>Next <ArrowRight size={15} /></Button>}
          {last && (
            <Button loading={finish.isPending} disabled={unanswered.length > 0}
              onClick={() => window.confirm('Submit your interview? You cannot change your answers afterwards.') && finish.mutate()}>
              <Send size={15} /> Submit interview
            </Button>
          )}
        </div>
        {last && unanswered.length > 0 && (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            Answer every question before submitting — still open: {unanswered.map((x) => questions.indexOf(x) + 1).join(', ')}.
          </p>
        )}
      </div>
    </div>
  )
}

function Submitted({ interview }) {
  return (
    <div className="space-y-4">
      <div className="card flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={20} />
        <div>
          <p className="font-medium">Interview submitted {formatDate(interview.completed_at, { dateStyle: 'medium', timeStyle: 'short' })}</p>
          <p className="text-sm muted">The hiring team at {interview.company} will review your answers and decide on next steps.</p>
        </div>
      </div>
      {interview.questions.map((q, i) => (
        <div key={q.id} className="card space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide muted">Question {i + 1}</p>
          <p className="font-medium">{q.text}</p>
          <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{interview.answers[q.id]}</p>
        </div>
      ))}
    </div>
  )
}

export default function InterviewPage() {
  const { id } = useParams()
  const interviewId = Number(id)
  const qc = useQueryClient()
  const { data, isLoading, error } = useQuery({
    queryKey: ['interview', interviewId], queryFn: () => interviewsApi.get(interviewId), retry: false,
  })
  const top = useRef(null)
  useEffect(() => { top.current?.scrollIntoView({ block: 'start' }) }, [data?.status])

  if (isLoading) return <PageLoader />
  if (error) {
    return (
      <div className="space-y-4">
        <Alert>{errorMessage(error, 'This interview is not available.')}</Alert>
        <Link to="/interviews" className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline"><ArrowLeft size={14} /> Interviews</Link>
      </div>
    )
  }
  const onChanged = (next) => {
    qc.setQueryData(['interview', interviewId], next)
    qc.invalidateQueries({ queryKey: ['interviews'] })
  }
  return (
    <div ref={top} className="mx-auto max-w-3xl space-y-5">
      <Link to="/interviews" className="inline-flex items-center gap-1 text-sm muted hover:text-brand-600"><ArrowLeft size={14} /> Interviews</Link>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="page-title">{data.job_title}</h1>
          <p className="muted">{data.company} · first-round written interview</p>
        </div>
        <InterviewStatusBadge status={data.status} />
      </div>
      {data.status === 'invited' && <Notice interview={data} onStarted={onChanged} />}
      {data.status === 'in_progress' && <Answering key={data.id} interview={data} />}
      {data.status === 'completed' && <Submitted interview={data} />}
    </div>
  )
}
