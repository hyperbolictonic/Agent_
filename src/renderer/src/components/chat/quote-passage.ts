import { useAppStore } from '@/stores/app-store'
import type { QuotedReply } from '@/stores/app-state'

/** Put a passage in the composer's quote strip and focus the input. */
export function quotePassage(quote: QuotedReply): void {
  useAppStore.getState().quoteReply(quote)
  document.querySelector<HTMLTextAreaElement>('[data-slot="composer-input"]')?.focus()
}
