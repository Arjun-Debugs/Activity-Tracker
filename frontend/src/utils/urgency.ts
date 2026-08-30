import { parseISO, differenceInDays, differenceInHours, isPast, isToday, isTomorrow, isYesterday, format } from 'date-fns'

export interface UrgencyInfo {
  label: string
  pillClass: string
  isOverdue: boolean
  isDueSoon: boolean
  isToday: boolean
}

export function getTaskUrgency(dueDateStr?: string, dueTimeStr?: string, status?: string): UrgencyInfo {
  if (!dueDateStr) {
    return {
      label: 'No due date',
      pillClass: 'bg-slate-100 text-slate-500 border-slate-200',
      isOverdue: false,
      isDueSoon: false,
      isToday: false,
    }
  }

  if (status === 'done') {
    return {
      label: 'Completed',
      pillClass: 'badge-done',
      isOverdue: false,
      isDueSoon: false,
      isToday: false,
    }
  }

  const now = new Date()
  let targetDate = parseISO(dueDateStr)

  if (dueTimeStr && dueTimeStr.includes(':')) {
    const [hours, minutes] = dueTimeStr.split(':').map(Number)
    targetDate.setHours(hours || 0, minutes || 0, 0, 0)
  } else {
    // Default end of working day
    targetDate.setHours(18, 0, 0, 0)
  }

  const hoursDiff = differenceInHours(targetDate, now)
  const daysDiff = differenceInDays(targetDate, now)

  // Past / Overdue
  if (isPast(targetDate) && !isToday(targetDate)) {
    const overdueDays = Math.max(1, Math.abs(daysDiff))
    return {
      label: overdueDays === 1 ? 'Overdue by 1 day' : `Overdue by ${overdueDays} days`,
      pillClass: 'badge-overdue',
      isOverdue: true,
      isDueSoon: false,
      isToday: false,
    }
  }

  // Due Today
  if (isToday(targetDate)) {
    if (isPast(targetDate)) {
      return {
        label: 'Overdue today',
        pillClass: 'badge-overdue',
        isOverdue: true,
        isDueSoon: false,
        isToday: true,
      }
    }
    if (hoursDiff <= 1) {
      return {
        label: 'Due in < 1 hour',
        pillClass: 'badge-stale',
        isOverdue: false,
        isDueSoon: true,
        isToday: true,
      }
    }
    if (hoursDiff < 12) {
      return {
        label: `Due today in ${hoursDiff}h`,
        pillClass: 'badge-stale',
        isOverdue: false,
        isDueSoon: true,
        isToday: true,
      }
    }
    return {
      label: dueTimeStr ? `Due today at ${format(targetDate, 'h:mm a')}` : 'Due today',
      pillClass: 'badge-stale',
      isOverdue: false,
      isDueSoon: true,
      isToday: true,
    }
  }

  // Due Tomorrow / within 48h
  if (isTomorrow(targetDate) || (hoursDiff > 0 && hoursDiff <= 48)) {
    return {
      label: 'Due tomorrow',
      pillClass: 'badge-stale',
      isOverdue: false,
      isDueSoon: true,
      isToday: false,
    }
  }

  // Due in future days
  if (daysDiff <= 7) {
    return {
      label: `Due in ${daysDiff} days`,
      pillClass: 'bg-sky-50 text-sky-700 border-sky-200',
      isOverdue: false,
      isDueSoon: false,
      isToday: false,
    }
  }

  // Far out
  return {
    label: `Due ${format(targetDate, 'MMM d')}`,
    pillClass: 'bg-slate-100 text-slate-600 border-slate-200',
    isOverdue: false,
    isDueSoon: false,
    isToday: false,
  }
}
