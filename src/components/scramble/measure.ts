/** Width of every character as the browser laid it out, kerning included. */
export function measureCharacters(node: Text): number[] {
  const range = document.createRange();
  return Array.from({ length: node.length }, (_, index) => {
    range.setStart(node, index);
    range.setEnd(node, index + 1);
    return range.getBoundingClientRect().width;
  });
}
