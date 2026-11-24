import React from 'react';

export const CardSkeleton: React.FC = () => {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-4 bg-slate-200 rounded-md w-1/4"></div>
        <div className="h-6 bg-slate-200 rounded-full w-20"></div>
      </div>
      <div className="h-5 bg-slate-200 rounded-md w-3/4"></div>
      <div className="h-4 bg-slate-100 rounded-md w-1/2"></div>
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
        <div className="h-4 bg-slate-200 rounded-md w-1/3"></div>
        <div className="h-4 bg-slate-200 rounded-md w-1/4"></div>
      </div>
    </div>
  );
};

export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-2xl p-5 border border-slate-200 h-28 animate-pulse">
            <div className="h-4 bg-slate-200 rounded-md w-1/2 mb-3"></div>
            <div className="h-8 bg-slate-200 rounded-md w-3/4"></div>
          </div>
        ))}
      </div>
      <div className="bg-white rounded-2xl p-6 border border-slate-200 h-80 animate-pulse">
        <div className="h-5 bg-slate-200 rounded-md w-1/4 mb-6"></div>
        <div className="h-56 bg-slate-100 rounded-xl"></div>
      </div>
    </div>
  );
};
