/**
 * Modern build entry point.
 *
 *   node src/build.mjs
 *
 * For each theme in THEME_MATRIX (4 platforms × 3 colour modes = 12):
 *   1. set the active theme (read by the mode-expansion preprocessor)
 *   2. construct a fresh StyleDictionary from the DTCG source
 *   3. clean + build css / android / compose / ios / ios-swift
 *
 * Builds run strictly sequentially so the module-level "active theme" the
 * preprocessor reads is always correct.
 */

import StyleDictionaryModule from 'style-dictionary'

import { SOURCE, buildPlatforms } from '../config.mjs'
import {
	THEME_MATRIX,
	expandModesPreprocessor,
	setActiveTheme,
} from './modes/expand.mjs'
import { registerModern } from './transforms/index.mjs'
import { registerLegacy } from './legacy/formats.mjs'

const StyleDictionary = StyleDictionaryModule.default ?? StyleDictionaryModule

// --- register custom hooks once (preprocessor + transforms + legacy) -------
StyleDictionary.registerPreprocessor(expandModesPreprocessor)
registerModern(StyleDictionary)
registerLegacy(StyleDictionary)

// --- derive transform groups -----------------------------------------------
// We start from the built-in groups and surgically swap transforms:
//   • css     — replace shadow/css/shorthand → tkns/shadow/css (hex8 → rgba),
//               add tkns/blur/css, and use our prefixed-kebab name transform.
//   • native  — replace the rem→{dp,sp,float,CGFloat} transforms (which ×16 the
//               number, treating px as rem) with px-1:1 equivalents.
// The replacement map keeps everything else (attribute/cti, name/*, color/*)
// identical so the platform formats render the same shape.
const NATIVE_SIZE_SWAP = {
	'size/remToSp': 'tkns/size/android/sp',
	'size/remToDp': 'tkns/size/android/dp',
	'size/remToFloat': 'tkns/size/ios/float',
	'size/swift/remToCGFloat': 'tkns/size/swift/cgfloat',
	'size/compose/remToSp': 'tkns/size/compose/sp',
	'size/compose/remToDp': 'tkns/size/compose/dp',
	'size/compose/em': 'tkns/size/compose/em',
}

function deriveGroups() {
	const probe = new StyleDictionary({ source: [], platforms: {} })
	const base = probe.hooks.transformGroups

	const css = base.css
		.map((t) => (t === 'name/kebab' ? 'tkns/name/kebab' : t))
		.filter((t) => t !== 'shadow/css/shorthand')
		.concat(['tkns/shadow/css', 'tkns/blur/css'])

	StyleDictionary.registerTransformGroup({ name: 'tkns/css', transforms: css })

	const swapNative = (groupName) =>
		base[groupName].map((t) => NATIVE_SIZE_SWAP[t] ?? t)

	StyleDictionary.registerTransformGroup({ name: 'tkns/android', transforms: swapNative('android') })
	StyleDictionary.registerTransformGroup({ name: 'tkns/compose', transforms: swapNative('compose') })
	StyleDictionary.registerTransformGroup({ name: 'tkns/ios', transforms: swapNative('ios') })
	StyleDictionary.registerTransformGroup({ name: 'tkns/ios-swift', transforms: swapNative('ios-swift') })

	// Legacy group: attribute/cti + a unique path-derived name (silences SD's
	// collision warning). References still resolve (SD always flattens refs);
	// the legacy formats render literals from token.path + resolved $value, so
	// no value transforms are wanted here.
	StyleDictionary.registerTransformGroup({
		name: 'tkns/legacy',
		transforms: ['attribute/cti', 'tkns/legacy/name'],
	})

	return {
		css: 'tkns/css',
		android: 'tkns/android',
		compose: 'tkns/compose',
		ios: 'tkns/ios',
		'ios-swift': 'tkns/ios-swift',
		legacy: 'tkns/legacy',
	}
}

const GROUPS = deriveGroups()

// --- build every theme ------------------------------------------------------
for (const theme of THEME_MATRIX) {
	setActiveTheme(theme)

	const sd = new StyleDictionary({
		source: SOURCE,
		usesDtcg: true,
		preprocessors: ['tkns/expand-modes'],
		log: { warnings: 'warn', verbosity: 'default', errors: 'throw' },
		platforms: buildPlatforms(theme.name, GROUPS, theme.colorMode),
	})

	await sd.cleanAllPlatforms()
	await sd.buildAllPlatforms()
	console.log(`built ${theme.name} (platform=${theme.platform}, color=${theme.colorMode})`)
}

console.log(`\ndone — ${THEME_MATRIX.length} themes built into dist/themes/vk/milkshake/`)
