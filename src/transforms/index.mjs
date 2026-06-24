/**
 * Custom transforms & formats for the modern pipeline.
 *
 * Only the pieces the built-in transformGroups don't handle well for this
 * source are added here: composite `shadow` tokens, the `blur` token, and a
 * vkui-style name prefix. Plain color / dimension / number / string tokens
 * are left to the built-in groups.
 */

/**
 * Parse the numeric magnitude out of a dimension value. Our source dimensions
 * are authored in px ("8px", "-0.45px", "0px"), so we take the number 1:1 and
 * never apply the rem→dp/pt ×16 multiplication the built-in transforms assume.
 * Returns a finite number, or NaN when the value isn't a parseable dimension.
 */
export function pxToNumber(value) {
	if (typeof value === 'number') return value
	if (typeof value !== 'string') return NaN
	const n = parseFloat(value.replace(/px$/i, '').trim())
	return Number.isFinite(n) ? n : NaN
}

const isDimensionToken = (token) =>
	(token.$type ?? token.type) === 'dimension'

/** "#rrggbb" or "#rrggbbaa" → "rgba(r, g, b, a)". Passes through non-hex. */
export function hexToRgba(hex) {
	if (typeof hex !== 'string' || hex[0] !== '#') return hex
	let h = hex.slice(1)
	if (h.length === 3) h = h.split('').map((c) => c + c).join('')
	if (h.length === 4) h = h.split('').map((c) => c + c).join('')
	const r = parseInt(h.slice(0, 2), 16)
	const g = parseInt(h.slice(2, 4), 16)
	const b = parseInt(h.slice(4, 6), 16)
	if (h.length === 8) {
		const a = parseInt(h.slice(6, 8), 16) / 255
		return `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`
	}
	return `rgb(${r}, ${g}, ${b})`
}

/** One shadow layer object → CSS box-shadow segment. */
function shadowLayerToCss(layer) {
	const inset = layer.inset ? 'inset ' : ''
	const x = layer.offsetX ?? '0'
	const y = layer.offsetY ?? '0'
	const blur = layer.blur ?? '0'
	const spread = layer.spread ?? '0'
	const color = hexToRgba(layer.color)
	return `${inset}${x} ${y} ${blur} ${spread} ${color}`.trim()
}

/**
 * Register all modern transforms/formats on a StyleDictionary class.
 * Idempotent-ish: SD warns on duplicate names but we register on the class
 * once at module import time, so call this exactly once.
 */
export function registerModern(StyleDictionary) {
	// --- shadow → CSS box-shadow string (array → comma-joined layers) ---
	StyleDictionary.registerTransform({
		name: 'tkns/shadow/css',
		type: 'value',
		transitive: true,
		filter: (token) => token.$type === 'shadow' || token.type === 'shadow',
		transform: (token) => {
			const val = token.$value ?? token.value
			const layers = Array.isArray(val) ? val : [val]
			return layers.map(shadowLayerToCss).join(', ')
		},
	})

	// --- blur object { role, blur } → its blur dimension (best-effort) ---
	StyleDictionary.registerTransform({
		name: 'tkns/blur/css',
		type: 'value',
		transitive: true,
		filter: (token) => token.$type === 'blur' || token.type === 'blur',
		transform: (token) => {
			const val = token.$value ?? token.value
			if (val && typeof val === 'object') return val.blur ?? ''
			return val
		},
	})

	// --- native size transforms: treat the px number 1:1 (no rem ×16) -------
	// Source dimensions are px ("8px"). The built-in size/remToDp etc. multiply
	// by 16 (8px → 128dp). These mirror the built-in output *shapes* exactly
	// (so the android/compose/ios formats render identically) but feed the raw
	// px number — Border Radius "8px" → 8.00dp / 8.00sp / 8.00.dp / 8.00f /
	// CGFloat(8.00) instead of the wrong ×16 value.
	const fixed2 = (n) => n.toFixed(2)

	const sizeTransform = (name, render) =>
		StyleDictionary.registerTransform({
			name,
			type: 'value',
			transitive: true,
			filter: isDimensionToken,
			transform: (token) => {
				const raw = token.$value ?? token.value
				const n = pxToNumber(raw)
				return Number.isNaN(n) ? raw : render(n)
			},
		})

	// Android — android/dimens expects "<n>dp", android/fontDimens expects "<n>sp"
	sizeTransform('tkns/size/android/dp', (n) => `${fixed2(n)}dp`)
	sizeTransform('tkns/size/android/sp', (n) => `${fixed2(n)}sp`)
	// iOS objC float
	sizeTransform('tkns/size/ios/float', (n) => `${fixed2(n)}f`)
	// iOS-Swift CGFloat
	sizeTransform('tkns/size/swift/cgfloat', (n) => `CGFloat(${fixed2(n)})`)
	// Compose .dp / .sp / .em (matching the built-in compose suffix style).
	// Distinct names per group slot so SD does not dedupe and collapse order;
	// the em-slot is a no-op passthrough kept only to preserve positioning.
	sizeTransform('tkns/size/compose/em', (n) => `${n}`)
	sizeTransform('tkns/size/compose/sp', (n) => `${fixed2(n)}.sp`)
	sizeTransform('tkns/size/compose/dp', (n) => `${fixed2(n)}.dp`)

	// --- vkui-style name prefix: --vk-<path> (kebab) ---
	// Built-in name/kebab already kebab-cases; this just guarantees a stable
	// prefix without depending on platform `prefix` quirks.
	StyleDictionary.registerTransform({
		name: 'tkns/name/kebab',
		type: 'name',
		transform: (token, config) => {
			const prefix = config?.prefix ? `${config.prefix}-` : ''
			return (prefix + token.path.join('-'))
				.replace(/\s+/g, '-')
				.replace(/[^a-zA-Z0-9-]/g, '')
				.replace(/-+/g, '-')
				.toLowerCase()
		},
	})
}
