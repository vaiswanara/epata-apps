import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Search,
  Sparkles,
  Play,
  ArrowDown,
  BookOpen,
  Radio,
  Tv,
  Check,
  X,
  Globe,
  GraduationCap,
  Calendar,
  SlidersHorizontal,
  Download
} from 'lucide-react';
import { extractYouTubeId } from '../../utils/timeUtils';
import { isLanguageMatch, isSubjectMatch } from '../../utils/resourceUtils';
import { getCachedTranscript, setCachedTranscript } from '../../utils/transcriptCache';
import '../../styles/search.css';

// Vedic dictionary for high-precision transliteration
const vedicDictionary = {
  "yoga": "ಯೋಗ", "yOga": "ಯೋಗ", "yooga": "ಯೋಗ",
  "udyoga": "ಉದ್ಯೋಗ", "udyOga": "ಉದ್ಯೋಗ",
  "karmayoga": "ಕರ್ಮಯೋಗ", "jnanayoga": "ಜ್ಞಾನಯೋಗ",
  "sidhanta": "ಸಿದ್ಧಾಂತ", "siddhanta": "ಸಿದ್ಧಾಂತ", "sidhantha": "ಸಿದ್ಧಾಂತ", "siddhantha": "ಸಿದ್ಧಾಂತ",
  "santhana": "ಸಂತಾನ", "santana": "ಸಂತಾನ", "santhan": "ಸಂತಾನ",
  "karma": "ಕರ್ಮ", "karmada": "ಕರ್ಮದ", "karmagalu": "ಕರ್ಮಗಳು",
  "manushya": "ಮನುಷ್ಯ", "manusya": "ಮನುಷ್ಯ",
  "vichara": "ವಿಚಾರ", "vicharad": "ವಿಚಾರದ",
  "roga": "ರೋಗ", "rOga": "ರೋಗ", "rogasthana": "ರೋಗಸ್ಥಾನ", "rogasthaana": "ರೋಗಸ್ಥಾನ",
  "sthana": "ಸ್ಥಾನ", "sthaana": "ಸ್ಥಾನ", "dosha": "ದೋಷ", "dOsha": "ದೋಷ",
  "shloka": "ಶ್ಲೋಕ", "shlOka": "ಶ್ಲೋಕ", "sloka": "ಶ್ಲೋಕ",
  "moksha": "ಮೋಕ್ಷ", "mOksha": "ಮೋಕ್ಷ", "loka": "ಲೋಕ", "lOka": "ಲೋಕ",
  "vivaha": "ವಿವಾಹ", "vidye": "ವಿದ್ಯೆ", "vidya": "ವಿದ್ಯಾ", "papa": "ಪಾಪ",
  "bheeja": "ಬೀಜ", "beeja": "ಬೀಜ", "bija": "ಬೀಜ",
  "kshetra": "ಕ್ಷೇತ್ರ", "ksetra": "ಕ್ಷೇತ್ರ", "sputa": "ಸ್ಫುಟ", "sphuta": "ಸ್ಫುಟ",
  "phala": "ಫಲ", "fala": "ಫಲ", "drishti": "ದೃಷ್ಟಿ", "drushti": "ದೃಷ್ಟಿ", "dristi": "ದೃಷ್ಟಿ",
  "graha": "ಗ್ರಹ", "grahagalu": "ಗ್ರಹಗಳು", "bhava": "ಭಾವ", "bhavagalu": "ಭಾವಗಳು",
  "lagna": "ಲಗ್ನ", "rashi": "ರಾಶಿ", "kundali": "ಕುಂಡಲಿ", "kundli": "ಕುಂಡಲಿ",
  "guru": "ಗುರು", "shukra": "ಶುಕ್ರ", "shani": "ಶನಿ", "rahu": "ರಾಹು", "ketu": "కేతు",
  "surya": "సూర్య", "chandra": "చంద్ర", "budha": "బుధ", "kuja": "కుజ", "mangala": "మంగళ"
};

const vowelSigns = {
  "aa": "ಾ", "AA": "ಾ", "A": "ಾ",
  "ee": "ೀ", "ii": "ೀ", "II": "ೀ", "I": "ೀ",
  "oo": "ೂ", "uu": "ೂ", "UU": "ೂ", "U": "ೂ",
  "ai": "ೈ", "AI": "ೈ", "au": "ೌ", "AU": "ೌ",
  "EE": "ೇ", "E": "ೇ", "e": "ೆ",
  "OO": "ೋ", "O": "ೋ", "oo": "ೋ", "o": "ೋ",
  "a": "", "i": "ಿ", "u": "ು"
};

const independentVowels = {
  "aa": "ಆ", "AA": "ಆ", "A": "ಆ",
  "ee": "ಈ", "ii": "ಈ", "II": "ಈ", "I": "ಈ",
  "oo": "ಊ", "uu": "ಊ", "UU": "ಊ", "U": "ಊ",
  "ai": "ఐ", "AI": "ఐ", "au": "ఔ", "AU": "ఔ",
  "EE": "ಏ", "E": "ಏ", "e": "ಎ",
  "OO": "ఓ", "O": "ఓ", "oo": "ఓ", "o": "ఓ",
  "a": "ಅ", "i": "ಇ", "u": "ಉ"
};

const consonantMap = [
  ["ksh", "ಕ್ಷ"], ["shh", "ಷ"], ["chh", "ಛ"],
  ["kh", "ಖ"], ["gh", "ಘ"], ["ch", "ಚ"], ["jh", "ಝ"], ["th", "ತ"],
  ["dh", "ಧ"], ["ph", "ಫ"], ["bh", "ಭ"], ["sh", "ಶ"], ["gn", "ಜ್ಞ"],
  ["k", "ಕ"], ["g", "ಗ"], ["c", "ಚ"], ["j", "ಜ"], ["t", "ತ"],
  ["d", "ದ"], ["n", "ನ"], ["p", "ಪ"], ["b", "ಬ"], ["m", "ಮ"],
  ["y", "ಯ"], ["r", "ರ"], ["l", "ಲ"], ["v", "ವ"], ["w", "ವ"],
  ["s", "ಸ"], ["h", "ಹ"]
];

function transliterateWord(w) {
  const lower = w.toLowerCase();
  if (vedicDictionary[lower]) return vedicDictionary[lower];

  let result = "";
  let i = 0;
  const n = w.length;

  while (i < n) {
    if (i === 0 || !/[a-zA-Z]/.test(w[i - 1])) {
      let matchedVowel = null;
      for (const v of ["aa", "AA", "ee", "ii", "II", "oo", "uu", "UU", "ai", "AI", "au", "AU", "EE", "OO"]) {
        if (w.startsWith(v, i)) { matchedVowel = v; break; }
      }
      if (!matchedVowel) {
        for (const v of ["a", "A", "i", "I", "u", "U", "e", "E", "o", "O"]) {
          if (w.startsWith(v, i)) { matchedVowel = v; break; }
        }
      }
      if (matchedVowel && independentVowels[matchedVowel]) {
        result += independentVowels[matchedVowel];
        i += matchedVowel.length;
        continue;
      }
    }

    let matchedConsonant = null;
    let knBase = null;
    for (const [rom, kn] of consonantMap) {
      if (w.toLowerCase().startsWith(rom, i)) {
        matchedConsonant = rom;
        knBase = kn;
        break;
      }
    }

    if (matchedConsonant) {
      i += matchedConsonant.length;
      let matchedSign = null;
      for (const v of ["aa", "AA", "ee", "ii", "II", "oo", "uu", "UU", "ai", "AI", "au", "AU", "EE", "OO"]) {
        if (w.startsWith(v, i)) { matchedSign = v; break; }
      }
      if (!matchedSign) {
        for (const v of ["a", "A", "i", "I", "u", "U", "e", "E", "o", "O"]) {
          if (w.startsWith(v, i)) { matchedSign = v; break; }
        }
      }

      if (matchedSign && vowelSigns[matchedSign] !== undefined) {
        result += knBase + vowelSigns[matchedSign];
        i += matchedSign.length;
      } else {
        if (i < n && /[a-zA-Z]/.test(w[i])) {
          result += knBase + "್";
        } else {
          result += knBase;
        }
      }
      continue;
    }

    result += w[i];
    i++;
  }

  return result;
}

function transliterateEnglishToKannada(text) {
  if (!text) return "";
  return text.split(/(\s+)/).map(token => {
    if (!token.trim() || !/^[a-zA-Z]+$/.test(token)) return token;
    return transliterateWord(token);
  }).join("");
}

// Exact Kannada (0x0C80 - 0x0CFF) to Telugu (0x0C00 - 0x0C7F) conversion: subtract 0x80
function kannadaToTeluguChar(ch) {
  const code = ch.charCodeAt(0);
  if (code >= 0x0C80 && code <= 0x0CFF) {
    return String.fromCharCode(code - 0x80);
  }
  return ch;
}

function kannadaToTelugu(text) {
  if (!text) return "";
  let res = "";
  for (let i = 0; i < text.length; i++) {
    res += kannadaToTeluguChar(text[i]);
  }
  return res;
}

// Exact Telugu (0x0C00 - 0x0C7F) to Kannada (0x0C80 - 0x0CFF) conversion: add 0x80
function teluguToKannadaChar(ch) {
  const code = ch.charCodeAt(0);
  if (code >= 0x0C00 && code <= 0x0C7F) {
    return String.fromCharCode(code + 0x80);
  }
  return ch;
}

function teluguToKannada(text) {
  if (!text) return "";
  let res = "";
  for (let i = 0; i < text.length; i++) {
    res += teluguToKannadaChar(text[i]);
  }
  return res;
}

function isKannadaScript(text) {
  return /[\u0C80-\u0CFF]/.test(text);
}

function isTeluguScript(text) {
  return /[\u0C00-\u0C7F]/.test(text);
}

function isEnglishScript(text) {
  return /^[A-Za-z0-9\s\-_.,?!'"()]+$/.test(text);
}

function resolveBilingualQuery(rawQuery) {
  const q = rawQuery.trim();
  if (!q) return { knQuery: "", teQuery: "", original: "" };

  let knQuery = "";
  let teQuery = "";

  if (isKannadaScript(q)) {
    knQuery = q;
    teQuery = kannadaToTelugu(q);
  } else if (isTeluguScript(q)) {
    teQuery = q;
    knQuery = teluguToKannada(q);
  } else if (isEnglishScript(q)) {
    knQuery = transliterateEnglishToKannada(q);
    teQuery = kannadaToTelugu(knQuery);
  } else {
    knQuery = q;
    teQuery = q;
  }

  return { knQuery, teQuery, original: q };
}

function normalize(str) {
  return (str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .trim();
}

function cleanPunctuation(text) {
  return (text || "")
    .replace(/[.,/#!$%^&*;:{}=\-_~()?"'<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatTime(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightMatches(text, searchWord) {
  if (!searchWord || !searchWord.trim()) return text;
  try {
    const target = cleanPunctuation(searchWord);
    const words = target.split(/\s+/).filter(Boolean).map(escapeRegex);
    if (words.length === 0) return text;
    const regex = new RegExp(`(${words.join("|")})`, "gi");
    const parts = text.split(regex);
    return parts.map((part, i) =>
      words.some(w => new RegExp(`^${w}$`, "i").test(part)) ? (
        <span key={i} className="term-highlight">{part}</span>
      ) : part
    );
  } catch {
    return text;
  }
}

export function EpataSearch({ chapters: initialChapters = [], masterData = {}, initialChapter = null, onGoHome, onOpenMenu }) {
  const [videos, setVideos] = useState([]);
  const [transcriptsMap, setTranscriptsMap] = useState(new Map());
  const [allTranscripts, setAllTranscripts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Active Selected Chapter filter: Defaults to empty string (blank) to avoid loading all 268 files on mount
  const [selectedChapter, setSelectedChapter] = useState(() => {
    try {
      const urlChap = new URLSearchParams(window.location.search).get('chapter');
      if (initialChapter?.chapter) return initialChapter.chapter;
      if (urlChap && urlChap !== 'all') return urlChap;
      return '';
    } catch {
      return initialChapter?.chapter || '';
    }
  });

  // Current Video ID for playback
  const [currentVideoId, setCurrentVideoId] = useState(() => {
    return initialChapter?.chapter || null;
  });

  // Category Selection
  const [selectedLanguage, setSelectedLanguage] = useState(() => {
    try {
      return initialChapter?.language || localStorage.getItem('epata_notes_pref_lang') || 'all';
    } catch { return 'all'; }
  });
  const [selectedSubject, setSelectedSubject] = useState(() => {
    try {
      return initialChapter?.subject || localStorage.getItem('epata_notes_pref_subject') || 'all';
    } catch { return 'all'; }
  });
  const [selectedBatch, setSelectedBatch] = useState(() => {
    try {
      return initialChapter?.batch || localStorage.getItem('epata_notes_pref_batch') || 'all';
    } catch { return 'all'; }
  });
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);

  // Search parameters
  const [query, setQuery] = useState("");
  const [searchMode, setSearchMode] = useState("exact"); // 'exact' | 'intelligent'

  // Playback & Live Follow-Along
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAutoScrollEnabled, setIsAutoScrollEnabled] = useState(true);
  const [activeSegmentIndex, setActiveSegmentIndex] = useState(-1);
  const activeSegmentIndexRef = useRef(-1);
  const [nowPlayingText, setNowPlayingText] = useState('Click "Play from here" on any search match to begin.');

  // Smart Manual Scroll Detection (Pauses auto-scroll when user manually reads/scrolls)
  const [isUserScrolledAway, setIsUserScrolledAway] = useState(false);
  const isUserScrolledAwayRef = useRef(false);
  const isProgrammaticScrollRef = useRef(false);
  const programmaticScrollTimeoutRef = useRef(null);

  const playerRef = useRef(null);
  const playerSlotId = useRef(`epata_yt_${Math.random().toString(36).substring(2, 9)}`);
  const liveListRef = useRef(null);
  const transcriptCacheRef = useRef(new Map());

  const capitalize = (str) => {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  };

  // Derive candidate videos directly from chapters table where transcript_url exists
  const candidateVideos = useMemo(() => {
    const list = [];
    (initialChapters || []).forEach(c => {
      const tUrl = (c.transcript_url || '').trim();
      if (!tUrl) return;
      const ytId = extractYouTubeId(c.video_url || c.youtube_url || '') || '';
      const rawLang = (c.language || 'kannada').toLowerCase();

      list.push({
        id: c.chapter,
        code: c.chapter,
        title: c.title || c.chapter,
        language: rawLang,
        subject: (c.subject || 'all').toLowerCase(),
        batch: (c.batch || 'all').toLowerCase(),
        chapter: c.chapter,
        topic: c.topic || '',
        sub_topic: c.sub_topic || '',
        video_url: c.video_url || '',
        youtubeId: ytId,
        transcript: tUrl
      });
    });
    return list;
  }, [initialChapters]);

  // Reactive resolution of the currently active video object
  const activeVideo = useMemo(() => {
    if (selectedChapter && selectedChapter !== 'all') {
      const v = (videos || []).find(x => (x.chapter || '').toLowerCase() === selectedChapter.toLowerCase()) ||
                (candidateVideos || []).find(x => (x.chapter || '').toLowerCase() === selectedChapter.toLowerCase());
      if (v) return v;
    }
    if (currentVideoId && currentVideoId !== 'all') {
      const v = (videos || []).find(x => (x.id || '').toLowerCase() === currentVideoId.toLowerCase()) ||
                (candidateVideos || []).find(x => (x.id || '').toLowerCase() === currentVideoId.toLowerCase());
      if (v) return v;
    }
    return null;
  }, [currentVideoId, selectedChapter, videos, candidateVideos]);

  // Helper to reliably get segments for any video ID regardless of casing
  const getSegmentsForVideo = useCallback((vid) => {
    if (!vid) return [];
    if (transcriptsMap.has(vid)) return transcriptsMap.get(vid);
    for (const [k, v] of transcriptsMap.entries()) {
      if (k.toLowerCase() === vid.toLowerCase()) return v;
    }
    return [];
  }, [transcriptsMap]);

  // 1. Initialize video metadata list only (0 network requests, instantaneous!)
  useEffect(() => {
    let isMounted = true;

    async function initVideos() {
      let vList = candidateVideos;
      if (vList.length === 0) {
        try {
          const res = await fetch('./videos.json');
          if (res.ok) {
            const staticList = await res.json();
            if (Array.isArray(staticList)) {
              vList = staticList.map(v => ({
                ...v,
                language: (v.language || 'kannada').toLowerCase(),
                subject: (v.subject || 'all').toLowerCase(),
                batch: (v.batch || 'all').toLowerCase(),
                chapter: v.chapter || v.id
              }));
            }
          }
        } catch (e) {
          console.warn('Fallback videos.json fetch:', e);
        }
      }
      if (isMounted) {
        setVideos(vList);
        setLoading(false);
      }
    }

    initVideos();
    return () => { isMounted = false; };
  }, [candidateVideos]);

  // 2. Load single chapter transcript on-demand strictly when selectedChapter is chosen
  useEffect(() => {
    const cleanChapter = (selectedChapter || '').trim();
    if (!cleanChapter || cleanChapter === 'all') {
      setAllTranscripts([]);
      setLoading(false);
      return;
    }

    const targetVideo = (candidateVideos || []).find(v => (v.chapter || '').toLowerCase() === cleanChapter.toLowerCase()) ||
                        (videos || []).find(v => (v.chapter || '').toLowerCase() === cleanChapter.toLowerCase());

    if (!targetVideo) {
      setLoading(false);
      return;
    }

    const tUrl = (targetVideo.transcript || '').trim();
    if (!tUrl) {
      setAllTranscripts([]);
      setLoading(false);
      return;
    }

    let fetchUrl = tUrl;
    if (!fetchUrl.startsWith('http://') && !fetchUrl.startsWith('https://')) {
      if (fetchUrl.startsWith('./')) {
        // ok
      } else if (fetchUrl.startsWith('/')) {
        fetchUrl = '.' + fetchUrl;
      } else {
        fetchUrl = './' + fetchUrl;
      }
    }

    // If already cached in memory, load in 0ms!
    if (transcriptCacheRef.current.has(fetchUrl)) {
      const cached = transcriptCacheRef.current.get(fetchUrl);
      setTranscriptsMap(prev => {
        const next = new Map(prev);
        next.set(targetVideo.id, cached);
        return next;
      });
      setAllTranscripts(cached);
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);

    // 2. Check persistent IndexedDB cache (Instant 0ms on return visits!)
    getCachedTranscript(fetchUrl).then(dbCached => {
      if (!isMounted) return;
      if (dbCached && Array.isArray(dbCached) && dbCached.length > 0) {
        transcriptCacheRef.current.set(fetchUrl, dbCached);
        setTranscriptsMap(prev => {
          const next = new Map(prev);
          next.set(targetVideo.id, dbCached);
          return next;
        });
        setAllTranscripts(dbCached);
        setLoading(false);
        return;
      }

      // 3. Not in cache: fetch from network
      fetch(fetchUrl)
        .then(res => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.text();
        })
        .then(rawContent => {
          if (!isMounted) return;
        const segments = [];
        let tData = null;
        try {
          tData = JSON.parse(rawContent);
        } catch {
          tData = null;
        }

        if (tData && Array.isArray(tData.events)) {
          // 1) YouTube json3 format (e.g. MS02.txt, MS01.txt)
          for (const ev of tData.events) {
            if (!ev || !Array.isArray(ev.segs) || ev.segs.length === 0) continue;
            let raw = "";
            for (const s of ev.segs) {
              if (s && typeof s.utf8 === "string") raw += s.utf8;
            }
            const clean = (raw || "").normalize("NFC").replace(/\s+/g, " ").trim();
            if (!clean) continue;
            segments.push({
              videoId: targetVideo.id,
              videoTitle: targetVideo.title || targetVideo.id,
              youtubeId: targetVideo.youtubeId,
              language: targetVideo.language || "kannada",
              subject: targetVideo.subject || "all",
              batch: targetVideo.batch || "all",
              chapter: targetVideo.chapter || targetVideo.id,
              startMs: Math.max(0, Math.floor(Number(ev.tStartMs) || 0)),
              durationMs: Math.max(0, Math.floor(Number(ev.dDurationMs) || 0)),
              text: clean,
              _normText: clean.toLocaleLowerCase(),
              _cleanText: cleanPunctuation(clean)
            });
          }
        } else if (rawContent && typeof rawContent === 'string') {
          // 2) Parse SubViewer (.sbv) or SubRip (.srt) / WebVTT format
          const parseTimeMs = (str) => {
            if (!str) return 0;
            const cleanStr = str.trim().replace(',', '.');
            const parts = cleanStr.split(':');
            if (parts.length === 3) {
              const h = parseInt(parts[0], 10) || 0;
              const m = parseInt(parts[1], 10) || 0;
              const secParts = parts[2].split('.');
              const s = parseInt(secParts[0], 10) || 0;
              const ms = parseInt((secParts[1] || '0').padEnd(3, '0').slice(0, 3), 10) || 0;
              return (h * 3600 + m * 60 + s) * 1000 + ms;
            } else if (parts.length === 2) {
              const m = parseInt(parts[0], 10) || 0;
              const secParts = parts[1].split('.');
              const s = parseInt(secParts[0], 10) || 0;
              const ms = parseInt((secParts[1] || '0').padEnd(3, '0').slice(0, 3), 10) || 0;
              return (m * 60 + s) * 1000 + ms;
            }
            return 0;
          };

          const blocks = rawContent.replace(/\r\n/g, '\n').split(/\n\s*\n/);
          for (const b of blocks) {
            const rawLines = b.trim().split('\n').map(l => l.trim()).filter(Boolean);
            if (rawLines.length === 0) continue;

            let timeIdx = -1;
            let startMs = 0;
            let endMs = 0;

            for (let i = 0; i < rawLines.length; i++) {
              const line = rawLines[i];
              if (line.includes('-->')) {
                const parts = line.split('-->');
                startMs = parseTimeMs(parts[0]);
                endMs = parseTimeMs(parts[1]);
                timeIdx = i;
                break;
              } else if (line.includes(',') && /^\d+:\d{2}/.test(line)) {
                const parts = line.split(',');
                startMs = parseTimeMs(parts[0]);
                endMs = parseTimeMs(parts[1]);
                timeIdx = i;
                break;
              }
            }

            if (timeIdx === -1) continue;

            const textLines = rawLines.slice(timeIdx + 1);
            const cleanText = textLines.join(' ').replace(/<[^>]*>/g, '').normalize("NFC").replace(/\s+/g, " ").trim();
            if (!cleanText) continue;

            segments.push({
              videoId: targetVideo.id,
              videoTitle: targetVideo.title || targetVideo.id,
              youtubeId: targetVideo.youtubeId,
              language: targetVideo.language || "kannada",
              subject: targetVideo.subject || "all",
              batch: targetVideo.batch || "all",
              chapter: targetVideo.chapter || targetVideo.id,
              startMs: Math.max(0, startMs),
              durationMs: Math.max(0, endMs - startMs),
              text: cleanText,
              _normText: cleanText.toLocaleLowerCase(),
              _cleanText: cleanPunctuation(cleanText)
            });
          }
        }
        segments.sort((a, b) => a.startMs - b.startMs);
        segments.forEach((s, idx) => { s._indexInVideo = idx; });

        // Save in memory cache
        transcriptCacheRef.current.set(fetchUrl, segments);
        // Persist in IndexedDB with automatic LRU cleanup (max 30 items)
        setCachedTranscript(fetchUrl, segments, targetVideo.chapter || targetVideo.id);

        setTranscriptsMap(prev => {
          const next = new Map(prev);
          next.set(targetVideo.id, segments);
          return next;
        });
        setAllTranscripts(segments);
        setLoading(false);
      })
      .catch(err => {
        console.warn(`Error loading transcript for chapter [${cleanChapter}]:`, err);
        if (isMounted) {
          setAllTranscripts([]);
          setLoading(false);
        }
      });
    });

    return () => {
      isMounted = false;
    };
  }, [selectedChapter, candidateVideos, videos]);

  // Synchronize state whenever initialChapter prop changes
  useEffect(() => {
    const targetChapCode = initialChapter?.chapter || new URLSearchParams(window.location.search).get('chapter');
    if (targetChapCode && targetChapCode !== 'all') {
      setSelectedChapter(targetChapCode);
      setCurrentVideoId(targetChapCode);

      const match = (candidateVideos || []).find(c => (c.chapter || '').toLowerCase() === targetChapCode.toLowerCase()) ||
                    (videos || []).find(v => (v.chapter || '').toLowerCase() === targetChapCode.toLowerCase());

      if (match) {
        if (match.language) setSelectedLanguage(match.language.toLowerCase());
        if (match.subject) setSelectedSubject(match.subject.toLowerCase());
        if (match.batch) setSelectedBatch(match.batch.toLowerCase());
        setNowPlayingText(`Focused on: ${match.chapter} - ${match.title}`);
      }
    }
  }, [initialChapter, candidateVideos, videos]);

  // Load YouTube IFrame API once
  useEffect(() => {
    if (!window.YT) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName("script")[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }
  }, []);

  // Update or initialize YouTube player whenever activeVideo.youtubeId changes
  useEffect(() => {
    const ytId = activeVideo?.youtubeId;
    if (!ytId) return;

    let isMounted = true;

    const setupPlayer = () => {
      if (!isMounted) return;

      if (playerRef.current) {
        try {
          if (typeof playerRef.current.cueVideoById === "function") {
            playerRef.current.cueVideoById(ytId);
            return;
          }
        } catch (e) {
          console.warn("cueVideoById failed, recreating:", e);
        }
        try {
          if (typeof playerRef.current.destroy === "function") {
            playerRef.current.destroy();
          }
        } catch {}
        playerRef.current = null;
      }

      const slot = document.getElementById(playerSlotId.current);
      if (!slot) return;

      try {
        playerRef.current = new window.YT.Player(playerSlotId.current, {
          height: "100%",
          width: "100%",
          videoId: ytId,
          playerVars: {
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1
          },
          events: {
            onStateChange: (event) => {
              if (!isMounted) return;
              setIsPlaying(event.data === window.YT.PlayerState.PLAYING);
            }
          }
        });
      } catch (err) {
        console.warn("Error creating YT Player:", err);
      }
    };

    if (window.YT && window.YT.Player) {
      setupPlayer();
    } else {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (prevReady) prevReady();
        setupPlayer();
      };
    }

    return () => {
      isMounted = false;
    };
  }, [activeVideo?.youtubeId]);

  // Smoothly scroll to active speaking sentence inside container
  const scrollToActiveSegment = useCallback((idx) => {
    if (!liveListRef.current) return;
    const container = liveListRef.current;
    const el = container.querySelector(`[data-seg-index="${idx}"]`);
    if (!el) return;

    const elRect = el.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const targetScrollTop = elRect.top - containerRect.top + container.scrollTop - 14;

    isProgrammaticScrollRef.current = true;
    if (programmaticScrollTimeoutRef.current) {
      clearTimeout(programmaticScrollTimeoutRef.current);
    }
    container.scrollTo({ top: Math.max(0, targetScrollTop), behavior: 'smooth' });

    programmaticScrollTimeoutRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 650);
  }, []);

  const handleResumeAutoScroll = useCallback(() => {
    setIsUserScrolledAway(false);
    isUserScrolledAwayRef.current = false;
    setIsAutoScrollEnabled(true);
    if (activeSegmentIndexRef.current !== -1) {
      scrollToActiveSegment(activeSegmentIndexRef.current);
    }
  }, [scrollToActiveSegment]);

  const handleToggleAutoScroll = useCallback(() => {
    if (isUserScrolledAway) {
      handleResumeAutoScroll();
    } else {
      setIsAutoScrollEnabled(prev => !prev);
    }
  }, [isUserScrolledAway, handleResumeAutoScroll]);

  // Detect when user manually scrolls away from speaking sentence
  const handleContainerScroll = useCallback(() => {
    if (isProgrammaticScrollRef.current) return;
    if (!liveListRef.current || activeSegmentIndexRef.current === -1) return;

    const container = liveListRef.current;
    const activeEl = container.querySelector(`[data-seg-index="${activeSegmentIndexRef.current}"]`);
    if (!activeEl) return;

    const elRect = activeEl.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const isVisible = (elRect.bottom > containerRect.top + 10) && (elRect.top < containerRect.bottom - 10);

    if (!isVisible) {
      if (!isUserScrolledAwayRef.current) {
        isUserScrolledAwayRef.current = true;
        setIsUserScrolledAway(true);
      }
    } else {
      if (isUserScrolledAwayRef.current) {
        isUserScrolledAwayRef.current = false;
        setIsUserScrolledAway(false);
      }
    }
  }, []);

  // Active Realtime Heartbeat: Detects speech timestamp continuously & scrolls text to top without scrolling the page
  useEffect(() => {
    const heartbeat = setInterval(() => {
      if (!playerRef.current) return;

      let currentSec = 0;
      let isPlayingNow = false;

      try {
        if (typeof playerRef.current.getCurrentTime === 'function') {
          currentSec = playerRef.current.getCurrentTime() || 0;
        }
        if (typeof playerRef.current.getPlayerState === 'function') {
          isPlayingNow = (playerRef.current.getPlayerState() === 1);
        }
      } catch {}

      setIsPlaying(isPlayingNow);

      const currentMs = currentSec * 1000;
      const currentVidId = activeVideo?.id;
      if (!currentVidId || currentMs <= 0) return;

      const segs = getSegmentsForVideo(currentVidId);
      if (segs.length === 0) return;

      let idx = -1;
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        const nextSeg = segs[i + 1];
        const endMs = nextSeg ? nextSeg.startMs : seg.startMs + (seg.durationMs || 5000);
        if (currentMs >= seg.startMs && currentMs < endMs) {
          idx = i;
          break;
        }
      }

      if (idx !== -1 && idx !== activeSegmentIndexRef.current) {
        activeSegmentIndexRef.current = idx;
        setActiveSegmentIndex(idx);
        setNowPlayingText(segs[idx].text);

        // Scroll ONLY if auto-scroll is enabled AND student hasn't manually scrolled away
        if (isAutoScrollEnabled && !isUserScrolledAwayRef.current && liveListRef.current) {
          scrollToActiveSegment(idx);
        }
      }
    }, 250);

    return () => {
      clearInterval(heartbeat);
      if (programmaticScrollTimeoutRef.current) {
        clearTimeout(programmaticScrollTimeoutRef.current);
      }
    };
  }, [activeVideo?.id, isAutoScrollEnabled, getSegmentsForVideo, scrollToActiveSegment]);

  const handlePlayFromTime = (item) => {
    const targetVideo = videos.find(v => v.id === item.videoId) || candidateVideos.find(c => c.id === item.videoId);
    if (!targetVideo) return;

    const startSec = Math.floor(item.startMs / 1000);

    // If different video, switch active video
    if (activeVideo?.id !== targetVideo.id) {
      setCurrentVideoId(targetVideo.id);
      if (selectedChapter !== 'all') {
        setSelectedChapter(targetVideo.chapter || targetVideo.id);
      }
      if (playerRef.current && typeof playerRef.current.loadVideoById === "function") {
        playerRef.current.loadVideoById({
          videoId: targetVideo.youtubeId,
          startSeconds: startSec
        });
      }
    } else {
      // Same video, seek directly
      if (playerRef.current && typeof playerRef.current.seekTo === "function") {
        playerRef.current.seekTo(startSec, true);
        if (typeof playerRef.current.playVideo === "function") {
          playerRef.current.playVideo();
        }
      }
    }

    activeSegmentIndexRef.current = item._indexInVideo !== undefined ? item._indexInVideo : -1;
    setActiveSegmentIndex(activeSegmentIndexRef.current);
    setNowPlayingText(item.text);

    // Reset scrolled-away state when user plays a specific sentence
    setIsUserScrolledAway(false);
    isUserScrolledAwayRef.current = false;

    if (window.innerWidth < 1024) {
      const p = document.getElementById("epata-live-player-section");
      if (p) p.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Human-friendly naming helpers
  const getLanguageName = (id) => {
    if (!id || id === 'all') return 'ALL Languages';
    const found = masterData?.languages?.find(l => (l.id || '').toLowerCase() === id.toLowerCase() || (l.name || '').toLowerCase() === id.toLowerCase());
    return found ? (found.name || capitalize(id)) : capitalize(id);
  };

  const getSubjectName = (id) => {
    if (!id) return '';
    if (id.toLowerCase() === 'all') return 'ALL Subjects';
    const found = masterData?.subjects?.find(s => (s.id || '').toLowerCase() === id.toLowerCase());
    return found ? found.name : capitalize(id);
  };

  const getBatchName = (id) => {
    if (!id) return '';
    if (id.toLowerCase() === 'all') return 'ALL Batches';
    const found = masterData?.batches?.find(b => (b.name || b.id || '').toLowerCase() === id.toLowerCase());
    return found ? found.name : id;
  };

  // Category Lists (Language, Subject, Batch)
  const languages = useMemo(() => {
    const set = new Set();
    if (masterData?.languages?.length) {
      masterData.languages.forEach(l => {
        if ((l.status || 'active').toLowerCase() !== 'inactive') {
          set.add((l.id || l.name || '').trim().toLowerCase());
        }
      });
    }
    candidateVideos.forEach(c => {
      const l = (c.language || '').trim().toLowerCase();
      if (l) set.add(l);
    });
    return Array.from(set).filter(Boolean);
  }, [masterData, candidateVideos]);

  const subjects = useMemo(() => {
    const curLang = (selectedLanguage || '').toLowerCase().trim();
    const set = new Set();
    if (masterData?.subjects?.length) {
      masterData.subjects.forEach(s => {
        if ((s.status || 'active').toLowerCase() !== 'inactive') {
          if (!curLang || curLang === 'all' || isLanguageMatch(s.language, curLang)) {
            set.add(s.id.trim().toLowerCase());
          }
        }
      });
    }
    candidateVideos.forEach(c => {
      const cLang = (c.language || '').trim().toLowerCase();
      if (!curLang || curLang === 'all' || cLang === curLang) {
        if (c.subject) set.add(c.subject.trim().toLowerCase());
      }
    });
    return Array.from(set).filter(Boolean);
  }, [masterData, candidateVideos, selectedLanguage]);

  const batches = useMemo(() => {
    const curLang = (selectedLanguage || '').toLowerCase().trim();
    const curSub = (selectedSubject || '').toLowerCase().trim();
    const set = new Set();

    if (masterData?.batches?.length) {
      masterData.batches.forEach(b => {
        if ((b.status || 'active').toLowerCase() !== 'inactive') {
          const matchLang = !curLang || curLang === 'all' || isLanguageMatch(b.language, curLang);
          const matchSub = !curSub || curSub === 'all' || isSubjectMatch(b.subject, curSub);
          if (matchLang && matchSub) {
            set.add((b.name || b.id || '').trim().toLowerCase());
          }
        }
      });
    }
    candidateVideos.forEach(c => {
      const cLang = (c.language || '').trim().toLowerCase();
      const cSub = (c.subject || '').trim().toLowerCase();
      const matchLang = !curLang || curLang === 'all' || cLang === curLang;
      const matchSub = !curSub || curSub === 'all' || cSub === curSub;
      if (matchLang && matchSub && c.batch) {
        set.add(c.batch.trim().toLowerCase());
      }
    });
    return Array.from(set).filter(Boolean);
  }, [masterData, candidateVideos, selectedLanguage, selectedSubject]);

  const handleLanguageChange = (lang) => {
    setSelectedLanguage(lang);
    setSelectedSubject('all');
    setSelectedBatch('all');
    setSelectedChapter('');
    setCurrentVideoId(null);
  };

  const handleSubjectChange = (subj) => {
    setSelectedSubject(subj);
    setSelectedBatch('all');
    setSelectedChapter('');
    setCurrentVideoId(null);
  };

  const handleBatchChange = (batch) => {
    setSelectedBatch(batch);
    setSelectedChapter('');
    setCurrentVideoId(null);
  };

  // Available chapters for the selected batch (filtered by language, subject, batch)
  const batchChapters = useMemo(() => {
    const pool = (videos.length > 0 ? videos : candidateVideos);
    return pool.filter(c => {
      if (selectedLanguage !== 'all' && c.language && c.language.toLowerCase() !== selectedLanguage.toLowerCase()) {
        return false;
      }
      if (selectedSubject !== 'all' && c.subject && c.subject.toLowerCase() !== selectedSubject.toLowerCase()) {
        return false;
      }
      if (selectedBatch !== 'all' && c.batch && c.batch.toLowerCase() !== selectedBatch.toLowerCase()) {
        return false;
      }
      return true;
    });
  }, [videos, candidateVideos, selectedLanguage, selectedSubject, selectedBatch]);

  const handleChapterSelect = (chapCode) => {
    const cleanCode = (chapCode || '').trim();
    if (!cleanCode || cleanCode === 'all') {
      setSelectedChapter('');
      setCurrentVideoId(null);
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('chapter');
        window.history.pushState({}, '', url.toString());
      } catch {}
    } else {
      setSelectedChapter(cleanCode);
      setCurrentVideoId(cleanCode);
      setIsUserScrolledAway(false);
      isUserScrolledAwayRef.current = false;
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('chapter', cleanCode);
        window.history.pushState({}, '', url.toString());
      } catch {}
      const match = (candidateVideos || []).find(c => (c.chapter || '').toLowerCase() === cleanCode.toLowerCase()) ||
                    (videos || []).find(v => (v.chapter || '').toLowerCase() === cleanCode.toLowerCase());
      if (match) {
        if (match.language && selectedLanguage === 'all') setSelectedLanguage(match.language.toLowerCase());
        if (match.subject && selectedSubject === 'all') setSelectedSubject(match.subject.toLowerCase());
        if (match.batch && selectedBatch === 'all') setSelectedBatch(match.batch.toLowerCase());
        setNowPlayingText(`Loaded: [${match.chapter}] ${match.title}`);
      }
    }
  };

  // Download entire transcript as clean merged plain text without tags
  const handleDownloadTranscript = () => {
    if (!currentVideoSegments || currentVideoSegments.length === 0) return;

    // Merge all segment lines into clean plain text without tags
    const fullText = currentVideoSegments
      .map(seg => {
        if (!seg || !seg.text) return '';
        return seg.text
          .replace(/<[^>]*>/g, '')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/&nbsp;/g, ' ')
          .trim();
      })
      .filter(Boolean)
      .join(' ');

    const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;

    const chapCode = activeVideo?.chapter || selectedChapter || '';
    const chapTitle = activeVideo?.title || '';
    let baseName = '';
    if (chapCode && chapTitle) {
      baseName = `[${chapCode}] ${chapTitle}`;
    } else {
      baseName = chapTitle || chapCode || 'transcript';
    }
    const safeFileName = `${baseName.replace(/[/\\?%*:|"<>]/g, '_').trim()}_transcript.txt`;

    link.download = safeFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Video Filtering based on selected Language, Subject, Batch AND Chapter
  const filteredVideos = useMemo(() => {
    return videos.filter(v => {
      const curLang = (selectedLanguage || 'all').toLowerCase();
      const curSub = (selectedSubject || 'all').toLowerCase();
      const curBatch = (selectedBatch || 'all').toLowerCase();
      const curChap = (selectedChapter || 'all').toLowerCase();

      if (curLang !== 'all' && (v.language || '').toLowerCase() !== curLang) return false;
      if (curSub !== 'all' && (v.subject || '').toLowerCase() !== curSub) return false;
      if (curBatch !== 'all' && (v.batch || '').toLowerCase() !== curBatch) return false;
      if (curChap !== 'all' && (v.chapter || '').toLowerCase() !== curChap) return false;
      return true;
    });
  }, [videos, selectedLanguage, selectedSubject, selectedBatch, selectedChapter]);

  const filteredVideoIds = useMemo(() => {
    return new Set(filteredVideos.map(v => v.id));
  }, [filteredVideos]);

  // Bilingual Query Resolution
  const bilingualQuery = useMemo(() => {
    return resolveBilingualQuery(query.trim());
  }, [query]);

  // Search Results Calculation (Strictly for the currently selected chapter)
  const searchResults = useMemo(() => {
    if (!selectedChapter || !query.trim()) return [];
    const { knQuery, teQuery } = bilingualQuery;
    const normKnQ = normalize(knQuery);
    const cleanKnQ = cleanPunctuation(knQuery);
    const normTeQ = normalize(teQuery);
    const cleanTeQ = cleanPunctuation(teQuery);

    if (searchMode === "exact") {
      return allTranscripts.filter(e => {
        const isTe = (e.language === "telugu");
        const normQ = isTe ? normTeQ : normKnQ;
        const cleanQ = isTe ? cleanTeQ : cleanKnQ;
        if (cleanQ && e._cleanText.includes(cleanQ)) return true;
        if (normQ && e._normText.includes(normQ)) return true;
        return false;
      });
    }

    // Intelligent Search with Scoring
    const scored = [];
    for (const e of allTranscripts) {
      const isTe = (e.language === "telugu");
      const cleanQ = isTe ? cleanTeQ : cleanKnQ;
      const targetTokens = cleanQ.split(/\s+/).filter(Boolean);

      let matchedTokens = 0;
      for (const t of targetTokens) {
        if (e._cleanText.includes(t)) matchedTokens++;
      }
      if (matchedTokens === 0) continue;

      const coverage = targetTokens.length > 0 ? matchedTokens / targetTokens.length : 0;
      const isExactPhrase = Boolean(cleanQ) && e._cleanText.includes(cleanQ);
      const score = (isExactPhrase ? 0.5 : 0) + (coverage * 0.5);

      scored.push({ ...e, _score: score });
    }

    scored.sort((a, b) => (b._score || 0) - (a._score || 0));
    return scored;
  }, [query, searchMode, bilingualQuery, allTranscripts, selectedChapter]);

  // Current Video Transcripts for Follow-Along (Always linked to activeVideo)
  const currentVideoSegments = useMemo(() => {
    if (!activeVideo?.id) return [];
    return getSegmentsForVideo(activeVideo.id);
  }, [activeVideo, getSegmentsForVideo]);

  const handleSelectVideo = (vid) => {
    const v = videos.find(x => x.id === vid) || candidateVideos.find(c => c.id === vid);
    if (!v) return;
    setCurrentVideoId(vid);
    if (selectedChapter !== 'all') {
      setSelectedChapter(v.chapter || vid);
    }
    activeSegmentIndexRef.current = -1;
    setActiveSegmentIndex(-1);
    setNowPlayingText(`Ready to play: ${v.title}`);
  };

  const handleClearChapterFilter = () => {
    handleChapterSelect('');
  };

  return (
    <div className="library-screen epata-search-screen">
      <div className="library-card">
        {/* Header Branding */}
        <div className="library-header" style={{ marginTop: '0.5rem' }}>
          <div className="library-icon" style={{ background: 'linear-gradient(135deg, #0284c7, #0369a1)' }}>
            <Search size={30} />
          </div>
          <h1 className="library-title">Lecture Transcript Search</h1>
          <p className="library-subtitle">Search spoken lectures across audio and video classes with synchronized karaoke playback.</p>
        </div>

        {/* Category Selectors (Language, Subject, Batch) */}
        {!isFilterExpanded && (selectedLanguage !== 'all' || selectedSubject !== 'all' || selectedBatch !== 'all') ? (
          /* COMPACT 1-LINE FILTER BAR */
          <div className="compact-filter-bar" style={{ marginBottom: '1.25rem' }}>
            <div
              className="compact-filter-summary"
              onClick={() => setIsFilterExpanded(true)}
              title="Click to change Language, Subject, or Batch"
            >
              <div className="compact-filter-tags">
                <span className="compact-tag-item">
                  <span>{getLanguageName(selectedLanguage)}</span>
                </span>
                <span className="compact-tag-dot">•</span>
                <span className="compact-tag-item">
                  <span>{getSubjectName(selectedSubject)}</span>
                </span>
                <span className="compact-tag-dot">•</span>
                <span className="compact-tag-item">
                  <span>{getBatchName(selectedBatch)}</span>
                </span>
              </div>
            </div>

            <button
              type="button"
              className="btn-compact-icon-change"
              onClick={() => setIsFilterExpanded(true)}
              title="Change Categories (Language, Subject, Batch)"
              aria-label="Change Filters"
            >
              <SlidersHorizontal size={15} />
            </button>
          </div>
        ) : (
          /* EXPANDED 3-STEP SELECTION CHIPS */
          <div className="library-filters expanded" style={{ marginBottom: '1.25rem' }}>
            <div className="filters-expanded-header">
              <div className="filters-expanded-title">
                <SlidersHorizontal size={15} color="#1a73e8" />
                <span>Select Study Category</span>
              </div>
              <button
                type="button"
                className="btn-filter-done"
                onClick={() => setIsFilterExpanded(false)}
                title="Done with selection"
              >
                <Check size={14} strokeWidth={2.5} />
                <span>Done</span>
              </button>
            </div>

            {/* Step 1: Language */}
            <div className="filter-group">
              <div className="filter-label">
                <span className={`step-num ${selectedLanguage !== 'all' ? 'completed' : 'active'}`}>
                  {selectedLanguage !== 'all' ? <Check size={13} strokeWidth={3} /> : '1'}
                </span>
                <span className="filter-title-text">Select Language</span>
                {selectedLanguage && (
                  <span className="filter-selected-badge">{getLanguageName(selectedLanguage)}</span>
                )}
              </div>
              <div className="selection-chips">
                <button
                  type="button"
                  className={`select-chip ${selectedLanguage === 'all' ? 'active' : ''}`}
                  onClick={() => handleLanguageChange('all')}
                >
                  <Globe size={15} className="chip-icon" />
                  <span>ALL Languages</span>
                  {selectedLanguage === 'all' && <span className="chip-check-dot">✓</span>}
                </button>
                {languages.map(lang => {
                  const isSelected = lang.toLowerCase() === selectedLanguage.toLowerCase();
                  return (
                    <button
                      key={lang}
                      type="button"
                      className={`select-chip ${isSelected ? 'active' : ''}`}
                      onClick={() => handleLanguageChange(lang)}
                    >
                      <Globe size={15} className="chip-icon" />
                      <span>{getLanguageName(lang)}</span>
                      {isSelected && <span className="chip-check-dot">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Subject */}
            <div className="filter-group">
              <div className="filter-label">
                <span className={`step-num ${selectedSubject !== 'all' ? 'completed' : 'active'}`}>
                  {selectedSubject !== 'all' ? <Check size={13} strokeWidth={3} /> : '2'}
                </span>
                <span className="filter-title-text">Select Subject</span>
                {selectedSubject && (
                  <span className="filter-selected-badge">{getSubjectName(selectedSubject)}</span>
                )}
              </div>
              <div className="selection-chips">
                <button
                  type="button"
                  className={`select-chip ${selectedSubject === 'all' ? 'active' : ''}`}
                  onClick={() => handleSubjectChange('all')}
                >
                  <GraduationCap size={15} className="chip-icon" />
                  <span>ALL Subjects</span>
                  {selectedSubject === 'all' && <span className="chip-check-dot">✓</span>}
                </button>
                {subjects.map(sub => {
                  const isSelected = sub.toLowerCase() === (selectedSubject || '').toLowerCase();
                  return (
                    <button
                      key={sub}
                      type="button"
                      className={`select-chip ${isSelected ? 'active' : ''}`}
                      onClick={() => handleSubjectChange(sub)}
                    >
                      <GraduationCap size={15} className="chip-icon" />
                      <span>{getSubjectName(sub)}</span>
                      {isSelected && <span className="chip-check-dot">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Batch */}
            <div className="filter-group">
              <div className="filter-label">
                <span className={`step-num ${selectedBatch !== 'all' ? 'completed' : 'active'}`}>
                  {selectedBatch !== 'all' ? <Check size={13} strokeWidth={3} /> : '3'}
                </span>
                <span className="filter-title-text">Select Batch</span>
                {selectedBatch && (
                  <span className="filter-selected-badge">{getBatchName(selectedBatch)}</span>
                )}
              </div>
              <div className="selection-chips">
                <button
                  type="button"
                  className={`select-chip ${selectedBatch === 'all' ? 'active' : ''}`}
                  onClick={() => handleBatchChange('all')}
                >
                  <Calendar size={15} className="chip-icon" />
                  <span>ALL Batches</span>
                  {selectedBatch === 'all' && <span className="chip-check-dot">✓</span>}
                </button>
                {batches.map(b => {
                  const isSelected = b.toLowerCase() === (selectedBatch || '').toLowerCase();
                  return (
                    <button
                      key={b}
                      type="button"
                      className={`select-chip ${isSelected ? 'active' : ''}`}
                      onClick={() => handleBatchChange(b)}
                    >
                      <Calendar size={15} className="chip-icon" />
                      <span>{getBatchName(b)}</span>
                      {isSelected && <span className="chip-check-dot">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Search Controls Toolbar: Single Row on Desktop, Centered on Mobile */}
        <div className="search-controls-toolbar">
          <div className="search-mode-toggles">
            <button
              type="button"
              className={`search-mode-btn ${searchMode === 'exact' ? 'active' : ''}`}
              onClick={() => setSearchMode('exact')}
            >
              Exact Phrase
            </button>
            <button
              type="button"
              className={`search-mode-btn ${searchMode === 'intelligent' ? 'active' : ''}`}
              onClick={() => setSearchMode('intelligent')}
            >
              <Sparkles size={13} />
              <span>Smart Match</span>
            </button>
          </div>

          <div className="search-chapter-select-box">
            <BookOpen size={15} className="search-chapter-select-icon" />
            <select
              className="search-chapter-select"
              value={selectedChapter || ''}
              onChange={(e) => handleChapterSelect(e.target.value)}
              aria-label="Select a lecture"
            >
              <option value="">— Select a Lecture —</option>
              {batchChapters.map(c => (
                <option key={c.id || c.chapter} value={c.chapter}>
                  [{c.chapter}] {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        

        {/* Instant Search Bar (Placed directly above Bilingual Engine) */}
        <div className="transcript-search-box-wrapper">
          <div className="transcript-search-bar">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              className="transcript-search-input"
              placeholder={selectedChapter ? `Search inside lecture ${selectedChapter}... (e.g. roga, karma, yoga)` : "Select a lecture from the dropdown above to search..."}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            {query && (
              <button
                type="button"
                className="transcript-clear-btn"
                onClick={() => setQuery('')}
                title="Clear Search"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Live Transliteration Preview Banner: Display only chosen language script (Kannada or Telugu) */}
        {query.trim() && (bilingualQuery.knQuery !== query || bilingualQuery.teQuery !== query) && (
          <div className="translit-preview-box">
            <span className="translit-badge">Bilingual Engine</span>
            <span>Searching for: </span>
            <span className="translit-target-text">
              {((selectedLanguage !== 'all' ? selectedLanguage : (activeVideo?.language || 'kannada')).toLowerCase() === 'telugu')
                ? bilingualQuery.teQuery
                : bilingualQuery.knQuery}
            </span>
          </div>
        )}

        {/* 2-Column Desktop Grid Layout */}
        <div className="search-content-grid">
          {/* Left Column: Search Results */}
          <div className="search-results-panel">
            <div className="results-status-bar">
              <div className="results-status-title">
                <BookOpen size={16} />
                <span>
                  {!selectedChapter
                    ? "Lecture Transcript Search"
                    : query.trim()
                    ? `Search Results in [${selectedChapter}] for "${query}"`
                    : `Lecture [${selectedChapter}] Speech Transcript`}
                </span>
              </div>
              <span className="results-count-chip">
                {!selectedChapter
                  ? `${batchChapters.length} Lectures Available`
                  : query.trim()
                  ? `${searchResults.length} ${searchResults.length === 1 ? 'Match' : 'Matches'}`
                  : `${allTranscripts.length} Sentences`}
              </span>
            </div>

            {loading ? (
              <div className="search-empty-box">
                <div className="spinner" style={{ width: 32, height: 32, margin: '0 auto' }} />
                <h3>Loading Chapter Transcript...</h3>
                <p>Fetching synchronized speech data for lecture <strong>{selectedChapter}</strong>.</p>
              </div>
            ) : !selectedChapter ? (
              <div className="search-empty-box">
                <div className="search-empty-icon-wrap" style={{ background: 'rgba(2, 132, 199, 0.15)', color: '#38bdf8' }}>
                  <BookOpen size={28} />
                </div>
                <h3>Select a Lecture to Begin</h3>
                <p>
                  Please select a lecture from the <strong>Lecture</strong> dropdown above to search its spoken transcript.
                </p>
                <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginTop: '0.5rem' }}>
                  Each lecture loads independently on-demand for instant, lightweight performance.
                </p>
              </div>
            ) : !query.trim() ? (
              <div className="search-empty-box">
                <div className="search-empty-icon-wrap">
                  <Search size={28} />
                </div>
                <h3>Search Spoken Words in [{selectedChapter}]</h3>
                <p>
                  Type any keyword or concept above to search inside lecture <strong>{selectedChapter}</strong> (e.g. roga, karma, yoga, sidhanta).
                </p>
              </div>
            ) : searchResults.length === 0 ? (
              <div className="search-empty-box">
                <div className="search-empty-icon-wrap">
                  <X size={28} />
                </div>
                <h3>No Matches Found in [{selectedChapter}]</h3>
                <p>No spoken sentences matched "<strong>{query}</strong>" in lecture {selectedChapter}. Try different keywords or select another lecture.</p>
              </div>
            ) : (
              <div className="results-card-list">
                {searchResults.map((item, idx) => (
                  <div key={`${item.videoId}_${item.startMs}_${idx}`} className="transcript-card">
                    <div className="transcript-card-header">
                      <div className="transcript-chapter-info">
                        <span className="chapter-badge-chip">{item.chapter}</span>
                        <h4 className="chapter-title-heading">{item.videoTitle}</h4>
                      </div>
                      <div className="transcript-meta-chips">
                        <span className="meta-chip">{capitalize(item.language)}</span>
                        <span className="meta-chip">{item.batch}</span>
                      </div>
                    </div>

                    <p className="transcript-quote-text">
                      {highlightMatches(
                        item.text,
                        item.language === "telugu" ? bilingualQuery.teQuery : bilingualQuery.knQuery
                      )}
                    </p>

                    <div className="transcript-card-footer">
                      <span className="transcript-timestamp">
                        ⏱️ {formatTime(item.startMs)}
                      </span>
                      <button
                        type="button"
                        className="play-action-btn"
                        onClick={() => handlePlayFromTime(item)}
                      >
                        <Play size={13} fill="currentColor" />
                        <span>Play from here</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: YouTube Player & Synchronized Follow-Along */}
          <div id="epata-live-player-section" className="search-player-panel">
            {!selectedChapter || !activeVideo ? (
              <div className="player-embed-card" style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: 380,
                textAlign: 'center',
                padding: '2.5rem 1.5rem',
                background: 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.01) 100%)',
                border: '1px dashed rgba(255,255,255,0.15)',
                borderRadius: '1rem'
              }}>
                <div style={{
                  width: 64,
                  height: 64,
                  borderRadius: '1.25rem',
                  background: 'rgba(2, 132, 199, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1rem',
                  color: '#38bdf8'
                }}>
                  <Tv size={32} />
                </div>
                <h4 style={{ color: '#ffffff', marginBottom: '0.5rem', fontSize: '1.1rem', fontWeight: 700 }}>
                  Lecture Video & Live Karaoke
                </h4>
                <p style={{ color: '#94a3b8', fontSize: '0.88rem', maxWidth: 340, lineHeight: 1.5 }}>
                  Please select any lecture from the dropdown above to begin video playback and synchronized karaoke speech follow-along.
                </p>
              </div>
            ) : (
              <>
                {/* Embedded 16:9 YouTube Player */}
                <div className="player-embed-card">
                  <div className="player-aspect-frame">
                    <div id={playerSlotId.current} />
                  </div>
                </div>

                

                

            {/* Synchronized Follow-Along Transcript Card */}
            <div className="live-reader-card">
              <div className="live-reader-header">
                <div className="live-reader-title">
                  <Radio size={14} color="#0284c7" />
                  <span>Live Transcript ({currentVideoSegments.length})</span>
                </div>
                <div className="live-reader-actions">
                  <button
                    type="button"
                    className="transcript-download-btn"
                    onClick={handleDownloadTranscript}
                    disabled={currentVideoSegments.length === 0}
                    title="Download transcript text file (plain text)"
                    aria-label="Download plain text transcript"
                  >
                    <Download size={13} />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    className={`auto-scroll-toggle-btn ${isAutoScrollEnabled ? (isUserScrolledAway ? 'paused' : 'active') : ''}`}
                    onClick={handleToggleAutoScroll}
                    title={
                      isUserScrolledAway
                        ? "Auto-scroll paused because you scrolled. Click to resume."
                        : "Toggle auto-scroll to current speaking sentence"
                    }
                  >
                    <ArrowDown size={12} />
                    <span>
                      {isUserScrolledAway
                        ? "Auto-Scroll: PAUSED"
                        : (isAutoScrollEnabled ? "Auto-Scroll: ON" : "Auto-Scroll: OFF")}
                    </span>
                  </button>
                </div>
              </div>

              <div
                ref={liveListRef}
                className="live-sentences-scrollbox"
                onScroll={handleContainerScroll}
              >
                {currentVideoSegments.length === 0 ? (
                  <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
                    No transcript available for this lecture.
                  </div>
                ) : (
                  currentVideoSegments.map((seg, idx) => {
                    const isActive = (idx === activeSegmentIndex);
                    return (
                      <div
                        key={idx}
                        data-seg-index={idx}
                        className={`live-sentence-item ${isActive ? 'active' : ''}`}
                        onClick={() => handlePlayFromTime(seg)}
                        title="Click to play from this sentence"
                      >
                        <span className="sentence-item-time">{formatTime(seg.startMs)}</span>
                        <p className="sentence-item-text">{seg.text}</p>
                        {isActive && (
                          <span className="live-playing-badge" style={{
                            marginLeft: 'auto',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            color: '#0284c7',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem'
                          }}>
                            <Radio size={12} />
                            <span>Speaking</span>
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Floating Resume Auto-Scroll Button */}
              {isUserScrolledAway && isAutoScrollEnabled && (
                <button
                  type="button"
                  className="resume-autoscroll-floating-btn"
                  onClick={handleResumeAutoScroll}
                  title="Jump back and resume auto-scrolling to currently speaking sentence"
                  aria-label="Resume auto-scroll"
                >
                  <ArrowDown size={13} className="resume-icon-bounce" />
                  <span>Resume Auto-Scroll</span>
                </button>
              )}
            </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
