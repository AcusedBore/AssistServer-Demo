import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import pwa from './build/pwa.mjs'

export default defineConfig({ plugins: [tailwindcss(),pwa()], server: { proxy: { '/api': 'http://127.0.0.1:3000' } }, preview:{proxy:{'/api':'http://127.0.0.1:3000'}} })
