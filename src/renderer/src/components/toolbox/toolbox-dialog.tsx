import { AlertTriangleIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type {
  CreateToolInput,
  ToolDetail,
  ToolManifest,
  ToolReuseOverride,
  UpdateToolInput
} from '../../../../shared/tool-types'
import { CreateDialog, MetaText, Stack } from '@/components/common'
import {
  createPayload,
  draftFromDetail,
  emptyDraft,
  FIELD_IDS,
  safeErrorMessage,
  slugFromName,
  tagsFieldText,
  updatePayload,
  validateDraft,
  type FieldName,
  type ToolDraft,
  type ToolboxFieldErrors
} from './toolbox-form'
import { ToolboxFormFields } from './toolbox-form-fields'
import { ToolboxSimilar } from './toolbox-similar'
import {
  useToolCheck,
  useToolOverride,
  type ToolCheckState,
  type ToolOverrideState
} from './use-tool-check'

/** Focus the first field whose local validation failed. */
function focusFirstError(errors: ToolboxFieldErrors): void {
  const first = Object.keys(errors)[0] as FieldName | undefined
  if (!first) return
  document.getElementById(FIELD_IDS[first])?.focus()
}

/** Draft state, local validation, the derived id, and the guarded save call. */
function useToolboxSave({
  editing,
  initialName,
  initialDescription,
  onCreate,
  onUpdate,
  onSaved,
  errorRef
}: {
  editing: ToolDetail | null
  /** Seed for a new tool, so the schedule picker can carry its search over. */
  initialName?: string
  /** Seed description for a new tool, e.g. the prompt being converted. */
  initialDescription?: string
  onCreate: (input: CreateToolInput) => Promise<ToolManifest>
  onUpdate: (input: UpdateToolInput) => Promise<ToolManifest>
  onSaved: (manifest: ToolManifest) => void
  errorRef: React.RefObject<HTMLDivElement | null>
}): {
  draft: ToolDraft
  errors: ToolboxFieldErrors
  pending: boolean
  saveError: string | null
  change: <K extends keyof ToolDraft>(key: K, value: ToolDraft[K]) => void
  submit: (override?: ToolReuseOverride) => Promise<void>
} {
  const [draft, setDraft] = useState<ToolDraft>(() =>
    editing
      ? draftFromDetail(editing)
      : emptyDraft({ name: initialName, description: initialDescription })
  )
  const [idTouched, setIdTouched] = useState(editing !== null)
  const [errors, setErrors] = useState<ToolboxFieldErrors>({})
  const [pending, setPending] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const change = <K extends keyof ToolDraft>(key: K, value: ToolDraft[K]): void => {
    if (key === 'id') setIdTouched(true)
    setDraft((current) => {
      const next = { ...current, [key]: value }
      if (key === 'name' && editing === null && !idTouched) {
        next.id = slugFromName(String(value))
      }
      return next
    })
  }

  const submit = async (override?: ToolReuseOverride): Promise<void> => {
    if (pending) return
    const found = validateDraft(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      focusFirstError(found)
      return
    }
    setPending(true)
    setSaveError(null)
    try {
      const manifest = editing
        ? await onUpdate(updatePayload(draft))
        : await onCreate(createPayload(draft, override))
      onSaved(manifest)
    } catch (failure) {
      const message = safeErrorMessage(failure)
      setSaveError(message)
      if (editing === null && /already exists/i.test(message)) {
        setErrors((current) => ({ ...current, id: label('toolbox.invalidId') }))
      }
    } finally {
      setPending(false)
    }
  }

  // A failed save keeps the form mounted and moves focus to its error.
  useEffect(() => {
    if (saveError) errorRef.current?.focus()
  }, [saveError, errorRef])

  return { draft, errors, pending, saveError, change, submit }
}

/** The warning banner and the failed-save message, above the form fields. */
function DialogNotices({
  saveError,
  errorRef
}: {
  saveError: string | null
  errorRef: React.RefObject<HTMLDivElement | null>
}): React.JSX.Element {
  return (
    <>
      <p className="flex items-start gap-2 rounded-lg border border-destructive/30 p-3 text-xs text-destructive">
        <AlertTriangleIcon className="mt-px size-4 shrink-0" aria-hidden />
        <span>{label('toolbox.warning')}</span>
      </p>
      {saveError ? (
        <div
          ref={errorRef}
          role="alert"
          tabIndex={-1}
          className="rounded-lg border border-destructive/30 p-3 text-xs text-destructive outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <p className="font-medium">{label('toolbox.saveError')}</p>
          <p className="mt-1 break-words">{saveError}</p>
        </div>
      ) : null}
    </>
  )
}

/**
 * Whether the footer's submit is available, and the sentence that explains it:
 * an edit always saves, a create waits for the check and for its override.
 */
function saveGuard({
  creating,
  version,
  check,
  override,
  pending
}: {
  creating: boolean
  version: number
  check: ToolCheckState
  override: ToolOverrideState
  pending: boolean
}): { disabled: boolean; hint: string } {
  if (!creating) return { disabled: pending, hint: label('toolbox.versionBump', { version }) }
  const checking = check.status === 'checking'
  const needsOverride = override.required && !override.ready
  const verdict =
    check.status === 'ready' && check.check.verdict === 'ambiguous'
      ? label('toolbox.similar.ambiguous')
      : label('toolbox.similar.reuse')
  return {
    disabled: pending || checking || needsOverride,
    hint: checking
      ? label('toolbox.similar.checking')
      : needsOverride
        ? verdict
        : label('toolbox.requiredHint')
  }
}

/**
 * One create/edit form for both modes. The id is derived from the name until
 * the user edits it, and an edit always sends every editable field. Creating
 * checks for similar tools first and requires an explicit override for a
 * close match; the reason travels with the request.
 * @chrome form - Write a tool's manifest, files and check result before saving.
 * @surface toolbox.edit - Create or edit one local tool.
 */
export function ToolboxDialog({
  open,
  editing,
  initialName,
  initialDescription,
  title,
  submitLabel,
  context,
  onClose,
  onCreate,
  onUpdate,
  onSaved,
  onOpenMatch
}: {
  open: boolean
  editing: ToolDetail | null
  /** Seeds a new tool's name and id, e.g. from the schedule picker's search. */
  initialName?: string
  /** Seeds a new tool's description, e.g. from a schedule prompt being converted. */
  initialDescription?: string
  /** Overrides the dialog title when the form is opened for a specific job. */
  title?: string
  /** Overrides the submit label when saving also performs another action. */
  submitLabel?: string
  /** A line above the form explaining why it was opened, e.g. a conversion. */
  context?: string
  onClose: () => void
  onCreate: (input: CreateToolInput) => Promise<ToolManifest>
  onUpdate: (input: UpdateToolInput) => Promise<ToolManifest>
  onSaved: (manifest: ToolManifest) => void
  /** Opens an existing tool instead of creating a duplicate. */
  onOpenMatch: (id: string) => void
}): React.JSX.Element {
  const errorRef = useRef<HTMLDivElement>(null)
  const form = useToolboxSave({
    editing,
    initialName,
    initialDescription,
    onCreate,
    onUpdate,
    onSaved,
    errorRef
  })
  const creating = editing === null
  const check = useToolCheck(
    { name: form.draft.name, description: form.draft.description, category: form.draft.category },
    open && creating
  )
  const override = useToolOverride(check.state)
  const guard = saveGuard({
    creating,
    version: editing === null ? 1 : editing.manifest.version + 1,
    check: check.state,
    override,
    pending: form.pending
  })
  const ready = creating && check.state.status === 'ready' ? check.state.check : null

  return (
    <CreateDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !form.pending) onClose()
      }}
      title={title ?? (editing ? label('toolbox.editTitle') : label('toolbox.createTitle'))}
      description={label('toolbox.dialogDescription')}
      submitLabel={
        submitLabel ?? (editing ? label('toolbox.editSubmit') : label('toolbox.createSubmit'))
      }
      submitDisabled={guard.disabled}
      submitHint={guard.hint}
      contentClassName="sm:max-w-3xl"
      onSubmit={() => form.submit(override.result)}
    >
      <Stack gap={4}>
        {context ? <MetaText>{context}</MetaText> : null}
        <DialogNotices saveError={form.saveError} errorRef={errorRef} />
        <ToolboxFormFields
          draft={form.draft}
          errors={form.errors}
          editing={editing !== null}
          suggestions={
            ready ? { category: ready.suggestedCategory, tags: ready.suggestedTags } : undefined
          }
          onUseCategory={creating ? (id) => form.change('category', id) : undefined}
          onUseTags={
            ready ? () => form.change('tags', tagsFieldText(ready.suggestedTags)) : undefined
          }
          onChange={form.change}
          similar={
            creating ? (
              <ToolboxSimilar
                state={check.state}
                override={override}
                onRetry={check.retry}
                onOpen={onOpenMatch}
              />
            ) : null
          }
        />
      </Stack>
    </CreateDialog>
  )
}
