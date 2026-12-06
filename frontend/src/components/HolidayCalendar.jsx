import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function parseDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date
}

function formatDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function groupHolidaysByDate(holidays) {
  const grouped = new Map()
  for (const holiday of holidays) {
    if (!parseDateOnly(holiday.holiday_date)) continue
    const sameDay = grouped.get(holiday.holiday_date) || []
    grouped.set(holiday.holiday_date, [...sameDay, holiday])
  }
  return grouped
}

function displayDate(value) {
  const date = parseDateOnly(value)
  return date
    ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
    : value
}

export default function HolidayCalendar({ holidays = [] }) {
  const [todayKey] = useState(() => formatDateKey(new Date()))
  const [currentMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [monthOffset, setMonthOffset] = useState(0)
  const [selectedDate, setSelectedDate] = useState('')
  const [hoveredDate, setHoveredDate] = useState('')
  const holidaysByDate = useMemo(() => groupHolidaysByDate(holidays), [holidays])
  const initialHoliday = useMemo(() => {
    const orderedHolidays = holidays
      .filter((holiday) => parseDateOnly(holiday.holiday_date))
      .slice()
      .sort((left, right) => left.holiday_date.localeCompare(right.holiday_date))
    return orderedHolidays.find((holiday) => holiday.holiday_date >= todayKey) || orderedHolidays[0] || null
  }, [holidays, todayKey])

  const baseDate = (initialHoliday && parseDateOnly(initialHoliday.holiday_date)) || currentMonth
  const month = new Date(baseDate.getFullYear(), baseDate.getMonth() + monthOffset, 1)

  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(month)
  const firstWeekday = new Date(year, monthIndex, 1).getDay()
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7
  const defaultSelectedDate = monthOffset === 0 ? initialHoliday?.holiday_date : ''
  const activeDate = hoveredDate || selectedDate || defaultSelectedDate
  const activeHolidays = activeDate ? holidaysByDate.get(activeDate) || [] : []

  const moveMonth = (offset) => {
    setMonthOffset((current) => current + offset)
    setSelectedDate('')
    setHoveredDate('')
  }

  return (
    <section aria-labelledby="holiday-calendar-title" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h4 id="holiday-calendar-title" className="font-semibold text-slate-900">Holiday calendar</h4>
          <p className="text-xs text-slate-500">Highlighted dates have a scheduled holiday.</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => moveMonth(-1)}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => moveMonth(1)}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h5 className="text-sm font-semibold text-slate-900">{monthLabel}</h5>
        <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
          {holidays.length} holiday{holidays.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {weekdays.map((weekday) => (
          <span key={weekday} className="py-1 text-[11px] font-medium text-slate-500">{weekday}</span>
        ))}
        {Array.from({ length: cellCount }, (_, index) => {
          const day = index - firstWeekday + 1
          if (day < 1 || day > daysInMonth) {
            return <span key={`empty-${index}`} aria-hidden="true" className="aspect-square" />
          }

          const date = formatDateKey(new Date(year, monthIndex, day))
          const dayHolidays = holidaysByDate.get(date) || []
          const isHoliday = dayHolidays.length > 0
          const isSelected = (selectedDate || defaultSelectedDate) === date
          const isToday = todayKey === date

          return (
            <button
              key={date}
              type="button"
              aria-label={`${displayDate(date)}${isHoliday ? `, ${dayHolidays.map((holiday) => holiday.title).join(', ')}` : ''}`}
              aria-pressed={isSelected}
              onClick={() => { setSelectedDate(date); setHoveredDate('') }}
              onMouseEnter={() => setHoveredDate(date)}
              onMouseLeave={() => setHoveredDate('')}
              onFocus={() => setHoveredDate(date)}
              onBlur={() => setHoveredDate('')}
              className={`relative grid aspect-square place-items-center rounded-lg text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isHoliday
                  ? 'bg-indigo-600 font-bold text-white hover:bg-indigo-700'
                  : isSelected
                    ? 'bg-slate-100 font-semibold text-slate-900'
                    : 'text-slate-700 hover:bg-slate-50'
              } ${isToday && !isHoliday ? 'ring-1 ring-cyan-400/70' : ''}`}
            >
              {day}
              {isHoliday && <span aria-hidden="true" className="absolute bottom-1 h-1 w-1 rounded-full bg-slate-950/70" />}
            </button>
          )
        })}
      </div>

      <div aria-live="polite" className="mt-4 min-h-20 rounded-lg border border-slate-200 bg-slate-50 p-3">
        {activeDate ? (
          <>
            <p className="text-xs font-medium text-slate-500">{displayDate(activeDate)}</p>
            {activeHolidays.length > 0 ? (
              <div className="mt-2 space-y-2">
                {activeHolidays.map((holiday) => (
                  <article key={holiday.id} className="border-l-2 border-cyan-400 pl-3">
                    <p className="text-sm font-semibold text-slate-900">{holiday.title}</p>
                    {holiday.description && <p className="mt-1 text-xs leading-5 text-slate-700">{holiday.description}</p>}
                    {holiday.department?.name && <p className="mt-1 text-xs text-slate-500">For {holiday.department.name}</p>}
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-sm text-slate-600">No holiday scheduled on this date.</p>
            )}
          </>
        ) : (
          <p className="text-sm text-slate-600">Select or hover over a date to view holiday details.</p>
        )}
      </div>
    </section>
  )
}
