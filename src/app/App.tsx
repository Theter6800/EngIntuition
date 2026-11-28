import { HashRouter } from 'react-router-dom';
import { AppRoutes } from './routes';
import { ThemeProvider } from './store/useTheme';

export function App() {
  return (
    <ThemeProvider>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </ThemeProvider>
  );
}

export default App;
