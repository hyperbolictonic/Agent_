import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { SEED_CATEGORIES } from '../../../../shared/tool-categories'
import type { ToolSummary } from '../../../../shared/tool-types'
import { EnumSelect, HintText, LabeledField, MetaText, Row, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { filterTools } from './schedule-tool-input'
import { ScheduleToolInputs } from './schedule-tool-inputs'
import type { ScheduleToolsState } from './use-schedule-tools'

/** The category filter, the blank value standing for "all categories". */
const CATEGORY_OPTIONS = [
  { value: '', label: label('schedules.form.allCategories') },
  ...SEED_CATEGORIES.map((category) => ({ value: category.id, label: category.label }))
]

/** "Name (id)" — the label the picker shows and the pin is keyed by. */
function toolLabel(tool: ToolSummary): string {
  return `${tool.name} (${tool.id})`
}

/** The escape hatch when the search has no result: create the missing tool. */
function CreateToolButton({
  search,
  onCreate
}: {
  search: string
  onCreate: (name: string) => void
}): React.JSX.Element {
  return (
    <Button
      id="schedule-tool-create"
      type="button"
      variant="link"
      size="xs"
      className="h-auto w-fit px-0"
      onClick={() => onCreate(search.trim())}
    >
      {label('schedules.form.toolCreate')}
    </Button>
  )
}

/** Search, category, and the tool itself; the two filters are local to this view. */
function ToolPicker({
  source,
  toolID,
  onSelect,
  onCreate
}: {
  source: ScheduleToolsState
  toolID: string
  onSelect: (id: string, version: number | null) => void
  onCreate: (name: string) => void
}): React.JSX.Element {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const filtered = filterTools(source.tools, search, category)
  const selected = source.tools.find((tool) => tool.id === toolID)
  const options = filtered.map((tool) => ({ value: tool.id, label: toolLabel(tool) }))
  // Keep the chosen tool readable while a filter hides it from the list.
  if (selected && !filtered.some((tool) => tool.id === selected.id)) {
    options.unshift({ value: selected.id, label: toolLabel(selected) })
  }

  return (
    <Stack gap={2}>
      <LabeledField as="label" label={label('schedules.form.toolSearch')}>
        <Input
          type="search"
          value={search}
          autoComplete="off"
          placeholder={label('schedules.form.toolSearch')}
          onChange={(event) => setSearch(event.target.value)}
        />
      </LabeledField>
      <LabeledField label={label('schedules.form.toolCategory')}>
        <EnumSelect
          value={category}
          options={CATEGORY_OPTIONS}
          ariaLabel={label('schedules.form.toolCategory')}
          onChange={setCategory}
          className="w-full"
        />
      </LabeledField>
      <LabeledField label={label('schedules.form.tool')}>
        <EnumSelect
          id="schedule-tool-select"
          value={options.some((option) => option.value === toolID) ? toolID : ''}
          options={options}
          ariaLabel={label('schedules.form.tool')}
          placeholder={label('schedules.form.tool')}
          describedBy="schedule-tool-hint"
          invalid={toolID !== '' && !source.available}
          onChange={(id) =>
            onSelect(id, source.tools.find((tool) => tool.id === id)?.version ?? null)
          }
          className="w-full"
        />
        <div id="schedule-tool-hint">
          <HintText className="p-0">{label('schedules.form.toolHint')}</HintText>
        </div>
      </LabeledField>
      {source.loading ? <MetaText>{label('toolbox.loading')}</MetaText> : null}
      {source.failed ? (
        <HintText tone="danger" className="p-0">
          {label('toolbox.loadError')}
        </HintText>
      ) : null}
      {!source.loading && !source.failed && filtered.length === 0 && toolID === '' ? (
        <MetaText>{label('schedules.form.toolNoMatch')}</MetaText>
      ) : null}
      <CreateToolButton search={search} onCreate={onCreate} />
    </Stack>
  )
}

/** The pinned version, its stale warning, and the unavailable line. */
function PinStatus({
  toolID,
  version,
  currentVersion,
  available,
  loading,
  onUseCurrent
}: {
  toolID: string
  version: number | null
  currentVersion: number | null
  available: boolean
  loading: boolean
  onUseCurrent: (version: number) => void
}): React.JSX.Element | null {
  if (toolID === '' || loading) return null
  return (
    <>
      {version != null ? (
        <MetaText>{label('schedules.form.toolPinned', { version })}</MetaText>
      ) : null}
      {!available ? (
        <HintText tone="danger" className="p-0">
          {label('schedules.form.toolMissing')}
        </HintText>
      ) : null}
      {available && currentVersion != null && version != null && currentVersion !== version ? (
        <>
          <Row wrap>
            <HintText className="p-0">
              {label('schedules.form.toolCurrent', { version: currentVersion })}
            </HintText>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onUseCurrent(currentVersion)}
            >
              {label('schedules.form.toolUseCurrent', { version: currentVersion })}
            </Button>
          </Row>
          <MetaText>{label('schedules.form.toolSaveHint', { version })}</MetaText>
        </>
      ) : null}
    </>
  )
}

/** The pinned tool's declared inputs, so the JSON shape is visible before saving. */

/** The JSON object handed to the tool, with its error announced when it is not one. */
function ToolInput({
  value,
  valid,
  onChange
}: {
  value: string
  valid: boolean
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <>
      <LabeledField as="label" label={label('schedules.form.toolInput')}>
        <Textarea
          id="schedule-tool-input"
          value={value}
          spellCheck={false}
          className="max-h-48 min-h-24 font-mono text-xs"
          aria-invalid={valid ? undefined : true}
          aria-describedby={
            valid
              ? 'schedule-tool-input-hint'
              : 'schedule-tool-input-hint schedule-tool-input-error'
          }
          onChange={(event) => onChange(event.target.value)}
        />
      </LabeledField>
      <div id="schedule-tool-input-hint">
        <HintText className="p-0">{label('schedules.form.toolInputHint')}</HintText>
      </div>
      {valid ? null : (
        <div id="schedule-tool-input-error" role="alert">
          <HintText tone="danger" className="p-0">
            {label('schedules.form.toolInputError')}
          </HintText>
        </div>
      )}
    </>
  )
}

/**
 * Tool picker and JSON input for a tool-backed schedule: search, category
 * filter, the pin state, the declared inputs, and the input object. The dialog
 * owns every value; only the two filters are local to this view.
 */
export function ScheduleToolFields({
  source,
  toolID,
  version,
  inputText,
  inputValid,
  onSelect,
  onInput,
  onCreate
}: {
  source: ScheduleToolsState
  toolID: string
  version: number | null
  inputText: string
  /** Whether the typed JSON parses to a plain object. */
  inputValid: boolean
  /** Pins a tool and the version to run; null when the version is unknown. */
  onSelect: (id: string, version: number | null) => void
  onInput: (value: string) => void
  /** Opens the toolbox create form, seeded with the picker's search. */
  onCreate: (name: string) => void
}): React.JSX.Element {
  if (!source.loading && !source.failed && source.tools.length === 0) {
    return (
      <Stack gap={2}>
        <HintText className="p-0">{label('schedules.form.toolEmpty')}</HintText>
        <CreateToolButton search="" onCreate={onCreate} />
      </Stack>
    )
  }

  return (
    <Stack gap={2}>
      <ToolPicker source={source} toolID={toolID} onSelect={onSelect} onCreate={onCreate} />
      <PinStatus
        toolID={toolID}
        version={version}
        currentVersion={source.currentVersion}
        available={source.available}
        loading={source.loading}
        onUseCurrent={(current) => onSelect(toolID, current)}
      />
      {source.detail ? <ScheduleToolInputs inputs={source.detail.manifest.inputs} /> : null}
      <ToolInput value={inputText} valid={inputValid} onChange={onInput} />
    </Stack>
  )
}
