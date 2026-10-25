import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { approvedPublicStoreToken, publicStoreId } from "../lib/public-image-policy";

test("public Blob token must target approved public store", () => {
  assert.equal(approvedPublicStoreToken(undefined), false);
  assert.equal(approvedPublicStoreToken(""), false);
  assert.equal(approvedPublicStoreToken("vercel_blob_rw_wrongstore_secret"), false);
  assert.equal(approvedPublicStoreToken("vercel_blob_rw_" + publicStoreId.slice(6) + "_test"), true);
});

test("Zod accepts only supported public image kinds", () => {
  const schema = z.enum(["logo", "sponsor"]);
  assert.equal(schema.safeParse("logo").success, true);
  assert.equal(schema.safeParse("sponsor").success, true);
  for (const invalid of ["../finance", "receipt", "", null, 42, {}]) {
    assert.equal(schema.safeParse(invalid).success, false);
  }
});
