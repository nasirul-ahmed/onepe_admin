import { Box, Button, MenuItem, Pagination, TextField, Typography } from "@mui/material";
import { useState, type ReactNode } from "react";
import { formatDateTime } from "../lib/format";
import { useCompactScreen } from "../lib/useCompactScreen";
import { PAGE_SIZES, type NumberedListState } from "../lib/useNumberedList";
import { QueryState } from "./PageState";

const count = new Intl.NumberFormat("en-IN");

/** Worth a "go to page" box only when the page buttons can't show every page. */
const MANY_PAGES = 7;

function GoToPage({ pages, onPage }: { pages: number; onPage: (page: number) => void }) {
  const [value, setValue] = useState("");
  return (
    <Box
      component="form"
      noValidate // a number past the end opens the last page instead of an error
      onSubmit={(e) => {
        e.preventDefault();
        const page = Math.floor(Number(value));
        if (!page) return;
        onPage(Math.min(Math.max(page, 1), pages));
        setValue("");
      }}
      sx={{ display: "flex", gap: 1 }}
    >
      <TextField
        label="Go to page"
        type="number"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        slotProps={{ htmlInput: { min: 1, max: pages, inputMode: "numeric" } }}
        sx={{ width: 120 }}
      />
      <Button type="submit" variant="outlined" disabled={!value}>
        Go
      </Button>
    </Box>
  );
}

/** Previous and Next on phones, page numbers elsewhere, and a box to jump far. */
export function PageControls(props: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
  /** Extra controls on the same line. */
  children?: ReactNode;
}) {
  const { page, pages, onPage } = props;
  const compact = useCompactScreen();
  if (pages <= 1 && !props.children) return null;
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: { xs: "center", md: "space-between" },
        gap: 2,
        mt: 2,
      }}
    >
      {pages > 1 &&
        (compact ? (
          <Box
            component="nav"
            aria-label="Pages"
            sx={{ display: "flex", flex: "1 1 100%", alignItems: "center", justifyContent: "space-between", gap: 1 }}
          >
            <Button variant="outlined" disabled={page <= 1} onClick={() => onPage(page - 1)}>
              Previous
            </Button>
            <Typography variant="body2" sx={{ textAlign: "center" }}>
              Page {count.format(page)} of {count.format(pages)}
            </Typography>
            <Button variant="outlined" disabled={page >= pages} onClick={() => onPage(page + 1)}>
              Next
            </Button>
          </Box>
        ) : (
          <Pagination
            count={pages}
            page={page}
            onChange={(_, next) => onPage(next)}
            shape="rounded"
            color="primary"
            aria-label="Pages"
          />
        ))}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, justifyContent: "center" }}>
        {pages > MANY_PAGES && <GoToPage pages={pages} onPage={onPage} />}
        {props.children}
      </Box>
    </Box>
  );
}

/** A long list with its total above and page controls below. */
export function NumberedList<T>(props: {
  list: NumberedListState<T>;
  emptyText: string;
  children: (rows: T[]) => ReactNode;
}) {
  const { query, request, goTo, setSize } = props.list;
  const data = query.data;
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / request.limit));
  const first = data ? (data.page - 1) * data.limit + 1 : 0;
  const pastTheEnd = !!data && data.items.length === 0 && total > 0;

  return (
    <QueryState
      isLoading={query.isLoading}
      error={query.error}
      isEmpty={total === 0}
      emptyText={props.emptyText}
      onRetry={() => void query.refetch()}
    >
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2, rowGap: 0.5, mb: 1 }}>
        <Typography variant="body2" color="text.secondary" role="status">
          {pastTheEnd
            ? `This list has only ${count.format(pages)} ${pages === 1 ? "page" : "pages"} now.`
            : `${count.format(first)}–${count.format(first + (data?.items.length ?? 0) - 1)} of ${count.format(total)}${data?.totalCapped ? "+" : ""}`}
        </Typography>
        {request.page > 1 && (
          <>
            {request.asOf && (
              <Typography variant="body2" color="text.secondary">
                As it was on {formatDateTime(request.asOf)}
              </Typography>
            )}
            <Button size="small" onClick={() => goTo(1)}>
              Show newest
            </Button>
          </>
        )}
      </Box>
      <Box aria-busy={query.isFetching} sx={{ opacity: query.isPlaceholderData ? 0.5 : 1 }}>
        {data && props.children(data.items)}
      </Box>
      <PageControls page={Math.min(request.page, pages)} pages={pages} onPage={goTo}>
        {total > PAGE_SIZES[0] && (
          <TextField
            select
            label="Rows per page"
            value={request.limit}
            onChange={(e) => setSize(Number(e.target.value))}
            sx={{ width: 130 }}
          >
            {PAGE_SIZES.map((size) => (
              <MenuItem key={size} value={size}>
                {size}
              </MenuItem>
            ))}
          </TextField>
        )}
      </PageControls>
      {data?.totalCapped && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Only the newest {count.format(total)} can be opened here. Use the filters to reach older ones.
        </Typography>
      )}
    </QueryState>
  );
}
