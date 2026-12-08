// Satellite imagery. With a Cesium ion token that can read the Google Maps 2D Satellite asset,
// the map uses Google imagery; otherwise it falls back to Esri World Imagery.
// The token is public on GitHub Pages: keep its Allowed URLs limited to https://tbarrett-gis.github.io.
window.QIBLA_CONFIG = {
  ionToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6InhmcUJWVUdPOERYUEVlSTQiLCJqdGkiOiJlOGE4MDJjMi1hZjgxLTQ0ZTMtOWNiOS1jNmE1YjIxYjdkOWEiLCJpZCI6MzU1MzU3LCJzdWIiOiJ0YmFycmV0dC1naXMiLCJpc3MiOiJodHRwczovL2FwaS5jZXNpdW0uY29tIiwiYXVkIjoicWlibGEtdG9rZW4iLCJpYXQiOjE3OTYxOTE0MzIsImV4cCI6MTc5ODg2OTcwOX0.42Vj6Y6PD-3VgJ9-IorFwHRlr_ISxCUf4RPE0-zQfDI',
  // Google Maps 2D Satellite on Cesium ion (add it to your account from the ion Asset Depot).
  // If the token can't read it, the flat map falls back to Esri World Imagery.
  satelliteAsset: 3830182,
};
