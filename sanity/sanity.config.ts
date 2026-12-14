import { defineConfig } from 'sanity'
import { structureTool } from 'sanity/structure'
import { visionTool } from '@sanity/vision'
import { orderableDocumentListDeskItem } from '@sanity/orderable-document-list'
import { schemaTypes } from './schema'
import { SANITY_DATASET, SANITY_PROJECT_ID } from '../lib/sanity/config'

export default defineConfig({
  name: 'archive-one',
  title: 'Archive One',
  basePath: '/studio',
  projectId: SANITY_PROJECT_ID,
  dataset: SANITY_DATASET,
  plugins: [
    structureTool({
      structure: (S, context) =>
        S.list()
          .title('Content')
          .items([
            orderableDocumentListDeskItem({
              type: 'photo',
              title: 'Photos',
              S,
              context,
            }),
            S.documentTypeListItem('collection').title('Collections'),
            S.divider(),
            S.listItem()
              .title('Orders')
              .child(
                S.documentTypeList('order')
                  .title('Orders')
                  .defaultOrdering([{ field: 'createdAt', direction: 'desc' }])
              ),
          ]),
    }),
    visionTool(),
  ],
  schema: { types: schemaTypes },
})
