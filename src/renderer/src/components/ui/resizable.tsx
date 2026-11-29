import { cn } from "cn"
import * as ResizablePrimitive from "react-resizable-panels"

function ResizablePanelGroup({
  className,
  ...props
}: ResizablePrimitive.GroupProps) {
  return (
    <ResizablePrimitive.Group
      data-slot="resizable-panel-group"
      className={cn(
        "flex h-full w-full aria-[orientation=vertical]:flex-col",
        className
      )}
      {...props}
    />
  )
}

function ResizablePanel({ ...props }: ResizablePrimitive.PanelProps) {
  return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />
}

/**
 * The coral pill that marks a draggable split.
 * Render it inside an element marked `group/resize`; hover or keyboard focus
 * on that group fades the pill in.
 */
function ResizeGrip(): React.JSX.Element {
  return (
    <div
      data-slot="resize-grip"
      aria-hidden
      className="pointer-events-none z-10 h-8 w-1 shrink-0 rounded-full bg-primary/60 opacity-0 transition-opacity group-hover/resize:opacity-100 group-focus-visible/resize:opacity-100"
    />
  )
}

function ResizableHandle({
  withHandle,
  className,
  ...props
}: ResizablePrimitive.SeparatorProps & {
  withHandle?: boolean
}) {
  return (
    <ResizablePrimitive.Separator
      data-slot="resizable-handle"
      className={cn(
        "group/resize relative flex w-px items-center justify-center bg-border ring-offset-background transition-colors after:absolute after:inset-y-0 after:left-0 after:w-2 hover:bg-primary/70 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:after:inset-x-0 aria-[orientation=horizontal]:after:top-0 aria-[orientation=horizontal]:after:bottom-auto aria-[orientation=horizontal]:after:h-2 aria-[orientation=horizontal]:after:w-full [&[aria-orientation=horizontal]>div]:rotate-90",
        className
      )}
      {...props}
    >
      {withHandle && <ResizeGrip />}
    </ResizablePrimitive.Separator>
  )
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup, ResizeGrip }
