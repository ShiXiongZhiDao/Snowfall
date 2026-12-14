'use strict';

// Rules for the public Snowfall product repository. Tooling files intentionally
// spell patterns with escaped pieces so that scanning this file does not match
// the rules it defines.

const PRIVATE_PATH_RULES = [
  {
    id: 'private-repo-directory',
    description: 'private repository directory',
    pattern: /(?:^|\/)Snowfall[-_]Private(?:\/|$)/i,
  },
  {
    id: 'private-workspace-directory',
    description: 'local private workspace directory',
    pattern: /(?:^|\/)\.private(?:\/|$)/i,
  },
  {
    id: 'private-docs-directory',
    description: 'internal design or decision directory',
    pattern: /(?:^|\/)docs\/(?:adr|design|internal|upstream)(?:\/|$)/i,
  },
  {
    id: 'private-root-directory',
    description: 'directory reserved for the private repository',
    pattern: /^(?:adr|plans|prompts|research|upstream|testing|changelog)\//i,
  },
  {
    id: 'private-assistant-directory',
    description: 'local assistant configuration directory',
    pattern: /^(?:\.claude|\.qoder|\.trae)\//i,
  },
  {
    id: 'private-design-file',
    description: 'file reserved for internal design records',
    pattern: /(?:^|\/)(?:PROJECT[_]AUDIT|ARCHITECTURE|I18N[_]ARCHITECTURE|I18N[_]GUIDE|I18N[_]TRANSLATION[_]MATRIX|UPSTREAM[_]SYNC|UPSTREAM[_]PATCHES|UPSTREAM[_]CHANGELOG|WINDOWS[_]COMPATIBILITY|DEVELOPMENT[_]GUIDE|REPOSITORY[_]POLICY)\.md$/i,
  },
];

const SAFE_ENV_EXAMPLES = new Set(['.env.example', '.env.sample', '.env.template']);

const SECRET_PATH_RULES = [
  {
    id: 'dotenv-file',
    description: 'real environment file',
    test: (filePath) => {
      const base = filePath.split('/').pop();
      if (base === '.env') return true;
      if (!base.startsWith('.env.')) return false;
      return !SAFE_ENV_EXAMPLES.has(base);
    },
  },
  {
    id: 'private-key-file',
    description: 'private key or certificate container',
    test: (filePath) => /\.(?:pem|key|p12|pfx|jks|keystore|ppk)$/i.test(filePath),
  },
  {
    id: 'credential-file',
    description: 'credential file',
    test: (filePath) => /(?:^|\/)(?:id_(?:rsa|dsa|ecdsa|ed25519)|credentials\.json|secrets\.json)$/i.test(filePath),
  },
  {
    id: 'submodule-config',
    description: 'submodule configuration (no repository may depend on the private one)',
    test: (filePath) => filePath === '.gitmodules',
  },
];

const CONTENT_RULES = [
  {
    id: 'private-repo-name',
    kind: 'private',
    description: 'reference to the private repository',
    pattern: /Snowfall[-_]Private/gi,
  },
  {
    id: 'private-design-filename',
    kind: 'private',
    description: 'internal design or upstream record filename',
    pattern: /(?:PROJECT[_]AUDIT|ARCHITECTURE|I18N[_]ARCHITECTURE|I18N[_]GUIDE|I18N[_]TRANSLATION[_]MATRIX|UPSTREAM[_]SYNC|UPSTREAM[_]PATCHES|UPSTREAM[_]CHANGELOG|WINDOWS[_]COMPATIBILITY|DEVELOPMENT[_]GUIDE|REPOSITORY[_]POLICY)\.md/gi,
  },
  {
    id: 'private-design-marker',
    kind: 'private',
    description: 'internal documentation marker',
    // Two Chinese internal-document markers are encoded as escapes so this
    // file does not match itself.
    pattern: /\u79c1\u6709\u5f00\u53d1\u8d44\u6599|\u5185\u90e8\u6280\u672f\u8bbe\u8ba1/g,
  },
  {
    id: 'private-doc-watermark',
    kind: 'private',
    description: 'private-document watermark',
    pattern: /SNOWFALL[-_]INTERNAL[-_]ONLY/gi,
  },
  {
    id: 'private-key-block',
    kind: 'secret',
    description: 'private key block',
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g,
  },
  {
    id: 'github-token',
    kind: 'secret',
    description: 'GitHub token',
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
  },
  {
    id: 'npm-token',
    kind: 'secret',
    description: 'npm access token',
    pattern: /\bnpm_[A-Za-z0-9]{36}\b/g,
  },
  {
    id: 'aws-access-key',
    kind: 'secret',
    description: 'AWS access key',
    pattern: /\bAKIA[0-9A-Z]{16}\b/g,
  },
  {
    id: 'stripe-live-key',
    kind: 'secret',
    description: 'Stripe live key',
    pattern: /\b(?:sk|rk)_live_[0-9A-Za-z]{16,}\b/g,
  },
  {
    id: 'slack-token',
    kind: 'secret',
    description: 'Slack token',
    pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  },
  {
    id: 'google-api-key',
    kind: 'secret',
    description: 'Google API key',
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g,
  },
  {
    id: 'openai-key',
    kind: 'secret',
    description: 'OpenAI-style API key',
    pattern: /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/g,
  },
  {
    id: 'jwt',
    kind: 'secret',
    description: 'JSON Web Token',
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  },
  {
    id: 'generic-secret-assignment',
    kind: 'secret',
    description: 'hard-coded credential-looking value',
    pattern: /\b(?:api[_-]?key|secret(?:[_-]?key)?|access[_-]?token|auth[_-]?token|private[_-]?key|password|passwd|client[_-]?secret)\s*[:=]\s*['"`]([^'"`\s]{8,})['"`]/gi,
    ignore: (match) => /^(?:example|sample|placeholder|changeme|change-me|your[-_]|dummy|not[-_]a[-_]secret|test)/i.test(match[1])
      || /^\$\{/.test(match[1]),
  },
];

function normalizePath(value) {
  return String(value || '').replace(/\\/g, '/').replace(/^\.\//, '');
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

function scanPath(filePath) {
  const normalized = normalizePath(filePath);
  const findings = [];
  for (const rule of PRIVATE_PATH_RULES) {
    if (rule.pattern.test(normalized)) {
      findings.push({ kind: 'private-path', rule: rule.id, description: rule.description, path: normalized });
    }
  }
  for (const rule of SECRET_PATH_RULES) {
    if (rule.test(normalized)) {
      findings.push({ kind: 'secret-path', rule: rule.id, description: rule.description, path: normalized });
    }
  }
  return findings;
}

function scanText(text, filePath) {
  const findings = [];
  for (const rule of CONTENT_RULES) {
    const flags = rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`;
    const pattern = new RegExp(rule.pattern.source, flags);
    for (const match of text.matchAll(pattern)) {
      if (rule.ignore && rule.ignore(match)) continue;
      findings.push({
        kind: rule.kind === 'private' ? 'private-content' : 'secret-content',
        rule: rule.id,
        description: rule.description,
        path: filePath,
        line: lineNumberAt(text, match.index || 0),
      });
    }
  }
  return findings;
}

module.exports = {
  PRIVATE_PATH_RULES,
  SECRET_PATH_RULES,
  CONTENT_RULES,
  normalizePath,
  scanPath,
  scanText,
};
