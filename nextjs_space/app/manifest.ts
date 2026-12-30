import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Alibi Club',
    short_name: 'Alibi Club',
    description: 'A party card game of absurd excuses and questionable evidence.',
    start_url: '/',
    display: 'standalone',
    background_color: '#143539',
    theme_color: '#143539',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  }
}
