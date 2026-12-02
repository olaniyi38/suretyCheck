import { ChevronLeft, ChevronRight } from "lucide-react"
import styles from "./styles.module.css"

interface PaginationProps {
  page: number
  totalPages: number
  totalElements: number
  pageSize: number
  label?: string
  onPageChange: (page: number) => void
}

// Maximum number of page buttons to show in the pagination control.
// Keeps the UI compact while providing enough context for navigation.
const PAGE_WINDOW_SIZE = 5

const Pagination = ({
  page,
  totalPages,
  totalElements,
  pageSize,
  onPageChange,
  label = "Pages",
}: PaginationProps) => {
  const firstPage = Math.max(
    0,
    Math.min(page - Math.floor(PAGE_WINDOW_SIZE / 2), totalPages - PAGE_WINDOW_SIZE),
  )
  const visiblePages = Array.from(
    { length: Math.min(PAGE_WINDOW_SIZE, totalPages) },
    (_, index) => firstPage + index,
  )
  const firstResult = totalElements === 0 ? 0 : page * pageSize + 1
  const lastResult = totalElements === 0 ? 0 : Math.min((page + 1) * pageSize, totalElements)

  return (
    <nav className={styles.pagination} aria-label={label}>
      <p className={styles.summary}>
        Showing {firstResult}&ndash;{lastResult} of {totalElements}
      </p>
      <div className={styles.controls}>
        <button
          className={styles.chevronButton}
          type="button"
          aria-label="Go to previous page"
          disabled={page === 0}
          onClick={() => onPageChange(page - 1)}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <div className={styles.pageNumbers}>
          {visiblePages.map((pageNumber) => (
            <button
              key={pageNumber}
              className={pageNumber === page ? styles.activePage : styles.pageButton}
              type="button"
              aria-label={`Go to page ${pageNumber + 1}`}
              aria-current={pageNumber === page ? "page" : undefined}
              onClick={() => onPageChange(pageNumber)}>
              {pageNumber + 1}
            </button>
          ))}
        </div>
        <button
          className={styles.chevronButton}
          type="button"
          aria-label="Go to next page"
          disabled={page >= totalPages - 1}
          onClick={() => onPageChange(page + 1)}>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}

export default Pagination
