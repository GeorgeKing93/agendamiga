import { Trash2 } from 'lucide-react';

export default function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Excluir',
  onCancel,
  onConfirm,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center px-5">
      <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-[#EFE8E3] animate-slide-up">
        <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-3">
          <Trash2 className="w-5 h-5" />
        </div>
        <h3 className="font-display text-lg font-bold text-[#2D2427]">{title}</h3>
        {description && (
          <p className="text-xs text-[#6E5F64] mt-1.5 leading-relaxed">
            {description}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2.5 mt-5">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-[#2D2427] text-xs font-semibold cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-11 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
