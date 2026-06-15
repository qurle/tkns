import { formats, transformGroups } from 'style-dictionary/enums'

const { cssVariables } = formats

export default {
  source: ['tokens.json'],
  source: ['tokens.json'],
  platforms: {
    css: {
      transformGroup: transformGroups.css,
      files: [
        {
          destination: 'global.css',
          format: cssVariables,
          // filter only the tokens that are inside the global object
          filter: (token) => token.path[0] === 'global',
        },
        // dynamically generate file outputs for each component
        ...generateComponentFiles(['button', 'select', 'switch']),
      ],
    },
  },
}