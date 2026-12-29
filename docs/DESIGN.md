# Fuelift design: playful coach

The owner's design direction for the app. Every design issue labelled `design` points here. It replaces the visual identity in `docs/DESIGN_TOKENS.md` (colours, font, card style). It keeps everything that is behaviour: iOS-style navigation, sheets, wheels, haptics, pull to refresh, reduced motion, tap targets.

- **Screens:** `docs/design/playful/screens/*.jpg`. These are close-ups of the prototype. The grey background and the file labels are not part of the design.
- **Prototype source:** `docs/design/playful/prototype/*.html` holds the exact markup, SVG and copy of each screen. Port the shapes as they are, for example the mascot paths to `react-native-svg`. The `@@NAME@@` markers are build placeholders (root, toast, back header), described in the prototype README.

## 1. Direction
Bright, chunky and tactile, like a game you want to open. It must never look childish. Three rules:
1. **One lime action per screen.** Lime means "the thing to do next". Every other button is white or soft violet.
2. **Every tap answers back.** Buttons sink into their shadow, checks pop, and toasts spring in with Undo.
3. **The coach has a face.** A mascot reacts to what the user does. It cheers on a record, thinks while planning, looks sad on a missed day and sleeps on a rest day. It never scolds.

## 2. Tokens
Light is the default. Dark is a full theme, chosen in Settings → Appearance (Light / Dark / Auto).

| Role | Light | Dark | Use |
|---|---|---|---|
| page | `#F5F3FF` | `#141226` | screen background |
| card | `#FFFFFF` | `#221F3A` | cards, rows, inputs |
| cardShadow | `#E6E1FA` | `#0B0A18` | solid 4–6 px drop under cards |
| ink | `#1D1A33` | `#F3F1FF` | text |
| muted | `#5E5A78` | `#B9B4D6` | secondary text (≥ 4.5:1) |
| track | `#E3DEF7` | `#34304F` | empty bars and segments |
| lime | `#C6F432` / shadow `#8FBF12` | same | main action only; text on it is `#1D1A33` |
| violet | `#6A4DF4` / deep `#4B32C9` / tint `#ECE8FF` / shadow `#D3CBFA` | head `#2A2160`, tint `#332B6B`, text `#D6CEFF` | brand, coach, headers, protein |
| coral | `#FF7A59` / deep `#D9532F` / tint `#FFE9E2` | tint `#4A2A24` | streak, calories, missed days |
| teal | `#17B897` / deep `#0E8E74` / tint `#DDF7EF`, text on it `#0B2E27` | `#0F5C4C` | food, success, community |
| sky | `#3B9BFF` / deep `#1F6FD1` / tint `#E2F0FF` | tint `#1E3550` | water, rest, offline |
| sun | `#FFB830` / deep `#D68E00` / tint `#FFF2D6`, text on it `#8A5300` | — | records, Elite |
| missed | border `#FFC9BD`, tile `#FFE1DC`, title `#9A1F14`, stripe `#FF9C80` | border `#7A2E24`, tile `#3A2028`, title `#FFB3A1` | missed-day states |

- **Text on colour:** never put white text on coral `#FF7A59` or sky `#3B9BFF`, because the contrast is too low. Use the deep shade for avatars and labels, for example `#C2410C` and `#1F5FA8`.
- **Font:** Nunito (Google Fonts, OFL), loaded with `expo-font`.

  | Weight | Use |
  |---|---|
  | 900 | titles and numbers |
  | 800 | labels |
  | 700 | body text |

  Sizes: titles 24–32, body 14–15, captions 11–12. Nothing is smaller than 11. Font scaling stays on.
- **Shape:** radius 14–28 (buttons 14–20, cards 20–28). No outlines on cards. Depth comes from a solid shadow, not a blur.
- **Press:** a pressable element has a solid bottom shadow of 3–6 px. On press it moves down by the shadow height and the shadow drops to 0, in 80 ms, with a light haptic.
- **Motion:**

  | Element | Motion |
  |---|---|
  | Toast | spring in from the top (0.4 s) |
  | Check / pop | scale pop (0.32 s) |
  | Confetti | only on records |
  | Mascot | idle bob, a wiggle on cheer |
  | Sheet | slides up with overshoot |

  With Reduce Motion on, nothing moves and the states simply change.
- **No emoji, no stock photos, no gradients as decoration.** Draw it flat in the brand colours.

## 3. Mascots
One component, `Mascot` (`kind`, `mood`, `dark`, `bob`). It is drawn in SVG from `prototype/Mascot.html`. The viewBox is `0 0 120 124`.

| Kind | Body | Coach style | Default line |
|---|---|---|---|
| **Kett** (default) | violet kettlebell, lime grip tape | new `friendly` style | "Nice set! Same again?" |
| **Drop** | sky water drop | `calm` | "Breathe. Slow on the way down." |
| **Blaze** | coral flame with a sun-coloured core | `hype` | "New best is right there. Go!" |
| **Iron** | dark 20 kg plate, lime headband, white face ink | `direct` | "Two more reps. You have them." |

Moods: `happy` (hello), `cheer` (set, record), `think` (planning, tips, typing), `sad` (missed day), `sleep` (rest day). Each mood sets the eyes, lids, brows, mouth, arms and extras. Cheer adds sparkles and a tongue, sad adds a tear, think adds thought dots, sleep adds "z".

- **Dark variant:** a soft halo circle behind the mascot, at 16 % opacity in the glow colour (Kett `#B4A7F2`, Drop `#A9D3FF`, Blaze `#FFD28A`, Iron `#C6F432`). It also gets a rim-light stroke on the top-left edge, and the ground shadow turns black at 45 %. Iron's plate gets lighter (`#4A4570`/`#3A3560`/`#6C6696`) so he never disappears. "z" and the thought dots use the glow colour.
- **Choice and sync:** the user picks the coach in onboarding. The choice is stored with the coach style, and the picked mascot appears on every screen that shows a coach. Changing the coach style in Settings changes the mascot too.
- **Where it appears:**
  - onboarding (every step has the mascot and a speech bubble);
  - Building your plan;
  - Quick log;
  - the missed-day card;
  - Exercise tips;
  - Live workout;
  - Workout done;
  - Plans ("Kett's pick");
  - Community;
  - Chat;
  - Notifications;
  - Settings.
- **Copy:** the mascot's lines are in the coach style's voice and follow the writing guide in `SPEC.md`.

## 4. Shared components
- **Toast:** a white card at the top of the screen, 48 px from the top. It has a 2.5 px border and a 5 px shadow in the kind's colour, a 44 px icon tile, a title and a detail line, and an optional dark **Undo** button.
  - Kinds and colours:

    | Kind | Colour |
    |---|---|
    | success | lime |
    | record | sun, plus confetti |
    | coach | violet, with the mascot face |
    | missed | coral |
    | offline | sky |
    | error | red, stays until tapped |

  - It stays 4 s, with a shrinking time bar. Only one toast shows at a time, and a new one replaces the old.
  - Use Undo, never "Are you sure?".
- **Tab bar:** Today, Train, **Log** (a raised lime 62 px button in the middle that opens Quick log), Food, Progress.
  - Labels are always shown.
  - The active tab gets a pill in its own colour: Today violet, Train coral, Food teal, Progress sky.
  - Profile is the avatar on Today.
- **Week strip** (Today header):

  | Day | Look |
  |---|---|
  | Done | lime circle |
  | Today | white |
  | Planned | outlined |
  | Missed | dark circle, crossed-out number, dashed coral border, "Missed" label |

- **3D body** (`docs/BODY_MODEL.md`): the model follows weight, body fat, muscle and sex.
  - It has a Now / Goal toggle. The goal is a dashed lime outline over the current body.
  - "This week" heat is Push / Legs / Both / Off, in coral and sun.
  - Turn buttons rotate it ±45°, and **Spin 360°** turns it all the way round.
  - The back view shows the spine, shoulder blades and glutes.
  - In light mode it uses flat violet shading, as in the prototype `BodyFig`.
- **Food plates:** flat top-down plate illustrations per dish (`prototype/FoodPlate.html`). They are used as recipe heroes, meal thumbnails and the scanner image.

## 5. Screens
Copy is in `prototype/*.html`, and the closest existing route is in brackets.

1. **Onboarding** (`onboarding/[step]`).
   - Each step has a back button and a lime progress bar, then the mascot with a speech bubble that reacts to the answer.
   - Steps: Welcome (tappable mascot that cycles lines) → **Pick your coach** (2×2 cards; the stage mascot cheers on pick) → Goal → About you (sex, age, height, weight, with the 3D body updating live) → Your week (days, which days, minutes) → **Where you train** (Full gym / Basic gym / At home with an equipment list / No equipment, plus a live "N exercises I can pick from" counter) → Building your plan.
2. **Building your plan** (`onboarding/generating`).
   - The mascot thinks, with a bubble line for each step. A lime progress bar runs over 5 steps, each with a spinner and then a check. Result chips pop in: kcal, workouts, protein, meals, "Checked".
   - When the plan is ready, the mascot cheers and a sheet slides up over the dimmed screen.
     - **New user:** step 1 is Save your plan (Apple, Google, email). Step 2 is Pick your plan: Basic, Pro or Elite, with **Kett's pick** preselected, then Stripe checkout.
     - **Existing user:** Welcome back, then log in.
   - The wait lasts as long as the real generation.
3. **Today** (`(tabs)/index`).
   - Violet header: avatar, date and name, **chat** and **bell** buttons (with an unread dot), streak chip, week strip.
   - Missed-day card: sad mascot, segment bar, "Move Legs to Saturday" and "Skip it", both with Undo.
   - Today's workout card with a lime "Start workout".
   - 3 compact rings: kcal, protein, water.
   - Teal **Community** shortcut: "3 people like you hit a win today".
4. **Quick log** (sheet from Log). The violet top holds the mascot and a bubble ("Hey Alex! What did you just do?"), and the mascot reacts to each log. Tiles: Start workout (lime), Water +250 ml, Scan a meal, Weigh in, Log a meal.
5. **Exercise how-to** (`exercise/[slug]`).
   - Header chips: today's sets × reps, weight, equipment.
   - Animated demo card with a phase label, tempo pill, play/pause and step segments.
   - Tabs:
     - **How to:** 3 steps synced to the demo, a mascot tip and 2 "avoid" cards.
     - **Muscles:** a body map with bars.
     - **History:** a chart and your best.
   - Buttons: Swap (with Undo) and Start sets.
6. **Live workout** (`workout`).
   - The exercise card holds the **mascot and a speech bubble that reacts to every set**:

     | Moment | Example line |
     |---|---|
     | Before a set | "Set 2: 65 kg. Last time 60. You've got this." |
     | Weight goes up | "Going heavier? Love it." |
     | Under 6 reps | "Try 2.5 kg less." |
     | Logged with more weight and all reps | cheers: "+5 kg and all 8 reps. Strong!" |
     | Logged with 10+ reps | "Too easy. Add 2.5 kg next set." |
     | Logged with under 6 reps | "Tough one. Rest 30 s more." |
     | Record | cheers, plus confetti |

     Tapping the mascot gives a form tip.
   - Below the card: set rows with check buttons, kg and reps steppers, the rest timer, and a lime "Log set N · kg × reps".
7. **Workout done** (`workout-summary`).
   - Violet header with confetti, the cheering mascot, a trophy and a bubble that reacts to "How did it feel?".
   - Too easy, Easy, Just right and Hard each get their own line and change next week.
   - 4 stat tiles: Time, Lifted, Sets, Best.
   - **Your effort** meter: 10 segments from lime to coral, with a note.
   - Buttons: **Post win** (to Community) and Done.
8. **Food**: the Scan food button is teal, not black; meal thumbnails are plates. **Recipe**: a plate hero. **Scan**: the plate in a camera frame with detection tags ("Chicken · 150 g") that scale with the portion.
9. **Plans** (`paywall`).
   - A violet **Kett's advice** card says which plan fits and why.
   - "Based on:" chips come from the onboarding answers.
   - Plan cards have the recommended one marked **Kett's pick**. The mascot reacts when you pick a different plan.
   - Only the selected card expands to show its features.
   - The lime button reads "Continue with Pro · $19.99", followed by the line "Secure payment with Stripe. Cancel anytime in Settings."
   - The prices are the ones in `SPEC.md`.
10. **Community** (new).
    - Public feed of wins from users who chose to share them, with tabs Like you (same goal and kit) / Everyone / Comebacks / Firsts.
    - Each post has an avatar, name, goal tag and where the person trains, a coloured hero card with their mascot cheering, their own short text, and the reactions **Me too / Inspired / High five**.
    - "Share a win" is at the top, and the "Your win today" card is at the bottom.
    - **Not a competition.** No ranks, no positions, no leaderboards.
    - Only what the user picks is shared. Body data is never shared.
11. **Coach chat** (new, Elite).
    - Header: mascot, "Online · knows your plan", Elite badge. Under it, a "Kett remembers" chip row from the user's memory.
    - Coach and user bubbles. Action cards (for example a swap with Swap them / Keep squats).
    - A safety note when health comes up: "I'm a coach, not a doctor…".
    - A typing indicator with the mascot in think mood, quick-reply chips, a text field, a mic button and a send button.
12. **Notifications** (new inbox). Groups Today and Earlier. Each row has the mascot in the matching mood on a coloured tile, a title, a detail line and the time, an unread dot, and one action (Start / See / Move). "Mark all read". A quiet-hours row links to Reminders.
13. **Push rules:**
    - At most 3 a day, and never in quiet hours (default 22:00–07:00).
    - Always in the coach's voice, with no guilt.
    - Never show weight or body data on the lock screen.
14. **Settings → Appearance:** three cards (Light / Dark / Auto), each with a mini preview and the mascot in that theme. **Coach:** a card with your mascot and Change, which opens the coach picker.

## 6. Privacy and safety
- Community posts are opt-in for each post. They hold only workout facts and the user's own text, never body measurements or photos.
- RLS applies: authors own their posts, and reactions are one per user per post per kind.
- User text goes through the existing guardrail pre-filter before it is published.
- Chat follows `SPEC.md`: free text sits in delimited tags after the guardrail, output follows the JSON Schema, there is no medical advice, and the safety note appears on health topics. Elite is checked server-side.
- Push and notification bodies never include health data.
