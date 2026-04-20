import React from 'react';

interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className }) => {
  return (
    <div className={`animate-pulse bg-white/5 rounded-xl ${className}`} />
  );
};

export const CardSkeleton: React.FC = () => (
  <div className="glass-card p-6 h-40 flex flex-col justify-between">
    <div className="flex justify-between items-start">
      <Skeleton className="w-10 h-10 rounded-lg" />
      <Skeleton className="w-12 h-5 rounded-full" />
    </div>
    <div className="space-y-2">
      <Skeleton className="w-24 h-4" />
      <Skeleton className="w-16 h-8" />
    </div>
  </div>
);

export const ChartSkeleton: React.FC = () => (
  <div className="glass-card p-6 h-[300px]">
    <div className="flex flex-col gap-2 mb-6">
      <Skeleton className="w-48 h-5" />
      <Skeleton className="w-32 h-3" />
    </div>
    <div className="flex items-end gap-3 h-[180px]">
      {[...Array(7)].map((_, i) => (
        <Skeleton key={i} className="flex-1 w-full" style={{ height: `${Math.random() * 100}%` }} />
      ))}
    </div>
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="glass-card overflow-hidden">
    <div className="p-4 border-b border-white/10 flex items-center gap-2">
      <Skeleton className="w-24 h-5" />
    </div>
    <div className="p-4 space-y-4">
      {[...Array(rows)].map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="w-8 h-8 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="w-full h-4" />
            <Skeleton className="w-2/3 h-3 text-xs" />
          </div>
          <Skeleton className="w-16 h-4" />
        </div>
      ))}
    </div>
  </div>
);
