import { Dropdown, DropdownItem, DropdownMenu, DropdownTrigger } from '@heroui/react'
import { MoreHorizontal } from 'lucide-react'

import { PoolButton as Button } from './merchant-pool-ui'

export type PoolRowAction = {
  key: string
  label: string
  onPress: () => void
  disabled?: boolean
  danger?: boolean
  /** 同一行里需要优先暴露的主操作会放在下拉之外。 */
  hidden?: boolean
}

/**
 * 行内次要操作收进一个菜单：商户与管理员表格原先每行平铺 3-9 个按钮，
 * 主操作和删除混在同一视觉层级，窄屏还会把表格撑成横向滚动。
 * 调用方把高频操作放进 primary，其余交给这里。
 */
export function PoolRowActions({ actions, label }: { actions: PoolRowAction[]; label: string }) {
  const visible = actions.filter((action) => !action.hidden)
  if (visible.length === 0) return null
  if (visible.length === 1) {
    const only = visible[0]
    return (
      <Button
        size="sm"
        variant="light"
        color={only.danger ? 'danger' : 'default'}
        isDisabled={only.disabled}
        onPress={only.onPress}
      >
        {only.label}
      </Button>
    )
  }
  return (
    <Dropdown placement="bottom-end">
      <DropdownTrigger>
        <Button isIconOnly size="sm" variant="light" aria-label={label} title={label}>
          <MoreHorizontal className="size-4" aria-hidden="true" />
        </Button>
      </DropdownTrigger>
      <DropdownMenu aria-label={label} items={visible}>
        {(action) => (
          <DropdownItem
            key={action.key}
            color={action.danger ? 'danger' : 'default'}
            isDisabled={action.disabled}
            onPress={action.onPress}
          >
            {action.label}
          </DropdownItem>
        )}
      </DropdownMenu>
    </Dropdown>
  )
}
