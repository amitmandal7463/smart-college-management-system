import { useCallback, useEffect, useState } from 'react'
import api from '../api/axios'
import AppealScreenshot from './AppealScreenshot'

function getErrorMessage(error) {
  return error.response?.data?.error || 'Request failed. Please try again.'
}

export default function AppealReview() {
  const [statusFilter, setStatusFilter] = useState('Pending')
  const [appeals, setAppeals] = useState([])
  const [remarks, setRemarks] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [reviewingId, setReviewingId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')

  const fetchAppeals = useCallback(async () => {
    const { data } = await api.get('/appeals', { params: { status: statusFilter } })
    return data
  }, [statusFilter])

  const loadAppeals = useCallback(async () => {
    setErrorMessage('')
    try {
      setAppeals(await fetchAppeals())
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }, [fetchAppeals])

  useEffect(() => {
    let active = true
    fetchAppeals()
      .then((data) => {
        if (active) setAppeals(data)
      })
      .catch((error) => {
        if (active) setErrorMessage(getErrorMessage(error))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [fetchAppeals])

  const changeFilter = (value) => {
    setStatusFilter(value)
    setIsLoading(true)
    setErrorMessage('')
    setNotice('')
  }

  const review = async (appeal, status) => {
    const reviewRemarks = (remarks[appeal.id] || '').trim()
    if (status === 'Rejected' && !reviewRemarks) {
      setErrorMessage('Add a reason before rejecting an appeal.')
      return
    }

    setReviewingId(appeal.id)
    setErrorMessage('')
    setNotice('')
    try {
      await api.patch(`/appeals/${appeal.id}/review`, {
        status,
        review_remarks: reviewRemarks,
      })
      setNotice(`Appeal #${appeal.id} ${status.toLowerCase()}.`)
      setIsLoading(true)
      await loadAppeals()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setReviewingId(null)
    }
  }

  return (
    <section className="space-y-5">
      {errorMessage && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessage}</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <label className="text-sm font-medium text-slate-700">
          Filter appeals
          <select value={statusFilter} onChange={(event) => changeFilter(event.target.value)} className="ml-3 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none">
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="all">All statuses</option>
          </select>
        </label>
        <button type="button" onClick={() => { setIsLoading(true); loadAppeals() }} disabled={isLoading} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          Refresh
        </button>
      </div>

      {isLoading ? (
        <p role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading appeals…</p>
      ) : appeals.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No appeals in this view.</p>
      ) : (
        <div className="space-y-4">
          {appeals.map((appeal) => (
            <article key={appeal.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {appeal.student?.name} · {appeal.student?.rollNumber}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {appeal.subject?.code} — {appeal.subject?.name} · {appeal.absent_date}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Subject teacher: {appeal.teacher?.name}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{appeal.status}</span>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm text-slate-700">{appeal.reason}</p>
              {appeal.review_remarks && (
                <p className="mt-3 text-sm text-slate-600"><strong>Review remarks:</strong> {appeal.review_remarks}</p>
              )}
              <div className="mt-3"><AppealScreenshot appealId={appeal.id} /></div>

              {appeal.status === 'Pending' && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <label className="block text-sm font-medium text-slate-700">
                    Review remarks (required for rejection)
                    <textarea
                      rows={2}
                      maxLength={5000}
                      value={remarks[appeal.id] || ''}
                      onChange={(event) => setRemarks((current) => ({ ...current, [appeal.id]: event.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
                    />
                  </label>
                  <div className="mt-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => review(appeal, 'Rejected')}
                      disabled={reviewingId === appeal.id}
                      className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => review(appeal, 'Approved')}
                      disabled={reviewingId === appeal.id}
                      className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {reviewingId === appeal.id ? 'Saving…' : 'Approve'}
                    </button>
                  </div>
                </div>
              )}
              {appeal.reviewer && (
                <p className="mt-3 text-xs text-slate-500">Reviewed by {appeal.reviewer.name}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
