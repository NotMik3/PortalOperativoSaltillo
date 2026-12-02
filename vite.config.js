import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, las llamadas a /api se redirigen al servidor local (npm run serve) o a la nube.
//   VITE_API_TARGET=https://tu-proyecto.vercel.app npm run dev
const apiTarget = process.env.VITE_API_TARGET || 'http://localhost:8080';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // permite abrir el modo desarrollo desde un celular en la misma red
    proxy: { '/api': { target: apiTarget, changeOrigin: true } },
  },
  build: {
    rollupOptions: {
      output: {
        // Librerías grandes en archivos propios: se cachean y cargan en paralelo.
        manualChunks: {
          react: ['react', 'react-dom'],
          xlsx: ['xlsx'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
