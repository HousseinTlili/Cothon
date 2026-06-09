/**
 * Simple, browser-compatible YAML frontmatter parser and stringifier
 * to avoid packaging issues with Node.js modules like gray-matter.
 */

export function parseFrontmatter(rawContent: string): { data: Record<string, any>; content: string } {
    const trimmed = rawContent.trim();
    if (!trimmed.startsWith('---')) {
        return { data: {}, content: rawContent };
    }
    
    const nextTripleDash = trimmed.indexOf('---', 3);
    if (nextTripleDash === -1) {
        return { data: {}, content: rawContent };
    }
    
    const yamlBlock = trimmed.substring(3, nextTripleDash).trim();
    const content = trimmed.substring(nextTripleDash + 3).trim();
    
    const data: Record<string, any> = {};
    const lines = yamlBlock.split('\n');
    for (const line of lines) {
        const colonIdx = line.indexOf(':');
        if (colonIdx !== -1) {
            const key = line.substring(0, colonIdx).trim();
            let val = line.substring(colonIdx + 1).trim();
            
            // Remove surrounding quotes
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                val = val.substring(1, val.length - 1);
            }
            
            // Parse array if it looks like a list
            if (val.startsWith('[') && val.endsWith(']')) {
                try {
                    data[key] = JSON.parse(val.replace(/'/g, '"'));
                } catch {
                    data[key] = val.substring(1, val.length - 1).split(',').map(s => s.trim()).filter(Boolean);
                }
            } else if (val === 'true') {
                data[key] = true;
            } else if (val === 'false') {
                data[key] = false;
            } else if (!isNaN(Number(val)) && val !== '') {
                data[key] = Number(val);
            } else {
                data[key] = val;
            }
        }
    }
    
    return { data, content };
}

export function stringifyFrontmatter(content: string, data: Record<string, any>): string {
    if (Object.keys(data).length === 0) {
        return content;
    }
    
    let yaml = '---\n';
    for (const [key, val] of Object.entries(data)) {
        if (Array.isArray(val)) {
            yaml += `${key}: ${JSON.stringify(val)}\n`;
        } else if (val === null || val === undefined) {
            yaml += `${key}: ""\n`;
        } else {
            yaml += `${key}: ${val}\n`;
        }
    }
    yaml += '---\n';
    return yaml + content;
}
