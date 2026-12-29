// Copy the published contact address. Clipboard API first; a hidden textarea is the fallback.
const EMAIL = 'info@news-chart.com';
const COPIED = '已複製';

export function fallbackCopy(text, doc = globalThis.document) {
  const area = doc.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  doc.body.append(area);
  area.select();
  area.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = doc.execCommand('copy');
  } finally {
    area.remove();
  }
  if (!ok) throw new Error('copy failed');
}

export async function copyText(text, nav = globalThis.navigator, doc = globalThis.document) {
  if (nav?.clipboard?.writeText) {
    try {
      await nav.clipboard.writeText(text);
      return;
    } catch {
      /* permission or insecure context: fall through */
    }
  }
  fallbackCopy(text, doc);
}

function showCopied(button, status) {
  button.textContent = COPIED;
  if (status) status.textContent = COPIED;
  window.clearTimeout(showCopied.timer);
  showCopied.timer = window.setTimeout(() => {
    button.textContent = '複製電郵';
    if (status) status.textContent = '';
  }, 2000);
}

export function bindCopyEmail(root = globalThis.document) {
  const button = root.getElementById('copy-email');
  const status = root.getElementById('copy-email-status');
  if (!button) return;
  button.addEventListener('click', async () => {
    const email = button.dataset.email || EMAIL;
    try {
      await copyText(email);
      showCopied(button, status);
    } catch {
      if (status) status.textContent = '請手動複製電郵地址';
    }
  });
}

if (typeof document !== 'undefined') bindCopyEmail();
