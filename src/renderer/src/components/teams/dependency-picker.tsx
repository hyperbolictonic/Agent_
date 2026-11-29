import { CheckIcon, XIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { MissionCard, TeamStage } from '../../../../shared/team-types'
import { doneStageID } from '../../../../shared/team-workflow'
import { HintText, SearchField } from '@/components/common'
import { cn } from 'cn'

/** One stage's share of the dependency options. */
interface StageGroup {
  stage: TeamStage
  cards: MissionCard[]
}

/** Cards that may block this one: never itself, never a Done card. */
function dependencyOptions(
  cards: MissionCard[],
  stages: TeamStage[],
  currentCardID: string | null
): MissionCard[] {
  const doneID = doneStageID(stages)
  return cards.filter((card) => card.id !== currentCardID && card.stageID !== doneID)
}

/** Keep workflow order; drop stages without options. */
function groupByStage(cards: MissionCard[], stages: TeamStage[]): StageGroup[] {
  return stages
    .map((stage) => ({ stage, cards: cards.filter((card) => card.stageID === stage.id) }))
    .filter((group) => group.cards.length > 0)
}

/** A chosen dependency with its remove control. */
function DependencyChip({
  card,
  onRemove
}: {
  card: MissionCard
  onRemove: () => void
}): React.JSX.Element {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-4xl bg-secondary py-0.5 pr-1 pl-2 text-xs text-secondary-foreground">
      <span className="truncate">{card.title}</span>
      <button
        type="button"
        aria-label={card.title}
        onClick={onRemove}
        className="inline-flex size-4 shrink-0 items-center justify-center rounded-full outline-none hover:bg-secondary-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <XIcon className="size-3" />
      </button>
    </span>
  )
}

/** A checkbox-style toggle for one dependency option. */
function DependencyRow({
  card,
  selected,
  onToggle
}: {
  card: MissionCard
  selected: boolean
  onToggle: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={cn(
        'flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50',
        selected && 'bg-muted/60'
      )}
    >
      <span
        aria-hidden
        className={cn(
          'flex size-4 shrink-0 items-center justify-center rounded border',
          selected
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-input dark:bg-input/30'
        )}
      >
        {selected ? <CheckIcon className="size-3" /> : null}
      </span>
      <span className="min-w-0 flex-1 truncate text-start">{card.title}</span>
    </button>
  )
}

/** Pick the cards this one waits on: searchable, grouped by stage, chips for the chosen ones. */
export function DependencyPicker({
  cards,
  stages,
  currentCardID,
  value,
  onChange
}: {
  cards: MissionCard[]
  stages: TeamStage[]
  currentCardID: string | null
  value: string[]
  onChange: (next: string[]) => void
}): React.JSX.Element {
  const [query, setQuery] = useState('')
  const options = useMemo(
    () => dependencyOptions(cards, stages, currentCardID),
    [cards, stages, currentCardID]
  )
  const needle = query.trim().toLowerCase()
  const visible = needle
    ? options.filter((card) => card.title.toLowerCase().includes(needle))
    : options
  const groups = groupByStage(visible, stages)
  const chosen = value
    .map((id) => cards.find((card) => card.id === id))
    .filter((card): card is MissionCard => Boolean(card))

  const toggle = (id: string): void => {
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id])
  }

  return (
    <div className="flex flex-col gap-2.5">
      {chosen.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {chosen.map((card) => (
            <DependencyChip key={card.id} card={card} onRemove={() => toggle(card.id)} />
          ))}
        </div>
      ) : null}
      <SearchField
        value={query}
        onChange={setQuery}
        labelText={label('cards.searchDependencies')}
        clearLabel={label('cards.clearSearch')}
      />
      {groups.length === 0 ? (
        <HintText className="p-0">{label('cards.noDependencyOptions')}</HintText>
      ) : (
        <div className="flex flex-col gap-2.5">
          {groups.map((group) => (
            <div key={group.stage.id} className="flex flex-col">
              <span className="px-2 py-1 text-xs font-medium text-muted-foreground">
                {group.stage.name}
              </span>
              {group.cards.map((card) => (
                <DependencyRow
                  key={card.id}
                  card={card}
                  selected={value.includes(card.id)}
                  onToggle={() => toggle(card.id)}
                />
              ))}
            </div>
          ))}
        </div>
      )}
      <HintText className="p-0">{label('cards.blockedByHint')}</HintText>
    </div>
  )
}
