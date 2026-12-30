/* Standalone specimens only. Product components own their state and API calls. */
(() => {
  if (window.AgentOfficium) return;
  window.AgentOfficium = {};
  function setup() {
    const root = document.querySelector('[data-ao-preview]');
    if (!root) return;
    const find = selector => root.querySelector(selector);
    const all = selector => [...root.querySelectorAll(selector)];
    const doc = document.documentElement;
    const params = new URLSearchParams(location.search);
    const locale = find('[data-language]');
    const switcher = find('[data-theme-switch]');
    const local = (ko, en) => doc.lang === 'ko' ? ko : en;
    for (const dialog of all('dialog:has(form[method="dialog"])')) {
      dialog.addEventListener('close', () => {
        const result = find('[data-account-result]');
        result.textContent = dialog.returnValue === 'confirm'
          ? local('미리보기에서는 계정이 변경되지 않습니다.', 'Preview only. Accounts will remain unchanged.')
          : local('취소했습니다.', 'Cancelled.');
        dialog.returnValue = '';
      });
    }
    for (const button of all('[data-copy]')) {
      button.addEventListener('click', async () => {
        const code = button.parentElement.querySelector('code');
        const result = button.parentElement.querySelector('[data-copied]');
        try {
          await navigator.clipboard.writeText(code.textContent);
          result.textContent = local('Task ID를 복사했습니다.', 'Task ID copied.');
        } catch {
          const range = document.createRange();
          range.selectNodeContents(code);
          window.getSelection().removeAllRanges();
          window.getSelection().addRange(range);
          result.textContent = local('선택한 Task ID를 직접 복사하세요.', 'Copy the selected Task ID manually.');
        }
      });
    }
    const dark = () => doc.matches('.dark, [data-theme="dark"]');
    const links = all('a[href^="../"]');
    function updateLinks() {
      for (const link of links) {
        const url = new URL(link.href);
        url.searchParams.set('lang', doc.lang);
        url.searchParams.set('theme', dark() ? 'dark' : 'light');
        link.href = url.href;
      }
    }
    function setTheme(on) {
      doc.classList.toggle('dark', on);
      doc.dataset.theme = on ? 'dark' : 'light';
      switcher.querySelector('span').textContent = on ? local('라이트', 'Light') : local('다크', 'Dark');
      updateLinks();
    }
    function translate(lang) {
      doc.lang = lang;
      for (const element of all('[data-en]')) {
        element.dataset.ko ??= element.textContent;
        element.textContent = local(element.dataset.ko, element.dataset.en);
      }
      locale.textContent = local('English', '한국어');
      locale.lang = local('en', 'ko');
      setTheme(dark());
      root.dispatchEvent(new Event('locale'));
    }
    if (locale && switcher) {
      translate(params.get('lang') === 'en' ? 'en' : 'ko');
      if (params.has('theme')) setTheme(params.get('theme') === 'dark');
      locale.addEventListener('click', () => translate(local('en', 'ko')));
      switcher.addEventListener('click', () => setTheme(!dark()));
    }
    const filter = find('[data-filter]');
    if (filter) {
      const {query, task, unread} = filter.elements;
      const rows = all('.ao-results > li');
      const prev = find('[data-prev]');
      const next = find('[data-next]');
      const size = 5;
      let start = 0;
      function show(offset) {
        start = offset;
        const text = query.value.trim().toLowerCase();
        const matches = rows.filter(row => {
          const mail = row.querySelector('summary');
          return (!unread.checked || mail.hasAttribute('data-unread')) &&
            (!task.value || mail.dataset.task === task.value) &&
            row.textContent.toLowerCase().includes(text);
        });
        const end = Math.min(start + size, matches.length);
        const visible = matches.slice(start, end);
        for (const row of rows) row.hidden = !visible.includes(row);
        find('[data-empty]').hidden = matches.length > 0;
        find('[data-range]').textContent = matches.length
          ? local(`총 ${matches.length}개 중 ${start+1}–${end}`, `${start+1}–${end} of ${matches.length}`)
          : local('결과 없음', 'No results');
        prev.disabled = !start;
        next.disabled = end === matches.length;
      }
      filter.addEventListener('input', () => show(0));
      filter.addEventListener('submit', e => { e.preventDefault(); show(0); });
      filter.addEventListener('reset', () => setTimeout(() => show(0), 0));
      next.addEventListener('click', () => { show(start + size); if (next.disabled) prev.focus(); });
      prev.addEventListener('click', () => { show(start - size); if (prev.disabled) next.focus(); });
      root.addEventListener('locale', () => show(start));
      show(0);
    }
    const compose = find('[data-compose]');
    if (compose) {
      const dialog = compose.querySelector('dialog');
      const files = compose.elements.files;
      function listFiles() {
        find('[data-files]').textContent = [...files.files].map(file => file.name).join(', ') ||
          local('첨부 파일 없음', 'No attachments');
      }
      listFiles();
      files.addEventListener('change', listFiles);
      root.addEventListener('locale', listFiles);
      compose.addEventListener('submit', event => {
        event.preventDefault();
        find('[data-addresses]').textContent = [compose.elements.to.value, compose.elements.cc.value].filter(Boolean).join(', ');
        dialog.showModal();
      });
      find('[data-close]').addEventListener('click', () => dialog.close());
    }

    for (const menu of all('.ao-menu')) {
      const summary = menu.querySelector('summary');
      menu.addEventListener('keydown', event => {
        if (event.key === 'Escape' && menu.open) {
          menu.open = false;
          summary.focus();
        }
      });
      for (const event of ['focusin', 'click']) {
        document.addEventListener(event, e => { if (!menu.contains(e.target)) menu.open = false; });
      }
    }
    for (const group of all('[role="tablist"]')) {
      const tabs = [...group.querySelectorAll('[role="tab"]:enabled')];
      function select(tab) {
        for (const item of tabs) {
          item.setAttribute('aria-selected', String(item === tab));
          item.tabIndex = item === tab ? 0 : -1;
          document.getElementById(item.getAttribute('aria-controls')).hidden = item !== tab;
        }
        tab.focus();
      }
      tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => select(tab));
        tab.addEventListener('keydown', e => {
          const index = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[e.key];
          if (index === undefined) return;
          e.preventDefault();
          select(tabs[(index + tabs.length) % tabs.length]);
        });
      });
    }
    for (const trigger of all('[data-dialog]')) {
      trigger.addEventListener('click', () => document.getElementById(trigger.dataset.dialog).showModal());
    }
    for (const button of all('[data-feedback]')) {
      button.addEventListener('click', () => { find('[role="status"]').textContent = button.dataset.feedback; });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
