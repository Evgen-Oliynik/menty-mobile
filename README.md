# menty-mobile

The Menty 2.0 app for iOS and Android: Expo (SDK 58), Expo Router, TypeScript.

## Install

Needs Node 22.13 or newer and pnpm (the version in `packageManager`).

```sh
pnpm install --frozen-lockfile
```

## Run

The app runs in [Expo Go](https://expo.dev/go) while it has no custom native code.

### iOS simulator (macOS)

1. Install Xcode, then an iOS simulator runtime (Xcode → Settings → Components).
2. `pnpm start`, then press `i` (or `pnpm ios`). Expo CLI boots a simulator and installs Expo Go.

### Android emulator

1. Install Android Studio, then create a virtual device (Device Manager → Create device).
2. Set `ANDROID_HOME` (macOS default: `~/Library/Android/sdk`) and start the virtual device.
3. `pnpm start`, then press `a` (or `pnpm android`).

## Check

| Command          | What it runs                                                                    |
| ---------------- | ------------------------------------------------------------------------------- |
| `pnpm typecheck` | `tsc --noEmit`                                                                  |
| `pnpm lint`      | ESLint with `--max-warnings=0`, then `prettier --check .` (`pnpm format` fixes) |
| `pnpm test`      | Jest (`jest-expo`) with React Native Testing Library                            |

Add a dependency with `pnpm exec expo install <name>`, which picks the version that matches the SDK.

## Layout

- `src/app/`: screens and layouts (Expo Router). Every file here is a route, so tests live outside it.
- `src/ui/`: the shared components (`Screen`, `Button`, `OptionRow`, `Tile`, `QuizHeader`) and their icons.
- `src/theme/`: `theme` holds every colour, type style, spacing and radius. Components use nothing else.
- `src/i18n/`: all copy is in `en.json`. Lint rejects a raw string inside `<Text>` (`lint/no-raw-text.js`).
