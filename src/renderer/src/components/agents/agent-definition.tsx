import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { AgentProfile } from '../../../../shared/types'
import { HintText, LabeledField, Stack, Title } from '@/components/common'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { BotProfilePatch } from '@/stores/app-state'

interface Draft {
  description: string
  persona: string
  method: string
  output: string
  steps: string
}

function draftOf(profile: AgentProfile): Draft {
  return {
    description: profile.description ?? '',
    persona: profile.persona ?? '',
    method: profile.method ?? '',
    output: profile.output ?? '',
    steps: profile.steps ? String(profile.steps) : ''
  }
}

function Area({
  name,
  value,
  rows,
  placeholder,
  onChange,
  onCommit
}: {
  name: string
  value: string
  rows: number
  placeholder: string
  onChange: (value: string) => void
  onCommit: () => void
}): React.JSX.Element {
  return (
    <LabeledField as="label" label={name}>
      <Textarea
        aria-label={name}
        value={value}
        rows={rows}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onCommit}
      />
    </LabeledField>
  )
}

/**
 * Routing line, voice, method, output contract, and step budget for one agent.
 * Edits stay local until the field loses focus, so typing is not an IPC round-trip per key.
 */
export function AgentDefinition({
  profile,
  onChange
}: {
  profile: AgentProfile
  onChange: (patch: BotProfilePatch) => void
}): React.JSX.Element {
  const [draft, setDraft] = useState<Draft>(() => draftOf(profile))

  const update = (patch: Partial<Draft>): void => {
    setDraft((current) => ({ ...current, ...patch }))
  }

  const commit = (): void => {
    onChange({
      description: draft.description,
      persona: draft.persona,
      method: draft.method,
      output: draft.output,
      steps: draft.steps ? Number(draft.steps) : null
    })
  }

  return (
    <div className="rounded-lg border border-border p-4 text-sm">
      <Title as="h3" className="mb-2">
        {label('agents.definition')}
      </Title>
      <HintText className="p-0">{label('agents.definitionHint')}</HintText>
      <Stack className="mt-3">
        <LabeledField as="label" label={label('agents.usage')}>
          <Input
            aria-label={label('agents.usage')}
            value={draft.description}
            placeholder={label('agents.usagePlaceholder')}
            onChange={(event) => update({ description: event.target.value })}
            onBlur={commit}
          />
        </LabeledField>
        <Area
          name={label('agents.persona')}
          value={draft.persona}
          rows={2}
          placeholder={label('agents.personaPlaceholder')}
          onChange={(persona) => update({ persona })}
          onCommit={commit}
        />
        <Area
          name={label('agents.method')}
          value={draft.method}
          rows={3}
          placeholder={label('agents.methodPlaceholder')}
          onChange={(method) => update({ method })}
          onCommit={commit}
        />
        <Area
          name={label('agents.output')}
          value={draft.output}
          rows={2}
          placeholder={label('agents.outputPlaceholder')}
          onChange={(output) => update({ output })}
          onCommit={commit}
        />
        <LabeledField as="label" label={label('agents.steps')}>
          <Input
            type="number"
            min={1}
            max={50}
            aria-label={label('agents.steps')}
            value={draft.steps}
            placeholder={label('agents.stepsPlaceholder')}
            onChange={(event) => update({ steps: event.target.value })}
            onBlur={commit}
          />
          <HintText className="p-0">{label('agents.stepsHint')}</HintText>
        </LabeledField>
      </Stack>
    </div>
  )
}
