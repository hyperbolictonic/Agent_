import { label } from '../../../../shared/labels'
import { SEED_CATEGORIES } from '../../../../shared/tool-categories'
import type { ToolRuntime } from '../../../../shared/tool-types'
import { EnumSelect, FieldLabel, HintText, LabeledField, Row, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { FIELD_IDS, type FieldName, type ToolDraft, type ToolboxFieldErrors } from './toolbox-form'

/** One form section: a heading and its fields, separated by spacing. */
function Group({
  heading,
  children
}: {
  heading: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Stack as="section" gap={2}>
      <FieldLabel as="h3">{heading}</FieldLabel>
      {children}
    </Stack>
  )
}

/** A field's validation message, addressed by the control's aria-describedby. */
function FieldError({
  name,
  message
}: {
  name: FieldName
  message?: string
}): React.JSX.Element | null {
  if (!message) return null
  return (
    <HintText id={`${FIELD_IDS[name]}-error`} tone="danger" className="p-0">
      {message}
    </HintText>
  )
}

/** The fields rendered as a textarea, each with its own height and font. */
type TextareaField = Extract<FieldName, 'description' | 'code' | 'inputs'>

const TEXTAREA_STYLE: Record<TextareaField, { rows?: number; className: string }> = {
  description: { className: 'max-h-24 min-h-16' },
  code: { rows: 12, className: 'max-h-72 min-h-48 resize-y font-mono text-xs' },
  inputs: { rows: 6, className: 'max-h-56 min-h-32 resize-y font-mono text-xs' }
}

/** The two-column row most field groups sit their controls in. */
function FieldColumns({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <div className="grid gap-2 sm:grid-cols-2">{children}</div>
}

/** One labelled control with the validation message it points at. */
function FieldColumn({
  labelText,
  as,
  field,
  error,
  hint,
  children
}: {
  labelText: string
  as?: 'div' | 'label'
  field?: FieldName
  error?: string
  /** Extra help text that belongs under the control, inside the same column. */
  hint?: React.ReactNode
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Stack gap={1}>
      <LabeledField label={labelText} as={as}>
        {children}
      </LabeledField>
      {hint}
      {field ? <FieldError name={field} message={error} /> : null}
    </Stack>
  )
}

/** An id-addressed textarea with its label, required mark and error message. */
function DraftTextarea({
  field,
  labelText,
  value,
  error,
  required = false,
  onChange
}: {
  field: TextareaField
  labelText: string
  value: string
  error?: string
  required?: boolean
  onChange: (value: string) => void
}): React.JSX.Element {
  const errorId = `${FIELD_IDS[field]}-error`
  const style = TEXTAREA_STYLE[field]
  return (
    <Stack gap={1}>
      <LabeledField label={labelText} as="label">
        <Textarea
          id={FIELD_IDS[field]}
          rows={style.rows}
          spellCheck={false}
          className={style.className}
          value={value}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      </LabeledField>
      <FieldError name={field} message={error} />
    </Stack>
  )
}

const CATEGORY_OPTIONS = SEED_CATEGORIES.map((category) => ({
  value: category.id,
  label: category.label
}))

const RUNTIME_OPTIONS: { value: ToolRuntime; label: string }[] = [
  { value: 'node', label: label('toolbox.runtimeNode') },
  { value: 'shell', label: label('toolbox.runtimeShell') }
]

const OUTPUT_OPTIONS: { value: 'text' | 'json'; label: string }[] = [
  { value: 'text', label: label('toolbox.outputText') },
  { value: 'json', label: label('toolbox.outputJson') }
]

/** Identity: name, slug id, and the one-line description. */
function IdentityFields({ draft, errors, editing, onChange }: FieldsProps): React.JSX.Element {
  return (
    <Group heading={label('toolbox.identity')}>
      <FieldColumns>
        <FieldColumn labelText={label('toolbox.name')} as="label" field="name" error={errors.name}>
          <Input
            id={FIELD_IDS.name}
            value={draft.name}
            autoComplete="off"
            aria-required
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${FIELD_IDS.name}-error` : undefined}
            onChange={(event) => onChange('name', event.target.value)}
          />
        </FieldColumn>
        <FieldColumn labelText={label('toolbox.id')} as="label" field="id" error={errors.id}>
          <Input
            id={FIELD_IDS.id}
            value={draft.id}
            readOnly={editing}
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
            aria-required
            aria-readonly={editing || undefined}
            aria-invalid={errors.id ? true : undefined}
            aria-describedby={errors.id ? `${FIELD_IDS.id}-error` : undefined}
            onChange={(event) => onChange('id', event.target.value)}
          />
        </FieldColumn>
      </FieldColumns>
      <DraftTextarea
        field="description"
        labelText={label('toolbox.descriptionField')}
        value={draft.description}
        error={errors.description}
        required
        onChange={(value) => onChange('description', value)}
      />
    </Group>
  )
}

/** The suggestions the reuse check offers; both are only shown for empty fields. */
export interface ToolSuggestions {
  category: { id: string; label: string } | null
  tags: string[]
}

/** One suggestion line: what is suggested, and the action that fills it in. */
function Suggestion({
  text,
  useLabel,
  ariaLabel,
  onUse
}: {
  text: string
  useLabel: string
  /** Names the suggestion, because both rows' visible text is "Use". */
  ariaLabel: string
  onUse: () => void
}): React.JSX.Element {
  return (
    <Row wrap className="gap-2">
      <HintText className="p-0">{text}</HintText>
      <Button type="button" variant="outline" size="sm" aria-label={ariaLabel} onClick={onUse}>
        {useLabel}
      </Button>
    </Row>
  )
}

/** Taxonomy: one required category and the optional comma-separated tags. */
function TaxonomyFields({
  draft,
  errors,
  suggestions,
  onUseCategory,
  onUseTags,
  onChange
}: FieldsProps): React.JSX.Element {
  const category = draft.category === '' ? (suggestions?.category ?? null) : null
  const tags = draft.tags.trim() === '' ? (suggestions?.tags ?? []) : []
  return (
    <Group heading={label('toolbox.taxonomy')}>
      <FieldColumns>
        <FieldColumn labelText={label('toolbox.category')} field="category" error={errors.category}>
          <EnumSelect
            id={FIELD_IDS.category}
            value={draft.category}
            options={CATEGORY_OPTIONS}
            ariaLabel={label('toolbox.category')}
            placeholder={label('toolbox.category')}
            describedBy={errors.category ? `${FIELD_IDS.category}-error` : undefined}
            invalid={errors.category !== undefined}
            onChange={(value) => onChange('category', value)}
            className="w-full"
          />
        </FieldColumn>
        <FieldColumn
          labelText={label('toolbox.tags')}
          as="label"
          hint={
            <div id="toolbox-tags-hint">
              <HintText className="p-0">{label('toolbox.tagsHint')}</HintText>
            </div>
          }
        >
          <Input
            id="toolbox-field-tags"
            value={draft.tags}
            autoComplete="off"
            aria-describedby="toolbox-tags-hint"
            onChange={(event) => onChange('tags', event.target.value)}
          />
        </FieldColumn>
      </FieldColumns>
      {category && onUseCategory ? (
        <Suggestion
          text={label('toolbox.similar.suggestedCategory', { category: category.label })}
          useLabel={label('toolbox.similar.useCategory')}
          ariaLabel={`${label('toolbox.similar.useCategory')} ${category.label}`}
          onUse={() => onUseCategory(category.id)}
        />
      ) : null}
      {tags.length > 0 && onUseTags ? (
        <Suggestion
          text={label('toolbox.similar.suggestedTags', { tags: tags.join(', ') })}
          useLabel={label('toolbox.similar.useTags')}
          ariaLabel={`${label('toolbox.similar.useTags')} ${tags.join(', ')}`}
          onUse={onUseTags}
        />
      ) : null}
    </Group>
  )
}

/** Runtime: node or shell, plus the entry file, which is never guessed. */
function RuntimeFields({ draft, errors, onChange }: FieldsProps): React.JSX.Element {
  return (
    <Group heading={label('toolbox.runtime')}>
      <FieldColumns>
        <LabeledField label={label('toolbox.runtime')}>
          <EnumSelect
            value={draft.runtime}
            options={RUNTIME_OPTIONS}
            ariaLabel={label('toolbox.runtime')}
            onChange={(value) => onChange('runtime', value)}
            className="w-full"
          />
        </LabeledField>
        <FieldColumn
          labelText={label('toolbox.entry')}
          as="label"
          field="entry"
          error={errors.entry}
        >
          <Input
            id={FIELD_IDS.entry}
            value={draft.entry}
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
            aria-required
            aria-invalid={errors.entry ? true : undefined}
            aria-describedby={errors.entry ? `${FIELD_IDS.entry}-error` : undefined}
            onChange={(event) => onChange('entry', event.target.value)}
          />
        </FieldColumn>
      </FieldColumns>
    </Group>
  )
}

/** Code: a plain monospace textarea, twelve lines tall and scrollable. */
function CodeFields({ draft, errors, onChange }: FieldsProps): React.JSX.Element {
  return (
    <Group heading={label('toolbox.code')}>
      <DraftTextarea
        field="code"
        labelText={label('toolbox.code')}
        value={draft.code}
        error={errors.code}
        required
        onChange={(value) => onChange('code', value)}
      />
    </Group>
  )
}

/** Advanced: the inputs JSON and the output kind, kept when editing. */
function AdvancedFields({ draft, errors, onChange }: FieldsProps): React.JSX.Element {
  return (
    <Group heading={label('toolbox.advanced')}>
      <DraftTextarea
        field="inputs"
        labelText={label('toolbox.inputsJson')}
        value={draft.inputsJson}
        error={errors.inputs}
        onChange={(value) => onChange('inputsJson', value)}
      />
      <LabeledField label={label('toolbox.output')}>
        <EnumSelect
          value={draft.output}
          options={OUTPUT_OPTIONS}
          ariaLabel={label('toolbox.output')}
          onChange={(value) => onChange('output', value)}
          className="w-full sm:w-48"
        />
      </LabeledField>
    </Group>
  )
}

interface FieldsProps {
  draft: ToolDraft
  errors: ToolboxFieldErrors
  editing: boolean
  /** The reuse check's suggestions; create mode only. */
  suggestions?: ToolSuggestions
  onUseCategory?(id: string): void
  onUseTags?(): void
  onChange: <K extends keyof ToolDraft>(key: K, value: ToolDraft[K]) => void
}

/** The grouped create/edit fields, in the contract's order. */
export function ToolboxFormFields(
  props: FieldsProps & { similar?: React.ReactNode }
): React.JSX.Element {
  return (
    <Stack gap={5}>
      <IdentityFields {...props} />
      {props.similar}
      <TaxonomyFields {...props} />
      <RuntimeFields {...props} />
      <CodeFields {...props} />
      <AdvancedFields {...props} />
    </Stack>
  )
}
