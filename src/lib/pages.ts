/** The page numbers worth showing: the first, the last, and the ones around the current page. */
export function pagesToShow(page: number, pages: number) {
  const around = page <= 3 ? [1, 2, 3, 4] : page >= pages - 2 ? [pages - 3, pages - 2, pages - 1, pages] : [page - 1, page, page + 1];
  const list = [...new Set([1, ...around, pages])].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
  // A gap of a single page is shorter to write as that page.
  return list.flatMap((n, i) => (i && n - list[i - 1] === 2 ? [n - 1, n] : [n]));
}
