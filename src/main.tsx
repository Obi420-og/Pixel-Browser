import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import './styles.css';
import App from './App';

const container = document.getElementById('root');
if (!container) throw new Error('Pixel root element was not found.');

createRoot(container).render(<App />);
