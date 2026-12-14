import { useApp } from './use-app'

/** Keep saved names intact; only substitute the current viewer's display label. */
export function useMemberName() {
  const { data, memberId } = useApp()
  return (id: string) =>
    id === memberId ? '我' : data.members.find((member) => member.id === id)?.name || '未命名成員'
}
