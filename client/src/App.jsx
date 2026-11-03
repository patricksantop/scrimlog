import {
  Outlet,
  RouterProvider,
  ScrollRestoration,
  createBrowserRouter,
  useRouteError,
} from 'react-router';
import { Footer, NavBar, PageContainer, Toast } from './components/layout.jsx';
import { ErrorState } from './components/states.jsx';
import Home from './pages/Home.jsx';
import Search from './pages/Search.jsx';
import Match from './pages/Match.jsx';
import Players from './pages/Players.jsx';
import Player from './pages/Player.jsx';
import Register from './pages/Register.jsx';
import NotFound from './pages/NotFound.jsx';

function Layout() {
  return (
    <>
      <NavBar />
      <main className="app-main" id="conteudo">
        <Outlet />
      </main>
      <Footer />
      <Toast />
      <ScrollRestoration />
    </>
  );
}

// Unexpected render errors: keep the nav, show the error and a way to retry.
function RouteError() {
  const error = useRouteError();
  console.error(error);
  return (
    <>
      <NavBar />
      <main className="app-main">
        <PageContainer className="not-found">
          <ErrorState
            error={{ message: 'Algo deu errado ao abrir esta página.' }}
            onRetry={() => window.location.reload()}
          />
        </PageContainer>
      </main>
      <Footer />
    </>
  );
}

// SPEC 8.1
const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/busca', element: <Search /> },
      { path: '/partidas/:id', element: <Match /> },
      { path: '/jogadores', element: <Players /> },
      { path: '/jogadores/:id', element: <Player /> },
      { path: '/registrar', element: <Register /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
