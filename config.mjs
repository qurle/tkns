/**
 * Shared modern-pipeline configuration.
 *
 * This is the MAIN build path (top level, not siloed). It holds the source,
 * output layout and the per-platform `files` definitions. `build.mjs` derives
 * the transform groups (built-in group + our composite shadow/blur handlers)
 * and stitches everything together per theme.
 */

export const SOURCE = ['themes/vk/milkshake/design.tokens.json']
export const OUT_ROOT = 'dist/themes/vk/milkshake'
export const PREFIX = ''

const isColor = (t) => (t.$type ?? t.type) === 'color'
const isDimension = (t) => (t.$type ?? t.type) === 'dimension'
// Composite tokens (shadow/blur) have no meaningful single-value form on the
// native platforms; SD would stringify them to "[object Object]". The whole-
// dictionary native formats (compose, ios-swift) must skip them — android/ios
// already do via their color/dimension filters.
const isNativeRenderable = (t) => {
	const ty = t.$type ?? t.type
	return ty !== 'shadow' && ty !== 'blur'
}

/**
 * Build the `platforms` map for one theme. Transform-group *names* are passed
 * in (build.mjs registers the derived groups so the custom shadow/blur
 * transforms run alongside the built-ins).
 *
 * `colorMode` (Light | Dark | base) is forwarded to the legacy formats so they
 * can pick the right hover/active tinting direction.
 */
export function buildPlatforms(themeName, groups, colorMode) {
	const dir = `${OUT_ROOT}/${themeName}`
	const legacyOpts = { themeName, colorMode }

	return {
		css: {
			transformGroup: groups.css,
			prefix: PREFIX,
			buildPath: `${dir}/css/`,
			options: { outputReferences: true },
			files: [{ destination: 'variables.css', format: 'css/variables' }],
		},

		android: {
			transformGroup: groups.android,
			prefix: PREFIX,
			buildPath: `${dir}/android/`,
			files: [
				{ destination: 'colors.xml', format: 'android/colors', filter: isColor },
				{ destination: 'dimens.xml', format: 'android/dimens', filter: isDimension },
				{ destination: 'font_dimens.xml', format: 'android/fontDimens', filter: isDimension },
			],
		},

		compose: {
			transformGroup: groups.compose,
			buildPath: `${dir}/compose/`,
			files: [
				{
					destination: 'StyleDictionary.kt',
					format: 'compose/object',
					filter: isNativeRenderable,
					options: { packageName: 'tkns', className: 'StyleDictionary', import: ['androidx.compose.ui.graphics.Color', 'androidx.compose.ui.unit.dp', 'androidx.compose.ui.unit.sp'] },
				},
			],
		},

		ios: {
			transformGroup: groups.ios,
			prefix: PREFIX,
			buildPath: `${dir}/ios/`,
			files: [
				{ destination: 'StyleDictionaryColor.h', format: 'ios/colors.h', options: { className: 'StyleDictionaryColor', type: 'StyleDictionaryColorName' }, filter: isColor },
				{ destination: 'StyleDictionaryColor.m', format: 'ios/colors.m', options: { className: 'StyleDictionaryColor', type: 'StyleDictionaryColorName' }, filter: isColor },
				{ destination: 'StyleDictionarySize.h', format: 'ios/static.h', options: { className: 'StyleDictionarySize', type: 'float' }, filter: isDimension },
				{ destination: 'StyleDictionarySize.m', format: 'ios/static.m', options: { className: 'StyleDictionarySize', type: 'float' }, filter: isDimension },
			],
		},

		'ios-swift': {
			transformGroup: groups['ios-swift'],
			buildPath: `${dir}/ios-swift/`,
			files: [{ destination: 'StyleDictionary.swift', format: 'ios-swift/class.swift', filter: isNativeRenderable, options: { className: 'StyleDictionary' } }],
		},

		// Legacy (vkui-tokens) "core" output. Resolved values only
		// (outputReferences off); var names + hover/active come from src/legacy.
		legacy: {
			transformGroup: groups.legacy,
			buildPath: `${dir}/legacy/`,
			options: { outputReferences: false },
			files: [
				{ destination: 'index.json', format: 'legacy/index.json', options: legacyOpts },
				{ destination: 'struct.json', format: 'legacy/struct.json', options: legacyOpts },
				{ destination: 'index.css', format: 'legacy/index.css', options: legacyOpts },
				{ destination: 'onlyColors.css', format: 'legacy/only-colors.css', options: legacyOpts },
				{ destination: 'onlyVariables.css', format: 'legacy/only-variables.css', options: legacyOpts },
			],
		},
	}
}
