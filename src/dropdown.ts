/**
 * Replaces a native select with a listbox the site styles itself. The select stays in the form, hidden,
 * so its value and its change event still drive the page. Keyboard use follows the usual listbox pattern:
 * arrows move, Enter or Space chooses, Escape closes.
 */

import { flagFor } from './flag';

const CHEVRON =
  '<svg class="dd__chevron" viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>';

/** An option as shown: its flag, when it stands for a country, then its name. The flag is decoration, so it is not read out. */
function label(option: HTMLOptionElement): Node[] {
  const name = document.createTextNode(option.text);
  const flag = flagFor(option.value);
  if (!flag) return [name];
  const mark = document.createElement('span');
  mark.className = 'dd__flag';
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = flag;
  return [mark, name];
}

export function enhanceSelect(select: HTMLSelectElement): void {
  const id = select.id || 'select';
  const options = Array.from(select.options);

  const wrap = document.createElement('div');
  wrap.className = 'dd';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'dd__btn';
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', `${id}-list`);
  button.innerHTML = `${CHEVRON}<span class="dd__value"></span>`;
  const value = button.querySelector<HTMLElement>('.dd__value');

  const list = document.createElement('ul');
  list.className = 'dd__list';
  list.id = `${id}-list`;
  list.setAttribute('role', 'listbox');
  list.tabIndex = -1;
  list.hidden = true;

  const items = options.map((option, index) => {
    const li = document.createElement('li');
    li.className = 'dd__option';
    li.id = `${id}-option-${index}`;
    li.setAttribute('role', 'option');
    li.append(...label(option));
    return li;
  });
  list.append(...items);

  select.before(wrap);
  wrap.append(button, list, select);
  select.classList.add('dd__native');
  select.tabIndex = -1;

  let active = Math.max(0, select.selectedIndex);

  const paint = (): void => {
    const chosen = options[select.selectedIndex];
    value?.replaceChildren(...(chosen ? label(chosen) : []));
    items.forEach((li, index) => {
      li.setAttribute('aria-selected', String(index === select.selectedIndex));
      li.classList.toggle('is-selected', index === select.selectedIndex);
      li.classList.toggle('is-active', index === active);
    });
    if (!list.hidden) items[active]?.scrollIntoView({ block: 'nearest' });
  };

  const isOpen = (): boolean => !list.hidden;

  const open = (): void => {
    active = Math.max(0, select.selectedIndex);
    list.hidden = false;
    wrap.classList.add('is-open');
    button.setAttribute('aria-expanded', 'true');
    paint();
    list.focus({ preventScroll: true });
  };

  const close = (returnFocus: boolean): void => {
    if (!isOpen()) return;
    list.hidden = true;
    wrap.classList.remove('is-open');
    button.setAttribute('aria-expanded', 'false');
    list.removeAttribute('aria-activedescendant');
    if (returnFocus) button.focus({ preventScroll: true });
  };

  const choose = (index: number): void => {
    if (index !== select.selectedIndex) {
      select.selectedIndex = index;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    close(true);
    paint();
  };

  const move = (delta: number): void => {
    active = Math.min(options.length - 1, Math.max(0, active + delta));
    list.setAttribute('aria-activedescendant', items[active]?.id ?? '');
    paint();
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key === 'Tab') {
      close(false);
      return;
    }
    if (!isOpen()) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        move(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        move(-1);
        break;
      case 'Home':
        event.preventDefault();
        active = 0;
        paint();
        break;
      case 'End':
        event.preventDefault();
        active = options.length - 1;
        paint();
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        choose(active);
        break;
      default:
        break;
    }
  };

  button.addEventListener('click', () => (isOpen() ? close(true) : open()));
  button.addEventListener('keydown', onKey);
  list.addEventListener('keydown', onKey);
  items.forEach((li, index) => {
    li.addEventListener('pointerenter', () => {
      active = index;
      paint();
    });
    li.addEventListener('click', (event) => {
      // the list sits inside the field's label, and a click there would otherwise re-open the list through it
      event.preventDefault();
      choose(index);
    });
  });
  document.addEventListener('pointerdown', (event) => {
    if (isOpen() && event.target instanceof Node && !wrap.contains(event.target)) close(false);
  });

  // the select can also be changed by the page itself, so the listbox always shows what it holds
  select.addEventListener('change', paint);
  paint();
}
