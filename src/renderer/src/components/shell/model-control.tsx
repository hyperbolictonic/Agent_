import { label } from '../../../../shared/labels'
import type { ModelRef } from '../../../../shared/types'
import { useAppStore } from '@/stores/app-store'

function keyOf(model: { providerID: string; id: string }): string {
  return `${model.providerID}/${model.id}`
}

/** A compact model picker with the model's reasoning variants beside it. */
export function ModelControl({
  value,
  disabled,
  withReasoning = true,
  onChange
}: {
  value?: ModelRef
  disabled?: boolean
  withReasoning?: boolean
  onChange: (model: ModelRef) => void
}): React.JSX.Element {
  const models = useAppStore((state) => state.models)
  const current = value ? models.find((model) => keyOf(model) === keyOf(value)) : undefined
  const variants = withReasoning ? (current?.variants ?? []) : []

  return (
    <span className="flex min-w-0 items-center gap-1">
      <select
        aria-label={label('chat.model')}
        value={value ? keyOf(value) : ''}
        disabled={disabled || models.length === 0}
        className="h-7 w-40 truncate rounded-md border border-input bg-transparent px-2 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
        onChange={(event) => {
          const model = models.find((item) => keyOf(item) === event.target.value)
          if (model) onChange({ providerID: model.providerID, id: model.id })
        }}
      >
        {value ? null : (
          <option value="" disabled>
            {label('chat.default')}
          </option>
        )}
        {models.map((model) => (
          <option key={keyOf(model)} value={keyOf(model)}>
            {model.name}
          </option>
        ))}
      </select>
      {variants.length > 0 && value ? (
        <select
          aria-label={label('chat.reasoning')}
          value={value.variant ?? ''}
          disabled={disabled}
          className="h-7 w-24 truncate rounded-md border border-input bg-transparent px-2 text-xs capitalize outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          onChange={(event) =>
            onChange({
              providerID: value.providerID,
              id: value.id,
              variant: event.target.value || undefined
            })
          }
        >
          <option value="">{label('chat.default')}</option>
          {variants.map((variant) => (
            <option key={variant} value={variant}>
              {variant}
            </option>
          ))}
        </select>
      ) : null}
    </span>
  )
}
