import { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);

  const show = useCallback((message, type = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 4000);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* Always in the page, so screen readers hear new messages */}
      <div role="status" className="pointer-events-none fixed inset-x-4 top-3 z-50 flex justify-center">
        {toast && (
          <p className={`rounded-lg px-4 py-2 font-semibold text-pitch shadow-lg ${toast.type === 'error' ? 'bg-out' : 'bg-live'}`}>
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  );
}
