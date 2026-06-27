// Shared vocabularies from the dataset / contract.
export const AGE_BANDS = ['0-12', '13-17', '18-40', '41-60', '61-70', '71-80', '80+']
export const GENDERS = ['Male', 'Female', 'Unknown']
export const STATUSES = ['reported', 'matched', 'reunited', 'pending', 'transferred', 'unresolved', 'potential_match', 'volunteer_dispatched', 'verified']
export const REPORTER_ROLES = [
  { value: 'samaritan', label: 'Pilgrim / passer-by' },
  { value: 'volunteer', label: 'Volunteer' },
  { value: 'shopkeeper', label: 'Shopkeeper' },
  { value: 'police', label: 'Police' },
]
export const MINOR_BANDS = ['0-12', '13-17']
export const isMinor = (band) => MINOR_BANDS.includes(band)

// The 10 reporting centres (names) — kept in sync with fixtures/centers.js.
export const CENTER_NAMES = [
  'Adgaon Kho-Ya-Paya',
  'Trimbakeshwar Kho-Ya-Paya Kendra',
  'Ramkund Kho-Ya-Paya Kendra',
  'Bharat Bharati Control Room',
  'Central Control Room',
  'Nashik Road Center',
  'Panchavati Circle',
  'Tapovan Camp',
  'Gangapur Center',
  'Saptashrungi Help Desk',
]
