export const airportCoordinates = {
  TPE: { lat: 25.0797, lng: 121.2342, city: 'Taipei', country: 'Taiwan' },
  NRT: { lat: 35.7719, lng: 140.3929, city: 'Tokyo Narita', country: 'Japan' },
  HND: { lat: 35.5494, lng: 139.7798, city: 'Tokyo Haneda', country: 'Japan' },
  ICN: { lat: 37.4602, lng: 126.4407, city: 'Seoul', country: 'South Korea' },
  HKG: { lat: 22.308, lng: 113.9185, city: 'Hong Kong', country: 'Hong Kong' },
  SIN: { lat: 1.3644, lng: 103.9915, city: 'Singapore', country: 'Singapore' },
  BKK: { lat: 13.69, lng: 100.7501, city: 'Bangkok', country: 'Thailand' },
  KUL: { lat: 2.7456, lng: 101.7072, city: 'Kuala Lumpur', country: 'Malaysia' },
  MNL: { lat: 14.5086, lng: 121.0194, city: 'Manila', country: 'Philippines' },
  SGN: { lat: 10.8188, lng: 106.6519, city: 'Ho Chi Minh City', country: 'Vietnam' },
  HAN: { lat: 21.2212, lng: 105.8072, city: 'Hanoi', country: 'Vietnam' },
  PVG: { lat: 31.1443, lng: 121.8083, city: 'Shanghai Pudong', country: 'China' },
  PEK: { lat: 40.0799, lng: 116.6031, city: 'Beijing', country: 'China' },
  CAN: { lat: 23.3924, lng: 113.2988, city: 'Guangzhou', country: 'China' },
  SZX: { lat: 22.6393, lng: 113.8107, city: 'Shenzhen', country: 'China' },
  LAX: { lat: 33.9416, lng: -118.4085, city: 'Los Angeles', country: 'United States' },
  SFO: { lat: 37.6213, lng: -122.379, city: 'San Francisco', country: 'United States' },
  JFK: { lat: 40.6413, lng: -73.7781, city: 'New York', country: 'United States' },
  ORD: { lat: 41.9742, lng: -87.9073, city: 'Chicago', country: 'United States' },
  ANC: { lat: 61.1744, lng: -149.9964, city: 'Anchorage', country: 'United States' },
  LHR: { lat: 51.47, lng: -0.4543, city: 'London Heathrow', country: 'United Kingdom' },
  CDG: { lat: 49.0097, lng: 2.5479, city: 'Paris Charles de Gaulle', country: 'France' },
  FRA: { lat: 50.0379, lng: 8.5622, city: 'Frankfurt', country: 'Germany' },
  AMS: { lat: 52.3105, lng: 4.7683, city: 'Amsterdam', country: 'Netherlands' },
  DXB: { lat: 25.2532, lng: 55.3657, city: 'Dubai', country: 'United Arab Emirates' },
  DOH: { lat: 25.2731, lng: 51.6081, city: 'Doha', country: 'Qatar' },
  SYD: { lat: -33.9399, lng: 151.1753, city: 'Sydney', country: 'Australia' },
  MEL: { lat: -37.6733, lng: 144.8433, city: 'Melbourne', country: 'Australia' },
}

export function getAirportCoordinates(airportCode) {
  if (!airportCode) {
    return null
  }

  return airportCoordinates[String(airportCode).toUpperCase()] || null
}

export function getRecordCurrentPosition(record) {
  const lat = Number(record?.latitude)
  const lng = Number(record?.longitude)

  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return {
      lat,
      lng,
      source: record.locationSource || 'airport_code_mapping',
    }
  }

  const airportLocation = getAirportCoordinates(record?.currentAirport)

  if (airportLocation) {
    return {
      lat: airportLocation.lat,
      lng: airportLocation.lng,
      source: 'airport_code_mapping',
    }
  }

  return null
}

export function getRecordDestinationPosition(record) {
  const airportLocation = getAirportCoordinates(record?.destinationAirport)

  if (airportLocation) {
    return {
      lat: airportLocation.lat,
      lng: airportLocation.lng,
      city: airportLocation.city,
      country: airportLocation.country,
      source: 'destination_airport_mapping',
    }
  }

  return getRecordCurrentPosition(record)
}