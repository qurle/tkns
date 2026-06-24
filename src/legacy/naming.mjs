/**
 * Legacy (vkui-tokens) naming.
 *
 * Maps a DTCG token `path` (array of human-readable segments, e.g.
 * ["Appearance", "Background", "Accent"]) to the old vkui CSS variable name
 * (`--vkui--color_background_accent`) and its camelCase index.json key
 * (`colorBackgroundAccent`).
 *
 * This is BEST-EFFORT: the old library had a hand-authored theme description,
 * so a 1:1 mapping is impossible. We apply a category map for the common
 * groups and fall back to a snake_case join of all path segments. Residual
 * differences are recorded in diff.md.
 *
 * snake_case rules are ported from vkui-tokens:
 *   ../vkui-tokens/src/build/helpers/convertCamelToSnake.ts
 *   ../vkui-tokens/src/build/helpers/unCamelcasify.ts
 */

// 2Xs, 3Xs, 4S … keep size sub-groups glued (matches vkui SIZE_SUB_GROUP)
const SIZE_SUB_GROUP = '[0-9][X,S,M,L][s,m,l]{0,1}(?=([A-Z]|[0-9][A-Z]|$))'
const CAMEL_TO_SNAKE_RE = new RegExp(`(${SIZE_SUB_GROUP}|[A-Z])`, 'g')

/** camelCase → snake_case (vkui convertCamelToSnake). */
export function convertCamelToSnake(str) {
	return str
		.replace(CAMEL_TO_SNAKE_RE, (letter) => `_${letter.toLowerCase()}`)
		.replace(/^_/, '')
}

/**
 * Turn a human path segment ("Letter Spacing", "Border Radius", "Primary 2x")
 * into a lowerCamelCase chunk: spaces removed, first word lower-cased, the
 * rest title-cased. "2x" / "3x" suffixes are preserved as-is.
 */
function segToCamel(seg, isFirst) {
	const words = String(seg)
		.trim()
		.split(/[\s/]+/)
		.filter(Boolean)
	return words
		.map((w, i) => {
			const lower = w.toLowerCase()
			if (isFirst && i === 0) return lower
			// keep already-mixed tokens like "2x", "XL" sensible
			return lower.charAt(0).toUpperCase() + lower.slice(1)
		})
		.join('')
}

/** Join path segments into one lowerCamelCase identifier. */
function pathToCamel(segments) {
	return segments
		.map((s, i) => segToCamel(s, i === 0))
		.join('')
		.replace(/[^a-zA-Z0-9]/g, '')
}

/**
 * Category map: returns a lowerCamelCase key for known groups, or null to fall
 * back to the generic path join. Operates on the raw path array.
 */
function mapCategoryCamel(path) {
	const [root, group, ...rest] = path
	const tail = (segs) => pathToCamel(segs)

	if (root === 'Appearance') {
		switch (group) {
			case 'Background':
				return 'colorBackground' + cap(tail(rest))
			case 'Text':
				return 'colorText' + cap(tail(rest))
			case 'Icon':
				return 'colorIcon' + cap(tail(rest))
			case 'Stroke':
				// Stroke.Separator.X → colorSeparatorX, else colorStrokeX
				if (rest[0] === 'Separator') {
					return 'colorSeparator' + cap(tail(rest.slice(1)))
				}
				return 'colorStroke' + cap(tail(rest))
			case 'Palette':
				return 'color' + cap(tail(rest))
			case 'Other':
				return 'color' + cap(tail(rest))
			case 'Gradient':
				return 'gradient' + cap(tail(rest))
			case 'Shadow':
				return 'colorShadow' + cap(tail(rest))
			case 'States': {
				// States.Hover.X / States.Active.X → colorStateHoverX …
				const state = cap(tail([rest[0]]))
				return 'colorState' + state + cap(tail(rest.slice(1)))
			}
			case 'Appearance':
				return 'colorsScheme'
			default:
				return null
		}
	}

	if (root === 'Tokens') {
		switch (group) {
			case 'Size':
				return 'size' + cap(tail(rest))
			case 'Spacing':
				return 'spacing' + cap(tail(rest))
			case 'Opacity':
				return 'opacity' + cap(tail(rest))
			case 'Blur':
				// "Tokens.Blur.Blur M" → blurM (drop the leaf's redundant "Blur")
				return 'blur' + cap(tail(dropLeadingWord(rest, 'Blur')))
			case 'Other':
				return 'other' + cap(tail(rest))
			case 'Font': {
				const sub = rest[0]
				const r2 = rest.slice(1)
				if (sub === 'Family') return 'fontFamily' + cap(tail(r2))
				if (sub === 'Size') return 'fontSize' + cap(tail(r2))
				if (sub === 'Line Height') return 'lineHeight' + cap(tail(r2))
				if (sub === 'Letter Spacing') return 'letterSpacing' + cap(tail(r2))
				if (sub === 'Weight') return 'fontWeight' + cap(tail(r2))
				return 'font' + cap(tail(rest))
			}
			default:
				return null
		}
	}

	if (root === 'Effect-styles') {
		// Distinct from Tokens.Blur (a raw dimension) to avoid a key collision:
		// the effect-style is a blur *role* object, not the size primitive.
		if (group === 'Blur') return 'effectBlur' + cap(tail(dropLeadingWord(rest, 'Blur')))
		// "Effect-styles.Elevation.Elevation 1" → elevation1
		if (group === 'Elevation') return 'elevation' + cap(tail(dropLeadingWord(rest, 'Elevation')))
		return null
	}

	if (root === 'Constants') {
		// constant palette colours: color-blue → colorBlue
		return 'color' + cap(pathToCamel([group, ...rest]))
	}

	return null
}

function cap(s) {
	if (!s) return ''
	return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * Drop a redundant leading word from a path tail so a leaf that restates its
 * group ("Blur M" under group "Blur", "Elevation 1" under "Elevation") becomes
 * just "M" / "1" — avoiding `blurBlurM` / `elevationElevation1`.
 */
function dropLeadingWord(segments, word) {
	if (segments.length && String(segments[0]).startsWith(word)) {
		const trimmed = String(segments[0]).slice(word.length).trim()
		return trimmed ? [trimmed, ...segments.slice(1)] : segments.slice(1)
	}
	return segments
}

/**
 * Public: camelCase index.json key for a token path.
 * Falls back to a plain camel join when no category matches.
 */
export function pathToCamelKey(path) {
	return mapCategoryCamel(path) ?? pathToCamel(path)
}

/**
 * Public: vkui CSS variable name (without the `--vkui--` prefix) for a path.
 * It is the snake_case form of the camelKey.
 */
export function pathToVkuiName(path) {
	return convertCamelToSnake(pathToCamelKey(path))
}

/** Full CSS custom-property name including the `--vkui--` prefix. */
export function pathToCssVar(path) {
	return `--vkui--${pathToVkuiName(path)}`
}

/** Top-level legacy category bucket for struct.json grouping. */
export function legacyCategory(path) {
	const [root, group] = path
	if (root === 'Appearance') {
		if (group === 'Gradient') return 'gradient'
		if (group === 'Shadow') return 'color'
		if (group === 'Appearance') return 'colorsScheme'
		return 'color'
	}
	if (root === 'Constants') return 'color'
	if (root === 'Effect-styles') {
		if (group === 'Elevation') return 'elevation'
		if (group === 'Blur') return 'blur'
		return 'effect'
	}
	if (root === 'Tokens') {
		switch (group) {
			case 'Size':
				return 'size'
			case 'Spacing':
				return 'size'
			case 'Opacity':
				return 'opacity'
			case 'Blur':
				return 'blur'
			case 'Font': {
				const sub = path[2]
				if (sub === 'Family') return 'fontFamily'
				if (sub === 'Weight') return 'fontWeight'
				return 'font'
			}
			default:
				return 'other'
		}
	}
	return 'other'
}
