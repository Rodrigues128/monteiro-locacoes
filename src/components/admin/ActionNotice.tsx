import { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ActionNoticeProps = {
  message: string;
  onDismiss: () => void;
};

export default function ActionNotice({ message, onDismiss }: ActionNoticeProps) {
  const isError = /não foi possível|erro|falha/i.test(message);
  const isWarning = /informe |cole |pendência|revisão|aguardando|já foi importada/i.test(message);
  const tone = isError
    ? {
        Icon: AlertCircle,
        className: "border-rose-200 bg-rose-50 text-rose-950",
        iconClassName: "bg-rose-100 text-rose-700",
        label: "Não foi possível concluir",
      }
    : isWarning
      ? {
          Icon: Info,
          className: "border-amber-200 bg-amber-50 text-amber-950",
          iconClassName: "bg-amber-100 text-amber-700",
          label: "Atenção",
        }
      : {
          Icon: CheckCircle2,
          className: "border-emerald-200 bg-emerald-50 text-emerald-950",
          iconClassName: "bg-emerald-100 text-emerald-700",
          label: "Ação concluída",
        };

  useEffect(() => {
    const timeout = window.setTimeout(onDismiss, isError ? 9000 : 6000);
    return () => window.clearTimeout(timeout);
  }, [message, isError, onDismiss]);

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={`fixed bottom-5 right-5 z-[100] flex w-[min(28rem,calc(100vw-2.5rem))] items-start gap-3 rounded-2xl border p-4 shadow-xl ${tone.className}`}
    >
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone.iconClassName}`}>
        <tone.Icon size={20} />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm font-extrabold">{tone.label}</p>
        <p className="mt-1 break-words text-sm leading-5">{message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fechar notificação"
        className="rounded-lg p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100"
      >
        <X size={18} />
      </button>
    </div>
  );
}
