import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";

export function ProductCardSkeleton() {
  return (
    <Card className="overflow-hidden">
      {/* Image Skeleton */}
      <CardHeader className="p-0">
        <div className="aspect-video bg-muted animate-pulse" />
      </CardHeader>

      <CardContent className="p-4 space-y-3">
        {/* Title Skeleton - 2 lines */}
        <div className="space-y-2">
          <div className="h-4 bg-muted rounded animate-pulse w-full" />
          <div className="h-4 bg-muted rounded animate-pulse w-3/4" />
        </div>

        {/* Badges Skeleton */}
        <div className="flex items-center gap-2">
          <div className="h-5 bg-muted rounded-full animate-pulse w-20" />
          <div className="h-5 bg-muted rounded-full animate-pulse w-16" />
        </div>

        {/* Price Skeleton */}
        <div className="h-8 bg-muted rounded animate-pulse w-32" />
      </CardContent>

      <CardFooter className="p-4 pt-0 gap-2">
        {/* Action Buttons Skeleton */}
        <div className="h-9 bg-muted rounded animate-pulse flex-1" />
        <div className="h-9 bg-muted rounded animate-pulse w-9" />
      </CardFooter>
    </Card>
  );
}
