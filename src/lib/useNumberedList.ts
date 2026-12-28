import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import type { NumberedPage, PageRequest } from "../api/types";

export const PAGE_SIZES = [25, 50, 100];
const DEFAULT_PAGE_SIZE = 50;

/** Call when a filter changes: its results start again at page 1. */
export function resetPage(params: URLSearchParams) {
  params.delete("page");
  params.delete("asOf");
}

/**
 * A long list opened by page number. The page lives in the address bar, so Back from a record returns to the same
 * page and a link can be shared. Page 1 is always live; later pages carry its `asOf` moment, so rows that arrive
 * meanwhile don't push others from one page to the next.
 */
export function useNumberedList<T>(
  key: string,
  filters: object,
  fetchPage: (r: PageRequest) => Promise<NumberedPage<T>>,
) {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
  const size = Number(params.get("size"));
  const request: PageRequest = {
    page,
    limit: PAGE_SIZES.includes(size) ? size : DEFAULT_PAGE_SIZE,
    asOf: page > 1 ? (params.get("asOf") ?? undefined) : undefined,
  };

  const query = useQuery({
    queryKey: ["cms", key, filters, request],
    queryFn: () => fetchPage(request),
    placeholderData: keepPreviousData,
  });

  const goTo = (nextPage: number) => {
    const next = new URLSearchParams(window.location.search);
    resetPage(next);
    if (nextPage > 1) {
      next.set("page", String(nextPage));
      const asOf = request.asOf ?? query.data?.asOf;
      if (asOf) next.set("asOf", asOf);
    }
    setParams(next); // a history entry, so Back goes to the page before
    window.scrollTo(0, 0);
  };

  const setSize = (limit: number) => {
    const next = new URLSearchParams(window.location.search);
    resetPage(next);
    next.set("size", String(limit));
    setParams(next, { replace: true });
    window.scrollTo(0, 0);
  };

  return { query, request, goTo, setSize };
}

export type NumberedListState<T> = ReturnType<typeof useNumberedList<T>>;
