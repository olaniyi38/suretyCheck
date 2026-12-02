import type { RouteObject } from "react-router"
import PublicLayout from "~/layouts/PublicLayout"
import Confirmation from "./Confirmation"
import { confirmationAction, confirmationLoader } from "./Confirmation/action"

export const suretyRoutes: RouteObject = {
  path: "s",
  Component: PublicLayout,
  children: [
    {
      path: ":token",
      Component: Confirmation,
      loader: confirmationLoader,
      action: confirmationAction,
      shouldRevalidate: ({ actionResult, defaultShouldRevalidate }) =>
        actionResult?.response ? false : defaultShouldRevalidate,
    },
  ],
}
