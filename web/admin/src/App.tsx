// Utinix Admin console. Owner: Converse admin (Joel).
// Pages call the admin API through src/api; in development Mock Service Worker answers from src/mocks.
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { Callout, Loading } from "./components";
import { ConsoleAccessProvider, useConsoleAccess } from "./config/access";
import { mocksOn } from "./config/capabilities";
import { AppShell } from "./layout/AppShell";
import { NotFoundPage } from "./pages/NotFoundPage";
import { pageRoutes } from "./pages/routes";

const ApiCataloguePage = lazy(() => import("./pages/ApiCataloguePage"));

export function App() {
  return <ConsoleAccessProvider><Console /></ConsoleAccessProvider>;
}

function Console() {
  const { canOpen, home } = useConsoleAccess();
  return (
    <AppShell>
      <Suspense fallback={<Loading />}>
        <Routes>
          {/* With mocks off, only pages on real endpoints that this person's roles open (#54). */}
          {pageRoutes.filter(({ path }) => canOpen(path)).map(({ path, Component }) => <Route key={path} path={path} element={<Component />} />)}
          {canOpen("/") ? null : <Route path="/" element={home === null ? <Callout>Your roles do not open any console page yet. Ask a platform admin for the role you need.</Callout> : <Navigate to={home} replace />} />}
          <Route path="/assistants/library" element={<Navigate to="/assistants" replace />} />
          {mocksOn ? <Route path="/api-catalogue" element={<ApiCataloguePage />} /> : null}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
