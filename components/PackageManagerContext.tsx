import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { getAllPackagesFromDB, savePackageToDB, deletePackageFromDB, transliterateToSyllabary } from '../utils';
import { parsePackageZip } from './packageParser';
import { deleteWidgetsByPackageId } from '../widgetUtils';
import { auth, DictionaryDB } from '../firebase';

const DEFAULT_CATALOG = [
    {
        id: 'cherokee-new-testament',
        name: 'Cherokee New Testament',
        short_name: 'BIBLE',
        author: 'American Bible Society',
        description: 'Full text of the Cherokee New Testament (27 books, 260 chapters).',
        packageFile: 'cherokee_new_testament.zip',
        stats: {
            sentences: 7957,
            stories: 27,
            glosses: 0
        },
        color: '#ef4444',
        autoInstall: true
    },
    {
        id: 'cherokee-narratives',
        name: 'Cherokee Narratives',
        short_name: 'NARR',
        author: 'Durbin Feeling, et al.',
        description: 'Stories from Cherokee Narratives (edited by Durbin Feeling).',
        packageFile: 'cherokee_narratives.zip',
        stats: {
            sentences: 361,
            stories: 17,
            glosses: 3688
        },
        color: '#14b8a6',
        autoInstall: false
    },
    {
        id: 'widgets',
        name: 'Widgets',
        short_name: 'WDGT',
        author: 'higoliya',
        description: 'Interactive widgets and reference pages (Syllabary Learner, Pronoun Game, and Grammar Guide).',
        packageFile: 'widgets.zip',
        stats: {
            widgets: 3
        },
        color: '#8b5cf6',
        autoInstall: false
    }
];


// --- Types ---

export interface AlternateSpelling {
    syllabary?: string;
    translit: string;
    tone?: string;
    tone1?: string;
    tone2?: string;
    source?: string;
}

function extractAlternateSpellings(sources: Record<string, any>, primaryTranslit: string, primarySyllabary: string): AlternateSpelling[] {
    const list: AlternateSpelling[] = [];
    const seen = new Set<string>();

    const normalizeKey = (s: string) => (s || '').toLowerCase().replace(/[\^_\-–—,\.\?!:;\/\\'\(\)\[\]* ]/g, '').trim();
    const primaryKey = normalizeKey(primaryTranslit);
    const primarySylKey = (primarySyllabary || '').trim();

    if (primaryKey) seen.add(primaryKey);
    if (primarySylKey) seen.add(primarySylKey);

    const addAlt = (translit: string, syllabary?: string, tone?: string, tone1?: string, tone2?: string, source?: string) => {
        const cleanT = (translit || '').trim();
        let cleanS = (syllabary || '').trim();
        if (!cleanT && !cleanS) return;

        if (!cleanS && cleanT) {
            cleanS = transliterateToSyllabary(cleanT, 'classic');
        }

        const tKey = normalizeKey(cleanT);
        const sKey = cleanS;

        if (tKey && seen.has(tKey) && (!sKey || seen.has(sKey))) return;
        if (sKey && seen.has(sKey) && (!tKey || seen.has(tKey))) return;

        if (tKey) seen.add(tKey);
        if (sKey) seen.add(sKey);

        list.push({
            translit: cleanT,
            syllabary: cleanS || undefined,
            tone: tone || tone1 || tone2 || undefined,
            tone1: tone1 || undefined,
            tone2: tone2 || undefined,
            source: source || undefined
        });
    };

    // 1. CN App Dictionary (Prioritized!)
    const cn = sources['cn-app-dictionary.csv'];
    if (cn) {
        const s = Array.isArray(cn) ? cn[0] : cn;
        // From sub-entry merge (_Variants_Practical / _Variants_Syllabary / _Variants_Tone)
        if (s['_Variants_Practical']) {
            const vPracs = s['_Variants_Practical'].split(';').map((x: string) => x.trim()).filter(Boolean);
            const vSylls = (s['_Variants_Syllabary'] || '').split(';').map((x: string) => x.trim()).filter(Boolean);
            const vTone1 = (s['_Variants_Tone1'] || '').split(';').map((x: string) => x.trim()).filter(Boolean);
            const vTone2 = (s['_Variants_Tone2'] || '').split(';').map((x: string) => x.trim()).filter(Boolean);
            vPracs.forEach((p: string, i: number) => {
                addAlt(p, vSylls[i], vTone1[i] || vTone2[i], vTone1[i], vTone2[i], 'ced');
            });
        }
        // From Variants column
        if (s['Variants']) {
            s['Variants'].split(',').map((x: string) => x.trim()).filter(Boolean).forEach((v: string) => {
                addAlt(v, undefined, undefined, undefined, undefined, 'ced');
            });
        }
    }

    // 2. Lily CED (comma-separated spellings)
    const lily = sources['lily-dict.csv'];
    if (lily) {
        const s = Array.isArray(lily) ? lily[0] : lily;
        const entryStr = s['Entry'] || '';
        if (entryStr.includes(',')) {
            const eParts = entryStr.split(',').map((x: string) => x.trim()).filter(Boolean);
            const sParts = (s['Syllabary'] || '').split(',').map((x: string) => x.trim()).filter(Boolean);
            const tParts = (s['Entry_Tone'] || '').split(',').map((x: string) => x.trim()).filter(Boolean);
            for (let i = 1; i < eParts.length; i++) {
                addAlt(eParts[i], sParts[i], tParts[i], undefined, undefined, s['Source'] || 'lily');
            }
        }
    }

    return list;
}

export interface PackageMetadata {
    id: string;
    name: string;
    short_name?: string;
    author: string;
    date_created: number;
    description: string;
    app_version: string;
    stats: {
        words: number;
        sentences: number;
        audio_files: number;
        glosses: number;
        lists: number;
        notebooks?: number;
        notes?: number;
        word_forms?: number;
        widgets?: number;
    };
    widgets?: { name: string; icon?: string; path?: string }[];
    source_names?: Record<string, string>;
    source_meta?: Record<string, "prioritize" | "filter" | "other" | string>;
    color?: string;
    locked?: string;
    editable?: string;
}

export interface Package {
    id: string;
    name: string;
    type: 'official' | 'user' | 'imported';
    status: 'active' | 'inactive';
    color: string;
    metadata: PackageMetadata;
}

export interface ImportedPackageData {
    dictionary: any[]; // Parsed CSV
    sentences: any[]; // Parsed CSV
    glosses: any[]; // Parsed CSV
    lists?: any[]; // ListData[]
    notes?: any[]; // [{ text, target_id, type }]
    word_forms?: any[]; // [{ word_index, order, form_name, syllabary, translit, tone, notes }]
    widgets?: any[]; // [{ name, icon, content, path }]
}

interface PackageManagerContextType {
    packages: Package[];
    importedData: Record<string, ImportedPackageData>;
    wordFormsByWordIndex: Map<string, any[]>;
    installPackage: (pkg: Package, data: ImportedPackageData) => void;
    removePackage: (id: string) => void;
    togglePackage: (id: string) => void;
    updatePackageColor: (id: string, color: string) => void;
    getPackageColor: (sourceId: string) => string | undefined;
}

const PackageManagerContext = createContext<PackageManagerContextType | undefined>(undefined);

export const usePackageManager = () => {
    const context = useContext(PackageManagerContext);
    if (!context) {
        throw new Error('usePackageManager must be used within a PackageManagerProvider');
    }
    return context;
};

export const PackageManagerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [packages, setPackages] = useState<Package[]>([]);
    const [importedData, setImportedData] = useState<Record<string, ImportedPackageData>>({});

    // Helper to safely fetch JSON without choking on HTML 404/SPA responses
    const fetchJsonSafe = async <T,>(url: string, fallback: T): Promise<T> => {
        try {
            const res = await fetch(url);
            if (!res.ok) return fallback;
            const contentType = res.headers.get('content-type') || '';
            if (contentType.includes('text/html')) return fallback;
            const text = await res.text();
            if (!text || text.trim().startsWith('<')) return fallback;
            return JSON.parse(text) as T;
        } catch {
            return fallback;
        }
    };

    // Initialize Default Packages & Load Official Data
    useEffect(() => {
        const loadOfficialData = async () => {
            try {
                const base = import.meta.env.BASE_URL;

                // Default Official Metadata fallback
                const defaultMetadata: PackageMetadata = {
                    id: 'official-cherokee-data',
                    name: 'Official Sources',
                    author: 'Cherokee Nation & Durbin Feeling',
                    description: 'All data built into the app, from various sources.',
                    date_created: Date.now(),
                    app_version: '1.0',
                    color: 'slate',
                    stats: { words: 0, sentences: 0, audio_files: 0, glosses: 0, lists: 0 },
                    source_names: {
                        'cn-app-dictionary.csv': 'Cherokee Nation Dictionary',
                        'lily-dict.csv': 'Feeling & Pulte CED',
                        'kirk-book-data.csv': 'Kirk Verb Database',
                        'learning-to-use-the-cherokee-verb.csv': 'Learning to Use the Cherokee Verb',
                        'hierarchical-dict.json': 'King Recreation Verb Morphology',
                        'ced': 'Feeling & Pulte CED',
                        'kirk': 'Kirk Verb Database',
                        'ltu': 'Learning to Use the Cherokee Verb',
                        'rrd': 'Raven Rock Dictionary',
                        'cn': 'Cherokee Nation',
                        'cwl': 'Consortium Word List',
                        'noq': 'Noquisi Word List',
                        'mds': "Moondove's Spiral",
                        'msct': 'Microsoft Computer Terms',
                        'cnmed': 'Medical terms provided by Cherokee Nation (western dialect)',
                        'cnld': 'CN Language Documents',
                        'ncmed': 'Medical terms in Giduwa (North Carolina/eastern dialect), based on class notes provided by Bo Taylor of the Eastern Band.',
                        'banks': 'Banks, William H. Jr. (1953), "Ethnobotany of the Cherokee Indians." Master\'s Thesis, University of Tennessee',
                        'cnt': 'Cherokee New Testament',
                        'bible': 'Cherokee New Testament',
                        'hsbc': 'Holmes, R. B., & Smith, B. S. (1997). Beginning Cherokee. Norman: University of Oklahoma Press.',
                        'sskil': 'The Shadow of Sequoyah: Social Documents of the Cherokees, 1862-1964',
                        'fbgp': 'CED FB Group',
                        'magok': 'Montgomery-Anderson, B. (2008). A reference grammar of Oklahoma Cherokee.',
                        'kpep': 'Kituwah Preservation & Education Program, EBCI',
                        'vrb': 'Kirk, W. (2012). Verb Reference Book Didehloqwasgi. Northeastern State University',
                        'cccc': 'Carnegie Corporation Cross-Cultural Education Project'
                    },
                    source_meta: {
                        'cn-app-dictionary.csv': 'prioritize',
                        'lily-dict.csv': 'prioritize',
                        'kirk-book-data.csv': 'prioritize',
                        'learning-to-use-the-cherokee-verb.csv': 'prioritize',
                        'hierarchical-dict.json': 'prioritize',
                        'ced': 'prioritize',
                        'kirk': 'other',
                        'ltu': 'other',
                        'rrd': 'filter',
                        'mds': 'filter',
                        'msct': 'filter',
                        'cnmed': 'other',
                        'cnld': 'other',
                        'ncmed': 'other',
                        'banks': 'other',
                        'cnt': 'other',
                        'hsbc': 'other',
                        'sskil': 'other',
                        'fbgp': 'other',
                        'magok': 'other',
                        'kpep': 'other',
                        'vrb': 'other',
                        'cccc': 'other'
                    },
                    locked: 'yes',
                    editable: 'No'
                };

                // Fetch Data Files in parallel safely
                const [metadata, dictRes, sentRes, joinRes, conjRes, audioMapRes, officialListRes, officialNonVerbsRes] = await Promise.all([
                    fetchJsonSafe<PackageMetadata>(`${base}data/metadata.json`, defaultMetadata),
                    fetchJsonSafe<any[]>(`${base}data/base_forms.json`, []),
                    fetchJsonSafe<any[]>(`${base}data/sentences.json`, []),
                    fetchJsonSafe<any[]>(`${base}data/sentence_joins.json`, []),
                    fetchJsonSafe<any[]>(`${base}data/conjugations.json`, []),
                    fetchJsonSafe<Record<string, any>>(`${base}data/audio_mapping.json`, {}),
                    fetchJsonSafe<any>(`${base}data/lists/official_lists_ced_verbs.json`, null),
                    fetchJsonSafe<any>(`${base}data/lists/official_lists_ced_non_verbs.json`, null)
                ]);

                const dictionary = dictRes;
                const sentences = sentRes;
                const glosses = joinRes;
                const conjugations = conjRes;
                const audioMapping = audioMapRes;

                const officialLists: any[] = [];
                if (officialListRes && officialListRes.name) {
                    const items = [
                        ...(officialListRes.words || []),
                        ...(officialListRes.sentences || []).map((id: string) => `s_${id}`)
                    ];
                    officialLists.push({
                        id: 'official_list_ced_verbs',
                        name: officialListRes.name,
                        items: items,
                        type: 'imported',
                        packageId: 'official-cherokee-data',
                        color: 'slate'
                    });
                }
                if (officialNonVerbsRes && officialNonVerbsRes.name) {
                    const items = [
                        ...(officialNonVerbsRes.words || []),
                        ...(officialNonVerbsRes.sentences || []).map((id: string) => `s_${id}`)
                    ];
                    officialLists.push({
                        id: 'official_list_ced_non_verbs',
                        name: officialNonVerbsRes.name,
                        items: items,
                        type: 'imported',
                        packageId: 'official-cherokee-data',
                        color: 'slate'
                    });
                }

                const audioByBaseForm: Record<string, string> = {};
                const audioBySentence: Record<string, string> = {};
                const audioByConjugation: Record<string, string> = {};

                Object.values(audioMapping).forEach((mapping: any) => {
                    if (mapping.type === 'base_form' && mapping.merged_id) {
                        audioByBaseForm[mapping.merged_id] = mapping.audio_file;
                    } else if (mapping.type === 'sentence' && mapping.sentence_id) {
                        audioBySentence[mapping.sentence_id] = mapping.audio_file;
                    } else if (mapping.type === 'conjugation' && mapping.merged_id && mapping.normalized_key) {
                        audioByConjugation[`${mapping.merged_id}_${mapping.normalized_key}`] = mapping.audio_file;
                    }
                });

                // Update metadata stats with actual counts
                metadata.stats.words = dictionary.length;
                metadata.stats.sentences = sentences.length;
                metadata.stats.glosses = glosses.length;
                metadata.stats.word_forms = conjugations.length;
                metadata.stats.lists = metadata.stats.lists || 0;
                metadata.stats.notes = metadata.stats.notes || 0;

                // Normalize Dictionary Data
                const isAffixEntry = (posStr?: string, translit?: string, syllabary?: string): boolean => {
                    const posLower = (posStr || '').toLowerCase();
                    if (posLower && ['prefix', 'suffix', 'pref', 'suf', 'affix'].some(w => posLower.includes(w))) return true;
                    const parts = (translit || '').split(',').map(p => p.trim()).filter(Boolean);
                    if (parts.some(p => p.startsWith('-') || p.endsWith('-'))) return true;
                    if (syllabary && (syllabary.startsWith('-') || syllabary.endsWith('-'))) return true;
                    return false;
                };

                const crossEntryShimWordIds = new Set<string>();
                const omitSlotKeys = (obj: any, slotsToOmit: string[]) => {
                    if (!obj || typeof obj !== 'object') return obj;
                    const omitSet = new Set(slotsToOmit);
                    const res: Record<string, any> = {};
                    Object.keys(obj).forEach(k => {
                        if (!omitSet.has(k)) res[k] = obj[k];
                    });
                    return Object.keys(res).length > 0 ? res : undefined;
                };

                const normalizedDictionary = dictionary.map((d: any) => {
                    let translit = '';
                    let syllabary = '';
                    let definition = '';
                    let PoS = '';
                    let Entry_Tone = '';

                    const sources = d.sources || {};
                    let sourceKeys = Object.keys(sources);

                    let sourceStr = '';
                    if (sources['cn-app-dictionary.csv']) sourceStr = 'ced';
                    else if (sources['lily-dict.csv']) {
                        const s = Array.isArray(sources['lily-dict.csv']) ? sources['lily-dict.csv'][0] : sources['lily-dict.csv'];
                        sourceStr = s?.['Source'] || 'lily';
                    }
                    else if (sources['kirk-book-data.csv']) sourceStr = 'kirk';
                    else if (sources['learning-to-use-the-cherokee-verb.csv']) sourceStr = 'ltu';
                    else if (sources['hierarchical-dict.json']) sourceStr = 'ced';
                    else if (sourceKeys.length > 0) sourceStr = sourceKeys[0];

                    let tone1 = '';
                    let tone2 = '';
                    if (sources['cn-app-dictionary.csv']) {
                        const s = Array.isArray(sources['cn-app-dictionary.csv']) ? sources['cn-app-dictionary.csv'][0] : sources['cn-app-dictionary.csv'];
                        translit = s['Practical'] || s['Entry'] || '';
                        syllabary = s['Syllabary'] || '';
                        definition = s['Translations'] || '';
                        tone1 = s['Tone and length 1'] || '';
                        tone2 = s['Tone and length 2'] || '';
                        Entry_Tone = tone1 || tone2 || '';
                    } else if (sources['lily-dict.csv']) {
                        const s = Array.isArray(sources['lily-dict.csv']) ? sources['lily-dict.csv'][0] : sources['lily-dict.csv'];
                        const rawEntry = s['Entry'] || '';
                        const rawSyll = s['Syllabary'] || '';
                        const rawTone = s['Entry_Tone'] || '';
                        translit = rawEntry.includes(',') ? rawEntry.split(',')[0].trim() : rawEntry;
                        syllabary = rawSyll.includes(',') ? rawSyll.split(',')[0].trim() : rawSyll;
                        Entry_Tone = rawTone.includes(',') ? rawTone.split(',')[0].trim() : rawTone;
                        definition = s['Definition'] || '';
                    } else if (sources['kirk-book-data.csv']) {
                        const s = Array.isArray(sources['kirk-book-data.csv']) ? sources['kirk-book-data.csv'][0] : sources['kirk-book-data.csv'];
                        translit = s['Cherokee'] || '';
                        definition = s['English'] || '';
                        Entry_Tone = s['Tone'] || '';
                    } else if (sources['learning-to-use-the-cherokee-verb.csv']) {
                        const s = Array.isArray(sources['learning-to-use-the-cherokee-verb.csv']) ? sources['learning-to-use-the-cherokee-verb.csv'][0] : sources['learning-to-use-the-cherokee-verb.csv'];
                        translit = s['Cherokee'] || '';
                        syllabary = s['Syllabary'] || '';
                        definition = s['English'] || '';
                    } else if (sources['hierarchical-dict.json']) {
                        const s = Array.isArray(sources['hierarchical-dict.json']) ? sources['hierarchical-dict.json'][0] : sources['hierarchical-dict.json'];
                        translit = s['practical'] || '';
                        definition = s['definition'] || '';
                    }

                    // Prioritize PoS from lily-dict.csv (curated and consolidated)
                    const lilyEntry = Array.isArray(sources['lily-dict.csv']) ? sources['lily-dict.csv'][0] : sources['lily-dict.csv'];
                    const cnEntry = Array.isArray(sources['cn-app-dictionary.csv']) ? sources['cn-app-dictionary.csv'][0] : sources['cn-app-dictionary.csv'];

                    if (lilyEntry && lilyEntry.PoS) {
                        PoS = String(lilyEntry.PoS).trim().toLowerCase();
                    } else if (cnEntry && (cnEntry['Part of speech'] || cnEntry['Part of speech ch'])) {
                        const rawPos = String(cnEntry['Part of speech'] || cnEntry['Part of speech ch']).trim().toLowerCase();
                        if (rawPos === 'verb (v.t.)' || rawPos === 'v.t.' || rawPos === 'transitive verb') {
                            PoS = 'verb (transitive)';
                        } else if (rawPos === 'verb (v.i.)' || rawPos === 'v.i.' || rawPos === 'intransitive verb') {
                            PoS = 'verb (intransitive)';
                        } else if (rawPos === 'verb (v.t.&v.i.)') {
                            PoS = 'verb (transitive), verb (intransitive)';
                        } else {
                            PoS = rawPos;
                        }
                    } else if (d.PoS) {
                        PoS = String(d.PoS).trim().toLowerCase();
                    }

                    if (PoS) {
                        const parts = PoS.split(',').map((p: string) => p.trim().toLowerCase()).filter((p: string) => p && p !== 'other');
                        PoS = parts.join(', ');
                    }

                    if (isAffixEntry(PoS, translit, syllabary)) {
                        return null;
                    }

                    const surfaceSpelling = d.surface_spelling || sources['hierarchical-dict.json']?.surface_spelling || sources['hierarchical-dict.json']?.practical || '';
                    if (!translit && surfaceSpelling) translit = surfaceSpelling;
                    if (!definition && sources['hierarchical-dict.json']?.definition) definition = sources['hierarchical-dict.json'].definition;

                    const Source_Long = sourceKeys.map(k => metadata.source_names?.[k] || k).join(', ');
                    const slug = d.slug || d.root_slug || sources['hierarchical-dict.json']?.slug || sources['hierarchical-dict.json']?.root_slug;
                    const root_slug = d.root_slug || d.slug || sources['hierarchical-dict.json']?.root_slug || sources['hierarchical-dict.json']?.slug;

                    const alternateSpellings = extractAlternateSpellings(sources, translit, syllabary);

                    // Hide cross-entry shims (hierarchical-dict shims pointing to a different CED entry_no)
                    const hdRaw = sources['hierarchical-dict.json'];
                    const rawShimForms: string[] = Array.isArray(d.shim_forms)
                        ? d.shim_forms
                        : (Array.isArray(hdRaw?.shim_forms) ? hdRaw.shim_forms : []);
                    const metaEntryNo = hdRaw?.['meta.entry_no'] ?? hdRaw?.entry_no;
                    const shimEntryNo = hdRaw?.['shim.meta.entry_no'];
                    const isCrossEntryShim = rawShimForms.length > 0
                        && metaEntryNo !== undefined && metaEntryNo !== null && String(metaEntryNo).trim() !== ''
                        && shimEntryNo !== undefined && shimEntryNo !== null && String(shimEntryNo).trim() !== ''
                        && String(metaEntryNo).trim() !== String(shimEntryNo).trim();

                    let cleanedSources = d.sources;
                    if (isCrossEntryShim) {
                        if (d.merged_id) crossEntryShimWordIds.add(d.merged_id);
                        if (hdRaw && typeof hdRaw === 'object') {
                            const cleanedHd: Record<string, any> = {};
                            Object.keys(hdRaw).forEach(k => {
                                if (k === 'shim_forms' || k.startsWith('shim.')) return;
                                cleanedHd[k] = hdRaw[k];
                            });
                            cleanedHd.surface_forms = omitSlotKeys(hdRaw.surface_forms, rawShimForms);
                            cleanedHd.surface_segments = omitSlotKeys(hdRaw.surface_segments, rawShimForms);
                            cleanedHd.segmented_raw = omitSlotKeys(hdRaw.segmented_raw, rawShimForms);
                            cleanedHd.segmented_aspiration = omitSlotKeys(hdRaw.segmented_aspiration, rawShimForms);
                            cleanedHd.segmented_reverse_aspiration = omitSlotKeys(hdRaw.segmented_reverse_aspiration, rawShimForms);
                            cleanedHd.segmented_surface = omitSlotKeys(hdRaw.segmented_surface, rawShimForms);
                            cleanedSources = { ...sources, 'hierarchical-dict.json': cleanedHd };
                        }
                    }

                    return {
                        ...d,
                        sources: cleanedSources,
                        id: d.merged_id,
                        slug: slug || undefined,
                        root_slug: root_slug || undefined,
                        syllabary,
                        translit,
                        definition,
                        source: sourceStr,
                        audio: audioByBaseForm[d.merged_id] || '',
                        surface_spelling: surfaceSpelling || undefined,
                        surface_forms: isCrossEntryShim ? omitSlotKeys(d.surface_forms, rawShimForms) : d.surface_forms,
                        surface_segments: isCrossEntryShim ? omitSlotKeys(d.surface_segments, rawShimForms) : d.surface_segments,
                        segmented_raw: isCrossEntryShim ? omitSlotKeys(d.segmented_raw, rawShimForms) : d.segmented_raw,
                        segmented_aspiration: isCrossEntryShim ? omitSlotKeys(d.segmented_aspiration, rawShimForms) : d.segmented_aspiration,
                        segmented_reverse_aspiration: isCrossEntryShim ? omitSlotKeys(d.segmented_reverse_aspiration, rawShimForms) : d.segmented_reverse_aspiration,
                        segmented_surface: isCrossEntryShim ? omitSlotKeys(d.segmented_surface, rawShimForms) : d.segmented_surface,
                        shim_forms: isCrossEntryShim ? undefined : d.shim_forms,
                        tone1: tone1 || undefined,
                        tone2: tone2 || undefined,
                        alternate_spellings: alternateSpellings.length > 0 ? alternateSpellings : undefined,
                        // Legacy
                        Index: d.merged_id,
                        Entry: translit,
                        Syllabary: syllabary,
                        Definition: definition,
                        Source: sourceStr,
                        Entry_Tone,
                        PoS: PoS || '',
                        Source_Long: Source_Long || sourceStr
                    };
                }).filter(Boolean);

                const normalizedSentences = sentences.map((d: any) => {
                    let source = d.source;
                    if (source === 'Cherokee Dictionary 1975 Durbin Feeling') {
                        source = 'ced';
                    } else if (source === 'Cherokee New Testament' || source === 'CNT') {
                        source = 'cnt';
                    } else if (!source || (typeof source === 'string' && source.trim() === '')) {
                        const file = d['source file'] || (Array.isArray(d.sources) && d.sources[0]) || '';
                        if (file === 'cn-app-dictionary.csv') {
                            source = 'ced';
                        } else if (file === 'learning-to-use-the-cherokee-verb.csv') {
                            source = 'ltu';
                        } else if (file === 'cherokee-new-testament.csv') {
                            source = 'cnt';
                        } else if (file === 'lily-dict.csv') {
                            source = 'rrd';
                        } else if (file && typeof file === 'string') {
                            source = file.replace(/\.csv$/i, '');
                        } else {
                            source = 'official';
                        }
                    }

                    if (!source || typeof source !== 'string' || source.trim() === '') {
                        source = 'official';
                    }

                    return {
                        id: d.sentence_id || d.id || '',
                        syllabary: d.syllabary || '',
                        translit: d.phonetic || d.translit || '',
                        english: d.english || '',
                        source: source,
                        audio: audioBySentence[d.sentence_id] || d.audio || '',
                        // Reader fields
                        story: d.story || undefined,
                        chapter: d.chapter || undefined,
                        line: d.line ? parseInt(d.line, 10) : undefined,
                        story_order: d.story_order !== undefined ? parseInt(d.story_order, 10) : undefined,
                        author: d.author || undefined,
                        speaker: d.speaker || undefined,
                        tone: d.tone || undefined,
                    };
                });

                const sentLookup = new Map<string, any>();
                sentences.forEach((s: any) => {
                    if (s.sentence_id) sentLookup.set(s.sentence_id, s);
                });

                const mergedGlossesMap = new Map<string, any>();
                glosses.forEach((d: any) => {
                    const baseId = d.base_form_id || d.base_id || d.entry_id || d.merged_id;
                    const wordIdx = d.word_index !== undefined ? String(d.word_index) : undefined;
                    const key = `${d.sentence_id}_${baseId}_${wordIdx !== undefined ? wordIdx : ''}`;
                    if (!mergedGlossesMap.has(key)) {
                        let wordIndex = wordIdx;
                        if (wordIndex === undefined) {
                            const matchSent = sentLookup.get(d.sentence_id);
                            if (matchSent) {
                                const txt = matchSent.phonetic || matchSent.syllabary || '';
                                const parts = txt.split(' ');
                                const idx = parts.findIndex((p: string) => p.includes('*'));
                                if (idx !== -1) {
                                    wordIndex = idx.toString();
                                }
                            }
                        }

                        let source = d.source;
                        if (source === 'Cherokee Dictionary 1975 Durbin Feeling') {
                            source = 'ced';
                        } else if (source === 'Cherokee New Testament' || source === 'CNT') {
                            source = 'cnt';
                        } else if (!source || (typeof source === 'string' && source.trim() === '')) {
                            const file = d['source file'] || (Array.isArray(d.sources) && d.sources[0]) || '';
                            if (file === 'cn-app-dictionary.csv') {
                                source = 'ced';
                            } else if (file === 'learning-to-use-the-cherokee-verb.csv') {
                                source = 'ltu';
                            } else if (file === 'cherokee-new-testament.csv') {
                                source = 'cnt';
                            } else if (file === 'lily-dict.csv') {
                                source = 'rrd';
                            } else if (file && typeof file === 'string') {
                                source = file.replace(/\.csv$/i, '');
                            } else {
                                source = 'ced';
                            }
                        }

                        if (!source || typeof source !== 'string' || source.trim() === '') {
                            source = 'ced';
                        }

                        mergedGlossesMap.set(key, {
                            sentence_id: d.sentence_id,
                            word_index: wordIndex,
                            entry_id: baseId,
                            base_id: baseId,
                            source: source,
                            gloss_syllabary: d.gloss_syllabary,
                            gloss_phonetic: d.gloss_phonetic,
                            gloss_english: d.gloss_english
                        });
                    }
                });
                const normalizedGlosses = Array.from(mergedGlossesMap.values());

                const normalizedWordForms = conjugations.map((c: any) => {
                    const isRawShim = c['hierarchical-dict.json_is_shim'] === 'true' || c.is_shim === true || c.is_shim === 'true';
                    const isCrossEntryShimForm = isRawShim && crossEntryShimWordIds.has(c.merged_id);
                    const hasNonHdSource = Boolean(
                        c['cn-app-dictionary.csv_Practical'] ||
                        c['cn-app-dictionary.csv_Syllabary'] ||
                        c['lily-dict.csv_Cherokee'] ||
                        c['lily-dict.csv_Syllabary'] ||
                        c['kirk-book-data.csv_Cherokee'] ||
                        c['learning-to-use-the-cherokee-verb.csv_Cherokee']
                    );
                    if (isCrossEntryShimForm && !hasNonHdSource) {
                        return null;
                    }

                    const surfaceSpelling = isCrossEntryShimForm
                        ? undefined
                        : (c['hierarchical-dict.json_surface_spelling'] || c['hierarchical-dict.json_practical'] || c.surface_spelling || undefined);

                    // Pick a single winning source per conjugation (ced -> lily -> kirk -> ltu -> hd)
                    // so translit, syllabary, tone, notes, and source stay aligned to the same source.
                    let source = '';
                    let translit = '';
                    let syllabary = '';
                    let tone = '';
                    let tone1: string | undefined = c.tone1 || undefined;
                    let tone2: string | undefined = c.tone2 || undefined;
                    let notes = '';

                    if (c['cn-app-dictionary.csv_Practical'] || c['cn-app-dictionary.csv_Syllabary']) {
                        source = 'ced';
                        translit = c['cn-app-dictionary.csv_Practical'] || surfaceSpelling || '';
                        syllabary = c['cn-app-dictionary.csv_Syllabary'] || '';
                        tone1 = c['cn-app-dictionary.csv_Tone and length 1'] || tone1;
                        tone2 = c['cn-app-dictionary.csv_Tone and length 2'] || tone2;
                        tone = c['cn-app-dictionary.csv_Tone and length 1'] || '';
                        notes = c['cn-app-dictionary.csv_Translations'] || '';
                    } else if (c['lily-dict.csv_Cherokee'] || c['lily-dict.csv_Syllabary'] || c['lily-dict.csv_Source']) {
                        source = c['lily-dict.csv_Source'] || 'lily';
                        translit = c['lily-dict.csv_Cherokee'] || '';
                        syllabary = c['lily-dict.csv_Syllabary'] || '';
                        tone = c['lily-dict.csv_Tone'] || '';
                        notes = c['lily-dict.csv_English'] || '';
                    } else if (c['kirk-book-data.csv_Cherokee']) {
                        source = 'kirk';
                        translit = c['kirk-book-data.csv_Cherokee'] || '';
                        syllabary = '';
                        tone = c['kirk-book-data.csv_Tone'] || '';
                        notes = c['kirk-book-data.csv_English'] || '';
                    } else if (c['learning-to-use-the-cherokee-verb.csv_Cherokee'] || c['learning-to-use-the-cherokee-verb.csv_Syllabary']) {
                        source = 'ltu';
                        translit = c['learning-to-use-the-cherokee-verb.csv_Cherokee'] || '';
                        syllabary = c['learning-to-use-the-cherokee-verb.csv_Syllabary'] || '';
                        tone = '';
                        notes = c['learning-to-use-the-cherokee-verb.csv_English'] || '';
                    } else if (!isCrossEntryShimForm && (surfaceSpelling || c['hierarchical-dict.json_Cherokee'])) {
                        source = 'ced';
                        translit = surfaceSpelling || (c['hierarchical-dict.json_Cherokee'] ? c['hierarchical-dict.json_Cherokee'].replace(/[-–—>]/g, '') : '');
                        syllabary = '';
                        tone = '';
                        notes = '';
                    }

                    let surfaceSegments = isCrossEntryShimForm
                        ? undefined
                        : (c['hierarchical-dict.json_surface_segments'] || c.surface_segments || undefined);
                    if (typeof surfaceSegments === 'string' && surfaceSegments.trim()) {
                        try {
                            surfaceSegments = JSON.parse(surfaceSegments);
                        } catch {
                            surfaceSegments = undefined;
                        }
                    }

                    return {
                        word_index: c.merged_id,
                        form_name: c.normalized_key,
                        syllabary: syllabary,
                        translit: translit,
                        surface_spelling: surfaceSpelling,
                        tone: tone,
                        tone2: tone2,
                        tone1: tone1,
                        notes: notes,
                        ced_notes: (c['cn-app-dictionary.csv_Translations'] || '').trim() || undefined,
                        source: source,
                        audio: audioByConjugation[`${c.merged_id}_${c.normalized_key}`] || '',
                        root_slug: c.root_slug || c.slug || undefined,
                        slug: c.slug || c.root_slug || undefined,
                        segmented_form: isCrossEntryShimForm ? undefined : (c['hierarchical-dict.json_Cherokee'] || c.segmented_form || undefined),
                        segmented_name: isCrossEntryShimForm ? undefined : (c['hierarchical-dict.json_Segmented Form'] || c.segmented_name || undefined),
                        surface_segments: surfaceSegments,
                        segmented_raw: isCrossEntryShimForm ? undefined : (c['hierarchical-dict.json_segmented_raw'] || c.segmented_raw || undefined),
                        segmented_aspiration: isCrossEntryShimForm ? undefined : (c['hierarchical-dict.json_segmented_aspiration'] || c.segmented_aspiration || undefined),
                        segmented_reverse_aspiration: isCrossEntryShimForm ? undefined : (c['hierarchical-dict.json_segmented_reverse_aspiration'] || c.segmented_reverse_aspiration || undefined),
                        segmented_surface: isCrossEntryShimForm ? undefined : (c['hierarchical-dict.json_segmented_surface'] || c.segmented_surface || undefined),
                        is_shim: isCrossEntryShimForm ? false : isRawShim,
                        shim_class: isCrossEntryShimForm ? undefined : (c['hierarchical-dict.json_shim_class'] || c.shim_class || undefined)
                    };
                }).filter(Boolean);

                // Synthesize Combined CED Verb Part B (_b) entries & forms
                const partBEntries: any[] = [];
                const partBWordForms: any[] = [];
                const formsByWord = new Map<string, any[]>();
                normalizedWordForms.forEach((wf: any) => {
                    if (!wf.word_index) return;
                    if (!formsByWord.has(wf.word_index)) formsByWord.set(wf.word_index, []);
                    formsByWord.get(wf.word_index)!.push(wf);
                });

                normalizedDictionary.forEach((d: any) => {
                    const shimFormsList: string[] = Array.isArray(d.shim_forms) ? d.shim_forms : (Array.isArray(d.sources?.['hierarchical-dict.json']?.shim_forms) ? d.sources['hierarchical-dict.json'].shim_forms : []);
                    if (shimFormsList.length === 0) return;

                    const parentId = d.id || d.Index || d.merged_id;
                    if (!parentId) return;

                    const partBId = `${parentId}_b`;
                    d.combined_part_b_id = partBId;

                    const wForms = formsByWord.get(parentId) || [];
                    const is3sInfinitive = (fn: string) => (fn.startsWith('3s|') && fn.includes('infinitive')) || fn === 'infinitive';
                    const is2sImperative = (fn: string) => (fn.startsWith('2s|') && fn.includes('imperative')) || fn === 'imperative';
                    const shimWForms = wForms.filter((wf: any) => {
                        if (wf.is_shim) return true;
                        const fn = (wf.form_name || '').toLowerCase();
                        if ((is3sInfinitive(fn) && shimFormsList.includes('infinitive')) || (is2sImperative(fn) && shimFormsList.includes('imperative'))) {
                            return true;
                        }
                        return false;
                    });

                    const infForm =
                        shimWForms.find((wf: any) => wf.is_shim && is3sInfinitive((wf.form_name || '').toLowerCase())) ||
                        shimWForms.find((wf: any) => is3sInfinitive((wf.form_name || '').toLowerCase())) ||
                        shimWForms.find((wf: any) => wf.is_shim && (wf.form_name || '').toLowerCase().includes('infinitive'));
                    const hd = d.sources?.['hierarchical-dict.json'] || {};

                    const infTranslit = infForm?.translit || infForm?.surface_spelling || d.surface_forms?.infinitive || hd.surface_forms?.infinitive || '';
                    const rawInfSyllabary = infForm?.syllabary || '';
                    const isAutoSyl = !rawInfSyllabary && Boolean(infTranslit);
                    const finalSyllabary = rawInfSyllabary || (infTranslit ? transliterateToSyllabary(infTranslit, 'classic') : '');

                    const infTranslation = (infForm?.ced_notes || '').trim();
                    const hasInfDef = Boolean(infTranslation);
                    const finalDef = hasInfDef ? infTranslation : (d.Definition || d.definition || '');
                    const defSourceType: 'infinitive' | 'parent' = hasInfDef ? 'infinitive' : 'parent';

                    const infTone = infForm?.tone || infForm?.tone1 || infForm?.tone2 || '';
                    const infAudio = infForm?.audio || '';

                    // Filter surface_forms, surface_segments, segmented_* to only shim slots
                    const pickShimKeys = (obj: any) => {
                        if (!obj || typeof obj !== 'object') return undefined;
                        const res: Record<string, any> = {};
                        shimFormsList.forEach(slot => {
                            if (obj[slot] !== undefined) res[slot] = obj[slot];
                        });
                        return Object.keys(res).length > 0 ? res : undefined;
                    };

                    const partBEntry = {
                        ...d,
                        id: partBId,
                        Index: partBId,
                        merged_id: partBId,
                        is_combined_part_b: true,
                        combined_parent_id: parentId,
                        combined_part_b_id: undefined,
                        base_form_slot: 'infinitive',
                        translit: infTranslit,
                        Entry: infTranslit,
                        surface_spelling: infTranslit,
                        syllabary: finalSyllabary,
                        Syllabary: finalSyllabary,
                        is_auto_syllabary: isAutoSyl,
                        definition: finalDef,
                        Definition: finalDef,
                        definition_source_type: defSourceType,
                        Entry_Tone: infTone,
                        tone1: infForm?.tone1 || undefined,
                        tone2: infForm?.tone2 || undefined,
                        audio: infAudio,
                        Entry_Audio: infAudio,
                        surface_forms: pickShimKeys(d.surface_forms || hd.surface_forms),
                        surface_segments: pickShimKeys(d.surface_segments || hd.surface_segments),
                        segmented_raw: pickShimKeys(d.segmented_raw || hd.segmented_raw),
                        segmented_aspiration: pickShimKeys(d.segmented_aspiration || hd.segmented_aspiration),
                        segmented_reverse_aspiration: pickShimKeys(d.segmented_reverse_aspiration || hd.segmented_reverse_aspiration),
                        segmented_surface: pickShimKeys(d.segmented_surface || hd.segmented_surface),
                        shim_forms: shimFormsList,
                        shim_class: hd['shim.morphology.class_name'] || d.shim_class || undefined
                    };

                    partBEntries.push(partBEntry);

                    shimWForms.forEach((wf: any) => {
                        const wfRawSyl = wf.syllabary || '';
                        const wfTranslit = wf.translit || wf.surface_spelling || '';
                        const wfIsAutoSyl = !wfRawSyl && Boolean(wfTranslit);
                        const wfFinalSyl = wfRawSyl || (wfTranslit ? transliterateToSyllabary(wfTranslit, 'classic') : '');
                        wf.is_auto_syllabary = wfIsAutoSyl;
                        if (!wf.syllabary && wfFinalSyl) {
                            wf.syllabary = wfFinalSyl;
                        }
                        partBWordForms.push({
                            ...wf,
                            word_index: partBId,
                            syllabary: wfFinalSyl,
                            is_auto_syllabary: wfIsAutoSyl,
                            is_shim: false
                        });
                    });
                });

                normalizedDictionary.push(...partBEntries);
                normalizedWordForms.push(...partBWordForms);

                const officialPackage: Package = {
                    id: 'official-cherokee-data',
                    name: metadata.name,
                    type: 'official',
                    status: 'active',
                    color: (metadata.color && metadata.color.startsWith('#')) ? metadata.color : '#64748b',
                    metadata: metadata
                };

                // Load persisted packages from IndexedDB
                let loadedImportedPkgs: Package[] = [];
                const loadedImportedData: Record<string, ImportedPackageData> = {};

                try {
                    const persisted = await getAllPackagesFromDB();
                    persisted.forEach(({ pkg, data }) => {
                        if (pkg && pkg.id) {
                            loadedImportedPkgs.push(pkg);
                            loadedImportedData[pkg.id] = data;
                        }
                    });
                } catch (e) {
                    console.error("Failed to load packages from IndexedDB", e);
                }

                // Check user-uninstalled default packages
                let uninstalledPackages: string[] = [];
                try {
                    const raw = localStorage.getItem('cherokee_app_uninstalled_packages');
                    if (raw) uninstalledPackages = JSON.parse(raw);
                } catch (e) {}

                // Auto-install packages marked with autoInstall in catalog
                try {
                    const fetchedCatalog = await fetchJsonSafe<any[]>(`${import.meta.env.BASE_URL}packages/catalog.json`, DEFAULT_CATALOG);
                    const catalog = (Array.isArray(fetchedCatalog) && fetchedCatalog.length > 0) ? fetchedCatalog : DEFAULT_CATALOG;
                    for (const item of catalog) {
                        if (item.autoInstall && !loadedImportedPkgs.some(p => p.id === item.id) && !uninstalledPackages.includes(item.id)) {
                            const pkgRes = await fetch(`${import.meta.env.BASE_URL}packages/${item.packageFile}`);
                            if (pkgRes.ok) {
                                const blob = await pkgRes.blob();
                                const parsed = await parsePackageZip(blob, item.color);
                                loadedImportedPkgs.push(parsed.pkg);
                                loadedImportedData[parsed.pkg.id] = parsed.data;
                                await savePackageToDB(parsed.pkg, parsed.data);
                            }
                        }
                    }
                } catch (e) {
                    console.error('Failed to auto-install packages from catalog', e);
                }

                const userPkg: Package = {
                    id: 'user',
                    name: 'My Library',
                    type: 'user',
                    status: 'active',
                    color: '#f59e0b', // Amber-500
                    metadata: {
                        id: 'user',
                        name: 'My Library',
                        author: 'Me',
                        date_created: Date.now(),
                        description: 'Your custom data.',
                        app_version: '1.0',
                        stats: { words: 0, sentences: 0, audio_files: 0, glosses: 0, lists: 0 }
                    }
                };

                setImportedData({
                    [officialPackage.id]: {
                        dictionary: normalizedDictionary,
                        sentences: normalizedSentences,
                        glosses: normalizedGlosses,
                        word_forms: normalizedWordForms,
                        lists: officialLists
                    },
                    ...loadedImportedData
                });

                setPackages([officialPackage, userPkg, ...loadedImportedPkgs]);

            } catch (err) {
                console.error("Failed to load official data", err);
            }
        };

        loadOfficialData();
    }, []);

    const installPackage = (pkg: Package, data: ImportedPackageData) => {
        setPackages(prev => {
            const filtered = prev.filter(p => p.id !== pkg.id);
            return [...filtered, pkg];
        });
        setImportedData(prev => ({ ...prev, [pkg.id]: data }));
        savePackageToDB(pkg, data);

        // Remove from uninstalled packages list if previously uninstalled
        try {
            const raw = localStorage.getItem('cherokee_app_uninstalled_packages');
            if (raw) {
                const uninstalled: string[] = JSON.parse(raw);
                const updated = uninstalled.filter(id => id !== pkg.id);
                localStorage.setItem('cherokee_app_uninstalled_packages', JSON.stringify(updated));
            }
        } catch (e) {}

        if (auth.currentUser) {
            DictionaryDB.setInstalledPackage(auth.currentUser.uid, pkg.id, true).catch(() => {});
        }
    };

    const removePackage = (id: string) => {
        setPackages(prev => prev.filter(p => p.id !== id));
        setImportedData(prev => {
            const next = { ...prev };
            delete next[id];
            return next;
        });
        deletePackageFromDB(id);
        deleteWidgetsByPackageId(id);

        // Mark as uninstalled so default packages don't auto-install on reload
        try {
            const raw = localStorage.getItem('cherokee_app_uninstalled_packages');
            const uninstalled: string[] = raw ? JSON.parse(raw) : [];
            if (!uninstalled.includes(id)) {
                uninstalled.push(id);
                localStorage.setItem('cherokee_app_uninstalled_packages', JSON.stringify(uninstalled));
            }
        } catch (e) {}

        if (auth.currentUser) {
            DictionaryDB.setInstalledPackage(auth.currentUser.uid, id, false).catch(() => {});
        }
    };

    const togglePackage = (id: string) => {
        setPackages(prev => {
            const next = prev.map(p => p.id === id ? { ...p, status: p.status === 'active' ? 'inactive' : 'active' } as Package : p);
            const updatedPkg = next.find(p => p.id === id);
            if (updatedPkg && updatedPkg.type === 'imported' && importedData[id]) {
                savePackageToDB(updatedPkg, importedData[id]);
            }
            return next;
        });
    };

    const updatePackageColor = (id: string, color: string) => {
        setPackages(prev => {
            const next = prev.map(p => p.id === id ? { ...p, color } : p);
            const updatedPkg = next.find(p => p.id === id);
            if (updatedPkg && updatedPkg.type === 'imported' && importedData[id]) {
                savePackageToDB(updatedPkg, importedData[id]);
            }
            return next;
        });
    };

    const getPackageColor = (sourceId: string) => {
        if (!sourceId) return undefined;
        const norm = sourceId.trim().toLowerCase();

        // 1. Check if source matches package ID directly
        const pkg = packages.find(p => p.id.toLowerCase() === norm);
        if (pkg) return pkg.color;

        // 2. Check if sourceId matches package metadata short_name or source_names
        // Prioritize imported and user packages so specific package colors take precedence over official package
        const sortedPackages = [...packages].sort((a, b) => {
            if (a.type === 'imported' && b.type !== 'imported') return -1;
            if (a.type !== 'imported' && b.type === 'imported') return 1;
            return 0;
        });

        for (const p of sortedPackages) {
            if (p.metadata?.short_name && p.metadata.short_name.toLowerCase() === norm) {
                return p.color;
            }
            if (p.metadata?.source_names) {
                for (const k of Object.keys(p.metadata.source_names)) {
                    if (k.toLowerCase() === norm) {
                        return p.color;
                    }
                }
            }
        }

        if (norm === 'official-cherokee-data' || norm === 'ced' || norm === 'other_official') return '#64748b';
        if (norm === 'user') return '#f59e0b';

        return undefined;
    };

    const wordFormsByWordIndex = useMemo(() => {
        const map = new Map<string, any[]>();
        packages.forEach(p => {
            if (p.status === 'active' && importedData[p.id]?.word_forms) {
                importedData[p.id].word_forms!.forEach(f => {
                    const idx = f.word_index;
                    if (!idx) return;
                    let list = map.get(idx);
                    if (!list) {
                        list = [];
                        map.set(idx, list);
                    }
                    list.push({ ...f, color: p.color, pkgName: p.name });
                });
            }
        });
        return map;
    }, [packages, importedData]);

    return (
        <PackageManagerContext.Provider value={{
            packages,
            importedData,
            wordFormsByWordIndex,
            installPackage,
            removePackage,
            togglePackage,
            updatePackageColor,
            getPackageColor
        }}>
            {children}
        </PackageManagerContext.Provider>
    );
};
