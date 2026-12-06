import { useCallback, useEffect, useMemo, useState } from 'react'
import api from '../../api/axios'
import AttendanceInsights from '../../components/AttendanceInsights'
import AttendanceDotGraph from '../../components/AttendanceDotGraph'
import AppealScreenshot from '../../components/AppealScreenshot'
import CollegeCommunications from '../../components/CollegeCommunications'
import StudentExamInfo from '../../components/StudentExamInfo'
import NotificationBell from '../../components/NotificationBell'
import AccountSecurity from '../../components/AccountSecurity'
import { useAuth } from '../../context/useAuth'

function getErrorMessage(error) {
  return error.response?.data?.error || 'Request failed. Please try again.'
}

function appealKey(subjectId, date) {
  return `${subjectId}:${date}`
}

export default function StudentAttendance() {
  const { user, logout } = useAuth()
  const [attendance, setAttendance] = useState(null)
  const [appeals, setAppeals] = useState([])
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [reason, setReason] = useState('')
  const [screenshot, setScreenshot] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')

  const loadData = useCallback(async () => {
    const [attendanceResponse, appealsResponse] = await Promise.all([
      api.get('/attendance/me'),
      api.get('/appeals/me'),
    ])
    setAttendance(attendanceResponse.data)
    setAppeals(appealsResponse.data)
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([api.get('/attendance/me'), api.get('/appeals/me')])
      .then(([attendanceResponse, appealsResponse]) => {
        if (active) {
          setAttendance(attendanceResponse.data)
          setAppeals(appealsResponse.data)
        }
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
  }, [])

  const appealsByAbsence = useMemo(
    () => new Map(appeals.map((appeal) => [appealKey(appeal.subject_id, appeal.absent_date), appeal])),
    [appeals],
  )

  const renderAppealAction = (record) => {
    const appeal = appealsByAbsence.get(appealKey(record.subject_id, record.attendance_date))
    const hasOpenAppeal = appeal && ['Pending', 'Approved'].includes(appeal.status)

    if (record.status === 'Absent' && !hasOpenAppeal) {
      return (
        <button
          type="button"
          onClick={() => { setSelectedRecord(record); setReason(''); setScreenshot(null); setErrorMessage('') }}
          className="font-medium text-indigo-600 hover:text-indigo-800"
        >
          {appeal?.status === 'Rejected' ? 'Appeal again' : 'Raise appeal'}
        </button>
      )
    }

    if (appeal) return <span className="text-sm text-slate-300">{appeal.status}</span>
    return <span className="text-slate-400">—</span>
  }

  const submitAppeal = async (event) => {
    event.preventDefault()
    if (!selectedRecord || !screenshot) {
      setErrorMessage('Choose a JPG or PNG screenshot as proof.')
      return
    }
    if (screenshot.size > 5 * 1024 * 1024) {
      setErrorMessage('Screenshot must be no larger than 5 MB.')
      return
    }

    const formData = new FormData()
    formData.append('attendance_record_id', String(selectedRecord.id))
    formData.append('reason', reason.trim())
    formData.append('screenshot', screenshot)

    setIsSubmitting(true)
    setErrorMessage('')
    setNotice('')
    try {
      await api.post('/appeals', formData)
      setNotice('Your absent appeal was submitted for review.')
      setSelectedRecord(null)
      setReason('')
      setScreenshot(null)
      setIsLoading(true)
      await loadData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSubmitting(false)
      setIsLoading(false)
    }
  }

  return (
    <main data-theme="dark" className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-indigo-600">Smart College</p>
            <h1 className="text-xl font-bold text-slate-900">My attendance</h1>
            <p className="max-w-full truncate text-xs text-slate-500 min-[480px]:hidden">{user?.email}</p>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <AccountSecurity />
            <button type="button" onClick={logout} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Sign out</button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-8">
        {errorMessage && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessage}</p>}
        {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}

        {isLoading ? (
          <p role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading attendance…</p>
        ) : attendance && (
          <>
            <section className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:col-span-2">
                <p className="text-sm text-slate-500">Student</p>
                <p className="mt-1 font-semibold text-slate-900">{attendance.student.name}</p>
                <p className="text-sm text-slate-600">{attendance.student.roll_number}</p>
              </div>
              <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm text-slate-500">Overall attendance</p>
                <AttendanceDotGraph
                  percentage={attendance.summary.attendance_percentage}
                  records={attendance.records}
                />
              </div>
              <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm text-slate-500">Present / total</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{attendance.summary.present} / {attendance.summary.total_classes}</p>
              </div>
            </section>

            <AttendanceInsights records={attendance.records}>
              {(filteredRecords) => (
                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <h2 className="font-semibold text-slate-900">Date-wise records</h2>
                  </div>
                  {filteredRecords.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">
                      {attendance.records.length === 0 ? 'No attendance records yet.' : 'No attendance records match these filters.'}
                    </p>
                  ) : (
                    <>
                      <div className="space-y-3 p-4 sm:hidden">
                        {filteredRecords.map((record) => (
                          <article key={record.id} className="rounded-lg border border-slate-700 bg-slate-900/70 p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-slate-400">{record.attendance_date}</p>
                                <p className="mt-2 break-words text-sm font-medium text-slate-100">
                                  {record.subject?.code} — {record.subject?.name}
                                </p>
                              </div>
                              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${record.status === 'Present' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
                                {record.status}
                              </span>
                            </div>
                            <div className="mt-3 border-t border-slate-700 pt-3">
                              {renderAppealAction(record)}
                            </div>
                          </article>
                        ))}
                      </div>
                      <div className="hidden overflow-x-auto dark-scrollbar sm:block">
                        <table className="w-full min-w-[560px] table-fixed text-left text-sm">
                          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400">
                            <tr><th className="w-32 px-4 py-3">Date</th><th className="px-4 py-3">Subject</th><th className="w-24 px-4 py-3">Status</th><th className="w-32 px-4 py-3">Appeal</th></tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredRecords.map((record) => (
                              <tr key={record.id}>
                                <td className="px-4 py-3 text-slate-300">{record.attendance_date}</td>
                                <td className="break-words px-4 py-3 text-slate-100">{record.subject?.code} — {record.subject?.name}</td>
                                <td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-medium ${record.status === 'Present' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{record.status}</span></td>
                                <td className="px-4 py-3">{renderAppealAction(record)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </section>
              )}
            </AttendanceInsights>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-semibold text-slate-900">Absent appeal history</h2>
              {appeals.length === 0 ? (
                <p className="text-sm text-slate-500">You have not submitted an appeal.</p>
              ) : (
                <div className="space-y-4">
                  {appeals.map((appeal) => (
                    <article key={appeal.id} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-slate-900">{appeal.subject?.code} — {appeal.absent_date}</p>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{appeal.status}</span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{appeal.reason}</p>
                      {appeal.review_remarks && <p className="mt-2 text-sm text-slate-600"><strong>Review:</strong> {appeal.review_remarks}</p>}
                      <div className="mt-3"><AppealScreenshot appealId={appeal.id} /></div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
      <div className="px-5 pb-8 sm:px-8">
        <StudentExamInfo />
      </div>
      <div className="px-5 pb-8 sm:px-8">
        <CollegeCommunications />
      </div>

      {selectedRecord && (
        <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="appeal-title">
          <form onSubmit={submitAppeal} className="w-full max-w-lg space-y-4 rounded-xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="appeal-title" className="text-lg font-semibold text-slate-900">Appeal absent record</h2>
                <p className="mt-1 text-sm text-slate-500">{selectedRecord.subject?.name} · {selectedRecord.attendance_date}</p>
              </div>
              <button type="button" onClick={() => setSelectedRecord(null)} className="text-sm font-medium text-slate-500 hover:text-slate-800">Close</button>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Reason
              <textarea required minLength={5} maxLength={5000} rows={4} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Screenshot proof (JPG/PNG, max 5 MB)
              <input required type="file" accept="image/jpeg,image/png" onChange={(event) => setScreenshot(event.target.files?.[0] || null)} className="mt-1 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:font-semibold file:text-indigo-700" />
            </label>
            {errorMessage && <p role="alert" className="text-sm text-red-700">{errorMessage}</p>}
            <button type="submit" disabled={isSubmitting} className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              {isSubmitting ? 'Submitting…' : 'Submit appeal'}
            </button>
          </form>
        </div>
      )}
    </main>
  )
}
