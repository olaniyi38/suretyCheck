import LoadingState from "~/components/LoadingState"
import { redirect, type RouteObject, type ShouldRevalidateFunctionArgs } from "react-router"
import CaseDetail, { caseDetailLoader } from "./CaseDetail"
import VerificationReport from "./VerificationReport"
import DemoInbox, { demoInboxLoader } from "./DemoInbox"
import RouteError from "~/components/RouteError"
import RegistrarLayout, { registrarLayoutLoader } from "~/layouts/RegistrarLayout"
import CaseCreated from "./CaseCreated"
import CaseList, { caseListLoader } from "./CaseList"
import { CASE_LIST_PATH, PAGE_PARAM, SEARCH_PARAM } from "./CaseList/constants"
import NewCase from "./NewCase"
import { newCaseAction } from "./NewCase/action"

/** Skips data loading for request-list search and pagination navigation.
 * @param args Current and next navigation state.
 * @return Whether the route should revalidate.
 */
function shouldRevalidateList(args: ShouldRevalidateFunctionArgs): boolean {
  const { currentUrl, nextUrl, formMethod, defaultShouldRevalidate } = args
  if (!formMethod && currentUrl.pathname === CASE_LIST_PATH && nextUrl.pathname === CASE_LIST_PATH &&
      currentUrl.search !== nextUrl.search) {
    const current = new URLSearchParams(currentUrl.search)
    const next = new URLSearchParams(nextUrl.search)
    current.delete(SEARCH_PARAM)
    current.delete(PAGE_PARAM)
    next.delete(SEARCH_PARAM)
    next.delete(PAGE_PARAM)
    if (current.toString() === next.toString()) return false
  }
  return defaultShouldRevalidate
}

export const registrarRoutes: RouteObject = {
  path: "app",
  Component: RegistrarLayout,
  HydrateFallback: LoadingState,
  loader: registrarLayoutLoader,
  shouldRevalidate: shouldRevalidateList,
  ErrorBoundary: RouteError,
  children: [
    {
      index: true,
      loader: () => redirect("/app/cases"),
    },
    { path: "inbox", Component: DemoInbox, loader: demoInboxLoader },
    {
      path: "cases",
      children: [
        {
          index: true,
          Component: CaseList,
          loader: caseListLoader,
          shouldRevalidate: shouldRevalidateList,
        },
        {
          path: "new",
          Component: NewCase,
          action: newCaseAction,
        },
        { path: ":caseId", Component: CaseDetail, loader: caseDetailLoader },
        { path: ":caseId/report", Component: VerificationReport, loader: caseDetailLoader },
        {
          path: ":caseId/created",
          Component: CaseCreated,
        },
      ],
    },
  ],
}
