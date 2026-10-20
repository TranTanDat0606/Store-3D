import { Box } from 'lucide-react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  title?: string
  description?: string
  icon?: React.ReactNode
  action?: React.ReactNode
  className?: string
  /** Heading level of the title. Default 'h3' preserves existing call sites;
   *  pass 'h2' when the state sits directly under a page-level h1. */
  headingLevel?: 'h2' | 'h3'
}

export function EmptyState({
  title = 'Không có dữ liệu',
  description = 'Hiện tại chưa có gì ở đây. Vui lòng quay lại sau.',
  icon,
  action,
  className,
  headingLevel: HeadingTag = 'h3',
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center',
        className
      )}
    >
      <div className="bg-muted text-muted-foreground flex size-14 items-center justify-center rounded-full">
        {icon ?? <Box className="size-7" aria-hidden="true" focusable="false" />}
      </div>
      <div className="space-y-1">
        <HeadingTag className="font-medium">{title}</HeadingTag>
        <p className="text-muted-foreground mx-auto max-w-sm text-sm">{description}</p>
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}
