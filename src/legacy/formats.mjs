/**
 * Legacy (vkui-tokens) Style Dictionary formats — siloed.
 *
 * Reproduces the OLD "core" per-theme output:
 *   index.json, struct.json, index.css, only-colors.css, only-variables.css
 *
 * Operates on RESOLVED values (references already flattened to literal
 * hex/rgba/px/number/CSS strings — outputReferences is OFF for the legacy
 * platform). Colour state vars (--hover/--active) are computed by the tinting
 * module; for tokens that have explicit Appearance.States.Hover/Active source
 * tokens, those override the computed values (see build wiring).
 *
 * Value rendering:
 *   • color, opaque   → hex (lowercased base, computed states keep mix() casing)
 *   • color, alpha    → rgba(r, g, b, a)
 *   • dimension (css) → keep "px"
 *   • dimension (json)→ bare number
 *   • number/opacity  → number
 *   • shadow          → CSS box-shadow string
 *   • blur            → its dimension
 */

import Color from 'color'

import {
	legacyCategory,
	pathToCamelKey,
	pathToCssVar,
	pathToVkuiName,
} from './naming.mjs'
import { colorsSchemeFor, expandColor, round2 } from './tinting.mjs'

// --- value helpers ----------------------------------------------------------

const typeOf = (t) => t.$type ?? t.type
const valueOf = (t) => t.$value ?? t.value

/** "#rrggbbaa" / "#rrggbb" — does it carry a non-opaque alpha channel? */
function isAlphaHex(v) {
	return typeof v === 'string' && /^#[0-9a-fA-F]{8}$/.test(v) && v.slice(7).toLowerCase() !== 'ff'
}

/**
 * Render a colour token's resolved value the vkui way:
 *   • opaque hex   → hex, untouched (e.g. "#2688eb")
 *   • alpha hex    → "rgba(r, g, b, a)" with alpha rounded to 2 decimals to
 *                    match the old output (vkui rounds via 0.01*Math.round(a*100))
 */
function renderColor(v) {
	if (typeof v !== 'string') return v
	if (v[0] !== '#') return v
	if (!isAlphaHex(v)) return v
	const c = Color(v)
	return c.alpha(round2(c.alpha())).rgb().string()
}

/** Strip the "px" suffix from a dimension, returning a Number. */
function dimToNumber(v) {
	if (typeof v === 'number') return v
	const n = parseFloat(String(v).replace(/px$/i, '').trim())
	return Number.isFinite(n) ? n : v
}

/** Keep a dimension as a "<n>px" CSS string. */
function dimToPx(v) {
	if (typeof v === 'number') return `${v}px`
	return String(v)
}

/** A shadow layer object → CSS box-shadow segment with rgba colour. */
function shadowLayerToCss(layer) {
	const inset = layer.inset ? 'inset ' : ''
	const x = dimToPx(layer.offsetX ?? '0px')
	const y = dimToPx(layer.offsetY ?? '0px')
	const blur = dimToPx(layer.blur ?? '0px')
	const spread = dimToPx(layer.spread ?? '0px')
	const color = renderColor(layer.color)
	return `${inset}${x} ${y} ${blur} ${spread} ${color}`.trim()
}

function renderShadow(v) {
	const layers = Array.isArray(v) ? v : [v]
	return layers.map(shadowLayerToCss).join(', ')
}

function renderBlur(v) {
	if (v && typeof v === 'object') return dimToPx(v.blur ?? '0px')
	return dimToPx(v)
}

/** CSS string value for a token (px kept). */
function cssValue(token) {
	const t = typeOf(token)
	const v = valueOf(token)
	if (t === 'color') return renderColor(v)
	if (t === 'dimension') return dimToPx(v)
	if (t === 'shadow') return renderShadow(v)
	if (t === 'blur') return renderBlur(v)
	if (t === 'number') return v
	if (t === 'boolean') return v
	return v
}

/** JSON value for a token (dimensions as numbers). */
function jsonValue(token) {
	const t = typeOf(token)
	const v = valueOf(token)
	if (t === 'color') return renderColor(v)
	if (t === 'dimension') return dimToNumber(v)
	if (t === 'shadow') return renderShadow(v)
	if (t === 'blur') return dimToNumber(renderBlur(v))
	return v
}

// --- state (hover/active) resolution ----------------------------------------

/**
 * Build a lookup of explicit state overrides from the source tree:
 *   Appearance.States.Hover.<Name>  → hover colour
 *   Appearance.States.Active.<Name> → active colour
 * keyed by the normalised "<Name>" (lowercased, spaces stripped) so we can
 * match against base tokens by their last path segment / combined tail.
 */
function buildStateOverrides(allTokens) {
	const hover = new Map()
	const active = new Map()
	for (const token of allTokens) {
		const p = token.path
		if (p[0] !== 'Appearance' || p[1] !== 'States') continue
		const state = p[2] // Hover | Active
		const key = normaliseStateKey(p.slice(3))
		const val = renderColor(valueOf(token))
		if (state === 'Hover') hover.set(key, val)
		else if (state === 'Active') active.set(key, val)
	}
	return { hover, active }
}

function normaliseStateKey(segments) {
	return segments.join('').replace(/\s+/g, '').toLowerCase()
}

/**
 * For a base colour token, find the matching state-token key. State tokens are
 * named "Background <X>", "Field Border Alpha", etc. We match a base token in
 * Appearance.<Group>.<...> by the combined "<Group><...>" tail (e.g.
 * Background.Accent → "backgroundaccent" which matches States.Hover."Background
 * Accent").
 */
function stateKeyForBase(path) {
	if (path[0] !== 'Appearance') return null
	const group = path[1]
	const rest = path.slice(2)
	return normaliseStateKey([group, ...rest])
}

/**
 * Compute { normal, hover, active } for a base colour token, preferring an
 * explicit state override where one exists, else falling back to computed
 * tinting. Returns null for non-colours or colours that should not get states.
 */
function colorStates(token, overrides, colorsScheme) {
	if (typeOf(token) !== 'color') return null
	const base = renderColor(valueOf(token))
	const computed = expandColor(base, colorsScheme)

	const key = stateKeyForBase(token.path)
	const hover = (key && overrides.hover.get(key)) ?? computed.hover
	const active = (key && overrides.active.get(key)) ?? computed.active
	return { normal: base, hover, active }
}

// --- theme naming (struct.json) ---------------------------------------------

function themeMeta(themeName, colorMode) {
	// Best-effort vkui-style names. Old output used "vkBase"/"vkBaseDark"; we
	// keep the milkshake identity so the theme is self-describing.
	const base = themeName.replace(/(Light|Dark)$/, '')
	const meta = {
		themeName,
		themeNameBase: base,
		themeType: 'root',
	}
	if (colorMode === 'Dark') meta.themeInheritsFrom = base
	return meta
}

// --- format registration ----------------------------------------------------

export function registerLegacy(StyleDictionary) {
	const opt = (file) => file?.options ?? {}

	// Unique name per token (vkui var name). The legacy formats compute names
	// from token.path themselves, but SD's collision check runs on token.name —
	// so giving every token a unique, path-derived name silences the (benign)
	// "token collisions" warning that a names-less group would otherwise emit.
	StyleDictionary.registerTransform({
		name: 'tkns/legacy/name',
		type: 'name',
		transform: (token) => pathToVkuiName(token.path),
	})

	// index.css ---------------------------------------------------------------
	StyleDictionary.registerFormat({
		name: 'legacy/index.css',
		format: ({ dictionary, file }) => {
			const { colorMode } = opt(file)
			const scheme = colorsSchemeFor(colorMode)
			const overrides = buildStateOverrides(dictionary.allTokens)
			const lines = []
			for (const token of dictionary.allTokens) {
				const name = pathToCssVar(token.path)
				if (typeOf(token) === 'color') {
					const st = colorStates(token, overrides, scheme)
					lines.push(`\t${name}: ${st.normal};`)
					lines.push(`\t${name}--hover: ${st.hover};`)
					lines.push(`\t${name}--active: ${st.active};`)
				} else {
					lines.push(`\t${name}: ${cssValue(token)};`)
				}
			}
			return `:root {\n${lines.join('\n')}\n}\n`
		},
	})

	// only-colors.css ---------------------------------------------------------
	StyleDictionary.registerFormat({
		name: 'legacy/only-colors.css',
		format: ({ dictionary, file }) => {
			const { colorMode } = opt(file)
			const scheme = colorsSchemeFor(colorMode)
			const overrides = buildStateOverrides(dictionary.allTokens)
			const lines = []
			for (const token of dictionary.allTokens) {
				if (typeOf(token) !== 'color') continue
				const name = pathToCssVar(token.path)
				const st = colorStates(token, overrides, scheme)
				lines.push(`\t${name}: ${st.normal};`)
				lines.push(`\t${name}--hover: ${st.hover};`)
				lines.push(`\t${name}--active: ${st.active};`)
			}
			return `:root {\n${lines.join('\n')}\n}\n`
		},
	})

	// only-variables.css (everything except colours) -------------------------
	StyleDictionary.registerFormat({
		name: 'legacy/only-variables.css',
		format: ({ dictionary }) => {
			const lines = []
			for (const token of dictionary.allTokens) {
				if (typeOf(token) === 'color') continue
				const name = pathToCssVar(token.path)
				lines.push(`\t${name}: ${cssValue(token)};`)
			}
			return `:root {\n${lines.join('\n')}\n}\n`
		},
	})

	// index.json (flat camelKey → resolved value) ----------------------------
	StyleDictionary.registerFormat({
		name: 'legacy/index.json',
		format: ({ dictionary, file }) => {
			const { themeName, colorMode } = opt(file)
			const meta = themeMeta(themeName, colorMode)
			const out = {
				themeName: meta.themeName,
				themeNameBase: meta.themeNameBase,
			}
			for (const token of dictionary.allTokens) {
				const key = pathToCamelKey(token.path)
				out[key] = jsonValue(token)
			}
			return JSON.stringify(out, null, '\t') + '\n'
		},
	})

	// struct.json (grouped by legacy category) -------------------------------
	StyleDictionary.registerFormat({
		name: 'legacy/struct.json',
		format: ({ dictionary, file }) => {
			const { themeName, colorMode } = opt(file)
			const scheme = colorsSchemeFor(colorMode)
			const overrides = buildStateOverrides(dictionary.allTokens)
			const out = { theme: themeMeta(themeName, colorMode) }

			for (const token of dictionary.allTokens) {
				const cat = legacyCategory(token.path)
				const key = pathToCamelKey(token.path)
				if (!out[cat]) out[cat] = {}
				if (typeOf(token) === 'color' && cat === 'color') {
					out[cat][key] = colorStates(token, overrides, scheme)
				} else {
					out[cat][key] = jsonValue(token)
				}
			}
			return JSON.stringify(out, null, '\t') + '\n'
		},
	})
}

export { pathToVkuiName }
export default registerLegacy
