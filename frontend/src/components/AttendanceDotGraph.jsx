import { useId, useMemo, useState } from 'react'

const filters = ['All', 'Present', 'Absent']
const statusColor = {
  Present: '#00F5D4',
  Absent: '#FB7185',
}

function getSubjectLabel(record) {
  const subject = record.subject
  if (!subject) return 'Subject'
  return subject.code ? `${subject.code} — ${subject.name}` : subject.name
}

function buildAttendanceTrend(records) {
  let presentCount = 0
  const orderedRecords = [...records].sort((left, right) => (
    left.attendance_date.localeCompare(right.attendance_date) ||
    String(left.subject_id).localeCompare(String(right.subject_id))
  ))

  return orderedRecords.map((record, index) => {
    if (record.status === 'Present') presentCount += 1
    return {
      ...record,
      cumulativePercentage: Math.round((presentCount / (index + 1)) * 100),
      subjectLabel: getSubjectLabel(record),
    }
  })
}

export default function AttendanceDotGraph({ percentage, records = [] }) {
  const generatedId = useId().replace(/:/g, '')
  const graphId = `attendance-graph-${generatedId}`
  const patternId = `attendance-wave-${generatedId}`
  const [isOpen, setIsOpen] = useState(false)
  const [filter, setFilter] = useState('All')
  const [hoveredPoint, setHoveredPoint] = useState(null)
  const [selectedPoint, setSelectedPoint] = useState(null)

  const attendanceTrend = useMemo(() => buildAttendanceTrend(records), [records])

  const visiblePoints = useMemo(
    () => filter === 'All'
      ? attendanceTrend
      : attendanceTrend.filter((record) => record.status === filter),
    [attendanceTrend, filter],
  )

  const chartPoints = visiblePoints.map((record, index) => ({
    ...record,
    x: visiblePoints.length === 1 ? 320 : 40 + (index / (visiblePoints.length - 1)) * 550,
    y: 190 - (record.cumulativePercentage / 100) * 174,
  }))
  const activePoint = hoveredPoint || selectedPoint

  const setGraphFilter = (nextFilter) => {
    setFilter(nextFilter)
    setHoveredPoint(null)
    setSelectedPoint(null)
  }

  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={graphId}
        onClick={() => setIsOpen((open) => !open)}
        className="mt-1 flex w-full items-baseline justify-between gap-2 text-left"
      >
        <span className="text-2xl font-bold text-indigo-700">{percentage}%</span>
        <span className="text-xs font-medium text-indigo-600">{isOpen ? 'Hide graph' : 'View graph'}</span>
      </button>

      <div
        id={graphId}
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <section className={`relative isolate mt-3 overflow-hidden rounded-lg border border-slate-600 bg-[#0F172A] text-slate-100 transition-transform duration-300 ease-out ${isOpen ? 'translate-y-0' : '-translate-y-2'}`}>
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
              preserveAspectRatio="none"
            >
              <defs>
                <pattern id={patternId} width="64" height="32" patternUnits="userSpaceOnUse">
                  <circle cx="0" cy="16" r="1" fill="#94A3B8" fillOpacity=".34" />
                  <circle cx="16" cy="8" r="1" fill="#94A3B8" fillOpacity=".34" />
                  <circle cx="32" cy="4" r="1" fill="#94A3B8" fillOpacity=".34" />
                  <circle cx="48" cy="8" r="1" fill="#94A3B8" fillOpacity=".34" />
                  <circle cx="64" cy="16" r="1" fill="#94A3B8" fillOpacity=".34" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={`url(#${patternId})`} />
            </svg>

            <div className="relative z-10 space-y-3 p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">Attendance trend</p>
                <div className="flex flex-wrap gap-1" role="group" aria-label="Filter attendance points">
                  {filters.map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={filter === option}
                      onClick={() => setGraphFilter(option)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                        filter === option
                          ? 'border-[#00F5D4]/60 bg-[#00F5D4]/10 text-[#00F5D4]'
                          : 'border-slate-600 text-slate-300 hover:border-slate-400 hover:text-white'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              {activePoint && (
                <div role="tooltip" className="rounded-md border border-slate-600 bg-slate-900/90 px-3 py-2 text-xs">
                  <p className="font-semibold text-white">{activePoint.attendance_date}</p>
                  <p className="mt-0.5 truncate text-slate-300">{activePoint.subjectLabel}</p>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <span className={activePoint.status === 'Present' ? 'text-[#00F5D4]' : 'text-[#FB7185]'}>
                      {activePoint.status}
                    </span>
                    <span className="text-slate-300">Cumulative {activePoint.cumulativePercentage}%</span>
                  </p>
                </div>
              )}

              {chartPoints.length === 0 ? (
                <p className="rounded-md border border-slate-700 bg-slate-900/40 p-4 text-center text-xs text-slate-300">
                  No {filter === 'All' ? '' : `${filter.toLowerCase()} `}attendance records to display.
                </p>
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-2">
                    <div aria-hidden="true" className="flex h-40 shrink-0 flex-col justify-between py-1 text-[10px] leading-none text-slate-300">
                      <span>100%</span>
                      <span>75%</span>
                      <span>50%</span>
                      <span>25%</span>
                      <span>0%</span>
                    </div>
                    <svg
                      viewBox="0 0 600 200"
                      role="img"
                      aria-label={`${filter} attendance records by date; dashed line marks 75 percent`}
                      className="h-40 min-w-0 flex-1"
                    >
                      {[16, 59.5, 103, 146.5, 190].map((y) => (
                        <line
                          key={y}
                          x1="30"
                          y1={y}
                          x2="590"
                          y2={y}
                          stroke={y === 59.5 ? '#F59E0B' : '#475569'}
                          strokeDasharray={y === 59.5 ? '6 5' : '1 6'}
                          strokeOpacity={y === 59.5 ? '.9' : '.75'}
                        />
                      ))}
                      {filter === 'All' && chartPoints.length > 1 && (
                        <polyline
                          points={chartPoints.map((point) => `${point.x},${point.y}`).join(' ')}
                          fill="none"
                          stroke="#94A3B8"
                          strokeDasharray="2 7"
                          strokeLinecap="round"
                          strokeOpacity=".7"
                          strokeWidth="1.5"
                        />
                      )}
                      {chartPoints.map((point) => (
                        <circle
                          key={point.id}
                          cx={point.x}
                          cy={point.y}
                          r="5"
                          fill={statusColor[point.status] || '#CBD5E1'}
                          stroke="#0F172A"
                          strokeWidth="2"
                          role="button"
                          tabIndex="0"
                          aria-label={`${point.attendance_date}, ${point.subjectLabel}, ${point.status}, cumulative ${point.cumulativePercentage}%`}
                          onMouseEnter={() => setHoveredPoint(point)}
                          onMouseLeave={() => setHoveredPoint(null)}
                          onFocus={() => setHoveredPoint(point)}
                          onBlur={() => setHoveredPoint(null)}
                          onClick={() => setSelectedPoint((current) => current?.id === point.id ? null : point)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              setSelectedPoint((current) => current?.id === point.id ? null : point)
                            }
                          }}
                        />
                      ))}
                    </svg>
                  </div>

                  <div className="ml-8 flex justify-between gap-2 text-[10px] text-slate-300">
                    <span>{chartPoints[0].attendance_date}</span>
                    <span>{chartPoints[chartPoints.length - 1].attendance_date}</span>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-300">
                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#00F5D4]" />Present</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#FB7185]" />Absent</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-5 border-t border-dashed border-amber-400" />75% threshold</span>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
