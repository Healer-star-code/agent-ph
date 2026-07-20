# AGENTS.md

This file provides guidance to the AI agent when working with code in this repository.

## Expo

This project uses Expo SDK 57 (very new). Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code - older Expo APIs will be wrong.

## Commands

- `npm start` - Expo dev server (`expo start`)
- `npm run android` / `npm run ios` / `npm run web` - launch on a platform
- `npx expo export --platform web --output-dir dist` - build web bundle for deployment
- No test or lint scripts are configured. Do not run `npm test`.

## Backend (Super-King / pi server)

The app talks to a Super-King server (`pi server`) at `http://192.168.157.117:3000`. The integration layer is `src/api/piApi.ts` - it uses direct `fetch` for REST and `react-native-sse` (native) / browser `EventSource` (web) for SSE streaming. No SDK package is used; the npm `@earendil-works/super-king-sdk-js` does not exist on public registries.

When deployed (Docker + Nginx on port 81), the app uses relative URLs and Nginx reverse-proxies API requests to `localhost:3000`. `detectApiBase()` in `piApi.ts` handles this automatically.

Key endpoints: `POST /sessions`, `GET /sessions/:id/messages`, `POST /sessions/:id/prompt`, `GET /sessions/:id/events` (SSE).

## Deployment

- Docker container `pi-mobile` on port 81, Nginx reverse proxy to pi server on 3000
- Web version (`v6_web`) runs in container `v6_web` on port 80
- `nginx.conf` has SSE-specific settings (`proxy_buffering off`, `gzip off`, `client_max_body_size 50m`)
- Deploy: `npx expo export --platform web --output-dir dist` then SCP + `docker build` + `docker run`

## Servers

| 服务器 | IP | 用途 |
|--------|-----|------|
| 正式服 | 192.168.157.117 | 生产部署 |
| 测试服 | 192.168.157.118 | 测试使用 |

- 账号: `yuxing`，密码: `root`
- 提权 `su` 密码: `root`

## Code style

- TypeScript strict mode (`tsconfig.json`).
- User-facing UI strings are in Chinese (app name: 超级小金).
- State management uses Zustand (`src/store/chatStore.ts`), not Redux/Context.
- No navigation library - `App.tsx` switches pages via local `useState`. Do not add react-navigation without discussing first.
- SSE event handling is in `subscribeToSession()` inside the store - shared by `sendMessage` and `regenerateLastMessage`.
- File uploads use `useRef` for base64 data (not React state) to avoid browser freeze on large files.
