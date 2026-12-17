/* platform.js — адаптер платформы.
   Весь доступ к Telegram Web App SDK живёт только здесь.
   Чтобы перенести проект в MAX или обычный браузер, меняется только этот файл. */

const Platform = (() => {
  // Безопасный fallback: если SDK не загрузился, работаем как обычный сайт.
  const tg = (typeof window !== 'undefined' && window.Telegram && window.Telegram.WebApp) || null;
  const isTelegram = !!(tg && tg.initData !== undefined && tg.platform !== 'unknown');

  let mainCb = null;
  let backCb = null;

  // Тема: берём themeParams из Telegram, иначе системную.
  function detectTheme() {
    if (tg && tg.colorScheme) return tg.colorScheme;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }

  function applyTheme() {
    const theme = detectTheme();
    document.documentElement.dataset.theme = theme;
    if (tg && tg.themeParams && tg.themeParams.bg_color) {
      // Фон шапки Telegram берём из themeParams, чтобы экран не выглядел чужим
      const bg = tg.themeParams.bg_color;
      document.querySelector('meta[name="theme-color"]').setAttribute('content', bg);
    }
  }

  // Отступы под системные элементы (вырез, панель Telegram)
  function applySafeArea() {
    const root = document.documentElement.style;
    if (tg && tg.contentSafeAreaInset) {
      root.setProperty('--tg-top', (tg.contentSafeAreaInset.top || 0) + 'px');
      root.setProperty('--tg-bottom', (tg.contentSafeAreaInset.bottom || 0) + 'px');
    }
  }

  function init() {
    if (tg) {
      tg.ready();
      tg.expand();
      applyTheme();
      applySafeArea();
      tg.onEvent && tg.onEvent('themeChanged', applyTheme);
      tg.onEvent && tg.onEvent('safeAreaChanged', applySafeArea);
      tg.onEvent && tg.onEvent('contentSafeAreaChanged', applySafeArea);
    } else {
      applyTheme();
    }
    return { isTelegram };
  }

  // Главная кнопка внизу (Telegram) или безопасная заглушка (браузер)
  function setMainButton({ text, onClick, visible = true, disabled = false }) {
    if (!tg || !tg.MainButton) return;
    if (mainCb) tg.MainButton.offClick(mainCb);
    mainCb = onClick || null;
    tg.MainButton.setText(text || '');
    if (mainCb) tg.MainButton.onClick(mainCb);
    disabled ? tg.MainButton.disable() : tg.MainButton.enable();
    visible ? tg.MainButton.show() : tg.MainButton.hide();
  }

  function hideMainButton() {
    if (tg && tg.MainButton) {
      if (mainCb) tg.MainButton.offClick(mainCb);
      mainCb = null;
      tg.MainButton.hide();
    }
  }

  // Кнопка «назад» в шапке Telegram
  function setBackButton(onClick) {
    if (!tg || !tg.BackButton) return;
    if (backCb) tg.BackButton.offClick(backCb);
    backCb = onClick || null;
    if (backCb) {
      tg.BackButton.onClick(backCb);
      tg.BackButton.show();
    } else {
      tg.BackButton.hide();
    }
  }

  // Данные пользователя из initData. В браузере возвращаем null.
  function getUser() {
    return tg && tg.initDataUnsafe ? tg.initDataUnsafe.user || null : null;
  }

  // Тактильный отклик, если платформа его поддерживает
  function haptic(type = 'light') {
    if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(type);
  }

  // Адрес серверной части (Beget). Ключи ЮKassa живут только там.
  const API = 'https://storygift.ru/api';

  // Оплата: создаём заказ и платёж на сервере, уходим на страницу ЮKassa.
  // Возврат — на /?paid=<id заказа>, там экран «paycheck» проверяет статус.
  function pay(data) {
    return fetch(API + '/create.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data || {})
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok && res.url) {
          try { sessionStorage.setItem('storygift_pay_order', res.order || ''); } catch (e) {}
          window.location.href = res.url;
          return { status: 'redirect', order: res.order };
        }
        return { status: 'failed', error: (res && res.error) || 'create' };
      })
      .catch(function () { return { status: 'failed', error: 'network' }; });
  }

  // Открыть ссылку: в Telegram — внутри приложения, в браузере — новой вкладкой
  function openLink(url) {
    if (tg && tg.openLink) tg.openLink(url);
    else window.open(url, '_blank', 'noopener');
  }

  // Копирование в буфер с запасным вариантом
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      return false;
    }
  }

  return { init, isTelegram, getUser, setMainButton, hideMainButton, setBackButton, haptic, pay, openLink, copy, apiBase: API };
})();

// Публикуем в window: platform.js объявлен как const в области скрипта,
// поэтому без этой строки window.Platform остаётся undefined.
if (typeof window !== 'undefined') window.Platform = Platform;
