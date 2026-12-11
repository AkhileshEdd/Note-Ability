# Note-Ability

An Android note-taking app for notes you actually come back to.

Most note apps are good at taking notes in and bad at bringing them back out, so ideas end up buried. Note-Ability brings old notes back on a schedule, clears out throwaway notes by itself, and turns what you write into one-tap actions. All of it runs on the phone, with no account.

## The gap it fills

| Problem people report | What popular apps do | Note-Ability |
|---|---|---|
| Notes go in and are never seen again (the “note graveyard”), which is especially hard for ADHD users | Keep, OneNote and Samsung Notes only resurface notes if you set a manual reminder. The ADHD apps that do resurface notes are task planners, not notebooks. | **Resurface**: every note comes back on a spaced schedule (1, 3, 7, 16, 35 and 90 days). Answer *Still useful*, *Not now*, *Done with it* or *Keep quiet*. |
| Clutter from temporary notes such as parking spots, door codes and shopping lists | You have to delete them by hand | **Lifespan**: give a note 1 hour, 1 day, 3 days, 1 week or 1 month and it moves itself to Trash. Quick capture has a one-tap *24h* switch. |
| Dates, numbers and links stay dead text | Mostly needs cloud AI or a premium tier | **Smart actions**: write “dentist friday 3:30pm”, a phone number, an email address or a link and you get *Add to calendar*, *Call*, *Email* or *Open* buttons. This is pattern matching on the phone; nothing is sent anywhere. |
| No links between notes (a common Keep complaint) | Only in power-user apps (Obsidian, Notion) | **`[[Links]]` and backlinks** in a simple app. Tapping a link to a note that doesn't exist yet creates it. |
| Sync problems, required accounts, privacy worries | Most apps need an account or the cloud | **Local only**: no account, no tracking. Back up to a JSON file and import it on another phone. |
| Capturing a thought takes too many taps | Open the app, tap new, type, go back | **Quick capture** at the top of the home screen: type and press enter, and it's saved. |

There's also an **Upcoming** view, which collects every note that mentions a future date and sorts them by that date, so a notes app can also work as a light planner. Checklists (`- [ ] item`) can be ticked off from inside the note, and each card shows progress such as `2/5`.

## Design

- **Typography:** an editorial serif (Instrument Serif) for titles, set against Inter for interface text, on warm paper tones with a single ember accent. Light and dark themes follow the system setting.
- **Home:** a large-title header with today's date, and a two-column grid of note cards, each with its own colour and pills for countdowns and dates. When notes are due, a dark **Resurface** card fans them out like a hand of cards. A frosted **capture bar** floats at the bottom: type and send, switch on ⏳ for a note that lasts 24 hours, or tap ＋ for a full note.
- **Note:** a full-page editor with a floating toolbar (checkbox, link, lifespan, colour). "Noticed in your note" shows tiles for detected dates, calls, emails and links. Checklists and connected notes appear as grouped lists. A bottom sheet holds colour, lifespan, resurfacing, archive and delete.
- **Resurface:** a stack of swipeable cards. Swipe right to keep and left for tomorrow, or use the round buttons for Later, Done and Silence.
- **Settings:** a privacy card with stats, plus grouped rows for backup, storage and how the app works.

Buttons respond to touch with a slight spring and haptic feedback.

## Running it

Requires Node 20+.

```bash
npm install
npm start            # then press "a" for an Android emulator or scan the QR code with Expo Go
npm test             # unit tests for the date parser, resurfacing, lifespan and backup logic
npm run typecheck
npx expo lint
```

### Building an Android APK

```bash
npx eas-cli@latest build --platform android --profile preview      # installable .apk
npx eas-cli@latest build --platform android --profile production   # .aab for the Play Store
```

Or build locally with Android Studio installed: `npx expo run:android`.

## Project layout

```
src/
  app/                 Expo Router screens (index, note/[id], review, settings)
  components/          NoteCard, ResurfaceHero, ui (Glass, PressableScale, Segmented, Sheet…)
  lib/                 pure logic, unit-tested
    extract.ts         dates and times, links, phones, emails, checklists, [[links]]
    resurface.ts       spaced resurfacing schedule
    lifespan.ts        self-destruct and Trash retention
    notes.ts           create, search, sort, backup and merge
  store/NotesProvider  state plus AsyncStorage persistence
  theme.ts             design tokens: colours, fonts, type scale, radii, shadows
```

Built with Expo SDK 58, React Native 0.88 and TypeScript.

## Ideas for next versions

- Notifications when notes are due to resurface, and a home-screen widget for quick capture
- A share target, so text and links shared from other apps become notes
- Optional encrypted sync between devices
- Voice capture with transcription done on the phone
