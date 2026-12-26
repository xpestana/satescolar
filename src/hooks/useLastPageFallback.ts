import { useEffect } from "react";

/**
 * Goes back to the last page that exists when the current one runs out of rows (enrolling the only
 * pending student of page 4 leaves 3 pages). Without it, a list paged on the server shows an empty
 * page. `totalItems` undefined means the total of the current filters is not known yet.
 */
export function useLastPageFallback(
  currentPage: number,
  setCurrentPage: (page: number) => void,
  totalItems: number | undefined,
  pageSize: number,
): void {
  const lastPage = totalItems === undefined ? null : Math.max(1, Math.ceil(totalItems / pageSize));
  useEffect(() => {
    if (lastPage !== null && currentPage > lastPage) setCurrentPage(lastPage);
    // setCurrentPage is recreated on every render: only the numbers matter here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, lastPage]);
}
