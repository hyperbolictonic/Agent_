import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { CreateCardInput, UpdateCardInput } from '../../../../shared/team-contracts'
import type { Mission, MissionCard, StartCardResult } from '../../../../shared/team-types'
import { isCardBlocked } from '../../../../shared/team-workflow'
import type { Bot, ChatTurn, SessionSummary } from '../../../../shared/types'
import { HintText, LabeledField } from '@/components/common'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { useAppStore } from '@/stores/app-store'
import { DependencyPicker } from './dependency-picker'

/** The latest assistant reply: its text parts joined. */
function lastAssistantText(turns: ChatTurn[]): string {
  const last = turns.filter((turn) => turn.role === 'assistant').at(-1)
  if (!last) return ''
  return last.parts
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n\n')
    .trim()
}

/** Read-only report with a capture action once a run exists. */
function ReportSection({
  mission,
  card,
  onUpdate
}: {
  mission: Mission
  card: MissionCard
  onUpdate: (input: UpdateCardInput) => Promise<unknown>
}): React.JSX.Element {
  const sessionID = card.runSessionID
  const [latest, setLatest] = useState<string | null>(null)
  const [capturing, setCapturing] = useState(false)

  useEffect(() => {
    if (!sessionID) return
    let active = true
    void window.api
      .messages(sessionID)
      .then((turns) => {
        if (active) setLatest(lastAssistantText(turns))
      })
      .catch(() => {
        if (active) setLatest('')
      })
    return () => {
      active = false
    }
  }, [sessionID])

  const capture = async (): Promise<void> => {
    if (!latest) return
    setCapturing(true)
    try {
      await onUpdate({ missionID: mission.id, cardID: card.id, report: latest })
    } finally {
      setCapturing(false)
    }
  }

  return (
    <LabeledField label={label('cards.report')}>
      {sessionID ? null : <HintText className="p-0">{label('cards.noRun')}</HintText>}
      {card.report ? (
        <pre className="max-h-48 overflow-y-auto rounded-lg border border-border p-2 text-xs whitespace-pre-wrap">
          {card.report}
        </pre>
      ) : (
        <HintText className="p-0">{label('cards.noReport')}</HintText>
      )}
      {sessionID ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          disabled={!latest || capturing}
          onClick={() => void capture()}
        >
          {label('cards.captureReport')}
        </Button>
      ) : null}
    </LabeledField>
  )
}

/** String-select used for assignee and stage; options are (value, label) pairs. */
function StringSelect({
  ariaLabel,
  value,
  items,
  onChange
}: {
  ariaLabel: string
  value: string
  items: { value: string; label: string }[]
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (typeof next === 'string') onChange(next)
      }}
      items={items}
    >
      <SelectTrigger aria-label={ariaLabel} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Start a run, open the linked one, or explain that dependencies block it. */
function RunButtons({
  mission,
  card,
  onRun,
  onClose
}: {
  mission: Mission
  card: MissionCard
  onRun: (input: { missionID: string; cardID: string }) => Promise<StartCardResult | undefined>
  onClose: () => void
}): React.JSX.Element {
  const [running, setRunning] = useState(false)

  const run = async (): Promise<void> => {
    setRunning(true)
    try {
      const result = await onRun({ missionID: mission.id, cardID: card.id })
      if (result) {
        void useAppStore.getState().openSession(result.session)
        onClose()
      }
    } finally {
      setRunning(false)
    }
  }

  const openRun = (): void => {
    if (!card.runSessionID) return
    const session: SessionSummary = {
      id: card.runSessionID,
      botID: card.assigneeID ?? '',
      title: card.title,
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
    void useAppStore.getState().openSession(session)
    onClose()
  }

  const blocked = isCardBlocked(card, mission)

  return (
    <>
      {blocked ? (
        <Button
          type="button"
          variant="outline"
          disabled
          className="h-auto whitespace-normal text-start"
        >
          {label('cards.blockedRun')}
        </Button>
      ) : (
        <Button type="button" variant="outline" disabled={running} onClick={() => void run()}>
          {label('cards.run')}
        </Button>
      )}
      {card.runSessionID ? (
        <Button type="button" variant="outline" onClick={openRun}>
          {label('cards.openRun')}
        </Button>
      ) : null}
    </>
  )
}

/** Local draft of one card. */
interface CardDraft {
  title: string
  description: string
  assigneeID: string
  stageID: string
  blockedBy: string[]
}

/** Run/delete handlers shared by the sheet, form, and footer. */
type CardActions = {
  onDelete: (input: { missionID: string; cardID: string }) => Promise<unknown>
  onRun: (input: { missionID: string; cardID: string }) => Promise<StartCardResult | undefined>
}

/** Create/update handlers for the sheet and form. */
type CardCrud = CardActions & {
  onCreate: (input: CreateCardInput) => Promise<unknown>
  onUpdate: (input: UpdateCardInput) => Promise<unknown>
}

/** The sheet's editable fields; report appears once a card exists. */
function CardFields({
  mission,
  card,
  bots,
  draft,
  onPatch,
  onUpdate
}: {
  mission: Mission
  card: MissionCard | null
  bots: Bot[]
  draft: CardDraft
  onPatch: (patch: Partial<CardDraft>) => void
  onUpdate: (input: UpdateCardInput) => Promise<unknown>
}): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4">
      <LabeledField as="label" label={label('cards.title')}>
        <Input
          aria-label={label('cards.title')}
          value={draft.title}
          autoFocus={!card}
          onChange={(event) => onPatch({ title: event.target.value })}
        />
      </LabeledField>
      <LabeledField as="label" label={label('cards.description')}>
        <Textarea
          aria-label={label('cards.description')}
          value={draft.description}
          rows={3}
          placeholder={label('cards.descriptionPlaceholder')}
          onChange={(event) => onPatch({ description: event.target.value })}
        />
      </LabeledField>
      <LabeledField label={label('cards.assignee')}>
        <StringSelect
          ariaLabel={label('cards.assignee')}
          value={draft.assigneeID}
          items={[
            { value: '', label: label('cards.unassigned') },
            ...bots.map((bot) => ({ value: bot.id, label: bot.name }))
          ]}
          onChange={(next) => onPatch({ assigneeID: next })}
        />
      </LabeledField>
      <LabeledField label={label('cards.stage')}>
        <StringSelect
          ariaLabel={label('cards.stage')}
          value={draft.stageID}
          items={mission.stages.map((stage) => ({ value: stage.id, label: stage.name }))}
          onChange={(next) => onPatch({ stageID: next })}
        />
      </LabeledField>
      <LabeledField label={label('cards.blockedBy')}>
        <DependencyPicker
          cards={mission.cards}
          stages={mission.stages}
          currentCardID={card?.id ?? null}
          value={draft.blockedBy}
          onChange={(next) => onPatch({ blockedBy: next })}
        />
      </LabeledField>
      {card ? <ReportSection mission={mission} card={card} onUpdate={onUpdate} /> : null}
    </div>
  )
}

/** Footer actions: delete on the left, then cancel, run, and save. */
function CardFooter({
  mission,
  card,
  titleFilled,
  onOpenChange,
  onDelete,
  onRun
}: CardActions & {
  mission: Mission
  card: MissionCard | null
  titleFilled: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const destroy = async (): Promise<void> => {
    if (!card) return
    await onDelete({ missionID: mission.id, cardID: card.id })
    onOpenChange(false)
  }

  return (
    <SheetFooter>
      <div className="flex flex-wrap items-center gap-2.5">
        {card ? (
          <Button
            type="button"
            variant="ghost"
            className="me-auto text-destructive hover:text-destructive"
            onClick={() => setConfirmingDelete(true)}
          >
            {label('cards.delete')}
          </Button>
        ) : null}
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          {label('common.cancel')}
        </Button>
        {card ? (
          <RunButtons
            mission={mission}
            card={card}
            onRun={onRun}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
        <Button type="submit" disabled={!titleFilled}>
          {label('cards.save')}
        </Button>
      </div>
      {card ? (
        <ConfirmDialog
          open={confirmingDelete}
          title={label('cards.delete')}
          description={label('cards.deleteConfirm')}
          confirmLabel={label('cards.delete')}
          cancelLabel={label('common.cancel')}
          destructive
          onConfirm={() => void destroy()}
          onOpenChange={setConfirmingDelete}
        />
      ) : null}
    </SheetFooter>
  )
}

/** Create-or-edit form; remounted via key whenever the sheet opens for another card. */
function CardForm({
  mission,
  card,
  initialStageID,
  bots,
  onOpenChange,
  onCreate,
  onUpdate,
  onDelete,
  onRun
}: CardCrud & {
  mission: Mission
  card: MissionCard | null
  initialStageID: string | null
  bots: Bot[]
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const [draft, setDraft] = useState<CardDraft>({
    title: card?.title ?? '',
    description: card?.description ?? '',
    assigneeID: card?.assigneeID ?? '',
    stageID: card?.stageID ?? initialStageID ?? '',
    blockedBy: card?.blockedBy ?? []
  })

  const patch = (changes: Partial<CardDraft>): void =>
    setDraft((current) => ({ ...current, ...changes }))

  const save = async (): Promise<void> => {
    const clean = draft.title.trim()
    if (!clean) return
    const changes = {
      description: draft.description,
      stageID: draft.stageID,
      assigneeID: draft.assigneeID || null,
      blockedBy: draft.blockedBy
    }
    if (card) await onUpdate({ missionID: mission.id, cardID: card.id, title: clean, ...changes })
    else await onCreate({ missionID: mission.id, title: clean, ...changes })
    onOpenChange(false)
  }

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <CardFields
        mission={mission}
        card={card}
        bots={bots}
        draft={draft}
        onUpdate={onUpdate}
        onPatch={patch}
      />
      <CardFooter
        mission={mission}
        card={card}
        titleFilled={draft.title.trim() !== ''}
        onOpenChange={onOpenChange}
        onDelete={onDelete}
        onRun={onRun}
      />
    </form>
  )
}

/** Left sheet that creates or edits one mission card. */
export function CardSheet({
  open,
  mission,
  cardID,
  initialStageID,
  bots,
  onOpenChange,
  onCreate,
  onUpdate,
  onDelete,
  onRun
}: CardCrud & {
  open: boolean
  mission: Mission
  cardID: string | null
  initialStageID: string | null
  bots: Bot[]
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const card = cardID ? (mission.cards.find((item) => item.id === cardID) ?? null) : null
  const stage = card?.stageID ?? initialStageID ?? mission.stages[0]?.id ?? null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="sm:max-w-xl data-[side=left]:sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{card ? label('cards.edit') : label('cards.new')}</SheetTitle>
          <SheetDescription>{mission.title}</SheetDescription>
        </SheetHeader>
        <CardForm
          key={`${open ? 'open' : 'shut'}:${card?.id ?? 'new'}:${stage ?? ''}`}
          mission={mission}
          card={card}
          initialStageID={stage}
          bots={bots}
          onOpenChange={onOpenChange}
          onCreate={onCreate}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onRun={onRun}
        />
      </SheetContent>
    </Sheet>
  )
}
