export function submitPayuCheckoutForm(
  checkoutUrl: string,
  formFields: Record<string, string>,
): void {
  if (typeof document === 'undefined') return;
  let parsed: URL;
  try {
    parsed = new URL(checkoutUrl);
  } catch {
    throw new Error('Invalid PayU checkout URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Unsafe PayU checkout URL protocol.');
  }

  const form = document.createElement('form');
  form.method = 'POST';
  form.action = parsed.toString();
  form.style.display = 'none';

  for (const [name, value] of Object.entries(formFields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value ?? '';
    form.appendChild(input);
  }

  document.body.appendChild(form);
  form.submit();
}
