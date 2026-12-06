import type { ReactNode } from "react";

export default function PageHeader({ title, description, action, children }: { title: string; description?: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 border-b border-[#e8e1d9] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="break-words text-2xl font-bold tracking-tight text-[#17202a] sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-base leading-6 text-[#566270]">{description}</p>}
        {children}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}