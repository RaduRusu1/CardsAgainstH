import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Card Table',
    short_name: 'Card Table',
    description: 'Party card games for 3 to 10 friends, each on their own screen.',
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
