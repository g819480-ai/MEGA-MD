
import fs from 'fs';
import path from 'path';

const SESSION_PREFIX = 'GlobalTechInfo/MEGA-MD_';

async function downloadText(url) {
    const response = await fetch(url, {
        headers: { 'User-Agent': 'MEGA-MD-Session-Importer' },
        signal: AbortSignal.timeout(20000)
    });

    if (!response.ok) {
        throw new Error(`Download failed: HTTP ${response.status}`);
    }

    return await response.text();
}

async function SaveCreds(sessionId) {
    if (!sessionId || typeof sessionId !== 'string') {
        throw new Error('SESSION_ID is missing or invalid');
    }

    const pasteId = sessionId.trim().replace(SESSION_PREFIX, '');

    if (!/^[a-zA-Z0-9_-]+$/.test(pasteId)) {
        throw new Error('Invalid MEGA-MD Session ID format');
    }

    const urls = [
        `https://pastebin.com/raw/${pasteId}`,
        `https://paste.rs/${pasteId}`
    ];

    let credentials = null;
    let lastError = null;

    for (const url of urls) {
        try {
            const content = await downloadText(url);
            const parsed = JSON.parse(content);

            if (
                !parsed ||
                typeof parsed !== 'object' ||
                !parsed.noiseKey ||
                !parsed.signedIdentityKey ||
                !parsed.signedPreKey
            ) {
                throw new Error('Downloaded file is not valid Baileys credentials');
            }

            if (parsed.registered !== true) {
                throw new Error('Downloaded credentials are not registered');
            }

            credentials = parsed;
            break;
        } catch (error) {
            lastError = error;
            console.log(`Session source failed: ${url} - ${error.message}`);
        }
    }

    if (!credentials) {
        throw new Error(
            `Could not retrieve valid registered credentials. ${lastError?.message || ''}`
        );
    }

    const sessionDir = path.join(process.cwd(), 'session');

    fs.mkdirSync(sessionDir, { recursive: true });

    const credsPath = path.join(sessionDir, 'creds.json');
    fs.writeFileSync(
        credsPath,
        JSON.stringify(credentials, null, 2),
        { encoding: 'utf8', mode: 0o600 }
    );

    console.log('✅ MEGA-MD credentials downloaded and saved successfully');

    return true;
}

export default SaveCreds;
