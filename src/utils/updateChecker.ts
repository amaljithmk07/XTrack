import { ANDROID_APK_URL, APP_VERSION, VERSION_CHECK_URL } from '../constants/links';

export interface ReleaseManifest {
  version: string;
  changelog: string;
  apkUrl: string;
  apkSize?: string;
  releasedAt?: string;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  installedVersion: string;
  latest: ReleaseManifest | null;
}

function parseSemverSegments(version: string): number[] {
  const cleaned = version.trim().replace(/^v/i, '').split('-')[0].split('+')[0];
  if (!cleaned) return [0];
  return cleaned.split('.').map((part) => {
    const match = /^\d+/.exec(part.trim());
    return match ? Number(match[0]) : 0;
  });
}

/**
 * Compares two semantic version strings (e.g. "v1.2.0" vs "1.1.9").
 * Returns 1 when a > b, -1 when a < b, and 0 when equal.
 */
export function compareVersions(a: string, b: string): -1 | 0 | 1 {
  const pa = parseSemverSegments(a);
  const pb = parseSemverSegments(b);
  const len = Math.max(pa.length, pb.length);

  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

/**
 * Silently checks the live Vercel version.json manifest.
 * Fails quietly when offline or unreachable so normal app usage is never interrupted.
 */
export async function checkForAppUpdate(
  installedVersion: string = APP_VERSION,
  timeoutMs: number = 5000
): Promise<UpdateCheckResult> {
  if (typeof fetch !== 'function') {
    return { hasUpdate: false, installedVersion, latest: null };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const separator = VERSION_CHECK_URL.includes('?') ? '&' : '?';
    const url = `${VERSION_CHECK_URL}${separator}t=${Date.now()}`;
    const response = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache',
      },
      signal: controller?.signal,
    });

    if (!response.ok) {
      return { hasUpdate: false, installedVersion, latest: null };
    }

    const payload = (await response.json()) as Partial<ReleaseManifest> | null;
    if (!payload || typeof payload.version !== 'string' || !payload.version.trim()) {
      return { hasUpdate: false, installedVersion, latest: null };
    }

    const latest: ReleaseManifest = {
      version: payload.version.trim().replace(/^v/i, ''),
      changelog:
        typeof payload.changelog === 'string' && payload.changelog.trim()
          ? payload.changelog.trim()
          : 'New improvements and bug fixes are ready.',
      apkUrl:
        typeof payload.apkUrl === 'string' && payload.apkUrl.trim()
          ? payload.apkUrl.trim()
          : ANDROID_APK_URL,
      apkSize: typeof payload.apkSize === 'string' ? payload.apkSize : undefined,
      releasedAt: typeof payload.releasedAt === 'string' ? payload.releasedAt : undefined,
    };

    const hasUpdate = compareVersions(latest.version, installedVersion) > 0;
    return { hasUpdate, installedVersion, latest };
  } catch {
    return { hasUpdate: false, installedVersion, latest: null };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
