export function normalizeIss(data) {
  const latitude = Number(data.latitude);
  const longitude = Number(data.longitude);
  const altitudeKm = Number(data.altitude);
  const velocityKmh = Number(data.velocity);
  if (![latitude, longitude, altitudeKm, velocityKmh].every(Number.isFinite)) {
    throw new TypeError("ISS position contains a non-numeric field");
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new RangeError("ISS coordinates are outside valid bounds");
  }
  return { latitude, longitude, altitudeKm, velocityKmh, visibility: String(data.visibility || "unknown") };
}

export function normalizeObservation(item = {}) {
  const satellite = item.satellite;
  const station = item.ground_station_name || item.ground_station || item.station_name || "Community station";
  const noradId = Number(item.norad_cat_id || satellite?.norad_cat_id || satellite?.norad_id) || undefined;
  return {
    id: item.id ?? item.uuid ?? "unknown",
    satellite: (typeof satellite === "string" ? satellite : satellite?.name) || (noradId ? `NORAD ${noradId}` : "Unknown satellite"),
    noradId,
    station: typeof station === "object" ? (station.name || String(station.id || "Community station")) : String(station),
    status: String(item.status || item.vetted_status || "Published"),
    start: item.start || item.start_time || item.timestamp || "",
    end: item.end || item.end_time || "",
    waterfallUrl: item.waterfall || item.waterfall_url || "",
    dataUrl: item.id ? `https://network.satnogs.org/observations/${encodeURIComponent(String(item.id))}/` : ""
  };
}
