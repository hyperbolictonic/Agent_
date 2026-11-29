import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { TeamStage } from '../../../../shared/team-types'
import { SectionHeading } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

function StageRow({
  stage,
  index,
  isLast,
  canRemove,
  canMoveDown,
  onRename,
  onMove,
  onRemove
}: {
  stage: TeamStage
  index: number
  isLast: boolean
  canRemove: boolean
  canMoveDown: boolean
  onRename: (name: string) => void
  onMove: (delta: number) => void
  onRemove: () => void
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-6 shrink-0 text-xs tabular-nums text-muted-foreground">
        {String(index + 1).padStart(2, '0')}
      </span>
      <Input
        aria-label={`${label('teams.stageName')} ${index + 1}`}
        value={stage.name}
        onChange={(event) => onRename(event.target.value)}
      />
      {isLast ? (
        <Badge variant="secondary">{label('teams.done')}</Badge>
      ) : (
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={label('teams.moveUp')}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ArrowUpIcon />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={label('teams.moveDown')}
            disabled={!canMoveDown}
            onClick={() => onMove(1)}
          >
            <ArrowDownIcon />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={label('teams.removeStage')}
            disabled={!canRemove}
            onClick={onRemove}
          >
            <Trash2Icon />
          </Button>
        </div>
      )}
    </div>
  )
}

/** Edit the ordered stages of a team workflow. The last stage is Done. */
export function WorkflowEditor({
  stages,
  onChange
}: {
  stages: TeamStage[]
  onChange: (stages: TeamStage[]) => void
}): React.JSX.Element {
  const lastIndex = stages.length - 1

  const rename = (index: number, name: string): void => {
    onChange(stages.map((stage, item) => (item === index ? { ...stage, name } : stage)))
  }

  const move = (index: number, delta: number): void => {
    const target = index + delta
    if (target < 0 || target >= lastIndex) return
    const next = [...stages]
    const current = next[index]
    next[index] = next[target]
    next[target] = current
    onChange(next)
  }

  const remove = (index: number): void => {
    if (stages.length <= 2 || index === lastIndex) return
    onChange(stages.filter((_, item) => item !== index))
  }

  const add = (): void => {
    const next = [...stages]
    const done = next.pop()
    next.push({ id: crypto.randomUUID(), name: label('teams.newStageName') })
    if (done) next.push(done)
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-1.5">
      <SectionHeading title={label('teams.workflow')} hint={label('teams.workflowHint')} />
      <div className="flex flex-col gap-1.5">
        {stages.map((stage, index) => (
          <StageRow
            key={stage.id}
            stage={stage}
            index={index}
            isLast={index === lastIndex}
            canRemove={stages.length > 2}
            canMoveDown={index < lastIndex - 1}
            onRename={(name) => rename(index, name)}
            onMove={(delta) => move(index, delta)}
            onRemove={() => remove(index)}
          />
        ))}
      </div>
      <Button type="button" variant="outline" size="sm" className="self-start" onClick={add}>
        <PlusIcon />
        {label('teams.addStage')}
      </Button>
    </div>
  )
}
