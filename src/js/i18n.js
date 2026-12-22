/* Chuỗi giao diện cổng game: tiếng Việt / English */
(function (root) {
  'use strict';
  var D = {
    vi: {
      search: 'Tìm game', searchPh: 'Tìm game, thể loại…', theme: 'Đổi chủ đề sáng/tối', settings: 'Cài đặt',
      achievements: 'Thành tích', stats: 'Thống kê', about: 'Giới thiệu', licenses: 'Giấy phép', privacy: 'Quyền riêng tư',
      footNote: 'Không quảng cáo · Không theo dõi · Dữ liệu chỉ nằm trên máy bạn',
      heroTitle: 'Chào mừng đến GameGame!', heroSub: 'Game nhỏ tự làm, không cài đặt, không quảng cáo. Chơi được cả khi mất mạng.',
      random: 'Chơi gì đây?', continue: 'Chơi tiếp', favorites: 'Yêu thích', featured: 'Nổi bật', byCat: 'Theo thể loại', all: 'Tất cả game',
      allCats: 'Tất cả', filters: 'Bộ lọc', duration: 'Thời lượng', control: 'Điều khiển', players: 'Số người', sort: 'Sắp xếp',
      any: 'Bất kỳ', touch: 'Chạm', keyboard: 'Bàn phím', p1: '1 người', p2: '2 người',
      sortNew: 'Mới thêm', sortPlayed: 'Chơi nhiều nhất', sortAZ: 'Tên A–Z', noResult: 'Không tìm thấy game nào. Thử từ khác nhé!',
      best: 'Kỷ lục', minutes: 'phút', play: 'Chơi', new: 'Mới',
      pause: 'Tạm dừng', resume: 'Tiếp tục', restart: 'Chơi lại', sound: 'Âm thanh', fullscreen: 'Toàn màn hình', help: 'Hướng dẫn', exit: 'Thoát',
      howTo: 'Cách chơi', controls: 'Điều khiển', topScores: 'Bảng điểm trên máy này', fav: 'Yêu thích', unfav: 'Bỏ yêu thích', similar: 'Game tương tự',
      noScores: 'Chưa có điểm. Chơi một ván nhé!', rotate: 'Xoay ngang điện thoại để chơi thoải mái hơn', premium: 'Siêu phẩm', premiumSub: 'Game chiều sâu, chơi hàng tháng không chán', premTag: 'SIÊU PHẨM', playFs: 'Chơi toàn màn hình', playWin: 'Chơi trong trang', backHome: 'Về trang chủ', exitFs: 'Thu nhỏ',
      offlineTitle: 'Chơi offline', offlineBtn: 'Tải tất cả để chơi offline', offlineDone: 'Đã tải xong – mọi game chơi được khi mất mạng!',
      offlineWorking: 'Đang tải…', offlineNA: 'Trình duyệt này không hỗ trợ chơi offline.',
      updateReady: 'Có game mới – tải lại', reload: 'Tải lại',
      install: 'Cài lên màn hình chính',
      setTheme: 'Chủ đề', themeSystem: 'Theo hệ thống', themeLight: 'Sáng', themeDark: 'Tối',
      setMusic: 'Âm lượng nhạc', setSfx: 'Âm lượng hiệu ứng', setVibrate: 'Rung trên điện thoại', setRM: 'Giảm chuyển động', setCB: 'Chế độ cho người mù màu',
      setLang: 'Ngôn ngữ', setName: 'Tên người chơi (hiện trên bảng điểm)', backup: 'Sao lưu dữ liệu', exportBtn: 'Xuất file sao lưu', importBtn: 'Nhập file sao lưu',
      importOk: 'Đã nhập dữ liệu!', importBad: 'File không hợp lệ.', resetBtn: 'Xóa toàn bộ dữ liệu', resetConfirm: 'Bấm lần nữa để xóa hẳn',
      resetDone: 'Đã xóa dữ liệu.', storageOff: 'Trình duyệt đang chặn lưu trữ (có thể do chế độ ẩn danh). Bạn vẫn chơi được, nhưng điểm sẽ không được lưu.',
      unlocked: 'đã mở', totalPlays: 'Lượt chơi', totalTime: 'Thời gian chơi', streak: 'Chuỗi ngày', bestStreak: 'Chuỗi dài nhất', daysPlayed: 'Số ngày đã chơi',
      perGame: 'Theo từng game', hours: 'giờ', mins: 'phút', days: 'ngày', back: 'Trang chủ', notFound: 'Không tìm thấy trang này.',
      loadErr: 'Không tải được game. Kiểm tra mạng rồi thử lại nhé.', tryAgain: 'Thử lại', daily: 'Thử thách hằng ngày',
      catAll: 'Tất cả', inProgress: 'Đang chơi dở', level: 'Cấp', achShort: 'thành tích', dayStreak: 'ngày liên tiếp',
      onbT: 'Chào mừng đến GameGame', onbS: 'Hơn 200 game nhỏ tự làm – mở là chơi, không quảng cáo.', onbF1: 'Không cài đặt', onbF2: 'Chơi cả khi mất mạng', onbF3: 'Tiến độ lưu trên máy bạn',
      onbQ: 'Bạn thích thể loại nào? Chọn vài cái để có gợi ý hợp gu.', onbGo: 'Bắt đầu', onbSkip: 'Để sau', forYou: 'Dành cho bạn', forYouSub: 'Chọn theo thể loại bạn thích',
      gotd: 'Game của ngày', todayChallenges: 'Thử thách hôm nay', dailyDone: 'Đã xong', dailyPlay: 'Chơi ngay',
      share: 'Chia sẻ', linkCopied: 'Đã chép đường dẫn!', xpHint: 'Còn {n} XP nữa để lên cấp. Nhận XP khi mở thành tích, chơi game và quay lại mỗi ngày.',
      skip: 'Bỏ qua tới nội dung', navHome: 'Trang chủ', navExplore: 'Khám phá', navAch: 'Thành tích', navProf: 'Hồ sơ', navLib: 'Thư viện', playNow: 'Chơi ngay', playing: 'Chơi tiếp',
      seeAll: 'Xem tất cả', showMore: 'Xem thêm {n} game', newest: 'Mới cập nhật', newestSub: 'Game vừa ra mắt và vừa được nâng cấp', allGames: 'Tất cả game',
      results: '{n} kết quả cho “{q}”', clearSearch: 'Xóa tìm kiếm', prev: 'Trước', next: 'Tiếp', slideOf: '{i} trên {n}',
      exploreSub: 'Lọc theo thể loại, thời lượng và cách điều khiển', gamesN: '{n} game', yourLevel: 'Cấp của bạn', xpLeft: 'còn {n} XP',
      dailySub: 'Mỗi thử thách hoàn thành được cộng XP', quick: 'Chơi nhanh', quickSub: 'Không biết chơi gì? Để GameGame chọn giúp',
      notFoundTitle: 'Lạc đường rồi!', notFoundSub: 'Trang này không tồn tại hoặc đã đổi địa chỉ. Quay về trang chủ, hoặc thử bắt đom đóm một lúc.', playMini: 'Chơi mini game',
      aboutGame: 'Giới thiệu', menu: 'Menu', ofAch: 'thành tích', gameLoading: 'Đang tải game…', p12: '1–2 người', inPage: 'Trong trang',
      fsHint: 'Nhấn Esc hoặc nút thu nhỏ để thoát toàn màn hình', medals: 'Huy hiệu', lvShort: 'Cấp', perGameAch: 'Theo từng game', notStarted: 'Chưa chơi',
      spRecent: 'Tìm gần đây', spPlayed: 'Vừa chơi', spCats: 'Thể loại', spAll: 'Xem tất cả {n} kết quả', spNone: 'Không có game khớp “{q}”', spTry: 'Có thể bạn muốn', spHint: 'chọn', spOpen: 'mở', spClose: 'đóng', spTag: 'từ khóa',
      agoNow: 'vừa xong', agoM: '{n} phút trước', agoH: '{n} giờ trước', agoD: '{n} ngày trước', resumeT: 'Chơi tiếp', resumeSave: 'Ván đang dở', dismiss: 'Ẩn',
      quickT: 'Ván nhanh dưới 3 phút', qkSub: 'Vừa đủ cho giờ giải lao', duoT: 'Chơi cùng bạn bè', duoSub: 'Hai người trên cùng một máy', favEmpty: 'Bấm trái tim ở trang game để lưu game bạn thích vào đây.', cxSub: 'Chọn thể loại để xem nhanh', // [w15-home]
      browseCats: 'Duyệt theo thể loại', becausePlayed: 'Vì bạn đã chơi {g}', becauseSub: 'Cùng thể loại, có thể bạn sẽ thích', recentSub: 'Mở lại đúng chỗ bạn dừng',
      instT: 'Cài GameGame như ứng dụng', instS: 'Mở nhanh từ màn hình chính, toàn màn hình, chơi cả khi mất mạng.', instBtn: 'Cài đặt', later: 'Để sau', instIos: 'Bấm {s} Chia sẻ rồi chọn “Thêm vào MH chính”.', instDone: 'Đã cài GameGame. Chúc bạn chơi vui!',
      tags: 'Từ khóa', clearAll: 'Xóa bộ lọc', sortPop: 'Phổ biến', sortShort: 'Ngắn nhất', sortRecent: 'Chơi gần đây', loadingMore: 'Đang tải thêm…',
      details: 'Chi tiết', more: 'Thêm', close: 'Đóng', playsN: 'lượt chơi', timePlayed: 'đã chơi', yourRecords: 'Thành tích của bạn', about2: 'Giới thiệu', playHere: 'Chơi ngay',
      achOf: '{a}/{b} thành tích', unlockedOn: 'Mở khóa {d}', lockedAch: 'Chưa mở khóa', lastPlayed: 'Lần chơi gần nhất', never: 'Chưa chơi', cmdK: 'Tìm nhanh',
      gameReady: 'Sẵn sàng', moreInfo: 'Thông tin game', favAdded: 'Đã thêm vào Yêu thích', favRemoved: 'Đã bỏ khỏi Yêu thích'
    },
    en: {
      search: 'Search games', searchPh: 'Search games, genres…', theme: 'Toggle light/dark', settings: 'Settings',
      achievements: 'Achievements', stats: 'Stats', about: 'About', licenses: 'Licenses', privacy: 'Privacy',
      footNote: 'No ads · No tracking · Your data stays on your device',
      heroTitle: 'Welcome to GameGame!', heroSub: 'Small home-made games. No install, no ads. Works offline too.',
      random: 'Surprise me', continue: 'Continue', favorites: 'Favorites', featured: 'Featured', byCat: 'By category', all: 'All games',
      allCats: 'All', filters: 'Filters', duration: 'Length', control: 'Controls', players: 'Players', sort: 'Sort',
      any: 'Any', touch: 'Touch', keyboard: 'Keyboard', p1: '1 player', p2: '2 players',
      sortNew: 'Newest', sortPlayed: 'Most played', sortAZ: 'Name A–Z', noResult: 'No games found. Try another word!',
      best: 'Best', minutes: 'min', play: 'Play', new: 'New',
      pause: 'Pause', resume: 'Resume', restart: 'Restart', sound: 'Sound', fullscreen: 'Fullscreen', help: 'Help', exit: 'Exit',
      howTo: 'How to play', controls: 'Controls', topScores: 'Scores on this device', fav: 'Favorite', unfav: 'Unfavorite', similar: 'Similar games',
      noScores: 'No scores yet. Play a round!', rotate: 'Rotate your phone to landscape for a better view', premium: 'Premium', premiumSub: 'Deep games to play for the long run', premTag: 'PREMIUM', playFs: 'Play fullscreen', playWin: 'Play in page', backHome: 'Back to home', exitFs: 'Exit fullscreen',
      offlineTitle: 'Play offline', offlineBtn: 'Download all for offline', offlineDone: 'Done – every game now works offline!',
      offlineWorking: 'Downloading…', offlineNA: 'This browser does not support offline play.',
      updateReady: 'New games available – reload', reload: 'Reload',
      install: 'Install to home screen',
      setTheme: 'Theme', themeSystem: 'System', themeLight: 'Light', themeDark: 'Dark',
      setMusic: 'Music volume', setSfx: 'Effects volume', setVibrate: 'Vibration on phones', setRM: 'Reduce motion', setCB: 'Color-blind friendly mode',
      setLang: 'Language', setName: 'Player name (shown on scoreboards)', backup: 'Backup', exportBtn: 'Export backup file', importBtn: 'Import backup file',
      importOk: 'Data imported!', importBad: 'Invalid file.', resetBtn: 'Erase all data', resetConfirm: 'Click again to erase',
      resetDone: 'Data erased.', storageOff: 'Your browser blocks storage (maybe private mode). You can still play, but scores will not be saved.',
      unlocked: 'unlocked', totalPlays: 'Plays', totalTime: 'Time played', streak: 'Day streak', bestStreak: 'Best streak', daysPlayed: 'Days played',
      perGame: 'Per game', hours: 'h', mins: 'min', days: 'days', back: 'Home', notFound: 'Page not found.',
      loadErr: 'Could not load the game. Check your connection and try again.', tryAgain: 'Try again', daily: 'Daily challenge',
      catAll: 'All', inProgress: 'In progress', level: 'Level', achShort: 'achievements', dayStreak: 'day streak',
      onbT: 'Welcome to GameGame', onbS: '200+ handmade mini games – tap and play, no ads.', onbF1: 'Nothing to install', onbF2: 'Plays offline', onbF3: 'Progress stays on your device',
      onbQ: 'What do you like? Pick a few genres for better picks.', onbGo: 'Get started', onbSkip: 'Later', forYou: 'For you', forYouSub: 'Picked from genres you like',
      gotd: 'Game of the day', todayChallenges: "Today's challenges", dailyDone: 'Done', dailyPlay: 'Play now',
      share: 'Share', linkCopied: 'Link copied!', xpHint: '{n} XP to the next level. Earn XP from achievements, plays and daily visits.',
      skip: 'Skip to content', navHome: 'Home', navExplore: 'Explore', navAch: 'Awards', navProf: 'Profile', navLib: 'Library', playNow: 'Play now', playing: 'Continue',
      seeAll: 'See all', showMore: 'Show {n} more', newest: 'Just updated', newestSub: 'Fresh releases and big updates', allGames: 'All games',
      results: '{n} results for “{q}”', clearSearch: 'Clear search', prev: 'Previous', next: 'Next', slideOf: '{i} of {n}',
      exploreSub: 'Filter by category, length and controls', gamesN: '{n} games', yourLevel: 'Your level', xpLeft: '{n} XP to go',
      dailySub: 'Every finished challenge earns XP', quick: 'Quick play', quickSub: 'Not sure what to play? Let GameGame pick',
      notFoundTitle: 'Lost your way!', notFoundSub: 'This page does not exist or has moved. Head home, or catch some fireflies for a bit.', playMini: 'Play the mini game',
      aboutGame: 'About', menu: 'Menu', ofAch: 'achievements', gameLoading: 'Loading game…', p12: '1–2 players', inPage: 'In page',
      fsHint: 'Press Esc or the shrink button to leave fullscreen', medals: 'Badges', lvShort: 'Lv', perGameAch: 'Per game', notStarted: 'Not played',
      spRecent: 'Recent searches', spPlayed: 'Recently played', spCats: 'Categories', spAll: 'See all {n} results', spNone: 'No games match “{q}”', spTry: 'You might like', spHint: 'select', spOpen: 'open', spClose: 'close', spTag: 'tag',
      agoNow: 'just now', agoM: '{n} min ago', agoH: '{n} h ago', agoD: '{n} days ago', resumeT: 'Jump back in', resumeSave: 'Game in progress', dismiss: 'Hide',
      quickT: 'Quick games under 3 min', qkSub: 'Just right for a short break', duoT: 'Play with a friend', duoSub: 'Two players, one device', favEmpty: 'Tap the heart on a game page to keep your favourites here.', cxSub: 'Pick a genre for a quick look', // [w15-home]
      browseCats: 'Browse by category', becausePlayed: 'Because you played {g}', becauseSub: 'Same genre, you might like these', recentSub: 'Pick up right where you left off',
      instT: 'Install GameGame as an app', instS: 'Launch from your home screen, play fullscreen and offline.', instBtn: 'Install', later: 'Not now', instIos: 'Tap {s} Share, then “Add to Home Screen”.', instDone: 'GameGame installed. Have fun!',
      tags: 'Tags', clearAll: 'Clear filters', sortPop: 'Popular', sortShort: 'Shortest', sortRecent: 'Recently played', loadingMore: 'Loading more…',
      details: 'Details', more: 'More', close: 'Close', playsN: 'plays', timePlayed: 'played', yourRecords: 'Your progress', about2: 'About', playHere: 'Play now',
      achOf: '{a}/{b} achievements', unlockedOn: 'Unlocked {d}', lockedAch: 'Locked', lastPlayed: 'Last played', never: 'Never', cmdK: 'Quick search',
      gameReady: 'Ready', moreInfo: 'Game info', favAdded: 'Added to Favourites', favRemoved: 'Removed from Favourites'
    }
  };
  var CATS = {
    action: { vi: 'Hành động', en: 'Action', sv: 'Hành động', se: 'Action', ic: 'bolt', hue: '#ff6b5e' },
    puzzle: { vi: 'Giải đố', en: 'Puzzle', sv: 'Giải đố', se: 'Puzzle', ic: 'puzzle', hue: '#5cb8ff' },
    board: { vi: 'Bài và cờ', en: 'Cards & board', sv: 'Bài & cờ', se: 'Board', ic: 'knight', hue: '#45d6a4' },
    memory: { vi: 'Trí nhớ và phản xạ', en: 'Memory & reflex', sv: 'Phản xạ', se: 'Reflex', ic: 'target', hue: '#ff7fbf' },
    quiz: { vi: 'Đố vui kiến thức', en: 'Trivia', sv: 'Đố vui', se: 'Trivia', ic: 'bulb', hue: '#ffc95c' },
    relax: { vi: 'Thư giãn', en: 'Relaxing', sv: 'Thư giãn', se: 'Relax', ic: 'leaf', hue: '#8fd65c' },
    duo: { vi: 'Hai người cùng máy', en: 'Two players', sv: '2 người', se: '2 players', ic: 'users', hue: '#a98bff' }
  };
  /* [w15-design] chuỗi khung trang: đầu trang, menu, chân trang */
  [['vi', { footTag: 'Hơn 200 game nhỏ tự làm: mở là chơi, không cài đặt, không đăng ký. Chơi trên điện thoại, máy tính, cả khi mất mạng.', ftF1: 'Mở là chơi', ftF2: 'Chơi offline', ftF3: 'Không quảng cáo',
    ftPlay: 'Chơi', ftYou: 'Của bạn', ftInfo: 'Thông tin', mnDark: 'Tối', mnLight: 'Sáng', mnTheme: 'Giao diện', mnLang: 'Ngôn ngữ', mnToNext: 'Còn {n} XP để lên cấp {l}', mnNote: 'Tiến trình được lưu ngay trên máy này' }],
  ['en', { footTag: '200+ small home-made games: open and play, no install, no sign-up. Play on phone or computer, even offline.', ftF1: 'Instant play', ftF2: 'Works offline', ftF3: 'No ads',
    ftPlay: 'Play', ftYou: 'You', ftInfo: 'Info', mnDark: 'Dark', mnLight: 'Light', mnTheme: 'Theme', mnLang: 'Language', mnToNext: '{n} XP to level {l}', mnNote: 'Progress is saved on this device' }]].forEach(function (x) { for (var k in x[1]) D[x[0]][k] = x[1][k]; });
  /* [w19] trang chủ: ô thể loại, kệ xếp hạng */
  [['vi', { genresT: 'Thể loại', genresSub: 'Chọn đúng gu, vào chơi ngay', featSub: 'Top 10 do GameGame tuyển chọn' }],
  ['en', { genresT: 'Genres', genresSub: 'Pick your style and jump in', featSub: 'Top 10 picked by GameGame' }]].forEach(function (x) { for (var k in x[1]) D[x[0]][k] = x[1][k]; });
  function lang() { try { return root.HubCore.settings().lang === 'en' ? 'en' : 'vi'; } catch (e) { return 'vi'; } }
  function t(k, v) { var l = lang(), s = (D[l] && D[l][k]) || D.vi[k] || k; if (v) for (var x in v) s = s.split('{' + x + '}').join(v[x]); return s; }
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
