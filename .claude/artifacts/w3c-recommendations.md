# w3c-recommendations.md

Where `themes/vk/milkshake/design.tokens.json` deviates from the
[W3C Design Tokens (DTCG) spec](https://www.designtokens.org/tr/drafts/format/), and whether
each deviation actually matters. The file is **broadly compliant and builds cleanly** with
Style Dictionary 5 today — most items below are "tighten when convenient", not "must fix".

> **Governing principle: don't hand-edit the export.** `design.tokens.json` is a
> machine-generated Figma export (see `$extensions.tokens-bruecke-meta`). Any normalization
> belongs in the **build pipeline**, not in manual edits to the source — otherwise every
> re-export undoes the change. So "fix" below almost always means "absorb it in a transform/
> preprocessor if it ever matters", and the honest answer for most items is *it doesn't*.

Necessity legend: **Necessary** (fix to be correct / avoid breakage) · **Recommended**
(improves portability/semantics) · **Optional** (cosmetic / spec-strictness only).

---

## 1. Colours are bare hex strings — Optional

Spec: a `color` token's `$value` is an object: `{ "colorSpace": "srgb", "components": [r,g,b],
"alpha": 1, "hex": "#rrggbb" }`. Source uses plain strings (`"#2688eb"`, `"rgba(0,0,0,0.4)"`),
209 of them.

Why it's fine: Style Dictionary accepts string colours and every transform we use works on
them. Why you might change it: the object form is lossless across colour spaces and is what
spec-strict tooling (and future Figma exports) expect. **No action needed for this pipeline.**

## 2. Dimensions are `"10px"` strings, not `{value, unit}` — Optional

Spec: `dimension` `$value` is `{ "value": 10, "unit": "px" }` (units restricted to `px`/`rem`).
Source uses `"10px"`/`"16px"` strings (85 tokens).

SD parses the string fine; our custom native transforms already strip `px` and re-emit
per-platform. The object form would let consumers pick `rem` vs `px` without string parsing.
**No action needed.**

## 3. Non-standard `$type` values — Optional (don't bother editing the source)

DTCG defines a fixed type set (`color, dimension, fontFamily, fontWeight, duration,
cubicBezier, number, strokeStyle, border, transition, shadow, gradient, typography`). The
source uses three types **outside** that set (`string` ×7, `boolean` ×2, `blur` ×1). Figma's
token export simply doesn't emit `fontFamily`/`fontWeight` — it emits `string`. **There is no
reason to hand-edit that**, and in this case retyping buys you literally nothing:

- **Font weights are already numeric strings** (`Regular`=`"400"`, `Medium`=`"500"`,
  `Semibold`=`"600"`). The whole job of the `fontWeight` transform is to map alias names like
  `"Bold"` → `700`; with numeric values there is nothing to map, so the output is byte-for-byte
  identical whether typed `string` or `fontWeight`.
- **Font families** (`"SF Pro Text"`, `"VK Sans Display"`) emit identically as `string` —
  `fontFamily` only matters for array/quoting handling, which this source doesn't use.
- **`blur`** composite objects are intentionally filtered out of native outputs and rendered
  from their dimension elsewhere; **`boolean`** values emit fine.

So: **Necessity = none for our outputs.** The only scenario where type matters is feeding these
tokens to a *third-party* DTCG tool that validates types, or wanting platform-specific weight
remapping (e.g. numeric → named on some platform). If that ever comes up, do it in the
**build** — a one-line preprocessor can remap `$type` by path (`Tokens.Font.Family.* →
fontFamily`, `Tokens.Font.Weight.* → fontWeight`) at build time, leaving the export untouched.

## 4. Names contain spaces, and spaced names are used inside references — Recommended

Spec: token/group names must not contain `{`, `}`, or `.`; other characters (incl. spaces) are
allowed but discouraged. Source has `"Border Radius"`, `"Letter Spacing"`, `"Elevation 1"`,
and **references that embed spaces**: `{Appearance.Shadow.Elevation 1.Secondary}`.

It resolves correctly here, but spaced segments in alias paths are fragile (easy to mis-split,
hard to diff, and some tools choke on them). **Recommended:** rename to space-free segments
(`borderRadius` / `border-radius`, `elevation1`) so references stay robust. This is the single
most worthwhile cleanup.

## 5. `number` type for opacity — Optional / fine

`number` **is** a standard DTCG type, so `Opacity` (`0.52`, `0.72`) is compliant. No change.

## 6. Theming via `$extensions.mode` — Optional (by design)

DTCG has no standardised theming/mode mechanism, so encoding Light/Dark + platform variants
under `$extensions.mode` is the correct place for vendor data (extensions are explicitly
allowed and ignorable). The trade-off: any consumer must understand your `mode` convention to
resolve variants — there's no portable, tool-agnostic way to express "this token has a dark
value". This pipeline's `src/modes/expand.mjs` is exactly that consumer. The
`tokens-bruecke-meta` extension is likewise fine and ignored for value resolution. **No action
needed**; just know it's non-portable.

## 7. `shadow` `inset` key — fine

The source's shadow objects include `inset`, a recent DTCG addition. Compliant with current
drafts.

---

### TL;DR

Nothing blocks the build, and nothing here justifies hand-editing the export.

- The only item with a real (if latent) payoff is **space-free names** (§4) — and that's a
  *Figma-side* rename of the variables, not a JSON edit. Worth doing if/when convenient because
  spaced segments inside references (`{… Elevation 1 …}`) are fragile.
- **Types** (§3, fontFamily/fontWeight/boolean/blur) and **object-form colours/dimensions**
  (§1, §2) change nothing in our output. Leave the export as-is; if a spec-strict third-party
  consumer ever needs them, remap in the build pipeline rather than touching the source.
