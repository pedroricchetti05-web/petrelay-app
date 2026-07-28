import type { Config } from 'tailwindcss';

// Paleta reaproveitada do protótipo (petrelay-prototype.html) para manter identidade visual
// entre o design validado e o app real.
const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2563EB',
          dark: '#1D4ED8',
          light: '#DBEAFE',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          dark: '#0B1120',
        },
        muted: {
          DEFAULT: '#64748B',
          dark: '#94A3B8',
        },
      },
      borderRadius: {
        card: '16px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.06), 0 1px 3px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};

export default config;
