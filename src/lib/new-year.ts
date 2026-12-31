export const NEW_YEAR_START = Date.UTC(2026, 11, 30);
export const NEW_YEAR_END = Date.UTC(2027, 0, 8);

export function isNewYear(now: number) {
  return now >= NEW_YEAR_START && now < NEW_YEAR_END;
}
