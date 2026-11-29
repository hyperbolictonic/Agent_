import { label } from '../../../../shared/labels'
import { CreateDialog, EnumSelect, HintText } from '@/components/common'
import { Input } from '@/components/ui/input'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { ChatParticipantPicker } from './chat-participant-picker'
import { useChatDraft } from './use-chat-draft'

/** Name a chat and invite the agents who take part. */
export function NewChatDialog(): React.JSX.Element {
  const open = useAppStore((state) => state.newChatOpen)
  const setOpen = useAppStore((state) => state.setNewChatOpen)
  const openSession = useAppStore((state) => state.openSession)
  const createChat = useChatStore((state) => state.create)
  const error = useChatStore((state) => state.error)
  const draft = useChatDraft()

  const change = (next: boolean): void => {
    if (!next) draft.reset()
    setOpen(next)
  }

  const create = async (): Promise<void> => {
    const input = draft.input()
    if (!input) return
    const created = await createChat(input)
    if (!created) return
    change(false)
    void openSession(created.session)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={change}
      title={label('chat.new.title')}
      description={label('chat.new.description')}
      submitDisabled={draft.chosen.length === 0}
      onSubmit={create}
      contentClassName="sm:max-w-lg"
    >
      <Input
        aria-label={label('chat.name')}
        placeholder={label('chat.namePlaceholder')}
        value={draft.name}
        onChange={(event) => draft.setName(event.target.value)}
      />
      <div className="flex flex-col gap-1">
        <EnumSelect
          value={draft.spendMode}
          options={[
            { value: 'free', label: label('chat.spend.free') },
            { value: 'paid', label: label('chat.spend.paid') }
          ]}
          ariaLabel={label('chat.spend')}
          onChange={draft.setSpendMode}
          className="w-full"
        />
        <HintText className="p-0">{label('chat.spendHint')}</HintText>
      </div>

      <ChatParticipantPicker
        candidates={draft.candidates}
        selected={draft.selected}
        onToggle={draft.toggle}
      />

      {draft.chosen.length === 0 ? (
        <HintText className="p-0">{label('chat.noParticipants')}</HintText>
      ) : null}
      {error ? (
        <HintText tone="danger" className="p-0">
          {error}
        </HintText>
      ) : null}
    </CreateDialog>
  )
}
