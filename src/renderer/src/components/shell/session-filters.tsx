import { SearchIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { Bot } from '../../../../shared/types'

/** Search and agent filter for the all-sessions list. */
export function SessionFilters({
  bots,
  query,
  agentID,
  onQueryChange,
  onAgentChange
}: {
  bots: Bot[]
  query: string
  agentID: string | null
  onQueryChange: (query: string) => void
  onAgentChange: (botID: string | null) => void
}): React.JSX.Element {
  const options = [
    { value: 'all', label: label('sessions.filter.all') },
    ...bots.map((bot) => ({ value: bot.id, label: bot.name }))
  ]

  return (
    <div className="flex flex-col gap-2 px-2 pb-2">
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          aria-label={label('sessions.search')}
          placeholder={label('sessions.search')}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </InputGroup>
      <Select
        value={agentID ?? 'all'}
        onValueChange={(value) => onAgentChange(value === 'all' || value === null ? null : value)}
        items={options}
      >
        <SelectTrigger className="w-full" aria-label={label('sessions.filter.agent')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
