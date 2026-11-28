/** Tokens from docs/brand (COLORS.md): 60 % neutral, 30 % navy, 10 % accent; verdict colours replace orange. */
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        background: '#FFFFFF',
        subtle: '#F7F6F4',
        border: '#E0DED9',
        'border-subtle': '#EEEDEA',
        primary: '#0D2853',
        'primary-hover': '#0B2148',
        accent: '#F58219',
        'accent-text': '#E06E0D',
        foreground: '#050E1F',
        secondary: '#66635C',
        muted: '#A8A49B',
        success: '#2EA84A',
        warning: '#F1A92B',
        error: '#E5484D',
        info: '#2E5793',
        'green-50': '#E7F6EE',
        'green-700': '#1E7A36',
        'amber-50': '#FEF4E6',
        'amber-700': '#B97A12',
        'red-50': '#FDECEC',
        'red-700': '#B42D31',
        'navy-50': '#EAEEF4',
        'navy-100': '#BCCBE3',
      },
      fontFamily: {
        heading: ['InstrumentSans-SemiBold'],
        'heading-bold': ['InstrumentSans-Bold'],
      },
    },
  },
  plugins: [],
};
