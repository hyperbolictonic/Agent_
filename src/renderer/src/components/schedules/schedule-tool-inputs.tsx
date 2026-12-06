import { label } from '../../../../shared/labels'
import type { ToolInputs } from '../../../../shared/tool-types'
import { MetaText, Stack } from '@/components/common'

/** The declared inputs of a tool: name, type, and whether it is required. */
export function ScheduleToolInputs({ inputs }: { inputs: ToolInputs }): React.JSX.Element {
  const names = Object.keys(inputs.properties)
  return (
    <Stack gap={1}>
      <MetaText>{label('schedules.form.toolInputs')}</MetaText>
      {names.length === 0 ? (
        <MetaText>{label('schedules.form.toolNoInputs')}</MetaText>
      ) : (
        names.map((name) => (
          <MetaText as="div" key={name}>
            <span className="font-mono">
              {name}: {inputs.properties[name].type}
            </span>
            {inputs.required.includes(name) ? ` · ${label('schedules.form.toolRequired')}` : ''}
          </MetaText>
        ))
      )}
    </Stack>
  )
}
