// dynamodb.server.ts — DynamoDB client + typed helpers.
// Uses FetchHttpHandler so it runs on Cloudflare Workers (no Node.js net module).

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { FetchHttpHandler } from "@smithy/fetch-http-handler";
import { getAwsConfig } from "./config.server";

// ─── Table Names ─────────────────────────────────────────────────────────────

export const TABLES = {
  users: "apexbench_users",
  cps_1s: "apexbench_leaderboard_cps_1s",
  cps_3s: "apexbench_leaderboard_cps_3s",
  cps_5s: "apexbench_leaderboard_cps", // reuses existing
  cps_10s: "apexbench_leaderboard_cps_10s",
  reaction: "apexbench_leaderboard_reaction",
  aim_flick: "apexbench_leaderboard_aim", // reuses existing
  aim_tracking: "apexbench_leaderboard_aim_tracking",
  spacebar: "apexbench_leaderboard_spacebar",
} as const;

export type LeaderboardTest = keyof Omit<typeof TABLES, "users">;

// "higher is better" for CPS, Aim Tracking (accuracy %), Spacebar
// "lower is better" for Reaction (ms), Aim Flick (avg TTK ms)
export const LOWER_IS_BETTER: Record<LeaderboardTest, boolean> = {
  cps_1s: false,
  cps_3s: false,
  cps_5s: false,
  cps_10s: false,
  reaction: true,
  aim_flick: true,
  aim_tracking: false,
  spacebar: false,
};

// ─── DynamoDB Client (singleton per request in CF Workers) ───────────────────

let _client: DynamoDBDocumentClient | null = null;

function getClient(): DynamoDBDocumentClient {
  if (_client) return _client;
  const { region, accessKeyId, secretAccessKey } = getAwsConfig();
  const raw = new DynamoDBClient({
    region,
    credentials: { accessKeyId, secretAccessKey },
    requestHandler: new FetchHttpHandler(),
  });
  _client = DynamoDBDocumentClient.from(raw, {
    marshallOptions: { removeUndefinedValues: true },
  });
  return _client;
}

// ─── Types ───────────────────────────────────────────────────────────────────

export type UserRecord = {
  username: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
};

export type LeaderboardEntry = {
  username: string;
  score: number;
  testType: string;
  submittedAt: string;
  /** Extra metadata stored as JSON string */
  meta?: string;
};

export type TopEntry = {
  rank: number;
  username: string;
  score: number;
  submittedAt: string;
  meta?: Record<string, unknown>;
};

// ─── User Helpers ─────────────────────────────────────────────────────────────

export async function getUserByUsername(username: string): Promise<UserRecord | null> {
  const client = getClient();
  const res = await client.send(
    new GetCommand({
      TableName: TABLES.users,
      Key: { username },
    }),
  );
  return (res.Item as UserRecord) ?? null;
}

export async function createUser(
  username: string,
  passwordHash: string,
  salt: string,
): Promise<void> {
  const client = getClient();
  // Conditional write — fail if username already exists
  await client.send(
    new PutCommand({
      TableName: TABLES.users,
      Item: {
        username,
        passwordHash,
        salt,
        createdAt: new Date().toISOString(),
      } satisfies UserRecord,
      ConditionExpression: "attribute_not_exists(username)",
    }),
  );
}

// ─── Leaderboard Helpers ──────────────────────────────────────────────────────

export async function getUserBest(
  test: LeaderboardTest,
  username: string,
): Promise<LeaderboardEntry | null> {
  const client = getClient();
  const res = await client.send(
    new GetCommand({
      TableName: TABLES[test],
      Key: { username },
    }),
  );
  return (res.Item as LeaderboardEntry) ?? null;
}

export async function upsertScore(
  test: LeaderboardTest,
  username: string,
  score: number,
  meta: Record<string, unknown>,
): Promise<{ updated: boolean; previous: number | null }> {
  const client = getClient();
  const existing = await getUserBest(test, username);
  const prev = existing?.score ?? null;

  const lowerIsBetter = LOWER_IS_BETTER[test];
  const isNewBest =
    prev === null ||
    (lowerIsBetter ? score < prev : score > prev);

  if (!isNewBest) return { updated: false, previous: prev };

  await client.send(
    new PutCommand({
      TableName: TABLES[test],
      Item: {
        username,
        score,
        testType: test,
        submittedAt: new Date().toISOString(),
        meta: JSON.stringify(meta),
      } satisfies LeaderboardEntry,
    }),
  );

  return { updated: true, previous: prev };
}

export async function getTopScores(
  test: LeaderboardTest,
  limit = 10,
): Promise<TopEntry[]> {
  const client = getClient();
  const lowerIsBetter = LOWER_IS_BETTER[test];

  const res = await client.send(
    new QueryCommand({
      TableName: TABLES[test],
      IndexName: "score-index",
      KeyConditionExpression: "testType = :t",
      ExpressionAttributeValues: { ":t": test },
      ScanIndexForward: lowerIsBetter, // true = ASC (lower first), false = DESC (higher first)
      Limit: limit,
    }),
  );

  const items = (res.Items ?? []) as LeaderboardEntry[];
  return items.map((item, i) => ({
    rank: i + 1,
    username: item.username,
    score: item.score,
    submittedAt: item.submittedAt,
    meta: item.meta ? (JSON.parse(item.meta) as Record<string, unknown>) : undefined,
  }));
}

// ─── Rate Limiting (simple DynamoDB-backed) ───────────────────────────────────

export async function checkAndIncrementRateLimit(
  username: string,
  test: LeaderboardTest,
): Promise<boolean> {
  const client = getClient();
  // Use a TTL-based counter with a 1-hour window
  const windowKey = `${username}#${test}#${Math.floor(Date.now() / 3_600_000)}`;
  const ttl = Math.floor(Date.now() / 1000) + 3_600; // 1 hour from now in seconds

  try {
    await client.send(
      new UpdateCommand({
        TableName: TABLES.users,
        Key: { username: `__ratelimit__${windowKey}` },
        UpdateExpression: "ADD #cnt :one SET #ttl = if_not_exists(#ttl, :ttl)",
        ExpressionAttributeNames: { "#cnt": "count", "#ttl": "ttl" },
        ExpressionAttributeValues: {
          ":one": 1,
          ":ttl": ttl,
          ":max": 10,
        },
        ConditionExpression: "attribute_not_exists(#cnt) OR #cnt < :max",
        ReturnValues: "UPDATED_NEW",
      }),
    );
    return true; // under limit
  } catch (err: unknown) {
    if ((err as { name?: string }).name === "ConditionalCheckFailedException") {
      return false; // over limit
    }
    throw err;
  }
}
