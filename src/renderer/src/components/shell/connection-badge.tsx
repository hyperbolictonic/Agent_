import { Badge } from '@/components/ui/badge'
import { useAppStore } from '@/stores/app-store'

function statusColor(status: string): string {
  if (status === 'connected') return '#4ade80'
  if (status === 'starting') return '#facc15'
  return '#f87171'
}

/** Show whether the OpenCode service is connected. */
export function ConnectionBadge(): React.JSX.Element {
  const status = useAppStore((state) => state.status)

  return (
    <Badge variant="outline" className="gap-1.5 font-normal">
      <span
        className="size-1.5 rounded-full"
        style={{ backgroundColor: statusColor(status.status) }}
      />
      {status.status}
    </Badge>
  )
}
