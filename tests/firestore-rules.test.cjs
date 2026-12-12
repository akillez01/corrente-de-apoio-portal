const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");

const projectId = process.env.GCLOUD_PROJECT ?? "demo-rules";
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:18085";
const documentsUrl = `http://${emulatorHost}/v1/projects/${projectId}/databases/(default)/documents`;
const fixtures = [
  ["requests", "private-request", { requerenteId: { stringValue: "requester-1" } }],
  ["donations", "private-donation", { amount: { integerValue: "100" } }],
  ["campaigns", "public-campaign", { status: { stringValue: "publicado" } }],
  ["campaigns", "pending-campaign", { status: { stringValue: "pendente" } }],
];
const ownerHeaders = {
  Authorization: "Bearer owner",
  "Content-Type": "application/json",
};

async function seedDocument(collection, id, fields) {
  const response = await fetch(`${documentsUrl}/${collection}/${id}`, {
    method: "PATCH",
    headers: ownerHeaders,
    body: JSON.stringify({ fields }),
  });
  assert.equal(response.status, 200, await response.text());
}

async function deleteDocument(collection, id) {
  await fetch(`${documentsUrl}/${collection}/${id}`, {
    method: "DELETE",
    headers: ownerHeaders,
  });
}

before(async () => {
  assert.match(projectId, /^demo-/);
  for (const [collection, id, fields] of fixtures) {
    await seedDocument(collection, id, fields);
  }
});

after(async () => {
  await Promise.all(fixtures.map(([collection, id]) => deleteDocument(collection, id)));
});

test("unauthenticated clients cannot read private requests or donations", async () => {
  for (const path of ["requests/private-request", "donations/private-donation"]) {
    const response = await fetch(`${documentsUrl}/${path}`);
    assert.equal(response.status, 403, path);
  }
});

test("only published campaigns are publicly readable", async () => {
  const published = await fetch(`${documentsUrl}/campaigns/public-campaign`);
  const pending = await fetch(`${documentsUrl}/campaigns/pending-campaign`);

  assert.equal(published.status, 200);
  assert.equal(pending.status, 403);
});

test("unauthenticated clients cannot create a request directly", async () => {
  const response = await fetch(`${documentsUrl}/requests?documentId=unauthorized-request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { status: { stringValue: "submetido" } } }),
  });

  assert.equal(response.status, 403);
});
