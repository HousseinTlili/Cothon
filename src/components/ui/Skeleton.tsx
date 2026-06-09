interface SkeletonProps {
    className?: string;
}

export function Skeleton({ className = "" }: SkeletonProps) {
    return (
        <div className={`rounded-[8px] bg-c-surface animate-pulse ${className}`} />
    );
}
