import test from "node:test";
import assert from "node:assert/strict";
import { normalizeIss, normalizeObservation } from "../shared/satellite-utils.mjs";

test("normalizes valid ISS telemetry without changing units", () => {
  const result = normalizeIss({ latitude: "34.1", longitude: "-117.7", altitude: 408, velocity: 27600, visibility: "daylight" });
  assert.equal(result.latitude, 34.1);
  assert.equal(result.longitude, -117.7);
  assert.equal(result.altitudeKm, 408);
  assert.equal(result.velocityKmh, 27600);
});

test("rejects invalid ISS coordinates", () => {
  assert.throws(() => normalizeIss({ latitude: 120, longitude: 0, altitude: 400, velocity: 27000 }), RangeError);
  assert.throws(() => normalizeIss({ latitude: "north", longitude: 0, altitude: 400, velocity: 27000 }), TypeError);
});

test("normalizes SatNOGS observation shapes", () => {
  const result = normalizeObservation({
    id: 1234, satellite: { name: "ISS (ZARYA)", norad_cat_id: 25544 },
    ground_station: { id: 12, name: "Station 12" }, status: "good", start: "2026-12-26T10:00:00Z"
  });
  assert.equal(result.satellite, "ISS (ZARYA)");
  assert.equal(result.noradId, 25544);
  assert.equal(result.station, "Station 12");
  assert.equal(result.dataUrl, "https://network.satnogs.org/observations/1234/");
});

test("handles sparse public observation records", () => {
  const result = normalizeObservation({});
  assert.equal(result.satellite, "Unknown satellite");
  assert.equal(result.station, "Community station");
  assert.equal(result.status, "Published");
});
