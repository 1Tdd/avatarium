/** Before a list row disappears, the keyboard moves to the same button of the next row, or of the previous one. */
export function focusNext(button: HTMLElement) {
  const row = button.closest('li');
  const next = row?.nextElementSibling ?? row?.previousElementSibling;
  next?.querySelector<HTMLElement>(`button.${button.classList[0]}`)?.focus({preventScroll: true});
}
