const BUDGETS = new Set(["under_5m", "5_10m", "10_20m", "over_20m"]);
const TOUR_LINES = new Set(["PREMIUM", "STANDARD", "ECONOMY", "GOOD_VALUE"]);
const TRANSPORTS = new Set(["BUS", "FLIGHT", "MIXED"]);
const DURATIONS = new Set(["1", "2_3", "4_5", "6_plus"]);
const SORTS = new Set([
  "newest",
  "price_asc",
  "price_desc",
  "rating_desc",
  "popular",
]);

/** Map searchParams (URL) → query cho GET /tours (khớp TourListQuerySchema backend). */
export function parseTourListQuery(
  sp: Record<string, string | string[] | undefined>,
) {
  const get = (k: string) => {
    const v = sp[k];
    if (Array.isArray(v)) return v[0];
    return v;
  };

  const q: Record<string, string> = { isActive: "true" };

  const dest = get("destinationLocationId");
  if (dest) q.destinationLocationId = String(Number(dest));

  const dep = get("departureLocationId");
  if (dep) q.departureLocationId = String(Number(dep));

  const budget = get("budget");
  if (budget && BUDGETS.has(budget)) q.budget = budget;

  const tourLine = get("tourLine");
  if (tourLine && TOUR_LINES.has(tourLine)) q.tourLine = tourLine;

  const transportType = get("transportType");
  if (transportType && TRANSPORTS.has(transportType)) {
    q.transportType = transportType;
  }

  const duration = get("duration");
  if (duration && DURATIONS.has(duration)) q.duration = duration;

  const minRating = get("minRating");
  if (minRating && /^\d+(\.\d+)?$/.test(minRating)) {
    const n = Number(minRating);
    if (n >= 1 && n <= 5) q.minRating = String(n);
  }

  const sort = get("sort");
  if (sort && SORTS.has(sort)) q.sort = sort;

  const departureDate = get("departureDate");
  if (departureDate && /^\d{4}-\d{2}-\d{2}$/.test(departureDate)) {
    q.departureDate = departureDate;
  }

  const text = get("q");
  if (text) q.q = text;

  const featured = get("featured");
  if (featured === "true" || featured === "1") q.featured = "true";

  const tagId = get("tagId");
  if (tagId && /^\d+$/.test(String(tagId))) {
    q.tagId = String(Number(tagId));
  }

  return q;
}
