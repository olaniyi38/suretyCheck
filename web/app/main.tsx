import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createBrowserRouter, redirect } from "react-router"
import { RouterProvider } from "react-router/dom"
import LoadingState from "./components/LoadingState"
import { supabaseConfigurationError } from "./lib/supabase"
import { loginRoutes } from "./routes/login/routes"
import { logoutRoutes } from "./routes/logout/routes"
import { notFoundRoutes } from "./routes/not-found/routes"
import { nominatorRoutes } from "./routes/nominator/routes"
import { registrarRoutes } from "./routes/registrar/routes"
import "./app.css"

const router = supabaseConfigurationError
  ? null
  : createBrowserRouter([
      {
        path: "/",
        loader: () => redirect("/app/cases"),
        HydrateFallback: LoadingState,
      },
      loginRoutes,
      registrarRoutes,
      nominatorRoutes,
      logoutRoutes,
      notFoundRoutes,
    ])

const root = document.getElementById("root")
if (!root) throw new Error("Root element not found")
createRoot(root).render(
  <StrictMode>
    {router ? (
      <RouterProvider router={router} />
    ) : (
      <main className="mx-auto max-w-xl p-8">
        <h1 className="text-xl font-semibold">Supabase setup required</h1>
        <p className="mt-3" role="alert">
          {supabaseConfigurationError}
        </p>
      </main>
    )}
  </StrictMode>,
)
