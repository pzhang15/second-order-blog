import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const REPO_SLUG = 'pzhang15/second-order-blog';
const LIVE_SITE_URL = `${(process.env.ASTRO_SITE || 'https://pzhang15.github.io').replace(/\/$/, '')}${(process.env.ASTRO_BASE ?? '/second-order-blog').replace(/\/$/, '')}`;

function parseFrontmatterFile(rawContent) {
  const match = rawContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: rawContent };
  const yamlBlock = match[1];
  const body = match[2] || '';
  const meta = {};
  for (const line of yamlBlock.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      try {
        val = val.startsWith('"') ? JSON.parse(val) : val.slice(1, -1);
      } catch {
        val = val.slice(1, -1);
      }
    } else if (val === 'true') {
      val = true;
    } else if (val === 'false') {
      val = false;
    } else if (/^\d+$/.test(val)) {
      val = Number(val);
    } else if (val.startsWith('[') && val.endsWith(']')) {
      try {
        val = JSON.parse(val.replace(/'/g, '"'));
      } catch {
        val = [];
      }
    }
    meta[key] = val;
  }
  return { meta, body };
}

export function scanLocalContent(rootDir = process.cwd()) {
  const items = [];
  const groups = [
    { kind: 'writing', baseDir: 'src/content/writing' },
    { kind: 'notes', baseDir: 'src/content/notes' },
  ];

  for (const { kind, baseDir } of groups) {
    for (const lang of ['zh', 'en']) {
      const dir = path.join(rootDir, baseDir, lang);
      if (!fs.existsSync(dir)) continue;
      for (const entry of fs.readdirSync(dir)) {
        if (!/\.(md|mdx)$/.test(entry)) continue;
        const relPath = path.posix.join(baseDir, lang, entry);
        const absPath = path.join(dir, entry);
        const raw = fs.readFileSync(absPath, 'utf8');
        const { meta, body } = parseFrontmatterFile(raw);
        const fileSlug = entry.replace(/\.(md|mdx)$/, '');
        items.push({
          id: `${kind}:${lang}:${fileSlug}`,
          kind,
          lang,
          path: relPath,
          slug: meta.slugKey || fileSlug,
          translationKey: meta.translationKey || fileSlug,
          title: meta.title || fileSlug,
          description: meta.description || meta.summary || '',
          pillar: meta.pillar || 'second-order',
          status: meta.status || 'evergreen',
          featured: Boolean(meta.featured),
          readingMinutes: Number(meta.readingMinutes || 6),
          publishedAt: String(meta.publishedAt || new Date().toISOString().slice(0, 10)).slice(0, 10),
          coverImage: meta.coverImage || '',
          tags: Array.isArray(meta.tags) ? meta.tags : [],
          body: body.replace(/^\s+/, ''),
        });
      }
    }
  }

  items.sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
  return items;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 15 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function assertSafeRepoPath(relPath) {
  const clean = path.posix.normalize(String(relPath || '').replace(/^\/+/, ''));
  if (
    clean.includes('..') ||
    (!clean.startsWith('src/content/writing/') &&
      !clean.startsWith('src/content/notes/') &&
      !clean.startsWith('public/images/') &&
      clean !== 'src/data/profile.json')
  ) {
    throw new Error(`Disallowed target path: ${relPath}`);
  }
  return clean;
}

async function runCmd(cmd, args, cwd) {
  const { stdout, stderr } = await execFileAsync(cmd, args, {
    cwd,
    maxBuffer: 10 * 1024 * 1024,
    env: { ...process.env, PAGER: 'cat' },
  });
  return { stdout: stdout.trim(), stderr: stderr.trim() };
}

export default function studioLocalIntegration() {
  return {
    name: 'second-order-studio-local-api',
    hooks: {
      'astro:server:setup': ({ server }) => {
        const rootDir = process.cwd();

        server.middlewares.use(async (req, res, next) => {
          const urlObj = new URL(req.url || '/', 'http://localhost');
          const pathname = urlObj.pathname.replace(/^\/second-order-blog/, '');
          if (!pathname.startsWith('/__studio/api/')) {
            return next();
          }

          try {
            if (req.method === 'GET' && pathname === '/__studio/api/status') {
              let branch = 'main';
              let ghReady = false;
              try {
                const b = await runCmd('git', ['rev-parse', '--abbrev-ref', 'HEAD'], rootDir);
                branch = b.stdout || 'main';
              } catch {}
              try {
                await runCmd('gh', ['auth', 'status'], rootDir);
                ghReady = true;
              } catch {}
              return sendJson(res, 200, {
                ok: true,
                mode: 'local',
                repo: REPO_SLUG,
                branch,
                ghReady,
                liveSiteUrl: LIVE_SITE_URL,
              });
            }

            if (req.method === 'GET' && pathname === '/__studio/api/library') {
              const items = scanLocalContent(rootDir);
              const imgDir = path.join(rootDir, 'public/images');
              const images = fs.existsSync(imgDir)
                ? fs
                    .readdirSync(imgDir)
                    .filter((f) => /\.(svg|png|jpg|jpeg|webp|gif)$/i.test(f))
                    .map((f) => `/images/${f}`)
                : [];
              const profilePath = path.join(rootDir, 'src/data/profile.json');
              const profile = fs.existsSync(profilePath)
                ? JSON.parse(fs.readFileSync(profilePath, 'utf8'))
                : null;
              return sendJson(res, 200, { ok: true, items, images, profile });
            }

            if (req.method === 'GET' && pathname === '/__studio/api/pipeline') {
              let runs = [];
              let activeJobs = [];
              let openPrs = [];

              try {
                const { stdout: runsRaw } = await runCmd(
                  'gh',
                  [
                    'run',
                    'list',
                    '-R',
                    REPO_SLUG,
                    '--limit',
                    '6',
                    '--json',
                    'databaseId,workflowName,displayTitle,headBranch,headSha,status,conclusion,event,createdAt,updatedAt,url',
                  ],
                  rootDir
                );
                runs = JSON.parse(runsRaw || '[]');
                if (runs.length > 0) {
                  const latestId = String(runs[0].databaseId);
                  const { stdout: jobsRaw } = await runCmd(
                    'gh',
                    ['run', 'view', latestId, '-R', REPO_SLUG, '--json', 'jobs'],
                    rootDir
                  );
                  const parsed = JSON.parse(jobsRaw || '{}');
                  activeJobs = parsed.jobs || [];
                }
              } catch {}

              try {
                const { stdout: prsRaw } = await runCmd(
                  'gh',
                  [
                    'pr',
                    'list',
                    '-R',
                    REPO_SLUG,
                    '--state',
                    'open',
                    '--limit',
                    '10',
                    '--json',
                    'number,title,headRefName,url,createdAt,mergeable,statusCheckRollup',
                  ],
                  rootDir
                );
                openPrs = JSON.parse(prsRaw || '[]');
              } catch {}

              return sendJson(res, 200, {
                ok: true,
                runs,
                activeJobs,
                openPrs,
                liveSiteUrl: LIVE_SITE_URL,
              });
            }

            if (req.method === 'POST' && pathname === '/__studio/api/validate') {
              const body = await readJsonBody(req);
              const files = Array.isArray(body.files) ? body.files : [];
              for (const f of files) {
                assertSafeRepoPath(f.path);
              }
              if (body.runBuildCheck) {
                const backups = new Map();
                try {
                  for (const f of files) {
                    const clean = assertSafeRepoPath(f.path);
                    const abs = path.join(rootDir, clean);
                    backups.set(abs, fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null);
                    fs.mkdirSync(path.dirname(abs), { recursive: true });
                    fs.writeFileSync(abs, f.content, 'utf8');
                  }
                  await runCmd('npm', ['run', 'build'], rootDir);
                } finally {
                  for (const [abs, prev] of backups.entries()) {
                    if (prev === null) {
                      if (fs.existsSync(abs)) fs.unlinkSync(abs);
                    } else {
                      fs.writeFileSync(abs, prev, 'utf8');
                    }
                  }
                }
              }
              return sendJson(res, 200, { ok: true, message: 'Astro 静态构建预检通过' });
            }

            if (req.method === 'POST' && pathname === '/__studio/api/publish') {
              const payload = await readJsonBody(req);
              const strategy = payload.strategy === 'pr' ? 'pr' : 'direct';
              const files = Array.isArray(payload.files) ? payload.files : [];
              const assets = Array.isArray(payload.assets) ? payload.assets : [];
              if (files.length === 0) {
                return sendJson(res, 400, { ok: false, error: '没有可提交的内容文件' });
              }

              const writtenPaths = [];
              const backups = new Map();

              const restoreBackups = () => {
                for (const [abs, prev] of backups.entries()) {
                  if (prev === null) {
                    if (fs.existsSync(abs)) fs.unlinkSync(abs);
                  } else {
                    fs.writeFileSync(abs, prev);
                  }
                }
              };

              try {
                await runCmd('git', ['fetch', 'origin', 'main'], rootDir).catch(() => {});

                if (strategy === 'pr') {
                  const rawBranch =
                    payload.branchName ||
                    `draft/post-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`;
                  const branchName = rawBranch.replace(/[^A-Za-z0-9/_-]/g, '-');

                  // Write temporarily & run build verification before creating PR branch
                  for (const asset of assets) {
                    const clean = assertSafeRepoPath(asset.path);
                    const abs = path.join(rootDir, clean);
                    backups.set(abs, fs.existsSync(abs) ? fs.readFileSync(abs) : null);
                    fs.mkdirSync(path.dirname(abs), { recursive: true });
                    fs.writeFileSync(abs, Buffer.from(asset.base64, 'base64'));
                    writtenPaths.push(clean);
                  }
                  for (const file of files) {
                    const clean = assertSafeRepoPath(file.path);
                    const abs = path.join(rootDir, clean);
                    backups.set(abs, fs.existsSync(abs) ? fs.readFileSync(abs) : null);
                    fs.mkdirSync(path.dirname(abs), { recursive: true });
                    fs.writeFileSync(abs, file.content, 'utf8');
                    writtenPaths.push(clean);
                  }

                  await runCmd('npm', ['run', 'build'], rootDir);

                  // Restore working tree before switching branch cleanly from origin/main
                  restoreBackups();
                  backups.clear();

                  await runCmd('git', ['checkout', '-B', branchName, 'origin/main'], rootDir);
                  for (const asset of assets) {
                    const clean = assertSafeRepoPath(asset.path);
                    const abs = path.join(rootDir, clean);
                    fs.mkdirSync(path.dirname(abs), { recursive: true });
                    fs.writeFileSync(abs, Buffer.from(asset.base64, 'base64'));
                  }
                  for (const file of files) {
                    const clean = assertSafeRepoPath(file.path);
                    const abs = path.join(rootDir, clean);
                    fs.mkdirSync(path.dirname(abs), { recursive: true });
                    fs.writeFileSync(abs, file.content, 'utf8');
                  }

                  await runCmd('git', ['add', '--', ...writtenPaths], rootDir);
                  const commitMsg = payload.commitMessage || `feat(content): draft ${writtenPaths[0]}`;
                  await runCmd('git', ['commit', '-m', commitMsg], rootDir);
                  const { stdout: sha } = await runCmd('git', ['rev-parse', '--short', 'HEAD'], rootDir);
                  await runCmd('git', ['push', '-u', 'origin', branchName, '--force-with-lease'], rootDir);

                  const prTitle = payload.prTitle || commitMsg;
                  const prBody =
                    payload.prBody ||
                    `Created from **2° Editorial Studio**.\n\n### Files\n${writtenPaths.map((p) => `- \`${p}\``).join('\n')}`;
                  const { stdout: prUrl } = await runCmd(
                    'gh',
                    [
                      'pr',
                      'create',
                      '-R',
                      REPO_SLUG,
                      '--base',
                      'main',
                      '--head',
                      branchName,
                      '--title',
                      prTitle,
                      '--body',
                      prBody,
                    ],
                    rootDir
                  );

                  await runCmd('git', ['checkout', 'main'], rootDir).catch(() => {});

                  return sendJson(res, 200, {
                    ok: true,
                    strategy: 'pr',
                    branch: branchName,
                    commitSha: sha,
                    prUrl: prUrl.trim(),
                    paths: writtenPaths,
                  });
                } else {
                  // Direct commit & push to main
                  await runCmd('git', ['checkout', 'main'], rootDir);
                  await runCmd('git', ['pull', '--rebase', 'origin', 'main'], rootDir).catch(() => {});

                  for (const asset of assets) {
                    const clean = assertSafeRepoPath(asset.path);
                    const abs = path.join(rootDir, clean);
                    backups.set(abs, fs.existsSync(abs) ? fs.readFileSync(abs) : null);
                    fs.mkdirSync(path.dirname(abs), { recursive: true });
                    fs.writeFileSync(abs, Buffer.from(asset.base64, 'base64'));
                    writtenPaths.push(clean);
                  }
                  for (const file of files) {
                    const clean = assertSafeRepoPath(file.path);
                    const abs = path.join(rootDir, clean);
                    backups.set(abs, fs.existsSync(abs) ? fs.readFileSync(abs) : null);
                    fs.mkdirSync(path.dirname(abs), { recursive: true });
                    fs.writeFileSync(abs, file.content, 'utf8');
                    writtenPaths.push(clean);
                  }

                  // Pre-commit Astro build verification
                  await runCmd('npm', ['run', 'build'], rootDir);

                  await runCmd('git', ['add', '--', ...writtenPaths], rootDir);
                  const { stdout: diffCheck } = await runCmd('git', ['status', '--porcelain', '--', ...writtenPaths], rootDir);
                  if (!diffCheck) {
                    return sendJson(res, 200, {
                      ok: true,
                      strategy: 'direct',
                      unchanged: true,
                      message: '内容与当前 main 分支一致，无需重复提交',
                      paths: writtenPaths,
                    });
                  }

                  const commitMsg = payload.commitMessage || `feat(content): update ${writtenPaths[0]}`;
                  await runCmd('git', ['commit', '-m', commitMsg], rootDir);
                  const { stdout: sha } = await runCmd('git', ['rev-parse', '--short', 'HEAD'], rootDir);
                  await runCmd('git', ['push', 'origin', 'main'], rootDir);

                  return sendJson(res, 200, {
                    ok: true,
                    strategy: 'direct',
                    branch: 'main',
                    commitSha: sha,
                    paths: writtenPaths,
                    liveSiteUrl: LIVE_SITE_URL,
                  });
                }
              } catch (err) {
                if (backups.size > 0) restoreBackups();
                await runCmd('git', ['checkout', 'main'], rootDir).catch(() => {});
                return sendJson(res, 500, {
                  ok: false,
                  error: err instanceof Error ? err.message : String(err),
                });
              }
            }

            if (req.method === 'POST' && pathname === '/__studio/api/delete') {
              const body = await readJsonBody(req);
              const paths = (Array.isArray(body.paths) ? body.paths : []).map((p) => {
                const clean = assertSafeRepoPath(p);
                if (!clean.startsWith('src/content/writing/') && !clean.startsWith('src/content/notes/')) {
                  throw new Error(`Only content files can be deleted: ${clean}`);
                }
                return clean;
              });
              if (paths.length === 0) {
                return sendJson(res, 400, { ok: false, error: '未指定要删除的文件' });
              }

              const strategy = body.strategy === 'pr' ? 'pr' : 'direct';
              const backups = new Map();
              const restore = () => {
                for (const [abs, prev] of backups.entries()) {
                  fs.mkdirSync(path.dirname(abs), { recursive: true });
                  fs.writeFileSync(abs, prev);
                }
              };

              try {
                await runCmd('git', ['fetch', 'origin', 'main'], rootDir).catch(() => {});
                if (strategy === 'pr') {
                  const branchName = `archive/remove-${Date.now().toString(36)}`;
                  await runCmd('git', ['checkout', '-B', branchName, 'origin/main'], rootDir);
                  for (const rel of paths) {
                    const abs = path.join(rootDir, rel);
                    if (fs.existsSync(abs)) {
                      backups.set(abs, fs.readFileSync(abs));
                      fs.unlinkSync(abs);
                    }
                  }
                  await runCmd('npm', ['run', 'build'], rootDir);
                  await runCmd('git', ['add', '-A', '--', ...paths], rootDir);
                  const commitMsg = body.commitMessage || `chore(content): remove ${paths[0]}`;
                  await runCmd('git', ['commit', '-m', commitMsg], rootDir);
                  const { stdout: sha } = await runCmd('git', ['rev-parse', '--short', 'HEAD'], rootDir);
                  await runCmd('git', ['push', '-u', 'origin', branchName, '--force-with-lease'], rootDir);
                  const { stdout: prUrl } = await runCmd(
                    'gh',
                    [
                      'pr',
                      'create',
                      '-R',
                      REPO_SLUG,
                      '--base',
                      'main',
                      '--head',
                      branchName,
                      '--title',
                      commitMsg,
                      '--body',
                      `Archived via **2° Editorial Studio**.\n\nRemoved:\n${paths.map((p) => `- \`${p}\``).join('\n')}`,
                    ],
                    rootDir
                  );
                  await runCmd('git', ['checkout', 'main'], rootDir).catch(() => {});
                  return sendJson(res, 200, { ok: true, strategy: 'pr', commitSha: sha, prUrl: prUrl.trim(), paths });
                } else {
                  await runCmd('git', ['checkout', 'main'], rootDir);
                  await runCmd('git', ['pull', '--rebase', 'origin', 'main'], rootDir).catch(() => {});
                  for (const rel of paths) {
                    const abs = path.join(rootDir, rel);
                    if (fs.existsSync(abs)) {
                      backups.set(abs, fs.readFileSync(abs));
                      fs.unlinkSync(abs);
                    }
                  }
                  await runCmd('npm', ['run', 'build'], rootDir);
                  await runCmd('git', ['add', '-A', '--', ...paths], rootDir);
                  const commitMsg = body.commitMessage || `chore(content): remove ${paths[0]}`;
                  await runCmd('git', ['commit', '-m', commitMsg], rootDir);
                  const { stdout: sha } = await runCmd('git', ['rev-parse', '--short', 'HEAD'], rootDir);
                  await runCmd('git', ['push', 'origin', 'main'], rootDir);
                  return sendJson(res, 200, { ok: true, strategy: 'direct', commitSha: sha, paths });
                }
              } catch (err) {
                if (backups.size > 0) restore();
                await runCmd('git', ['checkout', 'main'], rootDir).catch(() => {});
                return sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
              }
            }

            if (req.method === 'POST' && pathname === '/__studio/api/merge-pr') {
              const body = await readJsonBody(req);
              const prNum = String(Number(body.number));
              if (!prNum || prNum === 'NaN') {
                return sendJson(res, 400, { ok: false, error: '无效的 PR 编号' });
              }
              await runCmd(
                'gh',
                ['pr', 'merge', prNum, '-R', REPO_SLUG, '--squash', '--delete-branch'],
                rootDir
              );
              await runCmd('git', ['checkout', 'main'], rootDir).catch(() => {});
              await runCmd('git', ['pull', '--ff-only', 'origin', 'main'], rootDir).catch(() => {});
              return sendJson(res, 200, { ok: true, merged: Number(prNum) });
            }

            return sendJson(res, 404, { ok: false, error: 'Unknown Studio endpoint' });
          } catch (err) {
            return sendJson(res, 500, {
              ok: false,
              error: err instanceof Error ? err.message : String(err),
            });
          }
        });
      },
    },
  };
}
