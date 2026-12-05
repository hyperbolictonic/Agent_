import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from '@/components/ui/sidebar'

/**
 * A sidebar group holding one action, with an optional hint underneath.
 * @primitive Shared one-action sidebar group.
 */
export function SidebarActionGroup({
  groupLabel,
  actionLabel,
  icon,
  disabled = false,
  hint,
  onClick
}: {
  groupLabel: string
  actionLabel: string
  icon: React.ReactNode
  disabled?: boolean
  /** A short line under the action, such as a missing prerequisite. */
  hint?: string
  onClick: () => void
}): React.JSX.Element {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{groupLabel}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton disabled={disabled} onClick={onClick} tooltip={actionLabel}>
              {icon}
              <span>{actionLabel}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {hint ? <p className="px-2 pt-1 text-[11px] text-muted-foreground">{hint}</p> : null}
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
