import { Router, type IRouter } from "express";
import {
  GetInboxQueryParams,
  GetInboxResponse,
  GetEmailParams,
  GetEmailResponse,
  GenerateTagResponse,
  GetNamespaceResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const TESTMAIL_API_URL = "https://api.testmail.app/api/json";
const NAMESPACE = "esl4f";

function getApiKey(): string {
  const key = process.env.TESTMAIL_API_KEY;
  if (!key) throw new Error("TESTMAIL_API_KEY is not set");
  return key;
}

function generateRandomTag(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const length = 8;
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

router.get("/mail/namespace", async (_req, res): Promise<void> => {
  const result = GetNamespaceResponse.parse({ namespace: NAMESPACE });
  res.json(result);
});

router.get("/mail/generate-tag", async (_req, res): Promise<void> => {
  const tag = generateRandomTag();
  const email = `${NAMESPACE}.${tag}@inbox.testmail.app`;
  const result = GenerateTagResponse.parse({ tag, email });
  res.json(result);
});

router.get("/mail/inbox", async (req, res): Promise<void> => {
  const parsed = GetInboxQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { tag, limit = 20, offset = 0 } = parsed.data;

  try {
    const apiKey = getApiKey();
    const url = new URL(TESTMAIL_API_URL);
    url.searchParams.set("apikey", apiKey);
    url.searchParams.set("namespace", NAMESPACE);
    url.searchParams.set("tag", tag);
    url.searchParams.set("limit", String(limit ?? 20));
    url.searchParams.set("offset", String(offset ?? 0));

    const response = await fetch(url.toString());

    if (!response.ok) {
      req.log.error({ status: response.status }, "Testmail API error");
      res.status(500).json({ error: "Failed to fetch emails from testmail.app" });
      return;
    }

    const data = await response.json() as {
      emails?: Array<{
        id: string;
        subject?: string;
        from: string;
        to: string;
        html?: string;
        text?: string;
        timestamp: number;
        downloadUrl?: string;
        tag: string;
      }>;
      totalCount?: number;
      offset?: number;
      limit?: number;
      result?: string;
      message?: string;
    };

    if (data.result === "error") {
      res.status(500).json({ error: data.message ?? "Testmail API error" });
      return;
    }

    const emails = (data.emails ?? []).map((e) => ({
      id: e.id,
      subject: e.subject ?? null,
      from: e.from,
      to: e.to,
      html: e.html ?? null,
      text: e.text ?? null,
      timestamp: e.timestamp,
      downloadUrl: e.downloadUrl ?? null,
      tag: e.tag,
    }));

    const result = GetInboxResponse.parse({
      emails,
      totalCount: data.totalCount ?? emails.length,
      offset: data.offset ?? 0,
      limit: data.limit ?? 20,
    });

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Error fetching inbox");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/mail/email/:id", async (req, res): Promise<void> => {
  const params = GetEmailParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  try {
    const apiKey = getApiKey();
    const url = new URL(TESTMAIL_API_URL);
    url.searchParams.set("apikey", apiKey);
    url.searchParams.set("namespace", NAMESPACE);

    const response = await fetch(url.toString());

    if (!response.ok) {
      res.status(500).json({ error: "Failed to fetch email" });
      return;
    }

    const data = await response.json() as {
      emails?: Array<{
        id: string;
        subject?: string;
        from: string;
        to: string;
        html?: string;
        text?: string;
        timestamp: number;
        downloadUrl?: string;
        tag: string;
      }>;
      result?: string;
      message?: string;
    };

    if (data.result === "error") {
      res.status(500).json({ error: data.message ?? "Testmail API error" });
      return;
    }

    const email = (data.emails ?? []).find((e) => e.id === params.data.id);

    if (!email) {
      res.status(404).json({ error: "Email not found" });
      return;
    }

    const result = GetEmailResponse.parse({
      id: email.id,
      subject: email.subject ?? null,
      from: email.from,
      to: email.to,
      html: email.html ?? null,
      text: email.text ?? null,
      timestamp: email.timestamp,
      downloadUrl: email.downloadUrl ?? null,
      tag: email.tag,
    });

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Error fetching email");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
