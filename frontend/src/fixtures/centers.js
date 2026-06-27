// The 10 reporting centres + crowd chokepoints, drawn from the Kumbhathon CSVs
// (Zone_Boundaries, Chokepoints_Parking, Police_Stations) so the map matches the
// real Nashik–Trimbakeshwar geography. Shape mirrors GET /geo/centers (GeoJSON).
export const CENTERS = [
  { name: 'Adgaon Kho-Ya-Paya', lat: 20.015486, lng: 73.826945 },
  { name: 'Trimbakeshwar Kho-Ya-Paya Kendra', lat: 19.9333, lng: 73.5293 },
  { name: 'Ramkund Kho-Ya-Paya Kendra', lat: 20.0019, lng: 73.7949 },
  { name: 'Bharat Bharati Control Room', lat: 19.9971, lng: 73.7898 },
  { name: 'Central Control Room', lat: 19.9975, lng: 73.7745 },
  { name: 'Nashik Road Center', lat: 19.9472, lng: 73.8377 },
  { name: 'Panchavati Circle', lat: 20.0093, lng: 73.7886 },
  { name: 'Tapovan Camp', lat: 20.0192, lng: 73.8087 },
  { name: 'Gangapur Center', lat: 20.014267, lng: 73.75007 },
  { name: 'Saptashrungi Help Desk', lat: 20.0287, lng: 73.7188 },
]

export const CHOKEPOINTS = [
  { name: 'Dwarka Circle / Dwarka Chowk', category: 'Traffic choke point', lat: 19.98695, lng: 73.79564 },
  { name: 'Kathe Galli', category: 'Traffic choke point', lat: 19.9739, lng: 73.8078 },
  { name: 'Mumbai Naka', category: 'Traffic choke point', lat: 19.9870794, lng: 73.7839866 },
  { name: 'Ramkund Ghat approach', category: 'Pilgrim chokepoint', lat: 20.0019, lng: 73.7949 },
  { name: 'Datta Mandir Signal', category: 'Traffic choke point', lat: 19.9515, lng: 73.8395 },
  { name: 'Panchavati main road', category: 'Pilgrim chokepoint', lat: 20.0093, lng: 73.7886 },
]

export const CENTERS_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    ...CENTERS.map((c) => ({
      type: 'Feature',
      properties: { name: c.name, kind: 'center' },
      geometry: { type: 'Point', coordinates: [c.lng, c.lat] },
    })),
    ...CHOKEPOINTS.map((c) => ({
      type: 'Feature',
      properties: { name: c.name, kind: 'chokepoint', category: c.category },
      geometry: { type: 'Point', coordinates: [c.lng, c.lat] },
    })),
  ],
}
