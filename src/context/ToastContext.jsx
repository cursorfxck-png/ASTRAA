import { createContext, useCallback, useContext, useState } from 'react';

const ToastCtx = createContext({ showToast: () => {} });
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [msg, setMsg] = useState('');
  const [show, setShow] = useState(false);

  const showToast = useCallback((text) => {
    setMsg(text);
    setShow(true);
    setTimeout(() => setShow(false), 3000);
  }, []);

  return (
    <ToastCtx.Provider value={{ showToast }}>
      {children}
      <div id="toast" className={show ? 'show' : ''}>{msg}</div>
    </ToastCtx.Provider>
  );
}
