import { useEffect, useState } from 'react'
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
  return error.response?.data?.error || error.message || 'Unable to load linked student records'
}

export default function ParentAttendance() {
  const { logout } = useAuth()
  const [child, setChild] = useState(null)
  const [attendance, setAttendance] = useState(null)
  const [appeals, setAppeals] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    api.get('/auth/me')
      .then(async ({ data }) => {
        if (!data.linked_student) throw new Error('No linked student is assigned to this parent account.')
        const student = data.linked_student
        const [attendanceResponse, appealsResponse] = await Promise.all([
          api.get(`/attendance/students/${student.id}`),
          api.get(`/appeals/students/${student.id}`),
        ])
        if (active) {
          setChild(student)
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

  return (
    <main data-theme="dark" className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <div>
            <p className="text-sm font-semibold text-indigo-600">Smart College</p>
            <h1 className="text-xl font-bold text-slate-900">Child attendance</h1>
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
        {isLoading ? (
          <p role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading child attendance…</p>
        ) : attendance && child && (
          <>
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">Linked student</p>
              <h2 className="mt-1 text-lg font-semibold text-slate-900">{child.name}</h2>
              <p className="text-sm text-slate-600">{child.roll_number}</p>
              <div className="mt-3 max-w-sm">
                <p className="text-sm text-slate-500">Total attendance</p>
                <AttendanceDotGraph
                  percentage={attendance.summary.attendance_percentage}
                  records={attendance.records}
                />
              </div>
            </section>
            <AttendanceInsights records={attendance.records}>
              {(filteredRecords) => (
                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold text-slate-900">Attendance history</h2></div>
                  {filteredRecords.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">
                      {attendance.records.length === 0 ? 'No attendance records available.' : 'No attendance records match these filters.'}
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
                          </article>
                        ))}
                      </div>
                      <div className="hidden overflow-x-auto dark-scrollbar sm:block">
                        <table className="w-full min-w-[520px] text-left text-sm">
                          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-400"><tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Subject</th><th className="px-5 py-3">Status</th></tr></thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredRecords.map((record) => (
                              <tr key={record.id}>
                                <td className="px-5 py-3 text-slate-300">{record.attendance_date}</td>
                                <td className="break-words px-5 py-3 text-slate-100">{record.subject?.code} — {record.subject?.name}</td>
                                <td className="px-5 py-3 text-slate-200">{record.status}</td>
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
              <h2 className="mb-4 font-semibold text-slate-900">Absent appeals</h2>
              {appeals.length === 0 ? <p className="text-sm text-slate-500">No absent appeals submitted.</p> : (
                <div className="space-y-4">
                  {appeals.map((appeal) => (
                    <article key={appeal.id} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex flex-wrap justify-between gap-2"><p className="font-medium text-slate-900">{appeal.subject?.code} · {appeal.absent_date}</p><span className="text-sm font-semibold text-slate-700">{appeal.status}</span></div>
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
    </main>
  )
}
