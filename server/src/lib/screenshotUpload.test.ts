import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express4";
import express from "express";
import { graphqlUploadExpress } from "graphql-upload-minimal";
import { buildSchema, Query, Resolver } from "type-graphql";
import { UploadResolver } from "../resolvers/UploadResolver";
import { MAX_SCREENSHOT_FILE_SIZE, ScreenshotFileError, stageScreenshotUpload } from "./localScreenshot";

@Resolver()
class TestQuery {
  @Query(() => Boolean)
  ready() { return true; }
}

test("multipart screenshot uploads allow up to 1 GB and retries reuse the staged file", async (t) => {
  assert.equal(MAX_SCREENSHOT_FILE_SIZE, 1024 * 1024 * 1024);

  const workspace = await mkdtemp(path.join(tmpdir(), "blackbox-screenshot-upload-"));
  const originalDirectory = process.cwd();
  const schema = await buildSchema({ resolvers: [UploadResolver, TestQuery], authChecker: () => true });
  const apollo = new ApolloServer({ schema });
  await apollo.start();

  const testMaxFileSize = 1024 * 1024;
  const app = express();
  app.post("/graphql", graphqlUploadExpress({ maxFileSize: testMaxFileSize + 1 }),
    expressMiddleware(apollo, { context: async () => ({ user: { id: "admin", isAdmin: true } }) }));
  const http = app.listen(0, "127.0.0.1");
  await once(http, "listening");
  const address = http.address();
  assert.ok(address && typeof address !== "string");
  const endpoint = `http://127.0.0.1:${address.port}/graphql`;

  process.chdir(workspace);
  t.after(async () => {
    await new Promise<void>((resolve, reject) => http.close((error) => error ? reject(error) : resolve()));
    await apollo.stop();
    process.chdir(originalDirectory);
    await rm(workspace, { recursive: true, force: true });
  });

  async function upload(size: number, uploadId: string) {
    const bytes = new Uint8Array(size);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const body = new FormData();
    body.append("operations", JSON.stringify({
      query: "mutation($file: Upload!, $uploadId: String!) { uploadScreenshot(file: $file, uploadId: $uploadId) }",
      variables: { file: null, uploadId },
    }));
    body.append("map", JSON.stringify({ 0: ["variables.file"] }));
    body.append("0", new Blob([bytes], { type: "image/png" }), "screenshot.png");
    const response = await fetch(endpoint, {
      method: "POST", body, headers: { "apollo-require-preflight": "true" },
    });
    assert.equal(response.status, 200);
    return await response.json() as {
      data?: { uploadScreenshot: string };
      errors?: Array<{ message: string }>;
    };
  }

  const uploadId = randomUUID();
  const first = await upload(testMaxFileSize, uploadId);
  assert.ok(first.data, JSON.stringify(first.errors));
  const url = first.data.uploadScreenshot;
  const savedFile = path.join(workspace, url.slice(1));
  assert.equal((await stat(savedFile)).size, testMaxFileSize);
  const retried = await upload(testMaxFileSize, uploadId);
  assert.equal(retried.data?.uploadScreenshot, url);
  const oversized = await upload(testMaxFileSize + 2, randomUUID());
  assert.match(oversized.errors?.[0].message ?? "", /1 GB limit/);

  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  async function* oversizedStream() {
    yield pngHeader;
    yield Buffer.alloc(1024);
  }
  await assert.rejects(
    stageScreenshotUpload(oversizedStream(), "admin", randomUUID(), 1024),
    (error: unknown) => error instanceof ScreenshotFileError && /1 GB limit/.test(error.message),
  );
  assert.deepEqual(await readdir(path.dirname(savedFile)), [path.basename(savedFile)]);
});
