export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

export function icon(svg: string, className: string): string {
  return svg.trim().replace('<svg', `<svg class="${className}" aria-hidden="true"`)
}
