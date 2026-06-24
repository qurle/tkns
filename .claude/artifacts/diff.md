# diff.md — new Style Dictionary output vs. old `vkui-tokens`

This documents how `dist/themes/vk/milkshake/**` (built by the new Style Dictionary
pipeline from `themes/vk/milkshake/design.tokens.json`) differs from the old
`old_example/dist/themes/milkshake{Light,Dark}/**` output. All differences here are
**intended/acceptable** per the migration brief. `dist/` is git-ignored and rebuilt by
`npm run build`, so this file lives at the repo root.

## 1. Output structure

Old: two theme folders — `milkshakeLight/`, `milkshakeDark/` — each a big tree of CSS
variants (`cssVars/declarations/*`, `cssVars/theme/fallbacks/*`, `.js`/`.d.ts` helpers).

New: **12 theme folders** = 4 platforms × 3 colour modes, each containing the standard
Style Dictionary platform outputs plus a `legacy/` folder:

```
dist/themes/vk/milkshake/
  milkshake{Android,IOS,VkCom,Desktop}{,Light,Dark}/
    css/  android/  compose/  ios/  ios-swift/   # modern SD defaults
    legacy/ { index.json, struct.json, index.css, onlyColors.css, onlyVariables.css }
```

- **Modes → themes.** The W3C source encodes variants in `$extensions.mode`: colours use
  `Light`/`Dark`; dimensions use `iOS`/`Android`/`vkCom`/`Desktop`. A format-agnostic
  layer (`src/modes/expand.mjs`) collapses these into one concrete value per theme, so the
  translation layer never sees "modes". `base` colour mode keeps each token's default
  `$value` (≈ Light in practice).
- **Legacy scope = core set only** (by decision): `index.json`, `struct.json`, `index.css`,
  `onlyColors.css`, `onlyVariables.css`. The old `cssVars/` tree, the SCSS/LESS/PCSS/Stylus
  fallbacks, and the `.js`/`.d.ts` helper exports are **not** reproduced.
- All legacy logic is isolated under `src/legacy/`; the modern config is the main top-level path.

## 2. Token naming (legacy)

The old theme was hand-authored with semantic camelCase keys (`colorBackgroundAccent`); the
new source is a Figma-exported W3C tree with human group paths (`Appearance.Background.Accent`).
`src/legacy/naming.mjs` applies a **best-effort category map** to approximate the old names:

| Source path | Legacy var | Old equivalent |
|---|---|---|
| `Appearance.Background.Accent` | `--vkui--color_background_accent` | identical |
| `Appearance.Text.Secondary` | `--vkui--color_text_secondary` | identical |
| `Appearance.Stroke.Separator.*` | `--vkui--color_separator_*` | identical |
| `Tokens.Spacing.Size2XS` | `--vkui--spacing_size_2xs` | identical |
| `Effect-styles.Elevation.Elevation 1` | `--vkui--elevation1` | identical |

Residual naming differences (acceptable):
- `Appearance.Palette.Accent Blue` → `colorAccentBlue` (old had bespoke palette names).
- `Appearance.States.*` are emitted **both** as `--hover`/`--active` suffixes on the matched
  base colour **and**, where they don't map, as standalone `colorState*` vars (old kept them
  only as suffixes).
- `Effect-styles.Blur.Blur M` → `effectBlurM` (de-duped against `Tokens.Blur.Blur M` →
  `blurM` to avoid a key collision).
- Modern (non-legacy) outputs use prefix `--vk-` + full kebab path (e.g.
  `--vk-appearance-background-accent`); legacy uses the old `--vkui--snake_case`.

## 3. Colour states (hover / active)

Reproduced via the **ported vkui tinting algorithm** (`src/legacy/tinting.mjs`), then
**overridden** by explicit source `Appearance.States.Hover/Active` tokens where they map to a
base colour.

- `mixColors`: alpha-channel colours bump alpha by `+0.04` (hover) / `+0.08` (active); opaque
  colours mix toward the per-scheme state colour at those ratios.
- State colour: **light → `#00103D`**, dark → `#FFFFFF`. (The brief suggested `#000000`, but
  the old output proves vkui used `#00103D` — e.g. `colorTextPrimary--hover` = `#000102`,
  unreachable from pure black. `#00103D` is used for exact-value fidelity.)
- White-in-dark special case → fixed `#FFFFFF / #EBEDF0 / #D7D8DB` ramp.
- **Verified exact matches** vs old `milkshakeLight`: `color_text_secondary--hover` `#7c8795`,
  `color_text_primary` hover `#000102` / active `#000105`, alpha colours `0.2/0.24/0.28`.
- Shadow sub-colours (`Appearance.Shadow.*`, `$type: color`) also receive `--hover`/`--active`
  — the old build did not tint them. Harmless extra vars.

## 4. Value / format differences

- **`legacy/index.json` is flat** (`colorBackgroundAccent: "#2688eb"`, dimensions as bare
  numbers, opacity as numbers) per the brief. Old nested colours as `{normal,hover,active}`
  and dimensions as `{regular: n}`. **`struct.json` keeps the nested `{normal,hover,active}`
  colour shape** to match old.
- **Shadows** emit an explicit `0px` spread: `0px 0px 2px 0px rgba(...)` vs old
  `0px 0px 2px rgba(...)`. Resolved colours are identical.
- **`shadow`/`blur` are omitted from native outputs.** Android (`colors.xml`/`dimens.xml`)
  and iOS objC already filter to color/dimension, so they never carried shadows. `compose`
  (`StyleDictionary.kt`) and `ios-swift` (`StyleDictionary.swift`) now filter them out too —
  composite shadow/blur objects have no single-value native form (they'd stringify to
  `[object Object]`). CSS renders the full multi-layer `box-shadow` composite
  (`--vk-effect-styles-elevation-elevation-1`), and legacy `index.css` renders `--vkui--elevation1`.
- **Native units fixed to 1:1.** Built-in SD `android`/`ios`/`compose` groups treat numbers as
  `rem` and ×16 (an 8px radius → 128dp). Custom `tkns/size/*` transforms parse the source px and
  emit 1:1 (`8.00dp`, `8.00.dp`, `10.00f`/`CGFloat(10.00)`). CSS keeps literal px. The old build
  had no native outputs, so there's no reference — 1:1 is the sane default.
- **Theme identity**: `themeName`/`themeNameBase` = `milkshakeIOSLight`/`milkshakeIOS` etc.; old
  used `vkBase`/`vkBaseDark`. Dark themes set `themeInheritsFrom` to the base name.
- `colors_scheme` value is capitalised (`Light`/`Dark`) vs old lowercase.

## 5. Tokens that simply don't exist in the W3C source

Absent because the source doesn't define them (not a regression): `gradientBlack`,
`blurS/L/XL` (only `Blur M` exists), `fontFamilyFallbacks`, the compound `font_*` typography
vars, `zIndex*`, and `animation*`. Add them to `design.tokens.json` if they're needed.
