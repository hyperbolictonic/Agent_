import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { PendingMessage } from '../../../../shared/prompt-types'
import { Button } from '@/components/ui/button'
import { MessageFooter } from '@/components/ui/message'
import { useAppStore } from '@/stores/app-store'
import { UserMessage } from './user-message'

/**
 * One follow-up waiting on the running turn: the user's own message treatment,
 * its delivery state in a compact footer, and Steer while it is still queued.
 */
export function PendingFollowUp({
  pending,
  onSteer
}: {
  pending: PendingMessage
  onSteer: (id: string) => void | Promise<void>
}): React.JSX.Element {
  const fail = useAppStore((state) => state.fail)
  const [steering, setSteering] = useState(false)
  const steered = pending.delivery === 'steer'
  const status = steered ? label('chat.followUp.steered') : label('chat.followUp.queued')
  const statusTitle = steered ? label('chat.followUp.steerHint') : label('chat.followUp.queuedHint')

  const steer = (): void => {
    if (steered || steering) return
    setSteering(true)
    void Promise.resolve(onSteer(pending.id))
      .catch(() => fail(label('chat.followUp.steerFailed')))
      .finally(() => setSteering(false))
  }

  return (
    <UserMessage text={pending.text} files={pending.files}>
      <MessageFooter className="gap-2 px-1">
        <span aria-live="polite" title={statusTitle}>
          {status}
        </span>
        {steered ? null : (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            title={label('chat.followUp.steerHint')}
            disabled={steering}
            onClick={steer}
          >
            {label('chat.followUp.steer')}
          </Button>
        )}
      </MessageFooter>
    </UserMessage>
  )
}
