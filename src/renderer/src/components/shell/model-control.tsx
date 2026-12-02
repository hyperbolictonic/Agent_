import { label } from '../../../../shared/labels'
import type { ModelRef } from '../../../../shared/types'
import { cn } from 'cn'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useAppStore } from '@/stores/app-store'

/** The stable key for one model. */
function keyOf(model: { providerID: string; id: string }): string {
  return `${model.providerID}/${model.id}`
}

/** Models grouped by provider, in catalog order. */
function groupedModels<T extends { providerID: string }>(models: T[]): Array<[string, T[]]> {
  const groups = new Map<string, T[]>()
  for (const model of models) {
    const list = groups.get(model.providerID) ?? []
    list.push(model)
    groups.set(model.providerID, list)
  }
  return [...groups]
}

/** The reasoning variants the selected model offers, empty when it has none. */
function variantsOf(
  value: ModelRef | undefined,
  models: Array<{ providerID: string; id: string; variants?: string[] }>
): string[] {
  const current = value ? models.find((model) => keyOf(model) === keyOf(value)) : undefined
  return current?.variants ?? []
}

/** The model picker alone, for callers that place model and reasoning in separate slots. */
export function ModelSelect({
  value,
  disabled,
  ariaLabel,
  className,
  onChange
}: {
  value?: ModelRef
  disabled?: boolean
  ariaLabel?: string
  className?: string
  onChange: (model: ModelRef) => void
}): React.JSX.Element {
  const models = useAppStore((state) => state.models)

  return (
    <Select
      value={value ? keyOf(value) : null}
      disabled={disabled || models.length === 0}
      onValueChange={(next) => {
        const model = models.find((item) => keyOf(item) === next)
        if (model) onChange({ providerID: model.providerID, id: model.id })
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={ariaLabel ?? label('chat.model')}
        className={cn('w-48 text-xs', className)}
      >
        <SelectValue placeholder={label('chat.default')}>
          {(key: string | null) =>
            models.find((model) => keyOf(model) === key)?.name ?? label('chat.default')
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false}>
        {groupedModels(models).map(([provider, items]) => (
          <SelectGroup key={provider}>
            <SelectLabel>{provider}</SelectLabel>
            {items.map((model) => (
              <SelectItem key={keyOf(model)} value={keyOf(model)}>
                {model.name}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * The reasoning picker alone, or nothing when the selected model has no
 * variants, for callers that place model and reasoning in separate slots.
 */
export function ReasoningSelect({
  value,
  disabled,
  ariaLabel,
  className,
  onChange
}: {
  value?: ModelRef
  disabled?: boolean
  ariaLabel?: string
  className?: string
  onChange: (model: ModelRef) => void
}): React.JSX.Element | null {
  const models = useAppStore((state) => state.models)
  const variants = variantsOf(value, models)
  if (!value || variants.length === 0) return null

  return (
    <Select
      value={value.variant ?? 'default'}
      disabled={disabled}
      onValueChange={(next) =>
        onChange({
          providerID: value.providerID,
          id: value.id,
          variant: next && next !== 'default' ? next : undefined
        })
      }
    >
      <SelectTrigger
        size="sm"
        aria-label={ariaLabel ?? label('chat.reasoning')}
        className={cn('w-24 text-xs capitalize', className)}
      >
        <SelectValue>
          {(key: string | null) => (key && key !== 'default' ? key : label('chat.default'))}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false}>
        <SelectItem value="default">{label('chat.default')}</SelectItem>
        {variants.map((variant) => (
          <SelectItem key={variant} value={variant}>
            {variant}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** A themed model picker with the model's reasoning variants beside it. */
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
  const variants = withReasoning ? variantsOf(value, models) : []

  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <ModelSelect value={value} disabled={disabled} onChange={onChange} />
      {variants.length > 0 && value ? (
        <ReasoningSelect value={value} disabled={disabled} onChange={onChange} />
      ) : null}
    </span>
  )
}
