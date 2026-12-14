import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { demoStorage, MOCK_ENABLED } from '@/mocks/repository'
import { repository, CLOUD_ENABLED } from './repository'
import { cloudMemberId } from './api/cloud-repository'
import { CloudEntry } from '@/features/cloud'
import { AppContext, type Context } from './use-app'

export function AppProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['demo'],
    queryFn: repository.load,
    staleTime: CLOUD_ENABLED ? 10000 : Infinity,
    refetchInterval: CLOUD_ENABLED ? 15000 : false,
    retry: 1,
  })
  const [memberId, setMemberId] = useState(MOCK_ENABLED ? 'an' : 'local-user')
  const [activityId, setActivityId] = useState(MOCK_ENABLED ? 'tainan' : '')
  const mutation = useMutation({
    mutationFn: repository.update,
    onSuccess: (data) => client.setQueryData(['demo'], data),
  })
  if (query.isPending)
    return (
      <div className="app-loading">
        <div className="brand-mark">s</div>
        <p>正在準備這次旅程…</p>
      </div>
    )
  if (!query.data)
    return (
      <div className="app-loading">
        <h1>暫時無法載入帳本</h1>
        <p>{query.error instanceof Error ? query.error.message : '請確認網路與雲端服務設定。'}</p>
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
      if (CLOUD_ENABLED) await query.refetch()
      throw error
    }
  }
  const reset = async () => {
    const data = await repository.reset()
    client.setQueryData(['demo'], data)
    setActivityId(data.activities[0]?.id || '')
    setMemberId(data.members[0]?.id || 'local-user')
    toast.success(MOCK_ENABLED ? '已還原示範資料' : '已清空帳本')
  }
  return (
    <AppContext.Provider
      value={{
        data: query.data,
        memberId: CLOUD_ENABLED
          ? cloudMemberId()
          : query.data.members.some((m) => m.id === memberId)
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
      {CLOUD_ENABLED && (
        <CloudEntry
          onData={(data) => {
            client.setQueryData(['demo'], data)
            setActivityId(data.activities[0]?.id || '')
          }}
        />
      )}
      {CLOUD_ENABLED && query.isRefetchError && (
        <p role="status" className="bg-amber-50 px-4 py-2 text-sm text-amber-900">
          暫時無法更新雲端資料，目前顯示上次載入的內容。請確認網路後再儲存。
        </p>
      )}
      {children}
    </AppContext.Provider>
  )
}
