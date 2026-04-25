import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    build: {
        outDir: 'dist',
    },
    server: {
        host: '0.0.0.0',
        port: 5173,
        proxy: {
            '/api': {
                target: 'http://backend:8000',
                changeOrigin: true
            },
            '/dashboard/api': {
                target: 'http://backend:8000',
                changeOrigin: true
            },
            '/dashboard/ws': {
                target: 'http://backend:8000',
                changeOrigin: true,
                ws: true
            },
            '/health': {
                target: 'http://backend:8000',
                changeOrigin: true
            },
            '/proxy': {
                target: 'http://backend:8000',
                changeOrigin: true,
                ws: true
            }
        }
    }
})
