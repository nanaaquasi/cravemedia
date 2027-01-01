// Discovery can match a show even when its next episode falls in a different month.
export function releaseInRange(
  date: string | undefined,
  first: string,
  last: string,
): date is string {
  return (
    !!date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= first && date <= last
  );
}
