import test from "node:test";
import assert from "node:assert/strict";
import { initializeDragonEntity, refreshDragonLifeStage } from "../src/adapters/bedrock/dragon-initializer.js";

function mockDragon(typeId = "dragon_survival:fire_dragon", id = "fire-001", initial = []) {
  const tags = new Set(initial);
  return {
    id, typeId,
    getTags: () => [...tags],
    addTag: tag => tags.add(tag),
    removeTag: tag => tags.delete(tag)
  };
}

test("atribui personalidade e tick de nascimento automaticamente ao dragão", () => {
  const dragon = mockDragon();
  const result = initializeDragonEntity(dragon, 2400);
  assert.equal(result.species, "fire");
  assert.equal(result.spawnTickInitialized, true);
  assert.ok(dragon.getTags().includes("ds:dragon"));
  assert.ok(dragon.getTags().includes("ds:spawn_tick:2400"));
  for (const trait of ["curiosity", "sociability", "independence", "playfulness"]) {
    assert.ok(dragon.getTags().some(tag => tag.startsWith(`ds:trait:${trait}:`)));
  }
});

test("inicialização repetida preserva personalidade e spawn_tick", () => {
  const dragon = mockDragon("dragon_survival:water_dragon", "water-001", [
    "ds:trait:curiosity:0.99", "ds:spawn_tick:120", "ds:dragon"
  ]);
  const result = initializeDragonEntity(dragon, 9000);
  assert.equal(result.species, "water");
  assert.equal(result.spawnTickInitialized, false);
  assert.ok(dragon.getTags().includes("ds:trait:curiosity:0.99"));
  assert.ok(dragon.getTags().includes("ds:spawn_tick:120"));
  assert.equal(dragon.getTags().filter(tag => tag.startsWith("ds:trait:")).length, 4);
});


test("inicializa a identidade e necessidades das quinze espécies", () => {
  const species = ["fire","water","ice","electric","earth","lava","wind","sound","poison","sand","light","plasma","acid","radioactive","shadow"];
  for (const kind of species) {
    const dragon = mockDragon(`dragon_survival:${kind}_dragon`, kind+"-test");
    const result = initializeDragonEntity(dragon, 300);
    assert.equal(result.species, kind);
    assert.ok(dragon.getTags().includes(`ds:species:${kind}`));
    assert.ok(dragon.getTags().includes("ds:energy:100"));
    assert.ok(dragon.getTags().includes("ds:hunger:100"));
  }
});

test("ignora entidades comuns e espécies não registradas", () => {
  assert.equal(initializeDragonEntity(mockDragon("minecraft:wolf")), null);
  assert.equal(initializeDragonEntity(mockDragon("dragon_survival:crystal_dragon")), null);
});

test("filhote nascido no mundo entra como hatchling e não como adulto", () => {
  const dragon = mockDragon("dragon_survival:fire_dragon", "born-001");
  const result = initializeDragonEntity(dragon, 500, { spawnCause: "Born" });
  assert.equal(result.lifeStage, "hatchling");
  assert.ok(dragon.getTags().includes("ds:stage:hatchling"));
  assert.ok(!dragon.getTags().includes("ds:stage:adult"));
  assert.ok(dragon.getTags().includes("ds:stage_source:born"));
});

test("ovo de invocação, comando e dragão já existente continuam adultos", () => {
  const fromEgg = mockDragon("dragon_survival:water_dragon", "egg-001");
  assert.equal(initializeDragonEntity(fromEgg, 500, { spawnCause: "SpawnEgg" })?.lifeStage, "adult");
  assert.ok(fromEgg.getTags().includes("ds:stage:adult"));

  const legacy = mockDragon("dragon_survival:ice_dragon", "legacy-001");
  assert.equal(initializeDragonEntity(legacy, 500)?.lifeStage, "adult");
  assert.ok(legacy.getTags().includes("ds:stage:adult"));
});

test("fase de vida cresce pela idade e nunca rebaixa", () => {
  const DAY = 24_000;
  const dragon = mockDragon("dragon_survival:earth_dragon", "grow-001");
  initializeDragonEntity(dragon, 0, { spawnCause: "born" });
  assert.ok(dragon.getTags().includes("ds:stage:hatchling"));

  assert.equal(refreshDragonLifeStage(dragon, 2 * DAY), "hatchling");
  assert.equal(refreshDragonLifeStage(dragon, 4 * DAY), "juvenile");
  assert.ok(dragon.getTags().includes("ds:stage:juvenile"));
  assert.ok(!dragon.getTags().includes("ds:stage:hatchling"));
  assert.equal(refreshDragonLifeStage(dragon, 11 * DAY), "adult");
  assert.ok(dragon.getTags().includes("ds:stage:adult"));

  // Um adulto invocado (ou um dragão antigo) não volta a filhote.
  const adult = mockDragon("dragon_survival:wind_dragon", "adult-001");
  initializeDragonEntity(adult, 90_000);
  assert.equal(refreshDragonLifeStage(adult, 90_010), "adult");
  assert.ok(adult.getTags().includes("ds:stage:adult"));
});

test("atualização de fase ignora dragão sem marca de nascimento", () => {
  const dragon = mockDragon("dragon_survival:sand_dragon", "no-spawn-001", ["ds:stage:hatchling"]);
  assert.equal(refreshDragonLifeStage(dragon, 90_000), "hatchling");
});
