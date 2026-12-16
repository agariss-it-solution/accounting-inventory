import { Plus, Sparkles } from "lucide-react";

type FirstUseEmptyStateProps = {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
};

export default function FirstUseEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: FirstUseEmptyStateProps) {
  return (
    <div className="grid min-h-[320px] place-items-center p-6 text-center">
      <div className="max-w-md">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-xl bg-[#e8f0f8] text-[#47698c]">
          <Sparkles size={26} />
        </div>
        <h3 className="m-0 text-lg font-semibold text-[#202b38]">{title}</h3>
        <p className="mb-0 mt-2 text-sm leading-6 text-[#64748b]">{description}</p>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-md bg-[#47698c] px-4 text-sm font-semibold text-white hover:bg-[#3c5b7b]"
          >
            <Plus size={17} />
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
