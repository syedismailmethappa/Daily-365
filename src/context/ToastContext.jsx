import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback((type, message, title) => {
    if (!message) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message, title }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const value = useMemo(() => ({
    toast: {
      success: (message, title) => addToast('success', message, title),
      error: (message, title) => addToast('error', message, title),
      info: (message, title) => addToast('info', message, title),
    },
  }), [addToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0 no-print"
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((item) => {
          const isSuccess = item.type === 'success';
          const isError = item.type === 'error';
          const Icon = isSuccess ? CheckCircle2 : isError ? AlertCircle : Info;
          const iconColor = isSuccess ? 'text-emerald-400' : isError ? 'text-red-400' : 'text-orange-400';
          const borderColor = isSuccess ? 'border-emerald-500/30' : isError ? 'border-red-500/30' : 'border-white/10';
          return (
            <div
              key={item.id}
              role={isError ? 'alert' : 'status'}
              className={`pointer-events-auto animate-toast-in flex items-start gap-3 rounded-xl border ${borderColor} bg-[#121215] px-4 py-3 shadow-2xl shadow-black/60`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
              <div className="min-w-0 flex-1">
                {item.title && <p className="text-sm font-semibold text-white">{item.title}</p>}
                <p className="text-sm text-zinc-300 leading-snug">{item.message}</p>
              </div>
              <button
                type="button"
                onClick={() => removeToast(item.id)}
                className="rounded-md p-0.5 text-zinc-500 hover:bg-white/[0.06] hover:text-white"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      toast: {
        success: () => {},
        error: () => {},
        info: () => {},
      },
    };
  }
  return ctx;
}
