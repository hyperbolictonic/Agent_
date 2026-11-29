import { label } from '../../../../shared/labels'
import { AGENT_SKILLS } from '../../../../shared/skills'
import { FieldLabel, HintText, MetaText, ToggleSwitch } from '@/components/common'

/** The additive skill packs an agent can turn on. */
export function AgentSkills({
  skillIDs,
  onToggle
}: {
  skillIDs: string[]
  onToggle: (id: string) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <FieldLabel>{label('agents.skills')}</FieldLabel>
      {AGENT_SKILLS.map((skill) => (
        <div key={skill.id} className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm">{skill.name}</div>
            <MetaText>{skill.summary}</MetaText>
          </div>
          <ToggleSwitch
            checked={skillIDs.includes(skill.id)}
            labelText={skill.name}
            onChange={() => onToggle(skill.id)}
          />
        </div>
      ))}
      <HintText className="p-0">{label('agents.skillsHint')}</HintText>
    </div>
  )
}
