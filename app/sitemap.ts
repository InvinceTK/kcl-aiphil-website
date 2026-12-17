import type { MetadataRoute } from 'next'
import { getProgrammes } from '@/lib/content'

const BASE = 'https://kcl-aiphi.com'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: BASE, lastModified: new Date(), changeFrequency: 'monthly', priority: 1 },
    ...getProgrammes().map(programme => ({
      url: `${BASE}/${programme.slug}`,
      lastModified: new Date(),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    { url: `${BASE}/events`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${BASE}/people`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE}/journal`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE}/fellowship`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 },
  ]
}
