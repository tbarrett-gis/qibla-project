// Small spherical-geometry helpers (degrees in, degrees out).
window.Geo = (() => {
  const R = 6371008.8;
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;

  // Initial great-circle bearing: the true qibla when `to` is the Kaaba.
  function bearing([lon1, lat1], [lon2, lat2]) {
    const p1 = rad(lat1), p2 = rad(lat2), dl = rad(lon2 - lon1);
    const y = Math.sin(dl) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return (deg(Math.atan2(y, x)) + 360) % 360;
  }

  // Constant-heading (rhumb) bearing: a straight line on a Mercator map.
  function rhumbBearing([lon1, lat1], [lon2, lat2]) {
    const p1 = rad(lat1), p2 = rad(lat2);
    let dl = rad(lon2 - lon1);
    if (Math.abs(dl) > Math.PI) dl = dl > 0 ? -(2 * Math.PI - dl) : 2 * Math.PI + dl;
    const dpsi = Math.log(Math.tan(Math.PI / 4 + p2 / 2) / Math.tan(Math.PI / 4 + p1 / 2));
    return (deg(Math.atan2(dl, dpsi)) + 360) % 360;
  }

  function distance([lon1, lat1], [lon2, lat2]) {
    const p1 = rad(lat1), p2 = rad(lat2);
    const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  // Point reached by travelling `dist` meters from `from` on initial bearing `brg`.
  function destination([lon, lat], brg, dist) {
    const d = dist / R, b = rad(brg), p1 = rad(lat), l1 = rad(lon);
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    return [((deg(l2) + 540) % 360) - 180, deg(p2)];
  }

  // Smallest signed difference b - a, in degrees.
  const diff = (a, b) => ((b - a + 540) % 360) - 180;

  const compass = (b) => ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][Math.round(b / 22.5) % 16];

  return { bearing, rhumbBearing, distance, destination, diff, compass };
})();
