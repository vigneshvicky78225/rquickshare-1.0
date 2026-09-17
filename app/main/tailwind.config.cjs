/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable no-undef */
const resolve = require('path').resolve

module.exports = {
	darkMode: 'class',
	content: [
		resolve(__dirname, 'index.html'),
		resolve(__dirname, 'src/**/*.{vue,ts}'),
		resolve(__dirname, '../common/vue_lib/src/**/*.{vue,ts}')
	],
	theme: {
		extend: {
			fontFamily: {
				sans: ['Roboto', 'sans-serif'],
			},
			colors: {
				m3: {
					primary: 'var(--m3-primary)',
					'on-primary': 'var(--m3-on-primary)',
					'primary-container': 'var(--m3-primary-container)',
					'on-primary-container': 'var(--m3-on-primary-container)',
					secondary: 'var(--m3-secondary)',
					'on-secondary': 'var(--m3-on-secondary)',
					'secondary-container': 'var(--m3-secondary-container)',
					'on-secondary-container': 'var(--m3-on-secondary-container)',
					surface: 'var(--m3-surface)',
					'on-surface': 'var(--m3-on-surface)',
					'surface-variant': 'var(--m3-surface-variant)',
					'on-surface-variant': 'var(--m3-on-surface-variant)',
					'surface-container-low': 'var(--m3-surface-container-low)',
					'surface-container': 'var(--m3-surface-container)',
					'surface-container-high': 'var(--m3-surface-container-high)',
					'surface-container-highest': 'var(--m3-surface-container-highest)',
					outline: 'var(--m3-outline)',
					'outline-variant': 'var(--m3-outline-variant)',
					error: 'var(--m3-error)',
					'on-error': 'var(--m3-on-error)',
					'error-container': 'var(--m3-error-container)',
					'on-error-container': 'var(--m3-on-error-container)',
					success: 'var(--m3-success)',
					'on-success': 'var(--m3-on-success)',
					'success-container': 'var(--m3-success-container)',
					'on-success-container': 'var(--m3-on-success-container)',
					warning: 'var(--m3-warning)',
					'on-warning': 'var(--m3-on-warning)',
					'warning-container': 'var(--m3-warning-container)',
					'on-warning-container': 'var(--m3-on-warning-container)',
					info: 'var(--m3-info)',
					'on-info': 'var(--m3-on-info)',
					'info-container': 'var(--m3-info-container)',
					'on-info-container': 'var(--m3-on-info-container)',
				}
			},
			boxShadow: {
				'm3-1': '0 1px 2px 0 rgba(0, 0, 0, 0.3), 0 1px 3px 1px rgba(0, 0, 0, 0.15)',
				'm3-2': '0 1px 2px 0 rgba(0, 0, 0, 0.3), 0 2px 6px 2px rgba(0, 0, 0, 0.15)',
				'm3-3': '0 1px 3px 0 rgba(0, 0, 0, 0.3), 0 4px 8px 3px rgba(0, 0, 0, 0.15)',
			}
		},
	},
	plugins: [
		require('@tailwindcss/typography'),
	],
}
