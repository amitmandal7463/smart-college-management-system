import { useEffect, useState } from 'react'
import api from '../../api/axios'
import NotificationBell from '../../components/NotificationBell'
import AccountSecurity from '../../components/AccountSecurity'
import FacultyAcademics from '../../components/FacultyAcademics'
import CollegeCommunications from '../../components/CollegeCommunications'
import { useAuth } from '../../context/useAuth'

function localDate() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export default function FacultyAttendance() {
  const { logout } = useAuth()
  const [subjects, setSubjects] = useState([])
  const [subjectId, setSubjectId] = useState('')
  const [date, setDate] = useState(localDate)
  const [students, setStudents] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    api.get('/attendance/faculty/subjects')
      .then(({ data }) => {
        if (active) setSubjects(data)
      })
      .catch((error) => {
        if (active) setErrorMessage(error.response?.data?.error || 'Unable to load assigned subjects')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const loadRoster = async (event) => {
    event.preventDefault()
    if (!subjectId || !date) return

    setIsLoading(true)
    setErrorMessage('')
    setNotice('')
    try {
      const { data } = await api.get(`/attendance/subjects/${subjectId}/roster`, {
        params: { date },
      })
      setStudents(data.students)
    } catch (error) {
      setStudents([])
      setErrorMessage(error.response?.data?.error || 'Unable to load attendance roster')
    } finally {
      setIsLoading(false)
    }
  }

  const setStatus = (studentId, status) => {
    setStudents((current) =>
      current.map((student) => (
        student.id === studentId ? { ...student, status: status || null } : student
      )),
    )
  }

  const saveAttendance = async () => {
    if (students.some((student) => !['Present', 'Absent'].includes(student.status))) {
      setErrorMessage('Select Present or Absent for every student before saving.')
      return
    }

    setIsSaving(true)
    setErrorMessage('')
    setNotice('')
    try {
      const { data } = await api.put(`/attendance/subjects/${subjectId}/records`, {
        attendance_date: date,
        records: students.map((student) => ({
          student_id: student.id,
          status: student.status,
        })),
      })
      setNotice(`Attendance saved for ${data.saved} students.`)
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Unable to save attendance')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <div>
            <p className="text-sm font-semibold text-indigo-600">Smart College</p>
            <h1 className="text-xl font-bold text-slate-900">Faculty attendance</h1>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <AccountSecurity />
            <button type="button" onClick={logout} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-8">
        {errorMessage && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessage}</p>}
        {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}

        <form onSubmit={loadRoster} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-[1fr_200px_auto] sm:items-end">
          <label className="text-sm font-medium text-slate-700">
            Assigned subject
            <select required value={subjectId} onChange={(event) => { setSubjectId(event.target.value); setStudents([]) }} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100">
              <option value="">Select subject</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>{subject.code} — {subject.name}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Attendance date
            <input required type="date" value={date} onChange={(event) => { setDate(event.target.value); setStudents([]) }} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100" />
          </label>
          <button type="submit" disabled={!subjectId || isLoading} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
            Load students
          </button>
        </form>

        {isLoading ? (
          <p role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading…</p>
        ) : students.length > 0 ? (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="font-semibold text-slate-900">Student attendance</h2>
              <button type="button" onClick={saveAttendance} disabled={isSaving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                {isSaving ? 'Saving…' : 'Save attendance'}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="px-5 py-3">Roll number</th><th className="px-5 py-3">Student</th><th className="px-5 py-3">Section</th><th className="px-5 py-3">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((student) => (
                    <tr key={student.id}>
                      <td className="px-5 py-3 font-medium text-slate-900">{student.roll_number}</td>
                      <td className="px-5 py-3 text-slate-700">{student.name}</td>
                      <td className="px-5 py-3 text-slate-600">{student.section || '—'}</td>
                      <td className="px-5 py-3">
                        <select aria-label={`Attendance status for ${student.name}`} value={student.status || ''} onChange={(event) => setStatus(student.id, event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none">
                          <option value="">Choose status</option>
                          <option value="Present">Present</option>
                          <option value="Absent">Absent</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Choose a subject and date to load the class roster.
          </p>
        )}
      </div>
      <div className="px-5 pb-8 sm:px-8">
        <FacultyAcademics />
      </div>
      <div className="px-5 pb-8 sm:px-8">
        <CollegeCommunications />
      </div>
    </main>
  )
}
