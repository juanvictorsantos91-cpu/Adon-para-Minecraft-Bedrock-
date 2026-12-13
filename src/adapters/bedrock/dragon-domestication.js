import { canUseSaddleOnDragon, SADDLED_TAG, MOUNTED_TAG, SADDLE_ITEM_ID } from "./saddle-mount.js";

export const UNIVERSAL_TREAT_ID = "dragon_survival:dragon_master_treat";
const TRUST_PREFIX = "ds:trust:";
const OWNER_PREFIX = "ds:owner:";
const TAME_TAG = "ds:tamed";
const MAX_TRUST = 100;

const preferredFoods = {
  fire: ["minecraft:beef", "minecraft:cooked_beef", "minecraft:porkchop", "minecraft:cooked_porkchop", "minecraft:mutton", "minecraft:cooked_mutton"],
  water: ["minecraft:salmon", "minecraft:cooked_salmon", "minecraft:cod", "minecraft:cooked_cod", "minecraft:tropical_fish"],
  ice: ["minecraft:salmon", "minecraft:cooked_salmon", "minecraft:cod", "minecraft:cooked_cod", "minecraft:rabbit"],
  electric: ["minecraft:salmon", "minecraft:cooked_salmon", "minecraft:cod", "minecraft:cooked_cod"],
  earth: ["minecraft:beef", "minecraft:cooked_beef", "minecraft:mutton", "minecraft:cooked_mutton", "minecraft:iron_nugget", "minecraft:copper_ingot"],
  lava: ["minecraft:beef", "minecraft:cooked_beef", "minecraft:magma_cream"],
  wind: ["minecraft:rabbit", "minecraft:cooked_rabbit", "minecraft:chicken", "minecraft:cooked_chicken", "minecraft:salmon"],
  sound: ["minecraft:rabbit", "minecraft:cooked_rabbit", "minecraft:chicken", "minecraft:cod", "minecraft:salmon"],
  poison: ["minecraft:spider_eye", "minecraft:brown_mushroom", "minecraft:red_mushroom", "minecraft:beetroot", "minecraft:poisonous_potato"],
  sand: ["minecraft:rabbit", "minecraft:cooked_rabbit", "minecraft:chicken", "minecraft:cooked_chicken", "minecraft:mutton"],
  light: ["minecraft:salmon", "minecraft:cod", "minecraft:rabbit", "minecraft:chicken"],
  plasma: ["minecraft:rabbit", "minecraft:cooked_rabbit", "minecraft:chicken", "minecraft:salmon"],
  acid: ["minecraft:spider_eye", "minecraft:rabbit", "minecraft:chicken", "minecraft:cooked_chicken"],
  radioactive: ["minecraft:beef", "minecraft:cooked_beef", "minecraft:rabbit", "minecraft:iron_nugget", "minecraft:redstone"],
  shadow: ["minecraft:spider_eye", "minecraft:rabbit", "minecraft:chicken", "minecraft:cooked_rabbit"]
};
const commonFoods = [
  "minecraft:beef", "minecraft:cooked_beef", "minecraft:chicken",
  "minecraft:cooked_chicken", "minecraft:rabbit", "minecraft:cooked_rabbit",
  "minecraft:salmon", "minecraft:cod"
];

function speciesOf(dragon) {
  return dragon.typeId.slice("dragon_survival:".length).replace(/_dragon$/, "");
}
function readTrust(dragon) {
  const tag = dragon.getTags().find(value => value.startsWith(TRUST_PREFIX));
  const value = Number(tag?.slice(TRUST_PREFIX.length) ?? 0);
  return Number.isFinite(value) ? Math.max(0, Math.min(MAX_TRUST, value)) : 0;
}
function writeTrust(dragon, value) {
  for (const tag of dragon.getTags()) {
    if (tag.startsWith(TRUST_PREFIX)) dragon.removeTag(tag);
  }
  dragon.addTag(TRUST_PREFIX + String(Math.max(0, Math.min(MAX_TRUST, value))));
}
function ownerTag(player) {
  return OWNER_PREFIX + String(player.id).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 180);
}
function currentOwner(dragon) {
  return dragon.getTags().find(tag => tag.startsWith(OWNER_PREFIX)) ?? null;
}
function heldItem(player) {
  const inventory = player.getComponent("minecraft:inventory")?.container;
  const slot = player.selectedSlotIndex;
  if (!inventory || !Number.isInteger(slot)) return null;
  return { inventory, slot, stack: inventory.getItem(slot) };
}

/**
 * Só altera inventário fora do callback before-event.
 * O modo oficial retornado por Player.getGameMode() é GameMode.Creative,
 * cujo valor textual é "Creative" (C maiúsculo), não "creative".
 */
function consumeHeldItem(player, expectedId) {
  const held = heldItem(player);
  if (!held?.stack || held.stack.typeId !== expectedId) return false;

  // No Criativo o item continua no inventário; ainda validamos a mão selecionada
  // para impedir que uma troca de slot entre o evento e o callback consuma outro item.
  if (player.getGameMode?.() === "Creative") return true;

  if (held.stack.amount > 1) {
    held.stack.amount -= 1;
    held.inventory.setItem(held.slot, held.stack);
  } else {
    held.inventory.setItem(held.slot, undefined);
  }
  return true;
}
function bindOwner(dragon, player) {
  for (const tag of dragon.getTags()) {
    if (tag.startsWith(OWNER_PREFIX)) dragon.removeTag(tag);
  }
  dragon.addTag(TAME_TAG);
  dragon.addTag(ownerTag(player));
  writeTrust(dragon, MAX_TRUST);
}
function tameWithUniversalTreat(dragon, player) {
  bindOwner(dragon, player);
  player.sendMessage("§d✦ Vínculo formado instantaneamente! Este dragão está 100% domesticado e reconhece você como proprietário.");
}
function feedForTrust(dragon, player, itemId) {
  const preferred = preferredFoods[speciesOf(dragon)] ?? [];
  const isPreferred = preferred.includes(itemId);
  const isCommon = commonFoods.includes(itemId);
  if (!isPreferred && !isCommon) return;

  const points = isPreferred ? 20 : 10;
  const next = Math.min(MAX_TRUST, readTrust(dragon) + points);
  writeTrust(dragon, next);
  if (next >= MAX_TRUST) {
    bindOwner(dragon, player);
    player.sendMessage("§a✦ O dragão confia plenamente em você e agora está domesticado!");
  } else {
    player.sendMessage("§bO dragão está ficando mais confiante: " + next + "% (" +
      (isPreferred ? "alimento favorito" : "alimento aceito") + ").");
  }
}
function isEntityAvailable(entity) {
  return Boolean(entity) && entity.isValid !== false;
}
function rejectMount(player, dragon) {
  if (dragon.typeId === "dragon_survival:lava_dragon") {
    player.sendMessage("§cO Dragão de Lava nunca pode ser montado.");
  } else if (!dragon.hasTag("ds:stage:adult")) {
    player.sendMessage("§eApenas dragões adultos podem ser montados.");
  } else if (!dragon.hasTag(TAME_TAG)) {
    player.sendMessage("§eEste dragão ainda não foi domesticado. Alimente-o ou use o alimento universal.");
  } else if (dragon.hasTag(MOUNTED_TAG)) {
    player.sendMessage("§eEste dragão já está sendo montado.");
  } else {
    player.sendMessage("§cEste dragão não possui um componente de montaria compatível.");
  }
}

/**
 * Único controlador de interação de dragões.
 *
 * IMPORTANTE: playerInteractWithEntity é um before-event (execução restrita).
 * Nesse callback fazemos apenas leitura e event.cancel. Toda alteração de
 * inventário, tags, mensagens de resultado e montaria ocorre em system.run().
 */
function processDragonInteraction(dragon, player, expectedItemId) {
  if (!isEntityAvailable(dragon) || !isEntityAvailable(player)) return;

  const owner = currentOwner(dragon);
  if (dragon.hasTag(TAME_TAG) && owner && owner !== ownerTag(player)) {
    player.sendMessage("§eEste dragão já possui um vínculo com outro jogador.");
    return;
  }

  if (expectedItemId === UNIVERSAL_TREAT_ID) {
    if (!consumeHeldItem(player, UNIVERSAL_TREAT_ID)) {
      player.sendMessage("§eO alimento universal não está mais na sua mão. Tente novamente.");
      return;
    }
    tameWithUniversalTreat(dragon, player);
    return;
  }

  if (expectedItemId === SADDLE_ITEM_ID) {
    if (!canUseSaddleOnDragon(dragon)) {
      rejectMount(player, dragon);
      return;
    }

    // addRider pertence a EntityRideableComponent, não diretamente a Entity.
    const rideable = dragon.getComponent("minecraft:rideable");
    if (!rideable || typeof rideable.addRider !== "function") {
      player.sendMessage("§cEste dragão não possui minecraft:rideable configurado. A sela não será consumida.");
      return;
    }

    let mounted = false;
    try {
      mounted = rideable.addRider(player) === true;
    } catch {
      mounted = false;
    }
    if (!mounted) {
      player.sendMessage("§cO Minecraft recusou a montaria. A sela foi preservada.");
      return;
    }

    // Consome apenas depois que a API confirma a montaria.
    if (!consumeHeldItem(player, SADDLE_ITEM_ID)) {
      try { rideable.ejectRider(player); } catch { /* rollback best-effort */ }
      player.sendMessage("§cA sela mudou antes da confirmação. Montaria desfeita e item preservado.");
      return;
    }

    dragon.addTag(SADDLED_TAG);
    dragon.addTag(MOUNTED_TAG);
    dragon.addTag("ds:mount:player_controlled");
    player.sendMessage("§aVocê montou no seu dragão!");
    return;
  }

  if (dragon.hasTag(TAME_TAG) && owner === ownerTag(player)) {
    player.sendMessage("§aEste dragão já é seu companheiro. Segure uma sela para montá-lo quando adulto.");
    return;
  }

  if (expectedItemId) {
    const species = speciesOf(dragon);
    const accepted = (preferredFoods[species] ?? []).includes(expectedItemId) ||
      commonFoods.includes(expectedItemId);
    if (!accepted) {
      player.sendMessage("§eEste alimento não desperta a confiança desta espécie.");
      return;
    }
    if (!consumeHeldItem(player, expectedItemId)) {
      player.sendMessage("§eO alimento não está mais na sua mão. Tente novamente.");
      return;
    }
    feedForTrust(dragon, player, expectedItemId);
    return;
  }

  player.sendMessage(dragon.hasTag(TAME_TAG)
    ? "§aEste dragão já é seu companheiro."
    : "§7Ofereça um alimento favorito para começar a ganhar confiança.");
}

export function registerDragonInteractions(world, system) {
  const signal = world.beforeEvents?.playerInteractWithEntity;
  if (!signal?.subscribe || typeof system?.run !== "function") return false;

  signal.subscribe(event => {
    const dragon = event.target;
    if (!dragon?.typeId?.startsWith("dragon_survival:")) return;

    // O cancelamento precisa acontecer aqui, antes de o jogo processar a interação.
    // Nenhuma tag/inventário/componente é modificado neste contexto restrito.
    event.cancel = true;
    const player = event.player;
    const expectedItemId = event.itemStack?.typeId ?? "";

    system.run(() => {
      try {
        processDragonInteraction(dragon, player, expectedItemId);
      } catch {
        try { player.sendMessage("§cNão foi possível concluir a interação. Nenhum item deve ser consumido em caso de falha."); } catch {}
      }
    });
  });
  return true;
}
