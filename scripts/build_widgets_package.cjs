const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');

async function buildWidgetsPackage() {
    const widgetsDir = path.join(__dirname, '../public/data/widgets');
    const outPath = path.join(__dirname, '../public/packages/widgets.zip');

    const syllabaryHtml = fs.readFileSync(path.join(widgetsDir, 'Syllabary Learner.html'), 'utf-8');
    const pronounGameHtml = fs.readFileSync(path.join(widgetsDir, 'pronoun_game.html'), 'utf-8');

    const widgetsPayload = [
        {
            name: 'Syllabary Learner',
            icon: 'Ꮝ',
            content: syllabaryHtml
        },
        {
            name: 'Pronoun Game',
            icon: '🕹️',
            content: pronounGameHtml
        },
        {
            name: 'Grammar Guide',
            icon: '📖',
            content: '',
            path: 'https://www.cherokeedictionary.net/grammar'
        }
    ];

    const metadata = {
        id: 'widgets',
        name: 'Widgets',
        short_name: 'WDGT',
        author: 'higoliya',
        date_created: Date.now(),
        description: 'Interactive widgets and reference pages (Syllabary Learner, Pronoun Game, and Grammar Guide).',
        app_version: '1.0',
        stats: {
            words: 0,
            sentences: 0,
            audio_files: 0,
            glosses: 0,
            lists: 0,
            notebooks: 0,
            notes: 0,
            word_forms: 0,
            widgets: widgetsPayload.length
        },
        widgets: widgetsPayload.map(w => ({
            name: w.name,
            icon: w.icon,
            ...(w.path ? { path: w.path } : {})
        })),
        source_names: {},
        source_meta: {},
        color: '#8b5cf6',
        locked: 'no',
        editable: 'No'
    };

    const zip = new JSZip();
    zip.file('metadata.json', JSON.stringify(metadata, null, 2));
    zip.file('widgets.json', JSON.stringify(widgetsPayload, null, 2));
    zip.file('README.txt', `${metadata.name}\n${metadata.description}\nAuthor: ${metadata.author}\n`);

    const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 9 }
    });

    fs.writeFileSync(outPath, buffer);
    console.log(`Built ${outPath} (${(buffer.length / 1024).toFixed(1)} KB) with ${widgetsPayload.length} widgets.`);
}

buildWidgetsPackage().catch(err => {
    console.error('Failed to build widgets package:', err);
    process.exit(1);
});
