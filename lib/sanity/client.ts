import { createClient } from '@sanity/client'
import { SANITY_DATASET as dataset, SANITY_PROJECT_ID as projectId } from './config'

export const sanityClient = createClient({
  projectId,
  dataset,
  apiVersion: '2024-01-01',
  useCdn: false,
})

export const sanityWriteClient = createClient({
  projectId,
  dataset,
  apiVersion: '2024-01-01',
  ...(process.env.SANITY_API_TOKEN ? { token: process.env.SANITY_API_TOKEN } : {}),
  useCdn: false,
})
