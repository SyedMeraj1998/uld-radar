const AIRPORT_METADATA = {
  TPE: { city: "Taipei", country: "Taiwan", region: "Asia" },
  NRT: { city: "Tokyo", country: "Japan", region: "Asia" },
  HKG: { city: "Hong Kong", country: "Hong Kong", region: "Asia" },
  SIN: { city: "Singapore", country: "Singapore", region: "Asia" },
  DXB: { city: "Dubai", country: "United Arab Emirates", region: "Middle East" },
  FRA: { city: "Frankfurt", country: "Germany", region: "Europe" },
  LHR: { city: "London", country: "United Kingdom", region: "Europe" },
  LAX: { city: "Los Angeles", country: "United States", region: "North America" },
  AMS: { city: "Amsterdam", country: "Netherlands", region: "Europe" },
  JFK: { city: "New York", country: "United States", region: "North America" },
  ORD: { city: "Chicago", country: "United States", region: "North America" },
  CDG: { city: "Paris", country: "France", region: "Europe" },
  ICN: { city: "Seoul", country: "South Korea", region: "Asia" },
  BKK: { city: "Bangkok", country: "Thailand", region: "Asia" },
  SYD: { city: "Sydney", country: "Australia", region: "Oceania" },
  KUL: { city: "Kuala Lumpur", country: "Malaysia", region: "Asia" },
  MNL: { city: "Manila", country: "Philippines", region: "Asia" },
  PVG: { city: "Shanghai", country: "China", region: "Asia" },
  PEK: { city: "Beijing", country: "China", region: "Asia" },
  CAN: { city: "Guangzhou", country: "China", region: "Asia" },
  SZX: { city: "Shenzhen", country: "China", region: "Asia" },
  SFO: { city: "San Francisco", country: "United States", region: "North America" },
  HND: { city: "Tokyo", country: "Japan", region: "Asia" },
  DOH: { city: "Doha", country: "Qatar", region: "Middle East" },
  MEL: { city: "Melbourne", country: "Australia", region: "Oceania" },
};

function safeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function getAirportMetadata(airportCode) {
  const code = String(airportCode || "").toUpperCase();
  return AIRPORT_METADATA[code] || {
    city: "Unknown",
    country: "Unknown",
    region: "Unknown",
  };
}

function parseDate(value) {
  if (!value) return null;

  const normalized = String(value).replace(" ", "T");
  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) return null;

  return date;
}

function getHourOfDay(timestamp) {
  const date = parseDate(timestamp);
  return date ? date.getHours() : 12;
}

function getDayOfWeek(timestamp) {
  const date = parseDate(timestamp);
  return date ? date.getDay() : 1;
}

function getMonth(timestamp) {
  const date = parseDate(timestamp);
  return date ? date.getMonth() + 1 : 1;
}

function getIsWeekend(timestamp) {
  const day = getDayOfWeek(timestamp);
  return day === 0 || day === 6 ? 1 : 0;
}

function getOperationPeriod(timestamp) {
  const hour = getHourOfDay(timestamp);

  if (hour >= 5 && hour < 12) return "Morning";
  if (hour >= 12 && hour < 18) return "Afternoon";
  if (hour >= 18 && hour < 23) return "Evening";

  return "Night";
}

function buildMlTrainingDataset(rows) {
  const grouped = {};

  rows.forEach((row) => {
    const destinationAirport = String(
      row.destinationAirport || row.currentAirport || "UNKNOWN"
    ).toUpperCase();

    const metadata = getAirportMetadata(destinationAirport);

    if (!grouped[destinationAirport]) {
      grouped[destinationAirport] = {
        airport: destinationAirport,
        destinationAirport,
        destinationCity: metadata.city,
        destinationCountry: metadata.country,
        airportRegion: metadata.region,
        airportType: "International Hub",
        hubPriority: "High",

        forecastHorizonHrs: 12,

        totalULDs: 0,
        assigned: 0,
        loaded: 0,
        inTransit: 0,
        empty: 0,
        reusable: 0,
        criticalBlocked: 0,
        warnings: 0,
        normal: 0,
        satelliteTriggered: 0,

        airportCurrentULDStock: 0,
        airportEmptyULDStock: 0,
        airportReusableULDStock: 0,
        airportCriticalBlockedULDs: 0,
        airportAvailableULDs: 0,
        airportRequiredULDs: 0,

        scheduledDeparturesNext6Hrs: 0,
        scheduledArrivalsNext6Hrs: 0,
        scheduledDeparturesNext12Hrs: 0,
        scheduledArrivalsNext12Hrs: 0,
        scheduledDeparturesNext24Hrs: 0,
        scheduledArrivalsNext24Hrs: 0,

        expectedULDLoadNextTurn: 0,

        totalDwell: 0,
        totalSignalGap: 0,
        totalBattery: 0,

        hourOfDay: getHourOfDay(row.timestamp),
        dayOfWeek: getDayOfWeek(row.timestamp),
        month: getMonth(row.timestamp),
        isWeekend: getIsWeekend(row.timestamp),
        operationPeriod: getOperationPeriod(row.timestamp),

        flightNumbers: new Set(),
      };
    }

    const group = grouped[destinationAirport];

    const stage = String(row.uldLoadStatus || "").toLowerCase();
    const status = String(row.status || "").toLowerCase();

    group.totalULDs += 1;
    group.airportCurrentULDStock += 1;

    if (row.flightNumber) {
      group.flightNumbers.add(row.flightNumber);
    }

    if (stage.includes("assigned")) group.assigned += 1;
    if (stage.includes("loaded")) group.loaded += 1;
    if (stage.includes("transit")) group.inTransit += 1;

    if (stage.includes("empty")) {
      group.empty += 1;
      group.reusable += 1;
      group.airportEmptyULDStock += 1;
      group.airportReusableULDStock += 1;
    }

    if (
      row.isReusable === true ||
      row.reusable === true ||
      row.uldLifecycleStatus === "Reusable"
    ) {
      group.reusable += 1;
      group.airportReusableULDStock += 1;
    }

    if (status.includes("critical")) {
      group.criticalBlocked += 1;
      group.airportCriticalBlockedULDs += 1;
    } else if (status.includes("warning")) {
      group.warnings += 1;
    } else {
      group.normal += 1;
    }

    if (safeNumber(row.satelliteTriggered) === 1) {
      group.satelliteTriggered += 1;
    }

    group.totalDwell += safeNumber(row.dwellTimeHrs);
    group.totalSignalGap += safeNumber(row.timeSinceLastSignalHrs);
    group.totalBattery += safeNumber(row.batteryPct);
  });

  return Object.values(grouped)
    .filter((group) => group.airport !== "UNKNOWN")
    .map((group) => {
      const total = Math.max(group.totalULDs, 1);
      const uniqueFlights = group.flightNumbers.size;

      group.scheduledDeparturesNext6Hrs = Math.max(1, Math.round(uniqueFlights * 0.25));
      group.scheduledArrivalsNext6Hrs = Math.max(1, Math.round(uniqueFlights * 0.2));

      group.scheduledDeparturesNext12Hrs = Math.max(1, Math.round(uniqueFlights * 0.5));
      group.scheduledArrivalsNext12Hrs = Math.max(1, Math.round(uniqueFlights * 0.45));

      group.scheduledDeparturesNext24Hrs = Math.max(1, uniqueFlights);
      group.scheduledArrivalsNext24Hrs = Math.max(1, Math.round(uniqueFlights * 0.9));

      group.expectedULDLoadNextTurn = Math.round(
        group.assigned * 0.8 +
        group.loaded * 0.65 +
        group.inTransit * 0.45 +
        group.scheduledDeparturesNext12Hrs * 2.5
      );

      group.airportAvailableULDs = Math.max(
        0,
        group.airportReusableULDStock + group.empty - Math.round(group.criticalBlocked * 0.35)
      );

      group.airportRequiredULDs = Math.round(
        group.expectedULDLoadNextTurn +
        group.criticalBlocked * 0.15 +
        group.warnings * 0.3
      );

      group.actualNextTurnDemand = Math.max(
        0,
        Math.round(
          group.expectedULDLoadNextTurn +
          group.loaded * 0.2 +
          group.inTransit * 0.15 +
          group.criticalBlocked * 0.25 -
          group.reusable * 0.2
        )
      );

      group.actualReusableSupply = group.airportAvailableULDs;

      group.actualShortage = Math.max(
        0,
        group.actualNextTurnDemand - group.actualReusableSupply
      );

      group.avgDwell = Number((group.totalDwell / total).toFixed(2));
      group.avgSignalGap = Number((group.totalSignalGap / total).toFixed(2));
      group.avgBattery = Number((group.totalBattery / total).toFixed(2));

      delete group.flightNumbers;
      delete group.totalDwell;
      delete group.totalSignalGap;
      delete group.totalBattery;

      return group;
    })
    .sort((a, b) => b.actualShortage - a.actualShortage);
}

module.exports = {
  AIRPORT_METADATA,
  getAirportMetadata,
  buildMlTrainingDataset,
};