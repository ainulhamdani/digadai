interface PaginationProps {
  page: number;
  lastPage: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, lastPage, onChange }: PaginationProps) {
  if (lastPage <= 1) return null;

  const windowStart = Math.max(1, page - 2);
  const windowEnd = Math.min(lastPage, page + 2);
  const pages = [];
  for (let item = windowStart; item <= windowEnd; item += 1) {
    pages.push(item);
  }

  const canGoPrevious = page > 1;
  const canGoNext = page < lastPage;

  return (
    <div className="pagination-wrap">
      <ul className="pagination">
        <li>
          <button type="button" onClick={() => onChange(1)} disabled={!canGoPrevious}>
            First
          </button>
        </li>
        <li>
          <button type="button" onClick={() => onChange(page - 1)} disabled={!canGoPrevious}>
            Previous
          </button>
        </li>
        {pages.map(item => (
          <li key={item} className={item === page ? "active" : ""}>
            <button type="button" onClick={() => onChange(item)}>
              {item}
            </button>
          </li>
        ))}
        <li>
          <button type="button" onClick={() => onChange(page + 1)} disabled={!canGoNext}>
            Next
          </button>
        </li>
        <li>
          <button type="button" onClick={() => onChange(lastPage)} disabled={!canGoNext}>
            Last
          </button>
        </li>
      </ul>
    </div>
  );
}
