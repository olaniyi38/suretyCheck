import type { CaseListItemView } from "~/types/views"

/**
 * Filters loaded requests by defendant or charge number.
 * @param items Requests ordered by creation date.
 * @param search The entered search.
 * @return Matching requests in their original order.
 */
export function filterRequests(items: CaseListItemView[], search: string): CaseListItemView[] {
  const query = search.trim().toLowerCase()
  return items.filter((item) =>
    item.defendantName.toLowerCase().includes(query) || item.chargeNo.toLowerCase().includes(query),
  )
}

/**
 * Selects a bounded, zero-based page from the matched requests.
 * @param items The matched requests.
 * @param pageValue The one-based URL page.
 * @param pageSize Maximum rows per page.
 * @return Page metadata and rows.
 */
export function requestPage(items: CaseListItemView[], pageValue: string | null, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const requestedPage = pageValue === null || /^[0-9]+$/.test(pageValue) ? Number(pageValue ?? "1") : 0
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1
    ? Math.min(requestedPage, totalPages) - 1
    : 0
  return { page, totalPages, visibleItems: items.slice(page * pageSize, (page + 1) * pageSize) }
}
