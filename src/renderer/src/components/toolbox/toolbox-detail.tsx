import { label } from '../../../../shared/labels'
import type {
  ToolDetail,
  ToolManifest,
  ToolRunResult,
  ToolSummary,
  ToolUsage
} from '../../../../shared/tool-types'
import { FieldLabel, HintText, MetaText, Row, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'
import { ToolboxCode } from './toolbox-code'
import { categoryLabel, runtimeLabel } from './toolbox-taxonomy'
import { ToolboxRun } from './toolbox-run'
import type { ToolboxDetailError } from './use-toolbox'

/** An average run duration, in the unit that keeps the number short. */
function formatDuration(ms: number): string {
  if (ms < 1_000) return `${Math.round(ms)} ms`
  return `${(ms / 1_000).toFixed(1)} s`
}

/** The lifetime counters as facts; never-run stays explicit rather than zeroed. */
function UsageFacts({ usage }: { usage: ToolUsage | null }): React.JSX.Element {
  const never = label('toolbox.usage.never')
  const lastUsed = usage?.lastUsedAt == null ? never : new Date(usage.lastUsedAt).toLocaleString()
  return (
    <>
      <Fact term={label('toolbox.usage.calls')}>{usage?.calls ?? 0}</Fact>
      <Fact term={label('toolbox.usage.successes')}>{usage?.successes ?? 0}</Fact>
      <Fact term={label('toolbox.usage.failures')}>{usage?.failures ?? 0}</Fact>
      <Fact term={label('toolbox.usage.lastUsedField')}>{lastUsed}</Fact>
      <Fact term={label('toolbox.usage.average')}>
        {usage === null || usage.calls === 0 ? never : formatDuration(usage.avgDurationMs)}
      </Fact>
    </>
  )
}

/** One manifest fact: a quiet term and its value. */
function Fact({
  term,
  mono = false,
  children
}: {
  term: string
  mono?: boolean
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <>
      <dt className="text-muted-foreground">{term}</dt>
      <dd className={mono ? 'min-w-0 break-all font-mono' : 'min-w-0 break-words'}>{children}</dd>
    </>
  )
}

/** The full manifest, compact enough that code and Run stay easy to find. */
function ManifestFacts({
  manifest,
  usage
}: {
  manifest: ToolManifest
  usage: ToolUsage | null
}): React.JSX.Element {
  const none = label('toolbox.none')
  return (
    <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
      <Fact term={label('toolbox.id')} mono>
        {manifest.id}
      </Fact>
      <Fact term={label('toolbox.runtime')}>{runtimeLabel(manifest.runtime)}</Fact>
      <Fact term={label('toolbox.entry')} mono>
        {manifest.entry}
      </Fact>
      <Fact term={label('toolbox.output')}>
        {manifest.output === 'json' ? label('toolbox.outputJson') : label('toolbox.outputText')}
      </Fact>
      <Fact term={label('toolbox.scope')} mono>
        {manifest.scope}
      </Fact>
      <Fact term={label('toolbox.version')}>{`v${manifest.version}`}</Fact>
      <Fact term={label('toolbox.hash')} mono>
        {manifest.hash}
      </Fact>
      <Fact term={label('toolbox.created')}>{new Date(manifest.createdAt).toLocaleString()}</Fact>
      <Fact term={label('toolbox.updated')}>{new Date(manifest.updatedAt).toLocaleString()}</Fact>
      <Fact term={label('toolbox.dependencies')}>
        {manifest.dependencies.length > 0 ? manifest.dependencies.join(', ') : none}
      </Fact>
      <Fact term={label('toolbox.secrets')}>
        {manifest.secrets.length > 0 ? manifest.secrets.join(', ') : none}
      </Fact>
      <Fact term={label('toolbox.archivedAt')}>
        {manifest.archivedAt === null ? none : new Date(manifest.archivedAt).toLocaleString()}
      </Fact>
      <UsageFacts usage={usage} />
    </dl>
  )
}

/** Every declared input with its type, description, enum values and required mark. */
function Inputs({ manifest }: { manifest: ToolManifest }): React.JSX.Element {
  const properties = Object.entries(manifest.inputs.properties)
  const required = new Set(manifest.inputs.required)
  return (
    <section
      aria-label={label('toolbox.inputs')}
      className="flex flex-col gap-2 border-t border-border/60 pt-4"
    >
      <FieldLabel as="h3">{label('toolbox.inputs')}</FieldLabel>
      {properties.length === 0 ? (
        <MetaText>{label('toolbox.noInputs')}</MetaText>
      ) : (
        <Stack as="ul" gap={2}>
          {properties.map(([name, property]) => (
            <li key={name} className="flex min-w-0 flex-col gap-0.5">
              <Row as="span" wrap>
                <span className="break-all font-mono text-xs">{name}</span>
                <MetaText>{property.type}</MetaText>
                {required.has(name) ? (
                  <span className="rounded-full border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {label('toolbox.required')}
                  </span>
                ) : null}
              </Row>
              {property.description ? (
                <p className="break-words text-xs text-muted-foreground">{property.description}</p>
              ) : null}
              {property.enum && property.enum.length > 0 ? (
                <p className="break-words font-mono text-[11px] text-muted-foreground">
                  {property.enum.join(', ')}
                </p>
              ) : null}
            </li>
          ))}
        </Stack>
      )}
    </section>
  )
}

/** The focus targets and actions the header owns, shared with the page. */
interface DetailActions {
  headingRef: React.RefObject<HTMLHeadingElement | null>
  editButtonRef: React.RefObject<HTMLButtonElement | null>
  restoreButtonRef: React.RefObject<HTMLButtonElement | null>
  onEdit: () => void
  onArchive: () => void
  onRestore: () => void
}

/** Name, description, taxonomy, and the edit/archive/restore actions. */
function DetailHeader({
  toolId,
  name,
  detail,
  archived,
  headingRef,
  editButtonRef,
  restoreButtonRef,
  onEdit,
  onArchive,
  onRestore
}: DetailActions & {
  toolId: string
  name: string
  detail: ToolDetail | null
  archived: boolean
}): React.JSX.Element {
  return (
    <Stack as="header" gap={1}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <h2
            ref={headingRef}
            data-tool-id={toolId}
            tabIndex={-1}
            className="text-sm font-medium break-words outline-none"
          >
            {name}
          </h2>
          {detail ? (
            <p className="break-words text-sm text-muted-foreground">
              {detail.manifest.description}
            </p>
          ) : null}
          {detail ? (
            <MetaText as="div" className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{categoryLabel(detail.manifest.category)}</span>
              <span>
                {detail.manifest.tags.length > 0
                  ? detail.manifest.tags.join(', ')
                  : label('toolbox.none')}
              </span>
            </MetaText>
          ) : null}
        </div>
        {detail ? (
          <Row wrap>
            <Button
              ref={editButtonRef}
              variant="outline"
              size="sm"
              disabled={archived}
              onClick={onEdit}
            >
              {label('toolbox.edit')}
            </Button>
            {archived ? (
              <Button ref={restoreButtonRef} variant="outline" size="sm" onClick={onRestore}>
                {label('toolbox.restore')}
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={onArchive}>
                {label('toolbox.archive')}
              </Button>
            )}
          </Row>
        ) : null}
      </div>
      {archived ? <HintText className="p-0">{label('toolbox.archivedHint')}</HintText> : null}
    </Stack>
  )
}

/** Detail loading, missing tool, and unreadable manifest, each with its action. */
function DetailStates({
  loading,
  error,
  errorMessage,
  onRefresh,
  onRetry
}: {
  loading: boolean
  error: ToolboxDetailError | null
  errorMessage: string | null
  onRefresh: () => void
  onRetry: () => void
}): React.JSX.Element {
  if (loading) {
    return (
      <div role="status">
        <MetaText>{label('toolbox.detailLoading')}</MetaText>
      </div>
    )
  }
  if (error === 'missing') {
    return (
      <Stack gap={2}>
        <HintText tone="danger" className="p-0">
          {label('toolbox.missing')}
        </HintText>
        <Button variant="outline" size="sm" className="w-fit" onClick={onRefresh}>
          {label('toolbox.refresh')}
        </Button>
      </Stack>
    )
  }
  if (error !== 'unreadable') return <></>
  return (
    <div role="alert">
      <Stack gap={2}>
        <HintText tone="danger" className="p-0">
          {label('toolbox.unreadable')}
        </HintText>
        {errorMessage ? (
          <HintText tone="danger" className="break-words p-0">
            {errorMessage}
          </HintText>
        ) : null}
        <Button variant="outline" size="sm" className="w-fit" onClick={onRetry}>
          {label('toolbox.retry')}
        </Button>
      </Stack>
    </div>
  )
}

/** The heading, manifest facts, inputs, code and run panel for one tool. */
export function ToolboxDetail({
  selectedID,
  summary,
  detail,
  loading,
  error,
  errorMessage,
  headingRef,
  editButtonRef,
  restoreButtonRef,
  runPending,
  runResults,
  runError,
  onRun,
  onEdit,
  onArchive,
  onRestore,
  onRefresh,
  onRetry
}: DetailActions & {
  selectedID: string | null
  summary: ToolSummary | null
  detail: ToolDetail | null
  loading: boolean
  error: ToolboxDetailError | null
  errorMessage: string | null
  runPending: boolean
  runResults: ToolRunResult[]
  runError: string | null
  onRun: (input: unknown) => void
  onRefresh: () => void
  onRetry: () => void
}): React.JSX.Element {
  if (selectedID === null) {
    return <MetaText>{label('toolbox.select')}</MetaText>
  }
  const archived = detail?.manifest.archivedAt != null
  return (
    <article className="flex min-w-0 flex-col gap-5">
      <DetailHeader
        toolId={selectedID}
        name={detail?.manifest.name ?? summary?.name ?? selectedID}
        detail={detail}
        archived={archived}
        headingRef={headingRef}
        editButtonRef={editButtonRef}
        restoreButtonRef={restoreButtonRef}
        onEdit={onEdit}
        onArchive={onArchive}
        onRestore={onRestore}
      />
      <DetailStates
        loading={loading}
        error={error}
        errorMessage={errorMessage}
        onRefresh={onRefresh}
        onRetry={onRetry}
      />
      {detail ? (
        <>
          <ManifestFacts manifest={detail.manifest} usage={summary?.usage ?? null} />
          <Inputs manifest={detail.manifest} />
          <section
            aria-label={label('toolbox.code')}
            className="flex flex-col gap-2 border-t border-border/60 pt-4"
          >
            <FieldLabel as="h3">{label('toolbox.code')}</FieldLabel>
            <ToolboxCode code={detail.code} runtime={detail.manifest.runtime} />
          </section>
          <ToolboxRun
            key={detail.manifest.id}
            tool={detail}
            pending={runPending}
            results={runResults}
            error={runError}
            onRun={onRun}
          />
        </>
      ) : null}
    </article>
  )
}
