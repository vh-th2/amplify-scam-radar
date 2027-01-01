import crypto from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

const REGION = process.env.DDB_REGION || process.env.AWS_REGION || "eu-west-1";
const TABLE_NAME = process.env.TRIAGE_TABLE_NAME || "scam-radar-triage-events";
const TTL_DAYS = Number(process.env.TRIAGE_TTL_DAYS || "90");

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: REGION }), {
  marshallOptions: { removeUndefinedValues: true },
});

export function scrubLureText(rawText = "") {
  return String(rawText)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]")
    .replace(/(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)\d{3,4}[\s-]?\d{4}\b/g, "[REDACTED_PHONE]")
    .replace(/\b\d{13}\b/g, "[REDACTED_ID]")
    .replace(/https?:\/\//gi, (m) => (m.toLowerCase().startsWith("https") ? "hxxps://" : "hxxp://"))
    .replace(/\s+/g, " ")
    .trim();
}

export function computeLureHash(scrubbedText) {
  const normalized = scrubLureText(scrubbedText).toLowerCase();
  return crypto.createHash("sha256").update(normalized, "utf8").digest("hex");
}

export async function getExistingLure(lureHash) {
  const res = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { lure_hash: lureHash },
    })
  );
  return { item: res.Item ?? null, isDuplicate: Boolean(res.Item) };
}

export async function recordTriageSighting({
  rawText,
  verdictMode,
  modelId,
  playbookId,
  confidenceTier,
}) {
  const nowIso = new Date().toISOString();
  const expiresAt = Math.floor(Date.now() / 1000) + TTL_DAYS * 86400;
  const scrubbed = scrubLureText(rawText);
  const lureHash = computeLureHash(scrubbed);
  const preview = scrubbed.slice(0, 180);

  try {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          lure_hash: lureHash,
          scrubbed_preview: preview,
          first_seen_at: nowIso,
          last_seen_at: nowIso,
          sighting_count: 1,
          verdict_mode: verdictMode,
          model_id: modelId,
          predicted_playbook_id: playbookId,
          confidence_tier: confidenceTier,
          analyst_status: "unreviewed",
          analyst_override_playbook_id: null,
          analyst_notes: null,
          reviewed_at: null,
          expires_at: expiresAt,
        },
        ConditionExpression: "attribute_not_exists(lure_hash)",
      })
    );
    return { lureHash, deduplicated: false, sightingCount: 1 };
  } catch (err) {
    if (err?.name !== "ConditionalCheckFailedException") throw err;

    const updated = await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { lure_hash: lureHash },
        UpdateExpression:
          "SET last_seen_at = :now, expires_at = :ttl, verdict_mode = :mode, model_id = :model ADD sighting_count :inc",
        ExpressionAttributeValues: {
          ":now": nowIso,
          ":ttl": expiresAt,
          ":mode": verdictMode,
          ":model": modelId,
          ":inc": 1,
        },
        ReturnValues: "UPDATED_NEW",
      })
    );

    return {
      lureHash,
      deduplicated: true,
      sightingCount: Number(updated.Attributes?.sighting_count ?? 2),
    };
  }
}

export async function updateAnalystFeedback({
  lureHash,
  status,
  overridePlaybookId = null,
  notes = null,
}) {
  const allowed = new Set(["confirmed", "false_positive", "reclassified"]);
  if (!allowed.has(status)) {
    throw new Error(`Invalid analyst status: ${status}`);
  }

  const reviewedAt = new Date().toISOString();
  const res = await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { lure_hash: lureHash },
      ConditionExpression: "attribute_exists(lure_hash)",
      UpdateExpression:
        "SET analyst_status = :status, analyst_override_playbook_id = :override, analyst_notes = :notes, reviewed_at = :reviewedAt",
      ExpressionAttributeValues: {
        ":status": status,
        ":override": status === "reclassified" ? overridePlaybookId : null,
        ":notes": notes ? scrubLureText(notes).slice(0, 300) : null,
        ":reviewedAt": reviewedAt,
      },
      ReturnValues: "ALL_NEW",
    })
  );

  return res.Attributes;
}