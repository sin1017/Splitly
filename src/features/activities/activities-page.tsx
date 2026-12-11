import { AvatarStack, Empty, PageHeading, Status } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { useApp } from '@/lib/use-app'
import { useNavigate } from '@tanstack/react-router'
import { CalendarDays, Check, Coffee, Compass, Plus } from 'lucide-react'
import { useState } from 'react'
import { ActivityActions, ActivityForm } from './ui'

export function ActivitiesPage() {
  const { data, memberId, setActivityId } = useApp(),
    navigate = useNavigate()
  const [create, setCreate] = useState(false),
    [filter, setFilter] = useState('active')
  const activities = data.activities
    .filter((a) => a.memberIds.includes(memberId) && (filter === 'closed' ? a.closed : !a.closed))
    .slice(0, filter === 'closed' ? 10 : undefined)
  return (
    <>
      <PageHeading
        eyebrow="YOUR SHARED STORIES"
        title="每一場相聚，都好好記著。"
        subtitle="旅行也好，一頓飯也好，找到屬於你們的那一場。"
        action={
          <Button onClick={() => setCreate(true)}>
            <Plus />
            建立活動
          </Button>
        }
      />
      <div className="filter-tabs">
        <button className={filter === 'active' ? 'active' : ''} onClick={() => setFilter('active')}>
          進行中
        </button>
        <button className={filter === 'closed' ? 'active' : ''} onClick={() => setFilter('closed')}>
          過往活動 <span>最近 10 筆</span>
        </button>
      </div>
      <div className="grid grid-cols-2 gap-[25px] max-md:grid-cols-1 max-md:gap-5.5 md:max-[1001px]:gap-4.5">
        {activities.map((a, i) => (
          <article className="bg-white panel-frame rounded-[15px] overflow-hidden" key={a.id}>
            <div
              className={
                'relative bg-[#e8f1e4] h-[175px] flex items-center justify-between overflow-hidden p-7.5 text-[#9ab28a] max-md:h-40 max-[1001px]:p-[25px] md:max-[1001px]:h-37.5 [&>span:first-child]:text-[3rem] [&>span:first-child]:tracking-[0.12em] [&>span:first-child]:text-[#729268] [&>span:first-child]:font-medium max-[1001px]:[&>span:first-child]:text-[2.3rem] [&>svg]:size-27.5 [&>svg]:stroke-[1] [&>svg]:rotate-14 [&>svg]:opacity-70 [&>svg]:mr-2.5 max-[1001px]:[&>svg]:size-22.5 [&>.status-badge]:absolute [&>.status-badge]:top-5 [&>.status-badge]:right-5 [&>.status-badge]:bg-white [&>.status-badge]:text-[#89a07d] [&.cover-1]:bg-[#f8eee6] [&.cover-1]:text-[#c4a88f] [&.cover-1>span:first-child]:text-[#aa8b6f] [&.cover-2]:bg-[#e9edf5] [&.cover-2]:text-[#a1aec6] cover-' +
                (i % 3)
              }
            >
              <span>{a.location}</span>
              {a.purpose === '旅行' ? <Compass /> : <Coffee />}
              <Status>{a.purpose}</Status>
            </div>
            <div className="p-6 max-md:p-5.5 [&_h2]:text-[1.1rem] [&>p]:flex [&>p]:gap-[7px] [&>p]:items-center [&>p]:text-[#9aa591] [&>p]:text-xs [&>p]:mt-2.5 max-md:[&>p]:text-[0.8rem] max-md:[&>p]:flex-wrap [&>p>svg]:size-3.5">
              <div className="field-row">
                <h2>{a.name}</h2>
                {a.closed && <Check className="text-primary size-5" />}
              </div>
              <p>
                <CalendarDays />
                {a.start} — {a.end}
              </p>
              <div className="mt-[25px] flex flex-wrap items-center justify-between gap-3 max-md:mt-5.5">
                <AvatarStack ids={a.memberIds} />
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <ActivityActions activity={a} />
                  <Button
                    variant="outline"
                    onClick={() => {
                      setActivityId(a.id)
                      void navigate({ to: '/overview' })
                    }}
                  >
                    查看活動
                  </Button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!activities.length && (
        <div className="surface">
          <Empty
            icon={CalendarDays}
            title={filter === 'closed' ? '還沒有過往活動' : '還沒有進行中的活動'}
            description="讓下一次相聚，成為一個新的開始。"
            action={
              <Button onClick={() => setCreate(true)}>
                <Plus />
                建立活動
              </Button>
            }
          />
        </div>
      )}
      <p className="text-[0.8125rem] text-[#92a097] mt-6 max-md:leading-[1.8]">
        資料儲存在這個瀏覽器，過往清單最多顯示 10 筆；尚未連接雲端同步。
      </p>
      {create && (
        <ActivityForm onClose={() => setCreate(false)} onCreated={() => void navigate({ to: '/overview' })} />
      )}
    </>
  )
}
