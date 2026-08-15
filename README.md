# Bot z komendą `/invites`

1. Skopiuj `.env.example` jako `.env` i wpisz dane bota.
2. Uruchom `npm install`.
3. Uruchom `npm start`.

Bot dodaje lub aktualizuje tylko komendę `/invites` na serwerze z `GUILD_ID` — nie zastępuje pozostałych komend tego samego bota. Liczy wejścia, wyjścia i nowe konta (młodsze niż 7 dni). Bot musi mieć uprawnienie **Zarządzanie zaproszeniami**, a w panelu deweloperskim musi mieć włączony Server Members Intent.
