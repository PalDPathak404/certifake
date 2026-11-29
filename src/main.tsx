import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import MobileAuthBridge from './MobileAuthBridge.tsx';
import './index.css';

const isMobileAuthFlow =
  new URLSearchParams(window.location.search).get('mobile_auth') === '1';

createRoot(document.getElementById('root')!).render(
  isMobileAuthFlow ? <MobileAuthBridge /> : <App />
);
