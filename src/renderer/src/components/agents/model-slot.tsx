import { label } from '../../../../shared/labels'
import type { ModelRef } from '../../../../shared/types'
import { LabeledField, Row } from '@/components/common'
import { Button } from '@/components/ui/button'
import { SelectField } from '@/components/shell/select-field'
import { modelFromValue, modelValue } from '@/lib/model-options'

/** One free/paid model slot: a model select plus a reset to the inherited default. */
export function ModelSlot({
  name,
  model,
  options,
  clearLabel,
  onChange
}: {
  name: string
  model?: ModelRef
  options: { value: string; label: string; group?: string }[]
  clearLabel?: string
  onChange: (model: ModelRef | null) => void
}): React.JSX.Element {
  return (
    <LabeledField label={name}>
      <Row>
        <SelectField
          label={name}
          value={model ? modelValue(model) : ''}
          options={options}
          maxWidth="max-w-64"
          onChange={(value) => onChange(modelFromValue(value) ?? null)}
        />
        {model ? (
          <Button type="button" variant="ghost" size="xs" onClick={() => onChange(null)}>
            {clearLabel ?? label('agents.clearModel')}
          </Button>
        ) : null}
      </Row>
    </LabeledField>
  )
}
