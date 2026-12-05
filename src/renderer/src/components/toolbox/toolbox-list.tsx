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
import { categoryLabel, runtimeLabel } from './toolbox-taxonomy'
import type { Toolbox } from './use-toolbox'

/** The category filter's options: every category, without an empty entry. */
const CATEGORY_FILTERS = [
  { value: '', label: label('toolbox.allCategories') },
  ...SEED_CATEGORIES.map((category) => ({ value: category.id, label: category.label }))
]

/** One selectable row: name, description, then the compact metadata line. */
function ToolRow({
  tool,
  selected,
  rowRefs,
  onSelect
}: {
  tool: ToolSummary
  selected: boolean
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
      </button>
    </li>
  )
}

/** Search, category and the archived toggle. */
function ToolboxFilters({
  query,
  category,
  includeArchived,
  onQueryChange,
  onCategoryChange,
  onToggleArchived
}: {
  query: string
  category: string
  includeArchived: boolean
  onQueryChange: (value: string) => void
  onCategoryChange: (value: string) => void
  onToggleArchived: () => void
}): React.JSX.Element {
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

/** Everything the list renders and calls back with; the pane reuses it. */
export interface ToolboxListProps {
  toolbox: Toolbox
  visible: ToolSummary[]
  query: string
  category: string
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
  onQueryChange: (value: string) => void
  onCategoryChange: (value: string) => void
  onToggleArchived: () => void
  onSelect: (id: string) => void
  onRetry: () => void
  onNew: () => void
}

/** Filters, the four list states, and the selectable rows. */
export function ToolboxList({
  toolbox,
  visible,
  query,
  category,
  rowRefs,
  onQueryChange,
  onCategoryChange,
  onToggleArchived,
  onSelect,
  onRetry,
  onNew
}: ToolboxListProps): React.JSX.Element {
  const { tools, loading, loadError, includeArchived, selectedID } = toolbox
  return (
    <section aria-label={label('toolbox.title')} className="flex min-h-0 flex-1 flex-col">
      <h2 className="sr-only">{label('toolbox.title')}</h2>
      <ToolboxFilters
        query={query}
        category={category}
        includeArchived={includeArchived}
        onQueryChange={onQueryChange}
        onCategoryChange={onCategoryChange}
        onToggleArchived={onToggleArchived}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <ToolboxStates
          tools={tools}
          visible={visible}
          loading={loading}
          loadError={loadError}
          query={query}
          category={category}
          onRetry={onRetry}
          onNew={onNew}
        />
        {visible.length > 0 ? (
          <Stack as="ul" gap={1}>
            {visible.map((tool) => (
              <ToolRow
                key={tool.id}
                tool={tool}
                selected={tool.id === selectedID}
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
