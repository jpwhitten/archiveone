// Which Sanity project and dataset the site reads. Neither is secret — the project id is
// part of every image URL — so they have defaults here. That lets any build work without
// extra setup, including Vercel preview builds, which do not get the production variables.
export const SANITY_PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || '8a9uapb4'
export const SANITY_DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'
