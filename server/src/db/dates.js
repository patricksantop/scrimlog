// Dates are stored as BSON dates at UTC holding the wall-clock time of the match (the source
// TIMESTAMP had no time zone). These helpers convert at the API boundary, so responses keep
// the PostgreSQL format: "2026-01-15T20:30:00" and "2026-05-18".
export const toDate = (localDateTime) => new Date(`${localDateTime}Z`);
export const dayStart = (day) => new Date(`${day}T00:00:00Z`);
export const nextDayStart = (day) => new Date(dayStart(day).getTime() + 24 * 60 * 60 * 1000);

// Aggregation expressions producing the same strings.
export const dateTimeString = (field) => ({
  $dateToString: { date: field, format: '%Y-%m-%dT%H:%M:%S' },
});
export const dateString = (field) => ({ $dateToString: { date: field, format: '%Y-%m-%d' } });
