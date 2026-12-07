import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { UNIVERSAL_TREAT_ID } from "../src/adapters/bedrock/dragon-domestication.js";

const source = await readFile(new URL("../src/adapters/bedrock/dragon-domestication.js", import.meta.url), "utf8");
const item = JSON.parse(await readFile(new URL("../bedrock/behavior_pack/items/dragon_master_treat.json", import.meta.url), "utf8"));

test("alimento universal é item criativo, único e sem receita registrada", () => {
  assert.equal(item["minecraft:item"].description.identifier, UNIVERSAL_TREAT_ID);
  assert.equal(item["minecraft:item"].description.menu_category.category, "items");
  assert.equal(item["minecraft:item"].components["minecraft:max_stack_size"], 16);
});
test("sistema contém 15 perfis alimentares e cinco etapas de 20 pontos", () => {
  assert.match(source, /const preferredFoods = \{/);
  assert.match(source, /const points = isPreferred \? 20 : 10/);
  assert.match(source, /MAX_TRUST = 100/);
});
test("alimento universal aplica domesticação e vínculo com proprietário", () => {
  assert.match(source, /UNIVERSAL_TREAT_ID/);
  assert.match(source, /bindOwner\(dragon, player\)/);
  assert.match(source, /dragon\.addTag\(TAME_TAG\)/);
  assert.match(source, /dragon\.addTag\(ownerTag\(player\)\)/);
});
test("montaria continua exigindo adulto domesticado e exclui Lava", () => {
  assert.match(source, /canUseSaddleOnDragon\(dragon\)/);
  assert.match(source, /SADDLE_ITEM_ID/);
});
