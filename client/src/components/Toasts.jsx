import { createContext, use, useCallback, useRef, useState } from 'react';

const ToastContext = createContext(() => {});

/** Returns toast(message, action?), where action is { label, onClick }. */
export const useToast = () => use(ToastContext);

const VISIBLE_MS = 6000;

export function ToastProvider({ children }) {
  const [current, setCurrent] = useState(null);
  const timer = useRef(null);

  const dismiss = useCallback(() => {
    clearTimeout(timer.current);
    setCurrent(null);
  }, []);

  const toast = useCallback((message, action) => {
    clearTimeout(timer.current);
    setCurrent({ id: Date.now(), message, action });
    timer.current = setTimeout(() => setCurrent(null), VISIBLE_MS);
  }, []);

  return (
    <ToastContext value={toast}>
      {children}
      <div className="toast-region" role="status">
        {current && (
          <div className="toast" key={current.id}>
            <span>{current.message}</span>
            {current.action && (
              <button
                type="button"
                onClick={() => {
                  dismiss();
                  current.action.onClick();
                }}
              >
                {current.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  );
}
