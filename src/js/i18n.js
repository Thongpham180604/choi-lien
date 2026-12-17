/* Chuỗi giao diện cổng game: tiếng Việt / English */
(function (root) {
  'use strict';
  var D = {
    vi: {
      search: 'Tìm game', searchPh: 'Tìm game… (gõ không dấu cũng được)', theme: 'Đổi chủ đề sáng/tối', settings: 'Cài đặt',
      achievements: 'Thành tích', stats: 'Thống kê', about: 'Giới thiệu', licenses: 'Giấy phép', privacy: 'Quyền riêng tư',
      footNote: 'Không quảng cáo · Không theo dõi · Dữ liệu chỉ nằm trên máy bạn',
      heroTitle: 'Chào mừng đến GameGame!', heroSub: 'Game nhỏ tự làm, không cài đặt, không quảng cáo. Chơi được cả khi mất mạng.',
      random: '🎲 Chơi gì đây?', continue: 'Chơi tiếp', favorites: 'Yêu thích', featured: 'Nổi bật', byCat: 'Theo thể loại', all: 'Tất cả game',
      allCats: 'Tất cả', filters: 'Bộ lọc', duration: 'Thời lượng', control: 'Điều khiển', players: 'Số người', sort: 'Sắp xếp',
      any: 'Bất kỳ', touch: 'Chạm', keyboard: 'Bàn phím', p1: '1 người', p2: '2 người',
      sortNew: 'Mới thêm', sortPlayed: 'Chơi nhiều nhất', sortAZ: 'Tên A–Z', noResult: 'Không tìm thấy game nào. Thử từ khác nhé!',
      best: 'Kỷ lục', minutes: 'phút', play: 'Chơi', new: 'Mới',
      pause: 'Tạm dừng', resume: 'Tiếp tục', restart: 'Chơi lại', sound: 'Âm thanh', fullscreen: 'Toàn màn hình', help: 'Hướng dẫn', exit: 'Thoát',
      howTo: 'Cách chơi', controls: 'Điều khiển', topScores: 'Bảng điểm trên máy này', fav: 'Yêu thích', unfav: 'Bỏ yêu thích', similar: 'Game tương tự',
      noScores: 'Chưa có điểm. Chơi một ván nhé!', rotate: 'Xoay ngang điện thoại để chơi thoải mái hơn', premium: 'Siêu phẩm', premiumSub: 'Game chiều sâu, chơi lâu dài', premTag: 'SIÊU PHẨM', playFs: 'Chơi toàn màn hình', playWin: 'Chơi trong trang', backHome: 'Về trang chủ', exitFs: 'Thu nhỏ',
      offlineTitle: 'Chơi offline', offlineBtn: 'Tải tất cả game để chơi offline', offlineDone: 'Đã tải xong – mọi game chơi được khi mất mạng!',
      offlineWorking: 'Đang tải…', offlineNA: 'Trình duyệt này không hỗ trợ chơi offline.',
      updateReady: 'Có game mới – tải lại', reload: 'Tải lại',
      install: 'Cài lên màn hình chính',
      setTheme: 'Chủ đề', themeSystem: 'Theo hệ thống', themeLight: 'Sáng', themeDark: 'Tối',
      setMusic: 'Âm lượng nhạc', setSfx: 'Âm lượng hiệu ứng', setVibrate: 'Rung trên điện thoại', setRM: 'Giảm chuyển động', setCB: 'Chế độ cho người mù màu',
      setLang: 'Ngôn ngữ', setName: 'Tên người chơi (hiện trên bảng điểm)', backup: 'Sao lưu dữ liệu', exportBtn: 'Xuất file sao lưu', importBtn: 'Nhập file sao lưu',
      importOk: 'Đã nhập dữ liệu!', importBad: 'File không hợp lệ.', resetBtn: 'Xóa toàn bộ dữ liệu', resetConfirm: 'Bấm lần nữa để xóa hẳn',
      resetDone: 'Đã xóa dữ liệu.', storageOff: 'Trình duyệt đang chặn lưu trữ (có thể do chế độ ẩn danh). Bạn vẫn chơi được, nhưng điểm sẽ không được lưu.',
      unlocked: 'đã mở', totalPlays: 'Lượt chơi', totalTime: 'Thời gian chơi', streak: 'Chuỗi ngày', bestStreak: 'Chuỗi dài nhất', daysPlayed: 'Số ngày đã chơi',
      perGame: 'Theo từng game', hours: 'giờ', mins: 'phút', days: 'ngày', back: '← Trang chủ', notFound: 'Không tìm thấy trang này.',
      loadErr: 'Không tải được game. Kiểm tra mạng rồi thử lại nhé.', tryAgain: 'Thử lại', daily: 'Thử thách hằng ngày',
      catAll: 'Tất cả', inProgress: 'Đang chơi dở', level: 'Cấp', achShort: 'thành tích', dayStreak: 'ngày liên tiếp',
      gotd: 'Game của ngày', todayChallenges: 'Thử thách hôm nay', dailyDone: 'Đã xong', dailyPlay: 'Chơi ngay',
      share: 'Chia sẻ', linkCopied: 'Đã chép đường dẫn!', xpHint: 'Còn {n} XP nữa để lên cấp. Nhận XP khi mở thành tích, chơi game và quay lại mỗi ngày.'
    },
    en: {
      search: 'Search games', searchPh: 'Search games…', theme: 'Toggle light/dark', settings: 'Settings',
      achievements: 'Achievements', stats: 'Stats', about: 'About', licenses: 'Licenses', privacy: 'Privacy',
      footNote: 'No ads · No tracking · Your data stays on your device',
      heroTitle: 'Welcome to GameGame!', heroSub: 'Small home-made games. No install, no ads. Works offline too.',
      random: '🎲 Surprise me', continue: 'Continue', favorites: 'Favorites', featured: 'Featured', byCat: 'By category', all: 'All games',
      allCats: 'All', filters: 'Filters', duration: 'Length', control: 'Controls', players: 'Players', sort: 'Sort',
      any: 'Any', touch: 'Touch', keyboard: 'Keyboard', p1: '1 player', p2: '2 players',
      sortNew: 'Newest', sortPlayed: 'Most played', sortAZ: 'Name A–Z', noResult: 'No games found. Try another word!',
      best: 'Best', minutes: 'min', play: 'Play', new: 'New',
      pause: 'Pause', resume: 'Resume', restart: 'Restart', sound: 'Sound', fullscreen: 'Fullscreen', help: 'Help', exit: 'Exit',
      howTo: 'How to play', controls: 'Controls', topScores: 'Scores on this device', fav: 'Favorite', unfav: 'Unfavorite', similar: 'Similar games',
      noScores: 'No scores yet. Play a round!', rotate: 'Rotate your phone to landscape for a better view', premium: 'Premium', premiumSub: 'Deep games to play for the long run', premTag: 'PREMIUM', playFs: 'Play fullscreen', playWin: 'Play in page', backHome: 'Back to home', exitFs: 'Exit fullscreen',
      offlineTitle: 'Play offline', offlineBtn: 'Download all games for offline play', offlineDone: 'Done – every game now works offline!',
      offlineWorking: 'Downloading…', offlineNA: 'This browser does not support offline play.',
      updateReady: 'New games available – reload', reload: 'Reload',
      install: 'Install to home screen',
      setTheme: 'Theme', themeSystem: 'System', themeLight: 'Light', themeDark: 'Dark',
      setMusic: 'Music volume', setSfx: 'Effects volume', setVibrate: 'Vibration on phones', setRM: 'Reduce motion', setCB: 'Color-blind friendly mode',
      setLang: 'Language', setName: 'Player name (shown on scoreboards)', backup: 'Backup', exportBtn: 'Export backup file', importBtn: 'Import backup file',
      importOk: 'Data imported!', importBad: 'Invalid file.', resetBtn: 'Erase all data', resetConfirm: 'Click again to erase',
      resetDone: 'Data erased.', storageOff: 'Your browser blocks storage (maybe private mode). You can still play, but scores will not be saved.',
      unlocked: 'unlocked', totalPlays: 'Plays', totalTime: 'Time played', streak: 'Day streak', bestStreak: 'Best streak', daysPlayed: 'Days played',
      perGame: 'Per game', hours: 'h', mins: 'min', days: 'days', back: '← Home', notFound: 'Page not found.',
      loadErr: 'Could not load the game. Check your connection and try again.', tryAgain: 'Try again', daily: 'Daily challenge',
      catAll: 'All', inProgress: 'In progress', level: 'Level', achShort: 'achievements', dayStreak: 'day streak',
      gotd: 'Game of the day', todayChallenges: "Today's challenges", dailyDone: 'Done', dailyPlay: 'Play now',
      share: 'Share', linkCopied: 'Link copied!', xpHint: '{n} XP to the next level. Earn XP from achievements, plays and daily visits.'
    }
  };
  var CATS = {
    puzzle: { vi: 'Giải đố', en: 'Puzzle', icon: '🧩' },
    action: { vi: 'Hành động', en: 'Action', icon: '⚡' },
    board: { vi: 'Bài và cờ', en: 'Cards & board', icon: '♟️' },
    memory: { vi: 'Trí nhớ và phản xạ', en: 'Memory & reflex', icon: '🧠' },
    quiz: { vi: 'Đố vui kiến thức', en: 'Trivia', icon: '💡' },
    relax: { vi: 'Thư giãn', en: 'Relaxing', icon: '🌿' },
    duo: { vi: 'Hai người cùng máy', en: 'Two players', icon: '👥' }
  };
  function lang() { try { return root.HubCore.settings().lang === 'en' ? 'en' : 'vi'; } catch (e) { return 'vi'; } }
  function t(k) { var l = lang(); return (D[l] && D[l][k]) || D.vi[k] || k; }
  function pick(obj, key) {
    // Lấy trường theo ngôn ngữ: name / name_en
    if (lang() === 'en' && obj[key + '_en']) return obj[key + '_en'];
    return obj[key];
  }
  function apply(scope) {
    scope = scope || root.document;
    scope.querySelectorAll('[data-i18n]').forEach(function (e) { e.textContent = t(e.getAttribute('data-i18n')); });
    scope.querySelectorAll('[data-i18n-ph]').forEach(function (e) { e.setAttribute('placeholder', t(e.getAttribute('data-i18n-ph'))); });
    scope.querySelectorAll('[data-i18n-aria]').forEach(function (e) { e.setAttribute('aria-label', t(e.getAttribute('data-i18n-aria'))); });
  }
  root.I18N = { t: t, pick: pick, apply: apply, lang: lang, CATS: CATS };
})(window);
