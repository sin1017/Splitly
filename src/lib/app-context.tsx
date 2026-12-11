import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { mockRepository, demoStorage, MOCK_ENABLED } from '@/mocks/repository'
import { AppContext, type Context } from './use-app'

export function AppProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['demo'], queryFn: mockRepository.load, staleTime: Infinity })
  const [memberId, setMemberId] = useState(MOCK_ENABLED ? 'an' : 'local-user')
  const [activityId, setActivityId] = useState(MOCK_ENABLED ? 'tainan' : '')
  const mutation = useMutation({
    mutationFn: mockRepository.update,
    onSuccess: (data) => client.setQueryData(['demo'], data),
  })
  if (query.isPending)
    return (
      <div className="min-h-dvh flex flex-col justify-center items-center gap-6 text-[#78917f] [&_.brand-mark]:text-[2rem] [&_.brand-mark]:size-14.5">
        <div className="brand-mark inline-grid place-items-center size-[37px] bg-primary rounded-[12px] text-white -rotate-5 max-[1001px]:size-8 [&_svg]:size-[23px] [&_svg]:rotate-5">
          s
        </div>
        <p>正在準備這次旅程…</p>
      </div>
    )
  if (query.isError || !query.data)
    return (
      <div className="min-h-dvh flex flex-col justify-center items-center gap-6 text-[#78917f] [&_.brand-mark]:text-[2rem] [&_.brand-mark]:size-14.5">
        <h1>暫時無法載入帳本</h1>
        <button onClick={() => void query.refetch()}>重新載入</button>
      </div>
    )
  const update: Context['update'] = async (recipe, message = '已儲存') => {
    try {
      await mutation.mutateAsync(recipe)
      toast.success(message)
      if (demoStorage.warning) toast.warning(demoStorage.warning)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '操作失敗，請重試。')
      throw error
    }
  }
  const reset = async () => {
    const data = await mockRepository.reset()
    client.setQueryData(['demo'], data)
    setActivityId(data.activities[0]?.id || '')
    setMemberId(data.members[0]?.id || 'local-user')
    toast.success(MOCK_ENABLED ? '已還原示範資料' : '已清空帳本')
  }
  return (
    <AppContext.Provider
      value={{
        data: query.data,
        memberId: query.data.members.some((m) => m.id === memberId)
          ? memberId
          : query.data.members[0]?.id || 'local-user',
        setMemberId,
        activityId: query.data.activities.some((a) => a.id === activityId)
          ? activityId
          : query.data.activities[0]?.id || '',
        setActivityId,
        update,
        pending: mutation.isPending,
        reset,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}
