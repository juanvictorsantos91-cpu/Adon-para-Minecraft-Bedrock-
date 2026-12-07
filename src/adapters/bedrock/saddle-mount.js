/**
 * Integra a sela vanilla do Minecraft à montaria Dragon Survival.
 * O sistema de domesticação deve marcar o dragão com ds:tamed.
 */
export const SADDLE_ITEM_ID = "minecraft:saddle";
export const MOUNTED_TAG = "ds:mounted";
export const SADDLED_TAG = "ds:saddled";

export function canUseSaddleOnDragon(entity) {
  if (!entity || typeof entity.typeId !== "string" ||
      !entity.typeId.startsWith("dragon_survival:")) return false;
  const species = entity.typeId.slice("dragon_survival:".length).replace(/_dragon$/, "");
  if (species === "lava") return false;
  const tags = typeof entity.getTags === "function" ? entity.getTags() : [];
  return tags.includes("ds:stage:adult") &&
    tags.includes("ds:tamed") &&
    !tags.includes(MOUNTED_TAG);
}

function consumeHeldSaddle(player) {
  const inventory = player.getComponent("minecraft:inventory")?.container;
  const slot = player.selectedSlotIndex;
  if (!inventory || !Number.isInteger(slot)) return false;
  const stack = inventory.getItem(slot);
  if (!stack || stack.typeId !== SADDLE_ITEM_ID) return false;
  if (stack.amount > 1) {
    stack.amount -= 1;
    inventory.setItem(slot, stack);
  } else {
    inventory.setItem(slot, undefined);
  }
  return true;
}

function explainRejection(player, dragon, holdingSaddle) {
  const tags = dragon.getTags?.() ?? [];
  if (dragon.typeId === "dragon_survival:lava_dragon") {
    player.sendMessage("§cO Dragão de Lava não pode ser montado.");
  } else if (!tags.includes("ds:stage:adult")) {
    player.sendMessage("§eApenas dragões adultos podem ser montados.");
  } else if (!tags.includes("ds:tamed")) {
    player.sendMessage("§eEste dragão ainda não foi domesticado.");
  } else if (!holdingSaddle) {
    player.sendMessage("§eSegure uma sela para montar neste dragão.");
  } else if (tags.includes(MOUNTED_TAG)) {
    player.sendMessage("§eEste dragão já está sendo montado.");
  } else {
    player.sendMessage("§cNão foi possível montar neste dragão.");
  }
}

/**
 * Intercepta a interação de toque para impedir montaria livre sem sela.
 * A ação visual vem de minecraft:rideable.interact_text; a sela e as regras
 * de idade/domesticação são validadas aqui antes de adicionar o passageiro.
 */
export function registerSaddleMounting(world, system) {
  const before = world.beforeEvents?.playerInteractWithEntity;
  if (!before?.subscribe) return false;
  before.subscribe(event => {
    const dragon = event.target;
    if (!dragon?.typeId?.startsWith("dragon_survival:")) return;
    event.cancel = true;
    const player = event.player;
    const holdingSaddle = event.itemStack?.typeId === SADDLE_ITEM_ID;
    system.run(() => {
      try {
        if (!holdingSaddle || !canUseSaddleOnDragon(dragon)) {
          explainRejection(player, dragon, holdingSaddle);
          return;
        }
        if (typeof dragon.addRider !== "function") {
          player.sendMessage("§cA API de montaria não está disponível nesta versão do jogo.");
          return;
        }
        dragon.addRider(player);
        if (!consumeHeldSaddle(player)) {
          try { dragon.removeRider(player); } catch { /* Evita manter montaria sem sela. */ }
          player.sendMessage("§cNão foi possível consumir a sela; montaria cancelada.");
          return;
        }
        dragon.addTag(SADDLED_TAG);
        dragon.addTag(MOUNTED_TAG);
        dragon.addTag("ds:mount:player_controlled");
        player.sendMessage("§aVocê montou no dragão!");
      } catch {
        try { player.sendMessage("§cFalha ao montar. Verifique o conteúdo do pacote e o log do jogo."); } catch {}
      }
    });
  });
  return true;
}
