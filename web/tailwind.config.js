/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Poppins', 'Inter', 'system-ui', 'sans-serif'] },
      colors: {
        vino: '#8E1C48',
        acento: '#D97706',
        rosa: '#F8BBD0',
        tinta: '#1E293B',
      },
      boxShadow: {
        tarjeta: '0 4px 20px rgba(0,0,0,0.05)',
        flotante: '0 10px 30px rgba(0,0,0,0.08)',
      },
    },
  },
  plugins: [],
};
