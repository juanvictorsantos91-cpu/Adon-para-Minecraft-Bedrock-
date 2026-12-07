import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const item = JSON.parse(await readFile(new URL("../bedrock/behavior_pack/items/dragon_guide.json", import.meta.url), "utf8"));
const manifest = JSON.parse(await readFile(new URL("../bedrock/behavior_pack/manifest.json", import.meta.url), "utf8"));
const generator = await readFile(new URL("../scripts/generate-species-assets.js", import.meta.url), "utf8");
const recipe = JSON.parse(await readFile(new URL("../bedrock/behavior_pack/recipes/dragon_guide.json", import.meta.url), "utf8"));
const guide = await readFile(new URL("../src/adapters/bedrock/dragon-guide.js", import.meta.url), "utf8");

test("Livro dos Dragões está registrado como item único", () => {
  assert.equal(item["minecraft:item"].description.identifier, "dragon_survival:dragon_guide");
  assert.equal(item["minecraft:item"].components["minecraft:max_stack_size"], 1);
});
test("manifesto inclui dependência de interface do livro", () => {
  assert.ok(manifest.dependencies.some(dep => dep.module_name === "@minecraft/server-ui"));
});
test("gerador registra ícone do livro e texto de interação da montaria", () => {
  assert.match(generator, /dragon_survival:dragon_guide/);
  assert.match(generator, /interact_text: "action\.interact\.mount"/);
});
test("guia contém as quinze espécies e abre por uso do item", () => {
  assert.equal((guide.match(/\["(?:Fogo|Água|Gelo|Elétrico|Terra|Lava|Vento|Som|Veneno|Areia|Luz|Plasma|Ácido|Radioativo|Sombra)"/g) ?? []).length, 15);
  assert.match(guide, /world\.afterEvents\?\.itemUse/);
});

test("Livro dos Dragões possui receita de fabricação", () => {
  assert.equal(recipe["minecraft:recipe_shapeless"].result.item, "dragon_survival:dragon_guide");
  assert.equal(recipe["minecraft:recipe_shapeless"].ingredients.length, 3);
});
