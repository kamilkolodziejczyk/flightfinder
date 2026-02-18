const flights = [
  {
    id: 1,
    origin: "WAW",
    originName: "Warszawa Chopina",
    destination: "LIS",
    destinationName: "Lizbona",
    country: "Portugalia",
    countryCode: "PT",
    date: "2026-03-09",
    price: 489,
  },
  {
    id: 2,
    origin: "WAW",
    originName: "Warszawa Chopina",
    destination: "MAD",
    destinationName: "Madryt",
    country: "Hiszpania",
    countryCode: "ES",
    date: "2026-03-11",
    price: 352,
  },
  {
    id: 3,
    origin: "KRK",
    originName: "Kraków Balice",
    destination: "FCO",
    destinationName: "Rzym",
    country: "Włochy",
    countryCode: "IT",
    date: "2026-03-14",
    price: 299,
  },
  {
    id: 4,
    origin: "KRK",
    originName: "Kraków Balice",
    destination: "ATH",
    destinationName: "Ateny",
    country: "Grecja",
    countryCode: "GR",
    date: "2026-03-18",
    price: 415,
  },
  {
    id: 5,
    origin: "GDN",
    originName: "Gdańsk im. Lecha Wałęsy",
    destination: "OSL",
    destinationName: "Oslo",
    country: "Norwegia",
    countryCode: "NO",
    date: "2026-03-10",
    price: 225,
  },
  {
    id: 6,
    origin: "GDN",
    originName: "Gdańsk im. Lecha Wałęsy",
    destination: "CDG",
    destinationName: "Paryż",
    country: "Francja",
    countryCode: "FR",
    date: "2026-03-19",
    price: 390,
  },
  {
    id: 7,
    origin: "WRO",
    originName: "Wrocław Strachowice",
    destination: "DUB",
    destinationName: "Dublin",
    country: "Irlandia",
    countryCode: "IE",
    date: "2026-03-13",
    price: 279,
  },
  {
    id: 8,
    origin: "WRO",
    originName: "Wrocław Strachowice",
    destination: "BER",
    destinationName: "Berlin",
    country: "Niemcy",
    countryCode: "DE",
    date: "2026-03-16",
    price: 180,
  },
  {
    id: 9,
    origin: "POZ",
    originName: "Poznań Ławica",
    destination: "PRG",
    destinationName: "Praga",
    country: "Czechy",
    countryCode: "CZ",
    date: "2026-03-17",
    price: 210,
  },
  {
    id: 10,
    origin: "POZ",
    originName: "Poznań Ławica",
    destination: "CPH",
    destinationName: "Kopenhaga",
    country: "Dania",
    countryCode: "DK",
    date: "2026-03-20",
    price: 335,
  },
];

const europeCountryCodes = new Set([
  "PT",
  "ES",
  "IT",
  "GR",
  "NO",
  "FR",
  "IE",
  "DE",
  "CZ",
  "DK",
]);

const form = document.querySelector("#search-form");
const originSelect = document.querySelector("#origin");
const startDateInput = document.querySelector("#start-date");
const endDateInput = document.querySelector("#end-date");
const sortOrderSelect = document.querySelector("#sort-order");
const summary = document.querySelector("#summary");
const resultsList = document.querySelector("#results");

initializeForm();

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const criteria = {
    origin: originSelect.value,
    startDate: startDateInput.value,
    endDate: endDateInput.value,
    sortOrder: sortOrderSelect.value,
  };

  if (new Date(criteria.startDate) > new Date(criteria.endDate)) {
    summary.textContent = "Data początkowa nie może być późniejsza niż data końcowa.";
    renderResults([]);
    return;
  }

  const matchingFlights = filterFlights(criteria);
  renderResults(matchingFlights);
});

function initializeForm() {
  const origins = Array.from(
    new Map(flights.map((flight) => [flight.origin, flight.originName])).entries(),
  );

  origins.forEach(([code, name]) => {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = `${name} (${code})`;
    originSelect.appendChild(option);
  });

  const dates = flights.map((flight) => flight.date);
  const minDate = dates.reduce((min, date) => (date < min ? date : min), dates[0]);
  const maxDate = dates.reduce((max, date) => (date > max ? date : max), dates[0]);

  startDateInput.min = minDate;
  endDateInput.min = minDate;
  startDateInput.max = maxDate;
  endDateInput.max = maxDate;

  startDateInput.value = minDate;
  endDateInput.value = maxDate;

  renderResults([]);
}

function filterFlights({ origin, startDate, endDate, sortOrder }) {
  const filtered = flights.filter((flight) => {
    const dateInRange = flight.date >= startDate && flight.date <= endDate;
    const originMatch = flight.origin === origin;

    const destinationInEurope = europeCountryCodes.has(flight.countryCode);

    return dateInRange && originMatch && destinationInEurope;
  });

  return filtered.sort((a, b) => {
    const direction = sortOrder === "desc" ? -1 : 1;
    return (a.price - b.price) * direction;
  });
}

function renderResults(results) {
  resultsList.innerHTML = "";

  if (!results.length) {
    summary.textContent = "Brak lotów spełniających kryteria.";
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent =
      "Zmień lotnisko lub zakres dat, aby zobaczyć dostępne połączenia w Europie.";
    resultsList.appendChild(empty);
    return;
  }

  summary.textContent = `Znaleziono ${results.length} loty. Destynacje: dowolne miasta europejskie.`;

  for (const flight of results) {
    const item = document.createElement("li");
    item.className = "result-card";
    item.innerHTML = `
      <h3>${flight.origin} → ${flight.destination} (${flight.destinationName})</h3>
      <p class="result-meta">Wylot: ${formatDate(flight.date)} • ${flight.country}</p>
      <p class="price">${flight.price} PLN</p>
    `;
    resultsList.appendChild(item);
  }
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium" }).format(date);
}
