import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Bot } from '../../../../shared/types'
import type { Mission, MissionCard, Team, TeamStage } from '../../../../shared/team-types'
import { cardsByStage } from '../../../../shared/team-workflow'
import { FieldLabel, HintText, Title } from '@/components/common'
import { DetailHeader } from '@/components/settings/panel-flow'
import { Button } from '@/components/ui/button'
import { useTeamStore } from '@/stores/team-store'
import { BoardCard } from './board-card'
import { CardSheet } from './card-sheet'
import { MissionDeleteButton } from './mission-delete-button'

/** Mission identity: title, goal, workspace, and owning team. */
function BoardHeader({
  mission,
  team,
  actions
}: {
  mission: Mission
  team: Team
  actions?: React.ReactNode
}): React.JSX.Element {
  return (
    <header className="flex min-w-0 flex-col space-y-1.5">
      <div className="flex w-full items-start justify-between gap-2">
        <h2 className="truncate text-base font-medium">{mission.title}</h2>
        {actions}
      </div>
      <p className="line-clamp-2 text-sm text-muted-foreground">
        {mission.goal || label('missions.noGoal')}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5">
          <FieldLabel>{label('missions.workspace')}</FieldLabel>
          <span className="truncate font-mono" title={mission.workspace}>
            {mission.workspace}
          </span>
        </span>
        <span className="truncate">{team.name}</span>
      </div>
    </header>
  )
}

/** Shown instead of columns while the mission has no cards at all. */
function EmptyBoard({ onAdd }: { onAdd: () => void }): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-4 pb-6">
      <div className="flex max-w-xs flex-col items-center gap-3 rounded-xl border border-dashed border-border p-8 text-center">
        <p className="text-sm leading-6 text-muted-foreground">{label('missions.emptyBoard')}</p>
        <Button variant="outline" size="sm" onClick={onAdd}>
          <PlusIcon />
          {label('board.addCard')}
        </Button>
      </div>
    </div>
  )
}

/** Callbacks and context every board column needs. */
type BoardView = {
  mission: Mission
  bots: Bot[]
  onOpenCard: (cardID: string) => void
  onMove: (card: MissionCard, stageID: string) => Promise<void>
  onAddCard: (stageID: string | null) => void
}

/** One workflow stage: header, scrolling card list, add-card action. */
function StageColumn({
  stage,
  cards,
  mission,
  bots,
  onOpenCard,
  onMove,
  onAddCard
}: BoardView & {
  stage: TeamStage
  cards: MissionCard[]
}): React.JSX.Element {
  return (
    <section aria-label={stage.name} className="flex w-60 min-w-60 shrink-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        <Title as="h3" truncate>
          {stage.name}
        </Title>
        <span className="shrink-0 text-xs text-muted-foreground">
          {label('board.cardCount', { count: cards.length })}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto rounded-lg bg-muted/30 p-2">
        {cards.map((card) => (
          <BoardCard
            key={card.id}
            card={card}
            mission={mission}
            assignee={bots.find((bot) => bot.id === card.assigneeID) ?? null}
            onOpen={() => onOpenCard(card.id)}
            onMove={(stageID) => void onMove(card, stageID)}
          />
        ))}
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="mt-1 justify-start text-muted-foreground"
        onClick={() => onAddCard(stage.id)}
      >
        <PlusIcon />
        {label('board.addCard')}
      </Button>
    </section>
  )
}

/** The scrollable columns row; one column per workflow stage. */
function BoardColumns({
  mission,
  bots,
  grouped,
  onOpenCard,
  onMove,
  onAddCard
}: BoardView & { grouped: MissionCard[][] }): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto overflow-y-hidden px-4 pb-4">
      {mission.stages.map((stage, index) => (
        <StageColumn
          key={stage.id}
          stage={stage}
          cards={grouped[index] ?? []}
          mission={mission}
          bots={bots}
          onOpenCard={onOpenCard}
          onMove={onMove}
          onAddCard={onAddCard}
        />
      ))}
    </div>
  )
}

/** Kanban board for one mission: columns per stage, sheets for editing. */
export function MissionBoard({
  team,
  mission,
  bots,
  onBack
}: {
  team: Team
  mission: Mission
  bots: Bot[]
  onBack: () => void
}): React.JSX.Element {
  const createCard = useTeamStore((state) => state.createCard)
  const updateCard = useTeamStore((state) => state.updateCard)
  const removeCard = useTeamStore((state) => state.removeCard)
  const startCard = useTeamStore((state) => state.startCard)
  const error = useTeamStore((state) => state.error)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editCardID, setEditCardID] = useState<string | null>(null)
  const [newStageID, setNewStageID] = useState<string | null>(null)
  const [movedMessage, setMovedMessage] = useState('')

  const openCreate = (stageID: string | null): void => {
    setEditCardID(null)
    setNewStageID(stageID)
    setSheetOpen(true)
  }

  const openEdit = (cardID: string): void => {
    setNewStageID(null)
    setEditCardID(cardID)
    setSheetOpen(true)
  }

  const moveCard = async (card: MissionCard, stageID: string): Promise<void> => {
    const stage = mission.stages.find((item) => item.id === stageID)
    await updateCard({ missionID: mission.id, cardID: card.id, stageID })
    setMovedMessage(label('board.moved', { title: card.title, stage: stage?.name ?? stageID }))
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex flex-col gap-2 px-4 pb-3">
        <DetailHeader backLabel={label('missions.back')} onBack={onBack} />
        <BoardHeader
          mission={mission}
          team={team}
          actions={<MissionDeleteButton missionID={mission.id} />}
        />
        {error ? (
          <div role="alert">
            <HintText tone="danger">{error}</HintText>
          </div>
        ) : null}
      </div>
      {mission.cards.length === 0 ? (
        <EmptyBoard onAdd={() => openCreate(mission.stages[0]?.id ?? null)} />
      ) : (
        <BoardColumns
          mission={mission}
          grouped={cardsByStage(mission.cards, mission.stages)}
          bots={bots}
          onOpenCard={openEdit}
          onMove={moveCard}
          onAddCard={openCreate}
        />
      )}
      <p role="status" aria-live="polite" className="sr-only">
        {movedMessage}
      </p>
      <CardSheet
        open={sheetOpen}
        mission={mission}
        cardID={editCardID}
        initialStageID={newStageID ?? mission.stages[0]?.id ?? null}
        bots={bots}
        onOpenChange={setSheetOpen}
        onCreate={createCard}
        onUpdate={updateCard}
        onDelete={removeCard}
        onRun={startCard}
      />
    </div>
  )
}
