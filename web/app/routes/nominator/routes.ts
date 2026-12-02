import LoadingState from "~/components/LoadingState"
import type { RouteObject } from "react-router"
import PublicLayout from "~/layouts/PublicLayout"
import NominatorPage from "./NominatorPage"
import { NominatorErrorBoundary } from "./NominatorPage/LoadFailure"
import { nominatorAction, nominatorLoader } from "./NominatorPage/action"

export const nominatorRoutes: RouteObject = {
  path: "n",
  Component: PublicLayout,
  HydrateFallback: LoadingState,
  children: [
    {
      path: ":token",
      Component: NominatorPage,
      ErrorBoundary: NominatorErrorBoundary,
      loader: nominatorLoader,
      action: nominatorAction,
    },
  ],
}
