import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { SEED_CATEGORIES } from '../../../../shared/tool-categories'
import type { ToolSummary } from '../../../../shared/tool-types'
import {
  EnumSelect,
  HintText,
  MetaText,
  Row,
  SearchField,
  Stack,
  Title,
  ToggleSwitch
} from '@/components/common'
import { Button } from '@/components/ui/button'
import { relativeTime, useNow } from '@/lib/time'
import { categoryLabel, runtimeLabel, type TagCount } from './toolbox-taxonomy'
import type { Toolbox } from './use-toolbox'

/** The category filter's options: every category, without an empty entry. */
const CATEGORY_FILTERS = [
  { value: '', label: label('toolbox.allCategories') },
  ...SEED_CATEGORIES.map((category) => ({ value: category.id, label: category.label }))
]

/** The lifetime counters as one quiet line: how often, and when last. */
function UsageLine({ tool, now }: { tool: ToolSummary; now: number }): React.JSX.Element | null {
  const usage = tool.usage
  if (!usage || usage.calls === 0) return null
  const time =
    usage.lastUsedAt === null ? label('toolbox.usage.never') : relativeTime(usage.lastUsedAt, now)
  const runs = label(usage.calls === 1 ? 'toolbox.usage.run' : 'toolbox.usage.runs', {
    count: usage.calls
  })
  return (
    <span className="text-[11px] text-muted-foreground">
      {`${runs} · ${label('toolbox.usage.lastUsed', { time })}`}
    </span>
  )
}

/** One selectable row: name, description, then the compact metadata line. */
function ToolRow({
  tool,
  selected,
  now,
  rowRefs,
  onSelect
}: {
  tool: ToolSummary
  selected: boolean
  now: number
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
  onSelect: () => void
}): React.JSX.Element {
  const archived = tool.archivedAt !== null
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        ref={(element) => {
          if (element) rowRefs.current.set(tool.id, element)
          else rowRefs.current.delete(tool.id)
        }}
        onClick={onSelect}
        className={cn(
          'flex w-full min-w-0 flex-col gap-0.5 rounded-lg border px-3 py-2 text-start outline-none transition-colors',
          'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
          selected ? 'border-border bg-muted' : 'border-transparent hover:bg-muted'
        )}
      >
        <Row as="span" className="min-w-0">
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{tool.name}</span>
          {archived ? (
            <span className="shrink-0 rounded-full border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              {label('toolbox.archived')}
            </span>
          ) : null}
        </Row>
        <span className="min-w-0 truncate text-xs text-muted-foreground">{tool.description}</span>
        <span className="flex min-w-0 max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          <span>{categoryLabel(tool.category)}</span>
          {tool.tags.length > 0 ? (
            <span className="min-w-0 max-w-full truncate">{tool.tags.join(', ')}</span>
          ) : null}
          <span>{runtimeLabel(tool.runtime)}</span>
          <span>{`v${tool.version}`}</span>
          <span>{new Date(tool.updatedAt).toLocaleString()}</span>
        </span>
        <UsageLine tool={tool} now={now} />
      </button>
    </li>
  )
}

/** One tag chip: the tag, how many shown tools carry it, and its pressed state. */
function TagChip({
  option,
  active,
  onToggle
}: {
  option: TagCount
  active: boolean
  onToggle: () => void
}): React.JSX.Element {
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? 'secondary' : 'outline'}
      aria-pressed={active}
      onClick={onToggle}
    >
      {`${option.tag} (${option.count})`}
    </Button>
  )
}

/** The tag facet above the rows: multi-select chips, and a clear action once any are on. */
function TagFilter({
  options,
  selected,
  onToggle,
  onClear
}: {
  options: TagCount[]
  selected: string[]
  onToggle: (tag: string) => void
  onClear: () => void
}): React.JSX.Element | null {
  if (options.length === 0) return null
  return (
    <div
      role="group"
      aria-label={label('toolbox.tagFilter')}
      className="flex flex-wrap items-center gap-1"
    >
      {options.map((option) => (
        <TagChip
          key={option.tag}
          option={option}
          active={selected.includes(option.tag)}
          onToggle={() => onToggle(option.tag)}
        />
      ))}
      {selected.length > 0 ? (
        <Button type="button" variant="ghost" size="sm" onClick={onClear}>
          {label('toolbox.tagFilterClear')}
        </Button>
      ) : null}
    </div>
  )
}

/** Search, category, the tag chips and the archived toggle. */
function ToolboxFilters({
  query,
  category,
  includeArchived,
  tagOptions,
  tags,
  onQueryChange,
  onCategoryChange,
  onToggleArchived,
  onToggleTag,
  onClearTags
}: Omit<ToolboxFilterProps, 'visible'>): React.JSX.Element {
  return (
    <div className="flex shrink-0 flex-col gap-2 border-b border-border/60 px-6 py-3">
      <SearchField
        value={query}
        onChange={onQueryChange}
        labelText={label('toolbox.search')}
        clearLabel={label('toolbox.searchClear')}
      />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <EnumSelect
          value={category}
          options={CATEGORY_FILTERS}
          ariaLabel={label('toolbox.categoryFilter')}
          onChange={onCategoryChange}
          className="min-w-0 flex-1"
        />
        <div className="flex shrink-0 items-center gap-2">
          <ToggleSwitch
            checked={includeArchived}
            labelText={label('toolbox.showArchived')}
            onChange={onToggleArchived}
          />
          <span aria-hidden>
            <MetaText>{label('toolbox.showArchived')}</MetaText>
          </span>
        </div>
      </div>
      <TagFilter
        options={tagOptions}
        selected={tags}
        onToggle={onToggleTag}
        onClear={onClearTags}
      />
    </div>
  )
}

/** Loading, load failure, the empty toolbox, and no matches. */
function ToolboxStates({
  tools,
  visible,
  loading,
  loadError,
  query,
  category,
  onRetry,
  onNew
}: {
  tools: ToolSummary[] | null
  visible: ToolSummary[]
  loading: boolean
  loadError: boolean
  query: string
  category: string
  onRetry: () => void
  onNew: () => void
}): React.JSX.Element {
  const unfiltered = query.trim() === '' && category === ''
  const empty = tools !== null && tools.length === 0 && unfiltered
  return (
    <>
      {loading && tools === null ? (
        <div role="status">
          <MetaText>{label('toolbox.loading')}</MetaText>
        </div>
      ) : null}
      {loadError ? (
        <Row className="mb-2 flex-wrap px-1">
          <HintText tone="danger" className="p-0">
            {label('toolbox.loadError')}
          </HintText>
          <Button variant="outline" size="sm" onClick={onRetry}>
            {label('toolbox.retry')}
          </Button>
        </Row>
      ) : null}
      {empty ? (
        <div className="flex flex-col gap-1 px-1">
          <Title as="h3">{label('toolbox.empty.title')}</Title>
          <MetaText>{label('toolbox.empty.description')}</MetaText>
          <Button className="mt-2 w-fit" size="sm" onClick={onNew}>
            {label('toolbox.new')}
          </Button>
        </div>
      ) : null}
      {tools !== null && !empty && visible.length === 0 ? (
        <div className="flex flex-col gap-1 px-1">
          <Title as="h3">{label('toolbox.noMatches.title')}</Title>
          <MetaText>{label('toolbox.noMatches.description')}</MetaText>
        </div>
      ) : null}
    </>
  )
}

/** The filter values and handlers the list and the page body share. */
export interface ToolboxFilterProps {
  /** The rows to show, ranked while a query is live. */
  visible: ToolSummary[]
  query: string
  category: string
  tags: string[]
  tagOptions: TagCount[]
  includeArchived: boolean
  searching: boolean
  searchFailed: boolean
  onQueryChange: (value: string) => void
  onCategoryChange: (value: string) => void
  onToggleArchived: () => void
  onToggleTag: (tag: string) => void
  onClearTags: () => void
}

/** Everything the list renders and calls back with; the pane reuses it. */
export interface ToolboxListProps extends ToolboxFilterProps {
  toolbox: Toolbox
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
  onSelect: (id: string) => void
  onRetry: () => void
  onNew: () => void
}

/** Filters, the four list states, and the selectable rows. */
export function ToolboxList({
  toolbox,
  rowRefs,
  onSelect,
  onRetry,
  onNew,
  ...filters
}: ToolboxListProps): React.JSX.Element {
  const { tools, loading, loadError, selectedID } = toolbox
  const now = useNow()
  return (
    <section aria-label={label('toolbox.title')} className="flex min-h-0 flex-1 flex-col">
      <h2 className="sr-only">{label('toolbox.title')}</h2>
      <ToolboxFilters {...filters} />
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <ToolboxStates
          tools={tools}
          visible={filters.visible}
          loading={loading}
          loadError={loadError}
          query={filters.query}
          category={filters.category}
          onRetry={onRetry}
          onNew={onNew}
        />
        {filters.searching ? (
          <div role="status" className="px-1">
            <MetaText>{label('toolbox.searching')}</MetaText>
          </div>
        ) : null}
        {filters.searchFailed ? (
          <HintText tone="danger" className="px-1">
            {label('toolbox.searchFailed')}
          </HintText>
        ) : null}
        {filters.visible.length > 0 ? (
          <Stack as="ul" gap={1}>
            {filters.visible.map((tool) => (
              <ToolRow
                key={tool.id}
                tool={tool}
                selected={tool.id === selectedID}
                now={now}
                rowRefs={rowRefs}
                onSelect={() => onSelect(tool.id)}
              />
            ))}
          </Stack>
        ) : null}
      </div>
    </section>
  )
}
