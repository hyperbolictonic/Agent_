import { XIcon } from 'lucide-react'
import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAppStore } from '@/stores/app-store'
import { GeneralSettings } from './general-settings'
import { ModulesSettings } from './modules-settings'

/** Full-width settings surface, opened from the far-left cog. */
export function SettingsPane(): React.JSX.Element {
  const setSettingsOpen = useAppStore((state) => state.setSettingsOpen)
  const [tab, setTab] = useState('general')

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-12 shrink-0 items-center border-b border-border/60 px-4">
        <h1 className="text-sm font-medium">{label('settings.title')}</h1>
        <Button
          variant="ghost"
          size="sm"
          className="ms-auto"
          onClick={() => setSettingsOpen(false)}
        >
          <XIcon />
          {label('settings.close')}
        </Button>
      </header>

      <Tabs
        orientation="vertical"
        value={tab}
        onValueChange={setTab}
        className="min-h-0 flex-1 gap-0"
      >
        <div className="w-52 shrink-0 border-r border-border/60 p-3">
          <TabsList variant="line" className="w-full flex-col items-stretch">
            <TabsTrigger value="general" className="px-3 py-1.5">
              {label('settings.tabs.general')}
            </TabsTrigger>
            <TabsTrigger value="modules" className="px-3 py-1.5">
              {label('settings.tabs.modules')}
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-4xl px-6 py-6">
            <TabsContent value="general">
              <GeneralSettings />
            </TabsContent>
            <TabsContent value="modules">
              <ModulesSettings />
            </TabsContent>
          </div>
        </div>
      </Tabs>
    </div>
  )
}
