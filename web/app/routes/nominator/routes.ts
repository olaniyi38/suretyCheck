import type { RouteObject } from "react-router"
import PublicLayout from "~/layouts/PublicLayout"
import NominatorPage from "./NominatorPage"
import { nominatorAction, nominatorLoader } from "./NominatorPage/action"

export const nominatorRoutes: RouteObject = {
  path: "n",
  Component: PublicLayout,
  children: [
    {
      path: ":token",
      Component: NominatorPage,
      loader: nominatorLoader,
      action: nominatorAction,
    },
  ],
}
