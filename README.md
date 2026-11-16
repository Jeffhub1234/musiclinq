# Musiclinq

Find den musiker du mangler. Eller bliv fundet.

Én kodebase (Expo + Expo Router) til iPhone, Android og web. Backend i Supabase.
Alle beslutninger om, hvad platformen skal kunne, står i [SPEC.md](SPEC.md).

## Kom i gang

```bash
npm install
npx expo start
```

- Tryk `w` for web, eller scan QR-koden med Expo Go på telefonen.
- Nøglerne til Supabase ligger i `.env` (kun offentlige nøgler).

## Database

SQL-filerne i `supabase/migrations/` køres i rækkefølge i Supabase → SQL Editor.

## Tjek før commit

```bash
npx tsc --noEmit
npx expo lint
```
