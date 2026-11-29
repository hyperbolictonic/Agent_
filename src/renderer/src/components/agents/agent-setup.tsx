import { label } from '../../../../shared/labels'
import type { Bot, ModelRef } from '../../../../shared/types'
import { AGENT_SKILLS } from '../../../../shared/skills'
import { DEFAULT_ROLE_ID } from '../../../../shared/roles'
import {
  EnumSelect,
  FieldLabel,
  HintText,
  LabeledField,
  MetaText,
  Row,
  Stack,
  Title,
  ToggleSwitch
} from '@/components/common'
import { Button } from '@/components/ui/button'
import { SelectField } from '@/components/shell/select-field'
import { modelFromValue, modelSelectOptions, modelValue } from '@/lib/model-options'
import { useAppStore } from '@/stores/app-store'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'

function ModelSlot({
  name,
  model,
  options,
  onChange
}: {
  name: string
  model?: ModelRef
  options: { value: string; label: string; group?: string }[]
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
            {label('agents.clearModel')}
          </Button>
        ) : null}
      </Row>
    </LabeledField>
  )
}

/** Role, model slots, and extra skills for one agent. */
export function AgentSetup({ bot }: { bot: Bot }): React.JSX.Element {
  const updateBot = useAppStore((state) => state.updateBot)
  const models = useAppStore((state) => state.models)
  const roles = useAgentSettingsStore((state) => state.roles)
  const options = modelSelectOptions(models)
  const profile = bot.profile ?? { roleID: DEFAULT_ROLE_ID, skillIDs: [] }

  const setProfile = (patch: {
    roleID?: string
    freeModel?: ModelRef | null
    paidModel?: ModelRef | null
    skillIDs?: string[]
  }): void => {
    void updateBot(bot.id, { profile: patch })
  }

  const toggleSkill = (id: string): void => {
    const next = profile.skillIDs.includes(id)
      ? profile.skillIDs.filter((item) => item !== id)
      : [...profile.skillIDs, id]
    setProfile({ skillIDs: next })
  }

  return (
    <div className="rounded-lg border border-border p-4 text-sm">
      <Title as="h3" className="mb-2">
        {label('agents.setup')}
      </Title>
      <Stack className="gap-4">
        <LabeledField label={label('agents.role')}>
          <EnumSelect
            value={profile.roleID}
            options={roles.map((role) => ({ value: role.id, label: role.name }))}
            ariaLabel={label('agents.role')}
            onChange={(roleID) => setProfile({ roleID })}
            className="w-56"
          />
          <HintText className="p-0">{label('agents.roleHint')}</HintText>
        </LabeledField>

        <div className="grid gap-4 sm:grid-cols-2">
          <ModelSlot
            name={label('agents.freeModel')}
            model={profile.freeModel}
            options={options}
            onChange={(model) => setProfile({ freeModel: model })}
          />
          <ModelSlot
            name={label('agents.paidModel')}
            model={profile.paidModel}
            options={options}
            onChange={(model) => setProfile({ paidModel: model })}
          />
        </div>
        <HintText className="p-0">{label('agents.modelHint')}</HintText>

        <div className="flex flex-col gap-2">
          <FieldLabel>{label('agents.skills')}</FieldLabel>
          {AGENT_SKILLS.map((skill) => (
            <div key={skill.id} className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm">{skill.name}</div>
                <MetaText>{skill.summary}</MetaText>
              </div>
              <ToggleSwitch
                checked={profile.skillIDs.includes(skill.id)}
                labelText={skill.name}
                onChange={() => toggleSkill(skill.id)}
              />
            </div>
          ))}
          <HintText className="p-0">{label('agents.skillsHint')}</HintText>
        </div>
      </Stack>
    </div>
  )
}
