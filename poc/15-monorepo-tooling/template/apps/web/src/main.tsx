import { createRoot } from 'react-dom/client';
import './i18n';
import './styles.css';
import App from './App';
import * as features from './features';

// Keeps the generated feature components in the bundle (realistic bundle size).
console.debug(Object.keys(features).length);
createRoot(document.getElementById('root')!).render(<App />);
