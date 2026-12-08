// Optional keys. The show works with both left blank (Esri satellite imagery, no 3D buildings).
// Paste a free Cesium ion token (https://ion.cesium.com/tokens) to turn on
// and Google Photorealistic 3D Tiles for the building flyovers.
window.QIBLA_CONFIG = {
  ionToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6InhmcUJWVUdPOERYUEVlSTQiLCJqdGkiOiJlOGE4MDJjMi1hZjgxLTQ0ZTMtOWNiOS1jNmE1YjIxYjdkOWEiLCJpZCI6MzU1MzU3LCJzdWIiOiJ0YmFycmV0dC1naXMiLCJpc3MiOiJodHRwczovL2FwaS5jZXNpdW0uY29tIiwiYXVkIjoicWlibGEtdG9rZW4iLCJpYXQiOjE3OTYxOTE0MzIsImV4cCI6MTc5ODg2OTcwOX0.42Vj6Y6PD-3VgJ9-IorFwHRlr_ISxCUf4RPE0-zQfDI',
  // Google Maps 2D Satellite on Cesium ion (add it to your account from the ion Asset Depot).
  // If the token can't read it, the flat map falls back to Esri World Imagery.
  satelliteAsset: 3830182,
  // Alternative to ion for the photoreal tiles: a Google Maps Platform key with the Map Tiles API enabled.
  googleMapsKey: '',
};
