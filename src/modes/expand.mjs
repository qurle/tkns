/**
 * Layer A — mode-to-theme expansion.
 *
 * The single W3C source carries platform/colour variants inside
 * `$extensions.mode`. This layer is format-agnostic: it collapses those
 * variants down to a concrete `$value` for one target theme, so the
 * translation/format layer never has to know that "modes" exist.
 *
 * Color tokens         → mode keys: Light / Dark
 * Dimension/num/string → mode keys: iOS / Android / vkCom / Desktop
 *
 * Resolution rules for a target { platform, colorMode }:
 *   1. if colorMode (Light|Dark) is present in mode → use it
 *   2. else if platform (iOS|Android|vkCom|Desktop) is present → use it
 *   3. else leave the base `$value` untouched
 *
 * Reference strings (e.g. "{Constants.color-blue}") are passed through
 * untouched — Style Dictionary resolves them later.
 */

export const PLATFORMS = ['Android', 'iOS', 'vkCom', 'Desktop']
export const COLOR_MODES = ['base', 'Light', 'Dark']

/**
 * Build the 12-theme matrix: 4 platforms × 3 colour modes.
 * `base` colorMode means "no colour override" (keep base $value).
 */
export const THEME_MATRIX = PLATFORMS.flatMap((platform) =>
	COLOR_MODES.map((colorMode) => {
		const suffix = colorMode === 'base' ? '' : colorMode
		// Folder label capitalises the first letter so the output reads
		// `milkshakeIOS` / `milkshakeVkCom` (matching the requested naming),
		// while `platform` keeps the original mode key for mode resolution.
		const label = platform.charAt(0).toUpperCase() + platform.slice(1)
		return {
			name: `milkshake${label}${suffix}`,
			platform,
			colorMode,
		}
	}),
)

/**
 * The build sets the active theme here before constructing the SD instance.
 * Builds run strictly sequentially (top-level await), so a module-level
 * variable is safe — there is no concurrency.
 */
let activeTheme = { platform: 'iOS', colorMode: 'base' }

export function setActiveTheme(theme) {
	activeTheme = theme
}

export function getActiveTheme() {
	return activeTheme
}

/** A token leaf is any object that carries a `$value`. */
function isToken(node) {
	return node && typeof node === 'object' && Object.hasOwn(node, '$value')
}

/**
 * Resolve the mode override for a single token given the active theme.
 * Returns the chosen value, or `undefined` when nothing should change.
 */
function pickModeValue(mode, { platform, colorMode }) {
	if (colorMode && colorMode !== 'base' && Object.hasOwn(mode, colorMode)) {
		return mode[colorMode]
	}
	if (platform && Object.hasOwn(mode, platform)) {
		return mode[platform]
	}
	return undefined
}

/** Recursively walk the token tree, applying the active theme's modes. */
function walk(node, theme) {
	if (Array.isArray(node)) {
		for (const item of node) walk(item, theme)
		return
	}
	if (!node || typeof node !== 'object') return

	if (isToken(node)) {
		const mode = node.$extensions?.mode
		if (mode) {
			const next = pickModeValue(mode, theme)
			if (next !== undefined) node.$value = next
		}
		// Still descend: composite tokens (e.g. shadow arrays) may hold
		// nested objects, but their values are plain — recursion is cheap
		// and harmless because nested plain objects have no `mode`.
	}

	for (const key of Object.keys(node)) {
		if (key.startsWith('$')) continue // skip $value/$type/$description/$extensions
		walk(node[key], theme)
	}
}

/**
 * Style Dictionary preprocessor. Registered once under a stable name; it
 * reads the active theme from the module-level variable that build.mjs sets
 * before each instance is constructed.
 */
export const expandModesPreprocessor = {
	name: 'tkns/expand-modes',
	preprocessor: (dictionary) => {
		walk(dictionary, getActiveTheme())
		return dictionary
	},
}
