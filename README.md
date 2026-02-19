# FlightFinder

FlightFinder to metawyszukiwarka lotów inspirowana Skyscanner / Google Flights / Momondo.

## Co potrafi aplikacja

- end-user sam wybiera lotnisko wylotu (bez narzuconego domyślnego lotniska),
- wyszukiwanie w zakresie dat (`od` – `do`), domyślnie od 1. dnia do ostatniego dnia bieżącego miesiąca,
- sortowanie wyników po cenie (rosnąco / malejąco),
- lista wyników zawiera linię lotniczą, numer lotu, cenę, datę i źródło oferty,
- agregacja wyników z wielu providerów i deduplikacja ofert.

## Źródła danych (API)

Aplikacja ma architekturę „multi-provider” i może agregować dane z kilku źródeł naraz:

- **Ryanair (public API)** – działa od razu,
- **Skyscanner API** – przez własny backend proxy,
- **Kiwi/Tequila API** – przez własny backend proxy,
- **Amadeus API** – przez własny backend proxy.

> Dlaczego proxy? Większość komercyjnych API lotniczych wymaga kluczy API/OAuth i nie powinna być wołana bezpośrednio ze statycznego frontendu.

W `app.js` w obiekcie `providerConfig` ustaw adresy swoich endpointów proxy:

```js
const providerConfig = {
  skyscannerProxy: "https://twoj-backend/api/skyscanner",
  kiwiProxy: "https://twoj-backend/api/kiwi",
  amadeusProxy: "https://twoj-backend/api/amadeus",
};
```

Każdy endpoint proxy powinien zwracać JSON w formacie:

```json
{
  "flights": [
    {
      "id": "string",
      "airline": "LOT",
      "flightNumber": "LO381",
      "originCode": "WAW",
      "originName": "Warsaw Chopin Airport",
      "destinationCode": "CDG",
      "destinationName": "Paris Charles de Gaulle Airport",
      "destinationCountry": "France",
      "destinationCountryCode": "FR",
      "departureDate": "2026-03-10",
      "price": 479.99,
      "currency": "PLN",
      "bookingUrl": "https://..."
    }
  ]
}
```

## Uruchomienie lokalne

```bash
python -m http.server 8080
```

Następnie otwórz `http://localhost:8080`.

## Szybki deploy na GitHub Pages

1. Wypchnij kod do repozytorium na GitHubie (gałąź `main`).
2. Wejdź w repo: **Settings → Pages**.
3. W sekcji **Build and deployment** ustaw:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main`
   - **Folder**: `/ (root)`
4. Kliknij **Save**.
5. Po 1–2 minutach aplikacja będzie dostępna pod adresem:
   - `https://<twoj-login>.github.io/flightfinder/`
