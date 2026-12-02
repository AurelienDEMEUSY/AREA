import vine from '@vinejs/vine'

export const createWorkflowValidator = vine.create({
  name: vine.string().minLength(1).maxLength(100),
  nodes: vine
    .array(
      vine.object({
        id: vine.string().minLength(1),
        type: vine.enum(['trigger', 'reaction', 'condition']),
        params: vine.record(vine.any()),
      })
    )
    .minLength(1)
    .maxLength(20),
})
