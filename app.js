const origins = [
  { code: "WAW", name: "Warsaw Chopin Airport (WAW)" },
  { code: "KRK", name: "Kraków Airport (KRK)" },
  { code: "GDN", name: "Gdańsk Airport (GDN)" },
  { code: "WRO", name: "Wrocław Airport (WRO)" },
  { code: "POZ", name: "Poznań Airport (POZ)" },
  { code: "VIE", name: "Vienna Airport (VIE)" },
  { code: "BER", name: "Berlin Brandenburg Airport (BER)" },
  { code: "PRG", name: "Václav Havel Airport Prague (PRG)" },
  { code: "BUD", name: "Budapest Airport (BUD)" },
  { code: "CDG", name: "Paris Charles de Gaulle Airport (CDG)" },
  { code: "AMS", name: "Amsterdam Airport Schiphol (AMS)" },
  { code: "FCO", name: "Rome Fiumicino Airport (FCO)" },
  { code: "MAD", name: "Adolfo Suárez Madrid–Barajas Airport (MAD)" },
  { code: "LIS", name: "Lisbon Airport (LIS)" },
  { code: "OSL", name: "Oslo Airport (OSL)" },
  { code: "CPH", name: "Copenhagen Airport (CPH)" },
  { code: "DUB", name: "Dublin Airport (DUB)" },
  { code: "ATH", name: "Athens International Airport (ATH)" },
];

const europeCountryCodes = new Set([
  "AL", "AD", "AT", "BY", "BE", "BA", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR",
  "DE", "GR", "HU", "IS", "IE", "IT", "XK", "LV", "LI", "LT", "LU", "MT", "MD", "MC",
  "ME", "NL", "MK", "NO", "PL", "PT", "RO", "SM", "RS", "SK", "SI", "ES", "SE", "CH",
  "UA", "GB", "VA",
]);

const providerConfig = {
  skyscannerProxy: "",
  kiwiProxy: "",
  amadeusProxy: "",
};

const providers = [
  {
    key: "ryanair",
    label: "Ryanair (public API)",
    enabled: true,
    search: fetchRyanairFlights,
  },
  {
    key: "skyscanner",
    label: "Skyscanner API (proxy backend)",
    enabled: Boolean(providerConfig.skyscannerProxy),
    search: (criteria) => fetchProxyFlights(criteria, providerConfig.skyscannerProxy, "skyscanner"),
  },
  {
    key: "kiwi",
    label: "Kiwi/Tequila API (proxy backend)",
    enabled: Boolean(providerConfig.kiwiProxy),
    search: (criteria) => fetchProxyFlights(criteria, providerConfig.kiwiProxy, "kiwi"),
  },
  {
    key: "amadeus",
    label: "Amadeus API (proxy backend)",
    enabled: Boolean(providerConfig.amadeusProxy),
    search: (criteria) => fetchProxyFlights(criteria, providerConfig.amadeusProxy, "amadeus"),
  },
];

const form = document.querySelector("#search-form");
const originSelect = document.querySelector("#origin");
const startDateInput = document.querySelector("#start-date");
const endDateInput = document.querySelector("#end-date");
const sortOrderSelect = document.querySelector("#sort-order");
const summary = document.querySelector("#summary");
const providerInfo = document.querySelector("#provider-info");
const resultsList = document.querySelector("#results");

initializeForm();

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const criteria = {
    origin: originSelect.value,
    startDate: startDateInput.value,
    endDate: endDateInput.value,
    sortOrder: sortOrderSelect.value,
  };

  if (!criteria.origin || !criteria.startDate || !criteria.endDate) {
    summary.textContent = "Uzupełnij lotnisko i zakres dat.";
    return;
  }

  if (new Date(criteria.startDate) > new Date(criteria.endDate)) {
    summary.textContent = "Data początkowa nie może być późniejsza niż data końcowa.";
    renderResults([]);
    return;
  }

  await loadFlights(criteria);
});

function initializeForm() {
  for (const origin of origins) {
    const option = document.createElement("option");
    option.value = origin.code;
    option.textContent = origin.name;
    originSelect.appendChild(option);
  }

  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  startDateInput.value = toDateInput(firstDay);
  endDateInput.value = toDateInput(lastDay);

  renderProviderInfo();
  renderResults([]);
}

function renderProviderInfo() {
  const active = providers.filter((provider) => provider.enabled).map((provider) => provider.label);
  const inactive = providers.filter((provider) => !provider.enabled).map((provider) => provider.label);

  if (!active.length) {
    providerInfo.textContent = "Brak aktywnych źródeł cen lotów. Włącz co najmniej jedno API.";
    return;
  }

  providerInfo.textContent = `Aktywne źródła: ${active.join(", ")}. ${
    inactive.length
      ? `Źródła wymagające konfiguracji backend proxy: ${inactive.join(", ")}.`
      : ""
  }`;
}

async function loadFlights(criteria) {
  const activeProviders = providers.filter((provider) => provider.enabled);

  if (!activeProviders.length) {
    summary.textContent = "Brak aktywnych providerów API. Skonfiguruj źródła lotów.";
    renderResults([]);
    return;
  }

  renderLoadingState(activeProviders.length);

  const settled = await Promise.allSettled(
    activeProviders.map(async (provider) => {
      const flights = await provider.search(criteria);
      return flights.map((flight) => ({ ...flight, source: provider.label }));
    }),
  );

  const merged = [];
  const failures = [];

  settled.forEach((result, index) => {
    if (result.status === "fulfilled") {
      merged.push(...result.value);
    } else {
      failures.push(activeProviders[index].label);
    }
  });

  const uniqueFlights = deduplicateFlights(merged).filter((flight) =>
    europeCountryCodes.has(flight.destinationCountryCode),
  );
  const sortedFlights = sortFlightsByPrice(uniqueFlights, criteria.sortOrder);

  renderResults(sortedFlights, failures, activeProviders.length);
}

async function fetchRyanairFlights({ origin, startDate, endDate }) {
  const params = new URLSearchParams({
    departureAirportIataCode: origin,
    outboundDepartureDateFrom: startDate,
    outboundDepartureDateTo: endDate,
    market: "pl-pl",
    language: "pl",
    offset: "0",
    limit: "200",
  });

  const response = await fetch(
    `https://www.ryanair.com/api/farfnd/v4/oneWayFares?${params.toString()}`,
  );

  if (!response.ok) {
    throw new Error(`Ryanair API: HTTP ${response.status}`);
  }

  const payload = await response.json();
  const fares = payload.fares ?? [];

  return fares
    .map((fare, index) => normalizeRyanairFare(fare, index + 1, origin))
    .filter(Boolean);
}

function normalizeRyanairFare(fare, fallbackId, fallbackOriginCode) {
  const outbound = fare.outbound ?? {};
  const departureAirport = outbound.departureAirport ?? fare.departureAirport ?? fare.origin ?? {};
  const arrivalAirport = outbound.arrivalAirport ?? fare.arrivalAirport ?? fare.destination ?? {};
  const price = outbound.price ?? fare.price ?? {};

  const amount = Number(price.value ?? price.amount ?? price.valueMainUnit ?? NaN);
  if (!Number.isFinite(amount)) {
    return null;
  }

  return {
    id: outbound.flightNumber ?? `RYR-${fallbackId}`,
    airline: "Ryanair",
    flightNumber: outbound.flightNumber ?? "N/A",
    originCode: departureAirport.iataCode ?? fallbackOriginCode,
    originName: departureAirport.name ?? fallbackOriginCode,
    destinationCode: arrivalAirport.iataCode ?? "---",
    destinationName: arrivalAirport.name ?? "Nieznana destynacja",
    destinationCountry: arrivalAirport.countryName ?? "Nieznany kraj",
    destinationCountryCode: arrivalAirport.countryCode ?? "",
    departureDate: (outbound.departureDate ?? fare.departureDate ?? "").slice(0, 10),
    price: amount,
    currency: price.currencyCode ?? fare?.summary?.currencyCode ?? "EUR",
    bookingUrl: "https://www.ryanair.com/",
  };
}

async function fetchProxyFlights(criteria, endpoint, providerName) {
  if (!endpoint) {
    return [];
  }

  const params = new URLSearchParams({
    origin: criteria.origin,
    startDate: criteria.startDate,
    endDate: criteria.endDate,
  });

  const response = await fetch(`${endpoint}?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`${providerName} proxy: HTTP ${response.status}`);
  }

  const payload = await response.json();
  const flights = payload.flights ?? [];

  return flights.map((flight, index) => normalizeProxyFlight(flight, providerName, index + 1)).filter(Boolean);
}

function normalizeProxyFlight(flight, providerName, fallbackId) {
  const price = Number(flight.price);
  if (!Number.isFinite(price)) {
    return null;
  }

  return {
    id: flight.id ?? `${providerName}-${fallbackId}`,
    airline: flight.airline ?? providerName,
    flightNumber: flight.flightNumber ?? "N/A",
    originCode: (flight.originCode ?? "").toUpperCase(),
    originName: flight.originName ?? flight.originCode ?? "",
    destinationCode: (flight.destinationCode ?? "").toUpperCase(),
    destinationName: flight.destinationName ?? "Nieznana destynacja",
    destinationCountry: flight.destinationCountry ?? "Nieznany kraj",
    destinationCountryCode: (flight.destinationCountryCode ?? "").toUpperCase(),
    departureDate: (flight.departureDate ?? "").slice(0, 10),
    price,
    currency: flight.currency ?? "EUR",
    bookingUrl: flight.bookingUrl ?? "",
  };
}

function deduplicateFlights(flights) {
  const seen = new Set();
  const output = [];

  for (const flight of flights) {
    const key = [
      flight.airline,
      flight.flightNumber,
      flight.originCode,
      flight.destinationCode,
      flight.departureDate,
      flight.price,
      flight.currency,
    ].join("|");

    if (!seen.has(key)) {
      seen.add(key);
      output.push(flight);
    }
  }

  return output;
}

function sortFlightsByPrice(flights, sortOrder) {
  const direction = sortOrder === "desc" ? -1 : 1;
  return [...flights].sort((a, b) => (a.price - b.price) * direction);
}

function renderLoadingState(providerCount) {
  summary.textContent = `Wyszukuję loty w ${providerCount} źródłach...`;
  resultsList.innerHTML = "";

  const loading = document.createElement("li");
  loading.className = "empty";
  loading.textContent = "Ładuję wyniki...";
  resultsList.appendChild(loading);
}

function renderResults(results, failures = [], providerCount = 0) {
  resultsList.innerHTML = "";

  if (!results.length) {
    summary.textContent = failures.length
      ? `Brak wyników. Błędy providerów: ${failures.join(", ")}.`
      : "Brak lotów dla wybranych kryteriów.";

    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent =
      "Brak połączeń dla wybranego lotniska i zakresu dat. Zmień kryteria albo podłącz dodatkowe API providerów.";
    resultsList.appendChild(empty);
    return;
  }

  const failureText = failures.length ? ` Nieudane źródła: ${failures.join(", ")}.` : "";
  summary.textContent = `Znaleziono ${results.length} lotów z ${providerCount} źródeł, posortowanych po cenie.${failureText}`;

  for (const flight of results) {
    const item = document.createElement("li");
    item.className = "result-card";

    const bookingLink = flight.bookingUrl
      ? `<a class="booking-link" href="${flight.bookingUrl}" target="_blank" rel="noreferrer">Przejdź do rezerwacji</a>`
      : "";

    item.innerHTML = `
      <h3>${flight.originCode} → ${flight.destinationCode} (${flight.destinationName})</h3>
      <p class="result-meta">${formatDate(flight.departureDate)} • ${flight.destinationCountry}</p>
      <p class="result-meta">Linia lotnicza: <strong>${flight.airline}</strong> • Lot: ${flight.flightNumber}</p>
      <p class="result-meta">Źródło: ${flight.source ?? "n/d"}</p>
      <p class="price">${flight.price.toFixed(2)} ${flight.currency}</p>
      ${bookingLink}
    `;

    resultsList.appendChild(item);
  }
}

function toDateInput(date) {
  return date.toISOString().slice(0, 10);
}

function formatDate(dateString) {
  if (!dateString) {
    return "Brak daty";
  }

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return "Brak daty";
  }

  return new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium" }).format(date);
}
