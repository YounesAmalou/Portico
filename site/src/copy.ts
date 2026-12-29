// Copy buttons: `data-copy` holds the text, or the button copies the <pre> beside it.
document.addEventListener('click', async (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('.copy');
  if (!button) return;
  const text = button.dataset['copy'] ?? button.parentElement?.querySelector('pre')?.innerText ?? '';
  const said = document.getElementById('said')!;
  try {
    await navigator.clipboard.writeText(text.trimEnd());
    said.textContent = 'Copied';
  } catch {
    // No clipboard access: select the text so that Ctrl+C copies it.
    const pre = button.parentElement?.querySelector('pre');
    if (pre) getSelection()?.selectAllChildren(pre);
    said.textContent = 'Selected. Press Ctrl+C to copy.';
    return;
  }
  button.dataset['copied'] = '';
  button.textContent = 'Copied';
  setTimeout(() => {
    delete button.dataset['copied'];
    button.textContent = 'Copy';
    said.textContent = '';
  }, 1600);
});
