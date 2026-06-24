/**
 * Legacy hover/active colour computation.
 *
 * Faithful port of vkui-tokens:
 *   ../vkui-tokens/src/build/themeProcessors/expandColors/expandColors.ts
 *   ../vkui-tokens/src/build/themeProcessors/expandColors/mixColors.ts
 *
 * For every base colour we derive a `{ normal, hover, active }` triple by
 * mixing the base toward a per-scheme "state colour":
 *   • light scheme → toward #00103D  (this is what the OLD output used — note
 *     it is NOT pure black; mixing #000000 toward #00103D@0.04 → #000102, which
 *     matches old_example milkshakeLight exactly)
 *   • dark scheme  → toward #FFFFFF
 *
 * tone amounts: hover = 0.04, active = 0.08.
 *
 * Uses the same `color` package vkui used for value fidelity.
 */

import Color from 'color'

export const colorStateMap = {
	light: '#00103D',
	dark: '#FFFFFF',
}

export const toneValueHover = 0.04
export const toneValueActive = 0.08

/**
 * Round to 2 decimals WITHOUT binary-float artifacts. `0.01 * 95` yields
 * 0.9500000000000001, but `Math.round(x*100)/100` yields a double that
 * stringifies cleanly to "0.95". Used for alpha output to match old values.
 */
export function round2(n) {
	return Math.round(n * 100) / 100
}

/**
 * mixColors — exact port of vkui mixColors.ts.
 *   - 'transparent' base → state colour at rounded opacity, rgb() string
 *   - base with alpha < 1 → base with alpha bumped by opacity (rounded), rgb() string
 *   - opaque base → hex of base.mix(state, opacity)
 */
export function mixColors(colorArg, colorState, opacity) {
	if (colorArg === 'transparent') {
		return Color(colorState)
			.alpha(round2(Math.min(1, opacity)))
			.rgb()
			.string()
	}

	const colorObj = Color(colorArg)
	const alpha = colorObj.alpha()
	if (alpha !== 1) {
		return colorObj
			.alpha(round2(Math.min(1, alpha + opacity)))
			.rgb()
			.string()
	}

	return colorObj.mix(Color(colorState), opacity).hex()
}

/**
 * getColorWithStates — exact port. Handles the white special-case in the dark
 * scheme (#ffffff toward #FFFFFF) returning the fixed VK ramp.
 */
export function getColorWithStates(colorArg, colorState) {
	if (
		typeof colorArg === 'string' &&
		colorArg.toLowerCase() === '#ffffff' &&
		colorState === '#FFFFFF'
	) {
		return {
			normal: '#FFFFFF',
			hover: '#EBEDF0',
			active: '#D7D8DB',
		}
	}

	return {
		normal: colorArg,
		hover: mixColors(colorArg, colorState, toneValueHover),
		active: mixColors(colorArg, colorState, toneValueActive),
	}
}

/**
 * Compute `{ normal, hover, active }` for a base colour string given the
 * theme's colour scheme ('light' | 'dark').
 */
export function expandColor(colorArg, colorsScheme) {
	const colorState = colorStateMap[colorsScheme] ?? colorStateMap.light
	return getColorWithStates(colorArg, colorState)
}

/**
 * Map a theme's colorMode (Light | Dark | base) to a vkui colorsScheme.
 * 'base' is treated as light (per task spec).
 */
export function colorsSchemeFor(colorMode) {
	return colorMode === 'Dark' ? 'dark' : 'light'
}
