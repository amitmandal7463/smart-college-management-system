import { useMemo, useState } from 'react'

function getSubjectName(subject) {
  if (!subject) return 'Unknown subject'
  return subject.code ? `${subject.code} — ${subject.name}` : subject.name || 'Unknown subject'
}

function summarizeSubjects(records) {
  const summaries = new Map()

  for (const record of records) {
    const subjectId = record.subject_id ?? record.subject?.id ?? record.subject?.code ?? record.subject?.name ?? 'unknown'
    const summary = summaries.get(subjectId) || {
      id: subjectId,
      name: getSubjectName(record.subject),
      total: 0,
      present: 0,
      absent: 0,
    }

    summary.total += 1
    if (record.status === 'Present') summary.present += 1
    if (record.status === 'Absent') summary.absent += 1
    summaries.set(subjectId, summary)
  }

  return [...summaries.values()]
    .map((summary) => ({
      ...summary,
      percentage: summary.total ? Math.round((summary.present / summary.total) * 100) : 0,
    }))
    .sort((left, right) => left.name.localeCompare(right.name))
}

export default function AttendanceInsights({ records, children }) {
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [appliedFromDate, setAppliedFromDate] = useState('')
  const [appliedToDate, setAppliedToDate] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [rangeError, setRangeError] = useState('')

  const filteredRecords = useMemo(
    () => records.filter((record) => (
      (!appliedFromDate || record.attendance_date >= appliedFromDate) &&
      (!appliedToDate || record.attendance_date <= appliedToDate) &&
      (statusFilter === 'All' || record.status === statusFilter)
    )),
    [records, appliedFromDate, appliedToDate, statusFilter],
  )

  const subjectSummaries = useMemo(() => summarizeSubjects(filteredRecords), [filteredRecords])
  const presentCount = filteredRecords.filter((record) => record.status === 'Present').length
  const absentCount = filteredRecords.filter((record) => record.status === 'Absent').length
  const otherCount = filteredRecords.length - presentCount - absentCount

  const applyDateRange = (event) => {
    event.preventDefault()
    if (fromDate && toDate && fromDate > toDate) {
      setRangeError('From date must be on or before the To date.')
      return
    }

    setRangeError('')
    setAppliedFromDate(fromDate)
    setAppliedToDate(toDate)
  }

  const resetFilters = () => {
    setFromDate('')
    setToDate('')
    setAppliedFromDate('')
    setAppliedToDate('')
    setStatusFilter('All')
    setRangeError('')
  }

  const counts = [
    { label: 'Total', value: filteredRecords.length, accent: 'text-slate-100' },
    { label: 'Present', value: presentCount, accent: 'text-emerald-300' },
    { label: 'Absent', value: absentCount, accent: 'text-rose-300' },
    { label: 'Leave / On-Duty / Penalty', value: otherCount, accent: 'text-amber-300' },
  ]

  return (
    <>
      <section className="space-y-5 rounded-xl border border-slate-800 bg-slate-900/70 p-4 shadow-sm sm:p-5" aria-label="Attendance filters and summary">
        <div>
          <h2 className="font-semibold text-slate-100">Attendance filters</h2>
          <p className="mt-1 text-xs text-slate-400">Choose a date range and status to update the attendance summary and records.</p>
        </div>
        <form onSubmit={applyDateRange} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto] lg:items-end">
          <label htmlFor="attendance-from-date" className="text-sm font-medium text-slate-300">
            From date
            <input
              id="attendance-from-date"
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
            />
          </label>
          <label htmlFor="attendance-to-date" className="text-sm font-medium text-slate-300">
            To date
            <input
              id="attendance-to-date"
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
            />
          </label>
          <label htmlFor="attendance-status" className="text-sm font-medium text-slate-300">
            Status
            <select
              id="attendance-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30"
            >
              <option>All</option>
              <option>Present</option>
              <option>Absent</option>
            </select>
          </label>
          <button type="submit" className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400">
            Show
          </button>
          <button type="button" onClick={resetFilters} className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 transition hover:border-slate-500 hover:bg-slate-800">
            Reset
          </button>
        </form>
        {rangeError && <p role="alert" className="text-sm text-rose-300">{rangeError}</p>}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {counts.map((count) => (
            <article key={count.label} className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <p className="text-xs leading-5 text-slate-400">{count.label}</p>
              <p className={`mt-1 text-xl font-bold ${count.accent}`}>{count.value}</p>
            </article>
          ))}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-100">Subject-wise summary</h3>
            <span className="text-xs text-slate-400">{subjectSummaries.length} subject{subjectSummaries.length === 1 ? '' : 's'}</span>
          </div>
          {subjectSummaries.length === 0 ? (
            <p className="rounded-lg border border-slate-800 bg-slate-950/50 p-4 text-sm text-slate-400">No attendance records match these filters.</p>
          ) : (
            <>
              <div className="grid gap-3 sm:hidden">
                {subjectSummaries.map((summary) => (
                  <article key={summary.id} className="rounded-lg border border-slate-800 bg-slate-950/70 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="break-words text-sm font-medium text-slate-100">{summary.name}</p>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${summary.percentage >= 75 ? 'bg-emerald-500/10 text-emerald-300' : 'bg-amber-500/10 text-amber-300'}`}>
                        {summary.percentage >= 75 ? 'Safe' : 'Low'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-400">{summary.total} total · {summary.present} present · {summary.absent} absent</p>
                    <p className="mt-1 text-sm font-semibold text-cyan-300">{summary.percentage}% attendance</p>
                  </article>
                ))}
              </div>
              <div className="hidden overflow-x-auto dark-scrollbar sm:block">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="bg-slate-950/70 text-xs uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="px-3 py-2">Subject</th>
                      <th className="px-3 py-2">Total classes</th>
                      <th className="px-3 py-2">Present</th>
                      <th className="px-3 py-2">Absent</th>
                      <th className="px-3 py-2">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {subjectSummaries.map((summary) => (
                      <tr key={summary.id}>
                        <td className="break-words px-3 py-3 font-medium text-slate-100">{summary.name}</td>
                        <td className="px-3 py-3 text-slate-300">{summary.total}</td>
                        <td className="px-3 py-3 text-emerald-300">{summary.present}</td>
                        <td className="px-3 py-3 text-rose-300">{summary.absent}</td>
                        <td className="px-3 py-3">
                          <span className="mr-2 font-semibold text-slate-100">{summary.percentage}%</span>
                          <span className={`rounded-full px-2 py-1 text-xs font-semibold ${summary.percentage >= 75 ? 'bg-emerald-500/10 text-emerald-300' : 'bg-amber-500/10 text-amber-300'}`}>
                            {summary.percentage >= 75 ? 'Safe' : 'Low'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </section>
      {children(filteredRecords)}
    </>
  )
}
