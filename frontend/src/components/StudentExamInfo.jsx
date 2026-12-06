import { useEffect, useState } from 'react'
import api from '../api/axios'
import downloadBlob from '../utils/downloadBlob'
import { useAuth } from '../context/useAuth'

function getErrorMessage(error) {
  return error.response?.data?.error || error.message || 'Unable to load exam information.'
}

export default function StudentExamInfo() {
  const { user } = useAuth()
  const [student, setStudent] = useState(null)
  const [marks, setMarks] = useState([])
  const [sheets, setSheets] = useState([])
  const [seatings, setSeatings] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        let studentId = user.id
        let studentInfo = user
        if (user.role === 'parent') {
          const { data } = await api.get('/auth/me')
          studentInfo = data.linked_student
          if (!studentInfo) throw new Error('No linked student is assigned to this parent account.')
          studentId = studentInfo.id
        }
        const [markResponse, sheetResponse, seatingResponse] = user.role === 'parent'
          ? await Promise.all([
              api.get(`/midterm-marks/students/${studentId}`),
              api.get(`/exam-sheets/students/${studentId}`),
              api.get(`/exam-seatings/students/${studentId}`),
            ])
          : await Promise.all([
              api.get('/midterm-marks/me'),
              api.get('/exam-sheets'),
              api.get('/exam-seatings/me'),
            ])
        if (active) {
          setStudent(studentInfo)
          setMarks(markResponse.data)
          setSheets(sheetResponse.data)
          setSeatings(seatingResponse.data)
        }
      } catch (error) {
        if (active) setErrorMessage(getErrorMessage(error))
      } finally {
        if (active) setIsLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [user])

  const downloadSheet = async (sheet) => {
    try {
      const { data } = await api.get(sheet.attachment_url, { responseType: 'blob' })
      downloadBlob(data, `exam-sheet-${sheet.id}`)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{user.role === 'parent' ? 'Child exam information' : 'My exam information'}</h2>
        {student && <p className="mt-1 text-sm text-slate-600">{student.name}{student.roll_number ? ` · ${student.roll_number}` : ''}</p>}
      </div>
      {errorMessage && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessage}</p>}
      {isLoading ? (
        <p role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading exam information…</p>
      ) : (
        <>
          <section className="overflow-x-auto dark-scrollbar rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4"><h3 className="font-semibold text-slate-900">Midterm marks</h3></div>
            {marks.length === 0 ? <p className="p-6 text-sm text-slate-500">No midterm marks recorded yet.</p> : (
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Exam term</th><th className="px-4 py-3">Marks</th><th className="px-4 py-3">Percentage</th><th className="px-4 py-3">Status</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{marks.map((mark) => <tr key={mark.id}><td className="px-4 py-3">{mark.subject?.code} — {mark.subject?.name}</td><td className="px-4 py-3">{mark.exam_term}</td><td className="px-4 py-3">{mark.marks_obtained} / {mark.max_marks}</td><td className="px-4 py-3 font-semibold">{mark.percentage}%</td><td className="px-4 py-3">{mark.status}</td></tr>)}</tbody>
              </table>
            )}
          </section>

          <section className="overflow-x-auto dark-scrollbar rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4"><h3 className="font-semibold text-slate-900">Exam sheets</h3></div>
            {sheets.length === 0 ? <p className="p-6 text-sm text-slate-500">No exam sheets uploaded.</p> : (
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Subject / term</th><th className="px-4 py-3">Exam date</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Attendance</th><th className="px-4 py-3">Sheet</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{sheets.map((sheet) => <tr key={sheet.id}><td className="px-4 py-3">{sheet.subject?.code} — {sheet.subject?.name}<span className="block text-xs text-slate-500">{sheet.exam_term}</span></td><td className="px-4 py-3">{sheet.exam_date}</td><td className="px-4 py-3">{sheet.exam_status}</td><td className="px-4 py-3">{sheet.overall_attendance_pct}%</td><td className="px-4 py-3">{sheet.attachment_url ? <button type="button" onClick={() => downloadSheet(sheet)} className="font-medium text-indigo-600 hover:text-indigo-800">Download / view</button> : '—'}</td></tr>)}</tbody>
              </table>
            )}
          </section>

          <section className="space-y-3">
            <div><h3 className="text-lg font-semibold text-slate-900">Exam seating</h3><p className="text-sm text-slate-500">Your room and seat assignment for each scheduled exam.</p></div>
            {seatings.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">No exam seating assigned.</p> : (
              <div className="grid gap-4 sm:grid-cols-2">
                {seatings.map((seating) => (
                  <article key={seating.id} className="rounded-xl border border-indigo-200 bg-white p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Exam ticket</p><h4 className="mt-1 font-semibold text-slate-900">{seating.exam_name}</h4></div><span className="rounded-lg bg-indigo-50 px-3 py-2 text-lg font-bold text-indigo-700">{seating.seat_number || '—'}</span></div>
                    <p className="mt-3 text-sm text-slate-600">{seating.subject?.code} — {seating.subject?.name}</p>
                    <dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-500">Date</dt><dd className="font-medium text-slate-900">{seating.exam_date}</dd></div><div><dt className="text-slate-500">Shift</dt><dd className="font-medium text-slate-900">{seating.shift}</dd></div><div><dt className="text-slate-500">Building</dt><dd className="font-medium text-slate-900">{seating.building}</dd></div><div><dt className="text-slate-500">Room</dt><dd className="font-medium text-slate-900">{seating.room_no}</dd></div></dl>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </section>
  )
}
