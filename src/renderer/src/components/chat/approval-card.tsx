import { ShieldAlertIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle
} from '@/components/ui/item'
import type { ApprovalPart } from '../../../../shared/types'

/** Ask the user to allow or deny a tool before it runs. */
export function ApprovalCard({
  approval,
  onReply
}: {
  approval: ApprovalPart
  onReply: (decision: 'once' | 'always' | 'reject') => void
}): React.JSX.Element {
  return (
    <Item variant="outline" size="sm" className="bg-card/40">
      <ItemMedia variant="icon">
        <ShieldAlertIcon />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Approve {approval.action}</ItemTitle>
        <ItemDescription>
          {approval.message ?? approval.resources.join(', ') ?? 'The agent wants to use a tool.'}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button size="sm" variant="outline" onClick={() => onReply('reject')}>
          Deny
        </Button>
        <Button size="sm" variant="secondary" onClick={() => onReply('always')}>
          Always
        </Button>
        <Button size="sm" onClick={() => onReply('once')}>
          Allow
        </Button>
      </ItemActions>
    </Item>
  )
}
