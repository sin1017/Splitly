import { useMemberName } from '@/lib/use-member-name'
import { Avatar, PageHeading, SectionHeading, Status } from '@/components/shared'
import { balances, money } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { Users } from 'lucide-react'

export function MembersPage() {
  const displayMemberName = useMemberName()
  const { data, activityId } = useApp()
  const activity = data.activities.find((a) => a.id === activityId)!
  return (
    <>
      <PageHeading title="一起出發的夥伴" subtitle="加入活動，不代表需要分攤每一筆費用。" />
      <section className="surface">
        <SectionHeading
          title="參與與分攤對照表"
          subtitle="點餐參與範圍與已入帳支出分開列示；— 代表沒有分攤。"
        />
        <div className="overflow-x-auto">
          <table className="border-collapse min-w-full text-base [&_th]:p-[1rem] [&_th]:text-left [&_th]:border-b [&_th]:border-solid [&_th]:border-b-[#e5e9e7] [&_th]:whitespace-nowrap [&_td]:p-[1rem] [&_td]:text-left [&_td]:border-b [&_td]:border-solid [&_td]:border-b-[#e5e9e7] [&_td]:whitespace-nowrap [&_thead_th]:bg-[#f4f7f5]">
            <thead>
              <tr>
                <th scope="col">成員</th>
                {data.restaurants
                  .filter((r) => r.activityId === activityId)
                  .map((r) => (
                    <th scope="col" key={r.id}>
                      {r.name}（點餐）
                    </th>
                  ))}
                {data.expenses
                  .filter((e) => e.activityId === activityId)
                  .map((e) => (
                    <th scope="col" key={e.id}>
                      {e.name}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {activity.memberIds.map((id) => (
                <tr key={id}>
                  <th scope="row">{displayMemberName(id)}</th>
                  {data.restaurants
                    .filter((r) => r.activityId === activityId)
                    .map((r) => (
                      <td key={r.id}>{r.memberIds.includes(id) ? '參加' : '—'}</td>
                    ))}
                  {data.expenses
                    .filter((e) => e.activityId === activityId)
                    .map((e) => (
                      <td key={e.id}>
                        {e.shares.some((p) => p.memberId === id)
                          ? money(e.shares.find((p) => p.memberId === id)!.amount)
                          : '—'}
                      </td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1 max-md:gap-4 md:max-[1201px]:grid-cols-2">
        {activity.memberIds.map((id) => {
          const m = data.members.find((m) => m.id === id)!
          const restaurants = data.restaurants.filter(
            (r) => r.activityId === activityId && r.memberIds.includes(id),
          )
          const ledger = balances(data, activityId).find((r) => r.memberId === id)!
          return (
            <article
              className="surface [&>h2]:mt-[17px] [&>h2]:text-[1.1rem] max-md:[&>h2]:text-[1.15rem] [&>p]:text-[#6a7c65] [&>p]:text-sm [&>p]:mt-1.5 [&>p]:mb-5 [&>p]:mx-0 [&_.member-participation]:flex [&_.member-participation]:flex-col [&_.member-participation]:gap-2.5 [&_.member-participation]:min-h-22.5 max-md:[&_.member-participation]:min-h-0 max-md:[&_.member-participation]:mb-[3px] [&_.line-summary]:border-t [&_.line-summary]:border-solid [&_.line-summary]:border-t-border [&_.line-summary]:pt-4.5 [&_.line-summary]:mt-4.5 [&_.line-summary]:text-[0.8125rem] [&_.line-summary]:flex [&_.line-summary]:items-center [&_.line-summary]:justify-between [&_.line-summary]:gap-2.5 max-md:[&_.line-summary]:text-[0.9rem] max-md:grid max-md:grid-cols-1 max-md:gap-0 max-md:[&>.field-row_.member-avatar]:size-12"
              key={id}
            >
              <div className="field-row">
                <Avatar member={m} />
                <Status tone={id === activity.hostId ? 'green' : 'neutral'}>
                  {id === activity.hostId ? '活動主揪' : '參與成員'}
                </Status>
              </div>
              <h2>{displayMemberName(m.id)}</h2>
              <p>{m.tagline}</p>
              <div className="member-participation [&>span]:text-[0.7rem] [&>span]:text-[#a3ac99] max-md:[&>span]:text-[0.8125rem] [&>div]:flex [&>div]:flex-wrap [&>div]:gap-[7px] max-md:[&>div]:gap-2">
                <span>參加的點餐</span>
                <div>
                  {restaurants.length ? (
                    restaurants.map((r) => <Status key={r.id}>{r.name}</Status>)
                  ) : (
                    <span className="text-muted-foreground">尚未參加</span>
                  )}
                </div>
              </div>
              <div className="line-summary [&>span]:text-[#90a085]">
                <span>本次應分攤</span>
                <strong>{money(ledger.share)}</strong>
              </div>
            </article>
          )
        })}
      </div>
      <div className="surface panel-frame rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5 flex gap-[17px] mt-5.5 bg-[#f4f8f2] max-md:gap-3 max-md:pt-[19px] max-md:pb-[19px] max-md:px-[19px] [&>svg]:size-[25px] [&>svg]:text-[#92aa84] [&>svg]:shrink-0 [&_h3]:text-sm max-md:[&_h3]:text-[0.9rem] [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mt-2 max-md:[&_p]:leading-[1.9]">
        <Users />
        <div>
          <h3>一起記帳，也尊重每個人的參與範圍。</h3>
          <p>
            活動成員可以發起點餐與新增支出；主揪及餐廳建立者可以管理餐廳與所有點餐。每筆費用的分攤名單會獨立保存，新增成員不會自動分攤舊費用。
          </p>
        </div>
      </div>
    </>
  )
}
