import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib'

export function ProductCardSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
      <div className="relative aspect-square w-full overflow-hidden bg-[#F4F5F7]">
        <Skeleton className="absolute inset-0 rounded-none" />
      </div>
      <div className="flex flex-1 flex-col p-3.5 xl:p-4">
        <Skeleton className="h-2.5 w-16" />
        <Skeleton className="mt-2 h-4 w-full" />
        <Skeleton className="mt-1.5 h-4 w-2/3" />
        <Skeleton className="mt-3 h-5 w-24" />
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-9 w-20 rounded-md" />
        </div>
      </div>
    </div>
  )
}

export function ProductGridSkeleton({
  count = 8,
  className,
}: {
  count?: number
  className?: string
}) {
  return (
    <div
      className={cn(
        'grid grid-cols-2 gap-3 sm:gap-4 xl:gap-5',
        className,
      )}
    >
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  )
}
