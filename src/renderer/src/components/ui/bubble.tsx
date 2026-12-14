import * as React from "react"
import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

function BubbleGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="bubble-group"
      className={cn("flex min-w-0 flex-col gap-2", className)}
      {...props}
    />
  )
}

/*
 * A bubble owns the tokens its contents resolve against. Nested parts — prose,
 * code blocks, traces, timestamps — read `--foreground`, `--muted` and friends
 * off the surface they actually sit on instead of the page's, so a reply stays
 * legible whichever theme the app is in. The pairing is fixed, not themed: the
 * user writes on paper, the reply arrives on ink.
 */
const humanPalette = cn(
  "[--background:oklch(0.975_0.010_86)]",
  "[--foreground:oklch(0.24_0.03_231)]",
  "[--card:oklch(0.99_0.006_86)]",
  "[--muted:oklch(0.92_0.015_86)]",
  "[--muted-foreground:oklch(0.46_0.02_220)]",
  "[--input:oklch(0.86_0.02_86)]",
  "[--destructive:oklch(0.50_0.17_28)]",
  "[--border:oklch(0.88_0.02_86)]",
  "[--sidebar:oklch(0.945_0.014_86)]",
  // Paper on a cream page barely differs, so the edge carries the boundary in
  // the light theme; the dark page needs no help.
  "*:data-[slot=bubble-content]:border-[oklch(0.90_0.02_86)] dark:*:data-[slot=bubble-content]:border-transparent"
)

/*
 * Ink in both themes, one step darker than the page when the app is dark. The
 * diff accents come along because a patch's light-theme greens and reds are
 * tuned for paper, not for this surface: emerald-700 and rose-700 are the same
 * values as their 300 steps here, so an expanded diff keeps its contrast when
 * the app is light.
 */
const agentPalette = cn(
  "[--background:oklch(0.28_0.02_226)]",
  "[--foreground:oklch(0.95_0.008_180)]",
  "[--card:oklch(0.33_0.02_226)]",
  "[--muted:oklch(0.34_0.02_226)]",
  "[--muted-foreground:oklch(0.80_0.015_180)]",
  "[--input:oklch(0.40_0.02_226)]",
  "[--destructive:oklch(0.70_0.15_26)]",
  "[--border:oklch(0.38_0.02_226)]",
  "[--sidebar:oklch(0.33_0.02_226)]",
  "[--color-emerald-700:oklch(84.5%_0.143_164.978)]",
  "[--color-rose-700:oklch(81%_0.117_11.638)]",
  "dark:[--background:oklch(0.17_0.02_226)]",
  "dark:[--card:oklch(0.22_0.02_226)]",
  "dark:[--muted:oklch(0.24_0.02_226)]",
  "dark:[--input:oklch(0.30_0.02_226)]",
  "dark:[--border:oklch(0.32_0.02_226)]",
  "dark:[--sidebar:oklch(0.22_0.02_226)]"
)

const bubbleVariants = cva(
  "group/bubble relative flex w-fit max-w-[80%] min-w-0 flex-col gap-1 group-data-[align=end]/message:self-end data-[align=end]:self-end data-[variant=ghost]:max-w-full",
  {
    variants: {
      variant: {
        default:
          "*:data-[slot=bubble-content]:bg-primary *:data-[slot=bubble-content]:text-primary-foreground [&>[data-slot=bubble-content]:is(button,a):hover]:bg-primary/80",
        secondary:
          "*:data-[slot=bubble-content]:bg-secondary *:data-[slot=bubble-content]:text-secondary-foreground [&>[data-slot=bubble-content]:is(button,a):hover]:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]",
        // The user's own words: paper, with the ink kept dark in both themes.
        muted: `${humanPalette} *:data-[slot=bubble-content]:bg-background *:data-[slot=bubble-content]:text-foreground [&>[data-slot=bubble-content]:is(button,a):hover]:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_5%)]`,
        tinted:
          "*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] *:data-[slot=bubble-content]:text-foreground dark:*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)] [&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.88_calc(c*0.5)_h)] dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.35_calc(c*0.5)_h)]",
        outline:
          "*:data-[slot=bubble-content]:border-border *:data-[slot=bubble-content]:bg-background [&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted [&>[data-slot=bubble-content]:is(button,a):hover]:text-foreground dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-input/30",
        // Raised one step off the page: an outline bubble on a transcript shares
        // its background, so a long reply reads as the panel rather than a block.
        card:
          "*:data-[slot=bubble-content]:border-border *:data-[slot=bubble-content]:bg-card [&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted [&>[data-slot=bubble-content]:is(button,a):hover]:text-foreground dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-input/30",
        ghost:
          "border-none *:data-[slot=bubble-content]:rounded-none *:data-[slot=bubble-content]:bg-transparent *:data-[slot=bubble-content]:p-0 [&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted [&>[data-slot=bubble-content]:is(button,a):hover]:text-foreground dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted/50",
        // A reply's own block: ink in both themes, so the words sit on a dark
        // surface and the user's on paper. No hue is taken from --primary, and
        // the borderless edge lets grouped replies stack as one surface.
        agent: `${agentPalette} *:data-[slot=bubble-content]:bg-background *:data-[slot=bubble-content]:text-foreground`,
        destructive:
          "*:data-[slot=bubble-content]:bg-destructive/10 *:data-[slot=bubble-content]:text-destructive dark:*:data-[slot=bubble-content]:bg-destructive/20 [&>[data-slot=bubble-content]:is(button,a):hover]:bg-destructive/20 dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-destructive/30",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Bubble({
  variant = "default",
  align = "start",
  className,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof bubbleVariants> & {
    align?: "start" | "end"
  }) {
  return (
    <div
      data-slot="bubble"
      data-variant={variant}
      data-align={align}
      className={cn(bubbleVariants({ variant }), className)}
      {...props}
    />
  )
}

function BubbleContent({
  className,
  render,
  ...props
}: useRender.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(
          "w-fit max-w-full min-w-0 overflow-hidden rounded-xl border border-transparent px-3 py-2 text-sm leading-relaxed wrap-break-word group-data-[align=end]/bubble:self-end [button]:text-left [button,a]:transition-colors [button,a]:outline-none [button,a]:focus-visible:border-ring [button,a]:focus-visible:ring-3 [button,a]:focus-visible:ring-ring/50",
          className
        ),
      },
      props
    ),
    render,
    state: {
      slot: "bubble-content",
    },
  })
}

const bubbleReactionsVariants = cva(
  "absolute z-10 flex w-fit shrink-0 items-center justify-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-sm ring-3 ring-card has-[button]:p-0",
  {
    variants: {
      side: {
        top: "top-0 -translate-y-3/4",
        bottom: "bottom-0 translate-y-3/4",
      },
      align: {
        start: "left-3",
        end: "right-3",
      },
    },
    defaultVariants: {
      side: "bottom",
      align: "end",
    },
  }
)

function BubbleReactions({
  side = "bottom",
  align = "end",
  className,
  ...props
}: React.ComponentProps<"div"> & {
  align?: "start" | "end"
  side?: "top" | "bottom"
}) {
  return (
    <div
      data-slot="bubble-reactions"
      data-align={align}
      data-side={side}
      className={cn(bubbleReactionsVariants({ side, align }), className)}
      {...props}
    />
  )
}

export { BubbleGroup, Bubble, BubbleContent, BubbleReactions }
