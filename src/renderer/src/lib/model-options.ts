import type { ModelOption, ModelRef } from '../../../shared/types'

/** Stable value for one model in a select control. */
export function modelValue(model: ModelRef): string {
  return `${model.providerID}/${model.id}`
}

/** Parse a select value back into a model reference. */
export function modelFromValue(value: string): ModelRef | undefined {
  if (!value) return undefined
  const [providerID, ...rest] = value.split('/')
  if (!providerID || rest.length === 0) return undefined
  return { providerID, id: rest.join('/') }
}

/** Options for a grouped model select. */
export function modelSelectOptions(
  models: ModelOption[]
): { value: string; label: string; group: string }[] {
  return models.map((model) => ({
    value: modelValue(model),
    label: model.name,
    group: model.providerID
  }))
}
