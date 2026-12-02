import type { HttpContext } from '@adonisjs/core/http'
import { errors } from '@vinejs/vine'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createWorkflowValidator } from '#validators/workflow'

const about = JSON.parse(readFileSync('about.json', 'utf8'))

export default class WorkflowsController {
  about() {
    return about
  }

  async store({ request, response }: HttpContext) {
    try {
      const body = await request.validateUsing(createWorkflowValidator)
      return response.created({ id: randomUUID(), ...body })
    } catch (error) {
      // Adonis answers 422 by default; the AREA contract wants 400
      if (error instanceof errors.E_VALIDATION_ERROR) {
        return response.badRequest({ error: 'validation_error', issues: error.messages })
      }
      throw error
    }
  }
}
