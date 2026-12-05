import { AlertTriangleIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type {
  CreateToolInput,
  ToolDetail,
  ToolManifest,
  UpdateToolInput
} from '../../../../shared/tool-types'
import { CreateDialog, Stack } from '@/components/common'
import {
  createPayload,
  draftFromDetail,
  emptyDraft,
  FIELD_IDS,
  safeErrorMessage,
  slugFromName,
  updatePayload,
  validateDraft,
  type FieldName,
  type ToolDraft,
  type ToolboxFieldErrors
} from './toolbox-form'
import { ToolboxFormFields } from './toolbox-form-fields'

/** Focus the first field whose local validation failed. */
function focusFirstError(errors: ToolboxFieldErrors): void {
  const first = Object.keys(errors)[0] as FieldName | undefined
  if (!first) return
  document.getElementById(FIELD_IDS[first])?.focus()
}

/** Draft state, local validation, the derived id, and the guarded save call. */
function useToolboxSave({
  editing,
  onCreate,
  onUpdate,
  onSaved,
  errorRef
}: {
  editing: ToolDetail | null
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
  submit: () => Promise<void>
} {
  const [draft, setDraft] = useState<ToolDraft>(() =>
    editing ? draftFromDetail(editing) : emptyDraft()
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

  const submit = async (): Promise<void> => {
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
        : await onCreate(createPayload(draft))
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

/**
 * One create/edit form for both modes. The id is derived from the name until
 * the user edits it, and an edit always sends every editable field.
 * @surface toolbox.edit - Create or edit one local tool.
 */
export function ToolboxDialog({
  open,
  editing,
  onClose,
  onCreate,
  onUpdate,
  onSaved
}: {
  open: boolean
  editing: ToolDetail | null
  onClose: () => void
  onCreate: (input: CreateToolInput) => Promise<ToolManifest>
  onUpdate: (input: UpdateToolInput) => Promise<ToolManifest>
  onSaved: (manifest: ToolManifest) => void
}): React.JSX.Element {
  const errorRef = useRef<HTMLDivElement>(null)
  const form = useToolboxSave({ editing, onCreate, onUpdate, onSaved, errorRef })

  return (
    <CreateDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !form.pending) onClose()
      }}
      title={editing ? label('toolbox.editTitle') : label('toolbox.createTitle')}
      description={label('toolbox.warning')}
      submitLabel={editing ? label('toolbox.editSubmit') : label('toolbox.createSubmit')}
      submitDisabled={form.pending}
      submitHint={
        editing
          ? label('toolbox.versionBump', { version: editing.manifest.version + 1 })
          : label('toolbox.requiredHint')
      }
      contentClassName="sm:max-w-3xl"
      onSubmit={form.submit}
    >
      <Stack gap={4}>
        <p className="flex items-start gap-2 rounded-lg border border-destructive/30 p-3 text-xs text-destructive">
          <AlertTriangleIcon className="mt-px size-4 shrink-0" aria-hidden />
          <span>{label('toolbox.warning')}</span>
        </p>
        {form.saveError ? (
          <div
            ref={errorRef}
            role="alert"
            tabIndex={-1}
            className="rounded-lg border border-destructive/30 p-3 text-xs text-destructive outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <p className="font-medium">{label('toolbox.saveError')}</p>
            <p className="mt-1 break-words">{form.saveError}</p>
          </div>
        ) : null}
        <ToolboxFormFields
          draft={form.draft}
          errors={form.errors}
          editing={editing !== null}
          onChange={form.change}
        />
      </Stack>
    </CreateDialog>
  )
}
