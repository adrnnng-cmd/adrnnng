// Copy the published contact address. Clipboard API first; a hidden textarea is the fallback.
const EMAIL = 'info@news-chart.com';
const COPIED = '已複製';
const IDLE = '複製電郵';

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

function report(button, status, message, copied) {
  button.classList.toggle('is-copied', copied);
  button.querySelector('.label').textContent = copied ? COPIED : IDLE;
  if (status) {
    status.textContent = message;
    status.classList.toggle('is-error', !copied && message !== '');
  }
}

export function bindCopyEmail(root = globalThis.document) {
  const button = root.getElementById('copy-email');
  const status = root.getElementById('copy-email-status');
  if (!button) return;
  let timer;
  button.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await copyText(button.dataset.email || EMAIL);
      report(button, status, `${COPIED}電郵地址`, true);
      timer = setTimeout(() => report(button, status, '', false), 2000);
    } catch {
      report(button, status, '請手動複製電郵地址', false);
    }
  });
}

if (typeof document !== 'undefined') bindCopyEmail();
