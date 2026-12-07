import { test } from "node:test";
import assert from "node:assert/strict";
import { anchorDiscriminator, parseMint, parseMintExtensions, parseSplMultisig, programDataAuthority, EXTENSION_NAMES } from "../src/layouts.js";
import { k, mint, programData, splMultisig } from "./helpers.js";

test("Anchor discriminators are 8 bytes and differ per account name", () => {
  assert.equal(anchorDiscriminator("Multisig").length, 8);
  assert.notDeepEqual(anchorDiscriminator("Multisig"), anchorDiscriminator("Proposal"));
});

test("program data authority: some, none, not program data", () => {
  const a = k();
  assert.equal(programDataAuthority(programData(a)), a);
  assert.equal(programDataAuthority(programData(null)), null);
  assert.equal(programDataAuthority(new Uint8Array(45)), undefined);
});

test("mint and extensions: truncated TLV stops cleanly", () => {
  const a = k();
  const d = mint(a, null, [[26, Buffer.alloc(33)]]);
  assert.equal(parseMint(d)?.mintAuthority, a);
  assert.deepEqual(parseMintExtensions(d).authorities.map((x) => x.role), ["pause authority"]);
  assert.deepEqual(parseMintExtensions(d.subarray(0, d.length - 10)).authorities, []);
  assert.equal(EXTENSION_NAMES[28], "PermissionedBurn");
});

test("SPL multisig bounds", () => {
  assert.equal(parseSplMultisig(splMultisig(2, [k(), k()]))?.m, 2);
  const bad = splMultisig(3, [k(), k()]);
  assert.equal(parseSplMultisig(bad), null);
});
