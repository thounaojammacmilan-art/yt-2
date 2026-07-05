/* ============================================================
   TubeHub - Premium YouTube Video Player
   JavaScript
   ============================================================ */

/* ===================== STATE ===================== */
const state = {
  currentVideoId: null,
  currentVideoInfo: null,
  player: null,
  isDarkMode: true,
  playerReady: false,
  isFavorite: false,
  isWatchLater: false,
};

/* ===================== DOM REFS ===================== */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const DOM = {
  // Nav
  menuBtn: $('#menuBtn'),
  drawerOverlay: $('#drawerOverlay'),
  drawer: $('#drawer'),
  closeDrawer: $('#closeDrawer'),
  drawerItems: $$('.drawer-item'),

  // Theme
  themeToggle: $('#themeToggle'),
  themeIcon: () => $('#themeToggle i'),

  // Hero
  videoUrlInput: $('#videoUrlInput'),
  watchBtn: $('#watchBtn'),
  clearBtn: $('#clearBtn'),

  // Player
  playerSection: $('#playerSection'),
  playerWrapper: $('#playerWrapper'),
  loadingOverlay: $('#loadingOverlay'),

  // Video Info
  videoThumbnail: $('#videoThumbnail'),
  videoTitle: $('#videoTitle'),
  channelName: $('#channelName'),
  publishedDate: $('#publishedDate'),
  videoLink: $('#videoLink'),
  copyLinkBtn: $('#copyLinkBtn'),
  shareBtn: $('#shareBtn'),
  favoriteBtn: $('#favoriteBtn'),
  watchLaterBtn: $('#watchLaterBtn'),
  backBtn: $('#backToHomeBtn'),

  // Search
  searchTrigger: $('#searchTrigger'),
  searchOverlay: $('#searchOverlay'),
  searchInput: $('#searchInput'),
  searchWatchBtn: $('#searchWatchBtn'),
  searchCloseBtn: $('#searchCloseBtn'),

  // Sections
  heroSection: $('#heroSection'),
  historySection: $('#historySection'),
  favoritesSection: $('#favoritesSection'),
  watchlaterSection: $('#watchlaterSection'),
  historyList: $('#historyList'),
  favoritesList: $('#favoritesList'),
  watchlaterList: $('#watchlaterList'),
  historyEmpty: $('#historyEmpty'),
  favoritesEmpty: $('#favoritesEmpty'),
  watchlaterEmpty: $('#watchlaterEmpty'),
  clearHistoryBtn: $('#clearHistoryBtn'),

  // Toast
  toastContainer: $('#toastContainer'),
};

/* ===================== UTILITY ===================== */

const Storage = {
  get(key, def = null) {
    try {
      const val = localStorage.getItem(key);
      return val ? JSON.parse(val) : def;
    } catch {
      return def;
    }
  },
  set(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch {
      return false;
    }
  },
  remove(key) {
    localStorage.removeItem(key);
  },
};

function extractVideoId(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();

  // youtu.be/VIDEO_ID
  const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch) return shortMatch[1];

  // youtube.com/watch?v=VIDEO_ID
  const watchMatch = trimmed.match(/youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/);
  if (watchMatch) return watchMatch[1];

  // youtube.com/embed/VIDEO_ID
  const embedMatch = trimmed.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/);
  if (embedMatch) return embedMatch[1];

  // m.youtube.com/watch?v=VIDEO_ID
  const mobileMatch = trimmed.match(/m\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/);
  if (mobileMatch) return mobileMatch[1];

  // youtube.com/shorts/VIDEO_ID
  const shortsMatch = trimmed.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/);
  if (shortsMatch) return shortsMatch[1];

  // Just an 11-char video ID?
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  return null;
}

function formatDate(dateStr) {
  if (!dateStr) return 'Date unavailable';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function getCurrentUrl(videoId) {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

function debounce(fn, ms = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

/* ===================== TOAST ===================== */

function showToast(message, type = 'info') {
  const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i> ${message}`;
  DOM.toastContainer.appendChild(toast);
  setTimeout(() => { if (toast.parentNode) toast.remove(); }, 3000);
}

/* ===================== RIPPLE ===================== */

function createRipple(e) {
  const btn = e.currentTarget;
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const x = e.clientX - rect.left - size / 2;
  const y = e.clientY - rect.top - size / 2;
  const ripple = document.createElement('span');
  ripple.className = 'ripple';
  ripple.style.width = ripple.style.height = `${size}px`;
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;
  btn.appendChild(ripple);
  ripple.addEventListener('animationend', () => ripple.remove());
}

/* ===================== YOUTUBE API ===================== */

let youtubeAPILoaded = false;
let pendingPlayerCreate = null;

function onYouTubeIframeAPIReady() {
  youtubeAPILoaded = true;
  if (pendingPlayerCreate) {
    pendingPlayerCreate();
    pendingPlayerCreate = null;
  }
}

function ensureYouTubeAPI(callback) {
  if (youtubeAPILoaded && typeof YT !== 'undefined' && YT.Player) {
    callback();
  } else {
    pendingPlayerCreate = callback;
  }
}

function createPlayerInstance(videoId) {
  if (state.player) {
    state.player.destroy();
    state.player = null;
    state.playerReady = false;
  }

  DOM.loadingOverlay.classList.remove('hidden-overlay');

  state.player = new YT.Player('player', {
    videoId,
    height: '100%',
    width: '100%',
    playerVars: {
      autoplay: 1,
      rel: 0,
      modestbranding: 1,
      iv_load_policy: 3,
      cc_load_policy: 1,
      controls: 1,
      enablejsapi: 1,
      origin: window.location.origin,
    },
    events: {
      onReady: onPlayerReady,
      onStateChange: onPlayerStateChange,
      onError: onPlayerError,
    },
  });
}

function onPlayerReady() {
  state.playerReady = true;
  DOM.loadingOverlay.classList.add('hidden-overlay');

  try {
    const data = state.player.getVideoData();
    if (data) {
      if (data.title) DOM.videoTitle.textContent = data.title;
      if (data.author) DOM.channelName.innerHTML = `<i class="fas fa-user"></i> ${data.author}`;

      const { title, author, video_id } = data;
      if (video_id && title) {
        const info = { title, author_name: author, thumbnail_url: `https://img.youtube.com/vi/${video_id}/hqdefault.jpg` };
        state.currentVideoInfo = info;
        addToHistory(video_id, info);
      }
    }
  } catch (_) {}

  fetchVideoInfo(state.currentVideoId).then((info) => {
    if (!info || !state.currentVideoId) return;
    if (info.title && DOM.videoTitle.textContent === 'Video information unavailable') {
      DOM.videoTitle.textContent = info.title;
    }
    if (info.author_name) {
      DOM.channelName.innerHTML = `<i class="fas fa-user"></i> ${info.author_name}`;
    }
    if (info.thumbnail_url) {
      DOM.videoThumbnail.src = info.thumbnail_url;
    }
    if (state.currentVideoId && info) {
      state.currentVideoInfo = info;
    }
  }).catch(() => {});
}

function onPlayerStateChange(e) {
  if (e.data === YT.PlayerState.PLAYING && state.currentVideoId) {
    addToHistory(state.currentVideoId, state.currentVideoInfo);
    try {
      const data = state.player.getVideoData();
      if (data && data.author) {
        DOM.channelName.innerHTML = `<i class="fas fa-user"></i> ${data.author}`;
      }
      if (data && data.title) {
        DOM.videoTitle.textContent = data.title;
      }
    } catch (_) {}
  }
}

function onPlayerError() {
  DOM.loadingOverlay.classList.add('hidden-overlay');
  showToast('Error loading video. Please check the URL and try again.', 'error');
}

/* ===================== VIDEO INFO (oEmbed) ===================== */

async function fetchVideoInfo(videoId) {
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(getCurrentUrl(videoId))}&format=json`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch');
    return await res.json();
  } catch {
    return null;
  }
}

/* ===================== PLAYER CONTROLS ===================== */

function loadVideo(videoId) {
  state.currentVideoId = videoId;
  if (!state.playerReady) state.currentVideoInfo = null;
  ensureYouTubeAPI(() => {
    if (state.player) {
      state.player.loadVideoById(videoId);
      DOM.loadingOverlay.classList.remove('hidden-overlay');
    } else {
      createPlayerInstance(videoId);
    }
    // Safety timeout: hide loading overlay after 6s even if player fails
    setTimeout(() => {
      if (DOM.loadingOverlay && !DOM.loadingOverlay.classList.contains('hidden-overlay')) {
        DOM.loadingOverlay.classList.add('hidden-overlay');
      }
    }, 6000);
  });
}

/* ===================== HISTORY ===================== */

function getHistory() {
  return Storage.get('tubehub_history', []);
}

function addToHistory(videoId, info) {
  let history = getHistory();
  history = history.filter((h) => h.videoId !== videoId);
  history.unshift({
    videoId,
    title: info?.title || 'Unknown Title',
    channel: info?.author_name || 'Unknown Channel',
    thumbnail: info?.thumbnail_url || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
    watchedAt: new Date().toISOString(),
  });
  if (history.length > 100) history = history.slice(0, 100);
  Storage.set('tubehub_history', history);
}

function removeFromHistory(videoId) {
  let history = getHistory();
  history = history.filter((h) => h.videoId !== videoId);
  Storage.set('tubehub_history', history);
  renderHistory();
}

function clearHistory() {
  Storage.set('tubehub_history', []);
  renderHistory();
}

function renderHistory() {
  const history = getHistory();
  DOM.historyList.innerHTML = '';
  if (history.length === 0) {
    DOM.historyEmpty.classList.remove('hidden');
    return;
  }
  DOM.historyEmpty.classList.add('hidden');
  history.forEach((item) => {
    const card = createVideoCard(item, 'history');
    DOM.historyList.appendChild(card);
  });
}

/* ===================== FAVORITES ===================== */

function getFavorites() {
  return Storage.get('tubehub_favorites', []);
}

function toggleFavorite(videoId, info) {
  let favorites = getFavorites();
  const idx = favorites.findIndex((f) => f.videoId === videoId);
  if (idx > -1) {
    favorites.splice(idx, 1);
    state.isFavorite = false;
    showToast('Removed from favorites', 'info');
  } else {
    favorites.unshift({
      videoId,
      title: info?.title || 'Unknown Title',
      channel: info?.author_name || 'Unknown Channel',
      thumbnail: info?.thumbnail_url || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      addedAt: new Date().toISOString(),
    });
    state.isFavorite = true;
    showToast('Added to favorites', 'success');
  }
  Storage.set('tubehub_favorites', favorites);
  updateFavoriteButton();
  renderFavorites();
}

function isFavorite(videoId) {
  return getFavorites().some((f) => f.videoId === videoId);
}

function updateFavoriteButton() {
  const btn = DOM.favoriteBtn;
  const icon = btn.querySelector('i');
  if (state.isFavorite) {
    btn.classList.add('active');
    icon.className = 'fas fa-heart';
  } else {
    btn.classList.remove('active');
    icon.className = 'far fa-heart';
  }
}

function removeFavorite(videoId) {
  let favorites = getFavorites();
  favorites = favorites.filter((f) => f.videoId !== videoId);
  Storage.set('tubehub_favorites', favorites);
  if (state.currentVideoId === videoId) {
    state.isFavorite = false;
    updateFavoriteButton();
  }
  renderFavorites();
}

function renderFavorites() {
  const favorites = getFavorites();
  DOM.favoritesList.innerHTML = '';
  if (favorites.length === 0) {
    DOM.favoritesEmpty.classList.remove('hidden');
    return;
  }
  DOM.favoritesEmpty.classList.add('hidden');
  favorites.forEach((item) => {
    const card = createVideoCard(item, 'favorites');
    DOM.favoritesList.appendChild(card);
  });
}

/* ===================== WATCH LATER ===================== */

function getWatchLater() {
  return Storage.get('tubehub_watchlater', []);
}

function toggleWatchLater(videoId, info) {
  let list = getWatchLater();
  const idx = list.findIndex((w) => w.videoId === videoId);
  if (idx > -1) {
    list.splice(idx, 1);
    state.isWatchLater = false;
    showToast('Removed from Watch Later', 'info');
  } else {
    list.unshift({
      videoId,
      title: info?.title || 'Unknown Title',
      channel: info?.author_name || 'Unknown Channel',
      thumbnail: info?.thumbnail_url || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      addedAt: new Date().toISOString(),
    });
    state.isWatchLater = true;
    showToast('Saved to Watch Later', 'success');
  }
  Storage.set('tubehub_watchlater', list);
  updateWatchLaterButton();
  renderWatchLater();
}

function isWatchLater(videoId) {
  return getWatchLater().some((w) => w.videoId === videoId);
}

function updateWatchLaterButton() {
  const btn = DOM.watchLaterBtn;
  const icon = btn.querySelector('i');
  if (state.isWatchLater) {
    btn.classList.add('active');
    icon.className = 'fas fa-clock';
  } else {
    btn.classList.remove('active');
    icon.className = 'far fa-clock';
  }
}

function removeWatchLater(videoId) {
  let list = getWatchLater();
  list = list.filter((w) => w.videoId !== videoId);
  Storage.set('tubehub_watchlater', list);
  if (state.currentVideoId === videoId) {
    state.isWatchLater = false;
    updateWatchLaterButton();
  }
  renderWatchLater();
}

function renderWatchLater() {
  const list = getWatchLater();
  DOM.watchlaterList.innerHTML = '';
  if (list.length === 0) {
    DOM.watchlaterEmpty.classList.remove('hidden');
    return;
  }
  DOM.watchlaterEmpty.classList.add('hidden');
  list.forEach((item) => {
    const card = createVideoCard(item, 'watchlater');
    DOM.watchlaterList.appendChild(card);
  });
}

/* ===================== VIDEO CARD ===================== */

function createVideoCard(item, type) {
  const card = document.createElement('div');
  card.className = 'video-card';
  card.setAttribute('role', 'article');
  card.setAttribute('tabindex', '0');

  const thumbUrl = item.thumbnail || `https://img.youtube.com/vi/${item.videoId}/hqdefault.jpg`;

  card.innerHTML = `
    <div class="video-card-thumb">
      <img src="${thumbUrl}" alt="${escapeHtml(item.title)}" loading="lazy">
    </div>
    <div class="video-card-body">
      <div class="video-card-title">${escapeHtml(item.title)}</div>
      <div class="video-card-meta">
        ${item.channel ? escapeHtml(item.channel) : ''}
        ${item.watchedAt ? ` · ${formatDate(item.watchedAt)}` : ''}
        ${item.addedAt ? ` · Added ${formatDate(item.addedAt)}` : ''}
      </div>
    </div>
    <div class="video-card-actions">
      <button class="video-card-btn play-again-btn" data-videoid="${item.videoId}" aria-label="Play ${escapeHtml(item.title)}">
        <i class="fas fa-play"></i> Play
      </button>
      ${type === 'history' ? `
        <button class="video-card-btn danger remove-history-btn" data-videoid="${item.videoId}" aria-label="Remove from history">
          <i class="fas fa-trash"></i> Remove
        </button>
      ` : ''}
      ${type === 'favorites' ? `
        <button class="video-card-btn danger remove-fav-btn" data-videoid="${item.videoId}" aria-label="Remove from favorites">
          <i class="fas fa-trash"></i> Remove
        </button>
      ` : ''}
      ${type === 'watchlater' ? `
        <button class="video-card-btn danger remove-wl-btn" data-videoid="${item.videoId}" aria-label="Remove from watch later">
          <i class="fas fa-trash"></i> Remove
        </button>
      ` : ''}
    </div>
  `;

  // Play
  card.querySelector('.play-again-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playVideo(item.videoId);
  });

  // Remove handlers
  card.querySelector('.remove-history-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    removeFromHistory(item.videoId);
  });

  card.querySelector('.remove-fav-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    removeFavorite(item.videoId);
  });

  card.querySelector('.remove-wl-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    removeWatchLater(item.videoId);
  });

  // Click card to play
  card.addEventListener('click', () => playVideo(item.videoId));

  // Keyboard support
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      playVideo(item.videoId);
    }
  });

  return card;
}

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* ===================== PLAY VIDEO (navigate to player) ===================== */

function playVideo(videoId) {
  showPlayerSection(videoId);
}

/* ===================== SECTION MANAGEMENT ===================== */

function hideAllSections() {
  DOM.heroSection.classList.add('hidden');
  DOM.playerSection.classList.add('hidden');
  DOM.historySection.classList.add('hidden');
  DOM.favoritesSection.classList.add('hidden');
  DOM.watchlaterSection.classList.add('hidden');
  DOM.heroSection.setAttribute('aria-hidden', 'true');
  DOM.playerSection.setAttribute('aria-hidden', 'true');
  DOM.historySection.setAttribute('aria-hidden', 'true');
  DOM.favoritesSection.setAttribute('aria-hidden', 'true');
  DOM.watchlaterSection.setAttribute('aria-hidden', 'true');
}

function showSection(sectionId) {
  hideAllSections();
  const map = {
    home: DOM.heroSection,
    history: DOM.historySection,
    favorites: DOM.favoritesSection,
    watchlater: DOM.watchlaterSection,
  };
  const el = map[sectionId];
  if (!el) return;
  el.classList.remove('hidden');
  el.setAttribute('aria-hidden', 'false');

  // Refresh lists when navigating to them
  if (sectionId === 'history') renderHistory();
  if (sectionId === 'favorites') renderFavorites();
  if (sectionId === 'watchlater') renderWatchLater();

  // Update drawer active state
  DOM.drawerItems.forEach((item) => {
    item.classList.toggle('active', item.dataset.section === sectionId);
  });
}

function showPlayerSection(videoId) {
  hideAllSections();
  DOM.playerSection.classList.remove('hidden');
  DOM.playerSection.setAttribute('aria-hidden', 'false');
  initPlayer(videoId);

  // Scroll to top
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ===================== INIT PLAYER ===================== */

async function initPlayer(videoId) {
  if (!videoId) return;

  state.currentVideoId = videoId;
  state.isFavorite = isFavorite(videoId);
  state.isWatchLater = isWatchLater(videoId);
  updateFavoriteButton();
  updateWatchLaterButton();

  DOM.videoLink.textContent = getCurrentUrl(videoId);

  DOM.videoThumbnail.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  DOM.videoTitle.textContent = 'Loading...';
  DOM.channelName.innerHTML = '<i class="fas fa-user"></i> Loading...';
  DOM.publishedDate.innerHTML = '<i class="fas fa-calendar"></i> ';

  loadVideo(videoId);
}

/* ===================== THEME ===================== */

function initTheme() {
  const saved = Storage.get('tubehub_theme', 'dark');
  state.isDarkMode = saved === 'dark';
  applyTheme(state.isDarkMode);
}

function toggleTheme() {
  state.isDarkMode = !state.isDarkMode;
  applyTheme(state.isDarkMode);
  Storage.set('tubehub_theme', state.isDarkMode ? 'dark' : 'light');
}

function applyTheme(isDark) {
  const html = document.documentElement;
  html.setAttribute('data-theme', isDark ? 'dark' : 'light');
  const icon = DOM.themeIcon();
  if (icon) {
    icon.className = isDark ? 'fas fa-moon' : 'fas fa-sun';
  }
  // Update theme-color meta
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = isDark ? '#0F0F0F' : '#F5F5F5';
}

/* ===================== DRAWER ===================== */

function openDrawer() {
  DOM.drawer.classList.add('open');
  DOM.drawerOverlay.classList.add('open');
  DOM.drawer.setAttribute('aria-hidden', 'false');
  DOM.drawerOverlay.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeDrawer() {
  DOM.drawer.classList.remove('open');
  DOM.drawerOverlay.classList.remove('open');
  DOM.drawer.setAttribute('aria-hidden', 'true');
  DOM.drawerOverlay.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

/* ===================== SEARCH OVERLAY ===================== */

function openSearch() {
  DOM.searchOverlay.classList.remove('hidden');
  DOM.searchOverlay.setAttribute('aria-hidden', 'false');
  setTimeout(() => DOM.searchInput.focus(), 100);
}

function closeSearch() {
  DOM.searchOverlay.classList.add('hidden');
  DOM.searchOverlay.setAttribute('aria-hidden', 'true');
  DOM.searchInput.value = '';
}

/* ===================== URL INPUT HANDLING ===================== */

function getUrlFromInput() {
  return DOM.videoUrlInput.value.trim();
}

function getUrlFromSearch() {
  return DOM.searchInput.value.trim();
}

function processUrl(url) {
  if (!url) {
    showToast('Please enter a YouTube URL', 'error');
    return null;
  }
  const videoId = extractVideoId(url);
  if (!videoId) {
    showToast('Invalid YouTube URL. Please check and try again.', 'error');
    return null;
  }
  return videoId;
}

function handleWatch(urlSource) {
  const url = urlSource === 'search' ? getUrlFromSearch() : getUrlFromInput();
  const videoId = processUrl(url);
  if (!videoId) return;
  closeSearch();
  showPlayerSection(videoId);
}

function handleClear() {
  DOM.videoUrlInput.value = '';
  DOM.videoUrlInput.focus();
}

/* ===================== COPY & SHARE ===================== */

function copyLink() {
  if (!state.currentVideoId) return;
  const url = getCurrentUrl(state.currentVideoId);
  navigator.clipboard.writeText(url).then(() => {
    showToast('Link copied to clipboard!', 'success');
  }).catch(() => {
    showToast('Failed to copy link', 'error');
  });
}

function shareVideo() {
  if (!state.currentVideoId) return;
  const url = getCurrentUrl(state.currentVideoId);
  if (navigator.share) {
    navigator.share({
      title: state.currentVideoInfo?.title || 'YouTube Video',
      url,
    }).catch(() => {});
  } else {
    copyLink();
  }
}

/* ===================== KEYBOARD NAVIGATION ===================== */

function handleGlobalKeydown(e) {
  // Escape closes overlays
  if (e.key === 'Escape') {
    if (!DOM.searchOverlay.classList.contains('hidden')) {
      closeSearch();
    } else if (DOM.drawer.classList.contains('open')) {
      closeDrawer();
    }
  }

  // Enter on search overlay
  if (e.key === 'Enter' && !DOM.searchOverlay.classList.contains('hidden')) {
    handleWatch('search');
  }
}

/* ===================== INIT ===================== */

function init() {
  // Theme
  initTheme();

  // Navigation: Drawer
  DOM.menuBtn.addEventListener('click', openDrawer);
  DOM.closeDrawer.addEventListener('click', closeDrawer);
  DOM.drawerOverlay.addEventListener('click', closeDrawer);

  DOM.drawerItems.forEach((item) => {
    item.addEventListener('click', () => {
      const section = item.dataset.section;
      showSection(section);
      closeDrawer();
    });
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const section = item.dataset.section;
        showSection(section);
        closeDrawer();
      }
    });
  });

  // Theme toggle
  DOM.themeToggle.addEventListener('click', toggleTheme);

  // Hero: Watch & Clear
  DOM.watchBtn.addEventListener('click', () => handleWatch('main'));
  DOM.clearBtn.addEventListener('click', handleClear);

  // Enter key on main input
  DOM.videoUrlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleWatch('main');
  });

  // Search overlay: open / close
  DOM.searchTrigger.addEventListener('click', openSearch);
  DOM.searchCloseBtn.addEventListener('click', closeSearch);
  DOM.searchWatchBtn.addEventListener('click', () => handleWatch('search'));
  DOM.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleWatch('search');
  });

  // Click overlay background to close search
  DOM.searchOverlay.addEventListener('click', (e) => {
    if (e.target === DOM.searchOverlay) closeSearch();
  });

  // Video Info buttons
  DOM.copyLinkBtn.addEventListener('click', copyLink);
  DOM.shareBtn.addEventListener('click', shareVideo);
  DOM.favoriteBtn.addEventListener('click', () => {
    if (state.currentVideoId) {
      toggleFavorite(state.currentVideoId, state.currentVideoInfo);
    }
  });
  DOM.watchLaterBtn.addEventListener('click', () => {
    if (state.currentVideoId) {
      toggleWatchLater(state.currentVideoId, state.currentVideoInfo);
    }
  });

  // Back button
  DOM.backBtn.addEventListener('click', () => showSection('home'));

  // Clear history
  DOM.clearHistoryBtn.addEventListener('click', () => {
    if (getHistory().length === 0) {
      showToast('History is already empty', 'info');
      return;
    }
    clearHistory();
    showToast('History cleared', 'info');
  });

  // Global keyboard
  document.addEventListener('keydown', handleGlobalKeydown);

  // Ripple effects on buttons
  $$('.btn').forEach((btn) => {
    btn.addEventListener('click', createRipple);
  });

  // Initial state: show history/favorites as pre-rendered
  renderHistory();
  renderFavorites();
  renderWatchLater();

  // If YouTube API is already loaded (e.g., via cache), handle it
  if (typeof YT !== 'undefined' && YT.Player) {
    youtubeAPILoaded = true;
  }

  console.log('TubeHub initialized successfully.');
}

// Boot
document.addEventListener('DOMContentLoaded', init);
