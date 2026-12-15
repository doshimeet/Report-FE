// Date and year helpers for the hero (R-07: Intl, from raw values). A year is not a data number
// (R-01), so it goes through this typed helper instead of ClaimValue.
const dateFormatter = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export const formatYear = (year: number): string => String(year);
export const formatDate = (iso: string): string => dateFormatter.format(new Date(iso));
