import React, { useContext } from 'react';
import nlp from 'compromise';
import { CorpusContext, type SurfaceSegment } from './components/CorpusContext';

export const parseCSV = (csvText: string) => {
  const lines: string[] = csvText.split('\n').filter((line: string) => line.trim() !== '');
  if (lines.length === 0) return [];
  const headers = lines[0].split(',').map(h => h.trim());
  const parseLine = (line: string) => {
    const result: string[] = []; let current = ''; let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') { inQuotes = !inQuotes; }
      else if (char === ',' && !inQuotes) { result.push(current); current = ''; }
      else { current += char; }
    }
    result.push(current); return result;
  };
  return lines.slice(1).map(line => {
    const values = parseLine(line); const entry: any = {};
    headers.forEach((header, index) => {
      let val = values[index] ? values[index].trim() : '';
      if (val.startsWith('"') && val.endsWith('"')) { val = val.slice(1, -1); }
      entry[header] = val;
    });
    return entry;
  });
};

export const renderStyledText = (text: string) => {
  if (!text) return null;
  // If an even number of asterisks, parts.length is odd.
  // If an odd number of asterisks, parts.length is even.
  const parts = text.split('*');
  
  return parts.map((part, i) => {
    // If it's an odd index, it's inside asterisks, BUT only if it's not the last part of an even-length array (mismatched)
    if (i % 2 === 1) {
        if (i === parts.length - 1) {
            // Mismatched trailing asterisk, just return the text
            return part;
        }
        return <span key={i} className="font-bold text-slate-900 dark:text-slate-200">{part}</span>;
    }
    return part;
  });
};

export const formatToneInput = (value: string) => {
  const map: Record<string, string> = { '1': '¹', '2': '²', '3': '³', '4': '⁴', '?': 'ʔ' };
  return value.replace(/[1234?]/g, m => map[m]);
};

export const parseListName = (fullName: string): { folder: string | null; name: string } => {
  if (!fullName) return { folder: null, name: '' };
  const parts = fullName.split('|');
  if (parts.length > 1) {
    const folder = parts[0].trim();
    const name = parts.slice(1).join('|').trim();
    return { folder: folder || null, name: name || fullName };
  }
  return { folder: null, name: fullName };
};

export const formatListName = (folder: string | null | undefined, name: string): string => {
  const cleanFolder = folder ? folder.replace(/\|/g, '').trim() : '';
  const cleanName = name.replace(/\|/g, '').trim();
  return cleanFolder ? `${cleanFolder}|${cleanName}` : cleanName;
};

export const sanitizeListName = (input: string): string => {
  return input.replace(/\|/g, '').trim();
};

export const isFormAudio = (audio: any): boolean => {
  if (!audio) return false;
  if (typeof audio === 'string') {
    return /(?:_F|\.)\d+(?:_|$)/.test(audio);
  }
  if (audio.formIndex !== undefined && audio.formIndex !== null) return true;
  if (audio.type === 'conjugation' || audio.type === 'form') return true;
  if (audio.form_name || audio.normalized_key) return true;
  if (audio.id && typeof audio.id === 'string' && /(?:_F|\.)\d+(?:_|$)/.test(audio.id)) return true;
  return false;
};

export const isFormAudioId = (id: string): boolean => {
  if (!id) return false;
  return /(?:_F|\.)\d+(?:_|$)/.test(id);
};


const PRONOUN_MAP: Record<string, string> = {
    '1s': '1st person singular',
    '2s': '2nd person singular',
    '3s': '3rd person singular',
    '1p': '1st person plural',
    '1p-in': '1st person plural inclusive',
    '1p-ex': '1st person plural exclusive',
    '1d-in': '1st person dual inclusive',
    '1d-ex': '1st person dual exclusive',
    '2p': '2nd person plural',
    '2d': '2nd person dual',
    '3p': '3rd person plural',
    '3a': '3rd person animate',
    '3i': '3rd person inanimate'
};

const OBJ_MAP: Record<string, string> = {
    '1s': '1st person singular',
    '2s': '2nd person singular',
    '3s': 'singular',
    '3p': 'plural',
    '3a': 'animate',
    '3pa': 'animate plural',
    '3i': 'inanimate',
    '1p': '1st person plural',
    '2p': '2nd person plural',
    '1d-in': '1st person dual inclusive',
    '1d-ex': '1st person dual exclusive',
    '1p-in': '1st person plural inclusive',
    '1p-ex': '1st person plural exclusive',
};

export const getFriendlyLabel = (key: string, showObject = false, hasAnimateContrast = false): string => {
    if (!key) return '';
    const trimmed = key.trim();
    if (!trimmed) return '';

    // Legacy description normalizations
    if (trimmed.includes('3rd person singular present habitual')) return '3rd person singular present habitual';
    if (trimmed.includes('1st person singular with animate object') || trimmed.includes('1st person singular with animate/ inanimate object')) return '1st person singular present (animate)';
    if (trimmed.includes('1st person singular with inanimate object')) return '1st person singular present (inanimate)';
    if (trimmed.includes('imperative with animate direct') || trimmed.includes('imperative with animate/ inanimate direct')) return '2nd person singular imperative (animate)';
    if (trimmed.includes('imperative with inanimate direct')) return '2nd person singular imperative (inanimate)';
    if (trimmed.includes('non-progressive remote past')) return '3rd person singular completive past';
    if (trimmed.includes('habitual past')) return '3rd person singular habitual past';

    const parts = trimmed.split('|');
    if (parts.length >= 3) {
        if (parts[0] === 'noun') {
            const nType = (parts[1] || '').trim().toLowerCase();
            if (nType === 'singular' || nType === 'singular inanimate') return 'Singular';
            if (nType === 'singular animate') return 'Singular (animate)';
            if (nType === 'plural' || nType === 'plural inanimate') return 'Plural';
            if (nType === 'plural animate') return 'Plural (animate)';
            if (nType === 'unknown' || !nType) return 'Noun';
            return nType.charAt(0).toUpperCase() + nType.slice(1);
        }
        
        const subj = PRONOUN_MAP[parts[0]] || parts[0];
        const tense = parts[2];
        
        let label = `${subj} ${tense}`.trim();
        const obj = (parts[1] || '').trim();
        const isNonDefaultObject = obj && obj !== 'none' && obj !== '3s' && obj !== 'singular';
        if ((showObject || isNonDefaultObject) && obj && obj !== 'none') {
            let objStr = OBJ_MAP[obj] || obj;
            if (hasAnimateContrast) {
                if (obj === '3s') objStr = 'inanimate';
                else if (obj === '3p') objStr = 'inanimate plural';
            }
            label += ` (${objStr} object)`;
        }
        return label;
    }
    
    // Fallback for 2-part noun shorthand or direct noun shorthands
    if (trimmed === 'noun|singular|' || trimmed === 'noun|singular' || trimmed === 'noun:singular') return 'Singular';
    if (trimmed === 'noun|plural|' || trimmed === 'noun|plural' || trimmed === 'noun:plural') return 'Plural';
    if (trimmed === 'noun|plural animate|' || trimmed === 'noun|plural animate') return 'Plural (animate)';
    if (trimmed === 'noun|plural inanimate|' || trimmed === 'noun|plural inanimate') return 'Plural (inanimate)';
    if (trimmed === 'noun|singular animate|' || trimmed === 'noun|singular animate') return 'Singular (animate)';
    return trimmed;
};

export const processFormsContextually = (forms: any[]) => {
    const subjectTenseMap = new Map<string, Set<string>>();
    
    forms.forEach(f => {
        const key = f.form_name || f.label;
        if (!key) return;
        const parts = key.split('|');
        if (parts.length >= 3 && parts[0] !== 'noun') {
            const subjTense = `${parts[0]}|${parts[2]}`;
            if (!subjectTenseMap.has(subjTense)) subjectTenseMap.set(subjTense, new Set());
            subjectTenseMap.get(subjTense)!.add(parts[1]);
        }
    });

    return forms.map(f => {
        const key = f.form_name || f.label;
        if (!key) return { ...f, displayLabel: key };
        
        const parts = key.split('|');
        let showObject = false;
        let hasAnimateContrast = false;
        if (parts.length >= 3 && parts[0] !== 'noun') {
            const subjTense = `${parts[0]}|${parts[2]}`;
            const objects = subjectTenseMap.get(subjTense);
            if (objects && objects.size > 1 && parts[1] && parts[1] !== 'none') {
                showObject = true;
                if (objects.has('3a') || objects.has('3pa')) {
                    hasAnimateContrast = true;
                }
            }
        }
        
        return { ...f, displayLabel: getFriendlyLabel(key, showObject, hasAnimateContrast) };
    });
};


export const downloadFile = (content: any, filename: string, type: string) => {
  // Add BOM to content if type is CSV, else raw content
  const finalContent = type === 'text/csv' ? new Uint8Array([0xEF, 0xBB, 0xBF, ...new TextEncoder().encode(content)]) : content;
  const blob = new Blob([finalContent], { type: type + ';charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
};

export const exportDictionaryToCSV = (dictionaryId: string, name: string, words: any[]) => {
  const nbWords = words.filter(w => w.customDictionaryId === dictionaryId);
  const headers = ['Syllabary', 'Transliteration', 'Definition', 'PoS', 'Tone', 'Notes'];
  const rows = [headers.join(',')];
  nbWords.forEach(w => {
    const row = [
      `"${(w.Syllabary || '').replace(/"/g, '""')}"`,
      `"${(w.Entry || '').replace(/"/g, '""')}"`,
      `"${(w.Definition || '').replace(/"/g, '""')}"`,
      `"${(w.PoS || '').replace(/"/g, '""')}"`,
      `"${(w.Entry_Tone || '').replace(/"/g, '""')}"`,
      `"${(w.Notes || '').replace(/"/g, '""')}"`
    ];
    rows.push(row.join(','));
  });
  downloadFile(rows.join('\n'), `${name.replace(/[^a-z0-9]/gi, '_')}.csv`, 'text/csv');
};

export const importDictionaryFromCSV = (file: File, callback: (data: any[]) => void) => {
  const reader = new FileReader();
  reader.onload = (e) => {
    const text = (e.target as FileReader).result as string;
    try {
      const lines = text.split('\n').filter(l => l.trim());
      const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
      if (!headers.includes('Syllabary') || !headers.includes('Transliteration')) {
        throw new Error("Invalid CSV format. Must contain Syllabary, Transliteration, Definition headers.");
      }
      const rawData = parseCSV(text);
      const mappedWords = rawData.map(r => ({
        Entry: r.Transliteration || r.Entry,
        Syllabary: r.Syllabary,
        Definition: r.Definition,
        PoS: r.PoS,
        Entry_Tone: r.Tone || r.Entry_Tone,
        Notes: r.Notes
      }));
      callback(mappedWords);
    } catch (err) {
      alert("Import Failed: " + (err as Error).message);
    }
  };
  reader.readAsText(file);
};

// --- IndexedDB Helpers ---
const DB_NAME = 'cherokee_dict_db';
const STORE_NAME = 'files';
const AUDIO_STORE_NAME = 'user_audio';
const PACKAGE_STORE_NAME = 'packages_data';
const CSV_KEY = 'dictionary_csv';

export const initDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 3);
    request.onupgradeneeded = (event: any) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        db.createObjectStore(AUDIO_STORE_NAME);
      }
      if (!db.objectStoreNames.contains(PACKAGE_STORE_NAME)) {
        db.createObjectStore(PACKAGE_STORE_NAME);
      }
    };
    request.onsuccess = (event: any) => resolve(event.target.result);
    request.onerror = (event: any) => reject(event.target.error);
  });
};

export const savePackageToDB = async (pkg: any, data: any): Promise<boolean> => {
  try {
    const db = await initDB() as IDBDatabase;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(PACKAGE_STORE_NAME, 'readwrite');
      const store = transaction.objectStore(PACKAGE_STORE_NAME);
      const request = store.put({ pkg, data }, pkg.id);
      request.onsuccess = () => resolve(true);
      request.onerror = (e: any) => reject(e.target.error);
    });
  } catch (e) {
    console.error('Failed to save package to IndexedDB', e);
    return false;
  }
};

export const getAllPackagesFromDB = async (): Promise<{ pkg: any, data: any }[]> => {
  try {
    const db = await initDB() as IDBDatabase;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(PACKAGE_STORE_NAME, 'readonly');
      const store = transaction.objectStore(PACKAGE_STORE_NAME);
      const request = store.getAll();
      request.onsuccess = (event: any) => resolve(event.target.result || []);
      request.onerror = (event: any) => reject(event.target.error);
    });
  } catch (e) {
    console.error('Failed to get packages from IndexedDB', e);
    return [];
  }
};

export const deletePackageFromDB = async (pkgId: string): Promise<boolean> => {
  try {
    const db = await initDB() as IDBDatabase;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(PACKAGE_STORE_NAME, 'readwrite');
      const store = transaction.objectStore(PACKAGE_STORE_NAME);
      const request = store.delete(pkgId);
      request.onsuccess = () => resolve(true);
      request.onerror = (e: any) => reject(e.target.error);
    });
  } catch (e) {
    console.error('Failed to delete package from IndexedDB', e);
    return false;
  }
};

export const saveToDB = async (data: any) => {
  const db = await initDB() as IDBDatabase;
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(data, CSV_KEY);
    request.onsuccess = () => resolve(true);
    request.onerror = (e: any) => reject(e.target.error);
  });
};

export const getFromDB = async () => {
  const db = await initDB() as IDBDatabase;
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(CSV_KEY);
    request.onsuccess = (event: any) => resolve(event.target.result);
    request.onerror = (event: any) => reject(event.target.error);
  });
};

export const saveAudioToDB = async (id: string, blob: Blob) => {
  const db = await initDB() as IDBDatabase;
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(AUDIO_STORE_NAME, 'readwrite');
    const store = transaction.objectStore(AUDIO_STORE_NAME);
    // ID is now expected to be in format: speaker_W-123_1 or speaker_S-123_1
    const request = store.put(blob, id);
    request.onsuccess = () => resolve(true);
    request.onerror = (e: any) => reject(e.target.error);
  });
};

export const getAudioFromDB = async (id: string) => {
  const db = await initDB() as IDBDatabase;
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(AUDIO_STORE_NAME, 'readonly');
    const store = transaction.objectStore(AUDIO_STORE_NAME);
    const request = store.get(id);
    request.onsuccess = (event: any) => resolve(event.target.result);
    request.onerror = (event: any) => reject(event.target.error);
  });
};

export const deleteAudioFromDB = async (id: string) => {
  const db = await initDB() as IDBDatabase;
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(AUDIO_STORE_NAME, 'readwrite');
    const store = transaction.objectStore(AUDIO_STORE_NAME);
    const request = store.delete(id);
    request.onsuccess = () => resolve(true);
    request.onerror = (e: any) => reject(e.target.error);
  });
};

export const getAllUserAudioKeys = async () => {
  const db = await initDB() as IDBDatabase;
  return new Promise<string[]>((resolve, reject) => {
    const transaction = db.transaction(AUDIO_STORE_NAME, 'readonly');
    const store = transaction.objectStore(AUDIO_STORE_NAME);
    const request = store.getAllKeys();
    request.onsuccess = (event: any) => resolve(event.target.result);
    request.onerror = (event: any) => reject(event.target.error);
  });
};

// Helper to normalize strings for robust matching (ignores tone numbers, glottal stops, apostrophes, colons, accents, spaces, punctuation)
export const cleanStr = (s?: string) => {
  if (!s) return '';
  const lower = s.toLowerCase();
  if (/[^\x00-\x7F]/.test(lower)) {
    return lower
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[1234¹²³⁴ʔ’'ʼ\s\-:_.,!?;:"()\[\]]/g, '');
  }
  return lower.replace(/[1234\s\-:_.,!?;:"()\[\]']/g, '');
};

/**
 * Strips Cherokee tone marks (combining diacritics, superscript numbers, ASCII tone digits, colons)
 * from a transliteration or syllabary string, returning clean plain text suitable for dictionary lookups.
 */
export function stripTone(str: string | null | undefined): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u02c0-\u02df]/g, '')
    .normalize('NFC')
    .replace(/[1-4¹²³⁴]/g, '')
    .replace(/[:.,!?;:"()]/g, '')
    .trim();
}

/**
 * Strips common English verb citation prefixes like "he's ", "she's ", "it's ", "he is ", "to ", etc.
 */
export const stripEnglishVerbPrefixes = (s: string): string => {
  return (s || '').trim().replace(/^(?:(?:he|she|it|they|he\/she)(?:'s|\s+is|\s+are)?|he,\s*it's|to\s+(?:be\s+)?|to)\s+/i, '');
};

const verbConjugationCache = new Map<string, string[]>();

/**
 * Uses compromise NLP to extract sister verb conjugations and lemmatized forms for English queries.
 * For example: "see" -> ["see", "saw", "sees", "seeing", "seen"]
 * Handles bidirectional lookup (e.g. "saw" expands to "see", "sees", "seen", "seeing")
 * and multi-word verb phrases like "to see", "look at", "wake up".
 */
export const getEnglishVerbConjugations = (query: string): string[] => {
  if (!query) return [];
  const cleanQ = query.trim().toLowerCase();
  if (!/[a-z]/.test(cleanQ)) return [];

  const cached = verbConjugationCache.get(cleanQ);
  if (cached) return cached;

  try {
    const doc = nlp(cleanQ);
    const verbs = doc.verbs();
    if (verbs.length === 0) {
      verbConjugationCache.set(cleanQ, []);
      return [];
    }
    const conjugations = verbs.conjugate();
    const forms = new Set<string>();

    forms.add(cleanQ);
    if (cleanQ.startsWith('to ')) {
      forms.add(cleanQ.slice(3).trim());
    }

    for (const c of conjugations) {
      if (!c) continue;
      for (const val of Object.values(c)) {
        if (typeof val === 'string' && val.trim()) {
          const v = val.trim().toLowerCase();
          if (v.startsWith('will ')) {
            const stripped = v.slice(5).trim();
            if (stripped) forms.add(stripped);
          } else {
            forms.add(v);
          }
        }
      }
    }

    const result = Array.from(forms).filter(f => f.length > 0);
    if (verbConjugationCache.size > 500) verbConjugationCache.clear();
    verbConjugationCache.set(cleanQ, result);
    return result;
  } catch (e) {
    return [];
  }
};

/**
 * Smart transformation of regex patterns containing Cherokee tone digits or classes:
 * - Expands tone digit classes e.g. [1-4] or [¹-⁴] -> [1-4¹²³⁴]
 * - Expands tone numbers [23] -> [2²3³]
 * - Expands standalone digits 1-4 -> [1¹], [2²], [3³], [4⁴]
 * - Preserves regex quantifiers like {1,3} and escapes like \d or \1 intact!
 */
export function transformToneRegex(pattern: string): string {
  let result = '';
  let i = 0;
  const n = pattern.length;

  while (i < n) {
    const ch = pattern[i];

    // Escaped character (e.g. \d, \1, etc.)
    if (ch === '\\' && i + 1 < n) {
      result += ch + pattern[i + 1];
      i += 2;
      continue;
    }

    // Quantifier {n,m} or {n}
    if (ch === '{') {
      const closeBrace = pattern.indexOf('}', i);
      if (closeBrace !== -1) {
        const inside = pattern.slice(i + 1, closeBrace);
        if (/^\d+(?:,\d*)?$/.test(inside)) {
          result += pattern.slice(i, closeBrace + 1);
          i = closeBrace + 1;
          continue;
        }
      }
    }

    // Character class [...]
    if (ch === '[') {
      let closeBracket = i + 1;
      while (closeBracket < n) {
        if (pattern[closeBracket] === '\\') {
          closeBracket += 2;
          continue;
        }
        if (pattern[closeBracket] === ']' && closeBracket > i + 1) {
          break;
        }
        closeBracket++;
      }

      if (closeBracket < n && pattern[closeBracket] === ']') {
        const inside = pattern.slice(i + 1, closeBracket);
        let newInside = '';
        let j = 0;
        while (j < inside.length) {
          if (inside[j] === '\\' && j + 1 < inside.length) {
            newInside += inside[j] + inside[j + 1];
            j += 2;
            continue;
          }
          // Range checks
          if ((inside[j] === '1' || inside[j] === '¹') && inside[j + 1] === '-' && (inside[j + 2] === '4' || inside[j + 2] === '⁴')) {
            newInside += '1-4¹²³⁴';
            j += 3;
            continue;
          }
          if ((inside[j] === '1' || inside[j] === '¹') && inside[j + 1] === '-' && (inside[j + 2] === '3' || inside[j + 2] === '³')) {
            newInside += '1-3¹²³';
            j += 3;
            continue;
          }
          if ((inside[j] === '2' || inside[j] === '²') && inside[j + 1] === '-' && (inside[j + 2] === '4' || inside[j + 2] === '⁴')) {
            newInside += '2-4²³⁴';
            j += 3;
            continue;
          }
          if ((inside[j] === '2' || inside[j] === '²') && inside[j + 1] === '-' && (inside[j + 2] === '3' || inside[j + 2] === '³')) {
            newInside += '2-3²³';
            j += 3;
            continue;
          }
          if ((inside[j] === '3' || inside[j] === '³') && inside[j + 1] === '-' && (inside[j + 2] === '4' || inside[j + 2] === '⁴')) {
            newInside += '3-4³⁴';
            j += 3;
            continue;
          }
          const chIn = inside[j];
          if (chIn === '1' || chIn === '¹') {
            newInside += '1¹';
          } else if (chIn === '2' || chIn === '²') {
            newInside += '2²';
          } else if (chIn === '3' || chIn === '³') {
            newInside += '3³';
          } else if (chIn === '4' || chIn === '⁴') {
            newInside += '4⁴';
          } else {
            newInside += chIn;
          }
          j++;
        }
        result += '[' + newInside + ']';
        i = closeBracket + 1;
        continue;
      }
    }

    // Standalone tone numbers 1-4 or superscripts
    if (ch === '1' || ch === '¹') {
      result += '[1¹]';
    } else if (ch === '2' || ch === '²') {
      result += '[2²]';
    } else if (ch === '3' || ch === '³') {
      result += '[3³]';
    } else if (ch === '4' || ch === '⁴') {
      result += '[4⁴]';
    } else {
      result += ch;
    }
    i++;
  }

  return result;
}

export function isCedEntry(entry?: any): boolean {
  if (!entry) return false;
  const s = (entry.Source || entry.source || '').toLowerCase().trim();
  if (s === 'ced' || s === 'rrd' || s.includes('durbin feeling') || s.includes('feeling 1975') || s.includes('cherokee nation')) return true;
  const sl = (entry.Source_Long || '').toLowerCase().trim();
  if (sl.includes('durbin feeling') || sl.includes('feeling 1975') || sl.includes('cherokee nation') || sl === 'ced' || sl.includes('raven rock')) return true;
  if (entry.sources) {
    if (entry.sources['cn-app-dictionary.csv']) return true;
    if (entry.sources['hierarchical-dict.json']) return true;
    const lilySource = (entry.sources['lily-dict.csv']?.Source || '').toLowerCase().trim();
    if (lilySource === 'ced' || lilySource === 'rrd' || lilySource.includes('feeling')) return true;
  }
  return false;
}

export function isCedForm(form?: any, entry?: any): boolean {
  if (form) {
    const s = (form.source || '').toLowerCase().trim();
    if (s === 'ced' || s === 'rrd' || s.includes('durbin feeling') || s.includes('feeling 1975')) return true;
    if (s && s !== 'ced' && s !== 'rrd') return false;
  }
  return isCedEntry(entry);
}

export function isCedSentence(sentence?: any, source?: string | null): boolean {
  const s = (source || sentence?.source || sentence?.['source file'] || '').toLowerCase().trim();
  return s === 'ced' || s.includes('durbin feeling') || s.includes('feeling 1975') || s === 'cn-app-dictionary.csv';
}

export const getRenderedTonesForEntry = (
  entry: any,
  orthography: ToneOrthography,
  translitStyle: TransliterationStyle
): string[] => {
  if (!entry || !isCedEntry(entry)) return [];
  if (!entry._renderedTonesCache) {
    entry._renderedTonesCache = new Map<string, string[]>();
  }
  const cacheKey = `${orthography}_${translitStyle}`;
  const cached = entry._renderedTonesCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const results: string[] = [];
  const rawSources = new Set<string>();
  if (entry.Entry_Tone) rawSources.add(entry.Entry_Tone);
  if (entry.tone) rawSources.add(entry.tone);
  if (entry.tone1) rawSources.add(entry.tone1);
  if (entry.tone2) rawSources.add(entry.tone2);
  if (entry.sources) {
    for (const s of Object.values(entry.sources as Record<string, any>)) {
      if (s['Tone and length 1']) rawSources.add(s['Tone and length 1']);
      if (s['Tone and length 2']) rawSources.add(s['Tone and length 2']);
      if (s.Entry_Tone) rawSources.add(s.Entry_Tone);
      if (s.Tone) rawSources.add(s.Tone);
      if (s.tone) rawSources.add(s.tone);
      if (s.tone1) rawSources.add(s.tone1);
      if (s.tone2) rawSources.add(s.tone2);
    }
  }

  const practical = entry.Entry || entry.translit || entry.surface_spelling || '';
  for (const raw of rawSources) {
    if (raw) {
      results.push(raw);
      if (hasToneMarks(raw)) {
        const converted = convertToneText(raw, orthography, translitStyle, practical);
        if (converted && converted !== raw) results.push(converted);
      }
    }
  }
  entry._renderedTonesCache.set(cacheKey, results);
  return results;
};

export const getRenderedTonesForForm = (
  f: any,
  orthography: ToneOrthography,
  translitStyle: TransliterationStyle,
  parentEntry?: any
): string[] => {
  if (!f || !isCedForm(f, parentEntry)) return [];
  if (!f._renderedTonesCache) {
    f._renderedTonesCache = new Map<string, string[]>();
  }
  const cacheKey = `${orthography}_${translitStyle}`;
  const cached = f._renderedTonesCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const results: string[] = [];
  const rawSources = new Set<string>();
  if (f.tone) rawSources.add(f.tone);
  if (f.tone1) rawSources.add(f.tone1);
  if (f.tone2) rawSources.add(f.tone2);
  if (f.Entry_Tone) rawSources.add(f.Entry_Tone);

  const practical = f.surface_spelling || f.translit || '';
  for (const raw of rawSources) {
    if (raw) {
      results.push(raw);
      if (hasToneMarks(raw)) {
        const converted = convertToneText(raw, orthography, translitStyle, practical);
        if (converted && converted !== raw) results.push(converted);
      }
    }
  }
  f._renderedTonesCache.set(cacheKey, results);
  return results;
};

export const MINI_FORM_KEYS = new Set([
  '1s|3a|present',
  '2s|3a|imperative',
  '1s|3s|present',
  '1s|present',
  '2s|3s|imperative',
  '2s|imperative',
  '3s|3s|present',
  '3s|present',
  '3s|3s|habitual',
  '3s|habitual',
  '3s|3s|infinitive',
  '3s|infinitive',
  '3s|3s|completive past',
  '3s|3s|past',
  '3s|past',
  'completive past',
  'present',
  'present_1sg',
  'imperfective',
  'perfective',
  'imperative',
  'infinitive',
  'noun|singular|',
  'noun|singular',
  'noun:singular',
  'singular',
  'noun|plural|',
  'noun|plural',
  'noun:plural',
  'plural'
]);

export const isMiniForm = (f?: any, labelOrKey?: string): boolean => {
  if (!f && !labelOrKey) return false;
  const k = (labelOrKey || f?.form_name || f?.label || f?.normalized_key || f?.slotKey || '').toLowerCase().trim();
  if (k && MINI_FORM_KEYS.has(k)) return true;
  if (k.startsWith('1s|3a|present') || k.startsWith('2s|3a|imperative') || k.startsWith('1s|3s|present') || k.startsWith('2s|3s|imperative')) return true;
  if (k.startsWith('3s|3s|present') || k.startsWith('3s|3s|habitual') || k.startsWith('3s|3s|infinitive') || k.startsWith('3s|3s|completive past')) return true;
  if (k.startsWith('noun|singular') || k.startsWith('noun|plural')) return true;

  const l = (f?.displayLabel || f?.label || '').toLowerCase();
  if (
    l.includes('1st present') ||
    l.includes('2nd imperative') ||
    l.includes('3rd present') ||
    l.includes('3rd habitual') ||
    l.includes('infinitive') ||
    l.includes('completive past') ||
    l.includes('singular') ||
    l.includes('plural')
  ) {
    if (!l.includes('1st imperative') && !l.includes('first person imperative') && !l.includes('2nd present')) {
      return true;
    }
  }

  if (f?.source === 'ced') return true;
  return false;
};

export function matchesPosFilter(entryPoS: string | undefined, filter: string): boolean {
  if (!filter || filter === "All") return true;
  if (!entryPoS || filter.trim().toLowerCase() === 'other') return false;

  const parts = entryPoS.split(',').map(p => p.trim().toLowerCase()).filter(Boolean);
  const filterLower = filter.trim().toLowerCase();

  // Superclass: "verb" includes "verb", "verb (transitive)", "verb (intransitive)", etc.
  if (filterLower === 'verb') {
    return parts.some(p => p === 'verb' || p === 'verb (transitive)' || p === 'verb (intransitive)' || p.startsWith('verb'));
  }

  if (filterLower === 'verb (transitive)') {
    return parts.some(p => p === 'verb (transitive)' || p === 'transitive verb' || p === 'v.t.');
  }

  if (filterLower === 'verb (intransitive)') {
    return parts.some(p => p === 'verb (intransitive)' || p === 'intransitive verb' || p === 'v.i.');
  }

  return parts.includes(filterLower);
}

// --- SEARCH ALGORITHM ---
export const performSearch = (query: string, allData: any[], sentences: any[], entryToSentencesMap: Map<string, string[]>, settings: any, customDictionaries: any, userNotes: any, posFilter: string, searchScope: string, prioritizedSources: string[] = [], rootMap: Map<string, any> = new Map(), wordFormsLookupMap: Map<string, any[]> = new Map()) => {
  if (!query) return [];
  const lowerQuery = query.toLowerCase().trim();
  const nfcQuery = lowerQuery.normalize('NFC');
  const normQuery = cleanStr(query);

  const enableEnglishConjugations = settings?.englishConjugations !== false && !settings?.enableRegex;
  const englishAltForms = enableEnglishConjugations ? getEnglishVerbConjugations(lowerQuery) : [];

  // Detect Tone in Query:
  // Diacritics: accents (\u0300-\u036f, áàâǎ etc.) or vowel length colon
  const hasDiacritics = /[\u0300-\u036fáàâǎéèêěíìîǐóòôǒúùûǔ]|(?<=[aeiouvAEIOUV]):/.test(nfcQuery);
  // Numbers: ASCII 1-4 or superscripts ¹²³⁴
  const hasToneNumbers = /[1-4¹²³⁴]/.test(nfcQuery);
  const hasRegexDigits = Boolean(settings?.enableRegex && (/\\[dD]|\[[0-9]/.test(query)));
  const queryHasTone = hasDiacritics || hasToneNumbers || hasRegexDigits;

  // Selected orthography and transliteration style
  const selectedOrthography = getToneOrthographySetting(settings);
  const translitStyle = getTransliterationStyleSetting(settings);

  // Target orthographies according to user specification:
  // - If diacritics: match MCO and selected tone orthography (if selected is not diacritic)
  // - If numbers: match Durbin (feeling_1975) and selected orthography (if selected is not numbered)
  const targetOrthoSet = new Set<ToneOrthography>();
  targetOrthoSet.add(selectedOrthography);
  if (hasToneNumbers || hasRegexDigits) {
    targetOrthoSet.add('feeling_1975');
  }
  if (hasDiacritics) {
    targetOrthoSet.add('mco');
  }
  const activeToneOrthographies = Array.from(targetOrthoSet);

  // Bulletproof Settings Fallback
  const searchLangs = settings?.searchLangs || {};
  const searchScopes = settings?.searchScopes || {};
  
  let activeLangs = {
      translit: searchLangs.translit !== false,
      syllabary: searchLangs.syllabary !== false,
      english: searchLangs.english !== false
  };

  // CRITICAL FAIL-SAFE: If all primary languages are false (corrupted settings), 
  // we MUST force them to true, otherwise search yields mathematically zero results!
  if (!activeLangs.translit && !activeLangs.syllabary && !activeLangs.english) {
      activeLangs.translit = true;
      activeLangs.syllabary = true;
      activeLangs.english = true;
  }

  const activeScopes = {
      main: searchScopes.main !== false,
      otherForms: searchScopes.otherForms !== false,
      notes: !!searchScopes.notes,
      sentences: !!searchScopes.sentences,
      roots: !!searchScopes.roots
  };

  let regex: RegExp | null = null;
  if (settings?.enableRegex) {
    try {
      const regexQuery = transformToneRegex(query.trim());
      regex = new RegExp(regexQuery, 'i');
    } catch (e) { }
  }

  // Helper strings for number/superscript tone matching
  const qSuperscript = nfcQuery.replace(/1/g, '¹').replace(/2/g, '²').replace(/3/g, '³').replace(/4/g, '⁴');
  const qDigits = nfcQuery.replace(/¹/g, '1').replace(/²/g, '2').replace(/³/g, '3').replace(/⁴/g, '4');

  const testToneMatchScore = (toneStr?: string): number => {
    if (!toneStr) return 0;
    const nfcTone = toneStr.normalize('NFC').toLowerCase();
    if (regex) {
      if (regex.test(nfcTone)) return 100;
      const nfcToneDigits = nfcTone.replace(/¹/g, '1').replace(/²/g, '2').replace(/³/g, '3').replace(/⁴/g, '4');
      if (regex.test(nfcToneDigits)) return 100;
      return 0;
    }

    const nfcToneDigits = nfcTone.replace(/¹/g, '1').replace(/²/g, '2').replace(/³/g, '3').replace(/⁴/g, '4');

    let s = 0;
    if (nfcTone === nfcQuery || nfcTone === qSuperscript || nfcToneDigits === qDigits) {
      s = 120;
    } else if (nfcTone.startsWith(nfcQuery) || nfcTone.startsWith(qSuperscript) || nfcToneDigits.startsWith(qDigits)) {
      s = 70;
    } else if (nfcTone.includes(nfcQuery) || nfcTone.includes(qSuperscript) || nfcToneDigits.includes(qDigits)) {
      s = 15;
    }

    if (s > 0) {
      const targetLen = nfcTone.length || 1;
      const qLen = nfcQuery.length || 1;
      const ratio = Math.min(1.0, qLen / targetLen);
      s += (ratio * 35);
    }
    return s;
  };

  const queryWithTones = lowerQuery.replace(/[1234?]/g, m => ({ '1': '¹', '2': '²', '3': '³', '4': '⁴', '?': 'ʔ' }[m] || m));
  const queryHasSyllabary = /[\u13A0-\u13FF\uAB70-\uABBF]/.test(lowerQuery);
  const baseQueryLen = Math.max(lowerQuery.length, normQuery.length || 1);

  const testMatchScore = (str?: string, isCherokeeWord = false) => {
    if (!str) return 0;
    if (regex) return regex.test(str) ? 100 : 0;

    // Fast skip: if query has no Cherokee syllabary, a syllabary string can never match
    if (!queryHasSyllabary) {
      const c0 = str.charCodeAt(0);
      if ((c0 >= 0x13A0 && c0 <= 0x13FF) || (c0 >= 0xAB70 && c0 <= 0xABBF)) return 0;
    }

    const fLower = str.toLowerCase();
    const normF = cleanStr(fLower);

    // Fast substring pre-check: if neither fLower nor normF contains the query, it cannot match any tier
    const hasLower = fLower.includes(lowerQuery) || (queryWithTones !== lowerQuery && fLower.includes(queryWithTones));
    const hasNorm = normF.length > 0 && normQuery.length > 0 && normF.includes(normQuery);
    if (!hasLower && !hasNorm) return 0;

    let s = 0;

    // 1. Exact Match (Exact case or normalized tone/punctuation match)
    if (fLower === lowerQuery || fLower === queryWithTones || (normF.length > 0 && normF === normQuery)) {
      s = 120;
    } else if (str.includes(',') || str.includes(';') || str.includes('/')) {
      // Check comma/semicolon/slash-separated glosses or alternates for exact match
      const subParts = str.split(/[,;/]\s*/);
      if (subParts.length > 1) {
        for (const p of subParts) {
          const pLower = p.trim().toLowerCase();
          const normP = cleanStr(pLower);
          if (pLower === lowerQuery || pLower === queryWithTones || (normP.length > 0 && normP === normQuery)) {
            s = 120;
            break;
          }
        }
      }
    }

    if (s === 0) {
      // 2. Starts With Match (at string start or right after standard Cherokee verb pronoun prefix like a-, u-, ga-, ji-, tsi-, hi-)
      const stemTrimmed = isCherokeeWord ? normF.replace(/^([auv]|ga|ji|tsi|hi|de|da)/, '') : '';
      if (
        fLower.startsWith(lowerQuery) || fLower.startsWith(queryWithTones) ||
        (normF.length > 0 && normF.startsWith(normQuery)) ||
        (stemTrimmed.length > 0 && stemTrimmed.startsWith(normQuery))
      ) {
        s = 70;
      }
      // 3. Contains Substring Match
      else {
        s = 15;
      }
    }

    // Boost shorter matching strings (ratio of query length to target string length)
    const targetLen = Math.max(str.length, normF.length || 1);
    const ratio = Math.min(1.0, baseQueryLen / targetLen);
    return s + (ratio * 35);
  };

  // Pre-compile English targets once per search call (instead of per entry/field)
  const allEnglishQueries = [lowerQuery];
  if (englishAltForms.length > 0) {
    for (const alt of englishAltForms) {
      if (alt !== lowerQuery) allEnglishQueries.push(alt);
    }
  }
  const compiledEnglishTargets = allEnglishQueries.map(q => {
    const normQ = cleanStr(q);
    return {
      q,
      normQ,
      qLen: Math.max(q.length, normQ.length || 1),
      isSimpleAscii: /^[a-z0-9]+$/.test(q) && q === normQ
    };
  });

  const testEnglishMatchScore = (str?: string): number => {
    if (!str) return 0;
    if (regex) return regex.test(str) ? 100 : 0;

    const fLower = str.toLowerCase();
    let normF: string | null = null;
    let stripped: string | null = null;
    let normStripped: string | null = null;
    let subParts: string[] | null = null;
    const hasDelimiters = str.includes(',') || str.includes(';') || str.includes('/');

    let bestScore = 0;

    for (let i = 0; i < compiledEnglishTargets.length; i++) {
      const { q, normQ, qLen, isSimpleAscii } = compiledEnglishTargets[i];

      // Ultra-fast substring pre-check skips 99.5% of non-matching strings in nanoseconds
      if (isSimpleAscii) {
        if (!fLower.includes(q)) continue;
      } else {
        if (normF === null) normF = cleanStr(fLower);
        if (!fLower.includes(q) && !(normF.length > 0 && normF.includes(normQ))) continue;
      }

      if (normF === null) normF = cleanStr(fLower);
      let s = 0;

      // 1. Exact Match
      if (fLower === q || (normF.length > 0 && normF === normQ)) {
        s = 120;
      } else if (hasDelimiters) {
        if (subParts === null) subParts = str.split(/[,;/]\s*/);
        if (subParts.length > 1) {
          for (let j = 0; j < subParts.length; j++) {
            const pLower = subParts[j].trim().toLowerCase();
            const normP = cleanStr(pLower);
            if (pLower === q || (normP.length > 0 && normP === normQ)) {
              s = 120;
              break;
            }
          }
        }
      }

      // Check stripped English verb prefixes (e.g. "to see" -> "see", "he's seeing" -> "seeing")
      if (s === 0) {
        if (stripped === null) {
          stripped = stripEnglishVerbPrefixes(fLower);
          normStripped = cleanStr(stripped);
        }
        if (stripped === q || (normStripped!.length > 0 && normStripped === normQ)) {
          s = 120;
        } else if (hasDelimiters) {
          if (subParts === null) subParts = str.split(/[,;/]\s*/);
          if (subParts.length > 1) {
            for (let j = 0; j < subParts.length; j++) {
              const pStripped = stripEnglishVerbPrefixes(subParts[j].trim().toLowerCase());
              const normPStripped = cleanStr(pStripped);
              if (pStripped === q || (normPStripped.length > 0 && normPStripped === normQ)) {
                s = 120;
                break;
              }
            }
          }
        }
      }

      // 2. Starts With Match
      if (s === 0) {
        if (stripped === null) {
          stripped = stripEnglishVerbPrefixes(fLower);
          normStripped = cleanStr(stripped);
        }
        if (
          fLower.startsWith(q) ||
          (normF.length > 0 && normF.startsWith(normQ)) ||
          (stripped.length > 0 && stripped.startsWith(q)) ||
          (normStripped!.length > 0 && normStripped!.startsWith(normQ))
        ) {
          s = 70;
        } else if (hasDelimiters) {
          if (subParts === null) subParts = str.split(/[,;/]\s*/);
          if (subParts.length > 1) {
            for (let j = 0; j < subParts.length; j++) {
              const pLower = subParts[j].trim().toLowerCase();
              const pStripped = stripEnglishVerbPrefixes(pLower);
              const normPStripped = cleanStr(pStripped);
              if (
                pLower.startsWith(q) ||
                (pStripped.length > 0 && pStripped.startsWith(q)) ||
                (normPStripped.length > 0 && normPStripped.startsWith(normQ))
              ) {
                s = 70;
                break;
              }
            }
          }
        }
      }

      // 3. Contains Substring Match
      if (s === 0) {
        s = 15;
      }

      const targetLen = Math.max(str.length, normF.length || 1);
      const ratio = Math.min(1.0, qLen / targetLen);
      const total = s + (ratio * 35);
      if (total > bestScore) {
        bestScore = total;
      }
    }

    return bestScore;
  };

  // SENTENCE MODE
  if (searchScope === 'sentences') {
    // 1. Text Match in Sentences
    const textMatches: any[] = sentences.map(s => {
      let score = 0;
      if (queryHasTone) {
        if (s.tone && isCedSentence(s, s.source)) {
          for (const ortho of activeToneOrthographies) {
            const converted = convertToneText(s.tone, ortho, translitStyle, s.translit);
            score = Math.max(score, testToneMatchScore(converted), testToneMatchScore(s.tone));
          }
        }
      } else {
        const fields: string[] = [];
        if (activeLangs.translit) fields.push(s.translit);
        if (activeLangs.syllabary) fields.push(s.syllabary);

        for (const f of fields) {
          if (!f) continue;
          score = Math.max(score, testMatchScore(f));
        }

        if (activeLangs.english && s.english) {
          score = Math.max(score, testEnglishMatchScore(s.english));
        }
      }
      return { item: s, score, type: 'text' };
    }).filter(x => x.score > 0);

    // 2. Deep Search (Dictionary Links)
    // Find dictionary entries that match, then get their sentences
    const dictMatches = allData.filter(entry => {
      if (queryHasTone) {
        if (!isCedEntry(entry)) return false;
        for (const ortho of activeToneOrthographies) {
          const tones = getRenderedTonesForEntry(entry, ortho, translitStyle);
          for (const t of tones) {
            if (testToneMatchScore(t) > 0) return true;
          }
        }
        return false;
      }
      if (activeLangs.translit && ((entry.Entry && testMatchScore(entry.Entry, true) > 0) || (entry.translit && testMatchScore(entry.translit, true) > 0))) return true;
      if (activeLangs.syllabary && ((entry.Syllabary && testMatchScore(entry.Syllabary, true) > 0) || (entry.syllabary && testMatchScore(entry.syllabary, true) > 0))) return true;
      if (activeLangs.english) {
        if (entry.Definition && testEnglishMatchScore(entry.Definition) > 0) return true;
        if (entry.definition && testEnglishMatchScore(entry.definition) > 0) return true;
        if (entry.sources) {
          for (const s of Object.values(entry.sources as Record<string, any>)) {
            if (s.Translations && testEnglishMatchScore(s.Translations) > 0) return true;
            if (s.Definition && testEnglishMatchScore(s.Definition) > 0) return true;
            if (s.English && testEnglishMatchScore(s.English) > 0) return true;
            if (s['English gloss 1'] && testEnglishMatchScore(s['English gloss 1']) > 0) return true;
            if (s['English gloss 2'] && testEnglishMatchScore(s['English gloss 2']) > 0) return true;
            if (s['English Glosses Combined'] && testEnglishMatchScore(s['English Glosses Combined']) > 0) return true;
            if (s['Kirk Verb (English)'] && testEnglishMatchScore(s['Kirk Verb (English)']) > 0) return true;
            if (s['Verb'] && testEnglishMatchScore(s['Verb']) > 0) return true;
            if (s['Culturev_Entry'] && testEnglishMatchScore(s['Culturev_Entry']) > 0) return true;
            if (s['_norm_engl'] && testEnglishMatchScore(s['_norm_engl']) > 0) return true;
          }
        }
      }
      return false;
    });

    const deepMatches: any[] = [];
    const seenSentences = new Set(textMatches.map(m => m.item.id));
    const sentenceById = new Map<string, any>();
    for (let i = 0; i < sentences.length; i++) {
      const s = sentences[i];
      if (s && s.id) sentenceById.set(s.id, s);
    }

    dictMatches.forEach(entry => {
      const linkedSentences = Array.from(new Set([
        ...(entryToSentencesMap.get(entry.id) || []),
        ...(entryToSentencesMap.get(entry.Index) || []),
        ...(entryToSentencesMap.get((entry as any).merged_id) || []),
        ...((entry as any).sources?.['lily-dict.csv']?.Index ? (entryToSentencesMap.get((entry as any).sources['lily-dict.csv'].Index) || []) : [])
      ]));
      linkedSentences.forEach(sId => {
        if (!seenSentences.has(sId)) {
          const s = sentenceById.get(sId);
          if (s) {
            deepMatches.push({ item: s, score: 25, type: 'deep', via: entry });
            seenSentences.add(sId);
          }
        }
      });
    });

    return [...textMatches, ...deepMatches].sort((a, b) => b.score - a.score);
  }

  const combinedMode = getCombinedCedVerbsMode(settings);

  const getMatchTier = (s: number) => {
    if (s >= 120) return 3; // Exact match tier
    if (s >= 70) return 2;  // Starts with tier
    if (s >= 15) return 1;  // Contains tier
    return 0;
  };

  const isBetterMatch = (newScore: number, newIsMini: boolean, currentScore: number, currentIsMini: boolean): boolean => {
    if (currentScore <= 0) return newScore > 0;
    if (newScore <= 0) return false;

    const newTier = getMatchTier(newScore);
    const currentTier = getMatchTier(currentScore);

    // 1. Higher match tier always wins (e.g. Exact match tier 3 beats StartsWith tier 2)
    if (newTier !== currentTier) {
      return newTier > currentTier;
    }

    // 2. Within the same match tier, prioritize mini forms!
    if (newIsMini !== currentIsMini) {
      return newIsMini; // true beats false
    }

    // 3. If both are mini (or both are non-mini), higher score wins
    return newScore > currentScore;
  };

  // --- DICTIONARY MODE LOOP: O(N) where N is number of base entries. ---
  const mappedResults = allData.map(entry => {
    if (entry.is_combined_part_b && combinedMode !== 'full') {
      return null;
    }
    const hidePartBFromParent = !entry.is_combined_part_b && Boolean(entry.combined_part_b_id) && combinedMode === 'full';
    const parentShimFormsSet = hidePartBFromParent ? new Set<string>(Array.isArray(entry.shim?.forms) ? entry.shim.forms : []) : null;
    let score = 0;
    let matchedForm: { syllabary?: string; translit?: string; label?: string; tone?: string; tone1?: string; tone2?: string; matchedByTone?: boolean } | null = null;
    let mainMatchScore = 0;
    let cherokeeMainScore = 0;
    let otherFormMatchScore = 0;
    let otherFormIsMini = false;
    const isPersonal = customDictionaries && customDictionaries[entry.Source];

    if (posFilter !== "All") {
      if (!matchesPosFilter(entry.PoS, posFilter)) return null;
    }

    // --- TONE SEARCH MODE (Strictly filters words without matching tone) ---
    if (queryHasTone) {
      if (!isCedEntry(entry)) {
        return null;
      }
      let primaryToneScore = 0;
      let altSpellingMatchScore = 0;
      let matchedSpellingObj: any = null;

      // 1. Check Main Entry Tone
      if (activeScopes.main) {
        for (const ortho of activeToneOrthographies) {
          const tones = getRenderedTonesForEntry(entry, ortho, translitStyle);
          for (const t of tones) {
            mainMatchScore = Math.max(mainMatchScore, testToneMatchScore(t));
          }
        }
        primaryToneScore = mainMatchScore;

        // Check alternate spellings tone
        if (entry.alternate_spellings && Array.isArray(entry.alternate_spellings)) {
          for (const alt of entry.alternate_spellings) {
            const toneCandidates = [alt.tone, alt.tone1, alt.tone2].filter(Boolean) as string[];
            for (const rawTone of toneCandidates) {
              for (const ortho of activeToneOrthographies) {
                const rendered = convertToneText(rawTone, ortho, translitStyle, alt.translit);
                const tScore = Math.max(testToneMatchScore(rendered), testToneMatchScore(rawTone));
                if (tScore > altSpellingMatchScore) {
                  altSpellingMatchScore = tScore;
                  matchedSpellingObj = {
                    translit: alt.translit,
                    syllabary: alt.syllabary,
                    tone: rawTone,
                    matchedByTone: true
                  };
                }
              }
            }
          }
        }
        if (altSpellingMatchScore > mainMatchScore) {
          mainMatchScore = altSpellingMatchScore;
        }
        cherokeeMainScore = mainMatchScore;
      }

      // 2. Check Other Forms Tone
      if (activeScopes.otherForms) {
        // Legacy Other_Forms
        if (entry.Other_Forms) {
          const forms = entry.Other_Forms.split('|');
          forms.forEach((form: string) => {
            const parts = form.split(':');
            if (parts.length > 1) {
              const label = parts[0];
              const values = parts[1].split('^');
              const translit = values[0];
              const syllabary = values[1];
              const tone = values[2];

              if (tone) {
                for (const ortho of activeToneOrthographies) {
                  const rendered = convertToneText(tone, ortho, translitStyle, translit);
                  const fScore = Math.max(testToneMatchScore(rendered), testToneMatchScore(tone));
                  const fIsMini = isMiniForm(null, label);
                  if (isBetterMatch(fScore, fIsMini, otherFormMatchScore, otherFormIsMini)) {
                    otherFormMatchScore = fScore;
                    otherFormIsMini = fIsMini;
                    matchedForm = { translit, syllabary, label, tone, matchedByTone: true };
                  }
                }
              }
            }
          });
        }

        // Imported word_forms
        const idSet = new Set<string>();
        if (entry.id != null) idSet.add(String(entry.id));
        if (entry.Index != null) idSet.add(String(entry.Index));
        if ((entry as any).merged_id != null) idSet.add(String((entry as any).merged_id));
        if ((entry as any).sources?.['lily-dict.csv']?.Index != null) idSet.add(String((entry as any).sources['lily-dict.csv'].Index));

        const extractMatchedForms = (idStr: string | null) => {
          if (!idStr) return;
          const entryForms = wordFormsLookupMap.get(idStr);
          if (entryForms) {
            entryForms.forEach((f: any) => {
              if (hidePartBFromParent && f.is_shim) return;
              for (const ortho of activeToneOrthographies) {
                const tones = getRenderedTonesForForm(f, ortho, translitStyle, entry);
                for (const t of tones) {
                  const fScore = testToneMatchScore(t);
                  const fIsMini = isMiniForm(f);
                  if (isBetterMatch(fScore, fIsMini, otherFormMatchScore, otherFormIsMini)) {
                    otherFormMatchScore = fScore;
                    otherFormIsMini = fIsMini;
                    matchedForm = {
                      translit: f.surface_spelling || f.translit,
                      syllabary: f.syllabary,
                      label: f.form_name || f.label || f.name,
                      tone: f.tone,
                      tone1: f.tone1,
                      tone2: f.tone2,
                      matchedByTone: true
                    };
                  }
                }
              }
            });
          }
        };

        idSet.forEach(idStr => extractMatchedForms(idStr));
      }

      // Strictly filter out words whose tone does not match
      if (mainMatchScore === 0 && otherFormMatchScore === 0) {
        return null;
      }

      let activeMatchedForm = null;
      let activeMatchedSpelling = null;
      if (altSpellingMatchScore > 0 && altSpellingMatchScore >= primaryToneScore) {
        activeMatchedSpelling = matchedSpellingObj;
      }
      if (otherFormMatchScore > 0 && otherFormMatchScore >= mainMatchScore) {
        score = otherFormMatchScore;
        activeMatchedForm = matchedForm;
      } else {
        score = mainMatchScore;
        activeMatchedForm = null;
      }

      const entryId = parseInt(entry.Index || entry.id || "0");
      const srcLower = (entry.Source || entry.source || "").toLowerCase();
      const isCed = isCedEntry(entry);
      const id = entry.id || entry.Index || (entry as any).merged_id;
      const rootEntry = (entry.id != null ? rootMap.get(entry.id) : null) ||
                        (entry.Index != null ? rootMap.get(entry.Index) : null) ||
                        ((entry as any).merged_id != null ? rootMap.get((entry as any).merged_id) : null) ||
                        ((entry as any).sources?.['lily-dict.csv']?.Index != null ? rootMap.get((entry as any).sources['lily-dict.csv'].Index) : null) ||
                        (id != null ? rootMap.get(id) : null);
      const hasVerbRoot = Boolean(rootEntry && (entry.PoS?.toLowerCase().startsWith('v') || entry.sources?.['hierarchical-dict.json'] || !isEmptyRoot(rootEntry)));

      // Priority CED Source boost
      if (isCed || srcLower === 'ced' || srcLower.includes('durbin feeling') || srcLower.includes('cherokee nation')) {
        score += 80;
      }

      if (customDictionaries[entry.Source]) score += 60;
      else if (entryId >= 100000) score += 60;
      if (entry.Source && prioritizedSources.includes(entry.Source.toLowerCase())) score += 60;

      // Gold standard sources boost (once for CED/official sources)
      if (entry.sources) {
        if (entry.sources['cn-app-dictionary.csv'] || entry.sources['hierarchical-dict.json']) score += 60;
      }

      // Slight bump for verbs with root info so they appear above same-tier entries without root
      if (hasVerbRoot) {
        score += 15;
      }

      // Primary length tie-breaker: shorter entry strings rank higher within same score tier
      const primaryLength = entry.Entry?.length || entry.Syllabary?.length || 0;
      score -= primaryLength * 0.001;

      let matchTier = 0;
      if (isCed && mainMatchScore >= 120) matchTier = 4;
      else if (mainMatchScore >= 120) matchTier = 3;
      else if (score >= 15) matchTier = 1;

      return {
        ...entry,
        score,
        matchTier,
        hasVerbRoot,
        cherokeeMainScore,
        matchedForm: activeMatchedForm,
        matchedSpelling: activeMatchedSpelling,
        matchedRootKey: null,
        searchQuery: query
      };
    }

    // --- STANDARD SEARCH MODE (Non-tone queries) ---
    let primaryCherokeeScore = 0;
    let altSpellingMatchScore = 0;
    let matchedSpellingObj: any = null;

    // 1. Check Main Entry Fields
    if (activeScopes.main) {
      if (activeLangs.translit) {
        if (entry.Entry) mainMatchScore = Math.max(mainMatchScore, testMatchScore(entry.Entry, true));
        if (entry.translit) mainMatchScore = Math.max(mainMatchScore, testMatchScore(entry.translit, true));
        if (entry.surface_spelling) mainMatchScore = Math.max(mainMatchScore, testMatchScore(entry.surface_spelling, true));
        if (entry.practical) mainMatchScore = Math.max(mainMatchScore, testMatchScore(entry.practical, true));
        if (entry.surface_forms) {
          const baseSlot = entry.base_form_slot || (entry.is_combined_part_b ? 'infinitive' : 'present');
          if (!hidePartBFromParent || !parentShimFormsSet?.has(baseSlot)) {
            const val = entry.surface_forms[baseSlot];
            if (typeof val === 'string') mainMatchScore = Math.max(mainMatchScore, testMatchScore(val, true));
          }
        }
        if (entry.sources) {
          for (const s of Object.values(entry.sources as Record<string, any>)) {
            if (s.Practical) mainMatchScore = Math.max(mainMatchScore, testMatchScore(s.Practical, true));
            if (s.Entry) mainMatchScore = Math.max(mainMatchScore, testMatchScore(s.Entry, true));
            if (s.Cherokee) mainMatchScore = Math.max(mainMatchScore, testMatchScore(s.Cherokee, true));
            if (s.practical) mainMatchScore = Math.max(mainMatchScore, testMatchScore(s.practical, true));
            if (s.surface_spelling) mainMatchScore = Math.max(mainMatchScore, testMatchScore(s.surface_spelling, true));
            if (s.Simple_phonetics) mainMatchScore = Math.max(mainMatchScore, testMatchScore(s.Simple_phonetics, true));
          }
        }
      }
      if (activeLangs.syllabary) {
        if (entry.Syllabary) mainMatchScore = Math.max(mainMatchScore, testMatchScore(entry.Syllabary, true));
        if (entry.syllabary) mainMatchScore = Math.max(mainMatchScore, testMatchScore(entry.syllabary, true));
        if (entry.sources) {
          for (const s of Object.values(entry.sources as Record<string, any>)) {
            if (s.Syllabary) mainMatchScore = Math.max(mainMatchScore, testMatchScore(s.Syllabary, true));
            if (s.Headword) mainMatchScore = Math.max(mainMatchScore, testMatchScore(s.Headword, true));
          }
        }
      }
      primaryCherokeeScore = mainMatchScore;

      // Check Alternate Spellings (equal priority for search)
      if (entry.alternate_spellings && Array.isArray(entry.alternate_spellings)) {
        for (const alt of entry.alternate_spellings) {
          let aScore = 0;
          if (activeLangs.translit) {
            if (alt.translit) aScore = Math.max(aScore, testMatchScore(alt.translit, true));
            if (alt.tone) aScore = Math.max(aScore, testMatchScore(alt.tone, true));
            if (alt.tone1) aScore = Math.max(aScore, testMatchScore(alt.tone1, true));
            if (alt.tone2) aScore = Math.max(aScore, testMatchScore(alt.tone2, true));
          }
          if (activeLangs.syllabary && alt.syllabary) {
            aScore = Math.max(aScore, testMatchScore(alt.syllabary, true));
          }
          if (aScore > altSpellingMatchScore) {
            altSpellingMatchScore = aScore;
            matchedSpellingObj = {
              translit: alt.translit,
              syllabary: alt.syllabary,
              tone: alt.tone || alt.tone1 || alt.tone2
            };
          }
        }
      }

      if (altSpellingMatchScore > mainMatchScore) {
        mainMatchScore = altSpellingMatchScore;
      }
      cherokeeMainScore = mainMatchScore;

      if (activeLangs.english) {
        if (entry.Definition) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(entry.Definition));
        if (entry.definition) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(entry.definition));
        if (entry.Definition_Long) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(entry.Definition_Long));
        if (entry.sources) {
          for (const s of Object.values(entry.sources as Record<string, any>)) {
            if (s.Translations) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(s.Translations));
            if (s.Definition) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(s.Definition));
            if (s.English) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(s.English));
            if (s['English gloss 1']) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(s['English gloss 1']));
            if (s['English gloss 2']) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(s['English gloss 2']));
            if (s['English Glosses Combined']) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(s['English Glosses Combined']));
            if (s['Kirk Verb (English)']) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(s['Kirk Verb (English)']));
            if (s['Verb']) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(s['Verb']));
            if (s['Culturev_Entry']) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(s['Culturev_Entry']));
            if (s['_norm_engl']) mainMatchScore = Math.max(mainMatchScore, testEnglishMatchScore(s['_norm_engl']));
          }
        }
      }
    }

    // 2. Check Other Forms (Inflections / Conjugations)
    if (activeScopes.otherForms) {
      // Legacy Other_Forms
      if (entry.Other_Forms) {
        const forms = entry.Other_Forms.split('|');
        forms.forEach((form: string) => {
          const parts = form.split(':');
          if (parts.length > 1) {
            const label = parts[0];
            const values = parts[1].split('^');
            const translit = values[0];
            const syllabary = values[1];
            const tone = values[2];

            let fScore = 0;
            if (activeLangs.translit && translit) fScore = Math.max(fScore, testMatchScore(translit, true));
            if (activeLangs.syllabary && syllabary) fScore = Math.max(fScore, testMatchScore(syllabary, true));
            if (activeLangs.translit && tone) fScore = Math.max(fScore, testMatchScore(tone, true));

            const fIsMini = isMiniForm(null, label);
            if (isBetterMatch(fScore, fIsMini, otherFormMatchScore, otherFormIsMini)) {
              otherFormMatchScore = fScore;
              otherFormIsMini = fIsMini;
              matchedForm = { translit, syllabary, label, tone };
            }
          }
        });
      }

      // Imported word_forms
      const idSet = new Set<string>();
      if (entry.id != null) idSet.add(String(entry.id));
      if (entry.Index != null) idSet.add(String(entry.Index));
      if ((entry as any).merged_id != null) idSet.add(String((entry as any).merged_id));
      if ((entry as any).sources?.['lily-dict.csv']?.Index != null) idSet.add(String((entry as any).sources['lily-dict.csv'].Index));

      const extractMatchedForms = (idStr: string | null) => {
        if (!idStr) return;
        const entryForms = wordFormsLookupMap.get(idStr);
        if (entryForms) {
          entryForms.forEach((f: any) => {
            if (hidePartBFromParent && f.is_shim) return;
            let fScore = 0;
            if (activeLangs.translit) {
              if (f.translit) fScore = Math.max(fScore, testMatchScore(f.translit, true));
              if (f.surface_spelling) fScore = Math.max(fScore, testMatchScore(f.surface_spelling, true));
              if (f.segmented_form) fScore = Math.max(fScore, testMatchScore(f.segmented_form.replace(/[-–—>]/g, ''), true));
              if (f.tone) fScore = Math.max(fScore, testMatchScore(f.tone, true));
              if (f.tone1) fScore = Math.max(fScore, testMatchScore(f.tone1, true));
              if (f.tone2) fScore = Math.max(fScore, testMatchScore(f.tone2, true));
            }
            if (activeLangs.syllabary && f.syllabary) fScore = Math.max(fScore, testMatchScore(f.syllabary, true));

            const fIsMini = isMiniForm(f);
            if (isBetterMatch(fScore, fIsMini, otherFormMatchScore, otherFormIsMini)) {
              otherFormMatchScore = fScore;
              otherFormIsMini = fIsMini;
              matchedForm = { translit: f.surface_spelling || f.translit, syllabary: f.syllabary, label: f.form_name || f.label || f.name, tone: f.tone, tone1: f.tone1, tone2: f.tone2 };
            }
          });
        }
      };

      idSet.forEach(idStr => extractMatchedForms(idStr));

      // Surface forms (non-base inflected forms from hierarchical-dict/base_forms)
      if (entry.surface_forms) {
        const baseSlot = entry.base_form_slot || (entry.is_combined_part_b ? 'infinitive' : 'present');
        for (const [k, val] of Object.entries(entry.surface_forms)) {
          if (k === baseSlot) continue;
          if (hidePartBFromParent && parentShimFormsSet?.has(k)) continue;
          if (typeof val === 'string' && activeLangs.translit) {
            const fScore = testMatchScore(val, true);
            if (isBetterMatch(fScore, true, otherFormMatchScore, otherFormIsMini)) {
              otherFormMatchScore = fScore;
              otherFormIsMini = true;
              matchedForm = { translit: val, label: k };
            }
          }
        }
      }
    }

    // 3. Notes & Roots
    let notesScore = 0;
    if (activeScopes.notes) {
      const note = isPersonal ? entry.Notes : userNotes[entry.Index];
      if (note) notesScore = Math.max(notesScore, testEnglishMatchScore(note));
    }

    let rootScore = 0;
    let matchedRootKey: string | null = null;
    const id = entry.id || entry.Index || (entry as any).merged_id;
    const rootEntry = (entry.id != null ? rootMap.get(entry.id) : null) ||
                      (entry.Index != null ? rootMap.get(entry.Index) : null) ||
                      ((entry as any).merged_id != null ? rootMap.get((entry as any).merged_id) : null) ||
                      ((entry as any).sources?.['lily-dict.csv']?.Index != null ? rootMap.get((entry as any).sources['lily-dict.csv'].Index) : null) ||
                      (id != null ? rootMap.get(id) : null);

    if (activeScopes.roots && rootEntry) {
      if (activeLangs.translit) {
        if (isEmptyRoot(rootEntry)) {
          rootScore = Math.max(rootScore, testMatchScore('∅', true));
        }
        if (rootEntry.root_h) {
          rootScore = Math.max(rootScore, testMatchScore(rootEntry.root_h, true), testMatchScore(formatCommunityRoot(rootEntry.root_h), true));
        }
        if (rootEntry.root_g) {
          rootScore = Math.max(rootScore, testMatchScore(rootEntry.root_g, true), testMatchScore(formatCommunityRoot(rootEntry.root_g), true));
        }
      }
      if (activeLangs.english && rootEntry.definition) {
        rootScore = Math.max(rootScore, testEnglishMatchScore(rootEntry.definition));
      }
      if (rootScore > 0) {
        // Homonym roots with same spelling but different slug will have distinct matchedRootKey
        matchedRootKey = rootEntry.slug || rootEntry.root_slug || String(rootEntry.entry_id || rootEntry.id || id || '');
      }
    }

    const mainTier = getMatchTier(mainMatchScore);
    const otherFormTier = getMatchTier(otherFormMatchScore);

    // Assume user is typing base form if base form matches within same or higher priority segment tier
    const baseFormHasPriority = mainTier > 0 && mainTier >= otherFormTier;

    if (baseFormHasPriority) {
      score = Math.max(mainMatchScore, notesScore, rootScore);
    } else {
      score = Math.max(mainMatchScore, otherFormMatchScore, notesScore, rootScore);
    }

    if (score <= 0) {
      return null;
    }

    const isLinguist = settings?.dictionaryLevel === 'linguist';
    let activeMatchedForm: { syllabary?: string; translit?: string; label?: string; tone?: string; tone1?: string; tone2?: string } | null = null;

    if (rootScore > 0) {
      // If root is matched, do not show a matched form
      activeMatchedForm = null;
    } else if (isLinguist) {
      // In Linguist mode:
      // 1. If an other/inflected Cherokee form matched:
      if (otherFormMatchScore > 0 && otherFormMatchScore >= cherokeeMainScore) {
        activeMatchedForm = matchedForm;
      }
      // 2. Else if the main Cherokee form matched (e.g. user searched base form):
      else if (cherokeeMainScore > 0) {
        const isRootByItself = rootScore >= cherokeeMainScore && rootScore > 0 && rootEntry && (
          (rootEntry.root_h && (cleanStr(rootEntry.root_h) === normQuery || cleanStr(formatCommunityRoot(rootEntry.root_h)) === normQuery)) ||
          (rootEntry.root_g && (cleanStr(rootEntry.root_g) === normQuery || cleanStr(formatCommunityRoot(rootEntry.root_g)) === normQuery)) ||
          (rootScore >= 120 && normQuery.length <= 6)
        );

        if (!isRootByItself) {
          activeMatchedForm = {
            syllabary: entry.Syllabary || entry.syllabary,
            translit: entry.Entry || entry.translit || entry.surface_spelling,
            label: entry.is_combined_part_b ? 'infinitive' : 'present',
            tone: entry.Entry_Tone || entry.tone,
            tone1: entry.tone1,
            tone2: entry.tone2
          };
        }
      }
      // 3. If only English matched or query matched root by itself: activeMatchedForm remains null
    } else {
      if (!baseFormHasPriority && otherFormMatchScore > 0) {
        const mf: any = matchedForm;
        if (mf) {
          const matchedT = mf.translit;
          const matchedS = mf.syllabary;
          // Do not suppress if the matched form has tone data or was matched by tone
          const isIdenticalToMain = !mf.matchedByTone && !mf.tone && !mf.tone1 && (
            (matchedT && (
              (entry.Entry && cleanStr(matchedT) === cleanStr(entry.Entry)) ||
              (entry.surface_spelling && cleanStr(matchedT) === cleanStr(entry.surface_spelling)) ||
              (entry.translit && cleanStr(matchedT) === cleanStr(entry.translit))
            )) ||
            (matchedS && (
              (entry.Syllabary && cleanStr(matchedS) === cleanStr(entry.Syllabary)) ||
              (entry.syllabary && cleanStr(matchedS) === cleanStr(entry.syllabary))
            ))
          );
          if (!isIdenticalToMain) {
            activeMatchedForm = mf;
          }
        }
      }
    }

    let activeMatchedSpelling: { syllabary?: string; translit?: string; tone?: string } | null = null;
    if (altSpellingMatchScore > 0 && altSpellingMatchScore >= primaryCherokeeScore) {
      activeMatchedSpelling = matchedSpellingObj;
      activeMatchedForm = null;
    }

    const isCed = isCedEntry(entry);
    const hasVerbRoot = Boolean(rootEntry && (entry.PoS?.toLowerCase().startsWith('v') || entry.sources?.['hierarchical-dict.json'] || !isEmptyRoot(rootEntry)));
    const isPerfectMainCherokee = cherokeeMainScore >= 120;
    const isPerfectMainEnglish = mainMatchScore >= 120 && cherokeeMainScore < 120;

    let matchTier = 0;
    // Tier 4: Perfect CED Cherokee Match
    // Tier 3: Perfect CED English Match OR Perfect Non-CED Cherokee Match
    // Tier 2: Perfect Non-CED English Match
    // Tier 1: All partial matches (starts-with, stem matches, contains substring, other forms, roots)
    if (isCed && isPerfectMainCherokee) matchTier = 4;
    else if ((isCed && isPerfectMainEnglish) || (!isCed && isPerfectMainCherokee)) matchTier = 3;
    else if (!isCed && isPerfectMainEnglish) matchTier = 2;
    else if (score >= 15) matchTier = 1;

    if (score > 0) {
      const entryId = parseInt(entry.Index || entry.id || "0");
      const srcLower = (entry.Source || entry.source || "").toLowerCase();

      // Priority CED Source boost
      if (isCed || srcLower === 'ced' || srcLower.includes('durbin feeling') || srcLower.includes('cherokee nation')) {
        score += 80;
      }

      if (customDictionaries[entry.Source]) score += 60;
      else if (entryId >= 100000) score += 60;
      if (entry.Source && prioritizedSources.includes(entry.Source.toLowerCase())) score += 60;

      // Gold standard sources boost (counted once for CED/official sources)
      if (entry.sources) {
        if (entry.sources['cn-app-dictionary.csv'] || entry.sources['hierarchical-dict.json']) score += 60;
      }

      // Bump verbs with root info so they appear above same-tier entries without root
      if (hasVerbRoot) {
        score += 15;
      }

      // Primary length tie-breaker: shorter entry strings rank higher within same score tier
      const primaryLength = entry.Entry?.length || entry.Syllabary?.length || 0;
      score -= primaryLength * 0.001;
    }
    return {
      ...entry,
      score,
      matchTier,
      hasVerbRoot,
      cherokeeMainScore,
      matchedForm: activeMatchedForm,
      matchedSpelling: activeMatchedSpelling,
      matchedRootKey,
      searchQuery: query
    };
  });

  // Calculate highest score and tier in each matched root group for grouping
  const rootGroupBestScores = new Map<string, number>();
  const rootGroupBestTiers = new Map<string, number>();
  for (const item of mappedResults) {
    if (!item) continue;
    if (item.matchedRootKey && item.score > 0) {
      const prevBestScore = rootGroupBestScores.get(item.matchedRootKey) || 0;
      if (item.score > prevBestScore) {
        rootGroupBestScores.set(item.matchedRootKey, item.score);
      }
      const prevBestTier = rootGroupBestTiers.get(item.matchedRootKey) || 0;
      if ((item.matchTier || 0) > prevBestTier) {
        rootGroupBestTiers.set(item.matchedRootKey, item.matchTier || 0);
      }
    }
  }

  const sortedResults = (mappedResults.filter((item): item is any => item != null && item.score > 0))
    .sort((a, b) => {
      // 1. Group entries sharing the same matched root next to each other
      if (a.matchedRootKey && b.matchedRootKey && a.matchedRootKey === b.matchedRootKey) {
        const scoreDiff = b.score - a.score;
        if (Math.abs(scoreDiff) > 0.05) {
          return scoreDiff;
        }
        const lenA = a.Entry?.length || a.Syllabary?.length || 999;
        const lenB = b.Entry?.length || b.Syllabary?.length || 999;
        return lenA - lenB;
      }

      // 2. Compare Match Tiers (Higher tier ALWAYS wins! Perfect CED matches appear first!)
      const tierA = a.matchedRootKey ? Math.max(a.matchTier || 0, rootGroupBestTiers.get(a.matchedRootKey) || 0) : (a.matchTier || 0);
      const tierB = b.matchedRootKey ? Math.max(b.matchTier || 0, rootGroupBestTiers.get(b.matchedRootKey) || 0) : (b.matchTier || 0);

      if (tierA !== tierB) {
        return tierB - tierA; // Higher tier first!
      }

      // 3. Rank root groups by group best score vs other items
      const scoreA = a.matchedRootKey ? (rootGroupBestScores.get(a.matchedRootKey) ?? a.score) : a.score;
      const scoreB = b.matchedRootKey ? (rootGroupBestScores.get(b.matchedRootKey) ?? b.score) : b.score;

      const groupScoreDiff = scoreB - scoreA;
      if (Math.abs(groupScoreDiff) > 0.05) {
        return groupScoreDiff;
      }

      // If scores are tied within the same tier, prioritize verbs with roots
      if (a.hasVerbRoot && !b.hasVerbRoot) return -1;
      if (!a.hasVerbRoot && b.hasVerbRoot) return 1;

      // If group scores are identical, main entry matches beat root matches
      if ((a.cherokeeMainScore || 0) > 0 && (b.cherokeeMainScore || 0) === 0) return -1;
      if ((b.cherokeeMainScore || 0) > 0 && (a.cherokeeMainScore || 0) === 0) return 1;

      if (a.matchedRootKey && b.matchedRootKey) {
        return a.matchedRootKey.localeCompare(b.matchedRootKey);
      }

      const scoreDiff = b.score - a.score;
      if (Math.abs(scoreDiff) > 0.05) {
        return scoreDiff;
      }
      // Tie-breaker: sort by shorter word length first
      const lenA = a.Entry?.length || a.Syllabary?.length || 999;
      const lenB = b.Entry?.length || b.Syllabary?.length || 999;
      return lenA - lenB;
    });

  // Deduplicate cards sharing identical surface strings and definition targets
  const deduplicatedResults: any[] = [];
  const seenKeys = new Set<string>();

  for (const item of sortedResults) {
    const dispSyllabary = cleanStr(item.matchedForm?.syllabary || item.Syllabary);
    const dispTranslit = cleanStr(item.matchedForm?.translit || item.Entry);
    const dispDef = cleanStr(item.Definition);
    const dispTone = queryHasTone ? (item.matchedForm?.tone || item.Entry_Tone || '') : '';

    // If all surface fields are blank, don't deduplicate
    if (!dispSyllabary && !dispTranslit && !dispDef) {
      deduplicatedResults.push(item);
      continue;
    }

    const key = queryHasTone ? `${dispSyllabary}|${dispTranslit}|${dispTone}|${dispDef}` : `${dispSyllabary}|${dispTranslit}|${dispDef}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      deduplicatedResults.push(item);
    }
  }

  return deduplicatedResults;
};

// --- TRANSLITERATION & SYLLABARY CONVERSION UTILITIES ---

export type TransliterationStyle = 'classic' | 'aspiration' | 'reverse_aspiration';

export const SYLLABARY_MAP: [string, string][] = [
    ["hna", "Ꮏ"], ["nah", "Ꮐ"], ["qua", "Ꮖ"], ["que", "Ꮗ"], ["qui", "Ꮘ"],
    ["quo", "Ꮙ"], ["quu", "Ꮚ"], ["quv", "Ꮛ"], ["dla", "Ꮬ"], ["tla", "Ꮭ"],
    ["tle", "Ꮮ"], ["tli", "Ꮯ"], ["tlo", "Ꮰ"], ["tlu", "Ꮱ"], ["tlv", "Ꮲ"],
    ["tsa", "Ꮳ"], ["tse", "Ꮴ"], ["tsi", "Ꮵ"], ["tso", "Ꮶ"], ["tsu", "Ꮷ"],
    ["tsv", "Ꮸ"],
    
    ["ga", "Ꭶ"], ["ka", "Ꭷ"], ["ge", "Ꭸ"], ["gi", "Ꭹ"], ["go", "Ꭺ"],
    ["gu", "Ꭻ"], ["gv", "Ꭼ"], ["ha", "Ꭽ"], ["he", "Ꭾ"], ["hi", "Ꭿ"],
    ["ho", "Ꮀ"], ["hu", "Ꮁ"], ["hv", "Ꮂ"], ["la", "Ꮃ"], ["le", "Ꮄ"],
    ["li", "Ꮅ"], ["lo", "Ꮆ"], ["lu", "Ꮇ"], ["lv", "Ꮈ"], ["ma", "Ꮉ"],
    ["me", "Ꮊ"], ["mi", "Ꮋ"], ["mo", "Ꮌ"], ["mu", "Ꮍ"], ["mv", "Ᏽ"],
    ["na", "Ꮎ"], ["ne", "Ꮑ"], ["ni", "Ꮒ"], ["no", "Ꮓ"], ["nu", "Ꮔ"],
    ["nv", "Ꮕ"], ["sa", "Ꮜ"], ["se", "Ꮞ"], ["si", "Ꮟ"], ["so", "Ꮠ"],
    ["su", "Ꮡ"], ["sv", "Ꮢ"], ["da", "Ꮣ"], ["ta", "Ꮤ"], ["de", "Ꮥ"],
    ["te", "Ꮦ"], ["di", "Ꮧ"], ["ti", "Ꮨ"], ["do", "Ꮩ"], ["du", "Ꮪ"],
    ["dv", "Ꮫ"], ["wa", "Ꮹ"], ["we", "Ꮺ"], ["wi", "Ꮻ"], ["wo", "Ꮼ"],
    ["wu", "Ꮽ"], ["wv", "Ꮾ"], ["ya", "Ꮿ"], ["ye", "Ᏸ"], ["yi", "Ᏹ"],
    ["yo", "Ᏺ"], ["yu", "Ᏻ"], ["yv", "Ᏼ"],
    
    ["a", "Ꭰ"], ["e", "Ꭱ"], ["i", "Ꭲ"], ["o", "Ꭳ"], ["u", "Ꭴ"],
    ["v", "Ꭵ"], ["s", "Ꮝ"],

    ["dle", "Ꮮ"], ["dli", "Ꮯ"], ["dlo", "Ꮰ"], ["dlu", "Ꮱ"], ["dlv", "Ꮲ"],
    ["kwa", "Ꮖ"], ["kwe", "Ꮗ"], ["kwi", "Ꮘ"], ["kwo", "Ꮙ"], ["kwu", "Ꮚ"], ["kwv", "Ꮛ"],
    ["gwa", "Ꮖ"], ["gwe", "Ꮗ"], ["gwi", "Ꮘ"], ["gwo", "Ꮙ"], ["gwu", "Ꮚ"], ["gwv", "Ꮛ"],
    ["hla", "Ꮭ"], ["hle", "Ꮮ"], ["hli", "Ꮯ"], ["hlo", "Ꮰ"], ["hlu", "Ꮱ"], ["hlv", "Ꮲ"],
    ["ke", "Ꭸ"], ["ki", "Ꭹ"], ["ko", "Ꭺ"], ["ku", "Ꭻ"], ["kv", "Ꭼ"],
    ["to", "Ꮩ"], ["tu", "Ꮪ"], ["tv", "Ꮫ"],
    ["ja", "Ꭸ"], ["je", "Ꭹ"], ["ji", "Ꭺ"], ["jo", "Ꭻ"], ["ju", "Ꭼ"], ["jv", "Ꭼ"]
];

export const REVERSE_SYLLABARY_MAP: Record<string, string> = (() => {
    const map: Record<string, string> = {};
    SYLLABARY_MAP.forEach(([latin, syllabary]) => {
        if (!map[syllabary]) {
            map[syllabary] = latin;
        }
    });
    return map;
})();

export function applyAspirationMode(text: string): string {
    let s = text;
    s = s.replace(/t(?!s)/g, "th");

    const rules: [string, string][] = [
        ["d", "t"], ["k", "kh"], ["g", "k"], ["j", "ts"],
        ["ch", "tsh"], ["hn", "nh"], ["hl", "lh"], ["hy", "yh"],
        ["hw", "wh"], ["?", "'"], ["’", "'"], ["qu", "kw"]
    ];

    rules.forEach(([oldChar, newChar]) => {
        s = s.split(oldChar).join(newChar);
    });

    s = s.replace(/sl(?=[aeiouv])/g, "slh");
    s = s.replace(/([^ht])s/g, "$1hs");
    return s;
}

export function applyReverseAspirationMode(text: string): string {
    let s = applyAspirationMode(text);

    const rules: [string, string][] = [
        ["kw", "gw"],
        ["ts", "j"], ["k", "g"], ["t", "d"]
    ];

    rules.forEach(([oldChar, newChar]) => {
        s = s.split(oldChar).join(newChar);
    });

    return s;
}

export function reverseAspirationToClassic(text: string): string {
    let s = text;

    s = s.replace(/hs/g, "s");
    s = s.replace(/slh/g, "sl");

    const rules: [string, string][] = [
        ["kw", "qu"],
        ["wh", "hw"], ["yh", "hy"], ["lh", "hl"], ["nh", "hn"],
        ["tsh", "ch"], ["ts", "j"], ["'", "?"]
    ];
    rules.forEach(([oldChar, newChar]) => {
        s = s.split(oldChar).join(newChar);
    });

    s = s.replace(/t(?!h)/g, "d");
    s = s.replace(/th/g, "t");

    s = s.replace(/k(?!h)/g, "g");
    s = s.replace(/kh/g, "k");

    return s;
}

export function reverseReverseAspirationToClassic(text: string): string {
    let s = text;

    const rules: [string, string][] = [
        ["gw", "kw"],
        ["j", "ts"], ["g", "k"], ["d", "t"]
    ];
    rules.forEach(([oldChar, newChar]) => {
        s = s.split(oldChar).join(newChar);
    });

    return reverseAspirationToClassic(s);
}

export function normalizeTransliterationToClassic(text: string, style: TransliterationStyle): string {
    if (!text) return '';
    let classic = text.toLowerCase();
    if (style === 'aspiration') {
        classic = reverseAspirationToClassic(classic);
    } else if (style === 'reverse_aspiration') {
        classic = reverseReverseAspirationToClassic(classic);
    }
    return classic;
}

export function convertTransliterationStyle(text: string, fromStyle: TransliterationStyle, toStyle: TransliterationStyle): string {
    if (!text || fromStyle === toStyle) return text;
    const classic = normalizeTransliterationToClassic(text, fromStyle);
    if (toStyle === 'aspiration') {
        return applyAspirationMode(classic);
    } else if (toStyle === 'reverse_aspiration') {
        return applyReverseAspirationMode(classic);
    }
    return classic;
}

export function transliterateToSyllabary(inputText: string, style: TransliterationStyle = 'classic'): string {
    if (!inputText) return '';

    let classicText = normalizeTransliterationToClassic(inputText, style);

    let result = "";
    let i = 0;

    while (i < classicText.length) {
        let matched = false;

        for (let j = 0; j < SYLLABARY_MAP.length; j++) {
            const [latinKey, syllabaryChar] = SYLLABARY_MAP[j];
            
            if (classicText.startsWith(latinKey, i)) {
                result += syllabaryChar;
                i += latinKey.length;
                matched = true;
                break;
            }
        }
        
        if (!matched) {
            result += classicText[i];
            i++;
        }
    }

    return result;
}

export function syllabaryToTransliteration(inputText: string, style: TransliterationStyle = 'classic'): string {
    if (!inputText) return '';
    let classicResult = "";
    for (let i = 0; i < inputText.length; i++) {
        let char = inputText[i];
        classicResult += REVERSE_SYLLABARY_MAP[char] || char;
    }

    if (style === 'aspiration') {
        return applyAspirationMode(classicResult);
    } else if (style === 'reverse_aspiration') {
        return applyReverseAspirationMode(classicResult);
    }
    return classicResult;
}

export interface EntryFormItem {
    label: string;
    translit: string;
    syllabary: string;
    tone?: string;
    notes?: string;
    type?: 'official' | 'imported' | 'custom' | 'base';
    color?: string;
}

export function buildWordFormsLookupMap(importedData: any = {}, userWordForms: Record<string, any> = {}): Map<string, any[]> {
    const map = new Map<string, any[]>();
    Object.values(importedData || {}).forEach((pkgData: any) => {
        if (pkgData?.word_forms) {
            pkgData.word_forms.forEach((f: any) => {
                if (f.word_index != null) {
                    const idStr = String(f.word_index);
                    let arr = map.get(idStr);
                    if (!arr) {
                        arr = [];
                        map.set(idStr, arr);
                    }
                    arr.push(f);
                }
            });
        }
    });
    if (userWordForms) {
        Object.entries(userWordForms).forEach(([wIdx, formsVal]) => {
            if (typeof formsVal === 'string') {
                formsVal.split('|').forEach((form: string) => {
                    const parts = form.split(':');
                    if (parts.length >= 2) {
                        const values = parts[1].split('^');
                        let arr = map.get(wIdx);
                        if (!arr) {
                            arr = [];
                            map.set(wIdx, arr);
                        }
                        arr.push({
                            word_index: wIdx,
                            form_name: parts[0],
                            translit: values[0] || '',
                            syllabary: values[1] || '',
                            tone: values[2] || '',
                            notes: values[3] || '',
                            color: 'amber'
                        });
                    }
                });
            } else if (Array.isArray(formsVal)) {
                let arr = map.get(wIdx);
                if (!arr) {
                    arr = [];
                    map.set(wIdx, arr);
                }
                arr.push(...formsVal);
            }
        });
    }
    return map;
}

export function getAllFormsForEntry(
    entry: any,
    wordFormsLookupMap?: Map<string, any[]>,
    userWordForms?: Record<string, any>,
    packages?: any[],
    importedData?: any
): EntryFormItem[] {
    if (!entry) return [];
    const forms: EntryFormItem[] = [];

    // 1. Official forms from Other_Forms string
    if (entry.Other_Forms) {
        entry.Other_Forms.split('|').forEach((form: string) => {
            const parts = form.split(':');
            if (parts.length >= 2) {
                const values = parts[1].split('^');
                forms.push({
                    type: 'official',
                    label: getFriendlyLabel(parts[0]) || parts[0],
                    translit: values[0] || '',
                    syllabary: values[1] || '',
                    tone: values[2] || '',
                    notes: values[3] || '',
                    color: 'slate'
                });
            }
        });
    }

    // 2. Imported Forms from packages / wordFormsLookupMap
    const id = entry.id != null ? String(entry.id) : (entry.Index != null ? String(entry.Index) : null);
    if (id && wordFormsLookupMap) {
        const lookup = wordFormsLookupMap.get(id);
        if (lookup) {
            lookup.forEach((f: any) => {
                const friendly = f.displayLabel || getFriendlyLabel(f.form_name || f.label) || f.label || 'Form';
                if (!forms.some(existing => existing.syllabary === f.syllabary && existing.translit === f.translit && (existing.label === friendly || existing.label === (f.form_name || f.label)))) {
                    forms.push({
                        type: 'imported',
                        label: friendly,
                        translit: f.translit || '',
                        syllabary: f.syllabary || '',
                        tone: f.tone || '',
                        notes: f.notes || '',
                        color: f.color || 'sky'
                    });
                }
            });
        }
    } else if (id && packages && importedData) {
        packages.forEach(p => {
            if (p.status === 'active' && importedData[p.id]?.word_forms) {
                const pForms = importedData[p.id].word_forms.filter((f: any) => String(f.word_index) === id);
                pForms.forEach((f: any) => {
                    const friendly = f.displayLabel || getFriendlyLabel(f.form_name || f.label) || f.label || 'Form';
                    if (!forms.some(existing => existing.syllabary === f.syllabary && existing.translit === f.translit && (existing.label === friendly || existing.label === f.form_name))) {
                        forms.push({
                            type: 'imported',
                            label: friendly,
                            translit: f.translit || '',
                            syllabary: f.syllabary || '',
                            tone: f.tone || '',
                            notes: f.notes || '',
                            color: p.color
                        });
                    }
                });
            }
        });
    }

    // 3. Custom forms from userWordForms
    if (userWordForms && id && userWordForms[id] && typeof userWordForms[id] === 'string') {
        userWordForms[id].split('|').forEach((form: string) => {
            const parts = form.split(':');
            if (parts.length >= 2) {
                const values = parts[1].split('^');
                const customLabel = getFriendlyLabel(parts[0]) || parts[0];
                if (!forms.some(existing => existing.syllabary === values[1] && existing.translit === values[0] && existing.label === customLabel)) {
                    forms.push({
                        type: 'custom',
                        label: customLabel,
                        translit: values[0] || '',
                        syllabary: values[1] || '',
                        tone: values[2] || '',
                        notes: values[3] || '',
                        color: 'amber'
                    });
                }
            }
        });
    }

    // 4. Ensure base entry is included in the forms list if not already present
    const baseTranslit = (entry.translit || entry.Entry || '').trim();
    const baseSyllabary = (entry.syllabary || entry.Syllabary || '').trim();

    if (baseTranslit || baseSyllabary) {
        const alreadyHasBase = forms.some(f => 
            (f.syllabary && cleanStr(f.syllabary) === cleanStr(baseSyllabary)) ||
            (f.translit && cleanStr(f.translit) === cleanStr(baseTranslit))
        );
        if (!alreadyHasBase) {
            const isVerb = entry.PoS && entry.PoS.toLowerCase().startsWith('v');
            const defaultLabel = forms.length === 0 ? 'Base Form' : (isVerb ? 'Present 3sg' : 'Base Form');
            forms.unshift({
                type: 'base',
                label: defaultLabel,
                translit: baseTranslit,
                syllabary: baseSyllabary,
                tone: entry.tone || entry.Entry_Tone || '',
                notes: entry.notes || entry.Notes || '',
                color: 'slate'
            });
        }
    }

    // If only 1 form total, ensure its label is 'Base Form'
    if (forms.length === 1 && (!forms[0].label || forms[0].label === 'Form')) {
        forms[0].label = 'Base Form';
    }

    return forms;
}

// --- Cherokee Word Segmentation & Colorization Helpers ---

export const POST_ROOT_MORPHEME_SYMBOLS = new Set([
  'change-out',
  'change-out[flexible]',
  'change-alt',
  'leaving',
  'long',
  'long[no-a]',
  'hitting',
  'hitting[il]',
  'hitting[hil]',
  'iterative',
  'iterative[no-i]',
  'repetitive',
  'be-at',
  'spin',
  'hit-on',
  'hit-on[t]',
  'hit-on[no-t]',
  'become-long',
  'become-long[a]',
  'become-long[i]',
  'become-long[o]',
  'in'
]);

export interface PostRootMorphemeData {
  name: string;
  subcase: string | null;
  key: string;
  form: string;
  classes: string[];
  definition?: string;
}

export const POST_ROOT_MORPHEMES: PostRootMorphemeData[] = [
  { name: 'change-out', subcase: null, key: 'change-out', form: 'iy', classes: ['v-vhs'] },
  { name: 'change-out', subcase: 'flexible', key: 'change-out[flexible]', form: "a'iy", classes: ['v-vhs'] },
  { name: 'change-alt', subcase: null, key: 'change-alt', form: 'hs', classes: ['ih-vh[inf2]', 'ih-vh[imperf2-inf2]'] },
  { name: 'leaving', subcase: null, key: 'leaving', form: 'iy', classes: ['a'] },
  { name: 'long', subcase: null, key: 'long', form: 'at', classes: ['i-a-i'] },
  { name: 'long', subcase: 'no-a', key: 'long[no-a]', form: 't', classes: ['i-a-i'] },
  { name: 'hitting', subcase: 'il', key: 'hitting[il]', form: 'vn', classes: ['ih-il'] },
  { name: 'hitting', subcase: 'hil', key: 'hitting[hil]', form: 'vn', classes: ['hih-hil', 'hih-hil[imp2]'] },
  { name: 'iterative', subcase: null, key: 'iterative', form: 'ihs', classes: ['ih-ohd[perf2]'] },
  { name: 'iterative', subcase: 'no-i', key: 'iterative[no-i]', form: 'hs', classes: ['ih-ohd[perf2]'] },
  { name: 'repetitive', subcase: null, key: 'repetitive', form: 'il', classes: ['o'] },
  { name: 'be-at', subcase: null, key: 'be-at', form: 'it', classes: ['oh-ol-a'] },
  { name: 'spin', subcase: null, key: 'spin', form: 'tey', classes: ['oh-ol', 'oh-ol[inf2]', 'oh-ol[inf3]'] },
  { name: 'hit-on', subcase: 't', key: 'hit-on[t]', form: 'telu', classes: ['hvsg-hn'] },
  { name: 'hit-on', subcase: 'no-t', key: 'hit-on[no-t]', form: 'elu', classes: ['hvsg-hn'] },
  { name: 'become-long', subcase: 'a', key: 'become-long[a]', form: 'a', classes: ['g-ts[*]'] },
  { name: 'become-long', subcase: 'i', key: 'become-long[i]', form: 'i', classes: ['g-ts[*]'] },
  { name: 'become-long', subcase: 'o', key: 'become-long[o]', form: 'o', classes: ['g-ts[*]'] },
  { name: 'in', subcase: null, key: 'in', form: 'in', classes: ['eg-vs'] }
];

export const POST_ROOT_MORPHEMES_MAP = new Map<string, PostRootMorphemeData>(
  POST_ROOT_MORPHEMES.map(m => [m.key.toLowerCase(), m])
);

export interface PrefixData {
  key: string;
  name: string;
  form: string;
  definition?: string;
}

export const BUILTIN_PREFIXES: PrefixData[] = [
  { key: 'wi', name: 'Translocutive (wi-)', form: 'wi', definition: 'Motion away from speaker' },
  { key: 'ni', name: 'Partitive (ni-)', form: 'ni', definition: 'Partitive / condition / already' },
  { key: 'te', name: 'Distributive (te-)', form: 'te', definition: 'Distributive / plural actions/objects' },
  { key: 'de', name: 'Distributive (de-)', form: 'de', definition: 'Distributive / plural actions/objects' },
  { key: 'da', name: 'Cisalpine (da-)', form: 'da', definition: 'Motion towards speaker' },
  { key: 'yi', name: 'Negative / Conditional (yi-)', form: 'yi', definition: 'Negation or conditional' },
  { key: 'ji', name: 'Relative (ji-)', form: 'ji', definition: 'Relative / when / who' },
  { key: 'tsi', name: 'Relative (tsi-)', form: 'tsi', definition: 'Relative / when / who' },
  { key: 'ga', name: 'Since (ga-)', form: 'ga', definition: 'Since / past time' },
  { key: 'e', name: 'Passive / Distant (e-)', form: 'e', definition: 'Passive / distant imperative' },
  { key: 'wi-imp', name: 'Translocutive (Imp only)', form: 'wi', definition: 'Translocutive on imperative only' }
];

export interface CustomMorphologyData {
  prefixes: PrefixData[];
  post_root_morphemes: PostRootMorphemeData[];
  aspect_classes: any[];
  roots: any[];
}

export function getCustomMorphology(): CustomMorphologyData {
  try {
    const saved = localStorage.getItem('cherokee_app_custom_morphology');
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        prefixes: Array.isArray(parsed.prefixes) ? parsed.prefixes : [],
        post_root_morphemes: Array.isArray(parsed.post_root_morphemes) ? parsed.post_root_morphemes : [],
        aspect_classes: Array.isArray(parsed.aspect_classes) ? parsed.aspect_classes : [],
        roots: Array.isArray(parsed.roots) ? parsed.roots : []
      };
    }
  } catch (e) {
    console.error('Failed to load custom morphology', e);
  }
  return { prefixes: [], post_root_morphemes: [], aspect_classes: [], roots: [] };
}

export function saveCustomMorphology(data: CustomMorphologyData): void {
  try {
    localStorage.setItem('cherokee_app_custom_morphology', JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save custom morphology', e);
  }
}

export function getAllPrefixes(): PrefixData[] {
  const custom = getCustomMorphology();
  const map = new Map<string, PrefixData>();
  BUILTIN_PREFIXES.forEach(p => map.set(p.key.toLowerCase(), p));
  custom.prefixes.forEach(p => map.set(p.key.toLowerCase(), p));
  return Array.from(map.values());
}

export function getPrefixData(keyOrForm: string): PrefixData | null {
  if (!keyOrForm) return null;
  const clean = keyOrForm.trim().toLowerCase();
  const all = getAllPrefixes();
  const found = all.find(p => p.key.toLowerCase() === clean || p.form.toLowerCase() === clean || p.name.toLowerCase() === clean);
  if (found) return found;
  return { key: keyOrForm, name: keyOrForm, form: keyOrForm };
}

export function getAllPostRootMorphemes(): PostRootMorphemeData[] {
  const custom = getCustomMorphology();
  const map = new Map<string, PostRootMorphemeData>();
  POST_ROOT_MORPHEMES.forEach(m => map.set(m.key.toLowerCase(), m));
  custom.post_root_morphemes.forEach(m => map.set(m.key.toLowerCase(), m));
  return Array.from(map.values());
}

export function generateRootSlug(hint?: string): string {
  const safeHint = (hint || 'root').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'root';
  return `cr_${safeHint}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
}

export function formatPrefixForStyle(prefixFormOrKey: string, style: TransliterationStyle = 'classic'): string {
  if (!prefixFormOrKey) return '';
  const trimmed = prefixFormOrKey.trim();
  const lower = trimmed.toLowerCase();
  const isAsp = style === 'aspiration';

  if (lower === 'te' || lower === 'de') return isAsp ? 'te' : 'de';
  if (lower === 'da' || lower === 'ta') return isAsp ? 'ta' : 'da';
  if (lower === 'ji' || lower === 'tsi') return isAsp ? 'tsi' : 'ji';
  if (lower === 'ga' || lower === 'ka') return isAsp ? 'ka' : 'ga';
  if (lower === 'wi-imp') return 'wi';
  return trimmed;
}

export function formatMiddleVoiceForStyle(mv: string, style: TransliterationStyle = 'classic'): string {
  if (!mv || mv === 'none') return '';
  const isAsp = style === 'aspiration';
  const tokenMap: Record<string, string> = {
    at: isAsp ? 'at' : 'ad',
    ad: isAsp ? 'at' : 'ad',
    ata: isAsp ? 'ata' : 'ada',
    ada: isAsp ? 'ata' : 'ada',
    ati: isAsp ? 'ati' : 'adi',
    adi: isAsp ? 'ati' : 'adi',
    atal: isAsp ? 'atal' : 'adal',
    adal: isAsp ? 'atal' : 'adal',
  };
  return mv
    .toLowerCase()
    .replace(/_/g, '/')
    .split('/')
    .map(tok => tokenMap[tok] ?? tok)
    .join('/');
}

export function formatPostRootMorphemeForStyle(form: string, style: TransliterationStyle = 'classic'): string {
  if (!form || style === 'aspiration') return form || '';
  // Built-in post-root morphemes are stored in aspiration orthography (e.g. at, t, it, tey, telu, hs, ihs).
  // Convert unaspirated obstruents/affricates while preserving aspiration (e.g. hs, ihs).
  let s = form;
  s = s.replace(/kw/g, style === 'reverse_aspiration' ? 'gw' : 'qu');
  s = s.replace(/ts(?!h)/g, 'j');
  s = s.replace(/k(?!h)/g, 'g');
  s = s.replace(/t(?!h|s)/g, 'd');
  return s;
}

export function getPostRootMorpheme(keyOrName: string, style?: TransliterationStyle): { form: string; name: string } | null {
  if (!keyOrName) return null;
  const clean = keyOrName.trim();
  const lower = clean.toLowerCase();

  const found = POST_ROOT_MORPHEMES_MAP.get(lower);
  if (found) {
    return { form: style ? formatPostRootMorphemeForStyle(found.form, style) : found.form, name: clean };
  }
  const baseName = lower.split('[')[0];
  const byBase = POST_ROOT_MORPHEMES_MAP.get(baseName);
  if (byBase) {
    return { form: style ? formatPostRootMorphemeForStyle(byBase.form, style) : byBase.form, name: clean };
  }

  // Check custom post-root morphemes
  const custom = getCustomMorphology();
  const customFound = custom.post_root_morphemes.find(m => m.key.toLowerCase() === lower || m.name.toLowerCase() === lower);
  if (customFound) {
    return { form: customFound.form || clean, name: customFound.name || clean };
  }

  return { form: clean, name: clean };
}

export function unrespellConsonants(s: string): string {
  if (!s) return '';
  const trimmed = s.trim().toLowerCase();
  if (POST_ROOT_MORPHEME_SYMBOLS.has(trimmed)) {
    return s;
  }

  // Protect symbols occurring inside s
  const placeholders: { [ph: string]: string } = {};
  let processed = s;
  let phIndex = 0;
  const sortedSymbols = Array.from(POST_ROOT_MORPHEME_SYMBOLS).sort((a, b) => b.length - a.length);
  for (const sym of sortedSymbols) {
    const escaped = sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?<![a-zA-Z])${escaped}(?![a-zA-Z])`, 'gi');
    if (regex.test(processed)) {
      processed = processed.replace(regex, (match) => {
        const ph = `__PRMSYM_${phIndex++}__`;
        placeholders[ph.toLowerCase()] = match;
        return ph;
      });
    }
  }

  processed = processed.toLowerCase();
  processed = processed.replace(/(^|[aeiouv])hs/g, '$1s');
  const rules: [string, string][] = [
    ['tsh', 'ch'], ['ts', 'j'], ['k', 'g'], ['gh', 'k'],
    ['t', 'd'], ['dh', 't'], ['nh', 'hn'], ['lh', 'hl'],
    ['yh', 'hy'], ['wh', 'hw'], ['slh', 'sl']
  ];
  for (const [oldStr, rep] of rules) {
    processed = processed.split(oldStr).join(rep);
  }

  for (const [ph, orig] of Object.entries(placeholders)) {
    processed = processed.split(ph).join(orig);
  }

  return processed;
}

export function preventGlottalCluster(s: string): string {
  return s ? s.replace(/([^aeiouv']+)'/g, "'$1") : '';
}

export interface SegmentGroup {
  role: number; // 0: root, 1: pronoun, 2: aspect, 3: prepronominal, 4: final, 5: post_root, 6: middle_voice
  roleType: 'root' | 'pronoun' | 'aspect' | 'prepronominal' | 'final' | 'post_root' | 'middle_voice';
  text: string;
}

export function segmentVerbForm(
  segForm: string | undefined,
  formName: string = 'present',
  config?: any,
  className?: string,
  postRootMorpheme?: string | null
): SegmentGroup[] | null {
  if (!segForm || segForm === '---') return null;
  const parts = segForm.split(/(->|-)/);
  const segments = parts.filter((_, i) => i % 2 === 0);

  let numPre = (config?.pre?.translocutive ? 1 : 0) + (config?.pre?.partitive ? 1 : 0) + (config?.pre?.distributive ? 1 : 0);
  if (formName === 'imperative' && config?.pre?.translocutiveImpOnly && !config?.pre?.translocutive) numPre++;

  // Defensive check: if prepronominal prefix exists in segments but not in config
  if (numPre === 0 && segments.length > 3 && /^(w|wi|te|de|ti|ni|t)$/i.test(segments[0])) {
    if (segments.length >= 4) {
      numPre = 1;
    }
  }

  const pronounIdx = numPre;
  const hasMv = !!(config?.pron?.middle_voice && config?.pron?.middle_voice !== 'none');
  const hasPrm = !!(postRootMorpheme || config?.post_root_morpheme);

  // Check if there is an empty root segment between pronoun and aspect
  let emptyRootIdx = -1;
  for (let i = pronounIdx + 1; i < segments.length - 1; i++) {
    if (segments[i] === '') {
      emptyRootIdx = i;
      break;
    }
  }

  let aspectIdx = segments.length - 1;
  let finalIdx = -1;

  if (className === 'stative') {
    aspectIdx = -1;
  } else {
    const expectedStemSegs = (hasMv ? 1 : 0) + 1 + (hasPrm || emptyRootIdx !== -1 ? 1 : 0);
    const minSegsWithFinal = pronounIdx + expectedStemSegs + 2;

    if (segments.length >= minSegsWithFinal) {
      const lastSeg = segments[segments.length - 1];
      if (/^(a|i|v'i|o'i|e'i|vht)$/.test(lastSeg)) {
        finalIdx = segments.length - 1;
        aspectIdx = segments.length - 2;
      }
    }
  }

  const stemEndIdx = aspectIdx !== -1 ? aspectIdx : (finalIdx !== -1 ? finalIdx : segments.length);
  const stemStartIdx = pronounIdx + 1;
  const numStemSegs = Math.max(0, stemEndIdx - stemStartIdx);

  const roles = new Array(segments.length).fill(0);
  const roleTypes: ('root' | 'pronoun' | 'aspect' | 'prepronominal' | 'final' | 'post_root' | 'middle_voice')[] = new Array(segments.length).fill('root');

  for (let i = 0; i < pronounIdx; i++) {
    roles[i] = 3;
    roleTypes[i] = 'prepronominal';
  }
  if (pronounIdx < segments.length) {
    roles[pronounIdx] = 1;
    roleTypes[pronounIdx] = 'pronoun';
  }
  if (aspectIdx !== -1 && aspectIdx < segments.length) {
    roles[aspectIdx] = 2;
    roleTypes[aspectIdx] = 'aspect';
  }
  if (finalIdx !== -1 && finalIdx < segments.length) {
    roles[finalIdx] = 4;
    roleTypes[finalIdx] = 'final';
  }

  if (emptyRootIdx !== -1) {
    roles[emptyRootIdx] = 0;
    roleTypes[emptyRootIdx] = 'root';
    for (let i = emptyRootIdx + 1; i < stemEndIdx; i++) {
      roles[i] = 5;
      roleTypes[i] = 'post_root';
    }
    for (let i = stemStartIdx; i < emptyRootIdx; i++) {
      if (hasMv) {
        roles[i] = 6;
        roleTypes[i] = 'middle_voice';
      } else {
        roles[i] = 0;
        roleTypes[i] = 'root';
      }
    }
  } else if (numStemSegs === 1) {
    roles[stemStartIdx] = 0;
    roleTypes[stemStartIdx] = 'root';
  } else if (numStemSegs === 2) {
    if (hasMv && !hasPrm) {
      roles[stemStartIdx] = 6;
      roleTypes[stemStartIdx] = 'middle_voice';
      roles[stemStartIdx + 1] = 0;
      roleTypes[stemStartIdx + 1] = 'root';
    } else if (hasPrm && !hasMv) {
      roles[stemStartIdx] = 0;
      roleTypes[stemStartIdx] = 'root';
      roles[stemStartIdx + 1] = 5;
      roleTypes[stemStartIdx + 1] = 'post_root';
    } else if (hasMv && hasPrm) {
      roles[stemStartIdx] = 6;
      roleTypes[stemStartIdx] = 'middle_voice';
      roles[stemStartIdx + 1] = 5;
      roleTypes[stemStartIdx + 1] = 'post_root';
    } else {
      const prmForms = new Set(['iy', "a'iy", 'hs', 'at', 't', 'vn', 'ihs', 'il', 'it', 'tey', 'telu', 'elu', 'a', 'i', 'o', 'in']);
      if (prmForms.has(segments[stemStartIdx + 1])) {
        roles[stemStartIdx] = 0;
        roleTypes[stemStartIdx] = 'root';
        roles[stemStartIdx + 1] = 5;
        roleTypes[stemStartIdx + 1] = 'post_root';
      } else {
        roles[stemStartIdx] = 0;
        roleTypes[stemStartIdx] = 'root';
        roles[stemStartIdx + 1] = 0;
        roleTypes[stemStartIdx + 1] = 'root';
      }
    }
  } else if (numStemSegs >= 3) {
    if (hasMv) {
      roles[stemStartIdx] = 6;
      roleTypes[stemStartIdx] = 'middle_voice';
      roles[stemStartIdx + 1] = 0;
      roleTypes[stemStartIdx + 1] = 'root';
      for (let i = stemStartIdx + 2; i < stemEndIdx; i++) {
        roles[i] = 5;
        roleTypes[i] = 'post_root';
      }
    } else {
      roles[stemStartIdx] = 0;
      roleTypes[stemStartIdx] = 'root';
      for (let i = stemStartIdx + 1; i < stemEndIdx; i++) {
        roles[i] = 5;
        roleTypes[i] = 'post_root';
      }
    }
  }

  const chars: { char: string; role: number; roleType: 'root' | 'pronoun' | 'aspect' | 'prepronominal' | 'final' | 'post_root' | 'middle_voice' }[] = [];
  segments.forEach((seg, i) => {
    for (const c of seg) chars.push({ char: c, role: roles[i], roleType: roleTypes[i] });
  });

  // Drop dropped phones
  let i = 0;
  while (i < chars.length) {
    if (chars[i].char === '>') {
      chars.splice(i, 2);
      continue;
    }
    i++;
  }
  i = 0;
  while (i < chars.length) {
    if (chars[i].char === '@') {
      chars.splice(i, 1);
      if (i > 0) { chars.splice(i - 1, 1); i--; }
      if (i > 0) { chars.splice(i - 1, 1); i--; }
      continue;
    }
    i++;
  }
  i = 0;
  while (i < chars.length) {
    if (chars[i].char === '*') {
      chars.splice(i, 1);
      if (i > 0) { chars.splice(i - 1, 1); i--; }
      continue;
    }
    i++;
  }
  i = 0;
  while (i < chars.length) {
    if (chars[i].char === ':') {
      chars.splice(i, 1);
      continue;
    }
    i++;
  }

  // 5. preventGlottalCluster across stream: drop "'" if at index 0 or preceded by non-vowel
  const vowels = new Set(['a', 'e', 'i', 'o', 'u', 'v']);
  const filteredChars: typeof chars = [];
  for (let idx = 0; idx < chars.length; idx++) {
    if (chars[idx].char === "'" || chars[idx].char === '’') {
      if (idx === 0 || !vowels.has(chars[idx - 1].char.toLowerCase())) {
        continue;
      }
      filteredChars.push({ ...chars[idx], char: "'" });
    } else {
      filteredChars.push(chars[idx]);
    }
  }

  const initialGroups: { role: number; roleType: 'root' | 'pronoun' | 'aspect' | 'prepronominal' | 'final' | 'post_root' | 'middle_voice'; text: string }[] = [];
  filteredChars.forEach(item => {
    if (initialGroups.length > 0 && initialGroups[initialGroups.length - 1].role === item.role && initialGroups[initialGroups.length - 1].roleType === item.roleType) {
      initialGroups[initialGroups.length - 1].text += item.char;
    } else {
      initialGroups.push({ role: item.role, roleType: item.roleType, text: item.char });
    }
  });

  // Within each segment, convert segment-initial or post-vocalic hs -> s
  const stream: { char: string; role: number; roleType: 'root' | 'pronoun' | 'aspect' | 'prepronominal' | 'final' | 'post_root' | 'middle_voice'; segIdx: number }[] = [];
  initialGroups.forEach((g, segIdx) => {
    const t = g.text.toLowerCase().replace(/(^|[aeiouv])hs/g, '$1s');
    for (const ch of t) {
      stream.push({ char: ch, role: g.role, roleType: g.roleType, segIdx });
    }
  });

  // Apply CED classic orthography rules while keeping 'h' on its origin segment's role
  const outStream: typeof stream = [];
  let sIdx = 0;
  while (sIdx < stream.length) {
    const rem = stream.slice(sIdx).map(x => x.char).join('');
    if (rem.startsWith('slh')) {
      outStream.push({ ...stream[sIdx], char: 's' });
      outStream.push({ ...stream[sIdx + 1], char: 'l' });
      sIdx += 3;
    } else if (rem.startsWith('tsh')) {
      const hItem = stream[sIdx + 2];
      outStream.push({ ...hItem, char: 'c' });
      outStream.push({ ...hItem, char: 'h' });
      sIdx += 3;
    } else if (rem.startsWith('ts')) {
      outStream.push({ ...stream[sIdx], char: 'j' });
      sIdx += 2;
    } else if (rem.startsWith('kh')) {
      const hItem = stream[sIdx + 1];
      outStream.push({ ...hItem, char: 'k' });
      sIdx += 2;
    } else if (rem.startsWith('k')) {
      outStream.push({ ...stream[sIdx], char: 'g' });
      sIdx += 1;
    } else if (rem.startsWith('th')) {
      const hItem = stream[sIdx + 1];
      outStream.push({ ...hItem, char: 't' });
      sIdx += 2;
    } else if (rem.startsWith('t')) {
      outStream.push({ ...stream[sIdx], char: 'd' });
      sIdx += 1;
    } else if (rem.startsWith('nh') || rem.startsWith('lh') || rem.startsWith('yh') || rem.startsWith('wh')) {
      const resItem = stream[sIdx];
      const hItem = stream[sIdx + 1];
      outStream.push({ ...hItem, char: 'h' });
      outStream.push({ ...resItem });
      sIdx += 2;
    } else {
      outStream.push(stream[sIdx]);
      sIdx += 1;
    }
  }

  const outGroups: { role: number; roleType: 'root' | 'pronoun' | 'aspect' | 'prepronominal' | 'final' | 'post_root' | 'middle_voice'; text: string; segIdx: number }[] = [];
  outStream.forEach(item => {
    const prev = outGroups[outGroups.length - 1];
    if (prev && prev.segIdx === item.segIdx && prev.role === item.role && prev.roleType === item.roleType) {
      prev.text += item.char;
    } else {
      outGroups.push({ role: item.role, roleType: item.roleType, text: item.char, segIdx: item.segIdx });
    }
  });

  return outGroups.map(g => ({
    role: g.role,
    roleType: g.roleType,
    text: g.text
  }));
}

export function normalizeForMatch(str: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f:0-9\.\'\?]/g, '')
    .toLowerCase()
    .replace(/t/g, 'd')
    .replace(/k/g, 'g')
    .replace(/p/g, 'b')
    .replace(/ch/g, 'j')
    .replace(/ts/g, 'j')
    .replace(/hw|wh/g, 'w')
    .replace(/hl|lh/g, 'l')
    .replace(/hn|nh/g, 'n')
    .replace(/hy|yh/g, 'y');
}

export interface ColorChunk {
  role: number;
  roleType: 'root' | 'pronoun' | 'aspect' | 'prepronominal' | 'final' | 'post_root' | 'middle_voice';
  text: string;
}

export function colorizeSurface(surface: string, groups: SegmentGroup[] | null): ColorChunk[] {
  if (!groups || groups.length === 0 || !surface) {
    return [{ role: 0, roleType: 'root', text: surface || '' }];
  }

  const normGroups = groups.map(g => normalizeForMatch(g.text));
  const cleanChar = (c: string) => normalizeForMatch(c);

  let groupIdx = 0;
  let charInGroup = 0;
  const result: ColorChunk[] = [];
  let curRole = groups[0].role;
  let curRoleType = groups[0].roleType;
  let curChunk = '';

  for (let i = 0; i < surface.length; i++) {
    const rawChar = surface[i];
    const c = cleanChar(rawChar);

    if (!c) {
      curChunk += rawChar;
      continue;
    }

    while (groupIdx < groups.length && charInGroup >= normGroups[groupIdx].length) {
      groupIdx++;
      charInGroup = 0;
    }

    if (groupIdx < groups.length) {
      const expected = normGroups[groupIdx][charInGroup];
      if (c === expected) {
        if (groups[groupIdx].role !== curRole) {
          if (curChunk) result.push({ role: curRole, roleType: curRoleType, text: curChunk });
          curRole = groups[groupIdx].role;
          curRoleType = groups[groupIdx].roleType;
          curChunk = '';
        }
        curChunk += rawChar;
        charInGroup++;
      } else {
        curChunk += rawChar;
      }
    } else {
      curChunk += rawChar;
    }
  }

  if (curChunk) result.push({ role: curRole, roleType: curRoleType, text: curChunk });
  return result;
}

export function getFormPronominalSet(key: string, verbConfig?: any): 'A' | 'B' | 'P2P' {
  if (!key) return (verbConfig?.pron?.set_type === 'b' || verbConfig?.pron?.set_type === 'B') ? 'B' : 'A';
  const k = key.toLowerCase();
  if (k.includes('3a') || k.includes('1s|2') || k.includes('2s|1') || k.includes('animate') || k.includes('p2p')) {
    return 'P2P';
  }
  if (k.includes('infinitive') || k.includes('past') || k.includes('perfective')) {
    return 'B';
  }
  if (verbConfig?.pron?.set_type === 'b' || verbConfig?.pron?.set_type === 'B') {
    return 'B';
  }
  return 'A';
}

export function deriveSegmentedForm(
  form: any,
  _allForms: any[] = [],
  rootEntry?: any
): string | undefined {
  if (form?.segmented_form) return form.segmented_form;
  if (!rootEntry || !rootEntry.segmented_forms) return undefined;

  const key = form?.normalized_key || form?.form_name || form?.label || (typeof form === 'string' ? form : '');
  const slot = resolveHdFormName(key);
  if (slot && rootEntry.segmented_forms[slot]) {
    return rootEntry.segmented_forms[slot] || undefined;
  }

  return undefined;
}

// Consonant equivalences in Cherokee for phonetic alignment
const equivMap = new Map([
  ['t', new Set(['d', 't'])],
  ['d', new Set(['t', 'd'])],
  ['k', new Set(['g', 'k'])],
  ['g', new Set(['k', 'g'])],
  ['p', new Set(['b', 'p'])],
  ['b', new Set(['p', 'b'])],
  ['j', new Set(['j', 's', 'ts', 'ch'])],
  ['s', new Set(['s', 'j', 'ts'])],
  ['w', new Set(['w', 'v', 'wh', 'hw'])],
  ['v', new Set(['v', 'w'])],
  ['\'', new Set(['\'', '?', 'h'])],
  ['?', new Set(['\'', '?', 'h'])],
  ['h', new Set(['h', '\'', '?'])]
]);

function isToneMarkOrPunct(ch: string): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  if (ch === '¹' || ch === '²' || ch === '³' || ch === '⁴') return true;
  if (code >= 48 && code <= 57) return true;
  if (/[\.\:\?\-_\s\',\"\u0241\u0242\u0294]/.test(ch)) return true;
  if (code >= 0x0300 && code <= 0x036f) return true;
  return false;
}

function charMatchScore(r: string, t: string): number {
  const rNorm = r.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const tNorm = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (rNorm === tNorm) return 3;
  if (equivMap.get(rNorm)?.has(tNorm)) return 2;
  return -2;
}

/**
 * Projects morphological segments (or groups) onto a surface tone string,
 * transferring the segment boundaries, roles, and colors to the tone representation
 * while preserving all diacritics, superscripts, numbers, and punctuation.
 */
export function projectSegmentsOntoTone(
  segments: SurfaceSegment[] | null | undefined,
  tone: string | undefined
): SurfaceSegment[] {
  if (!tone) return [];
  if (!segments || segments.length === 0) {
    return [{ role: 'root', text: tone }];
  }
  if (!hasToneMarks(tone)) {
    return segments;
  }
  if (segments.length === 1) {
    return [{ ...segments[0], text: tone }];
  }

  // Build regular characters with segment indices
  const regChars: { char: string; segIdx: number }[] = [];
  for (let sIdx = 0; sIdx < segments.length; sIdx++) {
    const text = segments[sIdx].text || '';
    for (let cIdx = 0; cIdx < text.length; cIdx++) {
      regChars.push({
        char: text[cIdx],
        segIdx: sIdx
      });
    }
  }

  if (regChars.length === 0) {
    return segments.map((s, idx) => ({ ...s, text: idx === 0 ? tone : '' }));
  }

  const M = regChars.length;
  const N = tone.length;

  const dp = Array.from({ length: M + 1 }, () => new Int32Array(N + 1));
  const traceback = Array.from({ length: M + 1 }, () => new Int8Array(N + 1));

  // Initialize DP
  for (let i = 1; i <= M; i++) {
    dp[i][0] = dp[i - 1][0] - 2;
    traceback[i][0] = 2;
  }
  for (let j = 1; j <= N; j++) {
    const isPunct = isToneMarkOrPunct(tone[j - 1]);
    dp[0][j] = dp[0][j - 1] + (isPunct ? 0 : -2);
    traceback[0][j] = 3;
  }

  for (let i = 1; i <= M; i++) {
    const rChar = regChars[i - 1].char;
    for (let j = 1; j <= N; j++) {
      const tChar = tone[j - 1];
      const isPunct = isToneMarkOrPunct(tChar);

      if (isPunct) {
        // Tone mark, superscript, diacritic, or punct attaches to current alignment at zero penalty
        dp[i][j] = dp[i][j - 1];
        traceback[i][j] = 3;
        continue;
      }

      const scoreMatch = dp[i - 1][j - 1] + charMatchScore(rChar, tChar);
      const scoreDelReg = dp[i - 1][j] - 2;
      const scoreInsTone = dp[i][j - 1] - 2;

      let best = scoreMatch;
      let tb = 1;
      if (scoreDelReg > best) {
        best = scoreDelReg;
        tb = 2;
      }
      if (scoreInsTone > best) {
        best = scoreInsTone;
        tb = 3;
      }

      dp[i][j] = best;
      traceback[i][j] = tb;
    }
  }

  // Backtrack to assign each character in tone to a segment
  const toneSegAssignments = new Int32Array(N);
  let i = M;
  let j = N;
  let lastAssignedSeg = segments.length - 1;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && traceback[i][j] === 1) {
      lastAssignedSeg = regChars[i - 1].segIdx;
      toneSegAssignments[j - 1] = lastAssignedSeg;
      i--;
      j--;
    } else if (j > 0 && (i === 0 || traceback[i][j] === 3)) {
      const seg = (i > 0) ? regChars[i - 1].segIdx : (i === 0 ? 0 : lastAssignedSeg);
      toneSegAssignments[j - 1] = seg;
      lastAssignedSeg = seg;
      j--;
    } else if (i > 0) {
      lastAssignedSeg = regChars[i - 1].segIdx;
      i--;
    } else {
      j--;
    }
  }

  const result: SurfaceSegment[] = segments.map(s => ({ ...s, text: '' }));
  for (let k = 0; k < N; k++) {
    const sIdx = Math.max(0, Math.min(segments.length - 1, toneSegAssignments[k]));
    result[sIdx].text += tone[k];
  }

  return result;
}

export function segmentGroupsToSegments(
  groups: SegmentGroup[] | null | undefined,
  pronominalSet: 'A' | 'B' | 'P2P' | string = 'A'
): SurfaceSegment[] {
  if (!groups || groups.length === 0) return [];
  const segs: SurfaceSegment[] = groups.map(g => ({
    role: (g.role === 3 || g.roleType === 'prepronominal') ? 'prepronominal'
        : (g.role === 1 || g.roleType === 'pronoun') ? 'pronoun'
        : (g.role === 6 || g.roleType === 'middle_voice') ? 'middle_voice'
        : (g.role === 5 || g.roleType === 'post_root') ? 'post_root'
        : (g.role === 2 || g.roleType === 'aspect') ? 'aspect'
        : (g.role === 4 || g.roleType === 'final') ? 'final'
        : 'root',
    text: g.text,
    set: (pronominalSet === 'B' ? 'B' : pronominalSet === 'P2P' ? 'P2P' : 'A') as any
  }));
  const rootIdxs = segs.map((s, idx) => s.role === 'root' ? idx : -1).filter(idx => idx !== -1);
  if (rootIdxs.length >= 2) {
    const firstRoot = rootIdxs[0];
    const lastRoot = rootIdxs[rootIdxs.length - 1];
    for (let i = firstRoot + 1; i < lastRoot; i++) {
      if (segs[i].role !== 'root') {
        segs[i].underline = true;
      }
    }
  }
  return segs;
}

export function renderColorizedCherokee(
  surface: string | undefined,
  groups: SegmentGroup[] | null | undefined,
  pronominalSet: 'A' | 'B' | 'P2P' | string = 'A',
  isColored: boolean = true
): React.ReactNode {
  if (!surface) return null;
  if (!isColored || !groups || groups.length === 0) {
    return <span className="font-bold">{surface}</span>;
  }

  const segments = segmentGroupsToSegments(groups, pronominalSet);
  const projected = projectSegmentsOntoTone(segments, surface);
  return renderSegmentedSurface(projected, isColored);
}

export function renderSegmentedSurface(
  segments: SurfaceSegment[] | null | undefined,
  isColored: boolean = true
): React.ReactNode {
  if (!segments || segments.length === 0) return null;
  const fullText = segments.map(s => s.text).join('');
  if (!isColored) {
    return <span className="font-bold">{fullText}</span>;
  }

  const rootIdxs = segments.map((s, idx) => s.role === 'root' ? idx : -1).filter(idx => idx !== -1);
  const firstRootIdx = rootIdxs.length > 0 ? rootIdxs[0] : -1;
  const lastRootIdx = rootIdxs.length > 0 ? rootIdxs[rootIdxs.length - 1] : -1;

  return (
    <span className="font-bold">
      {segments.map((seg, idx) => {
        if (!seg.text) return null;
        const inSplitRoot = Boolean(seg.underline) || (firstRootIdx !== -1 && lastRootIdx > firstRootIdx && idx > firstRootIdx && idx < lastRootIdx);
        const underlineCls = inSplitRoot ? ' underline underline-offset-2 decoration-black dark:decoration-white' : '';
        if (seg.role === 'prepronominal') {
          return (
            <span key={idx} className={`font-bold${underlineCls}`} style={{ color: 'rgb(48, 178, 133)' }} title="Prepronominal prefix">
              {seg.text}
            </span>
          );
        }
        if (seg.role === 'pronoun') {
          const rawSet = (seg.set || (seg.color === 'RoyalBlue' ? 'B' : seg.color === 'Purple' ? 'P2P' : 'A')).toUpperCase();
          let color = 'rgb(219, 84, 84)';
          let setLabel = seg.set || 'A';
          if (rawSet === 'B') {
            color = 'rgb(124, 165, 255)';
            setLabel = 'B';
          } else if (rawSet === 'P2P' || rawSet === 'PERSON TO PERSON' || rawSet === 'PURPLE' || seg.color === 'Purple' || seg.color === 'purple') {
            color = 'rgb(196, 131, 255)';
            setLabel = 'P2P';
          }
          return (
            <span key={idx} className={`font-bold${underlineCls}`} style={{ color }} title={`Pronoun (${setLabel})`}>
              {seg.text}
            </span>
          );
        }
        if (seg.role === 'middle_voice') {
          return (
            <span key={idx} className={`font-bold${underlineCls}`} style={{ color: 'rgb(172, 172, 172)' }} title="Middle voice">
              {seg.text}
            </span>
          );
        }
        if (seg.role === 'root') {
          return (
            <span key={idx} className="font-bold underline underline-offset-2 decoration-black dark:decoration-white text-black dark:text-white" title="Root">
              {seg.text}
            </span>
          );
        }
        if (seg.role === 'post_root') {
          return (
            <span key={idx} className={`font-bold${underlineCls}`} style={{ color: 'rgb(172, 172, 172)' }} title="Post-root morpheme">
              {seg.text}
            </span>
          );
        }
        if (seg.role === 'aspect') {
          return (
            <span key={idx} className={`font-bold${underlineCls}`} style={{ color: 'rgb(48, 178, 133)' }} title="Aspect suffix / Class ending">
              {seg.text}
            </span>
          );
        }
        if (seg.role === 'final') {
          return (
            <span key={idx} className={`font-bold${underlineCls}`} style={{ color: 'rgb(172, 172, 172)' }} title="Final suffix">
              {seg.text}
            </span>
          );
        }
        return (
          <span key={idx} className={`font-bold${underlineCls}`} style={{ color: 'rgb(172, 172, 172)' }}>
            {seg.text}
          </span>
        );
      })}
    </span>
  );
}

export function resolveHdFormName(keyOrLabel: string | undefined): string | null {
  if (!keyOrLabel) return null;
  const k = keyOrLabel.toLowerCase().trim();

  // If piped key like 1s|3s|habitual, check subject strictly to avoid non-reference persons mapping to 3rd person slots
  if (k.includes('|')) {
    const parts = k.split('|');
    const subj = parts[0].trim();
    const tense = parts.length >= 3 ? parts[2].trim() : parts[1].trim();

    if (subj === '3s') {
      if (tense === 'present') return 'present';
      if (tense === 'habitual' || tense === 'imperfective') return 'imperfective';
      if (tense === 'past' || tense === 'completive past' || tense === 'perfective') return 'perfective';
      if (tense === 'infinitive') return 'infinitive';
    } else if (subj === '1s') {
      if (tense === 'present') return 'present_1sg';
    } else if (subj === '2s') {
      if (tense === 'imperative' || tense === 'immediate') return 'imperative';
    }
    return null;
  }

  // Non-piped labels: disallow other persons from matching 3rd person reference slots
  const hasOtherPerson = k.includes('1st') || k.includes('2nd') || k.includes('1s') || k.includes('2s') || k.includes('plural') || k.includes('dual') || k.includes('they') || k.includes('we') || k.includes('you');

  // 1. Present 3sg / Base
  if (
    k === 'present' ||
    k === 'present 3sg' ||
    k === 'base' ||
    k === 'base form' ||
    k === '3rd person singular present' ||
    k === '3rd person present' ||
    k === '3rd present'
  ) {
    return 'present';
  }

  // 2. Present 1sg
  if (
    k === 'present_1sg' ||
    k === '1st present' ||
    k.includes('1st person singular present') ||
    k.includes('1st person singular with inanimate') ||
    k.includes('1st person singular with animate') ||
    k.includes('1st present (animate') ||
    k.includes('1st to 3rd present')
  ) {
    return 'present_1sg';
  }

  // 3. Imperfective / Habitual (3rd person only)
  if (!hasOtherPerson && (
    k === 'imperfective' ||
    k === 'habitual' ||
    k === '3rd habitual' ||
    k === '3rd person singular present habitual' ||
    k.includes('present habitual') ||
    k.includes('habitual') ||
    k.includes('imperfective')
  )) {
    return 'imperfective';
  }

  // 4. Perfective / Past (3rd person only)
  if (!hasOtherPerson && (
    k === 'perfective' ||
    k === 'past' ||
    k === 'completive past' ||
    k === '3rd past' ||
    k.includes('remote past') ||
    k.includes('completive past') ||
    k.includes('perfective') ||
    (k.includes('past') && !k.includes('habitual past'))
  )) {
    return 'perfective';
  }

  // 5. Imperative (2nd person only)
  const is2nd = k.includes('2nd') || k.includes('2s');
  if ((!hasOtherPerson || is2nd) && (
    k === 'imperative' ||
    k === '2nd imperative' ||
    k.includes('immediate imperative') ||
    k.includes('2nd person singular imperative') ||
    k.includes('2nd person imperative') ||
    k.includes('2nd imperative (animate') ||
    k.includes('imperative with animate') ||
    k.includes('2nd to 3rd imperative') ||
    k.includes('imperative')
  )) {
    return 'imperative';
  }

  // 6. Infinitive (3rd person only)
  if (!hasOtherPerson && (
    k === 'infinitive' ||
    k === '3rd infinitive' ||
    k.includes('infinitive') ||
    k.includes('deverbative')
  )) {
    return 'infinitive';
  }

  return null;
}

export function fixClassicRoleTaggedSegmentation(
  aspTagged: string | undefined,
  surfTagged: string | undefined
): string | undefined {
  if (!aspTagged || aspTagged === '---') return surfTagged;
  const aspSegs: { role: string; text: string }[] = [];
  for (const part of String(aspTagged).split('-')) {
    const pipeIdx = part.indexOf('|');
    if (pipeIdx === -1) continue;
    const role = part.slice(0, pipeIdx);
    const text = part.slice(pipeIdx + 1).replace(/’/g, "'");
    if (text) aspSegs.push({ role, text });
  }
  if (aspSegs.length === 0) return surfTagged;

  const stream: { char: string; role: string; segIdx: number }[] = [];
  aspSegs.forEach((seg, segIdx) => {
    const t = seg.text.toLowerCase().replace(/(^|[aeiouv])hs/g, '$1s');
    for (const ch of t) {
      stream.push({ char: ch, role: seg.role, segIdx });
    }
  });

  const outStream: typeof stream = [];
  let i = 0;
  while (i < stream.length) {
    const rem = stream.slice(i).map(x => x.char).join('');
    if (rem.startsWith('slh')) {
      outStream.push({ ...stream[i], char: 's' });
      outStream.push({ ...stream[i + 1], char: 'l' });
      i += 3;
    } else if (rem.startsWith('tsh')) {
      const hItem = stream[i + 2];
      outStream.push({ ...hItem, char: 'c' });
      outStream.push({ ...hItem, char: 'h' });
      i += 3;
    } else if (rem.startsWith('ts')) {
      outStream.push({ ...stream[i], char: 'j' });
      i += 2;
    } else if (rem.startsWith('kh')) {
      const hItem = stream[i + 1];
      outStream.push({ ...hItem, char: 'k' });
      i += 2;
    } else if (rem.startsWith('k')) {
      outStream.push({ ...stream[i], char: 'g' });
      i += 1;
    } else if (rem.startsWith('th')) {
      const hItem = stream[i + 1];
      outStream.push({ ...hItem, char: 't' });
      i += 2;
    } else if (rem.startsWith('t')) {
      outStream.push({ ...stream[i], char: 'd' });
      i += 1;
    } else if (rem.startsWith('nh') || rem.startsWith('lh') || rem.startsWith('yh') || rem.startsWith('wh')) {
      const resItem = stream[i];
      const hItem = stream[i + 1];
      outStream.push({ ...hItem, char: 'h' });
      outStream.push({ ...resItem });
      i += 2;
    } else {
      outStream.push(stream[i]);
      i += 1;
    }
  }

  const groups: { role: string; text: string; segIdx: number }[] = [];
  outStream.forEach(item => {
    const prev = groups[groups.length - 1];
    if (prev && prev.segIdx === item.segIdx && prev.role === item.role) {
      prev.text += item.char;
    } else {
      groups.push({ role: item.role, text: item.char, segIdx: item.segIdx });
    }
  });

  const newTagged = groups.filter(g => g.text).map(g => `${g.role}|${g.text}`).join('-');
  if (surfTagged && surfTagged !== '---') {
    const oldPlain = String(surfTagged)
      .split('-')
      .map(p => {
        const idx = p.indexOf('|');
        return idx === -1 ? '' : p.slice(idx + 1).replace(/’/g, "'");
      })
      .join('');
    const newPlain = groups.map(g => g.text).join('');
    if (oldPlain && newPlain !== oldPlain) {
      return surfTagged;
    }
  }
  return newTagged;
}

export function parseRoleTaggedSegmentation(taggedStr: string | undefined): SurfaceSegment[] {
  if (!taggedStr || taggedStr === '---') return [];
  const roleMap: Record<string, { role: SurfaceSegment['role']; color?: string; set?: 'A' | 'B' | 'P2P' }> = {
    pre: { role: 'prepronominal' },
    pron_a: { role: 'pronoun', color: 'Red', set: 'A' },
    pron_b: { role: 'pronoun', color: 'RoyalBlue', set: 'B' },
    pron_p2p: { role: 'pronoun', color: 'Purple', set: 'P2P' },
    mv: { role: 'middle_voice' },
    root: { role: 'root' },
    prm: { role: 'post_root' },
    asp: { role: 'aspect' },
    fin: { role: 'final' },
  };
  const segments: SurfaceSegment[] = [];
  for (const part of String(taggedStr).split('-')) {
    const pipeIdx = part.indexOf('|');
    if (pipeIdx === -1) continue;
    const rTag = part.slice(0, pipeIdx);
    const text = part.slice(pipeIdx + 1).replace(/’/g, "'");
    if (!text) continue;
    const info = roleMap[rTag] || { role: 'stem' };
    const seg: SurfaceSegment = { role: info.role, text };
    if (info.color) seg.color = info.color;
    if (info.set) seg.set = info.set;
    segments.push(seg);
  }
  const rootIdxs = segments.map((s, idx) => s.role === 'root' ? idx : -1).filter(idx => idx !== -1);
  if (rootIdxs.length >= 2) {
    const firstRoot = rootIdxs[0];
    const lastRoot = rootIdxs[rootIdxs.length - 1];
    for (let i = firstRoot + 1; i < lastRoot; i++) {
      if (segments[i].role !== 'root') {
        segments[i].underline = true;
      }
    }
  }
  return segments;
}

export function hasToneMarks(text: string | null | undefined): boolean {
  if (!text) return false;
  return /[¹²³⁴]|\b[1-4]\b|[a-zA-Z][1-4]|[:\u0300-\u036f\u02c0\u02c1\u0294]|[áàâéèêíìîóòôúùûv́v̀v̂]/.test(text);
}

export type ToneOrthography =
  | 'mco'
  | 'mco_short'
  | 'uchihara'
  | 'montgomery_anderson'
  | 'feeling_1975'
  | 'feeling_modified';

export type ToneCategory = 'L' | 'H' | 'LF' | 'LH' | 'HL' | 'SH';
export type VowelLengthCategory = 'short' | 'long' | 'final_unmarked';

export interface ParsedToneVowel {
  baseVowel: string;
  tone: ToneCategory;
  length: VowelLengthCategory;
  glottalAfter?: string;
}

export const TONE_ORTHOGRAPHY_OPTIONS: { value: ToneOrthography; label: string; description: string }[] = [
  {
    value: 'mco',
    label: 'Modified Community Orthography',
    description: 'Diacritic tone marks with colons (:) for long vowels'
  },
  {
    value: 'mco_short',
    label: 'MCO (Short Markers)',
    description: 'Diacritic tone marks with underdots (ạ) for short vowels'
  },
  {
    value: 'uchihara',
    label: 'Uchihara Orthography',
    description: 'Double vowels for long vowels (àà LF, aa LL, áá HH, aá LH, áa HL, a̋a̋ SH)'
  },
  {
    value: 'montgomery_anderson',
    label: 'Montgomery-Anderson',
    description: 'Double vowels for long vowels (aà LF, aa LL, áa HH, aá LH, áà HL, áá SH)'
  },
  {
    value: 'feeling_1975',
    label: 'Feeling 1975',
    description: 'Superscript tone numbers (¹–⁴) with underdots (ạ) for short vowels'
  },
  {
    value: 'feeling_modified',
    label: 'Feeling (Modified Length)',
    description: 'Superscript tone numbers with single digits for short (a²) and double digits for long (a²², a²¹ LF)'
  }
];

export const VALID_TONE_ORTHOGRAPHIES = new Set<ToneOrthography>([
  'mco',
  'mco_short',
  'uchihara',
  'montgomery_anderson',
  'feeling_1975',
  'feeling_modified'
]);

export function getToneOrthographySetting(settings?: any): ToneOrthography {
  if (settings?.toneOrthography && VALID_TONE_ORTHOGRAPHIES.has(settings.toneOrthography)) {
    return settings.toneOrthography;
  }
  try {
    const s = localStorage.getItem('cherokee_app_settings');
    if (s) {
      const parsed = JSON.parse(s);
      if (parsed.toneOrthography && VALID_TONE_ORTHOGRAPHIES.has(parsed.toneOrthography)) {
        return parsed.toneOrthography;
      }
    }
  } catch {}
  return 'mco';
}

export function getShowLengthInTranslitSetting(settings?: any): boolean {
  if (settings?.showLengthInTranslit !== undefined) {
    return Boolean(settings.showLengthInTranslit);
  }
  try {
    const s = localStorage.getItem('cherokee_app_settings');
    if (s) {
      const parsed = JSON.parse(s);
      if (parsed.showLengthInTranslit !== undefined) {
        return Boolean(parsed.showLengthInTranslit);
      }
    }
  } catch {}
  return false;
}

/**
 * Restores word-boundary spaces in Tone and length 1 strings when Practical has multiple words
 * but Tone and length 1 omitted the space between words (e.g. "ạjǐlagéhlọhi" vs "Ajila Gehlohi").
 */
export function restoreSpacesFromPractical(toneStr: string, practicalStr?: string): string {
  if (!toneStr || !practicalStr) return toneStr || '';
  if (!practicalStr.includes(' ')) return toneStr;

  const toneVariants = toneStr.split(';');
  const pracVariants = practicalStr.split(';');

  return toneVariants.map((tVar, vIdx) => {
    const pVar = (pracVariants[vIdx] ?? pracVariants[0] ?? '').trim();
    const trimmedT = tVar.trim();
    if (!pVar.includes(' ') || trimmedT.includes(' ')) return trimmedT;

    const pWords = pVar.split(/\s+/).filter(Boolean);
    if (pWords.length <= 1) return trimmedT;

    const wordVowelCounts = pWords.map(w => (w.normalize('NFD').match(/[aeiouvAEIOUV]/g) || []).length);
    const totalPracVowels = wordVowelCounts.reduce((a, b) => a + b, 0);

    const nfdT = trimmedT.normalize('NFD');
    const tVowelMatches = [...nfdT.matchAll(/[aeiouvAEIOUV][\u0300-\u036f]*:?[¹²³⁴]*/g)];
    if (tVowelMatches.length !== totalPracVowels || totalPracVowels === 0) {
      return trimmedT;
    }

    const splitEndIndices = new Set<number>();
    let cum = 0;
    for (let i = 0; i < wordVowelCounts.length - 1; i++) {
      cum += wordVowelCounts[i];
      if (cum > 0 && cum <= tVowelMatches.length) {
        const m = tVowelMatches[cum - 1];
        splitEndIndices.add(m.index! + m[0].length);
      }
    }

    let out = '';
    for (let i = 0; i < nfdT.length; i++) {
      out += nfdT[i];
      if (splitEndIndices.has(i + 1)) {
        out += ' ';
      }
    }
    return out.normalize('NFC');
  }).join('; ');
}

function attachMark(baseChar: string, combiningMarks: string): string {
  if (!combiningMarks) return baseChar;
  return (baseChar + combiningMarks).normalize('NFC');
}

/**
 * Formats a single vowel into one of the 6 supported Cherokee tone orthographies.
 */
export function formatVowelInToneOrthography(
  baseVowel: string,
  tone: ToneCategory,
  length: VowelLengthCategory,
  orthography: ToneOrthography
): string {
  const v1 = baseVowel;
  const v2 = baseVowel.toLowerCase();

  if (length === 'final_unmarked') {
    return v1;
  }

  const accentMap: Record<ToneCategory, string> = {
    L: '',
    H: '\u0301',
    LF: '\u0300',
    LH: '\u030c',
    HL: '\u0302',
    SH: '\u030b'
  };

  switch (orthography) {
    case 'mco': {
      const marked = attachMark(v1, accentMap[tone]);
      return length === 'long' ? `${marked}:` : marked;
    }
    case 'mco_short': {
      const dot = length === 'short' ? '\u0323' : '';
      return attachMark(v1, dot + accentMap[tone]);
    }
    case 'uchihara': {
      if (length === 'short') {
        return attachMark(v1, accentMap[tone]);
      }
      // Long vowel (geminate)
      switch (tone) {
        case 'LF':
          return attachMark(v1, '\u0300') + attachMark(v2, '\u0300');
        case 'L':
          return v1 + v2;
        case 'H':
          return attachMark(v1, '\u0301') + attachMark(v2, '\u0301');
        case 'LH':
          return v1 + attachMark(v2, '\u0301');
        case 'HL':
          return attachMark(v1, '\u0301') + v2;
        case 'SH':
          return attachMark(v1, '\u030b') + attachMark(v2, '\u030b');
      }
      return v1 + v2;
    }
    case 'montgomery_anderson': {
      if (length === 'short') {
        if (tone === 'H' || tone === 'SH') return attachMark(v1, '\u0301');
        if (tone === 'LF') return attachMark(v1, '\u0300');
        if (tone === 'LH') return attachMark(v1, '\u030c');
        if (tone === 'HL') return attachMark(v1, '\u0302');
        return v1;
      }
      // Long vowel (geminate)
      switch (tone) {
        case 'LF':
          return v1 + attachMark(v2, '\u0300');
        case 'L':
          return v1 + v2;
        case 'H':
          return attachMark(v1, '\u0301') + v2;
        case 'LH':
          return v1 + attachMark(v2, '\u0301');
        case 'HL':
          return attachMark(v1, '\u0301') + attachMark(v2, '\u0300');
        case 'SH':
          return attachMark(v1, '\u0301') + attachMark(v2, '\u0301');
      }
      return v1 + v2;
    }
    case 'feeling_1975': {
      const base = length === 'short' ? attachMark(v1, '\u0323') : v1;
      const supMap: Record<ToneCategory, string> = {
        LF: '¹',
        L: '²',
        H: '³',
        LH: '²³',
        HL: '³²',
        SH: '⁴'
      };
      return base + supMap[tone];
    }
    case 'feeling_modified': {
      if (length === 'short') {
        const shortSupMap: Record<ToneCategory, string> = {
          LF: '¹',
          L: '²',
          H: '³',
          LH: '²³',
          HL: '³²',
          SH: '⁴'
        };
        return v1 + shortSupMap[tone];
      }
      const longSupMap: Record<ToneCategory, string> = {
        LF: '²¹',
        L: '²²',
        H: '³³',
        LH: '²³',
        HL: '³²',
        SH: '⁴⁴'
      };
      return v1 + longSupMap[tone];
    }
  }
}

export function formatVowelWithLength(
  baseVowel: string,
  length: VowelLengthCategory,
  showLength: boolean
): string {
  return showLength && length === 'long' ? `${baseVowel}:` : baseVowel;
}

/**
 * Converts a consonant cluster from classic orthography to the specified transliteration style,
 * matching the linguistic conversion rules in king-recreation/dictionary_pipeline/orthography.py
 * while preserving capitalization.
 */
export function convertConsonantClusterToStyle(
  cluster: string,
  followedByVowel: boolean,
  style: TransliterationStyle
): string {
  if (!cluster || style === 'classic') return cluster;

  let s = cluster;
  // 1. Convert classic -> aspiration
  s = s.replace(/t(?![sS])/g, 'th').replace(/T(?![sS])/g, 'Th');

  const aspRules: [string, string][] = [
    ['ch', 'tsh'], ['Ch', 'Tsh'], ['CH', 'TSH'],
    ['hn', 'nh'], ['Hn', 'Nh'], ['HN', 'NH'],
    ['hl', 'lh'], ['Hl', 'Lh'], ['HL', 'LH'],
    ['hy', 'yh'], ['Hy', 'Yh'], ['HY', 'YH'],
    ['hw', 'wh'], ['Hw', 'Wh'], ['HW', 'WH'],
    ['qu', 'kw'], ['Qu', 'Kw'], ['QU', 'KW'],
    ['d', 't'], ['D', 'T'],
    ['k', 'kh'], ['K', 'Kh'],
    ['g', 'k'], ['G', 'K'],
    ['j', 'ts'], ['J', 'Ts']
  ];

  for (const [oldSeq, newSeq] of aspRules) {
    s = s.split(oldSeq).join(newSeq);
  }

  if (followedByVowel) {
    s = s.replace(/sl$/g, 'slh').replace(/Sl$/g, 'Slh').replace(/SL$/g, 'SLH');
  }

  if (style === 'aspiration') {
    return s;
  }

  // 2. Convert aspiration -> reverse_aspiration
  const revRules: [string, string][] = [
    ['kw', 'gw'], ['Kw', 'Gw'], ['KW', 'GW'],
    ['ts', 'j'], ['Ts', 'J'], ['TS', 'J'],
    ['k', 'g'], ['K', 'G'],
    ['t', 'd'], ['T', 'D']
  ];

  for (const [oldSeq, newSeq] of revRules) {
    s = s.split(oldSeq).join(newSeq);
  }

  return s;
}

/**
 * Converts a full Cherokee string's consonant clusters to the specified transliteration style
 * while keeping vowels and diacritics intact.
 */
export function convertConsonantsToStyle(
  text: string,
  style: TransliterationStyle
): string {
  if (!text || style === 'classic') return text || '';
  const nfd = text.normalize('NFD');
  const vowelRegex = /[aeiouvAEIOUV][\u0300-\u036f]*:?[¹²³⁴]*/g;
  const matches = [...nfd.matchAll(vowelRegex)];
  if (matches.length === 0) {
    return convertConsonantClusterToStyle(text, false, style);
  }

  let out = '';
  let lastIdx = 0;
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const start = m.index!;
    const cluster = nfd.slice(lastIdx, start);
    out += convertConsonantClusterToStyle(cluster, true, style);
    out += m[0].normalize('NFC');
    lastIdx = start + m[0].length;
  }
  if (lastIdx < nfd.length) {
    out += convertConsonantClusterToStyle(nfd.slice(lastIdx), false, style);
  }
  return out;
}

/**
 * Parses a single Cherokee word with tone marks into alternating consonant chunks and ParsedToneVowels.
 */
export function parseToneWord(
  word: string,
  sourceHint: 'mco_short' | 'mco' | 'auto' = 'auto'
): { clusters: string[]; vowels: ParsedToneVowel[] } {
  const nfd = (word || '')
    .normalize('NFD')
    .replace(/::+/g, ':')
    .replace(/\u0307/g, '')
    .replace(/:([\u0300-\u036f]+)/g, '$1:');

  const hasSuperscripts = /[¹²³⁴]/.test(nfd);
  const hasDoubleSup = /[¹²³⁴]{2}/.test(nfd);
  const hasColon = nfd.includes(':');
  const hasUnderdot = nfd.includes('\u0323');

  let format: 'feeling' | 'mco' | 'mco_short';
  if (hasSuperscripts) {
    format = 'feeling';
  } else if (hasColon && !hasUnderdot) {
    format = 'mco';
  } else if (hasUnderdot && !hasColon) {
    format = 'mco_short';
  } else if (sourceHint === 'mco') {
    format = 'mco';
  } else if (sourceHint === 'mco_short') {
    format = 'mco_short';
  } else {
    format = hasColon ? 'mco' : 'mco_short';
  }

  const vowelRegex = /[aeiouvAEIOUV][\u0300-\u036f]*:?[¹²³⁴]*/g;
  const matches = [...nfd.matchAll(vowelRegex)];

  const clusters: string[] = [];
  const vowels: ParsedToneVowel[] = [];
  let lastIdx = 0;

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const start = m.index!;
    const rawToken = m[0];
    const end = start + rawToken.length;

    clusters.push(nfd.slice(lastIdx, start));
    lastIdx = end;

    const baseVowel = rawToken[0];
    const marks = rawToken.slice(1);
    const isLast = i === matches.length - 1;
    const nextMatch = i + 1 < matches.length ? matches[i + 1] : null;
    const immediatelyFollowedByVowel = nextMatch ? nextMatch.index === end : false;

    const nextClusterPreview = nfd.slice(end, nextMatch ? nextMatch.index! : nfd.length);
    const glottalAfter = nextClusterPreview.startsWith('ʔ')
      ? 'ʔ'
      : (nextClusterPreview.startsWith("'") || nextClusterPreview.startsWith('’'))
      ? "'"
      : '';

    let tone: ToneCategory = 'L';
    const supMatch = marks.match(/[¹²³⁴]+/);
    if (supMatch) {
      const sup = supMatch[0];
      if (sup === '²¹' || sup === '¹') tone = 'LF';
      else if (sup === '²³') tone = 'LH';
      else if (sup === '³²') tone = 'HL';
      else if (sup === '⁴⁴' || sup === '⁴') tone = 'SH';
      else if (sup === '³³' || sup === '³') tone = 'H';
      else tone = 'L';
    } else {
      if (marks.includes('\u0300')) tone = 'LF';
      else if (marks.includes('\u0301')) tone = 'H';
      else if (marks.includes('\u0302')) tone = 'HL';
      else if (marks.includes('\u030c')) tone = 'LH';
      else if (marks.includes('\u030b')) tone = 'SH';
      else tone = 'L';
    }

    const tokenHasAccent = /[\u0300\u0301\u0302\u030c\u030b]/.test(marks);
    const tokenHasColon = marks.includes(':');
    const tokenHasDot = marks.includes('\u0323');

    let length: VowelLengthCategory = 'final_unmarked';
    if (format === 'feeling') {
      if (supMatch) {
        const sup = supMatch[0];
        if (tokenHasDot) {
          length = 'short';
        } else if (hasUnderdot) {
          length = 'long';
        } else if (sup.length >= 2) {
          length = 'long';
        } else if (hasDoubleSup) {
          length = 'short';
        } else {
          length = 'long';
        }
      } else {
        length = 'final_unmarked';
      }
    } else if (format === 'mco') {
      if (tokenHasColon) {
        length = 'long';
      } else if (tokenHasDot) {
        length = 'short';
      } else if (tokenHasAccent || (!isLast && !immediatelyFollowedByVowel)) {
        length = 'short';
      } else {
        length = 'final_unmarked';
      }
    } else {
      // mco_short (Tone and length 1)
      if (tokenHasDot) {
        length = 'short';
      } else if (tokenHasColon) {
        length = 'long';
      } else if (tokenHasAccent || (!isLast && !immediatelyFollowedByVowel)) {
        length = 'long';
      } else {
        length = 'final_unmarked';
      }
    }

    vowels.push({
      baseVowel,
      tone,
      length,
      glottalAfter
    });
  }

  clusters.push(nfd.slice(lastIdx));
  return { clusters, vowels };
}

export function parseToneTextVowels(
  toneStr: string,
  practicalStr?: string,
  sourceHint: 'mco_short' | 'mco' | 'auto' = 'auto'
): ParsedToneVowel[] {
  if (!toneStr) return [];
  const spaced = restoreSpacesFromPractical(toneStr, practicalStr);
  const words = spaced.trim().split(/\s+/).filter(Boolean);
  const allVowels: ParsedToneVowel[] = [];
  for (const w of words) {
    const { vowels } = parseToneWord(w, sourceHint);
    allVowels.push(...vowels);
  }
  return allVowels;
}

/**
 * Converts a Cherokee tone string (word, semicolon-separated variants, or sentence)
 * into the target ToneOrthography and TransliterationStyle.
 */
export function convertToneText(
  toneStr: string | null | undefined,
  orthography: ToneOrthography = 'mco',
  translitStyle: TransliterationStyle = 'classic',
  practicalStr?: string,
  sourceHint: 'mco_short' | 'mco' | 'auto' = 'auto'
): string {
  if (!toneStr) return '';
  if (!hasToneMarks(toneStr)) {
    return convertConsonantsToStyle(toneStr, translitStyle);
  }

  const spaced = restoreSpacesFromPractical(toneStr, practicalStr);

  // Split by whitespace while preserving exact whitespace/delimiters
  return spaced.split(/(\s+|;\s*)/).map(chunk => {
    if (!chunk || /^\s+$|^;\s*$/.test(chunk)) return chunk;
    if (!hasToneMarks(chunk)) {
      return convertConsonantsToStyle(chunk, translitStyle);
    }
    const { clusters, vowels } = parseToneWord(chunk, sourceHint);
    if (vowels.length === 0) {
      return convertConsonantsToStyle(chunk, translitStyle);
    }
    let out = '';
    for (let i = 0; i < vowels.length; i++) {
      const c = convertConsonantClusterToStyle(clusters[i], true, translitStyle);
      const v = formatVowelInToneOrthography(vowels[i].baseVowel, vowels[i].tone, vowels[i].length, orthography);
      out += c + v;
    }
    out += convertConsonantClusterToStyle(clusters[vowels.length], false, translitStyle);
    return out;
  }).join('');
}

/**
 * Aligns parsed tone vowels with the vowels of a non-tone transliteration word/variant,
 * inserting ':' after long vowels when showLength is true, and applying translitStyle.
 */
export function formatTranslitWithLength(
  translitStr: string | null | undefined,
  toneStr?: string | null | undefined,
  showLength: boolean = false,
  translitStyle: TransliterationStyle = 'classic',
  sourceHint: 'mco_short' | 'mco' | 'auto' = 'auto'
): string {
  if (!translitStr) return '';
  const styledTranslit = convertConsonantsToStyle(translitStr, translitStyle);
  if (!showLength || !toneStr || !hasToneMarks(toneStr)) {
    return styledTranslit;
  }

  const tVariants = styledTranslit.split(';');
  const toneVariants = toneStr.split(';');

  return tVariants.map((tVar, vIdx) => {
    const rawToneVar = (toneVariants[vIdx] ?? toneVariants[0] ?? '').trim();
    if (!rawToneVar || !hasToneMarks(rawToneVar)) return tVar;

    const leadingSpace = tVar.match(/^\s*/)?.[0] || '';
    const trailingSpace = tVar.match(/\s*$/)?.[0] || '';
    const coreTranslit = tVar.trim();
    if (!coreTranslit) return tVar;

    const parsedVowels = parseToneTextVowels(rawToneVar, coreTranslit, sourceHint);
    if (parsedVowels.length === 0) return tVar;

    const vowelRegex = /[aeiouvAEIOUV]/g;
    const matches = [...coreTranslit.matchAll(vowelRegex)];
    if (matches.length === 0) return tVar;

    // Map each vowel index in coreTranslit to a ParsedToneVowel
    const mappedLengths: VowelLengthCategory[] = new Array(matches.length).fill('short');

    if (matches.length === parsedVowels.length) {
      for (let i = 0; i < matches.length; i++) {
        mappedLengths[i] = parsedVowels[i].length;
      }
    } else {
      // Subsequence / DP alignment on base vowel character
      const M = matches.length;
      const N = parsedVowels.length;
      const dp = Array.from({ length: M + 1 }, () => new Int32Array(N + 1));
      const tb = Array.from({ length: M + 1 }, () => new Int8Array(N + 1));
      for (let i = 1; i <= M; i++) { dp[i][0] = dp[i - 1][0] - 2; tb[i][0] = 2; }
      for (let j = 1; j <= N; j++) { dp[0][j] = dp[0][j - 1] - 2; tb[0][j] = 3; }
      for (let i = 1; i <= M; i++) {
        const c1 = matches[i - 1][0].toLowerCase();
        for (let j = 1; j <= N; j++) {
          const c2 = parsedVowels[j - 1].baseVowel.toLowerCase();
          const scoreMatch = dp[i - 1][j - 1] + (c1 === c2 ? 3 : -1);
          const scoreDel = dp[i - 1][j] - 2;
          const scoreIns = dp[i][j - 1] - 2;
          let best = scoreMatch;
          let dir = 1;
          if (scoreDel > best) { best = scoreDel; dir = 2; }
          if (scoreIns > best) { best = scoreIns; dir = 3; }
          dp[i][j] = best;
          tb[i][j] = dir;
        }
      }
      let i = M, j = N;
      while (i > 0 && j > 0) {
        if (tb[i][j] === 1) {
          mappedLengths[i - 1] = parsedVowels[j - 1].length;
          i--; j--;
        } else if (tb[i][j] === 2) {
          i--;
        } else {
          j--;
        }
      }
    }

    let out = '';
    let lastIdx = 0;
    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const start = m.index!;
      out += coreTranslit.slice(lastIdx, start);
      const nextChar = coreTranslit[start + 1];
      if (nextChar === ':') {
        out += m[0];
      } else {
        out += formatVowelWithLength(m[0], mappedLengths[i], true);
      }
      lastIdx = start + 1;
    }
    out += coreTranslit.slice(lastIdx);
    return leadingSpace + out + trailingSpace;
  }).join(';');
}

/**
 * Formats a sentence or sentence token according to the user's ToneOrthography and TransliterationStyle settings.
 */
export function formatSentenceText(
  text: string | null | undefined,
  sourceOrOrthography: string | null | undefined,
  settings?: any
): string {
  if (!text) return '';
  const isDirectOrtho = VALID_TONE_ORTHOGRAPHIES.has(sourceOrOrthography as ToneOrthography);
  const orthography = isDirectOrtho
    ? (sourceOrOrthography as ToneOrthography)
    : getToneOrthographySetting(settings);
  const translitStyle = getTransliterationStyleSetting(settings);
  const isCed = isDirectOrtho || isCedSentence(null, sourceOrOrthography);
  if (isCed) {
    return convertToneText(text, orthography, translitStyle, undefined, 'mco');
  }
  return convertConsonantsToStyle(text, translitStyle);
}

/**
 * Projects either ToneOrthography (when showTone is true) or Non-Tone Vowel Length ':'
 * (when showTone is false and showLengthInTranslit is true) directly onto role-tagged SurfaceSegments,
 * preserving 100% of morphological segment boundaries, roles, colors, and consonant styles.
 */
export function projectToneOrLengthOntoSegments(
  segments: SurfaceSegment[] | null | undefined,
  toneSource: string | null | undefined,
  options: {
    showTone: boolean;
    toneOrthography: ToneOrthography;
    showLengthInTranslit: boolean;
    translitStyle?: TransliterationStyle;
    practicalStr?: string;
    sourceHint?: 'mco_short' | 'mco' | 'auto';
  }
): SurfaceSegment[] {
  if (!segments || segments.length === 0) return [];
  if (!toneSource || !hasToneMarks(toneSource)) {
    return segments;
  }
  if (!options.showTone && !options.showLengthInTranslit) {
    return segments;
  }

  const primaryTone = toneSource.split(';')[0].trim();
  const segPlainText = segments.map(s => s.text).join('');
  const practical = options.practicalStr ? options.practicalStr.split(';')[0].trim() : segPlainText;
  const parsedVowels = parseToneTextVowels(primaryTone, practical, options.sourceHint || 'auto');

  if (parsedVowels.length === 0) {
    return segments;
  }

  // Count vowels across segments
  let segVowelCount = 0;
  for (const seg of segments) {
    const m = (seg.text || '').normalize('NFD').match(/[aeiouvAEIOUV]/g);
    if (m) segVowelCount += m.length;
  }

  if (segVowelCount === parsedVowels.length) {
    let vIdx = 0;
    const toneHasGlottalStopSymbol = primaryTone.includes('ʔ');
    return segments.map((seg, sIdx) => {
      const rawText = seg.text || '';
      const nfd = rawText.normalize('NFD');
      const matches = [...nfd.matchAll(/[aeiouvAEIOUV][\u0300-\u036f]*:?[¹²³⁴]*/g)];
      let newText = '';
      let lastIdx = 0;

      for (let i = 0; i < matches.length; i++) {
        const m = matches[i];
        const start = m.index!;
        const end = start + m[0].length;
        let pre = nfd.slice(lastIdx, start);
        if (options.showTone && toneHasGlottalStopSymbol) {
          pre = pre.replace(/['’]/g, 'ʔ');
        }
        newText += pre;

        const pv = parsedVowels[vIdx++];
        const baseV = m[0][0];
        if (options.showTone) {
          newText += formatVowelInToneOrthography(baseV, pv.tone, pv.length, options.toneOrthography);
        } else {
          newText += formatVowelWithLength(baseV, pv.length, options.showLengthInTranslit);
        }

        // Preserve glottal stop if present in tone source right after vowel but omitted in segment
        if (options.showTone && pv.glottalAfter) {
          const afterInThisSeg = nfd.slice(end);
          const nextSegText = sIdx + 1 < segments.length ? (segments[sIdx + 1].text || '') : '';
          const nextChar = afterInThisSeg[0] || nextSegText[0] || '';
          if (nextChar !== "'" && nextChar !== '’' && nextChar !== 'ʔ') {
            newText += pv.glottalAfter;
          }
        }

        lastIdx = end;
      }

      let tail = nfd.slice(lastIdx);
      if (options.showTone && toneHasGlottalStopSymbol) {
        tail = tail.replace(/['’]/g, 'ʔ');
      }
      newText += tail;

      return {
        ...seg,
        text: newText
      };
    });
  }

  // Fallback for the rare case where vowel counts differ (e.g. epenthetic vowel in tone string)
  const style = options.translitStyle || 'classic';
  if (options.showTone) {
    const convertedTone = convertToneText(primaryTone, options.toneOrthography, style, practical, options.sourceHint || 'auto');
    return projectSegmentsOntoTone(segments, convertedTone);
  } else {
    const formattedTranslit = formatTranslitWithLength(segPlainText, primaryTone, options.showLengthInTranslit, 'classic', options.sourceHint || 'auto');
    return projectSegmentsOntoTone(segments, formattedTranslit);
  }
}

export function getFormTransliteration(
  form: any,
  rootEntry?: any,
  hdSlot?: string | null | undefined,
  settings?: any
): string {
  const showLength = getShowLengthInTranslitSetting(settings);
  const translitStyle = getTransliterationStyleSetting(settings);
  const toneSource = form?.tone1 || form?.tone || form?.tone2 || form?.Entry_Tone || rootEntry?.tone1 || rootEntry?.Entry_Tone || '';
  const segs = resolveRoleTaggedSegments(form, rootEntry, hdSlot, settings);
  if (segs && segs.length > 0) {
    if (showLength && toneSource) {
      const projected = projectToneOrLengthOntoSegments(segs, toneSource, {
        showTone: false,
        toneOrthography: getToneOrthographySetting(settings),
        showLengthInTranslit: true,
        translitStyle,
        practicalStr: form?.translit || form?.Practical || form?.Entry
      });
      return projected.map(s => s.text).join('');
    }
    return segs.map(s => s.text).join('');
  }
  const raw = form?.translit || form?.Practical || form?.Entry || form?.surface_spelling || rootEntry?.surface_spelling || '';
  return formatTranslitWithLength(raw, toneSource, showLength, translitStyle);
}

export function getFormToneDisplay(
  form: any,
  entry?: any,
  settings?: any
): string {
  if (!isCedForm(form, entry)) return '';
  const toneOrthography = getToneOrthographySetting(settings);
  const translitStyle = getTransliterationStyleSetting(settings);
  const rawTone = form?.tone1 || form?.tone || form?.tone2 || form?.Entry_Tone || entry?.tone1 || entry?.Entry_Tone || entry?.tone2 || '';
  const practical = form?.translit || form?.Practical || form?.Entry || entry?.Entry || entry?.translit || '';
  if (!rawTone) return '';
  return convertToneText(rawTone, toneOrthography, translitStyle, practical);
}

export function getTransliterationStyleSetting(settings?: any): 'classic' | 'aspiration' | 'reverse_aspiration' {
  if (settings?.transliterationStyle) return settings.transliterationStyle;
  try {
    const s = localStorage.getItem('cherokee_app_settings');
    if (s) {
      const parsed = JSON.parse(s);
      if (parsed.transliterationStyle) return parsed.transliterationStyle;
    }
  } catch {}
  return 'classic';
}

export type CombinedCedVerbsMode = 'none' | 'forms' | 'full';

export function getCombinedCedVerbsMode(settings?: any): CombinedCedVerbsMode {
  if (settings?.combinedCedVerbs === 'none' || settings?.combinedCedVerbs === 'forms' || settings?.combinedCedVerbs === 'full') {
    return settings.combinedCedVerbs;
  }
  if (settings?.separateStativeShims !== undefined) {
    return settings.separateStativeShims ? 'forms' : 'none';
  }
  if (settings?.dictionaryLevel === 'linguist') {
    return 'full';
  }
  try {
    const s = localStorage.getItem('cherokee_app_settings');
    if (s) {
      const parsed = JSON.parse(s);
      if (parsed.combinedCedVerbs === 'none' || parsed.combinedCedVerbs === 'forms' || parsed.combinedCedVerbs === 'full') {
        return parsed.combinedCedVerbs;
      }
      if (parsed.separateStativeShims !== undefined) {
        return parsed.separateStativeShims ? 'forms' : 'none';
      }
      if (parsed.dictionaryLevel === 'linguist') {
        return 'full';
      }
    }
  } catch {}
  return 'none';
}

export function getSeparateStativeShimsSetting(settings?: any): boolean {
  return getCombinedCedVerbsMode(settings) !== 'none';
}

export function resolveRoleTaggedSegments(
  form: any,
  rootEntry: any,
  hdSlot: string | null | undefined,
  settings?: any
): SurfaceSegment[] | null {
  const style = getTransliterationStyleSetting(settings);
  const slot = hdSlot || undefined;

  let taggedStr: string | undefined;
  if (style === 'aspiration') {
    taggedStr = form?.segmented_aspiration || (slot && rootEntry?.segmented_aspiration?.[slot]);
  } else if (style === 'reverse_aspiration') {
    taggedStr = form?.segmented_reverse_aspiration || (slot && rootEntry?.segmented_reverse_aspiration?.[slot]);
  } else {
    const rawSurf = form?.segmented_surface || (slot && rootEntry?.segmented_surface?.[slot]);
    const rawAsp = form?.segmented_aspiration || (slot && rootEntry?.segmented_aspiration?.[slot]);
    taggedStr = rawAsp ? fixClassicRoleTaggedSegmentation(rawAsp, rawSurf) : rawSurf;
  }

  if (taggedStr && typeof taggedStr === 'string') {
    const parsed = parseRoleTaggedSegmentation(taggedStr);
    if (parsed.length > 0) return parsed;
  }

  const fallback = form?.surface_segments || (slot && rootEntry?.surface_segments?.[slot]);
  if (Array.isArray(fallback) && fallback.length > 0) return fallback;
  return null;
}

export function getColorWordSegmentsSetting(settings?: any): boolean {
  if (settings?.colorWordSegments !== undefined) {
    return settings.colorWordSegments !== false;
  }
  try {
    const s = localStorage.getItem('cherokee_app_settings');
    if (s) {
      const parsed = JSON.parse(s);
      if (parsed.colorWordSegments !== undefined) {
        return parsed.colorWordSegments !== false;
      }
    }
  } catch {
    // Ignore localStorage errors
  }
  return true;
}

export interface ColorizedCherokeeWordProps {
  word?: string;
  form?: any;
  formKey?: string;
  entry?: any;
  rootEntry?: any;
  allForms?: any[];
  isColored?: boolean;
  settings?: any;
  className?: string;
  showTone?: boolean;
}

export const ColorizedCherokeeWord: React.FC<ColorizedCherokeeWordProps> = ({
  word,
  form,
  formKey,
  entry,
  rootEntry,
  allForms,
  isColored,
  settings,
  className = "",
  showTone
}) => {
  const corpus = useContext(CorpusContext);
  const rootMap = corpus?.rootMap;

  const text = word ?? form?.translit ?? form?.tone ?? entry?.translit ?? entry?.Entry ?? '';
  if (!text) return null;

  const colored = isColored !== undefined
    ? isColored
    : getColorWordSegmentsSetting(settings);

  const translitStyle = getTransliterationStyleSetting(settings);
  const toneOrthography = getToneOrthographySetting(settings);
  const showLengthInTranslit = getShowLengthInTranslitSetting(settings);
  const isCed = isCedForm(form, entry);

  const rawToneSource = isCed
    ? (form
        ? (form.tone1 || form.tone || form.tone2 || form.Entry_Tone || '')
        : (entry?.tone1 || entry?.Entry_Tone || entry?.tone2 || ''))
    : '';
  const practicalStr = form
    ? (form.surface_spelling || form.translit || form.Practical || form.Entry || text)
    : (entry?.Entry || entry?.translit || entry?.practical || entry?.surface_spelling || text);
  const hasRawTone = Boolean(rawToneSource && hasToneMarks(rawToneSource));

  const isTone = isCed && (showTone !== undefined
    ? (showTone && (hasRawTone || hasToneMarks(text)))
    : (hasToneMarks(text) || Boolean((form?.matchedByTone || entry?.matchedByTone) && hasRawTone)));

  const toneInput = (isTone && rawToneSource) ? rawToneSource : text;

  const formattedPlainText = isCed
    ? (isTone
        ? convertToneText(toneInput, toneOrthography, translitStyle, practicalStr)
        : formatTranslitWithLength(text, rawToneSource, showLengthInTranslit, translitStyle))
    : convertConsonantsToStyle(text, translitStyle);

  let rEntry = rootEntry;
  if (!rEntry && entry) {
    rEntry = entry.rootEntry;
    if (!rEntry && rootMap) {
      rEntry = rootMap.get(entry.Index) ||
               rootMap.get(entry.id) ||
               rootMap.get(entry.merged_id) ||
               rootMap.get(entry.sources?.['lily-dict.csv']?.Index);
    }
    if (!rEntry && (entry.surface_segments || entry.segmented_forms)) {
      rEntry = entry;
    }
  } else if (!rEntry && form && rootMap) {
    if (form.word_index) {
      rEntry = rootMap.get(form.word_index);
    }
  }

  if (!rEntry) {
    return <span className={`font-bold ${className}`.trim()}>{formattedPlainText}</span>;
  }

  const defaultEntrySlot = (entry?.is_combined_part_b || rEntry?.is_combined_part_b) ? 'infinitive' : 'present';
  const candidateKey = formKey ||
    form?.normalized_key ||
    form?.form_name ||
    form?.label ||
    form?.slotKey ||
    (entry && !form ? defaultEntrySlot : undefined);

  const hdSlot = resolveHdFormName(candidateKey);

  // 1. Exact match in surface_segments (either directly on form, or on rEntry)
  const exactSegs = resolveRoleTaggedSegments(form, rEntry, hdSlot, settings);
  if (exactSegs) {
    const isP2P = getFormPronominalSet(candidateKey || '', rEntry?.config) === 'P2P';
    const displaySegs = (isTone || showLengthInTranslit) && rawToneSource
      ? projectToneOrLengthOntoSegments(exactSegs, rawToneSource, {
          showTone: isTone,
          toneOrthography,
          showLengthInTranslit,
          translitStyle,
          practicalStr
        })
      : exactSegs;

    const finalSegs = isP2P
      ? displaySegs.map(s => s.role === 'pronoun' ? { ...s, color: 'Purple', set: 'P2P' as const } : s)
      : displaySegs;

    let remainderText = '';
    if (formattedPlainText.includes(';')) {
      const parts = formattedPlainText.split(';');
      if (parts.length > 1) {
        remainderText = '; ' + parts.slice(1).map(p => p.trim()).join('; ');
      }
    }

    return (
      <span className={className}>
        {renderSegmentedSurface(finalSegs, colored)}
        {remainderText && <span className="font-normal opacity-75">{remainderText}</span>}
      </span>
    );
  }

  if (!colored) {
    return <span className={`font-bold ${className}`.trim()}>{formattedPlainText}</span>;
  }

  // 2. Derive segmented form if available
  if (rEntry.segmented_forms) {
    const derivedSeg = deriveSegmentedForm(
      form || { normalized_key: candidateKey || 'present', translit: text },
      allForms || [],
      rEntry
    );

    if (derivedSeg) {
      const slotName = (candidateKey || '').split('|')[2] || hdSlot || 'present';
      const groups = segmentVerbForm(derivedSeg, slotName, rEntry.config, rEntry.class_name, rEntry.post_root_morpheme);
      const pSet = getFormPronominalSet(candidateKey || '', rEntry.config);
      return (
        <span className={className}>
          {renderColorizedCherokee(formattedPlainText, groups, pSet, colored)}
        </span>
      );
    }

    // If headword or present
    if ((!form || hdSlot === defaultEntrySlot) && rEntry.segmented_forms[defaultEntrySlot]) {
      const groups = segmentVerbForm(rEntry.segmented_forms[defaultEntrySlot], defaultEntrySlot, rEntry.config, rEntry.class_name, rEntry.post_root_morpheme);
      const pSet = defaultEntrySlot === 'infinitive' ? 'B' : (rEntry.config?.pron?.set_type === 'b' ? 'B' : 'A');
      return (
        <span className={className}>
          {renderColorizedCherokee(formattedPlainText, groups, pSet, colored)}
        </span>
      );
    }
  }

  return <span className={`font-bold ${className}`.trim()}>{formattedPlainText}</span>;
};

export function formatCommunityRoot(rootRaw: string): string {
  if (!rootRaw) return '';
  if (rootRaw === '∅') return '∅';
  return unrespellConsonants(rootRaw)
    .replace(/(?<!\\)(kh|Kh|hs)/gi, (m) => m.toLowerCase() === 'hs' ? 'sh' : 'k')
    .replace(/\s+/g, '');
}

export function isEmptyRoot(rootEntry?: any): boolean {
  if (!rootEntry) return false;
  const h = rootEntry.root_h;
  const g = rootEntry.root_g;
  if (h === '∅' || g === '∅') return true;
  const slug = (rootEntry.slug || rootEntry.root_slug || '').toLowerCase();
  if (slug === 'bg9uzw' || slug === 'fc1zb2xpza' || slug === 'agl0') return true;
  if (!h && !g) return true;
  return false;
}

export interface VerbMorphologyTemplateProps {
  rootEntry: any;
  onViewRoot?: (slug: string) => void;
  onViewClass?: (className: string) => void;
  showMascot?: boolean;
  settings?: any;
  className?: string;
}

export const VerbMorphologyTemplate: React.FC<VerbMorphologyTemplateProps> = ({
  rootEntry,
  onViewRoot,
  onViewClass,
  showMascot = false,
  settings,
  className = ''
}) => {
  if (!rootEntry) return null;

  const translitStyle = getTransliterationStyleSetting(settings);
  const config = rootEntry.config;
  const elements: React.ReactNode[] = [];

  // 1. Prepronominals
  const rawPrefixes: string[] = Array.isArray(config?.pre?.prefixes)
    ? config.pre.prefixes
    : Array.isArray(rootEntry.prefixes)
    ? rootEntry.prefixes
    : [];

  if (rawPrefixes.length > 0) {
    rawPrefixes.filter(Boolean).forEach((pKey, pIdx) => {
      const pData = getPrefixData(pKey);
      const displayForm = formatPrefixForStyle(pData?.form || pKey, translitStyle);
      const titleName = pData?.name || pKey;
      elements.push(
        <span key={`pre-${pIdx}-${pKey}`} className="font-semibold text-emerald-500 dark:text-emerald-300" title={`Prefix: ${titleName}`}>
          {displayForm}
        </span>
      );
    });
  } else {
    // Legacy fallback
    if (config?.pre?.translocutive) {
      elements.push(
        <span key="pre-wi" className="font-semibold text-emerald-500 dark:text-emerald-300" title="Translocutive prefix">
          wi
        </span>
      );
    } else if (config?.pre?.translocutiveImpOnly) {
      elements.push(
        <span key="pre-wi-imp" className="font-semibold text-emerald-500/80 dark:text-emerald-300/80 text-xs sm:text-sm" title="Translocutive prefix (imperative only)">
          wi (imp)
        </span>
      );
    }
    if (config?.pre?.partitive) {
      elements.push(
        <span key="pre-ni" className="font-semibold text-emerald-500 dark:text-emerald-300" title="Partitive prefix">
          ni
        </span>
      );
    }
    if (config?.pre?.distributive) {
      elements.push(
        <span key="pre-te" className="font-semibold text-emerald-500 dark:text-emerald-300" title="Distributive prefix">
          {formatPrefixForStyle('te', translitStyle)}
        </span>
      );
    }
  }

  // 2. Pronominal set (Set A or Set B only)
  let setLabel = 'Set A';
  const setType = (config?.pron?.set_type || '').toLowerCase();
  let setClass = 'text-red-600 dark:text-red-500 font-semibold';

  if (setType === 'b') {
    setLabel = config?.pron?.plural_pronouns ? 'Set B (pl)' : 'Set B';
    setClass = 'text-blue-600 dark:text-blue-400 font-semibold';
  } else {
    const gaVariantLabel = translitStyle === 'aspiration' ? 'ka' : 'ga';
    setLabel = config?.pron?.use_ka_variant ? `Set A (${gaVariantLabel})` : 'Set A';
    if (config?.pron?.plural_pronouns) setLabel += ' (pl)';
  }

  elements.push(
    <span key="pron-set" className={setClass} title={`Pronominal Set ${setLabel}`}>
      {setLabel}
    </span>
  );

  // 3. Middle voice
  const mv = config?.pron?.middle_voice;
  if (mv && mv !== 'none') {
    const mvClean = formatMiddleVoiceForStyle(mv, translitStyle);
    elements.push(
      <span key="mv" className="text-slate-500 dark:text-slate-400 italic font-medium" title="Middle voice">
        {mvClean}
      </span>
    );
  }

  // 4. Root in Community Orthography (Never displays raw random slug)
  let rootLines: string[] = [];
  if (isEmptyRoot(rootEntry)) {
    rootLines = ['∅'];
  } else {
    const commH = rootEntry.root_h ? formatCommunityRoot(rootEntry.root_h) : '';
    const commG = rootEntry.root_g ? formatCommunityRoot(rootEntry.root_g) : '';

    if (commH && commG && commH !== commG) {
      rootLines = [commH, commG];
    } else {
      const raw = commH || commG || (rootEntry.slug || rootEntry.root_slug ? formatCommunityRoot(rootEntry.slug || rootEntry.root_slug) : '');
      if (raw.includes('/')) {
        rootLines = raw.split('/').map(s => s.trim()).filter(Boolean);
      } else if (raw.includes('|')) {
        rootLines = raw.split('|').map(s => s.trim()).filter(Boolean);
      } else if (raw) {
        rootLines = [raw];
      }
    }

    if (rootLines.length === 0) {
      rootLines = ['Root'];
    }
  }

  if (rootLines.length > 1) {
    elements.push(
      <button
        key="root"
        type="button"
        onClick={(e) => {
          if (onViewRoot) {
            e.stopPropagation();
            onViewRoot(rootEntry.slug || rootEntry.root_slug);
          }
        }}
        className={`font-bold text-slate-900 dark:text-slate-100 hover:text-amber-600 dark:hover:text-amber-400 transition-colors inline-flex flex-col items-center align-middle leading-tight ${onViewRoot ? 'cursor-pointer' : ''}`}
        title="View Root"
      >
        {rootLines.map((line, rIdx) => (
          <span key={rIdx} className="underline decoration-dotted underline-offset-2 select-text leading-tight">
            {line}
          </span>
        ))}
      </button>
    );
  } else {
    elements.push(
      <button
        key="root"
        type="button"
        onClick={(e) => {
          if (onViewRoot) {
            e.stopPropagation();
            onViewRoot(rootEntry.slug || rootEntry.root_slug);
          }
        }}
        className={`font-bold text-slate-900 dark:text-slate-100 hover:text-amber-600 dark:hover:text-amber-400 transition-colors underline decoration-dotted underline-offset-4 ${onViewRoot ? 'cursor-pointer' : ''}`}
        title="View Root"
      >
        {rootLines[0]}
      </button>
    );
  }

  // 5. Post-root morphemes (multiple or single)
  const rawPostRoots: string[] = Array.isArray(rootEntry.post_root_morphemes)
    ? rootEntry.post_root_morphemes
    : Array.isArray(config?.post_root_morphemes)
    ? config.post_root_morphemes
    : rootEntry.post_root_morpheme
    ? (typeof rootEntry.post_root_morpheme === 'string' && rootEntry.post_root_morpheme.includes(',') ? rootEntry.post_root_morpheme.split(',').map((s: string) => s.trim()) : [rootEntry.post_root_morpheme])
    : [];

  rawPostRoots.filter(Boolean).forEach((prmKey, prmIdx) => {
    const prm = getPostRootMorpheme(prmKey, translitStyle);
    const prmForm = prm?.form || '';
    const prmName = prm?.name || prmKey;

    elements.push(
      <div key={`prm-${prmIdx}-${prmKey}`} className="inline-flex flex-col items-center align-middle leading-tight" title={`Post-root morpheme: ${prmName}`}>
        {prmForm ? (
          <>
            <span className="font-semibold text-slate-800 dark:text-slate-200 leading-none select-text">
              {prmForm}
            </span>
            <span className="text-[11px] font-sans font-normal text-slate-400 dark:text-slate-500 leading-none mt-1 select-text">
              {prmName}
            </span>
          </>
        ) : (
          <span className="text-slate-500 dark:text-slate-400 font-medium select-text">
            {prmName}
          </span>
        )}
      </div>
    );
  });

  // 6. Aspect class & mascot
  if (rootEntry.class_name) {
    const mascot = rootEntry.class_mascot;
    elements.push(
      <div key="class" className="inline-flex flex-col items-center align-middle leading-tight">
        <button
          type="button"
          onClick={(e) => {
            if (onViewClass) {
              e.stopPropagation();
              onViewClass(rootEntry.class_name);
            }
          }}
          className={`font-normal text-emerald-500 dark:text-emerald-300 hover:text-emerald-400 dark:hover:text-emerald-200 transition-colors leading-none underline decoration-dotted underline-offset-4 ${onViewClass ? 'cursor-pointer' : ''}`}
          title="View Class"
        >
          [{rootEntry.class_name}]
        </button>
        {showMascot && mascot && (
          <span className="text-[11px] font-sans italic font-normal text-slate-400 dark:text-slate-500 leading-none mt-1 select-text" title="Class mascot verb">
            {mascot}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 text-base sm:text-lg font-medium pb-1 select-text ${className}`}>
      {elements.map((el, idx) => (
        <React.Fragment key={idx}>
          {idx > 0 && <span className="text-slate-400 dark:text-slate-600 font-sans select-none">-</span>}
          {el}
        </React.Fragment>
      ))}
    </div>
  );
};

