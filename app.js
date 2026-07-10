const LEGACY_USER_STORAGE_KEY = "tonegrid-real-user-v2";
const CATALOG_CACHE_KEY = "tonegrid-rss-catalog-v2";
const CATALOG_SEEN_KEY = "tonegrid-rss-seen-v2";
const CATALOG_CACHE_TTL = 6 * 60 * 60 * 1000;
const CATALOG_BATCH_SIZE = 30;
const APPLE_FEED_LIMIT = 50;
const MUSICBRAINZ_REQUEST_INTERVAL = 1100;
const APPLE_PREVIEW_COUNTRIES = [
  "KR",
  "US",
  "GB",
  "JP",
  "CA",
  "AU"
];
const APPLE_PREVIEW_MIN_ALBUM_SCORE = 90;
const APPLE_TRACK_PREVIEW_MIN_SCORE = 175;
const APPLE_TRACK_SEARCH_CONCURRENCY = 3;

const APPLE_FEED_COUNTRIES = [
  "kr",
  "us",
  "gb",
  "jp",
  "ca",
  "au",
  "de",
  "fr",
  "br",
  "mx",
  "es",
  "it"
];

const INITIAL_FEED_COUNTRIES = [
  "kr",
  "us",
  "jp",
  "gb"
];

const defaultUserData = {
  albumRatings: {},
  trackRatings: {},
  reviews: {},
  watchlist: {}
};

let userData = loadUserData();
let catalogAlbums = [];
let visibleAlbums = [];
let selectedGenre = "전체";
let currentLibraryTab = "ratedAlbums";
let currentAlbum = null;
let currentTracks = [];
let searchTimer = null;
let activeAudio = new Audio();
let playingTrackId = null;
let artistSearchResults = [];
let songSearchResults = [];
let currentArtist = null;
let artistDiscography = [];
let selectedArtistReleaseType = "전체";
let albumDialogBackArtist = null;
let searchSequence = 0;
let supabaseClient = null;
let currentSession = null;
let currentUser = null;
let currentProfile = null;
let backendConfigured = false;
let authMode = "login";
let communityReviews = [];
let authChangeSequence = 0;
let checkedNickname = "";
let nicknameAvailable = false;

let musicBrainzQueue = Promise.resolve();
let lastMusicBrainzRequestAt = 0;
const applePreviewAlbumCache = new Map();
const applePreviewTrackSearchCache = new Map();

const homeLogo = document.querySelector("#homeLogo");
const albumGrid = document.querySelector("#albumGrid");
const artistResults = document.querySelector("#artistResults");
const genreFilters = document.querySelector("#genreFilters");
const globalSearch = document.querySelector("#globalSearch");
const searchEmpty = document.querySelector("#searchEmpty");
const catalogLoading = document.querySelector("#catalogLoading");
const catalogStatus = document.querySelector("#catalogStatus");
const catalogTitle = document.querySelector("#catalogTitle");
const albumDialog = document.querySelector("#albumDialog");
const dialogContent = document.querySelector("#dialogContent");
const dialogClose = document.querySelector("#dialogClose");
const toast = document.querySelector("#toast");
const reloadCatalogButton =
  document.querySelector("#reloadCatalog");
const authButton = document.querySelector("#authButton");
const profileShortcut = document.querySelector("#profileShortcut");
const setupNotice = document.querySelector("#setupNotice");
const authDialog = document.querySelector("#authDialog");
const authDialogClose = document.querySelector("#authDialogClose");
const authForm = document.querySelector("#authForm");
const authTitle = document.querySelector("#authTitle");
const authMessage = document.querySelector("#authMessage");
const authSubmit = document.querySelector("#authSubmit");
const authEmail = document.querySelector("#authEmail");
const authPassword = document.querySelector("#authPassword");
const authDisplayName = document.querySelector("#authDisplayName");
const signupNameField = document.querySelector("#signupNameField");
const nicknameCheckButton = document.querySelector("#nicknameCheckButton");
const nicknameCheckMessage = document.querySelector("#nicknameCheckMessage");
const communityReviewList = document.querySelector("#communityReviewList");
const refreshCommunityButton = document.querySelector("#refreshCommunity");
const SEARCH_ALIASES = {
  "핑크 플로이드": "Pink Floyd",
  "핑크플로이드": "Pink Floyd",

  "라디오헤드": "Radiohead",
  "비틀즈": "The Beatles",
  "더 비틀즈": "The Beatles",
  "롤링 스톤스": "The Rolling Stones",
  "레드 제플린": "Led Zeppelin",
  "너바나": "Nirvana",
  "메탈리카": "Metallica",
  "오아시스": "Oasis",
  "콜드플레이": "Coldplay",
  "아틱 몽키즈": "Arctic Monkeys",
  "아크틱 몽키즈": "Arctic Monkeys",

  "테일러 스위프트": "Taylor Swift",
  "빌리 아일리시": "Billie Eilish",
  "라나 델 레이": "Lana Del Rey",
  "두아 리파": "Dua Lipa",
  "비욘세": "Beyonce",
  "아델": "Adele",
  "위켄드": "The Weeknd",
  "더 위켄드": "The Weeknd",

  "켄드릭 라마": "Kendrick Lamar",
  "프랭크 오션": "Frank Ocean",
  "타일러 더 크리에이터": "Tyler, The Creator",
  "칸예 웨스트": "Kanye West",
  "제이 지": "Jay-Z",
  "에미넴": "Eminem",
  "드레이크": "Drake",

  "다프트 펑크": "Daft Punk",
  "에이펙스 트윈": "Aphex Twin",
  "비요크": "Björk",
  "포티스헤드": "Portishead",
  "매시브 어택": "Massive Attack",

  "마일스 데이비스": "Miles Davis",
  "존 콜트레인": "John Coltrane",
  "쳇 베이커": "Chet Baker",
  "빌 에반스": "Bill Evans",

  "우타다 히카루": "Hikaru Utada",
  "히카루 우타다": "Hikaru Utada",
  "류이치 사카모토": "Ryuichi Sakamoto",
  "누자베스": "Nujabes",
  "한로": "HANRORO",
  "한로로": "HANRORO"
};


const KOREAN_GENRE_RULES = [
  { pattern: /(k[\s-]?pop|korean pop|케이팝)/iu, name: "K-팝" },
  { pattern: /(j[\s-]?pop|japanese pop|제이팝)/iu, name: "J-팝" },
  { pattern: /^(music|ミュージック|음악)$/iu, name: "기타" },
  { pattern: /(anime|animation|アニメ|애니메이션)/iu, name: "애니메이션" },
  { pattern: /(hip[\s-]?hop|rap|ヒップホップ|ラップ|힙합|랩)/iu, name: "힙합/랩" },
  { pattern: /(r&b|soul|ソウル|알앤비|소울)/iu, name: "R&B/소울" },
  { pattern: /(alternative|オルタナティブ|얼터너티브)/iu, name: "얼터너티브" },
  { pattern: /(electronic|electronica|エレクトロニック|일렉트로닉)/iu, name: "일렉트로닉" },
  { pattern: /(soundtrack|サウンドトラック|사운드트랙)/iu, name: "사운드트랙" },
  { pattern: /(singer.*songwriter|シンガーソングライター|싱어송라이터)/iu, name: "싱어송라이터" },
  { pattern: /(classical|クラシック|클래식)/iu, name: "클래식" },
  { pattern: /(country|カントリー|컨트리)/iu, name: "컨트리" },
  { pattern: /(reggae|レゲエ|레게)/iu, name: "레게" },
  { pattern: /(latin|ラテン|라틴)/iu, name: "라틴" },
  { pattern: /(world|ワールド|월드)/iu, name: "월드 뮤직" },
  { pattern: /(dance|ダンス|댄스)/iu, name: "댄스" },
  { pattern: /(metal|メタル|메탈)/iu, name: "메탈" },
  { pattern: /(jazz|ジャズ|재즈)/iu, name: "재즈" },
  { pattern: /(folk|フォーク|포크)/iu, name: "포크" },
  { pattern: /(blues|ブルース|블루스)/iu, name: "블루스" },
  { pattern: /(rock|ロック|록)/iu, name: "록" },
  { pattern: /(pop|ポップ|팝)/iu, name: "팝" },
  { pattern: /^(album|アルバム|앨범)$/iu, name: "앨범" },
  { pattern: /^(ep|ミニアルバム|미니 앨범)$/iu, name: "미니 앨범" },
  { pattern: /^(single|シングル|싱글)$/iu, name: "싱글" },
  { pattern: /(live|ライブ|라이브)/iu, name: "라이브" },
  { pattern: /(compilation|コンピレーション|컴필레이션)/iu, name: "컴필레이션" },
  { pattern: /(remix|リミックス|리믹스)/iu, name: "리믹스" }
];


function koreanGenreName(value = "") {
  const genre = String(value)
    .normalize("NFKC")
    .trim();

  if (!genre) {
    return "기타";
  }

  const matchedRule = KOREAN_GENRE_RULES.find(rule => {
    return rule.pattern.test(genre);
  });

  if (matchedRule) {
    return matchedRule.name;
  }

  if (/^[가-힣0-9\s/&+\-]+$/u.test(genre)) {
    return genre;
  }

  return "기타";
}


function normalizeSearchAliasKey(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[.,!?'"’“”()[\]{}]/g, "")
    .replace(/\s+/g, " ");
}

function convertSearchQuery(query) {
  const normalizedQuery =
    normalizeSearchAliasKey(query);

  for (
    const [koreanName, englishName]
    of Object.entries(SEARCH_ALIASES)
  ) {
    const normalizedAlias =
      normalizeSearchAliasKey(koreanName);

    if (normalizedQuery === normalizedAlias) {
      return englishName;
    }
  }

  return query.trim();
}

function loadUserData() {
  return structuredClone(defaultUserData);
}

function cloneDefaultUserData() {
  return structuredClone(defaultUserData);
}

function profileInitials(name = "") {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!parts.length) {
    return "A";
  }

  return parts
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase();
}

function formatReviewDate(value) {
  if (!value) {
    return "";
  }

  try {
    return new Intl.DateTimeFormat("ko-KR", {
      year: "numeric",
      month: "short",
      day: "numeric"
    }).format(new Date(value));
  } catch {
    return "";
  }
}

function normalizeDisplayName(value) {
  return String(value)
    .trim()
    .replace(/\s+/g, " ");
}

function setNicknameCheckMessage(message = "", state = "") {
  nicknameCheckMessage.textContent = message;
  nicknameCheckMessage.classList.toggle("success", state === "success");
  nicknameCheckMessage.classList.toggle("error", state === "error");
}

function resetNicknameCheck(message = "중복 확인을 눌러 주세요.") {
  checkedNickname = "";
  nicknameAvailable = false;
  nicknameCheckButton.disabled = false;
  nicknameCheckButton.textContent = "중복 확인";
  setNicknameCheckMessage(message);
}

function validateDisplayName(value) {
  const displayName = normalizeDisplayName(value);

  if (!displayName) {
    return "닉네임을 입력해 주세요.";
  }

  if (displayName.length > 30) {
    return "닉네임은 30자 이하로 입력해 주세요.";
  }

  if (/[\u0000-\u001f\u007f]/u.test(displayName)) {
    return "닉네임에 사용할 수 없는 문자가 포함되어 있습니다.";
  }

  return "";
}

function normalizeSupabaseProjectUrl(value) {
  const rawValue = String(value || "").trim();
  let parsedUrl;

  try {
    parsedUrl = new URL(rawValue);
  } catch {
    throw new Error(
      "Supabase Project URL 형식이 잘못되었습니다. https://프로젝트ID.supabase.co 형식으로 입력해 주세요."
    );
  }

  const pathname = parsedUrl.pathname.replace(/\/+$/, "") || "/";

  if (
    parsedUrl.protocol !== "https:" ||
    !parsedUrl.hostname ||
    pathname !== "/" ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new Error(
      "Supabase Project URL에는 /auth/v1, /rest/v1 같은 경로를 붙이면 안 됩니다. https://프로젝트ID.supabase.co까지만 입력해 주세요."
    );
  }

  return parsedUrl.origin;
}

function friendlyAuthError(error) {
  const message = String(error?.message || "");

  if (/invalid path specified in request url/i.test(message)) {
    return "Supabase Project URL이 잘못되었습니다. config.local.json에는 https://프로젝트ID.supabase.co까지만 입력해 주세요.";
  }

  if (/database error saving new user/i.test(message)) {
    return "계정을 저장하지 못했습니다. 닉네임이 이미 사용 중인지 다시 확인해 주세요.";
  }

  if (/user already registered/i.test(message)) {
    return "이미 가입된 이메일입니다.";
  }

  if (/invalid login credentials/i.test(message)) {
    return "이메일 또는 비밀번호가 올바르지 않습니다.";
  }

  if (/email not confirmed/i.test(message)) {
    return "이메일 인증을 완료한 뒤 로그인해 주세요.";
  }

  return message || "계정 요청을 처리하지 못했습니다.";
}

async function checkNicknameAvailability() {
  if (!backendConfigured || !supabaseClient) {
    setNicknameCheckMessage("Supabase 연결 설정이 필요합니다.", "error");
    return false;
  }

  const displayName = normalizeDisplayName(authDisplayName.value);
  const validationError = validateDisplayName(displayName);

  if (validationError) {
    setNicknameCheckMessage(validationError, "error");
    return false;
  }

  nicknameCheckButton.disabled = true;
  nicknameCheckButton.textContent = "확인 중...";
  setNicknameCheckMessage("닉네임 사용 가능 여부를 확인하는 중입니다.");

  try {
    const { data, error } = await supabaseClient.rpc(
      "is_display_name_available",
      { candidate: displayName }
    );

    if (error) {
      throw error;
    }

    checkedNickname = displayName;
    nicknameAvailable = data === true;

    if (nicknameAvailable) {
      authDisplayName.value = displayName;
      setNicknameCheckMessage("사용할 수 있는 닉네임입니다.", "success");
      return true;
    }

    setNicknameCheckMessage("이미 사용 중인 닉네임입니다.", "error");
    return false;
  } catch (error) {
    console.error("닉네임 중복 확인 실패", error);
    checkedNickname = "";
    nicknameAvailable = false;
    setNicknameCheckMessage(
      "중복 확인에 실패했습니다. nickname-update.sql을 실행했는지 확인해 주세요.",
      "error"
    );
    return false;
  } finally {
    nicknameCheckButton.disabled = false;
    nicknameCheckButton.textContent = "중복 확인";
  }
}

function openAuthDialog(message = "") {
  if (!backendConfigured) {
    setupNotice.classList.remove("hidden");
    showToast("Supabase 연결 설정이 필요합니다.");
    return;
  }

  if (message) {
    authMessage.textContent = message;
  }

  if (!authDialog.open) {
    authDialog.showModal();
  }
}

function closeAuthDialog() {
  if (authDialog.open) {
    authDialog.close();
  }
}

function setAuthMode(mode) {
  authMode = mode === "signup" ? "signup" : "login";
  const signingUp = authMode === "signup";

  document
    .querySelectorAll("[data-auth-mode]")
    .forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.authMode === authMode
      );
    });

  signupNameField.classList.toggle("hidden", !signingUp);
  authTitle.textContent = signingUp ? "회원가입" : "로그인";
  authSubmit.textContent = signingUp ? "계정 만들기" : "로그인";
  authPassword.autocomplete = signingUp
    ? "new-password"
    : "current-password";

  authMessage.textContent = signingUp
    ? "닉네임 중복 확인 후 이메일과 비밀번호로 계정을 만들어 주세요."
    : "별점, 리뷰와 보관함을 여러 기기에서 사용하려면 로그인해 주세요.";

  if (signingUp) {
    resetNicknameCheck();
  } else {
    setNicknameCheckMessage("");
  }
}

function requireAuth() {
  if (!backendConfigured) {
    setupNotice.classList.remove("hidden");
    showToast("먼저 Supabase 연결을 설정해 주세요.");
    return false;
  }

  if (!currentUser) {
    openAuthDialog("이 기능을 사용하려면 로그인해 주세요.");
    return false;
  }

  return true;
}

function setSyncing(isSyncing) {
  authButton.disabled = isSyncing;
  authButton.textContent = isSyncing
    ? "동기화 중..."
    : currentUser
      ? "로그아웃"
      : "로그인";
}

function renderAuthState() {
  const displayName =
    currentProfile?.display_name ||
    currentUser?.email?.split("@")[0] ||
    "사용자";

  setupNotice.classList.toggle("hidden", backendConfigured);
  authButton.textContent = currentUser ? "로그아웃" : "로그인";
  profileShortcut.classList.toggle("hidden", !currentUser);
  profileShortcut.textContent = profileInitials(displayName);

  const profileAvatar = document.querySelector("#profileAvatar");
  const profileTitle = document.querySelector("#profileTitle");

  if (profileAvatar) {
    profileAvatar.textContent = currentUser
      ? profileInitials(displayName)
      : "A";
  }

  if (profileTitle) {
    profileTitle.textContent = currentUser
      ? `${displayName}님의 음악 기록`
      : "내 음악 기록";
  }
}

async function loadCurrentProfile() {
  if (!supabaseClient || !currentUser) {
    currentProfile = null;
    return;
  }

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, display_name, created_at, updated_at")
    .eq("id", currentUser.id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  currentProfile = data || {
    id: currentUser.id,
    display_name:
      currentUser.user_metadata?.display_name ||
      currentUser.email?.split("@")[0] ||
      "사용자"
  };
}

function hasUserRecords(data) {
  return [
    data?.albumRatings,
    data?.trackRatings,
    data?.reviews,
    data?.watchlist
  ].some(collection => {
    return collection && Object.keys(collection).length > 0;
  });
}

async function migrateLegacyUserDataIfNeeded(remoteData) {
  if (!currentUser || hasUserRecords(remoteData)) {
    return remoteData;
  }

  let legacyData;

  try {
    legacyData = JSON.parse(
      localStorage.getItem(LEGACY_USER_STORAGE_KEY)
    );
  } catch {
    legacyData = null;
  }

  if (!hasUserRecords(legacyData)) {
    return remoteData;
  }

  const shouldMigrate = window.confirm(
    "이 브라우저에 기존 평가 기록이 있습니다. 새 계정으로 이전하시겠습니까?"
  );

  if (!shouldMigrate) {
    return remoteData;
  }

  const albumRows = Object.entries(legacyData.albumRatings || {})
    .map(([albumId, entry]) => ({
      user_id: currentUser.id,
      album_id: albumId,
      score: Number(entry.score),
      album: entry.album
    }));

  const trackRows = Object.entries(legacyData.trackRatings || {})
    .map(([trackId, entry]) => ({
      user_id: currentUser.id,
      track_id: trackId,
      score: Number(entry.score),
      track: entry.track
    }));

  const reviewRows = Object.entries(legacyData.reviews || {})
    .map(([albumId, entry]) => ({
      user_id: currentUser.id,
      album_id: albumId,
      body: entry.body,
      album: entry.album,
      score: legacyData.albumRatings?.[albumId]?.score || null
    }));

  const watchlistRows = Object.entries(legacyData.watchlist || {})
    .map(([albumId, album]) => ({
      user_id: currentUser.id,
      album_id: albumId,
      album
    }));

  const requests = [];

  if (albumRows.length) {
    requests.push(
      supabaseClient
        .from("album_ratings")
        .upsert(albumRows, { onConflict: "user_id,album_id" })
    );
  }

  if (trackRows.length) {
    requests.push(
      supabaseClient
        .from("track_ratings")
        .upsert(trackRows, { onConflict: "user_id,track_id" })
    );
  }

  if (reviewRows.length) {
    requests.push(
      supabaseClient
        .from("reviews")
        .upsert(reviewRows, { onConflict: "user_id,album_id" })
    );
  }

  if (watchlistRows.length) {
    requests.push(
      supabaseClient
        .from("watchlist")
        .upsert(watchlistRows, { onConflict: "user_id,album_id" })
    );
  }

  const results = await Promise.all(requests);
  const migrationError = results.map(result => result.error).find(Boolean);

  if (migrationError) {
    throw migrationError;
  }

  localStorage.setItem(
    `${LEGACY_USER_STORAGE_KEY}-backup`,
    JSON.stringify(legacyData)
  );
  localStorage.removeItem(LEGACY_USER_STORAGE_KEY);
  showToast("기존 평가 기록을 계정으로 이전했습니다.");

  return {
    albumRatings: legacyData.albumRatings || {},
    trackRatings: legacyData.trackRatings || {},
    reviews: legacyData.reviews || {},
    watchlist: legacyData.watchlist || {}
  };
}

async function loadRemoteUserData() {
  if (!supabaseClient || !currentUser) {
    userData = cloneDefaultUserData();
    updateAllViews();
    return;
  }

  setSyncing(true);

  try {
    const [albumResult, trackResult, reviewResult, watchlistResult] =
      await Promise.all([
        supabaseClient
          .from("album_ratings")
          .select("album_id, score, album"),
        supabaseClient
          .from("track_ratings")
          .select("track_id, score, track"),
        supabaseClient
          .from("reviews")
          .select("album_id, body, album, updated_at")
          .eq("user_id", currentUser.id),
        supabaseClient
          .from("watchlist")
          .select("album_id, album")
      ]);

    const firstError = [
      albumResult.error,
      trackResult.error,
      reviewResult.error,
      watchlistResult.error
    ].find(Boolean);

    if (firstError) {
      throw firstError;
    }

    const nextData = cloneDefaultUserData();

    (albumResult.data || []).forEach(row => {
      nextData.albumRatings[row.album_id] = {
        score: Number(row.score),
        album: row.album
      };
    });

    (trackResult.data || []).forEach(row => {
      nextData.trackRatings[row.track_id] = {
        score: Number(row.score),
        track: row.track
      };
    });

    (reviewResult.data || []).forEach(row => {
      nextData.reviews[row.album_id] = {
        body: row.body,
        album: row.album,
        updatedAt: new Date(row.updated_at).getTime()
      };
    });

    (watchlistResult.data || []).forEach(row => {
      nextData.watchlist[row.album_id] = row.album;
    });

    userData = await migrateLegacyUserDataIfNeeded(nextData);
    updateAllViews();
  } finally {
    setSyncing(false);
  }
}

async function handleAuthSession(session) {
  const sequence = ++authChangeSequence;
  currentSession = session || null;
  currentUser = session?.user || null;

  if (!currentUser) {
    currentProfile = null;
    userData = cloneDefaultUserData();
    renderAuthState();
    updateAllViews();
    return;
  }

  try {
    await loadCurrentProfile();
    if (sequence !== authChangeSequence) {
      return;
    }

    renderAuthState();
    await loadRemoteUserData();
  } catch (error) {
    console.error("사용자 데이터 불러오기 실패", error);
    showToast("계정 데이터를 불러오지 못했습니다.");
  }
}

async function initializeSupabase() {
  try {
    const response = await fetch("/api/config", {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("설정 정보를 불러오지 못했습니다.");
    }

    const config = await response.json();
    const rawSupabaseUrl = config.supabaseUrl || "";
    const supabaseKey = String(config.supabasePublishableKey || "").trim();

    if (!rawSupabaseUrl || !supabaseKey) {
      backendConfigured = false;
      renderAuthState();
      renderCommunityReviews([],
        "Supabase 설정 후 여러 사용자의 리뷰가 표시됩니다.");
      return;
    }

    if (!window.supabase?.createClient) {
      throw new Error("Supabase 클라이언트를 불러오지 못했습니다.");
    }

    const supabaseUrl = normalizeSupabaseProjectUrl(rawSupabaseUrl);

    backendConfigured = true;
    supabaseClient = window.supabase.createClient(
      supabaseUrl,
      supabaseKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }
    );

    const { data, error } = await supabaseClient.auth.getSession();
    if (error) {
      throw error;
    }

    await handleAuthSession(data.session);

    supabaseClient.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        handleAuthSession(session);
      }, 0);
    });

    await loadCommunityReviews();
  } catch (error) {
    console.error("Supabase 초기화 실패", error);
    backendConfigured = false;
    setupNotice.textContent = friendlyAuthError(error);
    setupNotice.classList.remove("hidden");
    renderAuthState();
    renderCommunityReviews([], "커뮤니티 서버에 연결하지 못했습니다.");
  }
}

async function upsertAlbumRating(album, score) {
  if (!requireAuth()) {
    return false;
  }

  const { error } = await supabaseClient
    .from("album_ratings")
    .upsert({
      user_id: currentUser.id,
      album_id: album.collectionId,
      score,
      album
    }, {
      onConflict: "user_id,album_id"
    });

  if (error) {
    throw error;
  }

  if (userData.reviews[album.collectionId]) {
    await supabaseClient
      .from("reviews")
      .update({ score })
      .eq("user_id", currentUser.id)
      .eq("album_id", album.collectionId);
  }

  userData.albumRatings[album.collectionId] = { score, album };
  updateAllViews();
  return true;
}

async function deleteAlbumRating(album) {
  if (!requireAuth()) {
    return false;
  }

  const { error } = await supabaseClient
    .from("album_ratings")
    .delete()
    .eq("user_id", currentUser.id)
    .eq("album_id", album.collectionId);

  if (error) {
    throw error;
  }

  await supabaseClient
    .from("reviews")
    .update({ score: null })
    .eq("user_id", currentUser.id)
    .eq("album_id", album.collectionId);

  delete userData.albumRatings[album.collectionId];
  updateAllViews();
  return true;
}

async function upsertReview(album, body) {
  if (!requireAuth()) {
    return false;
  }

  const score = userData.albumRatings[album.collectionId]?.score || null;
  const { error } = await supabaseClient
    .from("reviews")
    .upsert({
      user_id: currentUser.id,
      album_id: album.collectionId,
      body,
      album,
      score
    }, {
      onConflict: "user_id,album_id"
    });

  if (error) {
    throw error;
  }

  userData.reviews[album.collectionId] = {
    body,
    album,
    updatedAt: Date.now()
  };

  updateAllViews();
  await loadCommunityReviews();
  return true;
}

async function deleteReview(album) {
  if (!requireAuth()) {
    return false;
  }

  const { error } = await supabaseClient
    .from("reviews")
    .delete()
    .eq("user_id", currentUser.id)
    .eq("album_id", album.collectionId);

  if (error) {
    throw error;
  }

  delete userData.reviews[album.collectionId];
  updateAllViews();
  await loadCommunityReviews();
  return true;
}

async function upsertTrackRating(track, score) {
  if (!requireAuth()) {
    return false;
  }

  const { error } = await supabaseClient
    .from("track_ratings")
    .upsert({
      user_id: currentUser.id,
      track_id: track.trackId,
      score,
      track
    }, {
      onConflict: "user_id,track_id"
    });

  if (error) {
    throw error;
  }

  userData.trackRatings[track.trackId] = { score, track };
  updateAllViews();
  return true;
}

async function deleteTrackRating(trackId) {
  if (!requireAuth()) {
    return false;
  }

  const { error } = await supabaseClient
    .from("track_ratings")
    .delete()
    .eq("user_id", currentUser.id)
    .eq("track_id", trackId);

  if (error) {
    throw error;
  }

  delete userData.trackRatings[trackId];
  updateAllViews();
  return true;
}

function renderCommunityReviews(reviews = [], message = "") {
  communityReviews = reviews;

  if (!communityReviewList) {
    return;
  }

  if (message) {
    communityReviewList.innerHTML = `
      <div class="community-empty">
        ${escapeHtml(message)}
      </div>
    `;
    return;
  }

  if (!reviews.length) {
    communityReviewList.innerHTML = `
      <div class="community-empty">
        아직 공개 리뷰가 없습니다. 첫 리뷰를 작성해 보세요.
      </div>
    `;
    return;
  }

  communityReviewList.innerHTML = reviews
    .map((review, index) => {
      const album = review.album || {};
      const displayName = review.profiles?.display_name || "사용자";
      return `
        <article class="community-review-card">
          <button
            type="button"
            class="community-review-album"
            data-community-album="${index}"
          >
            ${albumImageMarkup(album, "community-review-cover", "")}
            <span>
              <h3>${escapeHtml(album.collectionName || "앨범")}</h3>
              <p>${escapeHtml(album.artistName || "아티스트 정보 없음")}</p>
            </span>
          </button>

          <div class="community-review-body">
            <p class="community-review-text">${escapeHtml(review.body)}</p>
            <div class="community-review-user">
              <strong>${escapeHtml(displayName)}</strong>
              <span>
                ${review.score ? `★ ${Number(review.score).toFixed(1)} · ` : ""}
                ${escapeHtml(formatReviewDate(review.updated_at))}
              </span>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  communityReviewList
    .querySelectorAll("[data-community-album]")
    .forEach(button => {
      button.addEventListener("click", () => {
        const review = communityReviews[Number(button.dataset.communityAlbum)];
        if (review?.album) {
          openAlbum(review.album);
        }
      });
    });
}

async function loadCommunityReviews() {
  if (!backendConfigured || !supabaseClient) {
    renderCommunityReviews([], "Supabase 설정 후 여러 사용자의 리뷰가 표시됩니다.");
    return;
  }

  communityReviewList.innerHTML = `
    <div class="community-loading">
      최신 리뷰를 불러오는 중입니다.
    </div>
  `;

  const { data, error } = await supabaseClient
    .from("reviews")
    .select("user_id, album_id, body, album, score, created_at, updated_at, profiles(display_name)")
    .order("updated_at", { ascending: false })
    .limit(60);

  if (error) {
    console.error("커뮤니티 리뷰 조회 실패", error);
    renderCommunityReviews([], "리뷰를 불러오지 못했습니다.");
    return;
  }

  renderCommunityReviews(data || []);
}

async function loadAlbumCommunityReviews(album) {
  const root = document.querySelector("#albumCommunityReviews");
  if (!root) {
    return;
  }

  if (!backendConfigured || !supabaseClient) {
    root.innerHTML = "Supabase 설정 후 다른 사용자의 리뷰가 표시됩니다.";
    return;
  }

  const { data, error } = await supabaseClient
    .from("reviews")
    .select("body, score, updated_at, profiles(display_name)")
    .eq("album_id", album.collectionId)
    .order("updated_at", { ascending: false })
    .limit(20);

  if (error) {
    root.innerHTML = "리뷰를 불러오지 못했습니다.";
    return;
  }

  if (!(data || []).length) {
    root.innerHTML = "아직 이 앨범에 등록된 공개 리뷰가 없습니다.";
    return;
  }

  root.innerHTML = data
    .map(review => `
      <article class="album-community-review">
        <header>
          <strong>${escapeHtml(review.profiles?.display_name || "사용자")}</strong>
          <span>
            ${review.score ? `★ ${Number(review.score).toFixed(1)} · ` : ""}
            ${escapeHtml(formatReviewDate(review.updated_at))}
          </span>
        </header>
        <p>${escapeHtml(review.body)}</p>
      </article>
    `)
    .join("");
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function sleep(milliseconds) {
  return new Promise(resolve => {
    window.setTimeout(resolve, milliseconds);
  });
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 1800);
}

function safeHttpUrl(value) {
  if (!value) {
    return "";
  }

  try {
    const url = new URL(String(value), window.location.origin);

    if (url.protocol === "https:") {
      return url.href;
    }

    if (
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname)
    ) {
      return url.href;
    }
  } catch {
    return "";
  }

  return "";
}

function artwork(url, size = 600) {
  if (!url) {
    return placeholderCover();
  }

  return String(url)
    .replace(
      "100x100bb",
      `${size}x${size}bb`
    )
    .replace(
      "100x100",
      `${size}x${size}`
    );
}

function placeholderCover() {
  const svg = `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="700"
      height="700"
    >
      <rect
        width="700"
        height="700"
        fill="#252826"
      />

      <circle
        cx="350"
        cy="350"
        r="220"
        fill="#d7ff4f"
      />

      <circle
        cx="350"
        cy="350"
        r="65"
        fill="#252826"
      />

      <text
        x="350"
        y="625"
        text-anchor="middle"
        fill="#ffffff"
        font-size="31"
        font-family="Arial"
      >
        AUDITASTE
      </text>
    </svg>
  `;

  return (
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(svg)
  );
}

function albumImageMarkup(
  album,
  className,
  alt = ""
) {
  const fallback =
    placeholderCover();

  const imageUrl =
    safeHttpUrl(album?.artworkUrl) ||
    fallback;

  return `
    <img
      class="${className}"
      src="${escapeHtml(imageUrl)}"
      alt="${escapeHtml(alt)}"
      loading="lazy"
      draggable="false"
      onerror="this.onerror=null;this.src='${fallback}'"
    />
  `;
}

function shuffleItems(items) {
  const result = [...items];

  for (
    let index = result.length - 1;
    index > 0;
    index -= 1
  ) {
    const randomIndex =
      Math.floor(
        Math.random() * (index + 1)
      );

    [
      result[index],
      result[randomIndex]
    ] = [
      result[randomIndex],
      result[index]
    ];
  }

  return result;
}

function dedupeAlbums(items) {
  const map = new Map();

  items.forEach(album => {
    const key = String(
      album.collectionId || ""
    );

    if (!key || map.has(key)) {
      return;
    }

    map.set(key, album);
  });

  return [...map.values()];
}

function loadSeenCatalogIds() {
  try {
    const ids = JSON.parse(
      localStorage.getItem(
        CATALOG_SEEN_KEY
      )
    );

    return new Set(
      Array.isArray(ids)
        ? ids.map(String)
        : []
    );
  } catch {
    return new Set();
  }
}

function saveSeenCatalogIds(ids) {
  const limitedIds =
    [...ids].slice(-1000);

  localStorage.setItem(
    CATALOG_SEEN_KEY,
    JSON.stringify(limitedIds)
  );
}

function rememberRecommendedAlbums(
  albums
) {
  const seenIds =
    loadSeenCatalogIds();

  albums.forEach(album => {
    if (album.collectionId) {
      seenIds.add(
        String(album.collectionId)
      );
    }
  });

  saveSeenCatalogIds(seenIds);
}

function normalizeAppleFeedAlbum(
  item,
  country
) {
  const genreNames =
    Array.isArray(item.genres)
      ? item.genres
          .map(genre => genre.name)
          .filter(name => {
            return (
              name &&
              name !== "Music"
            );
          })
      : [];

  return {
    collectionId: String(item.id),

    source: "apple",

    collectionName:
      item.name ||
      "제목 없음",

    artistName:
      item.artistName ||
      "아티스트 정보 없음",

    artworkUrl: artwork(
      item.artworkUrl100,
      700
    ),

    releaseDate:
      item.releaseDate || "",

    year: item.releaseDate
      ? new Date(
          item.releaseDate
        ).getFullYear()
      : "",

    primaryGenreName:
      genreNames[0] ||
      "기타",

    trackCount: 0,

    collectionViewUrl:
      item.url || "",

    copyright: "",

    collectionExplicitness:
      item.contentAdvisoryRating
        ? "explicit"
        : "notExplicit",

    storeCountry:
      String(
        country || "kr"
      ).toUpperCase(),

    musicBrainzReleaseGroupId: ""
  };
}

function normalizeMusicBrainzAlbum(
  item
) {
  const artistName =
    Array.isArray(
      item["artist-credit"]
    )
      ? item["artist-credit"]
          .map(credit => {
            return (
              credit.name ||
              credit.artist?.name ||
              ""
            );
          })
          .filter(Boolean)
          .join("")
      : "아티스트 정보 없음";

  const tags =
    Array.isArray(item.tags)
      ? [...item.tags].sort(
          (a, b) => {
            return (
              Number(b.count || 0) -
              Number(a.count || 0)
            );
          }
        )
      : [];

  const type =
    item["primary-type"] ||
    "Album";

  const genre =
    tags[0]?.name ||
    type ||
    "기타";

  return {
    collectionId:
      `mb:${item.id}`,

    source:
      "musicbrainz",

    collectionName:
      item.title ||
      "제목 없음",

    artistName,

    artworkUrl:
      `https://coverartarchive.org/release-group/${item.id}/front-500`,

    releaseDate:
      item["first-release-date"] ||
      "",

    year:
      item["first-release-date"]
        ? new Date(
            item["first-release-date"]
          ).getFullYear()
        : "",

    primaryGenreName:
      genre,

    trackCount:
      0,

    collectionViewUrl:
      `https://musicbrainz.org/release-group/${item.id}`,

    copyright:
      "",

    collectionExplicitness:
      "notExplicit",

    storeCountry:
      "",

    musicBrainzReleaseGroupId:
      item.id
  };
}

async function fetchWithTimeout(
  url,
  options = {},
  timeout = 12000
) {
  const controller = new AbortController();

  const timer = setTimeout(() => {
    controller.abort();
  }, timeout);

  const originalUrl = String(url);

  const requestUrl =
    originalUrl.startsWith("http://") ||
    originalUrl.startsWith("https://")
      ? `/api/proxy?url=${encodeURIComponent(originalUrl)}`
      : originalUrl;

  try {
    const response = await fetch(requestUrl, {
      ...options,
      signal: controller.signal
    });

    if (!response.ok) {
      let message = `요청 실패: ${response.status}`;

      try {
        const errorData = await response.json();

        if (errorData?.error) {
          message = errorData.error;
        }
      } catch {
        // JSON 오류가 아니면 기본 문구를 사용합니다.
      }

      throw new Error(message);
    }

    return response;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(
        "음악 서버 응답 시간이 초과되었습니다."
      );
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAppleFeed(
  country
) {
  const lowerCountry =
    String(country).toLowerCase();

  const urls = [
    `https://rss.marketingtools.apple.com/api/v2/${lowerCountry}/music/most-played/${APPLE_FEED_LIMIT}/albums.json`,

    `https://rss.applemarketingtools.com/api/v2/${lowerCountry}/music/most-played/${APPLE_FEED_LIMIT}/albums.json`
  ];

  let lastError = null;

  for (const url of urls) {
    try {
      const response =
        await fetchWithTimeout(
          url,
          {
            cache: "no-store",

            headers: {
              Accept:
                "application/json"
            }
          },
          10000
        );

      const data =
        await response.json();

      const results =
        data?.feed?.results;

      if (
        Array.isArray(results) &&
        results.length
      ) {
        return results.map(item => {
          return normalizeAppleFeedAlbum(
            item,
            lowerCountry
          );
        });
      }
    } catch (error) {
      lastError = error;
    }
  }

  throw (
    lastError ||
    new Error(
      `${lowerCountry.toUpperCase()} 차트를 불러오지 못했습니다.`
    )
  );
}

async function fetchRecommendationPool(
  countries
) {
  const results =
    await Promise.allSettled(
      countries.map(country => {
        return fetchAppleFeed(
          country
        );
      })
    );

  const albums =
    results.flatMap(result => {
      return result.status ===
        "fulfilled"
        ? result.value
        : [];
    });

  return dedupeAlbums(albums);
}

function chooseFeedCountries(
  force
) {
  if (!force) {
    return INITIAL_FEED_COUNTRIES;
  }

  return shuffleItems(
    APPLE_FEED_COUNTRIES
  ).slice(0, 6);
}

async function loadDiscoveryCatalog(
  force = false
) {
  searchSequence += 1;
  renderArtistResults([]);
  setCatalogLoading(true);

  catalogTitle.textContent =
    "장르별 추천 앨범";

  catalogStatus.textContent =
    force
      ? "새로운 추천 앨범을 찾는 중입니다."
      : "실제 음악 카탈로그를 불러오는 중입니다.";

  if (force) {
    rememberRecommendedAlbums(
      catalogAlbums
    );
  }

  if (!force) {
    try {
      const cache = JSON.parse(
        localStorage.getItem(
          CATALOG_CACHE_KEY
        )
      );

      const valid =
        cache?.savedAt &&
        Date.now() -
          cache.savedAt <
          CATALOG_CACHE_TTL &&
        Array.isArray(
          cache.albums
        ) &&
        cache.albums.length;

      if (valid) {
        catalogAlbums =
          cache.albums;

        visibleAlbums =
          catalogAlbums;

        selectedGenre =
          "전체";

        renderGenres();
        renderDiscover();

        catalogStatus.textContent =
          `${catalogAlbums.length}장의 실제 앨범을 불러왔습니다.`;

        setCatalogLoading(false);
        return;
      }
    } catch {
      localStorage.removeItem(
        CATALOG_CACHE_KEY
      );
    }
  }

  const previousAlbums =
    [...catalogAlbums];

  try {
    const countries =
      chooseFeedCountries(force);

    let pool =
      await fetchRecommendationPool(
        countries
      );

    if (!pool.length) {
      throw new Error(
        "추천 앨범 차트를 불러오지 못했습니다."
      );
    }

    const currentIds =
      new Set(
        previousAlbums.map(album => {
          return String(
            album.collectionId
          );
        })
      );

    const seenIds =
      loadSeenCatalogIds();

    let candidates =
      pool.filter(album => {
        const id =
          String(
            album.collectionId
          );

        return (
          !currentIds.has(id) &&
          !seenIds.has(id)
        );
      });

    if (candidates.length < 12) {
      const extraCountries =
        APPLE_FEED_COUNTRIES.filter(
          country => {
            return !countries.includes(
              country
            );
          }
        );

      const extraPool =
        await fetchRecommendationPool(
          extraCountries.slice(0, 6)
        );

      pool = dedupeAlbums([
        ...pool,
        ...extraPool
      ]);

      candidates =
        pool.filter(album => {
          const id =
            String(
              album.collectionId
            );

          return (
            !currentIds.has(id) &&
            !seenIds.has(id)
          );
        });
    }

    if (candidates.length < 8) {
      localStorage.removeItem(
        CATALOG_SEEN_KEY
      );

      candidates =
        pool.filter(album => {
          return !currentIds.has(
            String(
              album.collectionId
            )
          );
        });
    }

    if (!candidates.length) {
      candidates = pool;
    }

    catalogAlbums =
      shuffleItems(candidates)
        .slice(
          0,
          CATALOG_BATCH_SIZE
        );

    visibleAlbums =
      catalogAlbums;

    selectedGenre =
      "전체";

    localStorage.setItem(
      CATALOG_CACHE_KEY,
      JSON.stringify({
        savedAt: Date.now(),
        albums: catalogAlbums
      })
    );

    rememberRecommendedAlbums(
      catalogAlbums
    );

    renderGenres();
    renderDiscover();

    catalogStatus.textContent =
      force
        ? `${catalogAlbums.length}장의 새로운 앨범을 추천했습니다.`
        : `${catalogAlbums.length}장의 실제 앨범을 불러왔습니다.`;
  } catch (error) {
    console.error(
      "추천 앨범 불러오기 실패",
      error
    );

    if (previousAlbums.length) {
      catalogAlbums =
        previousAlbums;

      visibleAlbums =
        previousAlbums;

      renderGenres();
      renderDiscover();

      catalogStatus.textContent =
        "새 추천을 불러오지 못했습니다. 기존 추천을 유지합니다.";
    } else {
      catalogAlbums = [];
      visibleAlbums = [];

      renderGenres();
      renderDiscover();

      catalogStatus.textContent =
        "추천 앨범을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
    }
  } finally {
    setCatalogLoading(false);
  }
}

function queueMusicBrainzRequest(
  task
) {
  const run = async () => {
    const elapsed =
      Date.now() -
      lastMusicBrainzRequestAt;

    const waitTime =
      Math.max(
        0,
        MUSICBRAINZ_REQUEST_INTERVAL -
          elapsed
      );

    if (waitTime) {
      await sleep(waitTime);
    }

    lastMusicBrainzRequestAt =
      Date.now();

    return task();
  };

  const queued =
    musicBrainzQueue.then(
      run,
      run
    );

  musicBrainzQueue =
    queued.catch(() => {});

  return queued;
}

function musicBrainzFetch(
  path,
  params = {}
) {
  return queueMusicBrainzRequest(
    async () => {
      const url = new URL(
        `https://musicbrainz.org/ws/2/${path}`
      );

      Object.entries({
        ...params,
        fmt: "json"
      }).forEach(
        ([key, value]) => {
          if (
            value !== undefined &&
            value !== null &&
            value !== ""
          ) {
            url.searchParams.set(
              key,
              value
            );
          }
        }
      );

      const response =
        await fetchWithTimeout(
          url,
          {
            headers: {
              Accept:
                "application/json"
            }
          },
          15000
        );

      return response.json();
    }
  );
}


function escapeMusicBrainzQueryValue(value) {
  return String(value)
    .replaceAll("\\", "\\\\")
    .replaceAll('"', '\\"')
    .trim();
}

function artistInitials(name) {
  const words = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!words.length) {
    return "A";
  }

  return words
    .slice(0, 2)
    .map(word => word[0])
    .join("")
    .toUpperCase();
}

function normalizeArtist(item) {
  const aliases = Array.isArray(item.aliases)
    ? item.aliases
        .map(alias => alias.name)
        .filter(Boolean)
    : [];

  return {
    id: String(item.id || ""),
    name: item.name || "이름 없음",
    sortName: item["sort-name"] || item.name || "",
    type: item.type || "Other",
    country: item.country || "",
    area: item.area?.name || "",
    begin: item["life-span"]?.begin || "",
    end: item["life-span"]?.end || "",
    ended: Boolean(item["life-span"]?.ended),
    disambiguation: item.disambiguation || "",
    aliases,
    score: Number(item.score || 0)
  };
}

function artistMatchLevel(artist, query) {
  const normalizedQuery = normalizeSearchAliasKey(query);

  const candidateNames = [
    artist.name,
    artist.sortName,
    ...artist.aliases
  ].map(normalizeSearchAliasKey);

  if (candidateNames.some(name => name === normalizedQuery)) {
    return 0;
  }

  if (candidateNames.some(name => name.startsWith(normalizedQuery))) {
    return 1;
  }

  if (candidateNames.some(name => name.includes(normalizedQuery))) {
    return 2;
  }

  return 3;
}

async function searchArtists(query) {
  const escapedQuery = escapeMusicBrainzQueryValue(query);
  const clauses = [
    `artist:"${escapedQuery}"`,
    `alias:"${escapedQuery}"`
  ];

  if (escapedQuery && !/\s/u.test(escapedQuery)) {
    clauses.push(
      `artist:${escapedQuery}*`,
      `alias:${escapedQuery}*`
    );
  }

  const data = await musicBrainzFetch("artist", {
    query: clauses.join(" OR "),
    limit: "8"
  });

  return (data.artists || [])
    .map(normalizeArtist)
    .filter(artist => artist.id)
    .sort((first, second) => {
      const matchDifference =
        artistMatchLevel(first, query) -
        artistMatchLevel(second, query);

      if (matchDifference !== 0) {
        return matchDifference;
      }

      return second.score - first.score;
    })
    .slice(0, 6);
}


function artistTypeLabel(type) {
  const labels = {
    Person: "솔로 아티스트",
    Group: "그룹",
    Orchestra: "오케스트라",
    Choir: "합창단",
    Character: "캐릭터",
    Other: "아티스트"
  };

  return labels[type] || type || "아티스트";
}

function artistMetaText(artist) {
  const parts = [artistTypeLabel(artist.type)];

  if (artist.area) {
    parts.push(artist.area);
  } else if (artist.country) {
    parts.push(artist.country);
  }

  if (artist.begin) {
    const beginYear = artist.begin.slice(0, 4);
    const endYear = artist.end
      ? artist.end.slice(0, 4)
      : artist.ended
        ? ""
        : "현재";

    parts.push(
      endYear
        ? `${beginYear}–${endYear}`
        : beginYear
    );
  }

  if (artist.disambiguation) {
    parts.push(artist.disambiguation);
  }

  return parts.filter(Boolean).join(" · ");
}

function refreshSearchTrackButtons() {
  if (!artistResults) {
    return;
  }

  artistResults
    .querySelectorAll("[data-search-track-index]")
    .forEach(button => {
      const track = songSearchResults[Number(button.dataset.searchTrackIndex)];
      const playing = Boolean(
        track &&
        playingTrackId === track.trackId &&
        !activeAudio.paused
      );

      button.textContent = playing ? "Ⅱ" : "▶";
      button.setAttribute(
        "aria-label",
        playing ? "미리듣기 일시정지" : "미리듣기 재생"
      );
    });
}

async function toggleSearchPreview(track) {
  const previewUrl = safeHttpUrl(track?.previewUrl);

  if (!track || !previewUrl) {
    return;
  }

  if (playingTrackId === track.trackId && !activeAudio.paused) {
    activeAudio.pause();
    playingTrackId = null;
    refreshSearchTrackButtons();
    return;
  }

  activeAudio.pause();
  activeAudio.src = previewUrl;
  activeAudio.currentTime = 0;
  playingTrackId = track.trackId;

  try {
    await activeAudio.play();
    refreshSearchTrackButtons();
  } catch {
    playingTrackId = null;
    refreshSearchTrackButtons();
    showToast("미리듣기를 재생하지 못했습니다.");
  }
}

function renderArtistResults(
  artists = [],
  tracks = [],
  showEmptySections = false
) {
  artistSearchResults = artists;
  songSearchResults = tracks;

  if (!artistResults) {
    return;
  }

  if (!showEmptySections && !artists.length && !tracks.length) {
    artistResults.innerHTML = "";
    artistResults.classList.add("hidden");
    return;
  }

  const artistMarkup = artists.length
    ? `
      <div class="artist-result-list">
        ${artists.map(artist => `
          <button
            type="button"
            class="artist-result-card"
            data-artist-id="${escapeHtml(artist.id)}"
          >
            <span class="artist-result-avatar">
              ${escapeHtml(artistInitials(artist.name))}
            </span>

            <span class="artist-result-info">
              <strong>${escapeHtml(artist.name)}</strong>
              <span>${escapeHtml(artistMetaText(artist))}</span>
            </span>

            <span class="artist-result-action">
              ${artist.source === "apple" ? "관련 음악 보기" : "디스코그래피 보기"}
              <span aria-hidden="true">→</span>
            </span>
          </button>
        `).join("")}
      </div>
    `
    : `
      <div class="search-category-empty">
        검색된 아티스트가 없습니다.
      </div>
    `;

  const trackMarkup = tracks.length
    ? `
      <div class="search-track-list">
        ${tracks.map((track, index) => {
          const image = safeHttpUrl(track.artworkUrl) || placeholderCover();
          const previewUrl = safeHttpUrl(track.previewUrl);
          const trackUrl = safeHttpUrl(track.trackViewUrl);
          const playing =
            playingTrackId === track.trackId &&
            !activeAudio.paused;

          return `
            <article class="search-track-card">
              <img
                class="search-track-cover"
                src="${escapeHtml(image)}"
                alt=""
                draggable="false"
                onerror="this.onerror=null;this.src='${placeholderCover()}'"
              />

              <button
                type="button"
                class="search-track-play"
                data-search-track-index="${index}"
                ${previewUrl ? "" : "disabled"}
                aria-label="${previewUrl ? "미리듣기 재생" : "미리듣기 없음"}"
              >
                ${playing ? "Ⅱ" : "▶"}
              </button>

              <div class="search-track-info">
                <strong>${escapeHtml(track.trackName)}</strong>
                <span>
                  ${escapeHtml(track.artistName)} ·
                  ${escapeHtml(track.collectionName)}
                </span>
              </div>

              <span class="search-track-duration">
                ${formatDuration(track.trackTimeMillis)}
              </span>

              ${trackUrl ? `
                <a
                  class="search-track-link"
                  href="${escapeHtml(trackUrl)}"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  열기 ↗
                </a>
              ` : ""}
            </article>
          `;
        }).join("")}
      </div>
    `
    : `
      <div class="search-category-empty">
        검색된 곡이 없습니다.
      </div>
    `;

  artistResults.classList.remove("hidden");
  artistResults.innerHTML = `
    <section class="search-category-block">
      <div class="search-category-heading">
        <div>
          <p class="eyebrow">ARTISTS</p>
          <h2>아티스트</h2>
        </div>
        <strong>${artists.length}</strong>
      </div>
      ${artistMarkup}
    </section>

    <section class="search-category-block">
      <div class="search-category-heading">
        <div>
          <p class="eyebrow">TRACKS</p>
          <h2>곡</h2>
        </div>
        <strong>${tracks.length}</strong>
      </div>
      ${trackMarkup}
    </section>
  `;

  artistResults
    .querySelectorAll("[data-artist-id]")
    .forEach(button => {
      button.addEventListener("click", () => {
        const artist = artistSearchResults.find(item => {
          return item.id === button.dataset.artistId;
        });

        if (!artist) {
          return;
        }

        if (artist.source === "apple") {
          globalSearch.value = artist.name;
          searchCatalog(artist.name);
          return;
        }

        openArtistDiscography(artist);
      });
    });

  artistResults
    .querySelectorAll("[data-search-track-index]")
    .forEach(button => {
      button.addEventListener("click", () => {
        const track = songSearchResults[
          Number(button.dataset.searchTrackIndex)
        ];

        toggleSearchPreview(track);
      });
    });
}


function normalizeDiscographyAlbum(item, artist) {
  const secondaryTypes = Array.isArray(item["secondary-types"])
    ? item["secondary-types"]
    : [];

  const primaryType = item["primary-type"] || "Other";

  return {
    collectionId: `mb:${item.id}`,
    source: "musicbrainz",
    collectionName: item.title || "제목 없음",
    artistName: artist.name,
    artworkUrl:
      `https://coverartarchive.org/release-group/${item.id}/front-500`,
    releaseDate: item["first-release-date"] || "",
    year: item["first-release-date"]
      ? new Date(item["first-release-date"]).getFullYear()
      : "",
    primaryGenreName: primaryType,
    trackCount: 0,
    collectionViewUrl:
      `https://musicbrainz.org/release-group/${item.id}`,
    copyright: "",
    collectionExplicitness: "notExplicit",
    storeCountry: "",
    musicBrainzReleaseGroupId: item.id,
    releaseType: primaryType,
    secondaryTypes
  };
}

async function fetchArtistDiscography(artist) {
  if (
    !artist?.id ||
    String(artist.id).startsWith("apple:")
  ) {
    throw new Error(
      "MusicBrainz 아티스트 정보가 없습니다."
    );
  }

  const allReleaseGroups = [];
  let offset = 0;
  let total = Infinity;

  while (
    offset < total &&
    offset < 500
  ) {
    let data = null;
    let lastError = null;

    for (
      let attempt = 1;
      attempt <= 3;
      attempt += 1
    ) {
      try {
        data = await musicBrainzFetch(
          "release-group",
          {
            artist: artist.id,
            limit: "100",
            offset: String(offset)
          }
        );

        break;
      } catch (error) {
        lastError = error;

        console.warn(
          `디스코그래피 요청 실패 ` +
          `(offset ${offset}, 시도 ${attempt}/3)`,
          error
        );

        if (attempt < 3) {
          await sleep(
            attempt * 1500
          );
        }
      }
    }

    if (!data) {
      if (!allReleaseGroups.length) {
        throw (
          lastError ||
          new Error(
            "MusicBrainz에서 발매작을 불러오지 못했습니다."
          )
        );
      }

      console.warn(
        "일부 디스코그래피만 표시합니다."
      );

      break;
    }

    const batch = Array.isArray(
      data["release-groups"]
    )
      ? data["release-groups"]
      : [];

    allReleaseGroups.push(
      ...batch
    );

    total =
      Number(
        data["release-group-count"]
      ) ||
      allReleaseGroups.length;

    if (!batch.length) {
      break;
    }

    offset += batch.length;
  }

  const allowedPrimaryTypes =
    new Set([
      "Album",
      "EP",
      "Single"
    ]);

  const albums = dedupeAlbums(
    allReleaseGroups
      .filter(item => {
        return (
          item?.id &&
          allowedPrimaryTypes.has(
            item["primary-type"]
          )
        );
      })
      .map(item => {
        return normalizeDiscographyAlbum(
          item,
          artist
        );
      })
  ).sort((first, second) => {
    const firstDate =
      first.releaseDate || "9999";

    const secondDate =
      second.releaseDate || "9999";

    const dateComparison =
      firstDate.localeCompare(
        secondDate
      );

    if (dateComparison !== 0) {
      return dateComparison;
    }

    return first.collectionName.localeCompare(
      second.collectionName
    );
  });

  if (!albums.length) {
    throw new Error(
      "표시할 앨범, EP 또는 싱글을 찾지 못했습니다."
    );
  }

  return albums;
}

function releaseCategory(album) {
  const secondaryTypes = new Set(
    album.secondaryTypes || []
  );

  if (secondaryTypes.has("Live")) {
    return "Live";
  }

  if (album.releaseType === "EP") {
    return "EP";
  }

  if (album.releaseType === "Single") {
    return "Single";
  }

  if (
    album.releaseType === "Album" &&
    !secondaryTypes.has("Compilation") &&
    !secondaryTypes.has("Soundtrack") &&
    !secondaryTypes.has("Remix") &&
    !secondaryTypes.has("Mixtape/Street")
  ) {
    return "Studio";
  }

  return "Other";
}

function discographyFilterLabel(type) {
  const labels = {
    전체: "전체",
    Studio: "정규 앨범",
    EP: "EP",
    Single: "싱글",
    Live: "라이브",
    Other: "기타"
  };

  return labels[type] || type;
}

function filteredArtistDiscography() {
  if (selectedArtistReleaseType === "전체") {
    return artistDiscography;
  }

  return artistDiscography.filter(album => {
    return (
      releaseCategory(album) ===
      selectedArtistReleaseType
    );
  });
}

function renderArtistDiscographyDialog(
  artist,
  options = {}
) {
  const {
    loading = false,
    error = ""
  } = options;

  const filters = [
    "전체",
    "Studio",
    "EP",
    "Single",
    "Live",
    "Other"
  ];

  const filteredAlbums =
    filteredArtistDiscography();

  dialogContent.innerHTML = `
    <section class="artist-discography">
      <header class="artist-discography-header">
        <div class="artist-discography-avatar">
          ${escapeHtml(artistInitials(artist.name))}
        </div>

        <div class="artist-discography-title">
          <p class="eyebrow">
            ARTIST DISCOGRAPHY
          </p>

          <h1>${escapeHtml(artist.name)}</h1>

          <p>
            ${escapeHtml(artistMetaText(artist))}
          </p>
        </div>
      </header>

      ${
        loading
          ? `
            <div class="discography-message">
              디스코그래피를 불러오는 중입니다.
            </div>
          `
          : error
            ? `
              <div class="discography-message">
                ${escapeHtml(error)}
              </div>
            `
            : `
              <div class="discography-summary">
                <strong>${artistDiscography.length}</strong>
                <span>개의 발매작을 찾았습니다.</span>
              </div>

              <div class="discography-filter-row">
                ${filters.map(type => `
                  <button
                    type="button"
                    class="discography-filter ${
                      selectedArtistReleaseType === type
                        ? "active"
                        : ""
                    }"
                    data-discography-type="${type}"
                  >
                    ${discographyFilterLabel(type)}
                  </button>
                `).join("")}
              </div>

              ${
                filteredAlbums.length
                  ? `
                    <div
                      id="artistDiscographyGrid"
                      class="discography-grid"
                    >
                      ${filteredAlbums
                        .map(albumCard)
                        .join("")}
                    </div>
                  `
                  : `
                    <div class="discography-message">
                      이 종류의 발매작이 없습니다.
                    </div>
                  `
              }
            `
      }
    </section>
  `;

  dialogContent
    .querySelectorAll("[data-discography-type]")
    .forEach(button => {
      button.addEventListener("click", () => {
        selectedArtistReleaseType =
          button.dataset.discographyType;

        renderArtistDiscographyDialog(
          artist
        );
      });
    });

  const grid = dialogContent.querySelector(
    "#artistDiscographyGrid"
  );

  if (grid) {
    bindAlbumCards(
      grid,
      filteredAlbums
    );
  }
}

async function openArtistDiscography(artist) {
  activeAudio.pause();
  playingTrackId = null;
  albumDialogBackArtist = null;

  currentArtist = artist;
  currentAlbum = null;
  currentTracks = [];
  artistDiscography = [];
  selectedArtistReleaseType = "전체";

  renderArtistDiscographyDialog(
    artist,
    {
      loading: true
    }
  );

  if (!albumDialog.open) {
    albumDialog.showModal();
  }

  document.body.style.overflow =
    "hidden";

  try {
    artistDiscography =
      await fetchArtistDiscography(
        artist
      );

    renderArtistDiscographyDialog(
      artist
    );
  } catch (error) {
    console.error(
      "디스코그래피 조회 실패",
      error
    );

    const message = String(
      error?.message || ""
    );

    const displayMessage =
      /429|시간이 초과|timeout|요청 실패/i.test(
        message
      )
        ? "MusicBrainz 요청이 지연되고 있습니다. 잠시 후 다시 시도해 주세요."
        : message ||
          "디스코그래피를 불러오지 못했습니다.";

    renderArtistDiscographyDialog(
      artist,
      {
        error: displayMessage
      }
    );
  }
}


function buildMusicBrainzSearchQuery(
  query
) {
  const cleaned =
    query
      .replace(
        /["\\]/g,
        " "
      )
      .trim();

  return (
    `${cleaned} AND ` +
    "(primarytype:Album OR primarytype:EP)"
  );
}

function resetSearchEmptyMessage() {
  searchEmpty.innerHTML = `
    <h3>검색 결과가 없습니다.</h3>
    <p>다른 앨범명이나 아티스트명을 입력해 보세요.</p>
  `;
}

function showNoSearchResults(query = "") {
  renderArtistResults([]);
  visibleAlbums = [];
  selectedGenre = "전체";
  genreFilters.innerHTML = "";
  albumGrid.innerHTML = "";

  searchEmpty.innerHTML = `
    <h3>해당하는 작품, 아티스트가 없습니다.</h3>
    <p>
      ${query
        ? `"${escapeHtml(query)}"와 일치하는 검색 결과가 없습니다.`
        : "다른 검색어를 입력해 주세요."}
    </p>
  `;

  searchEmpty.classList.remove("hidden");
}


async function searchCatalog(query) {
  const originalQuery = query.trim();

  if (!originalQuery) {
    return;
  }

  const convertedQuery = convertSearchQuery(originalQuery);
  const requestId = ++searchSequence;
  const queries = [...new Set([originalQuery, convertedQuery].filter(Boolean))];

  setCatalogLoading(true);
  renderArtistResults([]);
  resetSearchEmptyMessage();

  catalogTitle.textContent = "앨범";
  catalogStatus.textContent =
    "아티스트, 곡과 앨범을 검색하는 중입니다.";

  try {
    const appleTargets = [
      { query: originalQuery, country: "KR" },
      { query: convertedQuery, country: "KR" },
      { query: convertedQuery, country: "US" }
    ].filter((target, index, targets) => {
      const key = `${target.country}|${target.query}`;
      return (
        target.query &&
        targets.findIndex(item => `${item.country}|${item.query}` === key) === index
      );
    });

    const [
      musicBrainzArtistResults,
      musicBrainzAlbumResults,
      appleResults
    ] = await Promise.all([
      Promise.allSettled(
        queries.map(searchArtists)
      ),
      Promise.allSettled(
        queries.map(searchQuery => {
          return musicBrainzFetch("release-group", {
            query: buildMusicBrainzSearchQuery(searchQuery),
            limit: "30"
          });
        })
      ),
      Promise.allSettled(
        appleTargets.map(target => {
          return searchAppleSections(target.query, target.country);
        })
      )
    ]);

    if (requestId !== searchSequence) {
      return;
    }

    const musicBrainzArtists = musicBrainzArtistResults.flatMap(result => {
      return result.status === "fulfilled" ? result.value : [];
    });

    const musicBrainzAlbums = musicBrainzAlbumResults.flatMap(result => {
      return result.status === "fulfilled"
        ? (result.value["release-groups"] || []).map(normalizeMusicBrainzAlbum)
        : [];
    });

    const appleData = appleResults.flatMap(result => {
      return result.status === "fulfilled" ? [result.value] : [];
    });

    const appleArtists = appleData.flatMap(result => result.artists || []);
    const appleAlbums = appleData.flatMap(result => result.albums || []);
    const appleTracks = appleData.flatMap(result => result.tracks || []);

    const artists = dedupeSearchArtists([
      ...musicBrainzArtists,
      ...appleArtists
    ]).slice(0, 10);

    const tracks = dedupeSearchTracks(appleTracks).slice(0, 20);

    visibleAlbums = dedupeSearchAlbums([
      ...appleAlbums,
      ...musicBrainzAlbums
    ]).slice(0, 40);

    selectedGenre = "전체";
    renderArtistResults(artists, tracks, true);
    renderGenres();
    renderDiscover();

    const totalCount =
      artists.length +
      tracks.length +
      visibleAlbums.length;

    if (!totalCount) {
      showNoSearchResults(originalQuery);
      catalogStatus.textContent =
        `"${originalQuery}" 검색 결과가 없습니다.`;
      return;
    }

    searchEmpty.classList.add("hidden");
    catalogStatus.textContent =
      `아티스트 ${artists.length}명 · 곡 ${tracks.length}개 · 앨범 ${visibleAlbums.length}장을 찾았습니다.`;
  } catch (error) {
    if (requestId !== searchSequence) {
      return;
    }

    console.error("통합 검색 실패", error);

    const queryCandidates = queries.map(item => item.toLowerCase());
    renderArtistResults([]);

    visibleAlbums = catalogAlbums.filter(album => {
      const albumText =
        `${album.collectionName} ${album.artistName}`.toLowerCase();

      return queryCandidates.some(candidate => {
        return albumText.includes(candidate);
      });
    });

    selectedGenre = "전체";
    renderGenres();
    renderDiscover();

    if (!visibleAlbums.length) {
      showNoSearchResults(originalQuery);
      catalogStatus.textContent =
        "검색 서버에 연결하지 못했거나 일치하는 결과가 없습니다.";
    } else {
      catalogStatus.textContent =
        "온라인 검색에 실패하여 현재 추천 앨범에서 검색했습니다.";
    }
  } finally {
    if (requestId === searchSequence) {
      setCatalogLoading(false);
    }
  }
}


function jsonpAppleRequest(
  endpoint,
  params = {},
  timeout = 12000
) {
  return new Promise(
    (resolve, reject) => {
      const callbackName =
        `auditasteApple_${Date.now()}_` +
        Math.random()
          .toString(36)
          .slice(2);

      const url = new URL(
        `https://itunes.apple.com/${endpoint}`
      );

      Object.entries({
        ...params,
        callback: callbackName
      }).forEach(([key, value]) => {
        if (
          value !== undefined &&
          value !== null &&
          value !== ""
        ) {
          url.searchParams.set(
            key,
            String(value)
          );
        }
      });

      const script =
        document.createElement(
          "script"
        );

      let settled = false;

      const cleanup = () => {
        delete window[callbackName];
        script.remove();
      };

      const timer = setTimeout(() => {
        if (settled) {
          return;
        }

        settled = true;
        cleanup();

        reject(
          new Error(
            "Apple 음악 조회 시간이 초과되었습니다."
          )
        );
      }, timeout);

      window[callbackName] = data => {
        if (settled) {
          return;
        }

        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve(data);
      };

      script.onerror = () => {
        if (settled) {
          return;
        }

        settled = true;
        clearTimeout(timer);
        cleanup();

        reject(
          new Error(
            "Apple 음악 정보를 불러오지 못했습니다."
          )
        );
      };

      script.src = url.toString();
      document.body.appendChild(script);
    }
  );
}

function jsonpAppleLookup(
  collectionId,
  country = "KR"
) {
  return jsonpAppleRequest(
    "lookup",
    {
      id: collectionId,
      entity: "song",
      limit: "200",
      explicit: "Yes",
      country: country || "KR"
    }
  );
}

function jsonpAppleSearchAlbums(
  term,
  country = "KR",
  attribute = ""
) {
  return jsonpAppleRequest(
    "search",
    {
      term,
      media: "music",
      entity: "album",
      attribute,
      limit: "50",
      explicit: "Yes",
      country: country || "KR"
    }
  );
}

function jsonpAppleSearchTracks(
  term,
  country = "US"
) {
  return jsonpAppleRequest(
    "search",
    {
      term,
      media: "music",
      entity: "song",
      limit: "35",
      explicit: "Yes",
      country: country || "US"
    },
    6500
  );
}

function jsonpAppleSearchArtists(
  term,
  country = "KR"
) {
  return jsonpAppleRequest(
    "search",
    {
      term,
      media: "music",
      entity: "musicArtist",
      limit: "10",
      country,
      explicit: "Yes"
    }
  );
}

function normalizeAppleSearchArtist(item, country = "KR") {
  return {
    id: `apple:${item.artistId}`,
    appleArtistId: String(item.artistId || ""),
    source: "apple",
    name: item.artistName || "이름 없음",
    sortName: item.artistName || "",
    type: "Other",
    country,
    area: koreanGenreName(item.primaryGenreName),
    begin: "",
    end: "",
    ended: false,
    disambiguation: "Apple Music",
    aliases: [],
    score: 100,
    artistLinkUrl: item.artistLinkUrl || ""
  };
}


function normalizeAppleSearchAlbum(
  item,
  country = "KR"
) {
  const releaseDate =
    item.releaseDate || "";

  return {
    collectionId:
      String(
        item.collectionId || ""
      ),

    source: "apple",

    collectionName:
      item.collectionName ||
      "제목 없음",

    artistName:
      item.artistName ||
      "아티스트 정보 없음",

    artworkUrl:
      artwork(
        item.artworkUrl100 ||
        item.artworkUrl60,
        700
      ),

    releaseDate,

    year: releaseDate
      ? new Date(
          releaseDate
        ).getFullYear()
      : "",

    primaryGenreName:
      item.primaryGenreName ||
      "기타",

    trackCount:
      Number(
        item.trackCount || 0
      ),

    collectionViewUrl:
      item.collectionViewUrl ||
      "",

    copyright:
      item.copyright || "",

    collectionExplicitness:
      item.collectionExplicitness ||
      "notExplicit",

    storeCountry:
      country,

    musicBrainzReleaseGroupId:
      "",

    releaseType:
      Number(item.trackCount || 0) === 1
        ? "Single"
        : "Album",

    secondaryTypes: []
  };
}

function normalizeAppleSearchTrack(
  item
) {
  return {
    trackId:
      `apple:${item.trackId}`,

    collectionId:
      String(
        item.collectionId || ""
      ),

    source: "apple",

    trackName:
      item.trackName ||
      "제목 없음",

    artistName:
      item.artistName ||
      "아티스트 정보 없음",

    collectionName:
      item.collectionName ||
      "앨범 정보 없음",

    trackNumber:
      Number(
        item.trackNumber || 0
      ),

    discNumber:
      Number(
        item.discNumber || 1
      ),

    trackTimeMillis:
      Number(
        item.trackTimeMillis || 0
      ),

    previewUrl:
      item.previewUrl || "",

    trackViewUrl:
      item.trackViewUrl || "",

    artworkUrl:
      artwork(
        item.artworkUrl100 ||
        item.artworkUrl60,
        300
      ),

    primaryGenreName:
      item.primaryGenreName ||
      "기타"
  };
}

function dedupeSearchArtists(
  artists
) {
  const map = new Map();

  artists.forEach(artist => {
    const key =
      normalizeSearchAliasKey(
        artist.name
      );

    if (
      key &&
      !map.has(key)
    ) {
      map.set(
        key,
        artist
      );
    }
  });

  return [...map.values()];
}

function dedupeSearchAlbums(
  albums
) {
  const map = new Map();

  albums.forEach(album => {
    const key = [
      normalizeSearchAliasKey(
        album.artistName
      ),
      normalizeSearchAliasKey(
        album.collectionName
      )
    ].join("|");

    if (
      album.collectionId &&
      !map.has(key)
    ) {
      map.set(
        key,
        album
      );
    }
  });

  return [...map.values()];
}

function dedupeSearchTracks(
  tracks
) {
  const map = new Map();

  tracks.forEach(track => {
    const key = [
      normalizeSearchAliasKey(
        track.artistName
      ),
      normalizeSearchAliasKey(
        track.trackName
      ),
      normalizeSearchAliasKey(
        track.collectionName
      )
    ].join("|");

    if (
      track.trackId &&
      !map.has(key)
    ) {
      map.set(
        key,
        track
      );
    }
  });

  return [...map.values()];
}

async function searchAppleSections(query, country = "KR") {
  const [artistResult, albumResult, trackResult] =
    await Promise.allSettled([
      jsonpAppleSearchArtists(query, country),
      jsonpAppleSearchAlbums(query, country),
      jsonpAppleSearchTracks(query, country)
    ]);

  const artists =
    artistResult.status === "fulfilled"
      ? (artistResult.value.results || [])
          .filter(item => item.wrapperType === "artist" && item.artistId)
          .map(item => normalizeAppleSearchArtist(item, country))
      : [];

  const albums =
    albumResult.status === "fulfilled"
      ? (albumResult.value.results || [])
          .filter(item => item.wrapperType === "collection" && item.collectionId)
          .map(item => normalizeAppleSearchAlbum(item, country))
      : [];

  const tracks =
    trackResult.status === "fulfilled"
      ? (trackResult.value.results || [])
          .filter(item => {
            return (
              item.wrapperType === "track" &&
              item.kind === "song" &&
              item.trackId
            );
          })
          .map(normalizeAppleSearchTrack)
      : [];

  return {
    artists: dedupeSearchArtists(artists).slice(0, 8),
    albums: dedupeSearchAlbums(albums).slice(0, 30),
    tracks: dedupeSearchTracks(tracks).slice(0, 20)
  };
}


function normalizeAppleTrack(
  item,
  album
) {
  return {
    trackId:
      `apple:${item.trackId}`,

    trackName:
      item.trackName ||
      "제목 없음",

    artistName:
      item.artistName ||
      album.artistName,

    collectionName:
      item.collectionName ||
      album.collectionName,

    trackNumber:
      Number(
        item.trackNumber || 0
      ),

    discNumber:
      Number(
        item.discNumber || 1
      ),

    trackTimeMillis:
      Number(
        item.trackTimeMillis ||
        0
      ),

    previewUrl:
      item.previewUrl || "",

    trackViewUrl:
      item.trackViewUrl ||
      album.collectionViewUrl ||
      "",

    artworkUrl:
      artwork(
        item.artworkUrl100 ||
          album.artworkUrl,
        300
      ),

    primaryGenreName:
      item.primaryGenreName ||
      album.primaryGenreName
  };
}


function normalizeAppleMatchText(
  value
) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[‘’“”'\"]/g, "")
    .replace(/[\[(].*?[\])]/g, " ")
    .replace(
      /\b(remaster(?:ed)?|mono|stereo|deluxe|expanded|anniversary|edition|bonus|version)\b.*$/g,
      " "
    )
    .replace(/\bthe\b/g, " ")
    .replace(/[^a-z0-9가-힣]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function appleTokenSimilarity(
  first,
  second
) {
  const firstTokens = new Set(
    normalizeAppleMatchText(first)
      .split(" ")
      .filter(Boolean)
  );

  const secondTokens = new Set(
    normalizeAppleMatchText(second)
      .split(" ")
      .filter(Boolean)
  );

  if (
    !firstTokens.size ||
    !secondTokens.size
  ) {
    return 0;
  }

  let intersection = 0;

  firstTokens.forEach(token => {
    if (secondTokens.has(token)) {
      intersection += 1;
    }
  });

  return intersection /
    Math.max(
      firstTokens.size,
      secondTokens.size
    );
}

function scoreAppleAlbumCandidate(
  item,
  album
) {
  const wantedAlbum =
    normalizeAppleMatchText(
      album.collectionName
    );

  const candidateAlbum =
    normalizeAppleMatchText(
      item.collectionName
    );

  const wantedArtist =
    normalizeAppleMatchText(
      album.artistName
    );

  const candidateArtist =
    normalizeAppleMatchText(
      item.artistName
    );

  let score = 0;

  if (
    wantedAlbum &&
    candidateAlbum === wantedAlbum
  ) {
    score += 120;
  } else {
    score +=
      appleTokenSimilarity(
        wantedAlbum,
        candidateAlbum
      ) * 90;
  }

  if (
    wantedArtist &&
    candidateArtist === wantedArtist
  ) {
    score += 80;
  } else {
    score +=
      appleTokenSimilarity(
        wantedArtist,
        candidateArtist
      ) * 60;
  }

  const wantedYear =
    Number(album.year || 0);

  const candidateYear =
    item.releaseDate
      ? new Date(
          item.releaseDate
        ).getFullYear()
      : 0;

  if (
    wantedYear &&
    candidateYear
  ) {
    const difference =
      Math.abs(
        wantedYear -
        candidateYear
      );

    if (difference === 0) {
      score += 18;
    } else if (difference <= 1) {
      score += 12;
    } else if (difference <= 3) {
      score += 5;
    }
  }

  return score;
}

function chooseAppleAlbumCandidate(
  results,
  album
) {
  const albums = (
    Array.isArray(results)
      ? results
      : []
  )
    .filter(item => {
      return (
        item.wrapperType ===
          "collection" &&
        item.collectionType ===
          "Album" &&
        item.collectionId
      );
    })
    .map(item => {
      return {
        item,
        score:
          scoreAppleAlbumCandidate(
            item,
            album
          )
      };
    })
    .sort((a, b) => {
      return b.score - a.score;
    });

  if (
    !albums.length ||
    albums[0].score <
      APPLE_PREVIEW_MIN_ALBUM_SCORE
  ) {
    return null;
  }

  return albums[0].item;
}

function applePreviewCountriesForAlbum(
  album
) {
  const countries = [
    String(
      album.storeCountry || ""
    ).toUpperCase(),
    ...APPLE_PREVIEW_COUNTRIES
  ].filter(Boolean);

  return [...new Set(countries)];
}

async function findAppleAlbumCandidate(
  album,
  country
) {
  const cacheKey = [
    country,
    normalizeAppleMatchText(
      album.artistName
    ),
    normalizeAppleMatchText(
      album.collectionName
    )
  ].join("|");

  if (
    applePreviewAlbumCache.has(
      cacheKey
    )
  ) {
    return applePreviewAlbumCache.get(
      cacheKey
    );
  }

  const searches = [
    {
      term:
        `${album.artistName} ${album.collectionName}`,
      attribute: ""
    },
    {
      term: album.collectionName,
      attribute: "albumTerm"
    }
  ];

  let candidate = null;

  for (const search of searches) {
    try {
      const response =
        await jsonpAppleSearchAlbums(
          search.term,
          country,
          search.attribute
        );

      candidate =
        chooseAppleAlbumCandidate(
          response.results || [],
          album
        );

      if (candidate) {
        break;
      }
    } catch (error) {
      console.warn(
        `Apple ${country} 앨범 검색 실패`,
        error
      );
    }
  }

  applePreviewAlbumCache.set(
    cacheKey,
    candidate
  );

  return candidate;
}

function chooseAppleTrackMatch(
  track,
  appleTracks,
  usedTrackIds
) {
  const available =
    appleTracks.filter(item => {
      return (
        item.previewUrl &&
        !usedTrackIds.has(
          String(item.trackId)
        )
      );
    });

  if (!available.length) {
    return null;
  }

  const wantedTitle =
    normalizeAppleMatchText(
      track.trackName
    );

  const exactTitle =
    available.filter(item => {
      return (
        normalizeAppleMatchText(
          item.trackName
        ) === wantedTitle
      );
    });

  const exactPosition =
    exactTitle.find(item => {
      return (
        Number(item.trackNumber) ===
          Number(track.trackNumber) &&
        Number(item.discNumber || 1) ===
          Number(track.discNumber || 1)
      );
    });

  if (exactPosition) {
    return exactPosition;
  }

  if (exactTitle.length) {
    return exactTitle[0];
  }

  const samePosition =
    available.find(item => {
      const similarity =
        appleTokenSimilarity(
          track.trackName,
          item.trackName
        );

      return (
        Number(item.trackNumber) ===
          Number(track.trackNumber) &&
        Number(item.discNumber || 1) ===
          Number(track.discNumber || 1) &&
        similarity >= 0.55
      );
    });

  if (samePosition) {
    return samePosition;
  }

  const fuzzy = available
    .map(item => {
      return {
        item,
        score:
          appleTokenSimilarity(
            track.trackName,
            item.trackName
          )
      };
    })
    .sort((a, b) => {
      return b.score - a.score;
    })[0];

  return fuzzy?.score >= 0.86
    ? fuzzy.item
    : null;
}

function scoreAppleTrackSearchCandidate(
  item,
  track,
  album
) {
  if (!safeHttpUrl(item.previewUrl)) {
    return -Infinity;
  }

  const titleSimilarity =
    appleTokenSimilarity(
      track.trackName,
      item.trackName
    );

  const artistSimilarity =
    appleTokenSimilarity(
      track.artistName ||
        album.artistName,
      item.artistName
    );

  const albumSimilarity =
    appleTokenSimilarity(
      album.collectionName,
      item.collectionName
    );

  if (
    titleSimilarity < 0.72 ||
    artistSimilarity < 0.5
  ) {
    return -Infinity;
  }

  const wantedTitle =
    normalizeAppleMatchText(
      track.trackName
    );

  const candidateTitle =
    normalizeAppleMatchText(
      item.trackName
    );

  const wantedArtist =
    normalizeAppleMatchText(
      track.artistName ||
        album.artistName
    );

  const candidateArtist =
    normalizeAppleMatchText(
      item.artistName
    );

  let score = 0;

  score +=
    wantedTitle === candidateTitle
      ? 130
      : titleSimilarity * 100;

  score +=
    wantedArtist === candidateArtist
      ? 90
      : artistSimilarity * 70;

  score +=
    albumSimilarity >= 0.98
      ? 60
      : albumSimilarity * 45;

  if (
    Number(track.trackNumber) > 0 &&
    Number(item.trackNumber) ===
      Number(track.trackNumber)
  ) {
    score += 12;
  }

  const wantedDuration =
    Number(track.trackTimeMillis || 0);

  const candidateDuration =
    Number(item.trackTimeMillis || 0);

  if (
    wantedDuration > 0 &&
    candidateDuration > 0
  ) {
    const durationDifference =
      Math.abs(
        wantedDuration -
          candidateDuration
      );

    if (durationDifference <= 2500) {
      score += 22;
    } else if (durationDifference <= 6000) {
      score += 13;
    } else if (durationDifference <= 15000) {
      score += 5;
    } else if (durationDifference >= 45000) {
      score -= 30;
    }
  }

  return score;
}

function chooseAppleTrackSearchCandidate(
  results,
  track,
  album
) {
  const ranked =
    (Array.isArray(results)
      ? results
      : [])
      .filter(item => {
        return (
          item.wrapperType ===
            "track" &&
          item.kind === "song" &&
          item.trackId &&
          safeHttpUrl(
            item.previewUrl
          )
        );
      })
      .map(item => ({
        item,
        score:
          scoreAppleTrackSearchCandidate(
            item,
            track,
            album
          )
      }))
      .filter(candidate => {
        return Number.isFinite(
          candidate.score
        );
      })
      .sort((a, b) => {
        return b.score - a.score;
      });

  if (
    !ranked.length ||
    ranked[0].score <
      APPLE_TRACK_PREVIEW_MIN_SCORE
  ) {
    return null;
  }

  return ranked[0].item;
}

async function findAppleTrackPreview(
  track,
  album
) {
  const cacheKey = [
    normalizeAppleMatchText(
      track.artistName ||
        album.artistName
    ),
    normalizeAppleMatchText(
      track.trackName
    ),
    normalizeAppleMatchText(
      album.collectionName
    )
  ].join("|");

  if (
    applePreviewTrackSearchCache.has(
      cacheKey
    )
  ) {
    return applePreviewTrackSearchCache.get(
      cacheKey
    );
  }

  const artistName =
    track.artistName ||
    album.artistName;

  const searchTerms = [
    `${artistName} ${track.trackName}`,
    `${album.artistName} ${track.trackName}`
  ].filter((term, index, items) => {
    return (
      term.trim() &&
      items.indexOf(term) === index
    );
  });

  const countries = [
    "US",
    "GB",
    "CA",
    "AU",
    String(
      album.storeCountry || ""
    ).toUpperCase(),
    "KR",
    "JP"
  ].filter((country, index, items) => {
    return (
      country &&
      items.indexOf(country) === index
    );
  });

  const searchStartedAt = Date.now();

  for (const country of countries) {
    if (
      Date.now() - searchStartedAt >
      18000
    ) {
      break;
    }

    for (const term of searchTerms) {
      if (
        Date.now() - searchStartedAt >
        18000
      ) {
        break;
      }
      try {
        const response =
          await jsonpAppleSearchTracks(
            term,
            country
          );

        const candidate =
          chooseAppleTrackSearchCandidate(
            response.results || [],
            track,
            album
          );

        if (candidate) {
          const result = {
            candidate,
            country
          };

          applePreviewTrackSearchCache.set(
            cacheKey,
            result
          );

          return result;
        }
      } catch (error) {
        console.warn(
          `Apple ${country} 곡 검색 실패`,
          error
        );
      }
    }
  }

  applePreviewTrackSearchCache.set(
    cacheKey,
    null
  );

  return null;
}

async function mapWithConcurrency(
  items,
  concurrency,
  mapper
) {
  const results =
    new Array(items.length);

  let nextIndex = 0;

  const workers =
    Array.from(
      {
        length: Math.min(
          Math.max(1, concurrency),
          items.length
        )
      },
      async () => {
        while (true) {
          const index = nextIndex;
          nextIndex += 1;

          if (index >= items.length) {
            return;
          }

          try {
            results[index] =
              await mapper(
                items[index],
                index
              );
          } catch (error) {
            console.warn(
              "곡별 미리듣기 검색 실패",
              error
            );

            results[index] = null;
          }
        }
      }
    );

  await Promise.all(workers);
  return results;
}

async function enrichMissingTracksWithAppleSearch(
  tracks,
  album
) {
  const missingTracks =
    tracks
      .map((track, index) => ({
        track,
        index
      }))
      .filter(entry => {
        return !safeHttpUrl(
          entry.track.previewUrl
        );
      });

  if (!missingTracks.length) {
    return tracks;
  }

  const matches =
    await mapWithConcurrency(
      missingTracks,
      APPLE_TRACK_SEARCH_CONCURRENCY,
      entry => {
        return findAppleTrackPreview(
          entry.track,
          album
        );
      }
    );

  const enriched = [...tracks];

  missingTracks.forEach(
    (entry, resultIndex) => {
      const match =
        matches[resultIndex];

      if (!match?.candidate) {
        return;
      }

      enriched[entry.index] = {
        ...entry.track,
        previewUrl:
          match.candidate.previewUrl ||
          "",
        trackViewUrl:
          match.candidate.trackViewUrl ||
          entry.track.trackViewUrl,
        previewSource: "apple-search",
        previewCountry:
          match.country
      };
    }
  );

  return enriched;
}

function mergeApplePreviewsIntoTracks(
  tracks,
  appleTracks,
  country
) {
  const usedTrackIds = new Set();

  return tracks.map(track => {
    if (safeHttpUrl(track.previewUrl)) {
      return track;
    }

    const match =
      chooseAppleTrackMatch(
        track,
        appleTracks,
        usedTrackIds
      );

    if (!match) {
      return track;
    }

    usedTrackIds.add(
      String(match.trackId)
    );

    return {
      ...track,
      previewUrl:
        match.previewUrl || "",
      trackViewUrl:
        match.trackViewUrl ||
        track.trackViewUrl,
      previewSource: "apple",
      previewCountry: country
    };
  });
}

async function enrichTracksWithApplePreviews(
  tracks,
  album
) {
  if (!tracks.length) {
    return tracks;
  }

  let enriched = [...tracks];

  const initialPreviewCount =
    enriched.filter(track => {
      return safeHttpUrl(
        track.previewUrl
      );
    }).length;

  if (
    initialPreviewCount ===
    enriched.length
  ) {
    return enriched;
  }

  const countries =
    applePreviewCountriesForAlbum(
      album
    );

  for (const country of countries) {
    const missingCount =
      enriched.filter(track => {
        return !safeHttpUrl(
          track.previewUrl
        );
      }).length;

    if (!missingCount) {
      break;
    }

    const candidate =
      await findAppleAlbumCandidate(
        album,
        country
      );

    if (!candidate?.collectionId) {
      continue;
    }

    try {
      const response =
        await jsonpAppleLookup(
          candidate.collectionId,
          country
        );

      const appleTracks = (
        response.results || []
      ).filter(item => {
        return (
          item.wrapperType ===
            "track" &&
          item.kind === "song"
        );
      });

      enriched =
        mergeApplePreviewsIntoTracks(
          enriched,
          appleTracks,
          country
        );

      const previewCount =
        enriched.filter(track => {
          return safeHttpUrl(
            track.previewUrl
          );
        }).length;

      if (
        previewCount ===
          enriched.length
      ) {
        break;
      }
    } catch (error) {
      console.warn(
        `Apple ${country} 수록곡 미리듣기 조회 실패`,
        error
      );
    }
  }

  const stillMissing =
    enriched.some(track => {
      return !safeHttpUrl(
        track.previewUrl
      );
    });

  if (stillMissing) {
    enriched =
      await enrichMissingTracksWithAppleSearch(
        enriched,
        album
      );
  }

  return enriched;
}

function joinArtistCredits(
  credits
) {
  if (!Array.isArray(credits)) {
    return "";
  }

  return credits
    .map(credit => {
      const name =
        credit.name ||
        credit.artist?.name ||
        "";

      const joinphrase =
        credit.joinphrase ||
        "";

      return (
        name +
        joinphrase
      );
    })
    .join("")
    .trim();
}

async function findMusicBrainzReleaseGroup(
  album
) {
  if (
    album.musicBrainzReleaseGroupId
  ) {
    return (
      album.musicBrainzReleaseGroupId
    );
  }

  const title =
    album.collectionName.replace(
      /["\\]/g,
      " "
    );

  const artist =
    album.artistName.replace(
      /["\\]/g,
      " "
    );

  const query =
    `releasegroup:"${title}" ` +
    `AND artist:"${artist}"`;

  const data =
    await musicBrainzFetch(
      "release-group",
      {
        query,
        limit: "5"
      }
    );

  return (
    data["release-groups"]?.[0]
      ?.id || ""
  );
}

function chooseBestMusicBrainzRelease(
  releases
) {
  if (
    !Array.isArray(releases) ||
    !releases.length
  ) {
    return null;
  }

  const countryPriority = [
    "KR",
    "XW",
    "US",
    "GB",
    "JP"
  ];

  return [...releases].sort(
    (a, b) => {
      const aOfficial =
        a.status === "Official"
          ? 0
          : 1;

      const bOfficial =
        b.status === "Official"
          ? 0
          : 1;

      if (
        aOfficial !==
        bOfficial
      ) {
        return (
          aOfficial -
          bOfficial
        );
      }

      const aCountry =
        countryPriority.indexOf(
          a.country
        );

      const bCountry =
        countryPriority.indexOf(
          b.country
        );

      const aRank =
        aCountry === -1
          ? 999
          : aCountry;

      const bRank =
        bCountry === -1
          ? 999
          : bCountry;

      if (aRank !== bRank) {
        return aRank - bRank;
      }

      return String(
        a.date || "9999"
      ).localeCompare(
        String(
          b.date || "9999"
        )
      );
    }
  )[0];
}

async function loadTracksFromMusicBrainz(
  album
) {
  const releaseGroupId =
    await findMusicBrainzReleaseGroup(
      album
    );

  if (!releaseGroupId) {
    throw new Error(
      "MusicBrainz에서 이 앨범을 찾지 못했습니다."
    );
  }

  const releasesData =
    await musicBrainzFetch(
      "release",
      {
        "release-group":
          releaseGroupId,

        status:
          "official",

        limit:
          "20"
      }
    );

  const release =
    chooseBestMusicBrainzRelease(
      releasesData.releases || []
    );

  if (!release?.id) {
    throw new Error(
      "앨범 발매 정보를 찾지 못했습니다."
    );
  }

  const releaseData =
    await musicBrainzFetch(
      `release/${release.id}`,
      {
        inc:
          "recordings+artist-credits"
      }
    );

  const tracks = [];

  (
    releaseData.media || []
  ).forEach(
    (medium, mediumIndex) => {
      (
        medium.tracks || []
      ).forEach(
        (track, trackIndex) => {
          const recording =
            track.recording || {};

          const artistName =
            joinArtistCredits(
              recording[
                "artist-credit"
              ]
            ) ||
            joinArtistCredits(
              track[
                "artist-credit"
              ]
            ) ||
            album.artistName;

          const fallbackId =
            `${release.id}-` +
            `${mediumIndex}-` +
            `${trackIndex}`;

          tracks.push({
            trackId:
              `mb:${
                recording.id ||
                track.id ||
                fallbackId
              }`,

            trackName:
              recording.title ||
              track.title ||
              "제목 없음",

            artistName,

            collectionName:
              album.collectionName,

            trackNumber:
              Number(
                track.position ||
                track.number ||
                trackIndex + 1
              ),

            discNumber:
              Number(
                medium.position ||
                mediumIndex + 1
              ),

            trackTimeMillis:
              Number(
                track.length ||
                recording.length ||
                0
              ),

            previewUrl:
              "",

            trackViewUrl:
              recording.id
                ? `https://musicbrainz.org/recording/${recording.id}`
                : album.collectionViewUrl,

            artworkUrl:
              album.artworkUrl,

            primaryGenreName:
              album.primaryGenreName
          });
        }
      );
    }
  );

  return tracks;
}

async function loadAlbumTracks(
  album
) {
  let tracks = [];

  if (
    album.source === "apple"
  ) {
    try {
      const response =
        await jsonpAppleLookup(
          album.collectionId,
          album.storeCountry
        );

      tracks =
        (
          response.results || []
        )
          .filter(item => {
            return (
              item.wrapperType ===
                "track" &&
              item.kind === "song"
            );
          })
          .map(item => {
            return normalizeAppleTrack(
              item,
              album
            );
          });
    } catch (error) {
      console.warn(
        "Apple 수록곡 조회 실패, MusicBrainz로 전환합니다.",
        error
      );
    }
  }

  if (!tracks.length) {
    tracks =
      await loadTracksFromMusicBrainz(
        album
      );
  }

  try {
    return await enrichTracksWithApplePreviews(
      tracks,
      album
    );
  } catch (error) {
    console.warn(
      "Apple 미리듣기 보강 실패",
      error
    );

    return tracks;
  }
}

function setCatalogLoading(
  isLoading
) {
  catalogLoading.classList.toggle(
    "hidden",
    !isLoading
  );

  albumGrid.classList.toggle(
    "hidden",
    isLoading
  );

  if (isLoading) {
    searchEmpty.classList.add(
      "hidden"
    );
  }
}

function renderGenres() {
  const genres = [
    "전체",
    ...new Set(
      visibleAlbums
        .map(album => koreanGenreName(album.primaryGenreName))
        .filter(Boolean)
    )
  ];

  genreFilters.innerHTML = genres
    .map(genre => {
      const activeClass = genre === selectedGenre ? "active" : "";

      return `
        <button
          type="button"
          class="filter-chip ${activeClass}"
          data-genre="${escapeHtml(genre)}"
        >
          ${escapeHtml(genre)}
        </button>
      `;
    })
    .join("");

  genreFilters
    .querySelectorAll("[data-genre]")
    .forEach(button => {
      button.addEventListener("click", () => {
        selectedGenre = button.dataset.genre;
        renderGenres();
        renderDiscover();
      });
    });
}


function albumCard(album) {
  const savedRating =
    userData.albumRatings[
      album.collectionId
    ];

  const rating =
    savedRating?.score;

  const inWatchlist =
    Boolean(
      userData.watchlist[
        album.collectionId
      ]
    );

    const genreName =
    koreanGenreName(
      album.primaryGenreName
    );

  return `
    <article class="album-card">
      <div
        class="cover-wrap"
        data-open-album="${escapeHtml(album.collectionId)}"
        tabindex="0"
        role="button"
        aria-label="${escapeHtml(album.collectionName)} 상세 보기"
      >
        ${albumImageMarkup(
          album,
          "album-cover",
          `${album.collectionName} 앨범 커버`
        )}

        <span class="cover-label">
          ${escapeHtml(
            genreName
          )}
        </span>

        <button
          class="watchlist-button ${
            inWatchlist
              ? "active"
              : ""
          }"
          data-watchlist="${escapeHtml(album.collectionId)}"
          aria-label="보관함 토글"
        >
          ${inWatchlist ? "✓" : "+"}
        </button>
      </div>

      <div class="album-info">
        <h3>
          ${escapeHtml(
            album.collectionName
          )}
        </h3>

        <p>
          ${escapeHtml(
            album.artistName
          )}
        </p>

        <div class="album-meta">
          <span>
            ${
              album.year ||
              "연도 미상"
            }
            ·
            ${escapeHtml(
              genreName
            )}
          </span>

          <span class="user-rating">
            ${
              rating
                ? `내 평점 ${Number(rating).toFixed(1)}`
                : "미평가"
            }
          </span>
        </div>
      </div>
    </article>
  `;
}

function findStoredAlbum(
  id,
  albumsSource = []
) {
  return (
    albumsSource.find(album => {
      return (
        album.collectionId === id
      );
    }) ||

    userData.albumRatings[id]
      ?.album ||

    userData.watchlist[id] ||

    userData.reviews[id]
      ?.album
  );
}

function bindAlbumCards(
  container,
  albumsSource
) {
  container
    .querySelectorAll(
      "[data-open-album]"
    )
    .forEach(element => {
      const open = () => {
        const album =
          findStoredAlbum(
            element.dataset
              .openAlbum,
            albumsSource
          );

        if (album) {
          openAlbum(album);
        }
      };

      element.addEventListener(
        "click",
        event => {
          if (
            event.target.closest(
              "[data-watchlist]"
            )
          ) {
            return;
          }

          open();
        }
      );

      element.addEventListener(
        "keydown",
        event => {
          if (
            event.key === "Enter" ||
            event.key === " "
          ) {
            event.preventDefault();
            open();
          }
        }
      );
    });

  container
    .querySelectorAll(
      "[data-watchlist]"
    )
    .forEach(button => {
      button.addEventListener(
        "click",
        event => {
          event.stopPropagation();

          const album =
            findStoredAlbum(
              button.dataset
                .watchlist,
              albumsSource
            );

          if (album) {
            toggleWatchlist(
              album
            );
          }
        }
      );
    });
}

function renderDiscover() {
  const filtered = visibleAlbums.filter(album => {
    const genre = koreanGenreName(album.primaryGenreName);

    return selectedGenre === "전체" || genre === selectedGenre;
  });

  albumGrid.innerHTML = filtered
    .map(albumCard)
    .join("");

  const hasOtherSearchResults =
    artistSearchResults.length > 0 ||
    songSearchResults.length > 0;

  searchEmpty.classList.toggle(
    "hidden",
    filtered.length > 0 ||
      hasOtherSearchResults ||
      !catalogLoading.classList.contains("hidden")
  );

  bindAlbumCards(albumGrid, filtered);
}


async function toggleWatchlist(
  album
) {
  if (!requireAuth()) {
    return;
  }

  const id = album.collectionId;
  const currentlySaved = Boolean(userData.watchlist[id]);

  try {
    if (currentlySaved) {
      const { error } = await supabaseClient
        .from("watchlist")
        .delete()
        .eq("user_id", currentUser.id)
        .eq("album_id", id);

      if (error) {
        throw error;
      }

      delete userData.watchlist[id];
      showToast("보관함에서 삭제했습니다.");
    } else {
      const { error } = await supabaseClient
        .from("watchlist")
        .upsert({
          user_id: currentUser.id,
          album_id: id,
          album
        }, {
          onConflict: "user_id,album_id"
        });

      if (error) {
        throw error;
      }

      userData.watchlist[id] = album;
      showToast("보관함에 추가했습니다.");
    }

    updateAllViews();

    if (currentAlbum?.collectionId === id && albumDialog.open) {
      renderDialogShell(currentAlbum);
      renderTrackList(currentTracks);
    }
  } catch (error) {
    console.error("보관함 저장 실패", error);
    showToast("보관함을 저장하지 못했습니다.");
  }
}

async function openAlbum(album) {
  activeAudio.pause();
  playingTrackId = null;

  albumDialogBackArtist =
    currentArtist && artistDiscography.length > 0
      ? currentArtist
      : null;

  currentArtist = null;
  currentAlbum = album;
  currentTracks = [];

  renderDialogShell(album);

  if (!albumDialog.open) {
    albumDialog.showModal();
  }

  albumDialog.scrollTop = 0;
  document.body.style.overflow = "hidden";

  try {
    currentTracks = await loadAlbumTracks(album);
    renderTrackList(currentTracks);
  } catch (error) {
    console.error("수록곡 조회 실패", error);

    const root = document.querySelector("#trackListRoot");

    if (root) {
      root.innerHTML = `
        <div class="track-loading">
          수록곡을 불러오지 못했습니다.
          앨범 링크에서 수록곡을 확인해 주세요.
        </div>
      `;
    }
  }
}


function renderDialogShell(album) {
  const albumEntry = userData.albumRatings[album.collectionId];
  const currentRating = Number(albumEntry?.score || 0);
  const currentReview = userData.reviews[album.collectionId]?.body || "";
  const inWatchlist = Boolean(userData.watchlist[album.collectionId]);
  const genreName = koreanGenreName(album.primaryGenreName);
  const sourceText =
    album.source === "apple"
      ? "Apple Music 카탈로그"
      : "MusicBrainz 카탈로그";
  const safeCollectionViewUrl = safeHttpUrl(album.collectionViewUrl);

  dialogContent.innerHTML = `
    <div class="dialog-layout">
      <aside class="dialog-cover-column">
        ${albumImageMarkup(
          album,
          "dialog-cover",
          `${album.collectionName} 앨범 커버`
        )}

        <div class="dialog-side-info">
          <p>${album.year || "연도 미상"} · ${escapeHtml(genreName)}</p>
          <p>${sourceText}</p>

          ${safeCollectionViewUrl ? `
            <a
              class="store-link"
              href="${escapeHtml(safeCollectionViewUrl)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              앨범 정보 보기 ↗
            </a>
          ` : ""}
        </div>
      </aside>

      <section class="dialog-main">
        <button
          type="button"
          class="dialog-back-button"
          id="dialogBackButton"
          aria-label="이전 화면으로 돌아가기"
        >
          <span aria-hidden="true">←</span>
          <span>뒤로 가기</span>
        </button>

        <p class="eyebrow">${album.year || "MUSIC"} ALBUM</p>
        <h1>${escapeHtml(album.collectionName)}</h1>
        <p class="dialog-subtitle">${escapeHtml(album.artistName)}</p>

        <div class="tag-row">
          <span class="tag">${escapeHtml(genreName)}</span>
          ${album.collectionExplicitness === "explicit" ? `
            <span class="tag">Explicit</span>
          ` : ""}
        </div>

        <div class="rating-box">
          <h3>내 앨범 별점</h3>
          <p>0.5점 단위로 평가해 주세요.</p>

          <div class="rating-value-display">
            <strong id="dialogRatingValue">
              ${currentRating ? currentRating.toFixed(1) : "0.0"}
            </strong>
            <span>/ 5.0</span>
          </div>

          <input
            id="ratingSlider"
            class="rating-slider"
            type="range"
            min="0"
            max="5"
            step="0.5"
            value="${currentRating}"
          />

          <div class="rating-actions">
            <button type="button" class="primary-button" id="saveRating">
              별점 저장
            </button>

            <button
              type="button"
              class="secondary-button ${inWatchlist ? "active" : ""}"
              id="dialogWatchlist"
            >
              ${inWatchlist ? "✓ 보관 중" : "+ 듣고 싶어요"}
            </button>

            ${currentRating ? `
              <button type="button" class="danger-button" id="removeRating">
                평가 삭제
              </button>
            ` : ""}
          </div>
        </div>

        <div class="review-form">
          <h3>내 앨범 리뷰</h3>

          <textarea
            id="reviewText"
            maxlength="1500"
            placeholder="이 앨범에 대한 후기를 작성해 주세요."
          >${escapeHtml(currentReview)}</textarea>

          <div class="rating-actions">
            <button type="button" class="primary-button" id="saveReview">
              리뷰 저장
            </button>

            ${currentReview ? `
              <button type="button" class="danger-button" id="removeReview">
                리뷰 삭제
              </button>
            ` : ""}
          </div>
        </div>

        <section class="album-community-section">
          <div class="track-section-head">
            <h2>다른 사용자의 리뷰</h2>
            <span class="eyebrow">COMMUNITY</span>
          </div>

          <div id="albumCommunityReviews" class="album-community-list">
            리뷰를 불러오는 중입니다.
          </div>
        </section>

        <section class="track-section">
          <div class="track-section-head">
            <h2>수록곡</h2>
            <span class="eyebrow" id="previewCoverageStatus">
              미리듣기 확인 중 · 곡별 1–5점 평가
            </span>
          </div>

          <div id="trackListRoot" class="track-list">
            <div class="track-loading">
              해당 앨범의 수록곡을 불러오는 중입니다.
            </div>
          </div>
        </section>
      </section>
    </div>
  `;

  bindDialogControls(album);
  loadAlbumCommunityReviews(album);
}


function bindDialogControls(album) {
  const dialogBackButton =
    dialogContent.querySelector("#dialogBackButton");

  if (dialogBackButton) {
    dialogBackButton.addEventListener("click", () => {
      activeAudio.pause();
      playingTrackId = null;

      if (albumDialogBackArtist) {
        const artist = albumDialogBackArtist;

        albumDialogBackArtist = null;
        currentArtist = artist;
        currentAlbum = null;
        currentTracks = [];

        renderArtistDiscographyDialog(artist);

        albumDialog.scrollTop = 0;
        return;
      }

      closeDialog();
    });
  }

  const slider =
    dialogContent.querySelector("#ratingSlider");

  const value =
    dialogContent.querySelector("#dialogRatingValue");

  slider.addEventListener("input", () => {
    value.textContent =
      Number(slider.value).toFixed(1);
  });

  dialogContent
    .querySelector("#saveRating")
    .addEventListener("click", async () => {
      const rating = Number(slider.value);

      if (rating <= 0) {
        showToast("0.5점 이상을 선택해 주세요.");
        return;
      }

      try {
        const saved =
          await upsertAlbumRating(album, rating);

        if (!saved) {
          return;
        }

        showToast("앨범 별점을 저장했습니다.");

        renderDialogShell(album);
        renderTrackList(currentTracks);
      } catch (error) {
        console.error(
          "앨범 별점 저장 실패",
          error
        );

        showToast(
          "앨범 별점을 저장하지 못했습니다."
        );
      }
    });

  dialogContent
    .querySelector("#dialogWatchlist")
    .addEventListener("click", () => {
      toggleWatchlist(album);
    });

  dialogContent
    .querySelector("#saveReview")
    .addEventListener("click", async () => {
      const body =
        dialogContent
          .querySelector("#reviewText")
          .value
          .trim();

      if (!body) {
        showToast("리뷰 내용을 입력해 주세요.");
        return;
      }

      try {
        const saved =
          await upsertReview(album, body);

        if (!saved) {
          return;
        }

        showToast("앨범 리뷰를 저장했습니다.");

        renderDialogShell(album);
        renderTrackList(currentTracks);
      } catch (error) {
        console.error(
          "리뷰 저장 실패",
          error
        );

        showToast(
          "리뷰를 저장하지 못했습니다."
        );
      }
    });

  const removeRating =
    dialogContent.querySelector("#removeRating");

  if (removeRating) {
    removeRating.addEventListener(
      "click",
      async () => {
        try {
          const removed =
            await deleteAlbumRating(album);

          if (!removed) {
            return;
          }

          showToast("앨범 평가를 삭제했습니다.");

          renderDialogShell(album);
          renderTrackList(currentTracks);
        } catch (error) {
          console.error(
            "앨범 평가 삭제 실패",
            error
          );

          showToast(
            "앨범 평가를 삭제하지 못했습니다."
          );
        }
      }
    );
  }

  const removeReview =
    dialogContent.querySelector("#removeReview");

  if (removeReview) {
    removeReview.addEventListener(
      "click",
      async () => {
        try {
          const removed =
            await deleteReview(album);

          if (!removed) {
            return;
          }

          showToast("리뷰를 삭제했습니다.");

          renderDialogShell(album);
          renderTrackList(currentTracks);
        } catch (error) {
          console.error(
            "리뷰 삭제 실패",
            error
          );

          showToast(
            "리뷰를 삭제하지 못했습니다."
          );
        }
      }
    );
  }
}

function renderTrackList(
  tracks
) {
  const root =
    document.querySelector(
      "#trackListRoot"
    );

  if (!root) {
    return;
  }

  const previewStatus =
    document.querySelector(
      "#previewCoverageStatus"
    );

  if (!tracks.length) {
    if (previewStatus) {
      previewStatus.textContent =
        "표시할 수록곡 없음";
    }

    root.innerHTML = `
      <div class="track-loading">
        표시할 수록곡이 없습니다.
      </div>
    `;

    return;
  }

  const previewTracks =
    tracks.filter(track => {
      return Boolean(
        safeHttpUrl(
          track.previewUrl
        )
      );
    });

  const previewCount =
    previewTracks.length;

  if (previewStatus) {
    previewStatus.textContent =
      previewCount
        ? `공식 미리듣기 ${previewCount}/${tracks.length}곡 · 곡별 1–5점 평가`
        : "공식 미리듣기 제공 없음 · 곡별 1–5점 평가";
  }

  const appleStoreUrl =
    previewTracks
      .map(track => {
        return safeHttpUrl(
          track.trackViewUrl
        );
      })
      .find(Boolean) || "";

  const previewNotice =
    previewCount
      ? `
        <div class="preview-notice">
          <span>
            미리듣기는 Apple에서 제공하며 스트리밍으로만 재생됩니다. 누락된 곡은 곡별 검색으로 한 번 더 확인합니다.
          </span>

          ${
            appleStoreUrl
              ? `
                <a
                  href="${escapeHtml(appleStoreUrl)}"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Apple에서 열기 ↗
                </a>
              `
              : ""
          }
        </div>
      `
      : `
        <div class="preview-notice unavailable">
          이 앨범은 확인한 Apple 국가 스토어와 곡별 검색에서도 공식 미리듣기를 제공하지 않습니다.
        </div>
      `;

  root.innerHTML =
    previewNotice +
    tracks
      .map(track => {
        const saved =
          userData.trackRatings[
            track.trackId
          ];

        const score =
          Number(
            saved?.score || 0
          );

        const playing =
          playingTrackId ===
            track.trackId &&
          !activeAudio.paused;

        return `
          <article class="track-row">
            <span class="track-number">
              ${
                track.trackNumber ||
                "—"
              }
            </span>

            <button
              class="preview-button"
              data-preview-track="${escapeHtml(track.trackId)}"
              ${
                track.previewUrl
                  ? ""
                  : "disabled"
              }
              aria-label="${
                track.previewUrl
                  ? "미리듣기 재생"
                  : "미리듣기 없음"
              }"
              title="${
                track.previewUrl
                  ? "30초 미리듣기"
                  : "미리듣기 없음"
              }"
            >
              ${
                playing
                  ? "Ⅱ"
                  : "▶"
              }
            </button>

            <div class="track-title">
              <strong>
                ${escapeHtml(
                  track.trackName
                )}
              </strong>

              <span>
                ${escapeHtml(
                  track.artistName
                )}
              </span>
            </div>

            <span class="track-duration">
              ${formatDuration(
                track.trackTimeMillis
              )}
            </span>

            <div
              class="track-rating"
              aria-label="곡 별점"
            >
              ${[1, 2, 3, 4, 5]
                .map(star => {
                  const active =
                    star <= score
                      ? "active"
                      : "";

                  return `
                    <button
                      class="star-button ${active}"
                      data-track-rate="${escapeHtml(track.trackId)}"
                      data-score="${star}"
                      aria-label="${star}점"
                    >
                      ★
                    </button>
                  `;
                })
                .join("")}

              ${
                score
                  ? `
                    <button
                      class="clear-track-rating"
                      data-clear-track="${escapeHtml(track.trackId)}"
                    >
                      삭제
                    </button>
                  `
                  : ""
              }
            </div>
          </article>
        `;
      })
      .join("");

  root
    .querySelectorAll(
      "[data-preview-track]"
    )
    .forEach(button => {
      button.addEventListener(
        "click",
        () => {
          const track =
            tracks.find(item => {
              return (
                item.trackId ===
                button.dataset
                  .previewTrack
              );
            });

          if (track) {
            togglePreview(track);
          }
        }
      );
    });

  root
    .querySelectorAll("[data-track-rate]")
    .forEach(button => {
      button.addEventListener("click", async () => {
        const track = tracks.find(item => {
          return item.trackId === button.dataset.trackRate;
        });

        if (!track) {
          return;
        }

        try {
          const saved = await upsertTrackRating(
            track,
            Number(button.dataset.score)
          );

          if (!saved) {
            return;
          }

          showToast(`"${track.trackName}" 곡 평점을 저장했습니다.`);
          renderTrackList(tracks);
        } catch (error) {
          console.error("곡 평점 저장 실패", error);
          showToast("곡 평점을 저장하지 못했습니다.");
        }
      });
    });

  root
    .querySelectorAll("[data-clear-track]")
    .forEach(button => {
      button.addEventListener("click", async () => {
        try {
          const removed = await deleteTrackRating(
            button.dataset.clearTrack
          );

          if (!removed) {
            return;
          }

          showToast("곡 평가를 삭제했습니다.");
          renderTrackList(tracks);
        } catch (error) {
          console.error("곡 평점 삭제 실패", error);
          showToast("곡 평점을 삭제하지 못했습니다.");
        }
      });
    });
}

function togglePreview(track) {
  const previewUrl = safeHttpUrl(track.previewUrl);

  if (!previewUrl) {
    return;
  }

  if (
    playingTrackId ===
      track.trackId &&
    !activeAudio.paused
  ) {
    activeAudio.pause();

    renderTrackList(
      currentTracks
    );

    return;
  }

  activeAudio.pause();

  activeAudio.src =
    previewUrl;

  activeAudio.currentTime =
    0;

  playingTrackId =
    track.trackId;

  activeAudio
    .play()
    .then(() => {
      renderTrackList(
        currentTracks
      );
    })
    .catch(() => {
      showToast(
        "미리듣기를 재생하지 못했습니다."
      );
    });
}

activeAudio.addEventListener("ended", () => {
  playingTrackId = null;
  renderTrackList(currentTracks);
  refreshSearchTrackButtons();
});


activeAudio.addEventListener("pause", () => {
  if (!activeAudio.ended) {
    renderTrackList(currentTracks);
    refreshSearchTrackButtons();
  }
});


function formatDuration(
  milliseconds
) {
  if (!milliseconds) {
    return "";
  }

  const totalSeconds =
    Math.round(
      milliseconds / 1000
    );

  const minutes =
    Math.floor(
      totalSeconds / 60
    );

  const seconds =
    String(
      totalSeconds % 60
    ).padStart(2, "0");

  return (
    `${minutes}:${seconds}`
  );
}

function closeDialog() {
  activeAudio.pause();
  playingTrackId = null;
  albumDialogBackArtist = null;

  if (albumDialog.open) {
    albumDialog.close();
  }

  currentAlbum = null;
  currentArtist = null;
  currentTracks = [];
  artistDiscography = [];
  selectedArtistReleaseType = "전체";

  document.body.style.overflow = "";
}


dialogClose.addEventListener(
  "click",
  closeDialog
);

albumDialog.addEventListener(
  "click",
  event => {
    if (
      event.target ===
      albumDialog
    ) {
      closeDialog();
    }
  }
);

albumDialog.addEventListener(
  "cancel",
  event => {
    event.preventDefault();
    closeDialog();
  }
);

function renderLibrary() {
  const albumRoot =
    document.querySelector(
      "#libraryAlbumGrid"
    );

  const trackRoot =
    document.querySelector(
      "#libraryTrackGrid"
    );

  const empty =
    document.querySelector(
      "#libraryEmpty"
    );

  albumRoot.innerHTML = "";
  trackRoot.innerHTML = "";

  if (!currentUser) {
    albumRoot.classList.add("hidden");
    trackRoot.classList.add("hidden");
    empty.classList.remove("hidden");
    empty.innerHTML = `
      <h3>로그인이 필요합니다.</h3>
      <button type="button" class="primary-button" id="libraryLoginButton">
        로그인하기
      </button>
    `;

    document
      .querySelector("#libraryLoginButton")
      ?.addEventListener("click", () => openAuthDialog());
    return;
  }

  empty.innerHTML = `
    <h3>아직 비어 있습니다.</h3>
    <p>앨범을 평가하거나 보관해 보세요.</p>
  `;

  albumRoot.classList.remove(
    "hidden"
  );

  trackRoot.classList.add(
    "hidden"
  );

  if (
    currentLibraryTab ===
    "ratedAlbums"
  ) {
    const entries =
      Object.values(
        userData.albumRatings
      ).sort((a, b) => {
        return (
          b.score -
          a.score
        );
      });

    const albums =
      entries.map(entry => {
        return entry.album;
      });

    albumRoot.innerHTML =
      albums
        .map(albumCard)
        .join("");

    bindAlbumCards(
      albumRoot,
      albums
    );

    empty.classList.toggle(
      "hidden",
      albums.length > 0
    );

    return;
  }

  if (
    currentLibraryTab ===
    "watchlist"
  ) {
    const albums =
      Object.values(
        userData.watchlist
      );

    albumRoot.innerHTML =
      albums
        .map(albumCard)
        .join("");

    bindAlbumCards(
      albumRoot,
      albums
    );

    empty.classList.toggle(
      "hidden",
      albums.length > 0
    );

    return;
  }

  const tracks =
    Object.values(
      userData.trackRatings
    ).sort((a, b) => {
      return (
        b.score -
        a.score
      );
    });

  albumRoot.classList.add(
    "hidden"
  );

  trackRoot.classList.remove(
    "hidden"
  );

  trackRoot.innerHTML =
    tracks
      .map(entry => {
        const image =
          safeHttpUrl(entry.track.artworkUrl) ||
          placeholderCover();

        return `
          <article class="library-track-card">
            <img
              src="${escapeHtml(image)}"
              alt=""
              draggable="false"
              onerror="this.onerror=null;this.src='${placeholderCover()}'"
            />

            <div>
              <h3>
                ${escapeHtml(
                  entry.track
                    .trackName
                )}
              </h3>

              <p>
                ${escapeHtml(
                  entry.track
                    .artistName
                )}
                ·
                ${escapeHtml(
                  entry.track
                    .collectionName
                )}
              </p>
            </div>

            <strong>
              ★ ${entry.score}
            </strong>
          </article>
        `;
      })
      .join("");

  empty.classList.toggle(
    "hidden",
    tracks.length > 0
  );
}

function renderProfile() {
  renderAuthState();

  const albumEntries =
    Object.values(
      userData.albumRatings
    );

  const trackEntries =
    Object.values(
      userData.trackRatings
    );

  const reviewEntries =
    Object.values(
      userData.reviews
    );

  const ratings =
    albumEntries.map(
      entry => {
        return Number(
          entry.score
        );
      }
    );

  const average =
    ratings.length
      ? ratings.reduce(
          (sum, score) => {
            return (
              sum + score
            );
          },
          0
        ) /
        ratings.length
      : 0;

  document.querySelector(
    "#ratedAlbumCount"
  ).textContent =
    albumEntries.length;

  document.querySelector(
    "#ratedTrackCount"
  ).textContent =
    trackEntries.length;

  document.querySelector(
    "#averageRating"
  ).textContent =
    average.toFixed(1);

  document.querySelector(
    "#reviewCount"
  ).textContent =
    reviewEntries.length;

  document.querySelector(
    "#watchlistCount"
  ).textContent =
    Object.keys(
      userData.watchlist
    ).length;

  document.querySelector(
    "#heroAverage"
  ).textContent =
    average.toFixed(1);

  document.querySelector(
    "#profileSummary"
  ).textContent =
    !currentUser
      ? "로그인하면 평가와 리뷰가 여러 기기에서 동기화됩니다."
      : albumEntries.length || trackEntries.length
        ? `앨범 ${albumEntries.length}장과 곡 ${trackEntries.length}개를 평가했습니다.`
        : "아직 평가 기록이 없습니다.";

  renderHeroBars(ratings);

  renderRatingDistribution(
    ratings
  );

  renderGenreStats(
    albumEntries
  );

  renderRecentReviews(
    reviewEntries
  );
}

function renderHeroBars(
  ratings
) {
  const root =
    document.querySelector(
      "#heroBars"
    );

  const bins = [
    0,
    0,
    0,
    0,
    0
  ];

  ratings.forEach(score => {
    const index =
      Math.max(
        0,
        Math.min(
          4,
          Math.ceil(score) - 1
        )
      );

    bins[index] += 1;
  });

  const max =
    Math.max(
      ...bins,
      1
    );

  root.innerHTML =
    bins
      .map(count => {
        const height =
          8 +
          (count / max) *
            64;

        return `
          <span
            class="mini-bar"
            style="height:${height}px"
          ></span>
        `;
      })
      .join("");
}

function renderRatingDistribution(
  ratings
) {
  const root =
    document.querySelector(
      "#ratingDistribution"
    );

  const bins = [
    0,
    0,
    0,
    0,
    0
  ];

  ratings.forEach(score => {
    const index =
      Math.max(
        0,
        Math.min(
          4,
          Math.ceil(score) - 1
        )
      );

    bins[index] += 1;
  });

  const max =
    Math.max(
      ...bins,
      1
    );

  root.innerHTML =
    [...bins]
      .reverse()
      .map(
        (count, index) => {
          const score =
            5 - index;

          const width =
            (count / max) *
            100;

          return `
            <div class="rating-row">
              <span>
                ${score}점대
              </span>

              <div class="rating-track">
                <div
                  class="rating-fill"
                  style="width:${width}%"
                ></div>
              </div>

              <strong>
                ${count}
              </strong>
            </div>
          `;
        }
      )
      .join("");
}

function renderGenreStats(albumEntries) {
  const counts = {};

  albumEntries.forEach(entry => {
    const genre = koreanGenreName(entry.album?.primaryGenreName);
    counts[genre] = (counts[genre] || 0) + 1;
  });

  const sorted = Object.entries(counts)
    .sort((first, second) => second[1] - first[1]);

  const root = document.querySelector("#genreStats");

  root.innerHTML = sorted.length
    ? sorted
        .map(([genre, count]) => {
          return `
            <span class="genre-pill">
              ${escapeHtml(genre)} · ${count}
            </span>
          `;
        })
        .join("")
    : `
        <p>앨범 평가가 쌓이면 장르 통계가 나타납니다.</p>
      `;
}


function renderRecentReviews(
  reviewEntries
) {
  const root =
    document.querySelector(
      "#recentReviews"
    );

  const entries =
    [...reviewEntries].sort(
      (a, b) => {
        return (
          b.updatedAt -
          a.updatedAt
        );
      }
    );

  root.innerHTML =
    entries.length
      ? entries
          .map(entry => {
            const rating =
              userData
                .albumRatings[
                  entry.album
                    .collectionId
                ]?.score;

            return `
              <article class="review-item">
                ${albumImageMarkup(
                  entry.album,
                  "review-thumb",
                  ""
                )}

                <div>
                  <h3>
                    ${escapeHtml(
                      entry.album
                        .collectionName
                    )}
                    ·
                    ${escapeHtml(
                      entry.album
                        .artistName
                    )}
                  </h3>

                  <p>
                    ${escapeHtml(
                      entry.body
                    )}
                  </p>
                </div>

                <span class="review-score">
                  ${
                    rating
                      ? `★ ${Number(rating).toFixed(1)}`
                      : "리뷰"
                  }
                </span>
              </article>
            `;
          })
          .join("")
      : `
          <div class="empty-state">
            <h3>
              아직 리뷰가 없습니다.
            </h3>

            <p>
              앨범 상세 화면에서 첫 리뷰를 작성해 보세요.
            </p>
          </div>
        `;
}

function setView(viewName) {
  document
    .querySelectorAll(".view")
    .forEach(view => {
      view.classList.remove(
        "active"
      );
    });

  document
    .querySelector(
      `#${viewName}View`
    )
    .classList.add(
      "active"
    );

  document
    .querySelectorAll(
      ".nav-link"
    )
    .forEach(link => {
      link.classList.toggle(
        "active",
        link.dataset.view ===
          viewName
      );
    });

  if (
    viewName === "library"
  ) {
    renderLibrary();
  }

  if (
    viewName === "profile"
  ) {
    renderProfile();
  }

  if (
    viewName === "community"
  ) {
    loadCommunityReviews();
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

function updateAllViews() {
  renderDiscover();
  renderLibrary();
  renderProfile();
}

homeLogo?.addEventListener("click", event => {
  event.preventDefault();

  clearTimeout(searchTimer);
  searchSequence += 1;

  globalSearch.value = "";
  renderArtistResults([]);

  visibleAlbums = catalogAlbums;
  selectedGenre = "전체";

  catalogTitle.textContent =
    "장르별 추천 앨범";

  catalogStatus.textContent =
    catalogAlbums.length
      ? `${catalogAlbums.length}장의 실제 앨범을 불러왔습니다.`
      : "실제 음악 카탈로그를 불러오는 중입니다.";

  resetSearchEmptyMessage();
  renderGenres();
  renderDiscover();
  setView("discover");

  window.history.replaceState(
    null,
    "",
    "/"
  );
});

document
  .querySelectorAll(
    ".nav-link"
  )
  .forEach(button => {
    button.addEventListener(
      "click",
      () => {
        setView(
          button.dataset.view
        );
      }
    );
  });

profileShortcut.addEventListener("click", () => {
  if (currentUser) {
    setView("profile");
  } else {
    openAuthDialog();
  }
});

document
  .querySelectorAll(
    ".library-tab"
  )
  .forEach(button => {
    button.addEventListener(
      "click",
      () => {
        currentLibraryTab =
          button.dataset.library;

        document
          .querySelectorAll(
            ".library-tab"
          )
          .forEach(tab => {
            tab.classList.toggle(
              "active",
              tab === button
            );
          });

        renderLibrary();
      }
    );
  });

globalSearch.addEventListener("input", () => {
  clearTimeout(searchTimer);

  const query = globalSearch.value.trim();
  setView("discover");
  searchSequence += 1;

  if (!query) {
    renderArtistResults([]);
    visibleAlbums = catalogAlbums;
    selectedGenre = "전체";
    catalogTitle.textContent = "장르별 추천 앨범";
    catalogStatus.textContent = catalogAlbums.length
      ? `${catalogAlbums.length}장의 실제 앨범을 불러왔습니다.`
      : "실제 음악 카탈로그를 불러오는 중입니다.";

    resetSearchEmptyMessage();
    setCatalogLoading(false);
    renderGenres();
    renderDiscover();
    searchEmpty.classList.add("hidden");
    return;
  }

  renderArtistResults([]);
  visibleAlbums = [];
  selectedGenre = "전체";
  genreFilters.innerHTML = "";
  albumGrid.innerHTML = "";
  resetSearchEmptyMessage();
  searchEmpty.classList.add("hidden");

  catalogTitle.textContent = `"${query}" 검색 결과`;
  catalogStatus.textContent =
    "아티스트, 곡과 앨범을 검색하는 중입니다.";
  setCatalogLoading(true);

  searchTimer = window.setTimeout(() => {
    searchCatalog(query);
  }, 600);
});


reloadCatalogButton
  .addEventListener(
    "click",
    async () => {
      if (
        reloadCatalogButton
          .disabled
      ) {
        return;
      }

      reloadCatalogButton
        .disabled = true;

      reloadCatalogButton
        .textContent =
          "새 앨범을 찾는 중...";

      globalSearch.value =
        "";

      searchSequence += 1;
      renderArtistResults([]);

      localStorage.removeItem(
        CATALOG_CACHE_KEY
      );

      try {
        await loadDiscoveryCatalog(
          true
        );
      } finally {
        reloadCatalogButton
          .disabled = false;

        reloadCatalogButton
          .textContent =
            "새로운 앨범";
      }
    }
  );

document
  .querySelectorAll("[data-auth-mode]")
  .forEach(button => {
    button.addEventListener("click", () => {
      setAuthMode(button.dataset.authMode);
    });
  });

authDialogClose.addEventListener("click", closeAuthDialog);
authDialog.addEventListener("click", event => {
  if (event.target === authDialog) {
    closeAuthDialog();
  }
});

authButton.addEventListener("click", async () => {
  if (!backendConfigured) {
    setupNotice.classList.remove("hidden");
    showToast("Supabase 연결 설정이 필요합니다.");
    return;
  }

  if (!currentUser) {
    setAuthMode("login");
    openAuthDialog();
    return;
  }

  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    showToast("로그아웃하지 못했습니다.");
    return;
  }

  showToast("로그아웃했습니다.");
  setView("discover");
});

authDisplayName.addEventListener("input", () => {
  const currentValue = normalizeDisplayName(authDisplayName.value);

  if (currentValue !== checkedNickname || !nicknameAvailable) {
    resetNicknameCheck();
  }
});

nicknameCheckButton.addEventListener("click", checkNicknameAvailability);

authForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!backendConfigured || !supabaseClient) {
    showToast("Supabase 연결 설정이 필요합니다.");
    return;
  }

  const email = authEmail.value.trim();
  const password = authPassword.value;
  const displayName = normalizeDisplayName(authDisplayName.value);

  if (!email || !password) {
    showToast("이메일과 비밀번호를 입력해 주세요.");
    return;
  }

  if (authMode === "signup") {
    const validationError = validateDisplayName(displayName);

    if (validationError) {
      setNicknameCheckMessage(validationError, "error");
      return;
    }

    if (!nicknameAvailable || checkedNickname !== displayName) {
      setNicknameCheckMessage("닉네임 중복 확인을 먼저 완료해 주세요.", "error");
      return;
    }
  }

  authSubmit.disabled = true;
  authSubmit.textContent = authMode === "signup"
    ? "계정을 만드는 중..."
    : "로그인 중...";

  try {
    if (authMode === "signup") {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayName
          }
        }
      });

      if (error) {
        throw error;
      }

      if (!data.session) {
        setAuthMode("login");
        authMessage.textContent =
          "가입 확인 이메일을 보냈습니다. 이메일 인증 후 로그인해 주세요.";
        return;
      }

      closeAuthDialog();
      showToast("회원가입을 완료했습니다.");
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        throw error;
      }

      closeAuthDialog();
      showToast("로그인했습니다.");
    }

    authForm.reset();
  } catch (error) {
    console.error("인증 실패", error);
    authMessage.textContent = friendlyAuthError(error);

    if (authMode === "signup") {
      resetNicknameCheck("닉네임을 다시 확인해 주세요.");
    }
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent = authMode === "signup"
      ? "계정 만들기"
      : "로그인";
  }
});

refreshCommunityButton.addEventListener("click", loadCommunityReviews);

function openLibraryTab(tabName) {
  currentLibraryTab = tabName;

  document
    .querySelectorAll(".library-tab")
    .forEach(tab => {
      tab.classList.toggle(
        "active",
        tab.dataset.library === tabName
      );
    });

  setView("library");
}

function bindProfileLibraryShortcuts() {
  const shortcuts = [
    ["#ratedAlbumCount", "ratedAlbums", "평가한 앨범 보기"],
    ["#ratedTrackCount", "ratedTracks", "평가한 곡 보기"],
    ["#watchlistCount", "watchlist", "보관한 앨범 보기"]
  ];

  shortcuts.forEach(([selector, tabName, label]) => {
    const card = document.querySelector(selector)?.closest(".stat-card");

    if (!card) {
      return;
    }

    card.dataset.openLibrary = tabName;
    card.classList.add("stat-card-link");
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-label", label);
  });
}

document.addEventListener("click", event => {
  const card = event.target.closest("[data-open-library]");

  if (card) {
    openLibraryTab(card.dataset.openLibrary);
  }
});

document.addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") {
    return;
  }

  const card = event.target.closest("[data-open-library]");

  if (!card) {
    return;
  }

  event.preventDefault();
  openLibraryTab(card.dataset.openLibrary);
});


async function bootstrap() {
  setAuthMode("login");
  bindProfileLibraryShortcuts();
  renderAuthState();
  renderProfile();
  renderLibrary();

  await Promise.allSettled([
    initializeSupabase(),
    loadDiscoveryCatalog()
  ]);
}


bootstrap();