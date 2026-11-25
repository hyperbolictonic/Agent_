import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAppStore } from '@/stores/app-store'
import { ActivityList } from './activity-list'
import { FilesList } from './files-list'

/** Host the activity and workspace tabs beside the chat. */
export function ActivityPane(): React.JSX.Element {
  const activeBotID = useAppStore((state) => state.activeBotID)

  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-l border-border/60">
      <Tabs defaultValue="activity" className="flex min-h-0 flex-1 flex-col gap-0">
        <div className="flex h-12 shrink-0 items-center border-b border-border/60 px-3">
          <TabsList>
            <TabsTrigger value="activity">Activity</TabsTrigger>
            <TabsTrigger value="files">Files</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="activity" className="min-h-0 flex-1">
          <ActivityList />
        </TabsContent>
        <TabsContent value="files" className="min-h-0 flex-1">
          <FilesList botID={activeBotID} />
        </TabsContent>
      </Tabs>
    </aside>
  )
}
