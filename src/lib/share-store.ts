/**
 * 짧은 공유 링크용 임시 저장소 (서버 전용).
 *
 * Redis에 "공유용으로 줄인 결과"(lib/share-link 의 압축 문자열)를 1일 동안만 둔다.
 * 1일이 지나면 Redis가 스스로 지운다. 예시 대화·AI 발췌·결제 정보는 처음부터 담기지 않는다.
 *
 * 환경 변수 (Vercel 대시보드에서 Redis를 연결하면 자동으로 들어온다):
 *   REDIS_URL                                   → 일반 Redis 연결 (Vercel Marketplace 의 Redis Cloud)
 *   UPSTASH_REDIS_REST_URL / ..._TOKEN 또는 KV_REST_API_URL / ..._TOKEN → Upstash REST
 * 개발 환경에서 설정이 없으면 메모리에 둔다 (서버를 다시 켜면 사라짐).
 */

import { randomBytes } from "node:crypto";
import { createClient } from "redis";

export const SHARE_TTL_SECONDS = 24 * 60 * 60;
const ID_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const ID_LENGTH = 8;
export const SHARE_ID_PATTERN = /^[A-Za-z0-9]{8}$/;

/**
 * Vercel 에서 Upstash 를 연결할 때 이름 앞에 다른 말(예: STORAGE_)이 붙을 수 있어서,
 * 정해진 이름이 없으면 "…KV_REST_API_URL" / "…REDIS_REST_URL" 로 끝나는 이름도 찾는다.
 */
function findEnv(suffixes: string[]): string | undefined {
  for (const s of suffixes) if (process.env[s]) return process.env[s];
  const key = Object.keys(process.env).find((k) => suffixes.some((s) => k.endsWith(`_${s}`)) && process.env[k]);
  return key ? process.env[key] : undefined;
}

function redisConfig(): { url: string; token: string } | null {
  const url = findEnv(["UPSTASH_REDIS_REST_URL", "KV_REST_API_URL"]);
  const token = findEnv(["UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_TOKEN"]);
  return url && token ? { url, token } : null;
}

/** 설정이 안 됐을 때 원인을 찾기 쉽게: 관련 환경 변수의 "이름"만 (값은 절대 남기지 않음) */
export function shareStoreEnvNames(): string[] {
  return Object.keys(process.env).filter((k) => /REDIS|KV_|UPSTASH/.test(k));
}

const devMemory = new Map<string, { value: string; expiresAt: number }>();
const isDevMemory = () => !redisUrl() && !redisConfig() && process.env.NODE_ENV !== "production";

const redisUrl = () => findEnv(["REDIS_URL"]);

export function isShareStoreConfigured(): boolean {
  return Boolean(redisUrl() || redisConfig()) || isDevMemory();
}

type TcpClient = ReturnType<typeof createClient>;
let tcp: Promise<TcpClient> | null = null;

/** REDIS_URL 연결 (서버 함수가 살아 있는 동안 한 연결을 다시 쓴다) */
function tcpClient(url: string): Promise<TcpClient> {
  if (!tcp) {
    const client = createClient({ url, socket: { connectTimeout: 5000, reconnectStrategy: false } });
    client.on("error", () => {
      tcp = null; // 끊기면 다음 요청에서 새로 연결
    });
    tcp = client.connect().then(() => client);
    tcp.catch(() => {
      tcp = null;
    });
  }
  return tcp;
}

async function redis(command: (string | number)[]): Promise<unknown> {
  const url = redisUrl();
  if (url) {
    const client = await tcpClient(url);
    return client.sendCommand(command.map(String));
  }
  const cfg = redisConfig();
  if (!cfg) throw new Error("share store not configured");
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { result?: unknown; error?: string } | null;
  if (!res.ok || !json || json.error) throw new Error(`redis error ${res.status}`);
  return json.result;
}

function newId(): string {
  const bytes = randomBytes(ID_LENGTH);
  let id = "";
  for (const b of bytes) id += ID_CHARS[b % ID_CHARS.length];
  return id;
}

/** 저장하고 짧은 ID를 돌려준다 */
export async function saveShare(encoded: string): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const id = newId();
    if (isDevMemory()) {
      if (devMemory.has(id)) continue;
      devMemory.set(id, { value: encoded, expiresAt: Date.now() + SHARE_TTL_SECONDS * 1000 });
      return id;
    }
    // NX: 같은 ID가 이미 있으면 덮어쓰지 않는다
    const ok = await redis(["SET", `share:${id}`, encoded, "EX", SHARE_TTL_SECONDS, "NX"]);
    if (ok === "OK") return id;
  }
  throw new Error("could not allocate share id");
}

/** 저장된 결과 (없거나 만료됐으면 null) */
export async function loadShare(id: string): Promise<string | null> {
  if (!SHARE_ID_PATTERN.test(id)) return null;
  if (isDevMemory()) {
    const hit = devMemory.get(id);
    if (!hit || hit.expiresAt < Date.now()) return null;
    return hit.value;
  }
  const value = await redis(["GET", `share:${id}`]);
  return typeof value === "string" ? value : null;
}
