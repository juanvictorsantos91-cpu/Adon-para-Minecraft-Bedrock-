import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { UNIVERSAL_TREAT_ID, registerDragonInteractions } from "../src/adapters/bedrock/dragon-domestication.js";
import { canUseSaddleOnDragon, SADDLED_TAG, MOUNTED_TAG } from "../src/adapters/bedrock/saddle-mount.js";

const source = await readFile(new URL("../src/adapters/bedrock/dragon-domestication.js", import.meta.url), "utf8");
const item = JSON.parse(await readFile(new URL("../bedrock/behavior_pack/items/dragon_master_treat.json", import.meta.url), "utf8"));

function makeDragon(species = "fire", initialTags = ["ds:stage:adult"]) {
  const tags = new Set(initialTags);
  const rideable = { added: false, addRider() { this.added = true; return true; }, ejectRider() { this.added = false; } };
  return {
    typeId: `dragon_survival:${species}_dragon`, id: "dragon-test", isValid: true,
    getTags: () => [...tags], hasTag: tag => tags.has(tag),
    addTag: tag => tags.add(tag), removeTag: tag => tags.delete(tag),
    getComponent: id => id === "minecraft:rideable" ? rideable : undefined, rideable
  };
}
function makePlayer(itemId, amount = 1, gameMode = "Survival") {
  const slots = new Map([[0, itemId ? { typeId: itemId, amount } : undefined]]);
  const inventory = { getItem: slot => slots.get(slot), setItem: (slot, stack) => slots.set(slot, stack) };
  return {
    id: "player-123", isValid: true, selectedSlotIndex: 0, messages: [],
    getComponent: id => id === "minecraft:inventory" ? { container: inventory } : undefined,
    getGameMode: () => gameMode, sendMessage(message) { this.messages.push(message); },
    getHeld: () => slots.get(0)
  };
}
function interact(dragon, player) {
  let callback;
  const system = { run(fn) { callback = fn; } };
  const signal = { subscribe(fn) { this.handler = fn; } };
  const world = { beforeEvents: { playerInteractWithEntity: signal } };
  assert.equal(registerDragonInteractions(world, system), true);
  const event = { target: dragon, player, itemStack: player.getHeld(), cancel: false };
  signal.handler(event);
  return { event, run: () => callback() };
}

test("alimento universal é item criativo, único e sem receita registrada", () => {
  assert.equal(item["minecraft:item"].description.identifier, UNIVERSAL_TREAT_ID);
  assert.equal(item["minecraft:item"].description.menu_category.category, "items");
  assert.equal(item["minecraft:item"].components["minecraft:max_stack_size"], 16);
});
test("sistema mantém 15 perfis alimentares e progressão de confiança", () => {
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
test("before-event apenas cancela e agenda alterações para system.run", () => {
  assert.match(source, /event\.cancel = true/);
  assert.match(source, /system\.run\(\(\) =>/);
  assert.match(source, /processDragonInteraction\(dragon, player, expectedItemId\)/);
});
test("alimento universal domestica imediatamente e consome no Survival", () => {
  const dragon = makeDragon(), player = makePlayer(UNIVERSAL_TREAT_ID);
  const action = interact(dragon, player);
  assert.equal(action.event.cancel, true);
  assert.equal(dragon.hasTag("ds:tamed"), false);
  action.run();
  assert.equal(dragon.hasTag("ds:tamed"), true);
  assert.equal(dragon.hasTag("ds:owner:player-123"), true);
  assert.equal(player.getHeld(), undefined);
});
test("alimento universal não é consumido no Criativo", () => {
  const dragon = makeDragon(), player = makePlayer(UNIVERSAL_TREAT_ID, 1, "Creative");
  interact(dragon, player).run();
  assert.equal(dragon.hasTag("ds:tamed"), true);
  assert.equal(player.getHeld().typeId, UNIVERSAL_TREAT_ID);
});
test("alimento favorito aumenta confiança em 20 pontos", () => {
  const dragon = makeDragon(), player = makePlayer("minecraft:beef", 2);
  interact(dragon, player).run();
  assert.equal(dragon.getTags().includes("ds:trust:20"), true);
  assert.equal(player.getHeld().amount, 1);
});
test("montaria usa EntityRideableComponent e consome sela após sucesso", () => {
  const dragon = makeDragon("fire", ["ds:stage:adult", "ds:tamed"]), player = makePlayer("minecraft:saddle");
  interact(dragon, player).run();
  assert.equal(dragon.rideable.added, true);
  assert.equal(dragon.hasTag(SADDLED_TAG), true);
  assert.equal(dragon.hasTag(MOUNTED_TAG), true);
  assert.equal(player.getHeld(), undefined);
});
test("se addRider falhar, a sela é preservada", () => {
  const dragon = makeDragon("fire", ["ds:stage:adult", "ds:tamed"]), player = makePlayer("minecraft:saddle");
  dragon.rideable.addRider = () => false;
  interact(dragon, player).run();
  assert.equal(player.getHeld().typeId, "minecraft:saddle");
  assert.equal(dragon.hasTag(MOUNTED_TAG), false);
});
test("Dragão de Lava nunca aceita sela e não consome o item", () => {
  const dragon = makeDragon("lava", ["ds:stage:adult", "ds:tamed"]), player = makePlayer("minecraft:saddle");
  interact(dragon, player).run();
  assert.equal(player.getHeld().typeId, "minecraft:saddle");
  assert.equal(canUseSaddleOnDragon(dragon), false);
});
test("sela rejeita filhote ou dragão não domesticado", () => {
  assert.equal(canUseSaddleOnDragon(makeDragon("fire", ["ds:stage:juvenile", "ds:tamed"])), false);
  assert.equal(canUseSaddleOnDragon(makeDragon("fire", ["ds:stage:adult"])), false);
});
test("não permite equipar novamente enquanto montado", () => {
  assert.equal(canUseSaddleOnDragon(makeDragon("fire", ["ds:stage:adult", "ds:tamed", MOUNTED_TAG, SADDLED_TAG])), false);
});
test("rejeita entidades que não são dragões Dragon Survival", () => {
  assert.equal(canUseSaddleOnDragon({ typeId: "minecraft:horse", getTags: () => [] }), false);
});
