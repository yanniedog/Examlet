# Examlet Android: interaction design (mobile interaction designer)

One recommendation. Same web code as a PWA, then a Trusted Web Activity. Desktop uses the same rules.

## 1. Core concept: "the answer sheet"

The app is an exam booklet with an answer sheet, not a feed of cards. Three parts, on every question screen:

- **Stem (top, scrolls).** Question text in the system serif (`ui-serif`, Noto Serif on Android). It reads like paper.
- **Bubbles (bottom, fixed, thumb zone).** Options are full-width rows, each led by an OMR-style oval. Choosing one
  fills the oval with ink. Rows are at least 56dp tall, stacked from the bottom edge up.
  Over 55% of screen height, options join the scroll and a "Jump to answers" chip pins at the bottom.
- **Margin (thin vertical rule at the trailing edge).** The session's spine: one tick per question. Answered ticks
  are inked, the flagged tick has a notch, the current one is wider. In timed modes a hollow **pace marker** slides
  down the margin at 96 s per item, so "ahead or behind" is a position, not a sum. This replaces a navigator panel
  and a progress bar. Left-handed setting moves it to the leading edge.

Interactions (each gesture has a visible tap equivalent):

| Job | Tap | Gesture | Haptic |
| --- | --- | --- | --- |
| Answer (revision, daily) | Tap a bubble: reveals at once, as on web | none | 10 ms tick on select |
| Answer (timed) | Tap a bubble; tap another to change | none | 10 ms tick |
| Next / previous | Bottom bar arrows | Horizontal swipe on the stem, starting at least 32dp from either edge (keeps Android back gesture free) | none |
| Flag | Flag button in the bottom bar | Double-tap the question number | two short pulses |
| Strike out an option (proposed, add to web too) | "Cross out" in the option's long-press menu | Long-press a bubble | 20 ms |
| Navigator | Tap the margin: full-height sheet of numbered bubbles, filter "Flagged / Unanswered" | Drag along the margin to scrub; the number floats beside the thumb, release to jump | tick per question passed |
| Lab values | "Labs" in the bottom bar | Swipe up from the bottom bar | none |
| Submit | Last question shows "Submit 50 answers"; confirm sheet with unanswered and flagged counts | none | one firm pulse |

- **Bottom bar** (in thumb reach, 4 items max): Previous, Flag (timed only), Labs, Next. Overflow (three dots) holds
  Report a problem, Pause, Text size.
- **Lab values**: half-height bottom sheet with search at the bottom of the sheet (thumb reach). The stem stays
  visible above it. Drag up for full height.
- **Timer**: remaining time in tabular figures at the top of the margin, small. Tap to hide the numbers (the pace
  marker stays). One pulse and a polite live-region message at 30 min, 5 min, 0. No ticking animation.
- **Session safety**: Wake Lock while timed; Android back opens Pause, never exits; `localStorage` save per tap.
- **Haptics**: Vibration API, one on/off setting in You. Never the only signal.

### StAMPS rehearsal on one phone

- **Reading**: scenario fills the screen, timer large at the bottom (5 min reading, then answer phase). Screen stays
  awake. "Record" is a single 72dp button at the bottom centre; recording shows a filled red oval plus the word
  "Recording" and "Stays on this phone". Audio is a blob kept in memory only, gone when the page closes; playback and
  Delete beside it. Nothing uploads.
- **Hand over**: "Hand to examiner" button. The next screen is a privacy curtain: "Examiner: hold to open" (press and
  hold 1 s, so the candidate cannot glance in). Examiner view: script, neutral probes, big timer with
  Reading/Answer toggle, then score each domain on the bank's 0 to 7 scale (eight bubbles, built from `scale.min` to `scale.max` in `content/stamps/scenarios.json`) at the bottom; anchors expand under each domain.
  "Hand back" shows the candidate their scores against the anchors.
- **Remote examiner**: "Send to examiner" opens the share sheet (Web Share API) with the examiner link; you talk
  over your own call.
- **Circuit**: 8 scenarios back to back, 8 ticks on the margin.

## 2. Information architecture

No tab bar of five sections. Three places, one exam context:

- **Desk** (home): countdown line ("AKT · 27 days"), one thumb-zone button (Continue, or Today's plan with time
  cost), modes as a short list.
- **Shelf** (exam switcher): a bottom sheet opened by tapping the exam name at the top of the Desk. Search-first, input
  at the bottom of the sheet. Above it: pinned exams, then recents. Results group by Country > Institution > Unit >
  Year, shown as a breadcrumb ("Australia / Deakin / BUS101 / 2015 S2"), each segment tappable to widen. Never a list
  of thousands; never a browse-all page as the entry point.
- **You**: readiness, history, calendar, plan and sign-in, settings, about and legal.

Scaling rules:
- Current exam stored as `examlet:v1:exam`; pins as `examlet:v1:pins` (max 8). On device only.
- Country default comes from `navigator.language`, no geolocation.
- Stable deep links (`/x/<exam-id>`, `/x/<inst>/<unit>/<year>`) open straight into an exam or set.
- University sets: a unit page is a year strip (horizontal chips, newest first) and the sets for that year, each with
  a count and one Start button. Each item carries a one-line provenance in mono ("Deakin · BUS101 · 2015 S2"),
  tappable to filter. Copyright handling never shows.
- Calendar: pinned exams by date, "Add to calendar" (.ics built on device). Full catalogue via Shelf search.

## 3. First run

- No splash text, carousel, tagline or sign-up wall.
- First screen is the Shelf, open and full height: the search field focused at the bottom, keyboard up, and above it
  the live exams as large chips: "RACGP AKT", "RACGP KFP", "ACRRM StAMPS" (later: top units for the user's country).
  Heading: "Which exam?" (2 words). Nothing else.
- Tapping AKT opens question 1 of the free five. One tap to answering. KFP and StAMPS need a free preview
  route first (KFP is sign-in gated today); until one exists their chips open their hub.
- After question 5: results line, then "Continue with Google" to keep going. Sign-in is asked for only when it unlocks
  something.
- Every later launch: straight to the Desk, or to the paused question if a session is open (zero taps).
- Install prompt: once, after the second session, as one row on the Desk.

## 4. Visual language

- **Idea: printed exam paper.** Paper ground, ink type, hairline rules, no cards or shadows. Corners 2px; the
  answer oval is the only round shape.
- **Type**: system stack only (RB-3.2). Stems and explanations in `ui-serif`; UI in system sans; numbers (timer,
  scores, countdown, question numbers) in `ui-monospace` with tabular figures. Stem 18sp, line height 1.55;
  user text size setting up to 200% without loss.
- **Colour** (tokens, light/dark pairs; check all with axe in both):
  - Light: paper `#F3F0E8`, ink `#16181D`, ink-2 `#4A4F5A`, rule `#D6D1C4`, accent ballpoint blue `#1F3FA6` (actions,
    filled ovals, margin progress).
  - Dark: graphite `#121316`, chalk `#E7E3D9`, rule `#33353B`, accent `#9DB2FF`.
  - good/bad/warn stay feedback only, always with a word ("Correct", "Answer: C").
- **Shape**: ovals for choices, notches for flags, ticks for progress. The margin rule is the one recurring line.
- **Motion**: oval fills from centre (120 ms, transform/opacity); question change slides 12dp and fades (160 ms);
  sheets rise (200 ms). Nothing loops. `prefers-reduced-motion`: all of it becomes instant.
- **Mark**: **one filled answer oval on a ruled line**, slightly off-centre with a small pencil overrun, as if
  marked by hand. Lowercase "examlet" in system sans to its right. Adaptive icon: ink oval on paper, accent rule.
  Reads as "answered"; no brain, shield, mortarboard or spark.
- **Accessibility**: WCAG 2.2 AA; 48dp targets; 2px accent focus ring; options are a radio group; margin ticks
  are labelled buttons ("Question 12, answered, flagged"); the navigator sheet is the non-drag alternative (2.5.7).

## 5. Screens (purpose; max words of UI copy, excluding content)

| Screen | Purpose | Max words |
| --- | --- | --- |
| Shelf (first run and switcher) | Pick or find an exam | 6 |
| Desk | Start or continue for the current exam | 30 |
| Question | Answer one item | 12 |
| Navigator sheet | Jump to any question | 6 |
| Lab values sheet | Look up a reference range | 4 |
| Submit sheet | Confirm submit with counts | 15 |
| Results | Score, by area, the next step with time cost | 35 |
| Review | Item with answer, explanation, About panel | 8 |
| About this question (collapsed) | Sources, review note and date, Report | 10 + content |
| Report a problem | Send an error report | 20 |
| KFP case | Select n, then feedback | 12 |
| Shadow Sitting | Window, start, results date | 25 |
| StAMPS list | Choose scenario or circuit, Solo or Partner | 10 |
| StAMPS reading/answer | Timer, scenario, record | 10 |
| Examiner curtain / view | Hide then show script, probes, scoring | 6 / 15 |
| Unit page (university) | Year strip and sets | 8 |
| Calendar | Pinned exam dates, add to calendar | 6 |
| You | Readiness, history, plan, settings, legal links | 30 |
| Check-in (in its window only) | Self-rating, study survey, result | 20 per step |
| Calibration | Readiness vs real results, with n | 40 |
| Sign in / Founding | Google sign-in, founding place | 20 |
| Plan (pricing) | What is free, planned price | 30 |
| Legal (privacy, terms, integrity, for AI, errata) | Documents | content only |
| Offline / error | What happened, progress is safe, retry | 15 |

## 6. Parity: web feature -> app

| Web feature (route) | App location |
| --- | --- |
| Home landing, "five free questions" (`/`) | Removed as a page; first-run Shelf, chip -> free five |
| AKT hub (`/akt`) | Desk for AKT |
| Readiness check (`/practice?mode=check`) | Desk mode list; results show readiness |
| Revision / tutor | Desk mode list, instant reveal |
| Timed simulation (exam) | Desk mode list; margin pace marker, timer |
| Daily plan (spaced repetition) | Desk primary button with time cost |
| Flagging, navigator palette | Bottom-bar Flag, margin + navigator sheet |
| Keyboard A to E, arrows | Kept on desktop and hardware keyboards |
| Lab values dialog | Labs bottom sheet |
| Readiness score | Desk line and You |
| Session resume | Automatic on launch |
| Error report dialog | Overflow menu and About panel |
| About panel (sources, review date) | Collapsed panel under each reviewed item |
| KFP select-n (`/kfp`) | KFP exam on Shelf; same answer sheet with checkbox ovals and "Pick 3" counter |
| Shadow Sitting (`/shadow`) | Desk row during its window; same timed engine |
| StAMPS solo, partner, circuit, recording, anchors (`/stamps`) | StAMPS Desk; handover curtain, share-to-examiner |
| Check-in: self-rating, study survey, result (`/checkin`) | Desk row only while a window is open; also in You |
| Calibration report (`/calibration`) | You > Readiness |
| Founding sign-up (`/founding`) | You > Plan, and after the free five |
| Google login (`/login`) | After the free five; You |
| Pricing (`/pricing`) | You > Plan |
| Errata (`/errata`) | You > About |
| Privacy, terms, integrity, for AI | You > About |
| Retention question (Sean Ellis survey) | Results screen, as now, at most once |
| Footer "Education only, not medical advice" | Footer only (RB-2.9), shown at the bottom of You |
| 404 | Offline/error screen with Desk link |

## Open points for the committee

- 48dp targets and the serif/mono roles need ADRs (RB-3.2, RB-3.4).
- Strike-out is new: ship on web and app together, or not at all (no gaps either way).
- TWA store fee needs Jay's yes (RB-7.4); the PWA ships first at zero cost.
