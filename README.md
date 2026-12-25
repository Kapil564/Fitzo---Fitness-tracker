# Fitness

**One simple app that shows how much you move every day and lets you record the walks, jogs, and runs you go on.**

Fitness brings daily step tracking and GPS route recording together on Android, so you don't need two apps. Everything stays on your device—no account, no backend, and no setup beyond permissions.

## Vision

v1 succeeds if a person can open the app, see today's steps, record a run with the screen off, and find that route on a map later.

### The problem

Step counts and recorded workouts answer different questions: *how active was I today*, and *where and how did I run*. Fitness v1 answers both in one place.

---

## Scope

| In v1 | Later |
| --- | --- |
| Daily steps and distance | Swimming |
| 7-day step chart, total, and average | Login and cloud sync |
| GPS recording for walk, jog, and run | Social feed, kudos, leaderboards |
| Distance goals: 5, 10, 21.1, and 42.2 km | Watch app |
| Map of past routes with details | All-day location tracking |
| Android | iOS |

---

## Features (4 Tabs)

1. **Today:** Daily steps, distance, and a goal ring.
2. **Week:** Bar chart of the last 7 days, with total and daily average.
3. **Record:** Choose walk, jog, or run, set an optional distance goal (5, 10, 21.1, or 42.2 km), then start, pause, and stop. Shows the live route, time, distance, and pace.
4. **Map:** All saved routes. Tap one to see its type, date, distance, moving time, and pace.

---

## Architecture & Tech Stack

- **App:** Expo (SDK 58) with TypeScript (strict) and Expo Router, using an Android development build.
- **Steps:** Android Health Connect.
- **Tracking:** `expo-location` and `expo-task-manager`, with a foreground notification for screen-off recording.
- **Map and charts:** `react-native-maps` and `react-native-gifted-charts` (plus Skia / vector icons where needed).
- **State & Storage:** Zustand + local SQLite (`expo-sqlite`) on the device with `activities` and `points` tables. No backend.

---

## 5-Step Plan

| Step | Work | Done when |
| --- | --- | --- |
| 1 | Project setup and four empty tabs | The development build runs on the phone |
| 2 | Record screen with live map | A run tracks correctly with the screen off |
| 3 | Save activities and Map screen | Routes still show after a restart |
| 4 | Today and Week screens | Numbers match the phone's health app |
| 5 | Distance goals, empty states, and polish | Goals update live and nothing crashes without data |

---

## Risks & Mitigations

| Risk | How to handle it |
| --- | --- |
| Android stops background tracking | Use a foreground service and test early on a real phone |
| GPS noise inflates distance | Ignore inaccurate points and compare with a known distance |
| Health Connect has no step data | Connect a source app and show a clear empty state |
| Battery drain on long runs | Tune the GPS update interval and test a long session |

---

## Development Commands

```bash
npm install
npx expo start
npm run typecheck   # tsc --noEmit
npm run lint        # expo lint
npm test            # jest
```

Because v1 uses native modules (Health Connect, background location, maps, SQLite), build and run on Android via an Expo development build (`npx expo run:android` or `eas build --profile development`).
