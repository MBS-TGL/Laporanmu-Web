export function durationMinutes(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  return eh * 60 + em - (sh * 60 + sm)
}

export function slotClock(value: string): string {
  return value.length >= 5 ? value.slice(0, 5) : value
}
