# T02 · Nunito font everywhere

| | |
|---|---|
| Issue | #349 |
| Depends on | T01 (merged first) |
| Branch | `teamc/349-t02-nunito` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
Replace Inter, Space Grotesk and the iOS system font with Nunito on every platform.

## Read first
- `docs/DESIGN.md` §2 (Font)
- `src/theme/tokens.ts` lines with `fonts`, `TEXT_STYLES`, `INTER_BY_WEIGHT`, `typographyFor`
- `app/_layout.tsx` (the `FONTS` object and `useFonts`)
- `src/ui/Text.tsx`, `src/nav/TabBar.tsx` and `app/(app)/(tabs)/_layout.tsx` (they branch on `Platform.OS === 'ios'` for the font)
- `app/+html.tsx` (web head)

## Build
1. Add the dependency `@expo-google-fonts/nunito` to `apps/mobile/package.json` (same major as the Inter package, `^0.4.x`). Load `Nunito_700Bold`, `Nunito_800ExtraBold`, `Nunito_900Black` in `FONTS` in `app/_layout.tsx`. Keep `Ionicons.font`. Remove Inter and Space Grotesk from `FONTS` and from `package.json` **only if** nothing else imports them (`grep -rn "Inter_\|SpaceGrotesk_" apps/mobile`).
2. `fonts` in `tokens.ts` becomes:
   ```ts
   export const fonts = {
     displayBold: 'Nunito_900Black',
     displaySemiBold: 'Nunito_800ExtraBold',
     uiRegular: 'Nunito_700Bold',
     uiMedium: 'Nunito_700Bold',
     uiSemiBold: 'Nunito_800ExtraBold',
     uiBold: 'Nunito_900Black',
   } as const;
   ```
   Rename `INTER_BY_WEIGHT` to `FAMILY_BY_WEIGHT` (same mapping through `fonts`).
3. `typographyFor(os)`: use the Nunito family on **all** platforms (iOS too). Because the family carries the weight, do not also set `fontWeight` on Android (keep whatever the current Android branch does). Titles (`largeTitle`, `title1`–`title3`) use `displayBold`; `headline` uses `uiSemiBold`; the rest use `uiRegular`. Keep the sizes; change `letterSpacing` to `0` for every style (Nunito is drawn for 0).
4. Remove the iOS-only `fontWeight: '600'` branches in `src/nav/TabBar.tsx` and `app/(app)/(tabs)/_layout.tsx`; use `fonts.uiSemiBold` everywhere.
5. Web: in `src/ui/Text.tsx`, the web fallback stack becomes `Nunito, system-ui, -apple-system, Segoe UI, Roboto, sans-serif`.
6. Keep font scaling (`MAX_FONT_SCALE`) as is.

## Tests
- Update the typography tests that expected Inter or the system font. Add one that checks every `TEXT_STYLES` entry resolves to a `Nunito_` family on `ios`, `android` and `web`.

## Done when
- [ ] Every screen of the web export renders in Nunito (check Today, Settings, onboarding).
- [ ] No `Inter_` or `SpaceGrotesk_` left unless still imported elsewhere (say which in the PR).
- [ ] Tests pass.
