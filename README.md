# XiaoV2Board Vercel Theme

A modern XiaoV2Board user frontend inspired by Vercel Dashboard, built with Vue 3, Vite, Tailwind CSS and shadcn-vue.

## Stack

- Vue 3 + Vite
- Tailwind CSS + shadcn-vue-compatible design tokens
- Vue Router + Vuex
- Axios API client
- Lucide Vue icons
- ECharts
- Vue I18n

## Project layout

The source layout follows the EZ-Theme organization:

```text
src/
├── api/          # API modules
├── assets/       # Static assets and styles
├── components/  # Shared and UI components
├── composables/ # Vue composables
├── i18n/         # Locale messages
├── router/       # Vue Router
├── store/        # Vuex store
├── utils/        # Helpers
└── views/        # Page views
```

## Development

```bash
npm install
cp .env.example .env
npm run dev
```

## Production

Set `VITE_API_BASE_URL` to the XiaoV2Board API base URL (normally ending in `/api/v1`), then run:

```bash
npm run build
npm run preview
```

## API compatibility

The API modules are implemented against the supplied EZ-Theme API reference for XiaoV2Board. The Axios client sends the stored `auth_data` value in the `Authorization` header and serializes POST bodies as `application/x-www-form-urlencoded`, matching the XiaoV2Board request convention.

API response fields should be verified against the target panel before enabling production workflows.
